import assert from 'node:assert/strict';
import {makeFixture} from './helpers/tarn-fixture.mjs';
import {verifyDepths} from './helpers/tarn-depths.mjs';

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
  // 另设兑换货架，不重算已付费的本局掉落，也不增加原有的入潭奖励版本。
  const catalog=[
   {id:'fruit',price:8,limit:2},{id:'peach',price:2,limit:2},{id:'revive',price:3,limit:1},
   {id:'break',price:4,limit:1},{id:'firefly',price:1,limit:0},{id:'heal',price:1,limit:1},{id:'learn',price:1,limit:1}
  ];
  const publish=async items=>{
   const before=await api.load(),next=structuredClone(before),revision=before.settings.tarnExchange?.revision??0;
   api.changeTarnExchange(next,next.accounts.find(a=>a.id==='p0'),{revision,items},Date.now());
   await api.save(next,'shop-'+revision,before);
   assert.deepEqual(next.settings.tarnRewards,before.settings.tarnRewards);
  };
  await publish(catalog);
  const updated=await resume();
  assert.deepEqual(updated.state.run,second.state.run);
  assert.deepEqual(updated.exchange,{revision:1,items:catalog});
  const buy=(item,price,exchangeRevision=1)=>({type:'buy',id:crypto.randomUUID(),week:updated.state.profile.week,item,price,exchangeRevision});
  await send(buy('peach',2),409);
  let state=second.state;
  for(let i=0;i<3;i++)state=await checkpoint(state);
  assert.equal(state.result.win,true);
  assert.equal(state.result.base,16);assert.equal(state.result.bonus,10);
  assert.equal(state.result.drops.length,4);assert.ok(state.profile.owned.includes('luna'));
  assert.equal(await wallet(),before-20);
  const start=state.coins;
  const stock=async()=>((await api.load()).players.find(p=>p.id==='p1').pets);
  const rawSave=()=>db.sql.prepare("SELECT payload FROM settings WHERE id='tarn:v1:p1'").get().payload;
  const beforeBuy=rawSave(),club=await api.load();
  await send(buy('fruit',8,0),409);await send({...order,id:crypto.randomUUID(),week:state.profile.week},409);
  await send(buy('peach',1),409);await send(buy('sun',360),409);
  await send(buy('luna',1),400);await send(buy('coins',1),400);
  await send({...buy('break',4),count:2},400);
  assert.equal(rawSave(),beforeBuy);assert.deepEqual(await api.load(),club);

  const first=buy('peach',2);
  // 在同一批次写入背包和审计后模拟货架版本冲突，整个批次必须回滚，原订单可重试。
  db.injectFailure(q=>{
   if(q.startsWith('INSERT INTO settings(id,payload) VALUES(?,CASE'))
    db.sql.prepare("UPDATE settings SET payload=json_set(payload,'$.tarnExchange.revision',9) WHERE id='club'").run();
   return false;
  });
  try{await send(first,409)}finally{db.injectFailure(null)}
  assert.equal(rawSave(),beforeBuy);assert.deepEqual(await api.load(),club);
  const replies=await Promise.all([send(first),send(first),send(first)]);
  assert.ok(replies.every(x=>x.state.coins===start-2));
  assert.equal((await stock()).peaches,1);
  await send({...first,item:'break',price:4},409);
  await send(buy('peach',2));await send(buy('peach',2),409);
  await send(buy('break',4));await send(buy('revive',3));await send(buy('firefly',1));await send(buy('firefly',1),409);
  const got=await stock();
  assert.equal(got.peaches,2);assert.equal(got.breaks,1);assert.equal(got.potions.revive,1);assert.equal(got.revives,undefined);
  assert.equal((await resume()).state.coins,start-12);
  const sold=(await api.load()).audits.filter(x=>x.action==='tarnExchange'&&x.changes.exchangeRevision===1);
  assert.equal(sold.length,5);assert.equal(sold.filter(x=>x.changes.requestId===first.id).length,1);

  await publish(catalog.filter(x=>x.id!=='peach'&&x.id!=='firefly'));
  await send({type:'wear',aura:'',equipped:[]});await send({type:'wear',aura:'firefly',equipped:[]});
  assert.equal((await resume()).state.profile.aura,'firefly');
  await send(first);assert.equal((await stock()).peaches,2,'货架变化后重放已提交订单仍不扣款');
  await publish(catalog.map(x=>x.id==='peach'?{...x,limit:1}:x));
  await send(buy('peach',2,3),409);
  await send(buy('firefly',1,3),409);
  assert.equal((await resume()).state.profile.used.peach,2);
  const previous=await api.load(),full=structuredClone(previous);
  Object.assign(full.players.find(p=>p.id==='p1').pets,{fruits:50,peaches:50,potions:{heal:20,revive:20,wisdom:60}});
  await api.save(full,'fill-pockets',previous);
  // 下一周已经重置周限，仍受储物戒上限保护。
  Date.now=()=>v.readyAt+100+7*86400000;
  const newWeek=(await resume()).state.profile.week;
  const frozen=await api.load(),personal=rawSave();
  for(const item of catalog.filter(x=>['fruit','heal','revive','learn','peach'].includes(x.id))){
   const refused=await send({...buy(item.id,item.price,3),week:newWeek},409);
   assert.match(refused.error,/已满/);
  }
  assert.equal(rawSave(),personal);assert.deepEqual(await api.load(),frozen);
  assert.equal(await wallet(),before-20,'只消耗月羽，不改灵兽币余额');
 }finally{Date.now=oldNow}
 console.log('PASS 落羽潭实战：身份与归属、仓库与蛋、招式快照、三波一次扣费、冷却、羽印、兑换重试和回滚');
}finally{db.close();delete globalThis.tarnEnv;delete globalThis.tarnUser}

await verifyDepths();
