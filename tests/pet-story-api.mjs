import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {sqliteD1} from './helpers/sqlite-d1.mjs';
import {storyChoice} from './helpers/story-path.mjs';

mkdirSync('.test-output',{recursive:true});
const db=sqliteD1(),out=resolve('.test-output/pet-story-fixture.mjs');
globalThis.storyEnv={DB:db.db,CF_VERSION_METADATA:{id:'local',timestamp:''}};
globalThis.storyUser={userId:'p1'};
await build({stdin:{contents:`
 export {GET,POST} from './app/api/pet-story/route';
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
const url='https://club.example/api/pet-story';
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
const flow=async(user,branch)=>{
 globalThis.storyUser={userId:user};let v=await get();const history=new Set();let visits=0,steps=0,fights=0;
 while(!v.done){
  if(++visits>430)throw Error('剧情没有在合理步骤内完成 '+v.node);
  history.add(v.chapter);
  if(v.battle){steps++;v=await send({...action(v.battle),rev:v.rev});continue}
  if(v.canBegin){fights++;v=await send({type:'begin',rev:v.rev});continue}
  if(v.canContinue){v=await send({type:'continue',rev:v.rev});continue}
  const choice=storyChoice(v,branch,user==='p2');if(!choice)throw Error('没有剧情路线 '+v.node);
  v=await send({type:'choose',choice,rev:v.rev});
 }
 assert.deepEqual([...history],[1,2,3,4,5,6]);
 return {v,steps,visits,fights};
};
try{
 assert.equal((await api.GET()).headers.get('Cache-Control'),'private, no-store');
 globalThis.storyUser=null;await json(await api.GET(),401);
 globalThis.storyUser={userId:'p3'};await json(await api.GET(),403);
 globalThis.storyUser={userId:'p4'};await json(await api.GET(),403);
 globalThis.storyUser={userId:'p1'};
 assert.equal((await post({type:'continue',rev:0},'https://invalid.example')).status,403);
 await send({type:'claim',rev:0},409);
 await send({type:'begin',rev:0},409);
 await send({type:'move',rev:0,skill:'trusted',won:true},400);
 const one=await send({type:'continue',rev:0});assert.equal(one.node,'banks');
 await send({type:'continue',rev:0},409);
 const left=await send({type:'choose',choice:'left',rev:one.rev});assert.match(left.clues[0],/判|负/);
 const kept=await get();assert.equal(kept.node,left.node);
 const again=await send({type:'continue',rev:kept.rev});
 assert.ok(again.options.find(x=>x.id==='leave').locked);await send({type:'choose',choice:'leave',rev:again.rev},409);
 const heard=await send({type:'choose',choice:'sound',rev:again.rev});
 const checked=await send({type:'continue',rev:heard.rev});
 const reed=await send({type:'choose',choice:'leave',rev:checked.rev});
 const ink=await send({type:'continue',rev:reed.rev});const battle=await send({type:'begin',rev:ink.rev});
 assert.ok(battle.battle);assert.ok(!('seed' in battle.battle));
 const no=await send({type:'move',rev:battle.rev,skill:'forged'},409);assert.ok(no.error);
 const over=await send({type:'retreat',rev:battle.rev});assert.ok(!over.battle&&over.canBegin);
 const resumed=await send({type:'begin',rev:over.rev});assert.deepEqual((await get()).battle,resumed.battle);
 // 固定劣势夹具确实在战斗引擎里输（不是客户端报输或退战），并能续打。
 const key='story:first-match:v1:p1',saved=db.sql.prepare('SELECT payload FROM settings WHERE id=?').get(key);
 const losing=JSON.parse(saved.payload);
 losing.attempt.ours[0].hp=1;losing.attempt.theirs[0].hp=5000;losing.attempt.theirs[0].max=5000;losing.attempt.theirs[0].boost=20;
 db.sql.prepare('UPDATE settings SET payload=? WHERE id=?').run(JSON.stringify(losing),key);
 let fell=await get();
 for(let i=0;i<8&&fell.battle;i++)fell=await send({...action(fell.battle),rev:fell.rev});
 assert.ok(fell.canBegin&&fell.losses===1&&!fell.last.win);
 const first=await flow('p1','rescue');assert.equal(first.v.branch,'witness');
 // 双点只发一次，不依赖客户端去重。并发由 SQLite 真实乐观事务结算。
 const [pay1,pay2]=await Promise.all([post({type:'claim',rev:first.v.rev}),post({type:'claim',rev:first.v.rev})]);
 await json(pay1);await json(pay2);assert.equal((await get()).claimed,true);
 const second=await flow('p2','sealed');assert.equal(second.v.branch,'sealed');assert.ok(second.v.lines.some(x=>x.includes('密封署名')));assert.ok(second.v.clues.some(x=>x.includes('密封查阅栏')));assert.equal(second.v.claimed,false);
 assert.equal((await send({type:'claim',rev:second.v.rev})).claimed,true);
 await send({type:'claim',rev:0});
 const after=await api.load();
 for(const id of ['p1','p2']){
  assert.equal(api.treasureBalance(after,id,'pet')-api.treasureBalance(before,id,'pet'),first.v.reward);
  assert.deepEqual(after.players.find(p=>p.id===id).pets,before.players.find(p=>p.id===id).pets);
  assert.equal(after.treasureLedger.filter(x=>x.playerId===id&&x.requestId==='story:volume:reward:v1:namefall-1:'+id).length,1);
 }
 console.log('PASS 剧情 SQLite GET/POST：两成员、空背包、私有存档、双支、继续、退战、进度校验、并发领奖与正式宠不变',JSON.stringify({first:{visits:first.visits,steps:first.steps,fights:first.fights},second:{visits:second.visits,steps:second.steps,fights:second.fights}}));
}finally{Date.now=liveNow;db.close();delete globalThis.storyUser;delete globalThis.storyEnv}
