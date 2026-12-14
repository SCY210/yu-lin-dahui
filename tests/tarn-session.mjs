// 只在内存数据库中使用虚构账号、规则和余额，测试完整的客户端与服务端协议。
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {sqliteD1} from './helpers/sqlite-d1.mjs';

mkdirSync('.test-output',{recursive:true});
const db=sqliteD1();
globalThis.tarnTest={DB:db.db,CF_VERSION_METADATA:{id:'local',timestamp:''}};
await build({stdin:{contents:`
 export {tarnCommand} from './lib/tarn-session';
 export {createTarnProgress} from './lib/client/tarn-progress';
 export {load,save,readClubSnapshot} from './lib/store';
 export {loadClubState} from './lib/club-maintenance';
 export {club} from './tests/helpers/performance-fixture';
 export {emptyState} from './lib/domain/types';
 export {appendTreasureLedger,treasureBalance} from './lib/domain/treasure-ledger';
`,loader:'ts',resolveDir:process.cwd()},bundle:true,format:'esm',platform:'node',outfile:'.test-output/tarn-session.mjs',plugins:[{name:'offline',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'offline'}));
 b.onLoad({filter:/.*/,namespace:'offline'},()=>({contents:'export const env=globalThis.tarnTest'}));
}}]});
const api=await import('../.test-output/tarn-session.mjs');
const realNow=Date.now;let time=Date.parse('2026-12-13T10:00:00Z');Date.now=()=>time;
const demo={
 fee:10,pets:{fire:{},water:{}},
 fresh:()=>({readyAt:0,balance:0,coins:0,run:null,last:null,log:[],miss:0,wins:0}),
 refresh:s=>s,
 begin(s,tide,at){
  if(s.run||s.readyAt>at||s.zone>0||s.balance<10)return false;
  s.balance-=10;s.run={phase:'fight',wave:0,spent:0,picks:[],hp:10};return true;
 },
 choose(r,x){if(!r.picks.includes(x))return false;r.wave++;r.picks=[];r.phase='fight';return true},
 advance(r,x){
  if(!['hit','miss'].includes(x))return null;
  r.spent++;
  if(x==='miss')r.phase='lost';
  else if(r.spent%2===0){r.phase=r.wave===2?'won':'choice';r.picks=['dew','wall']}
  return true;
 },
 finish(s,random,at){
  const run=s.run;if(!run)return null;
  if(run.phase==='won'){s.coins+=7;s.wins++;s.miss++}
  s.readyAt=at+900000;s.run=null;
  s.last={result:run.phase,turns:run.spent,draw:random()};
  s.log.unshift(s.last);return s.last;
 }
};
const versions={current:'one',rules:new Map([['one',demo]]),lockLoadout:(state,player)=>player.id!=='p8'};
const selection={zone:0,lead:'fire',ally:'water'};
const enter=(id=crypto.randomUUID())=>({type:'enter',id,...selection});
const wave=(id,n,more={})=>({id,type:'wave',wave:n,moves:['hit','hit'],...(n?{choice:'dew'}:{}),...more});
const call=(actor,command)=>api.tarnCommand({userId:actor},{actor,command},versions);
const resume=actor=>call(actor,{type:'resume'});
const wallet=async actor=>api.treasureBalance(await api.load(),actor,'pet');
const snapshot=async()=>{const {revision,cursor}=await api.readClubSnapshot();return [revision,cursor]};
const fail=async(test,fn)=>{
 db.injectFailure(test);try{await assert.rejects(fn,/Injected database failure/)}finally{db.injectFailure(null)}
};
try{
 const {s}=api.club(2,22);
 for(const p of s.players)api.appendTreasureLedger(s,{playerId:p.id,delta:200,kind:'grant',currency:'pet',reason:'测试',actor:'p0',at:time-20000,requestId:crypto.randomUUID()});
 s.players[4].enabled=false;
 await api.save(s,'seed',api.emptyState());
 for(const key of ['owner-request:correct-thursday-oct8-date:v1','owner-request:thursday-six-equal-337:v1']){const prior=await api.load();await api.save(structuredClone(prior),key,prior)}
 await api.loadClubState({incremental:true,shared:true});
 const actor='p1',other='p2',req=enter(),before=await wallet(actor),base=await snapshot();
 assert.equal(await resume(actor),null);
 await assert.rejects(resume('outside'),e=>e.status===403);
 await assert.rejects(call('p4',enter()),e=>e.status===403);
 const rejectedBalance=await wallet('p8');
 await assert.rejects(call('p8',enter()),e=>e.status===409);
 assert.equal(await wallet('p8'),rejectedBalance);
 assert.equal(await resume('p8'),null);
 await assert.rejects(api.tarnCommand({userId:other},{actor,command:req},versions),e=>e.status===409);
 for(const input of [{...req,balance:9999},{...req,lead:'unknown'},{...req,zone:2},{...req,ally:req.lead}])await assert.rejects(call(actor,input));
 await fail(q=>q.startsWith('INSERT INTO settings(id,payload) VALUES(?,CASE'),()=>call(actor,req));
 assert.equal(await wallet(actor),before);
 assert.deepEqual(await snapshot(),base);
 const entries=await Promise.all(Array.from({length:8},()=>call(actor,req)));
 assert.ok(entries.every(r=>r.id===req.id&&r.next===0));
 assert.equal(await wallet(actor),before-10);
 assert.equal((await snapshot())[0],base[0]+1);
 await assert.rejects(call(actor,enter()),e=>e.status===409);
 await assert.rejects(call(actor,{...req,lead:'water',ally:'fire'}),e=>e.status===409);
 const clean=await snapshot();
 const one=wave(req.id,0);
 for(const bad of [{...one,coins:100},wave(req.id,1),{...one,moves:['hit']},{...one,moves:['hit','hit','hit']},{...one,moves:['invalid']},{...one,moves:Array(81).fill('hit')}]){
  await assert.rejects(call(actor,bad));
 }
 await assert.rejects(call(other,one),e=>e.status===409);
 assert.equal((await resume(actor)).next,0);
 const first=await Promise.all(Array.from({length:8},()=>call(actor,one)));
 for(const x of first)assert.deepEqual(x,first[0]);
 assert.equal(first[0].next,1);
 await assert.rejects(call(actor,{...one,moves:['miss']}),e=>e.status===409);
 versions.current='two';versions.rules.set('two',{...demo,fee:12,advance(){throw Error('旧局不能使用新规则')}});
 await assert.rejects(call(actor,wave(req.id,1,{choice:'unknown'})));
 assert.equal((await call(actor,wave(req.id,1))).next,2);
 const last=wave(req.id,2);
 await fail(q=>q.startsWith('UPDATE settings SET payload='),()=>call(actor,last));
 assert.equal((await resume(actor)).coins,0);
 const results=await Promise.all(Array.from({length:12},()=>call(actor,last)));
 for(const x of results)assert.deepEqual(x,results[0]);
 assert.equal(results[0].result.result,'won');
 assert.equal(results[0].coins,7);
 assert.equal(results[0].readyAt,time+900000);
 assert.equal((await resume(actor)).run,null);
 assert.deepEqual(await snapshot(),clean,'三波和个人结算不得改变全站版本或增量游标');
 const personal=JSON.parse(db.sql.prepare("SELECT payload FROM settings WHERE id='tarn:v1:p1'").get().payload);
 assert.equal(personal.state.log.length,1);assert.equal(personal.state.miss,1);assert.equal(personal.state.wins,1);
 assert.equal(await wallet(actor),before-10);
 versions.current='one';
 const later=enter();time+=899999;await assert.rejects(call(actor,later));
 time++;assert.equal((await call(actor,later)).id,later.id);
 await assert.rejects(call(actor,last));
 const quit=await call(actor,wave(later.id,0,{moves:[],quit:true}));
 assert.equal(quit.result.result,'quit');assert.equal(quit.coins,7);
 time+=900000;await assert.rejects(call(actor,req),e=>e.status===409);
 assert.equal(await wallet(actor),before-20);
 const memory=new Map(),storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
 let requests=0,lost=false;
 const client=()=>api.createTarnProgress({accountId:other,storage,send:async msg=>{
  requests++;const reply=await api.tarnCommand({userId:other},msg,versions);
  if(lost){lost=false;throw Error('lost')}
  return reply;
 }});
 let c=client();
 await c.enter(selection);c.move('hit');
 assert.equal(requests,1);
 c=client();await c.resume();assert.deepEqual(c.state().draft.moves,['hit']);
 c.move('hit');const a=c.checkpoint(),b=c.checkpoint();assert.equal(a,b);await a;
 c.choose('dew');c.move('hit');c.move('hit');lost=true;await assert.rejects(c.checkpoint(),/lost/);
 assert.equal((await c.retry()).next,2);
 c.choose('wall');c.move('hit');c.move('hit');lost=true;await assert.rejects(c.checkpoint(),/lost/);
 c=client();const final=await c.resume();
 assert.equal(final.coins,7);assert.equal(c.state().pending,false);assert.equal(c.state().draft,null);
 assert.equal(await resume('p3'),null);
 // 隐私模式禁用浏览器存储时仍能在本页继续，换设备只能拿到已确认的波次。
 const unavailable=()=>{throw Error('no storage')};
 const incognito=api.createTarnProgress({accountId:'p3',storage:{getItem:unavailable,setItem:unavailable,removeItem:unavailable},
  send:msg=>api.tarnCommand({userId:'p3'},msg,versions)});
 await incognito.resume();await incognito.enter(selection);
 assert.equal(incognito.state().persistent,false);
 incognito.move('miss');
 const lostRun=await incognito.checkpoint();
 assert.equal(lostRun.result.result,'lost');assert.equal(lostRun.coins,0);
 const stopping=enter();
 await call('p6',stopping);await call('p6',wave(stopping.id,0));
 const leaving=await call('p6',wave(stopping.id,1,{choice:undefined,moves:[],quit:true}));
 assert.equal(leaving.result.result,'quit');
 assert.equal(leaving.coins,0);
 // 开局后账号停用，不再允许交回动作。恢复后仍是未结算的本局。
 const active=enter();await call('p7',active);
 const enabled=db.sql.prepare("UPDATE players SET payload=json_set(payload,'$.enabled',json(?)) WHERE id='p7'");
 enabled.run('false');await assert.rejects(call('p7',wave(active.id,0)),e=>e.status===403);
 enabled.run('true');assert.equal((await resume('p7')).next,0);
 // 同账号不同设备提交相互矛盾的行动时，仅一份能生效。
 const race=await Promise.allSettled([call('p7',wave(active.id,0)),call('p7',wave(active.id,0,{moves:['miss']}))]);
 assert.equal(race.filter(x=>x.status==='fulfilled').length,1);
 assert.equal(race.find(x=>x.status==='rejected').reason.status,409);
 assert.equal((await resume('p7')).next,1);
 console.log('PASS 副本：同一局扣费、三波提交、并发与断线重试、奖励回滚、跨账号、冷却和版本隔离');
}finally{Date.now=realNow;db.close();delete globalThis.tarnTest}
