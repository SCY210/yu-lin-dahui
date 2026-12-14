import {z} from 'zod';
import type {AppUser} from './auth';
import type {Player} from './domain/types';
import type {Studio} from './domain/pet-design';
import type {Profile} from './domain/tarn';
import type {TarnRewards} from './domain/tarn-rewards';
import {zoneNames} from './domain/tarn-depths';
import {loadClubState} from './club-maintenance';
import {appendTreasureLedger,treasureBalance} from './domain/treasure-ledger';
import {RequestError} from './request-body';
import {committed,raw,save} from './store';
import {parseStoredObject,PersistenceError} from './persistence-payload';

// 落羽潭的服务端存档。仅由已验证账号的服务端代码调用，不接受浏览器上传的存档、余额、掉落或时间。
const id=z.string().uuid();
const code=z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,47}$/);
const petId=z.union([id,code]);
const enter=z.object({type:z.literal('enter'),id,zone:z.number().int().min(0).max(zoneNames.length-1),lead:petId,ally:z.union([petId,z.literal('')]),rewardRevision:z.number().int().nonnegative().optional()}).strict();
const wave=z.object({type:z.literal('wave'),id,wave:z.number().int().min(0).max(2),choice:code.optional(),
 moves:z.array(code).max(80),quit:z.boolean().optional()}).strict();
const command=z.discriminatedUnion('type',[enter,wave,z.object({type:z.literal('resume')}).strict()]);
const envelope=z.object({actor:z.string().min(1).max(200),command}).strict();
export type TarnCommand=z.infer<typeof command>;
type Enter=z.infer<typeof enter>;
type Wave=z.infer<typeof wave>;

// 规则由服务器注册。跨版本的未完成对局只能由开局时的规则继续。
export type TarnRun={phase:'fight'|'choice'|'lost'|'won'|'quit';wave:number;spent:number;picks:string[]};
export type TarnState={
 balance:number;lead:string;ally:string;zone:number;readyAt:number;coins:number;run:TarnRun|null;
 last:unknown;log:unknown[];
};
export type TarnRules={
 fee:number;pets:Record<string,unknown>;byId?:boolean;
 fresh:()=>TarnState;refresh:(state:TarnState)=>TarnState;
 begin:(state:TarnState,tide:undefined,at:number,random:()=>number,rewards?:TarnRewards)=>boolean;
 choose:(run:TarnRun,choice:string)=>boolean;
 advance:(run:TarnRun,move:string,random:()=>number)=>unknown;
 finish:(state:TarnState,random:()=>number,at:number)=>unknown;
};
export type TarnVersions={
 current:string;
 rules:ReadonlyMap<string,TarnRules>;
 // 必须由服务端从本人的实际阵容核对归属和配招。没有接入校验时禁止扣费。
 lockLoadout:(state:TarnState,player:Readonly<Player>,version:string,studio:Studio|undefined,at:number)=>boolean;
 publicProfile?:(state:TarnState)=>Profile;
};
type RecordV1={v:1;rules:string;entry:Enter;steps:string[];state:TarnState};
export type TarnView=ReturnType<typeof view>;
const random=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
const invalid=(message:string):never=>{throw new RequestError(message,409)};
const keyFor=(player:string)=>'tarn:v1:'+player;
export function encode(record:RecordV1){
 const payload=JSON.stringify(record);
 if(payload.length>65536)throw new PersistenceError('tarn');
 return payload;
}
function decode(payload:string){
 const rec=parseStoredObject(payload,'tarn') as RecordV1;
 if(rec.v!==1||!rec.state||!Array.isArray(rec.steps)||rec.steps.length>3||!enter.safeParse(rec.entry).success)
  throw new PersistenceError('tarn');
 return rec;
}
// 只返回该账号的本局和个人奖励。羽币以群组账本为准，不将试玩余额带到正式环境。
function view(record:RecordV1,versions:TarnVersions){
 const {state,entry,rules,steps}=record;
 return {id:entry.id,rules,next:steps.length,run:state.run,readyAt:state.readyAt,coins:state.coins,
  profile:versions.publicProfile?.(state),
  result:state.run?null:state.last};
}
export const membership=`FROM accounts a JOIN players p ON p.id=json_extract(a.payload,'$.playerId')
 JOIN settings c ON c.id='club' WHERE a.id=? AND json_extract(a.payload,'$.id')=a.id
 AND json_extract(p.payload,'$.id')=p.id AND json_type(p.payload,'$.enabled')='true'
 AND json_type(c.payload,'$.initialized')='true'`;
export async function current(userId:string){
 const row=await raw().prepare(`SELECT p.id AS player,
  (SELECT payload FROM settings WHERE id='tarn:v1:'||p.id) AS payload ${membership}`)
  .bind(userId).first<{player:string;payload:string|null}>();
 if(!row)throw new RequestError('仅已启用的正式球友可以进入副本',403);
 return {player:row.player,payload:row.payload,record:row.payload===null?null:decode(row.payload)};
}

// 个人记录使用 settings 中独立的键。只有 id='club' 的设置才进入群组变化流。
// 开局时的版本竞争会在同一 D1 事务内中止扣费。按数据库排队，跨实例仍由版本和唯一键保护。
const queues=new WeakMap<D1Database,Promise<void>>();
async function start(userId:string,input:Enter,versions:TarnVersions){
 const rules=versions.rules.get(versions.current);
 if(!rules||!Number.isSafeInteger(rules.fee)||rules.fee<=0)throw new PersistenceError('tarn rules');
 for(let attempt=0;attempt<5;attempt++){
  const {player,payload,record}=await current(userId);
  if(record?.entry.id===input.id){
   if(JSON.stringify(record.entry)!==JSON.stringify(input))return invalid('入场编号已用于其他阵容');
   return view(record,versions);
  }
  if(record?.state.run)return invalid('仍有未完成的副本');
  const key='tarn:enter:'+player+':'+input.id;
  if(await committed(key))return invalid('这场副本已结束');
  if(input.lead===input.ally||(!rules.byId&&(!Object.hasOwn(rules.pets,input.lead)||(input.ally!==''&&!Object.hasOwn(rules.pets,input.ally)))))
   throw new RequestError('出战阵容无效');
  const previous=await loadClubState({incremental:true,shared:true});
  const member=previous.players.find(p=>p.id===player);
  if(!previous.accounts.some(a=>a.id===userId&&a.playerId===player)||!member?.enabled)
   throw new RequestError('球友状态已更新',403);
  if(record&&record.rules!==versions.current&&!versions.rules.has(record.rules))return invalid('存档规则暂不可用');
  const now=Date.now(),state=record?.state??rules.fresh();
  if(state.readyAt>now)return invalid('副本仍在冷却');
  rules.refresh(state);
  Object.assign(state,{lead:input.lead,ally:input.ally,zone:input.zone,balance:treasureBalance(previous,player)});
  if(state.balance<rules.fee)return invalid('囊中羽币不足');
  if(versions.lockLoadout?.(state,member,versions.current,previous.settings.petStudio,now)!==true)throw new RequestError('灵宠阵容或配招已变化，请重新确认',409);
  const before=state.balance;
  if((input.rewardRevision??0)!==(previous.settings.tarnRewards?.revision??0))return invalid('落羽潭奖励已调整，请重新同步后确认入潭');
  if(!rules.begin(state,undefined,now,random,previous.settings.tarnRewards)||!state.run)return invalid('尚不能进入此关');
  if(state.balance!==before-rules.fee||state.run.wave!==0||state.run.phase!=='fight')throw new PersistenceError('tarn entry');
  state.balance=0;
  const next:RecordV1={v:1,rules:versions.current,entry:input,state,steps:[]};
  const copy={...previous,treasureLedger:previous.treasureLedger.slice()};
  appendTreasureLedger(copy,{playerId:player,kind:'redeem',delta:-rules.fee,at:now,reason:'落羽潭入场',actor:userId,requestId:key});
  // CAS 不符时利用 payload 的 NOT NULL 约束回滚整个批次，包括提交号和羽币流水。
  const guard=raw().prepare(`INSERT INTO settings(id,payload) VALUES(?,CASE WHEN
   (SELECT payload FROM settings WHERE id=?) IS ? AND EXISTS(SELECT 1 ${membership} AND p.id=?
    AND COALESCE(json_extract(c.payload,'$.tarnRewards.revision'),0)=?)
   THEN ? ELSE NULL END) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload`)
   .bind(keyFor(player),keyFor(player),payload,userId,player,input.rewardRevision??0,encode(next));
  try{await save(copy,key,previous,[guard]);return view(next,versions)}
  catch(e){
   if(!/UNIQUE constraint failed: commits\.|NOT NULL constraint failed: settings.payload/.test(String(e)))throw e;
  }
 }
 return invalid('副本状态正在更新，请重试');
}
function replay(record:RecordV1,input:Wave,rules:TarnRules){
 const state=record.state,run=state.run;
 if(!run||input.wave!==record.steps.length)return invalid('副本进度已变化');
 const abandon=input.quit&&input.moves.length===0&&input.choice===undefined;
 if(!abandon&&run.phase==='choice'){
  if(!input.choice||!run.picks.includes(input.choice)||!rules.choose(run,input.choice))return invalid('奇遇选择无效');
 }else if(input.choice!==undefined)return invalid('当前没有奇遇');
 if(!abandon&&(input.wave!==run.wave||run.phase!=='fight'))return invalid('波次不符');
 for(const move of input.moves){
  if(run.phase!=='fight'||!rules.advance(run,move,random))return invalid('出招顺序无效');
 }
 if(input.quit){
  if(!['fight','choice'].includes(run.phase))return invalid('对局已经结束');
  run.phase='quit';
 }
 const phase=state.run?.phase;
 if(phase==='fight')return invalid('本波尚未结束');
 if(phase!=='choice'){
  rules.refresh(state);
  const at=Date.now();
  if(!rules.finish(state,random,at)||state.run||!Number.isSafeInteger(state.readyAt)||state.readyAt<at)throw new PersistenceError('tarn result');
 }
 record.steps.push(JSON.stringify(input));
}
async function submit(userId:string,input:Wave,versions:TarnVersions){
 for(let attempt=0;attempt<2;attempt++){
  const {record,payload,player}=await current(userId);
  if(!record||record.entry.id!==input.id)return invalid('没有这场副本');
  const receipt=record.steps[input.wave];
  if(receipt!==undefined){
   if(receipt!==JSON.stringify(input))return invalid('该波已按另一组招式结算');
   return view(record,versions);
  }
  const rules=versions.rules.get(record.rules);
  if(!rules)return invalid('本局规则暂不可用');
  replay(record,input,rules);
  // 波次、回执、奖励、保底和冷却一起保存。旧客户端不会覆盖新进度。
  const saved=await raw().prepare(`UPDATE settings SET payload=? WHERE id=? AND payload=?
   AND EXISTS(SELECT 1 ${membership} AND p.id=?) RETURNING id`)
   .bind(encode(record),keyFor(player),payload,userId,player).first();
  if(saved)return view(record,versions);
 }
 return invalid('副本进度已变化，请重新读取');
}
/** 只接受服务端认证过的身份，输入中没有账号、余额、随机结果或客户端时钟。 */
export async function tarnCommand(user:Pick<AppUser,'userId'>,body:unknown,versions:TarnVersions){
 const {actor,command:input}=envelope.parse(body);
 if(actor!==user.userId)throw new RequestError('登录账号已切换，请重新打开副本',409);
 if(input.type==='resume'){
  const {record}=await current(user.userId);
  return record?view(record,versions):null;
 }
 if(input.type==='wave')return submit(user.userId,input,versions);
 const db=raw(),next=(queues.get(db)??Promise.resolve()).then(()=>start(user.userId,input,versions));
 queues.set(db,next.then(()=>{},()=>{}));
 return next;
}
