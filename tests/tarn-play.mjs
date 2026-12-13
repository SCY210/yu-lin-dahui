import assert from 'node:assert/strict';
import {makeFixture} from './helpers/tarn-fixture.mjs';

const f=await makeFixture();
const {route,api,T,db,lead,ally,stored,egg,wallet}=f;
const message=command=>({actor:'p1',command,...(command.type==='enter'?{price:10}:{})});
const send=async(command,status=200)=>{
 const res=await route(message(command)),body=await res.json();
 assert.equal(res.status,status,JSON.stringify(body).slice(0,200));return body;
};
const resume=()=>send({type:'resume'});
const entry=()=>({type:'enter',id:crypto.randomUUID(),zone:0,lead,ally});
try{
 const before=await wallet();
 assert.equal((await route(message(entry()),'https://invalid.example')).status,403);
 globalThis.tarnUser=null;assert.equal((await route(message(entry()))).status,401);
 globalThis.tarnUser={userId:'p1'};
 assert.equal((await route({...message(entry()),actor:'p2'})).status,409);
 assert.equal((await route({...message(entry()),price:1})).status,409);
 const {pets,state}=await resume();
 assert.equal(state,null);assert.equal(pets.length,6);
 assert.ok(!pets.some(p=>[stored,egg].includes(p.id)));
 assert.ok(T.noBasic(pets[0]));assert.deepEqual(pets[0].moves.map(m=>m.lv),[4,3,4,4]);
 for(const id of [stored,egg,f.s.players[2].pets.items[0].id])await send({...entry(),lead:id},409);
 await send({...entry(),zone:1},409);
 assert.equal(await wallet(),before);
 const req=entry(),opened=await send(req);
 assert.equal((await wallet()),before-10);assert.equal(opened.state.id,req.id);
 const original=opened.state.run.team.lead;
 assert.deepEqual(original,pets[0]);
 assert.equal((await send(req)).state.id,req.id);
 const broken={type:'wave',id:req.id,wave:0,moves:['basic']};
 await send(broken,409);
 await send({...broken,moves:['parry']},409);
 await send({...broken,moves:[],coins:90},400);
 const saved=await api.load(),updated=structuredClone(saved);
 updated.players[1].pets.items[0].loadout=['basic'];
 const changed={...opened.state.run.rewards,base:[16,24,50],daily:10,marks:[3,4,6],chance:[100,100,100],lunaChance:100};
 api.changeTarnRewards(updated,updated.accounts.find(a=>a.id==='p0'),changed,Date.now());
 await api.save(updated,'change-kit',saved);
 assert.deepEqual((await resume()).state.run.team.lead,original);
 assert.equal((await resume()).rewards.base[0],16);
 assert.equal((await resume()).state.run.rewards.base[0],4,'已入潭仍按原值');
 const checkpoint=async(value)=>{
  const r=structuredClone(value.run);
  const c={type:'wave',id:value.id,wave:value.next,moves:[]};
  if(r.phase==='choice'){c.choice=T.recommend(r);assert.ok(T.choose(r,c.choice))}
  while(r.phase==='fight'){
   const k=T.suggest(r);c.moves.push(k);assert.ok(T.advance(r,k,()=>0));
  }
  const done=(await send(c)).state;
  assert.equal((await send(c)).state.coins,done.coins);
  return done;
 };
 let v=opened.state;
 for(let i=0;i<3;i++){assert.equal(v.next,i);v=await checkpoint(v)}
 assert.equal(v.run,null);assert.ok(v.result.win);
 assert.equal(v.result.gain,10);assert.equal(v.profile.bonus,2);assert.equal(v.result.drops.length,1);
 assert.equal(v.profile.log.length,1);assert.equal(v.coins,10);assert.equal(await wallet(),before-10);
 await send(entry(),409);
 const seal=v.result.drops[0];
 await send({type:'wear',aura:'',equipped:[seal,seal]},409);
 await send({type:'wear',aura:'luna',equipped:[]},v.result.luna?200:409);
 await send({type:'wear',aura:'',equipped:[]});
 assert.deepEqual((await resume()).state.profile.equipped,[]);
 const order={type:'buy',id:crypto.randomUUID(),item:'fruit',week:v.profile.week,price:8};
 await send({...order,price:2},409);
 await send({...order,week:v.profile.week-1},409);
 db.injectFailure(q=>q.startsWith('INSERT INTO settings(id,payload) VALUES(?,CASE'));
 try{await assert.rejects(api.playTarn('p1',message(order)),/Injected database failure/)}finally{db.injectFailure(null)}
 assert.equal((await resume()).state.coins,10);
 assert.equal((await api.load()).players[1].pets.fruits??0,0);
 const orders=await Promise.all([send(order),send(order),send(order)]);
 assert.ok(orders.every(x=>x.state.coins===2));
 assert.equal((await api.load()).players[1].pets.fruits,1);
 assert.equal((await resume()).state.profile.used.fruit,1);
 const noPets=await api.playTarn('p3',{actor:'p3',command:{type:'resume'}});
 assert.deepEqual(noPets.pets,[]);
 const oldNow=Date.now;
 try{
  Date.now=()=>v.readyAt+100;
  await send({...entry(),rewardRevision:0},409);
  assert.equal(await wallet(),before-10);
  const second=await send({...entry(),rewardRevision:1});
  assert.equal(second.state.run.rewards.revision,1);
  let state=second.state;
  for(let i=0;i<3;i++)state=await checkpoint(state);
  assert.equal(state.result.win,true);
  assert.equal(state.result.base,16);assert.equal(state.result.bonus,10);
  assert.equal(state.result.drops.length,4);assert.ok(state.profile.owned.includes('luna'));
  assert.equal(await wallet(),before-20);
 }finally{Date.now=oldNow}
 console.log('PASS 落羽潭实战：身份与归属、仓库与蛋、招式快照、三波一次扣费、冷却、羽印、兑换重试和回滚');
}finally{db.close();delete globalThis.tarnEnv;delete globalThis.tarnUser}
