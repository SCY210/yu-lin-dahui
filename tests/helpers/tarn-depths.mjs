import assert from 'node:assert/strict';
import {makeFixture} from './tarn-fixture.mjs';

/** 内存 D1 配合真实的个人存档、请求校验和浏览器波次草稿。固定潮汐和奇遇，不替换关卡判定。 */
export async function verifyDepths(){
 const {route,api,T,db,ally,wallet}=await makeFixture('depths');
 const now=Date.now,random=crypto.getRandomValues;
 let clock=Date.parse('2026-12-14T12:00:00Z');
 Date.now=()=>clock;
 crypto.getRandomValues=function(a){
  if(a instanceof Uint32Array&&a.length===1){a[0]=Math.floor(.4*2**32);return a}
  return random.call(this,a);
 };
 try{
  const actor='p1',message=command=>({actor,command,...(command.type==='enter'?{price:T.cost}:{})});
  const send=async(command,status=200)=>{
   const response=await route(message(command)),body=await response.json();
   assert.equal(response.status,status,JSON.stringify(body).slice(0,200));return body;
  };
  const raw=()=>db.sql.prepare("SELECT payload FROM settings WHERE id='tarn:v1:p1'").get()?.payload;
  const before=await api.load(),next=structuredClone(before);
  const items=next.players.find(p=>p.id===actor).pets.items;
  for(const p of items.filter(p=>p.kind==='turtle'||p.kind==='water')){
   p.affinity=api.affinityFor(25,p.kind);p.nature='calm';
  }
  const lead=items.find(p=>p.kind==='turtle').id;
  await api.save(next,'depth-kit',before);
  const selection=zone=>({zone,lead,ally});
  const entry=(zone,rewardRevision=0)=>({type:'enter',id:crypto.randomUUID(),...selection(zone),rewardRevision});
  const resume=()=>send({type:'resume'});
  const saved=await wallet();
  assert.equal((await resume()).pets.find(p=>p.id===lead).level,25);
  for(const zone of [1,2,3,4])await send(entry(zone),409);
  for(const zone of [-1,1.2,5])await send(entry(zone),400);
  assert.equal(raw(),undefined);assert.equal(await wallet(),saved);
  const attempt=entry(3);
  assert.equal((await route({...message(attempt),actor:'p2'})).status,409);
  globalThis.tarnUser={userId:'p4'};
  assert.equal((await route({...message(attempt),actor:'p4'})).status,403);
  globalThis.tarnUser={userId:actor};
  let lose='',moves=0;
  const storage=new Map(),wire=[];
  const client=()=>api.createTarnProgress({accountId:actor,storage:{
   getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)
  },send:async({command})=>{
   wire.push(command);
   const response=await route(message(command)),data=await response.json();
   if(!response.ok)throw Error(data.error);
   if(lose===command.type){lose='';throw Error('回复丢失')}
   return data.state;
  }});
  let c=client();
  async function wave(value,{drop=false,reload=false,blind=false}={}){
   const r=structuredClone(value.run);
   if(r.phase==='choice'){
    const pick=T.recommend(r);c.choose(pick);assert.ok(T.choose(r,pick));
   }
   const calls=wire.length;
   while(r.phase==='fight'){
    const k=blind?T.available(r)[0].id:T.suggest(r);
    c.move(k);assert.ok(T.advance(r,k,()=>0));moves++;
    if(reload&&r.phase==='fight'){
     reload=false;c=client();const back=await c.resume(),local=c.state().draft;
     const restored=structuredClone(back.run);
     if(local.choice)assert.ok(T.choose(restored,local.choice));
     for(const m of local.moves)assert.ok(T.advance(restored,m,()=>0));
     assert.deepEqual(restored,r,'切回时按已确认波次和本机出招逐步恢复');
    }
   }
   assert.ok(wire.length-calls<=1,'每次按招不发送请求');
   if(drop){
    lose='wave';await assert.rejects(c.checkpoint(),/回复丢失/);
    const ack=await c.retry();assert.deepEqual(wire.at(-1),wire.at(-2));return ack;
   }
   return c.checkpoint();
  }
  // 旧存档：第一波已提交，三项胜场，尚未引入入潭奖励快照。仅恢复，不迁移、不收费。
  let v=await c.enter(selection(0));assert.equal(v.rules,'tarn-2');
  v=await wave(v);assert.equal(v.next,1);
  const record=JSON.parse(raw());record.rules='tarn-1';record.state.wins=[0,0,0];
  record.state.counts=[0,15,15,0,0,0];record.state.equipped=[1,2];delete record.state.run.rewards;
  db.sql.prepare("UPDATE settings SET payload=? WHERE id='tarn:v1:p1'").run(JSON.stringify(record));
  const old=raw();c=client();v=await c.resume();
  assert.equal(v.rules,'tarn-1');assert.equal(v.next,1);assert.equal(raw(),old);
  assert.deepEqual(v.run,record.state.run);assert.deepEqual(v.profile.wins,[0,0,0,0,0]);
  v=await wave(v,{reload:true});v=await wave(v,{drop:true});
  assert.equal(v.result.base,4);assert.deepEqual(v.profile.wins,[1,0,0,0,0]);assert.equal(await wallet(),saved-10);
  await send({type:'wear',equipped:[1,2],aura:''});
  for(const zone of [1,2]){
   await send(entry(zone),409);clock=v.readyAt;
   await send(entry(zone+1),409);
   v=await c.enter({...selection(zone),rewardRevision:0});
   assert.equal(v.rules,'tarn-2');assert.equal(v.run.zone,zone);
   while(v.run)v=await wave(v);
   assert.ok(v.result.win);assert.equal(v.result.base,[4,12,30][zone]);
  }
  assert.deepEqual(v.profile.wins,[1,1,1,0,0]);assert.equal(await wallet(),saved-30);
  clock=v.readyAt;
  await send(entry(4),409);
  const edit=async settings=>{
   const prev=await api.load(),updated=structuredClone(prev);
   const owner=updated.accounts.find(a=>a.id==='p0');
   assert.throws(()=>api.changeTarnRewards(updated,updated.accounts.find(a=>a.id===actor),settings,clock),/只有宗主/);
   api.changeTarnRewards(updated,owner,settings,clock);
   await api.save(updated,'rewards-'+settings.revision,prev);
  };
  const base=(await resume()).rewards;
  assert.deepEqual(base.base,[4,12,30,33,36]);
  await edit({...base,base:[4,12,31],marks:[1,2,3],chance:[0,35,70]});
  const oldTable=(await resume()).rewards;
  assert.deepEqual(oldTable.base,[4,12,31,33,36]);
  await edit({...oldTable,base:[4,12,31,41,43],marks:[1,2,3,2,4],chance:[0,35,70,100,0]});
  const beforeStale=raw();
  await assert.rejects(c.enter({...selection(3),rewardRevision:oldTable.revision}),/奖励已调整/);
  assert.equal(raw(),beforeStale);assert.equal(await wallet(),saved-30);
  await c.discardDraft();
  const current=(await resume()).rewards;assert.equal(current.revision,2);
  lose='enter';
  await assert.rejects(c.enter({...selection(3),rewardRevision:current.revision}),/回复丢失/);
  v=await c.retry();assert.deepEqual(wire.at(-1),wire.at(-2));assert.equal(wire.at(-1).rewardRevision,2);
  assert.equal(await wallet(),saved-40);assert.deepEqual(v.run.rewards,current);
  const forged={type:'wave',id:v.id,wave:2,moves:[]};
  await send(forged,409);await send({...forged,gain:9000},400);
  await send({...entry(4,2),id:v.id},409);
  await edit({...current,base:[4,12,31,42,45]});
  assert.deepEqual((await resume()).state.run.rewards,current,'新奖励不能改动进行中的第四境');
  v=await wave(v);v=await wave(v,{reload:true});v=await wave(v,{drop:true});
  assert.ok(v.result.win&&v.result.first);assert.equal(v.result.base,41);assert.equal(v.result.drops.length,3);
  assert.deepEqual(v.profile.wins,[1,1,1,1,0]);assert.equal(v.profile.log.length,4);
  const end=raw();const same=await Promise.all([send(wire.at(-1)),send(wire.at(-1))]);
  assert.ok(same.every(x=>x.state.coins===v.coins));assert.equal(raw(),end);
  assert.equal(await wallet(),saved-40);
  await send(entry(4,3),409);
  clock=v.readyAt;
  const config={...selection(4),rewardRevision:3},p=v.profile;
  v=await c.enter(config);while(v.run)v=await wave(v,{blind:true});
  assert.ok(!v.result.win);assert.equal(v.result.gain,0);
  for(const key of ['wins','counts','bonus','miss','coins','owned'])assert.deepEqual(v.profile[key],p[key]);
  assert.equal(await wallet(),saved-50);await send(entry(4,3),409);clock=v.readyAt;
  const n=wire.length;
  v=await c.enter(config);while(v.run)v=await wave(v);
  assert.equal(wire.length-n,4,'正常通关只入场一次、每波一次确认');
  assert.equal(v.result.base,45);assert.equal(v.result.drops.length,4);assert.equal(v.readyAt,clock+900000);
  assert.deepEqual(v.profile.wins,[1,1,1,1,1]);assert.equal(v.profile.log.length,6);
  assert.equal(await wallet(),saved-60);
  // 入场读完版本与实际写入之间恰好有人改表：整批回滚，不准先扣羽币再报错。
  const latest=(await resume()).rewards,batch=db.db.batch,unchanged=raw();clock=v.readyAt;
  let changed=false;
  db.db.batch=async qs=>{
   if(!changed&&qs.some(q=>q.query.startsWith('INSERT INTO settings(id,payload) VALUES(?,CASE'))){
    changed=true;
    await edit({...latest,base:[4,12,31,42,48]});
   }
   return batch(qs);
  };
  try{await send(entry(4,latest.revision),409)}finally{db.db.batch=batch}
  assert.ok(changed);assert.equal(raw(),unchanged);assert.equal(await wallet(),saved-60);
  assert.equal((await resume()).rewards.base[4],48);
  assert.ok(moves>30);assert.ok(raw().length<65536);
  console.log('PASS 落羽潭五境：旧档、权限、逐级解锁、宗主改价与快照、断线续局、限额和失败重试');
 }finally{
  Date.now=now;crypto.getRandomValues=random;db.close();delete globalThis.tarnEnv;delete globalThis.tarnUser;
 }
}
