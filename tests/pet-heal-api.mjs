// 真实俱乐部读写及迁移后的 SQLite。时钟和身份均为测试专用，不访问线上。
import assert from 'node:assert/strict';
import {AsyncLocalStorage} from 'node:async_hooks';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sqliteD1} from './helpers/sqlite-d1.mjs';

mkdirSync('.test-output',{recursive:true});
const fixture=globalThis.__healFixture={env:{},identity:new AsyncLocalStorage()};
await build({stdin:{contents:`export {GET,POST} from './app/api/club/route';export {load,save} from './lib/store';export {petManualSettle} from './lib/domain/pet-battle';export {coinEpoch,coinFixture} from './tests/helpers/automatic-coins-fixture';export {affinityFor} from './lib/domain/pet-catalog';export {petMaxHp} from './lib/domain/pet-battle-rules';export {manualOpenMs} from './lib/domain/pet-manual-battle';`,resolveDir:process.cwd(),loader:'ts'},outfile:'.test-output/pet-heal-api.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'isolated-heal',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'guard'}));
 b.onResolve({filter:/(?:^|\/)auth$/},()=>({path:'auth',namespace:'guard'}));
 b.onLoad({filter:/.*/,namespace:'guard'},a=>({loader:'js',contents:a.path==='env'?'export const env=globalThis.__healFixture.env;':'export const getAppUser=async()=>globalThis.__healFixture.identity.getStore()??null;export const passwordEnabled=async()=>true;'}));
}}]});
const db=sqliteD1();fixture.env.DB=db.db;
const api=await import(pathToFileURL(resolve('.test-output/pet-heal-api.mjs')).href);
const origin='https://club.example',originalNow=Date.now,hour=3600000;
let clock=api.coinEpoch;Date.now=()=>clock;
const member=i=>({userId:i?'member'+i:'owner',method:'password',displayName:'Fictional '+i});
const get=(i,headers={})=>fixture.identity.run(member(i),()=>api.GET(new Request(origin+'/api/club',{headers})));
const post=async(i,action,payload,key=crypto.randomUUID(),revision)=>{
 revision??=(await api.load()).revision;
 return fixture.identity.run(member(i),()=>api.POST(new Request(origin+'/api/club',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({action,payload,requestId:key,revision,actor:member(i).userId})})));
};
const checkOK=async p=>{const r=await p;assert.equal(r.status,200,await r.clone().text());return r};
const checkFail=async(p,re,status=400)=>{const r=await p;assert.equal(r.status,status,await r.clone().text());assert.match((await r.json()).error,re)};
const read=async i=>(await checkOK(get(i))).json();
const pets=async i=>(await read(i)).treasureShop.pets;
const holder=(s,i)=>s.players.find(p=>p.id==='p'+i).pets;
const record=(s,i,id='pet'+i)=>holder(s,i).items.find(x=>x.id===id);
const grant=(i,granted=true,actor=0)=>post(actor,'petHealGrant',{playerId:'p'+i,granted});
const heal=(i,id='pet'+i,key,revision)=>post(i,'petHeal',{petId:id},key,revision);
const pet=(id,kind='water',extra={})=>({id,kind,at:clock-3*hour,hatchedAt:clock-2*hour,grownAt:clock-hour,
 source:'draw',curve:3,affinity:api.affinityFor(10,kind),fight:{hp:1,at:clock},...extra});
async function setup(name,edit){
 const previous=await api.load(),s=api.coinFixture();s.revision=previous.revision;
 for(let i=0;i<4;i++){
  const p=pet('pet'+i);
  s.players[i].pets={items:[p,pet('spare'+i,'fire')],carry:[{petId:p.id,at:clock-hour}],guards:[p.id]};
 }
 s.accounts[3].role='admin';s.players[5].enabled=false;
 edit?.(s);
 await api.save(s,'fixture-'+name,previous);await checkOK(get(1));
}
async function editState(edit){
 const previous=await api.load(),next=structuredClone(previous);
 edit(next);await api.save(next,'fixture-'+crypto.randomUUID(),previous);
}
// 精确在本次写入校验完、SQLite 事务开始前穿插另一笔正常提交，触发实际版本冲突重试。
async function beforeCommit(action,other){
 const batch=db.db.batch,key=crypto.randomUUID();let ran=false;
 db.db.batch=async qs=>{
  if(!ran&&qs[0]?.args?.[1]==='member1:'+key){ran=true;await other()}
  return batch(qs);
 };
 try{const result=await action(key);assert.ok(ran);return result}finally{db.db.batch=batch}
}
try{
 await setup('permissions',s=>{
  const p=record(s,1),h=holder(s,1);
  Object.assign(p,{fight:{hp:0,at:clock},wounds:[{at:clock-hour,cured:clock-hour/2},{at:clock,heals:clock+hour/4}],
   wins:4,losses:3,lastActiveFight:clock,fought:clock,challenged:[clock-10000],spirits:[clock-3000]});
  Object.assign(h,{sorties:[clock],revives:[clock-2000],potions:{heal:2,revive:1},
   tally:{since:clock-hour,sorties:3,challenged:2,beaten:1},practiceFullAt:clock+hour});
  h.items[1].guardRecovery=true;
  h.items.push(pet('cub','fire',{grownAt:undefined}),pet('grown','fire',{ascendedAt:clock-10}),
   pet('fifth'),pet('sixth'),pet('stored','fire',{storage:'stored',fight:{hp:1,at:clock,paused:true}}),
   {id:'egg',kind:'water',at:clock,source:'draw'});
  s.players.push({...s.players[6],id:'p8',ownerId:'member6',name:'虚构来宾',guestEventId:'test'});
  s.settings.petBattleBans=['p1'];
 });
 for(const i of [0,1,2,3]){
  assert.equal((await pets(i)).items[0].selfHeal,undefined);
  await checkFail(heal(i),/宗主/,403);
 }
 for(const i of [1,3])await checkFail(grant(1,true,i),/宗主/,403);
 for(const i of [5,8])await checkFail(grant(i),/正式球友/);
 const targets=(await pets(0)).healTargets;
 assert.ok(targets.some(t=>t.playerId==='p0'&&!t.granted));
 assert.ok(!targets.some(t=>['p5','p8'].includes(t.playerId)));
 assert.ok(targets.every(t=>!('accountId' in t)));
 const oldTag=(await get(1)).headers.get('etag');assert.ok(oldTag);
 await checkOK(grant(1));await checkOK(grant(1));
 assert.equal((await get(1,{'if-none-match':oldTag})).status,200);
 const a=await api.load(),list=a.audits.filter(x=>x.action==='petHealGrant');
 assert.equal(list.length,1);assert.deepEqual(list[0].changes,{playerId:'p1',granted:true});
 for(const i of [1,2,3]){
  const data=await read(i);
  assert.ok(!JSON.stringify(data).includes('petHealGrants'));
  assert.equal(data.treasureShop.pets.healTargets,undefined);
  assert.ok(!data.audits.some(x=>x.action==='petHealGrant'));
 }
 const adminExport=await (await checkOK(fixture.identity.run(member(3),()=>api.GET(new Request(origin+'/api/club?export=1'))))).json();
 assert.ok(!adminExport.settings.petHealGrants&&!adminExport.audits.some(x=>x.action==='petHealGrant'));
 assert.equal((await pets(1)).items[0].selfHeal.blocked,null);
 assert.equal((await pets(1)).eggs.find(x=>x.id==='egg').selfHeal,undefined);
 await checkFail(heal(1,'pet2'),/没有这只/);
 await checkFail(heal(1,'egg'),/灵蛋/);
 await checkFail(heal(1,'stored'),/背包/);
 for(const extra of [{playerId:'p2'},{hp:50000}])assert.equal((await post(1,'petHeal',{petId:'pet1',...extra})).status,400);
 const max=(await pets(1)).battle.pets.pet1.max,key=crypto.randomUUID(),before=await api.load();
 const results=await Promise.all([1,2].map(()=>heal(1,'pet1',key).then(checkOK).then(r=>r.json())));
 assert.equal(results.filter(r=>r.duplicate).length,1);
 const after=await api.load(),expected=structuredClone(before.players);
 const p=record({players:expected},1);p.fight={hp:max,at:clock};p.wounds[1]={at:clock,cured:clock};
 assert.deepEqual(after.players,expected,'仅此宠气血、恢复时刻与重伤结痂更新');
 for(const k of ['settings','audits','treasureLedger','treasureOrders'])assert.deepEqual(after[k],before[k]);
 assert.ok((await pets(1)).battle.banReason);
 assert.ok((await pets(1)).battle.pets.pet1.resting>clock);
 await checkFail(heal(1),/已满/);
 for(const id of ['cub','spare1','grown']){
  await checkOK(heal(1,id));
  const v=(await pets(1)).battle.pets[id];assert.equal(v.hp,v.max);
 }
 assert.equal(record(await api.load(),1,'spare1').guardRecovery,undefined);
 await editState(s=>{record(s,1).fight={hp:2,at:clock}});
 await checkOK(heal(1,'pet1',key));assert.equal(record(await api.load(),1).fight.hp,2,'旧请求重放不能治疗新伤');
 await checkOK(heal(1));assert.equal(record(await api.load(),1).fight.hp,max,'新请求可立即再次回血');
 await checkOK(grant(0));await checkOK(heal(0));await checkOK(grant(0,false));
 assert.ok(!(await pets(0)).items[0].selfHeal);
 const stale=(await api.load()).revision;
 await editState(s=>{record(s,1).fight={hp:2,at:clock}});
 await checkFail(beforeCommit(k=>heal(1,'pet1',k),()=>checkOK(grant(1,false))),/宗主/,403);
 await checkFail(heal(1,'pet1',undefined,stale),/宗主/,403);
 assert.equal(record(await api.load(),1).fight.hp,2);
 assert.equal((await pets(1)).items[0].selfHeal,undefined);
 assert.equal((await api.load()).settings.petHealGrants,undefined);
 await checkOK(grant(1));await editState(s=>{s.players[1].enabled=false});
 await checkFail(heal(1),/正式球友|停用/,400);
 await checkOK(grant(1,false));
 await editState(s=>{s.players[1].enabled=true});
 await checkOK(grant(1));
 await editState(s=>{
  s.accounts.find(a=>a.id==='member1').playerId='p2';
  s.accounts.find(a=>a.id==='member2').playerId='p1';
 });
 for(const i of [1,2])await checkFail(heal(i),/宗主/,403);
 assert.ok((await pets(0)).healTargets.find(t=>t.playerId==='p1').stale);
 await checkOK(grant(1,false));
 console.log('PASS 随时回血：权限变更、不可代用、仅背包破壳宠、重复及并发、旧页撤权、换绑、成员隐私与副宗主导出');

 const ready=s=>{
  for(const i of [1,2])record(s,i).fight={hp:Math.floor(api.petMaxHp('water','adult',10)*.8),at:clock};
 };
 await setup('manual',ready);await checkOK(grant(1));await checkOK(grant(2));
 const manualId=crypto.randomUUID();
 await checkFail(beforeCommit(k=>heal(1,'pet1',k),()=>checkOK(post(1,'petBattle',{petId:'pet1',targetId:'p2',manual:true},manualId))),/出战/);
 const begun=await api.load();
 for(const i of [1,2]){
  assert.match((await pets(i)).items.find(x=>x.id==='pet'+i).selfHeal.blocked,/出战/);
  await checkFail(heal(i),/出战/);
  await checkOK(heal(i,'spare'+i));
 }
 clock+=api.manualOpenMs+1;
 for(const i of [1,2])await checkFail(heal(i),/出战/);
 assert.deepEqual(holder(await api.load(),1).manual,holder(begun,1).manual);
 await editState(s=>{assert.ok(api.petManualSettle(s,'p1',manualId,[],clock))});
 const settled=await api.load();
 for(const i of [1,2]){
  const view=await pets(i),v=view.battle.pets['pet'+i];
  assert.equal(view.items.find(x=>x.id==='pet'+i).selfHeal.blocked,null);
  if(v.hp<v.max)await checkOK(heal(i));
  assert.deepEqual(holder(await api.load(),i).battles,holder(settled,i).battles);
 }
 await setup('duel',ready);await checkOK(grant(1));await checkOK(grant(2));
 const duelId=crypto.randomUUID();await checkOK(post(1,'petDuelInvite',{targetId:'p2',size:1},duelId));
 await checkOK(heal(1,'spare1'));await checkOK(post(2,'petDuelAnswer',{duelId,accept:true}));
 for(const i of [1,2])await checkFail(heal(i),/约战/);
 assert.equal((await api.load()).settings.petDuels.at(-1).status,'accepted');
 await setup('raid',ready);await checkOK(grant(1));
 await checkOK(post(0,'petRaidStart',{endAt:clock+hour,price:0}));
 await checkOK(post(1,'petRaidHit',{petIds:['pet1'],expectedPrice:0}));
 const raid=await api.load();assert.ok(record(raid,1).raidUntil>clock);
 await checkFail(heal(1),/出战/);await checkOK(heal(1,'spare1'));
 const during=await api.load();
 assert.deepEqual(record(during,1),record(raid,1));assert.deepEqual(during.settings.petRaid,raid.settings.petRaid);
 console.log('PASS 随时回血：并发开战、自己出招攻守双方及未结算快照、约战邀请与接受、首领参战锁和场外备宠');
}finally{Date.now=originalNow;db.close();delete globalThis.__healFixture}
