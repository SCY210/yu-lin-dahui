/** Server-only raw-row snapshots. Every reuse checks D1 in a fresh transaction; callers get their own parsed state.
 * Nothing here is sent to clients or used to authorize a viewer. SQL triggers include deletes and non-store writers. */
import {historyNeutral} from './history-key';
export type StoredRow=Readonly<{id:string;payload:string}>;
// 变更只替换对应行，未变的行在相邻快照中保持同一标识。断档和整读都会换掉所有行。
// 大表的只读历史通常只解析一次。原文按 UTF-8 保存，回滚时再解码，不能改写空格、字段顺序或 BOM。
const historyTables=new Set(['audits','treasureLedger','rounds','matches','treasureRewardClaims']);
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{ignoreBOM:true});
class CompactRow implements StoredRow {
 readonly #data:Uint8Array;
 constructor(readonly id:string,data:Uint8Array){this.#data=data;Object.freeze(this)}
 get payload(){return decoder.decode(this.#data)}
 get size(){return this.#data.byteLength}
}
function storedRow(table:string,id:string,payload:string):StoredRow{
 // 孤立代理项不能用 UTF-8 往返。超大单行也不额外分配编码缓冲。
 if(historyTables.has(table)&&payload.length>=128&&payload.length<=1024*1024&&!/[\uD800-\uDFFF]/u.test(payload)){
  const data=encoder.encode(payload);
  if(data.byteLength<2*payload.length)return new CompactRow(id,data);
 }
 return Object.freeze({id,payload});
}
const rowBytes=(row:StoredRow)=>2*row.id.length+(row instanceof CompactRow?row.size:2*row.payload.length);
type Head={revision:number;cursor:number;first:number};
export type CheckedWrite={revision:number;cursor:number;from:number;until:number;rows:{table:string;id:string;payload:string}[]};
type Change={seq:number;table_name:string;row_id:string;payload:string|null};
/** `history`: the same while every change since it was set left the club history alone (lib/history-key.ts). Named by
 * revision and change cursor, so a write that bypasses the store (no new revision) still gets a new one. */
type Snapshot={head:Head;checked?:{from:number;until:number};tables:Map<string,Map<string,StoredRow>>;bytes:number;history:string};
// 只限制留存的行文本和字节缓冲，单次 D1 响应另行分页，避免整库响应与解析结果同时驻留。
export const maximumSnapshotBytes=32*1024*1024;
const pageRows=1024,changeRows=24,maximumChanges=192;
const headQuery=`SELECT COALESCE((SELECT MAX(revision) FROM commits),0) AS revision,
 COALESCE((SELECT MAX(seq) FROM club_changes),0) AS cursor,
 COALESCE((SELECT MIN(seq) FROM club_changes),0) AS first`;

export function createIncrementalStore(db:D1Database,names:readonly string[]){
 let cached:Snapshot|null=null;
 // 只记最近一次已提交且无需调整羽币的写入。不驱动快照更新，读取仍由 D1 决定。
 let pending:CheckedWrite|undefined;
 // Serialize cache updates, not request projections. Each caller still verifies the database after preceding callers.
 let queue:Promise<unknown>=Promise.resolve();
 // One warning per isolate when the cache cannot be kept, so the fallback shows up in Worker logs instead of only in the bill.
 let warned=false;
 const allowed=new Set(['settings',...names]);
 // tables no longer loaded (lib/store.ts): their last changes may still be in club_changes after the deploy
 const retired=new Set(['ratingChanges']);
 function head(row:Record<string,unknown>):Head{
  const result={revision:Number(row.revision),cursor:Number(row.cursor),first:Number(row.first)};
  if(Object.values(result).some(n=>!Number.isSafeInteger(n)||n<0))throw new Error('Invalid incremental snapshot version');
  return result;
 }
 async function full():Promise<Snapshot>{
  // 按 rowid 前进，删除上一页末行不会跳过下一行。最后由变更日志补齐扫描期间的写入。
  // 断档时丢弃整个候选快照，绝不暴露跨版本拼接的内容。
  for(let attempt=0;attempt<3;attempt++){
   const tables=new Map([...allowed].map(name=>[name,new Map<string,StoredRow>()]));
   let top:Head|undefined,bytes=0,paged=false;
   let pages:{name:string;after?:number}[]=[...allowed].map(name=>({name}));
   do{
    const statements=pages.map(({name,after})=>{
     if(!historyTables.has(name))return db.prepare(`SELECT id,payload FROM ${name}${name==='settings'?" WHERE id='club'":''}`);
     const base=`SELECT id,payload,rowid AS position FROM ${name}`;
     const limit=` ORDER BY rowid LIMIT ${pageRows}`;
     return after===undefined?db.prepare(base+limit):db.prepare(base+' WHERE rowid>?'+limit).bind(after);
    });
    if(!top)statements.unshift(db.prepare(headQuery));
    const batch=await db.batch<Record<string,unknown>>(statements);
    if(!top)top=head(batch.shift()!.results[0]);
    const more:typeof pages=[];
    for(const [i,{name,after}] of pages.entries()){
     const rows=batch[i].results,table=tables.get(name)!;
     for(const row of rows){
      const item=storedRow(name,String(row.id),String(row.payload)),old=table.get(item.id);
      if(old)bytes-=rowBytes(old);
      table.set(item.id,item);bytes+=rowBytes(item);
     }
     if(historyTables.has(name)&&rows.length===pageRows){
      const position=Number(rows.at(-1)!.position);
      if(!Number.isSafeInteger(position)||(after!==undefined&&position<=after))throw new Error('Invalid snapshot page');
      paged=true;more.push({name,after:position});
     }
    }
    pages=more;
   }while(pages.length);
   const candidate={head:top,tables,bytes,history:'f'+top.revision+'.'+top.cursor};
   if(!paged)return candidate;
   const complete=await advance(candidate,true);
   if(complete)return complete;
  }
  throw new Error('Snapshot changed during read');
 }
 async function advance(before:Snapshot,cold=false):Promise<Snapshot|null>{
  const delta='SELECT seq,table_name,row_id,payload FROM club_changes WHERE seq>?';
  const limit=' ORDER BY seq LIMIT ?';
  // 首批与版本同事务。后续只追到这个游标，不把新的写入混入旧版本。
  const batch=await db.batch<Record<string,unknown>>([
   db.prepare(headQuery),db.prepare(delta+limit).bind(before.head.cursor,changeRows),
  ]);
  const latest=head(batch[0].results[0]),total=latest.cursor-before.head.cursor;
  if(total<0||total>maximumChanges||latest.revision<before.head.revision||latest.first>before.head.cursor+1)return null;
  const tables=new Map(before.tables),copied=new Set<string>();let bytes=before.bytes,neutral=!cold;
  const saved=cold?undefined:pending;
  let exact=!!saved&&saved.cursor===before.head.cursor&&saved.revision===before.head.revision
   &&latest.revision===saved.revision+1&&total===saved.rows.length;
  let cursor=before.head.cursor,changes=batch[1].results as Change[];
  for(;;){
   for(const change of changes){
    if(change.seq!==cursor+1||change.seq>latest.cursor)return null;
    if(exact&&saved){
     const row=saved.rows[cursor-before.head.cursor];
     exact=change.table_name===row.table&&change.row_id===row.id&&change.payload===row.payload;
    }
    cursor=change.seq;
    const name=change.table_name;
    if(retired.has(name)&&!allowed.has(name))continue;
    if(!allowed.has(name)||(name==='settings'&&change.row_id!=='club'))throw new Error('Invalid incremental snapshot table');
    if(!cold&&!copied.has(name)){tables.set(name,new Map(tables.get(name)));copied.add(name)}
    const table=tables.get(name)!,old=table.get(change.row_id);
    if(neutral&&!historyNeutral(name,old?.payload,change.payload))neutral=false;
    if(old)bytes-=rowBytes(old);
    if(change.payload===null)table.delete(change.row_id);
    else{
     const item=storedRow(name,change.row_id,change.payload);
     table.set(change.row_id,item);bytes+=rowBytes(item);
    }
   }
   if(cursor===latest.cursor)break;
   if(changes.length!==changeRows)return null;
   changes=(await db.batch<Change>([db.prepare(delta+' AND seq<=?'+limit).bind(cursor,latest.cursor,changeRows)]))[0].results;
  }
  if(saved&&latest.revision>saved.revision)pending=undefined;
  const checked=exact&&saved?{from:saved.from,until:saved.until}:undefined;
  return {head:latest,tables,bytes,checked,history:neutral?before.history:(cold?'f':'r')+latest.revision+'.'+latest.cursor};
 }
 async function next():Promise<Snapshot>{
  if(cached){
   const current=await advance(cached);
   if(current)return current;
   cached=null;
  }
  return full();
 }
 return {
  rememberWrite(write:CheckedWrite){pending=write},
  async read(){
   const job=queue.then(async()=>{const snapshot=await next();cached=snapshot.bytes<=maximumSnapshotBytes?snapshot:null;
    if(!cached&&!warned){warned=true;console.warn('incremental snapshot over cap; every read falls back to a full read',{bytes:snapshot.bytes,cap:maximumSnapshotBytes})}
    return snapshot});queue=job.then(()=>undefined,()=>undefined);
   const snapshot=await job;
   // The restore closure captures an immutable snapshot, never the moving cache head.
   // next() 仅复制发生变化的表。表标识仅用作只读行的弱缓存键，整读和断档会换掉全部标识。
   return {revision:snapshot.head.revision,cursor:snapshot.head.cursor,history:snapshot.history,checked:snapshot.checked,
    tableIdentity:(name:string):object|undefined=>snapshot.tables.get(name),
    rows:(name:string):StoredRow[]=>Array.from(snapshot.tables.get(name)?.values()??[])};
  },
 };
}
