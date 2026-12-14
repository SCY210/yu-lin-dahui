// node tests/pet-battle-read-benchmark.mjs [活动数=24] [账号数=22] [轮数=16] [--plain] [--reverse] [--reader] [--base=同规则对照提交]
// 真实 GET 和独立斗法视图，对照本轮前的公开版本。仅虚构球友和本地内存 SQLite。
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import {relative} from 'node:path';
import {build} from 'esbuild';
import {sqliteD1} from './helpers/sqlite-d1.mjs';

// 与规则变更一同集成时传入只缺本项优化的对应提交，避免比较不同的经济规则。
const base=process.argv.find(arg=>arg.startsWith('--base='))?.slice(7)??'1c947f7d';
assert.match(base,/^[a-f0-9]{7,40}$/);
const files=new Set(['lib/domain/pet-battle.ts','lib/domain/pets.ts']);
const size=Number(process.argv[2]??24),members=Number(process.argv[3]??22),runs=Number(process.argv[4]??16),plain=process.argv.includes('--plain');
assert.ok(size>=8&&members>=18&&runs>0&&Number.isInteger(runs));
mkdirSync('.test-output',{recursive:true});
const db=sqliteD1(),fixture=globalThis.__petRead={env:{DB:db.db,CF_VERSION_METADATA:{id:'local'}},user:null};
let queries=0;db.injectFailure(()=>{queries++;return false});
// --reader 同时经过真正的 ClubReader 和客户端分片协议，只模拟命名空间，不包含远程传输。
const viaReader=process.argv.includes('--reader');
const sides=[];
for(const name of process.argv.includes('--reverse')?['current','base']:['base','current']){
 const file='.test-output/pet-read-'+(viaReader?'reader-':'')+name+'.mjs';
 const contents=`export {GET} from './app/api/club/route';export {save,load} from './lib/store';export {largeClub} from './tests/helpers/large-club-fixture';
 export {petBattleView,rewardsOf} from './lib/domain/pet-battle';export {realmLedger} from './lib/domain/realm-rating';export {emptyState} from './lib/domain/types';
 export {ClubReader} from './lib/club-reader-object';export {clubPartsHeader,clubPartsRequest,mergeClubParts} from './lib/client/club-parts';
 export {freezeSharedArrays,sharedClubValueMisses} from './lib/club-view-shared';`;
 await build({stdin:{contents,loader:'ts',resolveDir:process.cwd()},bundle:true,format:'esm',platform:'node',outfile:file,logLevel:'error',plugins:[{name:'fixture',setup(b){
  b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'f'}));
  b.onResolve({filter:/\/auth$/},()=>({path:'auth',namespace:'f'}));
  b.onLoad({filter:/.*/,namespace:'f'},a=>({contents:a.path==='env'?'export const env=globalThis.__petRead.env;export class DurableObject{}':'export const getAppUser=async()=>globalThis.__petRead.user;'}));
  if(name==='base')b.onLoad({filter:/\.ts$/},a=>{
   const path=relative(process.cwd(),a.path).replaceAll('\\','/');
   if(files.has(path))return {loader:'ts',contents:execFileSync('git',['show',base+':'+path],{encoding:'utf8',windowsHide:true})};
  });
 }}]});
 const api=await import('../'+file);api.freezeSharedArrays(true);
 const side={name,api,held:new Map(),forwarded:0};
 if(viaReader){
  const reader=new api.ClubReader({},fixture.env);
  side.binding={idFromName:key=>key,get:()=>({fetch:async req=>{
   const res=await reader.fetch(req);side.forwarded++;return res;
  }})};
 }
 sides.push(side);
}
const {api}=sides.find(side=>side.name==='base'),{s,at,live}=api.largeClub(size,members);
let now=at;Date.now=()=>now;
if(!plain){
 s.settings.petBattleLimits={sortieCap:5,sortieEvery:5,fullMinutes:20,challengedPerDay:20,restMinutes:1};
 s.settings.petBattleBans=['p8'];
 for(const [i,p] of s.players.entries()){
  const h=p.pets;if(!h?.items.length)continue;
  h.guards=h.items.map(x=>x.id).reverse().slice(0,3);
  h.sorties=Array.from({length:6+i%10},(_,k)=>at-k*7*3600000-i*3000);
  for(const [j,x] of h.items.entries()){
   x.grownAt=at-40*86400000;
   x.challenged=Array.from({length:4+i%9},(_,k)=>at-k*12*3600000-i*13000-j*1000);
   x.fight={hp:1,at:at-(i%3?3600000:60000)};
   if(i%3===0)x.guardRecovery=true;
   if(i%7===0&&j===0)x.battleUntil=at+30000;
  }
 }
}
await api.save(s,'seed',api.emptyState());
for(const key of ['owner-request:correct-thursday-oct8-date:v1','owner-request:thursday-six-equal-337:v1']){
 const prior=await api.load();await api.save(structuredClone(prior),key,prior);
}
const hash=x=>createHash('sha256').update(x).digest('hex');
// 本地中位耗时包含内存 SQL；独立视图每轮取八次均值，结果校验不计时。
const clock=()=>performance.now();
// Node 24 的线程 CPU 计量粒度可能比单次视图耗时还粗，只看多轮均值。不可据此推算线上计费。
function cpuSince(start,n=1){
 if(!start)return;
 const used=process.threadCpuUsage(start);
 return (used.user+used.system)/1000/n;
}
const stats=new Map();let checks=0;
async function read(side,id,token,scope=false){
 fixture.user={userId:id,method:'password',username:id,displayName:id,email:''};
 const key=id+':'+scope,held=side.held.get(key)??null,forwarded=side.forwarded;
 const headers=token?{'If-None-Match':token}:{};
 if(viaReader){
  fixture.env.CLUB_READER=side.binding;
  headers[side.api.clubPartsHeader]=side.api.clubPartsRequest(held);
 }
 const req=new Request('https://club.invalid/api/club'+(scope?'?activity='+live.id:''),{headers});
 const before=queries,miss=side.api.sharedClubValueMisses(),cpu=process.threadCpuUsage?.(),start=clock();
 const res=await side.api.GET(req),ms=clock()-start,cpuMs=cpuSince(cpu);
 assert.ok(res.status===200||res.status===304);
 const body=await res.text();
 assert.equal(side.forwarded-forwarded,Number(viaReader&&res.status===200));
 let merged;
 if(viaReader&&res.status===200){
  const next=side.api.mergeClubParts(JSON.parse(body),held);
  assert.ok(next);side.held.set(key,next);merged=hash(JSON.stringify(next.data));
 }
 return {ms,cpuMs,result:{status:res.status,sql:queries-before,misses:side.api.sharedClubValueMisses()-miss,etag:res.headers.get('etag'),body:hash(body),merged}};
}
async function pair(label,i,run){
 const times={};let result;
 for(const side of i%2?[...sides].reverse():sides){
  const out=await run(side);times[side.name]=out.ms;times[side.name+'Cpu']=out.cpuMs;
  if(result){assert.deepEqual(out.result,result,label+' '+i);checks++}else result=out.result;
 }
 if(i>=0){const samples=stats.get(label)??[];samples.push({...times,...result});stats.set(label,samples)}
 return result;
}
for(const side of sides)for(let i=0;i<3;i++)await read(side,'p4');
const state=await api.load(),expectedRewards=api.rewardsOf(state);
for(const side of sides)side.ledger=side.api.realmLedger(state,at);
for(const [role,id] of [['member','p4'],['owner','p0']]){
 const actor=state.accounts.find(a=>a.id===id);
 for(let i=-4;i<runs;i++){
  await pair(role+'-battle',i,side=>{
   const cpu=process.threadCpuUsage?.(),start=clock();let v;
   for(let j=0;j<8;j++)v=side.api.petBattleView(state,actor,side.ledger,now);
   const ms=(clock()-start)/8;
   const cpuMs=cpuSince(cpu,8);
   assert.deepEqual(v.rewards,expectedRewards);
   return {ms,cpuMs,result:{body:hash(JSON.stringify(v))}};
  });
  const reply=await pair(role+'-GET',i,side=>read(side,id));
  assert.equal(reply.status,200);assert.ok(reply.etag);
  const cached=await pair(role+'-304',i,side=>read(side,id,reply.etag));
  assert.equal(cached.status,304);
  if(i>=0)assert.deepEqual([reply.sql,cached.sql,reply.misses,cached.misses],[4,1,0,0]);
 }
}
// 旧校验码、短窗口、不同权限和草稿范围，逐次比较正文、过期时刻、SQL 数与历史缓存未命中次数。
const old=await pair('initial',-1,side=>read(side,'p4'));
for(const [i,offset] of [1,14999,15000,29999,30000,60000].entries()){
 now=at+offset;
 const res=await pair('window',i,side=>read(side,'p4',old.etag));
 assert.equal(res.status,offset<15000?304:200);
 for(const id of ['p1','p5'])for(const scope of [false,true])assert.equal((await pair('role',i,side=>read(side,id,old.etag,scope))).status,200);
}
const med=v=>{v.sort((a,b)=>a-b);return (v[(v.length-1)>>1]+v[v.length>>1])/2};
const mean=v=>+(v.reduce((n,x)=>n+x,0)/v.length).toFixed(3);
console.table([...stats].map(([label,rows])=>{
 const a=med(rows.map(x=>x.base)),b=med(rows.map(x=>x.current));
 return {label,n:rows.length,base:+a.toFixed(3),current:+b.toFixed(3),delta:Math.round((b/a-1)*100)+'%',faster:rows.filter(x=>x.current<x.base).length,
  ...(rows[0].baseCpu===undefined?{}:{baseCpu:mean(rows.map(x=>x.baseCpu)),currentCpu:mean(rows.map(x=>x.currentCpu))}),
  sql:rows.reduce((n,r)=>n+(r.sql??0),0),miss:rows.reduce((n,r)=>n+(r.misses??0),0),'304':rows.filter(r=>r.status===304).length};
}));
console.log({base,size,members,plain,viaReader,runs,checks});db.close();
