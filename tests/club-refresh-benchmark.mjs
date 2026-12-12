// node tests/club-refresh-benchmark.mjs [轮数] [活动数] [--strict] [--adult] [--score]
// 用独立 SQLite 和相同虚构数据，光顾对比 514881b，--score 修正比分对比 3aad8da。轮换先后顺序，固定时间和新增行 ID。
// 耗时扣除 SQLite 操作，保留垃圾回收。正文、校验码、写入响应和存储状态必须一致。
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {relative} from 'node:path';
import {createHash} from 'node:crypto';
import {sqliteD1} from './helpers/sqlite-d1.mjs';
import {execFileSync} from 'node:child_process';
const score=process.argv.includes('--score'),base=score?'3aad8da':'514881b';
const files=new Set(['domain/season-points','domain/ranking','club-view-shared','club-maintenance','club-view','club-write','domain/automatic-coins','domain/pet-buffs','domain/realm-rating','history-key','incremental-store','store'].map(name=>'lib/'+name+'.ts'));
mkdirSync('.test-output',{recursive:true});
const count=Number(process.argv[2]||12), size=Number(process.argv[3]||150), strict=process.argv.includes('--strict');
const hash=x=>createHash('sha256').update(x).digest('hex');
const contents=`export {save,load} from './lib/store'; export {clubWrite} from './lib/club-write';
export {largeClub} from './tests/helpers/large-club-fixture';export {emptyState,month} from './lib/domain/types';
export {clubFullRead,clubReadContext} from './lib/club-read';
export {freezeSharedArrays,clearSharedClubValues} from './lib/club-view-shared';export {clearSharedClubStates} from './lib/club-maintenance';`;
const sides=[];
for(const name of ['main','lab']){
 const d=sqliteD1();let sqlite=0;
 const timed=f=>async(...args)=>{const t=performance.now();try{return await f(...args)}finally{sqlite+=performance.now()-t}};
 const {prepare,batch}=d.db;d.db.batch=timed(batch);d.db.prepare=(...args)=>{const wrap=s=>({...s,bind:(...v)=>wrap(s.bind(...v)),first:timed(s.first),all:timed(s.all),run:timed(s.run)});return wrap(prepare(...args))};
 globalThis[name]={DB:d.db,CF_VERSION_METADATA:{id:'bench',timestamp:'2026-01-01T00:00:00Z'}};
 await build({stdin:{contents,resolveDir:process.cwd(),loader:'ts'},bundle:true,format:'esm',platform:'node',outfile:'.test-output/refresh-'+name+'.mjs',logLevel:'error',plugins:[{name:'bench',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'f'}));
 b.onLoad({filter:/.*/,namespace:'f'},()=>({contents:'export const env=globalThis.'+name+';export class DurableObject{}'}));
 if(name==='main')b.onLoad({filter:/\.ts$/},a=>{const file=relative(process.cwd(),a.path).replaceAll('\\','/'); if(files.has(file))return {loader:'ts',contents:execFileSync('git',['show',base+':'+file],{encoding:'utf8',windowsHide:true})}});
 }}]});
 const api=await import('../.test-output/refresh-'+name+'.mjs');api.freezeSharedArrays(strict);
 sides.push({name,api,d,clock:()=>performance.now()-sqlite,seq:0});
}
assert.ok(Number.isInteger(count)&&count>0&&count<=70);
let now;Date.now=()=>now;
let current={seq:500000};crypto.randomUUID=()=> '10000000-0000-4000-8000-'+String(++current.seq).padStart(12,'0');
const {s,live,at}=sides[0].api.largeClub(size,80);now=at;
if(process.argv.includes('--adult'))for(const p of s.players)if(p.pets)for(const pet of p.pets.items)pet.grownAt=at-42*86400000;
if(score){
 // 让同一份历史含有单双打，覆盖多个季度和不同月份。
 for(const [i,m] of s.matches.entries())if(i%7===1&&m.eventId!==live.id){m.a=m.a.slice(0,1);m.b=m.b.slice(0,1)}
}
const url='https://club.invalid/api/club';
const user=userId=>({userId,username:userId,displayName:userId,method:'password',email:''});
const rows=[];
async function read(side,viewer,scope=false){
 const u=user(viewer),req=new Request(url+(scope?'?activity='+live.id:'')),ctx=await side.api.clubReadContext(req,u);
 const before=side.clock(),res=await side.api.clubFullRead(req,u,ctx),elapsed=side.clock()-before;
 assert.equal(res.status,200);return [elapsed,hash((await res.text())+'|'+res.headers.get('etag'))];
}
for(const side of sides){
 current=side;
 const {api}=side;await api.save(structuredClone(s),'seed',api.emptyState());
 for(const key of ['owner-request:correct-thursday-oct8-date:v1','owner-request:thursday-six-equal-337:v1']){const prior=await api.load();await api.save(structuredClone(prior),key,prior)}
 for(let i=0;i<3;i++)await read(side,'p4');
}
let checks=0;
async function paired(label,i,fn){
 let ref;
 for(const side of i%2?[...sides].reverse():sides){
 current=side;const [ms,result]=await fn(side);if(ref!==undefined){assert.equal(result,ref,label+' '+i);checks++}ref=result;
 if(i>=0)rows.push({label,side:side.name,i,ms});
 }
}
async function sameDB(){
 const out=[];for(const side of sides)out.push(hash(JSON.stringify(await side.api.load())));
 assert.equal(out[0],out[1]);checks++;
}
await sameDB();
for(let i=-2;i<count;i++){
 now+=1000;
 const id='p'+(10+i);
 let body={action:'petVisit',requestId:'bench-visit-'+(i+2),payload:{playerId:id}};
 if(score){
  const stored=await sides[0].api.load();
  const matches=stored.matches.filter(m=>m.status==='complete'&&(i%2===0?m.eventId===live.id:m.eventId===s.events[0].id));
  const m=matches[(i+2)%matches.length],a=m.scoreA===21?17:21,b=a===21?17:21;
  body={action:'score',requestId:'bench-score-'+(i+2),revision:stored.revision,
   payload:{matchId:m.id,expectedA:m.a,expectedB:m.b,expectedGames:m.games,a,b,games:[{a,b}],reason:'虚构比分修正'}};
 }
 await paired('write',i,async side=>{const t=side.clock(),r=await side.api.clubWrite(user(score?'p0':'p4'),body,url),ms=side.clock()-t;assert.equal(r.status,200);return [ms,await r.text()]});
 await paired('afterWrite',i,side=>read(side,'p4'));
 for(const v of ['p6','p7','p8','p9'])await paired('warm',i,side=>read(side,v));
 if(i%3===0){await paired('owner',i,side=>read(side,'p0'));await paired('draft',i,side=>read(side,'p5',true));await sameDB()}
}
await sameDB();
if(score){
 // 换掉绑定对象以丢弃增量快照，另清空所有共享状态和历史结果，模拟数据冷读。模块本身已加载。
 for(let i=0;i<count;i++){
  for(const {api,name,d} of sides){
   globalThis[name].DB={...d.db};api.clearSharedClubValues();api.clearSharedClubStates();
  }
  await paired('cold',i,side=>read(side,'p4'));
 }
}else for(let i=0;i<count;i++){now+=15000;await paired('expired',i,side=>read(side,'p4'))}
for(const phase of ['live','ended']){
 if(phase==='ended')now=live.end+86400000;
 for(let i=-1;i<Math.max(4,count/2);i++){
 for(const {api} of sides){api.clearSharedClubValues();api.clearSharedClubStates()}
 await paired('rebuild-'+phase,i,side=>read(side,'p4'));
 }
}
await sameDB();
for(const side of sides)side.d.close();
const summary={};
for(const label of new Set(rows.map(r=>r.label))){
 const info=summary[label]={};for(const side of sides){
 const times=rows.filter(r=>r.label===label&&r.side===side.name).map(r=>r.ms).sort((a,b)=>a-b),n=times.length;
 info.n=n;info[side.name]=+((times[(n-1)>>1]+times[n>>1])/2).toFixed(2);info[side.name+'Total']=+times.reduce((a,b)=>a+b).toFixed(1);
 }info.delta=Math.round((info.lab/info.main-1)*100)+'%';
}
console.table(summary);console.log({checks,strict,size,count});
writeFileSync(score?'.test-output/score-'+size+(strict?'-strict':'')+'.json':'.test-output/refresh-results.json',JSON.stringify({base,checks,strict,size,count,adult:process.argv.includes('--adult'),summary,rows},null,2));
