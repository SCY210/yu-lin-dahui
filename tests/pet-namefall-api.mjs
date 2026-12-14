import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {sqliteD1} from './helpers/sqlite-d1.mjs';

mkdirSync('.test-output',{recursive:true});
const db=sqliteD1(),out=resolve('.test-output/pet-namefall-fixture.mjs');
globalThis.storyEnv={DB:db.db,CF_VERSION_METADATA:{id:'local',timestamp:''}};
globalThis.storyUser={userId:'p1'};
await build({stdin:{contents:`
 export {GET,POST} from './app/api/pet-namefall/route';
 export {GET as OLDGET,POST as OLDPOST} from './app/api/pet-story/route';
 export {volumeReward,payStoryVolume} from './lib/pet-story-volume-rewards';
 export {appendTreasureLedger} from './lib/domain/treasure-ledger';
 export {load,save} from './lib/store';
 export {loadClubState} from './lib/club-maintenance';
 export {club} from './tests/helpers/performance-fixture';
 export {emptyState} from './lib/domain/types';
 export {treasureBalance} from './lib/domain/treasure-ledger';
 export {storyNodes} from './lib/domain/pet-story-script';
 export {initialStory,stepStory,viewStory} from './lib/domain/pet-story';
 `,loader:'ts',resolveDir:process.cwd()},bundle:true,format:'esm',platform:'node',outfile:out,plugins:[{name:'offline',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'offline'}));
 b.onResolve({filter:/^\.\.\/\.\.\/\.\.\/lib\/auth$/},()=>({path:'auth',namespace:'offline'}));
 b.onLoad({filter:/.*/,namespace:'offline'},args=>({contents:args.path==='env'?'export const env=globalThis.storyEnv':'export const getAppUser=async()=>globalThis.storyUser'}));
}}]});
const api=await import(pathToFileURL(out).href),{s}=api.club(2,22),now=Date.now();
s.players[1].pets={items:[{id:'p1-real-pet',kind:'fire',source:'draw',at:now,affinity:30,fight:{hp:30,at:now}}],sorties:[now-30000],potions:{heal:1}};
s.players[2].pets=undefined;s.players[3].enabled=false;s.players[4].guestEventId='test-guest';
await api.save(s,'seed',api.emptyState());
for(const key of ['owner-request:correct-thursday-oct8-date:v1','owner-request:thursday-six-equal-337:v1']){const prior=await api.load();await api.save(structuredClone(prior),key,prior)}
const before=await api.load();
const oldPost=(cmd)=>api.OLDPOST(new Request('https://club.example/api/pet-story',{method:'POST',headers:{origin:'https://club.example','Content-Type':'application/json'},body:JSON.stringify(cmd)}));
const url='https://club.example/api/pet-namefall';
const liveNow=Date.now;let clock=liveNow();
Date.now=()=>clock;
const post=(cmd,origin='https://club.example')=>{clock+=550;return api.POST(new Request(url,{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(cmd)}));};
const json=async(res,status=200)=>{const body=await res.json();assert.equal(res.status,status,JSON.stringify(body));return body};
const send=(cmd,status=200)=>post(cmd).then(r=>json(r,status));
const get=()=>api.GET().then(r=>json(r));
const score={pojun:3,shenlei:3,sanmei:3,xuanbing:2.9,quake:2.2,thunder:2.25,tailwind:2,plume:1.75,storm:2,coil:1.9,mountain:1.8,gust:1.8,surge:1.8,roar:1.7,jade:1.1};
const action=b=>{
 if(b.replace)return {type:'switch',to:b.switches[0].to};
 const current=b.ours[b.active[0]],other=b.theirs[b.active[1]];
 const alternate=b.switches[0];
 if(alternate&&b.theirs.length===2&&b.active[0]!==b.active[1]&&current.hp/current.max>.3&&b.ours[alternate.to].hp>b.ours[alternate.to].max*.65)return {type:'switch',to:alternate.to};
 const need=current.hp/current.max<.36&&other.hp/other.max>.3;
 const moves=[...b.actions].sort((a,d)=>((need&&/回复/.test(d.effect)?3.9:score[d.id]??.9))-((need&&/回复/.test(a.effect)?3.9:score[a.id]??.9)));
 return {type:'move',skill:moves[0].id};
};
const user=id=>{globalThis.storyUser=id?{userId:id}:null};
const legacy=(id,claimed=false)=>db.sql.prepare('INSERT INTO settings(id,payload) VALUES(?,?)').run('story:first-match:v1:'+id,JSON.stringify({version:1,rev:9,node:'done',clues:[],losses:0,...(claimed?{claimed:true}:{})}));
const earned=async id=>(await api.load()).treasureLedger.filter(r=>r.playerId===id&&r.requestId?.startsWith('story:')).map(r=>r.delta);
try{
 assert.equal(api.volumeReward({id:'registered-test-2',ordinal:2}),400);
 assert.equal(api.volumeReward({id:'registered-test-3',ordinal:3}),600);
 user(null);await json(await api.GET(),401);
 user('p3');await json(await api.GET(),403);
 user('p4');await json(await api.GET(),403);
 user('p1');
 let v=await get();
 assert.equal(v.reward,200);assert.equal(v.volumeId,'namefall-1');
 assert.equal(v.startedAt,null);assert.equal(v.finishedAt,null);
 await send({type:'claim',rev:0},409);await send({type:'claimLegacy',rev:0},409);
 await send({type:'continue',node:'done',rev:0},400);
 await send({type:'claim',volume:2,rev:0},400);
 assert.deepEqual(await earned('p1'),[]);
 const seed=crypto.getRandomValues.bind(crypto);
 crypto.getRandomValues=array=>{if(array instanceof Uint32Array&&array.length===1){array[0]=518;return array}return seed(array)};
 const chapters=new Set();
 for(let i=0;!v.done;i++){
  assert.ok(i<210,JSON.stringify({node:v.node,battle:v.battle}));
  chapters.add(v.chapter);
  if(v.battle)v=await send({...action(v.battle),rev:v.rev});
  else if(v.canBegin)v=await send({type:'begin',rev:v.rev});
  else if(v.canContinue)v=await send({type:'continue',rev:v.rev});
  else v=await send({type:'choose',choice:v.options.find(o=>!o.locked).id,rev:v.rev});
 }
 assert.deepEqual([...chapters],[1,2,3,4,5,6]);
 assert.ok(v.finishedAt>=v.startedAt);assert.equal(v.node,'done');
 const oldRev=v.rev,from=v.startedAt,until=v.finishedAt;
 db.injectFailure(q=>q.startsWith('INSERT INTO treasureLedger'));
 try{await send({type:'claim',rev:oldRev},503)}finally{db.injectFailure(null)}
 assert.deepEqual(await earned('p1'),[]);
 assert.equal((await get()).claimed,false);
 const pays=await Promise.all([post({type:'claim',rev:oldRev}),post({type:'claim',rev:oldRev})]);
 await json(pays[0]);await json(pays[1]);assert.deepEqual(await earned('p1'),[200]);
 v=await get();assert.equal(v.claimed,true);
 v=await send({type:'restart',rev:v.rev});
 assert.equal(v.node,'shore');assert.equal(v.startedAt,from);assert.equal(v.finishedAt,until);assert.equal(v.claimed,true);
 // Historical paid path uses the genuine old commit, ledger row and server completion; legacy and new claim endpoints race.
 user('p2');legacy('p2',true);
 const original=await api.load(),withEight={...original,treasureLedger:original.treasureLedger.slice()};
 api.appendTreasureLedger(withEight,{playerId:'p2',delta:8,kind:'prize',reason:'《没写完的第一场》剧情结卷',actor:'p2',at:Date.now(),requestId:'story:first-match:reward:v1:p2'});
 await api.save(withEight,'story:first-match:reward:v1:p2',original);
 v=await get();assert.deepEqual(v.legacy,{eligible:true,claimed:false,remaining:192,conflict:false});
 const split=await Promise.all([post({type:'claimLegacy',rev:v.rev}),oldPost({type:'claim',rev:9})]);
 await json(split[0]);await json(split[1]);assert.deepEqual((await earned('p2')).sort((a,b)=>a-b),[8,192]);
 assert.equal((await get()).legacy.claimed,true);
 await send({type:'claimLegacy',rev:0});assert.equal((await earned('p2')).length,2);
 user('p5');legacy('p5');
 assert.equal((await get()).legacy.remaining,200);
 await send({type:'claimLegacy',rev:0});
 await json(await oldPost({type:'claim',rev:0}));
 assert.deepEqual(await earned('p5'),[200]);
 user('p6');legacy('p6',true);
 assert.equal((await get()).legacy.conflict,true);
 await send({type:'claimLegacy',rev:0},409);assert.deepEqual(await earned('p6'),[]);
 // A legacy payment made by the same account on a formerly linked profile must not mint another 200.
 user('p7');legacy('p7');
 const rebound=await api.load(),withForeign={...rebound,treasureLedger:rebound.treasureLedger.slice()};
 api.appendTreasureLedger(withForeign,{playerId:'p8',delta:8,kind:'prize',reason:'《没写完的第一场》剧情结卷',actor:'p7',at:Date.now(),requestId:'story:first-match:reward:v1:p8'});
 await api.save(withForeign,'story:first-match:reward:v1:p8',rebound);
 await send({type:'claimLegacy',rev:0},409);assert.deepEqual(await earned('p7'),[]);
 assert.deepEqual((await api.load()).players.find(p=>p.id==='p1').pets,before.players.find(p=>p.id==='p1').pets);
 console.log('PASS 失名夜奖励：六章真实通关、试阅无资格、200/192补领、跨入口并发、重玩、时间戳、回滚、老记录冲突和正式宠隔离');
}finally{Date.now=liveNow;db.close();delete globalThis.storyUser;delete globalThis.storyEnv}
