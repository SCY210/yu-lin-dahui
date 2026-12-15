// 自己出招 end to end (2026-12-13 宗主: 自动斗法上面允许攻击方选技能操作，就跟实时一样): the real club and ticket handlers,
// the real 约战 room class with a fake Durable Object context and fake sockets, and transactional SQLite with fictional
// accounts only; no live requests.
import assert from 'node:assert/strict';
import {AsyncLocalStorage} from 'node:async_hooks';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sqliteD1} from './helpers/sqlite-d1.mjs';

mkdirSync('.test-output',{recursive:true});
const fixture=globalThis.__petManual={env:{},identity:new AsyncLocalStorage()};
await build({stdin:{contents:`export {POST} from './app/api/club/route';export {freezeSharedArrays} from './lib/club-view-shared';export {POST as ticket} from './app/api/pet-duel/route';export {ClubReader} from './lib/club-reader-object';export {PetDuelRoom} from './lib/pet-duel-room';export {load,save} from './lib/store';export {emptyState} from './lib/domain/types';export {coinEpoch,coinFixture} from './tests/helpers/automatic-coins-fixture';export {battleRulesVersion} from './lib/domain/pet-battle-rules';export {manualFight} from './lib/domain/pet-manual-battle';export {affinityFor} from './lib/domain/pet-catalog';export {petManualStart} from './lib/domain/pet-battle';export {readySkills} from './lib/domain/pet-duel-rules';`,resolveDir:process.cwd(),loader:'ts'},
 outfile:'.test-output/pet-manual-battle-api.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'isolated-manual',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'manual'}));
 b.onResolve({filter:/(?:^|\/)auth$/},()=>({path:'auth',namespace:'manual'}));
 b.onLoad({filter:/.*/,namespace:'manual'},a=>({loader:'js',contents:a.path==='env'
  ?'export const env=globalThis.__petManual.env;export class DurableObject{constructor(ctx,env){this.ctx=ctx;this.env=env}}'
  :'export const getAppUser=async()=>globalThis.__petManual.identity.getStore()??null;export const passwordEnabled=async()=>true;export const getAppCredential=async()=>null;export const sessionCookie="yulin_session";export const hashToken=async t=>t;'}));
}}]});
globalThis.WebSocketRequestResponsePair=class{constructor(a,b){this.a=a;this.b=b}};
const db=sqliteD1();fixture.env.DB=db.db;
const api=await import(pathToFileURL(resolve('.test-output/pet-manual-battle-api.mjs')).href);
api.freezeSharedArrays(true);
let clock=api.coinEpoch;const originalNow=Date.now;Date.now=()=>clock;

const rooms=new Map();
function fakeObject(Kind){
 const storage=new Map(),sockets=[];let alarm=null;
 const ctx={storage:{get:async k=>structuredClone(storage.get(k)),put:async(k,v)=>{storage.set(k,structuredClone(v))},delete:async k=>storage.delete(k),setAlarm:async t=>{alarm=t},deleteAlarm:async()=>{alarm=null}},
  acceptWebSocket:ws=>{sockets.push(ws)},getWebSockets:()=>sockets.filter(ws=>!ws.closed),setWebSocketAutoResponse:()=>{},blockConcurrencyWhile:async f=>f()};
 const o=new Kind(ctx,fixture.env);o.alarmAt=()=>alarm;return o;
}
function roomFor(name){if(!rooms.has(name))rooms.set(name,fakeObject(api.PetDuelRoom));return rooms.get(name)}
fixture.env.PET_DUEL={idFromName:name=>name,get:name=>({fetch:(url,init)=>roomFor(name).fetch(new Request(url,init))})};
const socket=()=>({sent:[],closed:false,readyState:1,send(m){if(this.closed)throw new Error('closed');this.sent.push(JSON.parse(m))},serializeAttachment(v){this.att=v},deserializeAttachment(){return this.att},close(){this.closed=true;this.readyState=3},
 get last(){return this.sent.filter(m=>m.t==='room').at(-1)}});
const identity=id=>({userId:id,method:'password',displayName:'Fictional '+id});
const origin='https://club.example';
const post=async(id,action,payload,requestId=crypto.randomUUID())=>{
 const revision=(await api.load()).revision;
 return fixture.identity.run(identity(id),()=>api.POST(new Request(origin+'/api/club',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({action,payload,requestId,revision,actor:id})})));
};
const ticket=(id,battleId)=>fixture.identity.run(identity(id),()=>api.ticket(new Request(origin+'/api/pet-duel',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({battleId})})));
async function enter(id,battleId){
 const r=await ticket(id,battleId);assert.equal(r.status,200,await r.clone().text());
 const data=await r.json();assert.deepEqual(Object.keys(data).sort(),['token','url'],'入场票不能携带种子、阵容或内部信息');
 assert.equal(r.headers.get('Cache-Control'),'no-store');
 const {url}=data,u=new URL(url,origin),name=u.searchParams.get('duel'),room=roomFor(name),meta=await room.ctx.storage.get('meta');
 assert.equal(name,'battle:'+battleId);
 const player=await room.ctx.storage.get('ticket:'+u.searchParams.get('t'));assert.ok(player,'the ticket opens the room');
 const ws=socket();await room.join(ws,meta,player);return {ws,room,name};
}
const day=86400000;
const pet=(id,kind,extra={})=>({id,kind,at:api.coinEpoch-30*day,source:'draw',affinity:0,hatchedAt:api.coinEpoch-20*day,grownAt:api.coinEpoch-10*day,...extra});
const mine=s=>s.players.find(p=>p.id==='p1');
const recipients=id=>db.sql.prepare("SELECT account_id AS recipient FROM pet_attack_inbox WHERE json_extract(payload,'$.battleId')=?").all(id).map(row=>row.recipient);

try{
 const s=api.coinFixture();
 s.players[1].pets={items:[pet('a1','tiger',{affinity:90,arts:['scrollRift'],artOn:'scrollRift',skills:{scrollRift:3},loadout:['swipe','rend','crouch','scrollRift']}),pet('a2','fire',{affinity:10}),pet('a3','water',{affinity:5})]};
 s.players[3].pets={items:[pet('c1','qing',{affinity:20})]};
 s.players[2].pets={items:[pet('b1','qing',{affinity:50}),pet('b2','water',{affinity:40})]};
 s.players[4].pets={items:[pet('a4','arceus',{source:'gift',ascendedAt:clock-day,skills:{jade:3,quake:4}})]};
 s.players[5].pets={items:[pet('b5','baize',{source:'raid',ascendedAt:clock-day})]};
 s.settings.petBattleBans=['p2'];
 await api.save(s,'fictional-seed',api.emptyState());

 // 被暂停的守方仍可被挑战。出征后再暂停进攻方，也不能作废已开打的房间。
 const pause=async(playerId,banned)=>{const resp=await post('owner','petBattleBan',{playerId,banned});assert.equal(resp.status,200,await resp.clone().text())};
 // set out, picking the moves: nothing is fought yet, both sides are in the fight
 let r=await post('member1','petBattle',{targetId:'p2',petId:'a1',manual:true});assert.equal(r.status,200,await r.clone().text());
 let stored=await api.load();const m=mine(stored).pets.manual;
 assert.ok(m,'the fight waits for its room');assert.equal(m.targetId,'p2');assert.deepEqual(m.attackers.map(x=>x.petId),['a1']);assert.equal(m.defenders.length,1);
 const theirs=m.defenders[0].petId;
 assert.ok(mine(stored).pets.items.find(x=>x.id==='a1').battleUntil>clock);assert.ok(stored.players.find(p=>p.id==='p2').pets.items.find(x=>x.id===theirs).battleUntil>clock);
 assert.equal(mine(stored).pets.battles,undefined,'no record and no sortie yet');
 assert.deepEqual(recipients(m.id),[],'开房还不发守家战报');
 r=await post('member1','petBattle',{targetId:'p2',petId:'a2'});assert.equal(r.status,400);assert.match((await r.json()).error,/没打完/);

 await pause('p1',true);
 // only the one who set out gets in; the room has both sides and the seed, the page never sees the random numbers
 const reader=new api.ClubReader({},fixture.env);
 let sent=0;
 fixture.env.CLUB_READER={idFromName:name=>name,get:()=>({fetch:async req=>{
  if(req.headers.get('X-Club-Reader-Kind')==='duel-entry')sent++;
  return reader.fetch(req);
 }})};
 r=await ticket('member2',m.id);assert.equal(r.status,404);
 const {ws:one,room}=await enter('member1',m.id);
 assert.equal(sent,2,'双方都经过常驻对象检查，只有出征者进房');
 let v=one.last;assert.equal(v.phase,'fighting');assert.equal(v.you,0);assert.equal(v.duel.rng,0);assert.equal(v.names.length,2);
 assert.equal(room.alarmAt(),clock+20000,'20 seconds for each move');

 // a move not allowed is turned down; a ready one is played, and the other side answers at once
 for(const skill of ['scrollMountain','scrollHold','scrollWave','scrollBell']){
  await room.webSocketMessage(one,JSON.stringify({t:'move',move:{type:'skill',skill}}));
  assert.equal(one.sent.at(-1).t,'error','正式出征不能使用没带的九卷');
 }
 await room.webSocketMessage(one,JSON.stringify({t:'move',move:{type:'skill',skill:'tide'}}));assert.equal(one.sent.at(-1).t,'error');
 const first=api.readySkills(one.last.duel,0).find(m=>m.id==='scrollRift').id,before=one.last.duel.steps.length;
 if(one.last.duel.turn===0){await room.webSocketMessage(one,JSON.stringify({t:'move',move:{type:'skill',skill:first}}));assert.ok(one.last.duel.steps.length>=before+1);assert.ok(one.last.duel.end||one.last.duel.turn===0,'its answer comes right away')}
 // out of time once: a move is picked for them
 if(!one.last.duel.end){const n=one.last.duel.steps.length;clock+=20000;await room.alarm();assert.ok(one.last.duel.steps.length>n)}
 // then they walk out: 20 seconds later the rest is played for them and the result is written once
 if(!one.last.duel.end){one.closed=true;await room.webSocketClose(one);clock+=20000;await room.alarm()}
 const done=(await room.ctx.storage.get('room'));assert.equal(done.phase,'over');assert.equal(done.settled,true);
 stored=await api.load();
 const h=mine(stored).pets,log=h.battles[0];
 assert.ok(log.v>=62);assert.equal(log.team.attackers[0].skills.scrollRift,3);
 assert.ok(log.team.moves.some(m=>m.skill==='scrollRift'));
 assert.equal(h.manual,undefined,'settled');assert.equal(log.id,m.id);assert.ok(log.team.moves.length>=1,'the moves are kept for the replay');
 assert.equal(h.items.find(x=>x.id==='a1').battleUntil,undefined,'free again');assert.equal(stored.players.find(p=>p.id==='p2').pets.items.find(x=>x.id===theirs).battleUntil,undefined);
 assert.equal(h.sorties.length,1,'one sortie');
 // the replay is the same fight
 const again=api.manualFight(log.team.attackers,log.team.defenders,log.seed,log.v,log.team.moves,true,undefined,log.field);
 assert.deepEqual([again.sides[0].pets.map(x=>x.hp),again.sides[1].pets.map(x=>x.hp)],log.team.ends);assert.equal(again.end.winner,log.winner);
 // settled once: the room asked again changes nothing
 const revision=stored.revision;await room.alarm();assert.equal((await api.load()).revision,revision);
 assert.deepEqual(recipients(m.id),['member2'],'手动房间完成和重复 alarm 只发给守方一次');

 await pause('p1',false);await pause('p2',false);
 // a fight left open too long (its room never opened) is played out before the next sortie
 clock+=day;
 r=await post('member1','petBattle',{targetId:'p2',petId:'a2',manual:true});assert.equal(r.status,200,await r.clone().text());
 const left=mine(await api.load()).pets.manual;assert.ok(left);
 assert.deepEqual(recipients(left.id),[]);
 clock+=15*60000;
 // fresh pets on both sides, so this sortie itself can go ahead whatever the first fights left behind
 r=await post('member1','petBattle',{targetId:'p3',petId:'a3'});assert.equal(r.status,200,await r.clone().text());
 stored=await api.load();
 assert.equal(mine(stored).pets.manual,undefined);assert.ok(mine(stored).pets.battles.some(b=>b.id===left.id&&b.team.moves[0].type==='auto'),'played out for them');

 clock+=day;
 r=await post('member1','petBattle',{targetId:'p2',petId:'a2',manual:true});
 assert.equal(r.status,200,await r.clone().text());
 const expired=mine(await api.load()).pets.manual;assert.ok(expired);
 clock+=15*60000;
 // 即使下一场选择了不存在的灵宠，上一场也要独立结算。模拟一次数据库失败后重试。
 const nextId=crypto.randomUUID(),badMove=()=>post('member1','petBattle',{targetId:'p2',petId:'不存在'},nextId);
 db.injectFailure(q=>q.startsWith('INSERT INTO players'));
 try{assert.equal((await badMove()).status,503)}finally{db.injectFailure(null)}
 assert.equal(mine(await api.load()).pets.manual.id,expired.id,'事务失败后战斗仍待结算');
 assert.deepEqual(recipients(expired.id),[],'失败的补结算也回滚通知');
 r=await badMove();assert.equal(r.status,400);
 const saved=await api.load();
 assert.equal((await badMove()).status,400);
 assert.deepEqual(await api.load(),saved,'失败的新出征重试不会再次结算');
 assert.equal(mine(saved).pets.battles.filter(b=>b.id===expired.id).length,1);
 assert.deepEqual(recipients(left.id),['member2'],'超时后继续出征，没有漏掉上一场');
 assert.deepEqual(recipients(expired.id),['member2'],'超时后失败的新出征不会重发上一场');
 stored=await api.load();
 assert.equal(mine(stored).pets.manual,undefined);assert.ok(mine(stored).pets.battles.some(b=>b.id===expired.id&&b.team.moves[0].type==='auto'),'played out for them');
 clock+=day;
 const valid=await post('member1','petBattle',{targetId:'p2',petId:'a1'},nextId);
 assert.equal(valid.status,200,await valid.clone().text());
 assert.ok(mine(await api.load()).pets.battles.some(b=>b.id===nextId),'失败的出征没有消耗请求编号');
 // 真实入场票和房间用原有招式编号；回放从开场阵容、种子和出招还原石板，不把状态写回灵宠。
 const begin=await post('member4','petBattle',{targetId:'p5',petId:'a4',manual:true});
 assert.equal(begin.status,200,await begin.clone().text());
 const owner=state=>state.players.find(p=>p.id==='p4').pets;
 const setup=owner(await api.load()).manual;
 assert.equal(setup.v,api.battleRulesVersion);
 const {room:battle,ws:active}=await enter('member4',setup.id);
 const command=async skill=>battle.webSocketMessage(active,JSON.stringify({t:'move',move:{type:'skill',skill}}));
 await command('jade');
 const lead=active.last.duel.sides[0].pets[0];
 assert.equal(lead.plate,'水');assert.ok(lead.plateReady);
 assert.equal(lead.f.skills.jade,3);assert.equal(lead.f.skills.quake,4);
 await command('quake');
 const attack=active.last.duel.steps.find(x=>x.by===0&&x.move==='quake');
 assert.match(attack.name,/水·制裁光砾/);
 assert.equal(!!active.last.duel.sides[0].pets[0].plateReady,!attack.hits[0].damage);
 if(!active.last.duel.end){active.closed=true;await battle.webSocketClose(active);clock+=20000;await battle.alarm()}
 const after=owner(await api.load()),record=after.battles[0];
 assert.equal(record.v,api.battleRulesVersion);assert.equal(record.id,setup.id);
 assert.deepEqual(record.team.moves.slice(0,2).map(x=>x.skill),['jade','quake']);
 assert.equal('plate' in after.items[0],false);assert.equal('plate' in record.team.attackers[0],false);
 const replay=api.manualFight(record.team.attackers,record.team.defenders,record.seed,record.v,record.team.moves,true,undefined,record.field);
 assert.deepEqual(replay.steps,(await battle.ctx.storage.get('room')).duel.steps);
 assert.equal(replay.end.winner,record.winner);
 // 多段中途插入回爪。房间持久化独立随机种子，连接端和重连端都不能收到它。
 {
  clock+=day;
  const before=await api.load(),next=structuredClone(before),id=crypto.randomUUID();
  const fighter=(id,kind)=>pet(id,kind,{source:'gift',affinity:api.affinityFor(25,kind),ascendedAt:clock-day});
  next.players.find(p=>p.id==='p6').pets={items:[fighter('t6','tiger')]};
  next.players.find(p=>p.id==='p7').pets={items:[fighter('c7','pearlcat')]};
  api.petManualStart(next,next.accounts.find(a=>a.id==='member6'),{requestId:id,targetId:'p7',petId:'t6'},clock,()=>29/4294967296);
  await api.save(next,'pearl-'+id,before);
  const {ws,room:live}=await enter('member6',id);
  assert.equal((await live.ctx.storage.get('room')).duel.pearlSeed,29);
  assert.equal(ws.last.duel.rng,0);assert.ok(!('pearlSeed' in ws.last.duel));
  await live.webSocketMessage(ws,JSON.stringify({t:'move',move:{type:'skill',skill:'storm'}}));
  assert.ok(ws.last.duel.steps.filter(s=>s.move==='pearlCounter').length>=3);
  const retry=socket();await live.join(retry,await live.ctx.storage.get('meta'),'p6');
  assert.ok(!('pearlSeed' in retry.last.duel));assert.deepEqual(retry.last.duel.steps,ws.last.duel.steps);
  for(let i=0;i<50&&!retry.last.duel.end;i++){
   const skill=api.readySkills(retry.last.duel,0)[0].id;
   await live.webSocketMessage(retry,JSON.stringify({t:'move',move:{type:'skill',skill}}));
   assert.ok(!('pearlSeed' in retry.last.duel));
  }
  const done=await live.ctx.storage.get('room'),saved=(await api.load()).players.find(p=>p.id==='p6').pets;
  assert.ok(done.settled);assert.equal(saved.battles.filter(b=>b.id===id).length,1);
  const log=saved.battles[0];
  assert.deepEqual(api.manualFight(log.team.attackers,log.team.defenders,log.seed,log.v,log.team.moves,true,undefined,log.field).steps,done.duel.steps);
 }
 // 守方在出征者第一招前就已获胜：新房间直接结算，旧版落盘的交手中房间由闹钟收尾。
 for(const legacy of [false,true]){
  clock+=day;
  const before=await api.load(),next=structuredClone(before),id=crypto.randomUUID();
  const bag=n=>next.players.find(p=>p.id==='p'+n);
  bag(6).pets={items:[pet('a6','fire')]};
  bag(7).pets={items:[pet('b7','puni',{source:'gift',affinity:api.affinityFor(25,'puni'),ascendedAt:clock-day})]};
  api.petManualStart(next,next.accounts.find(a=>a.id==='member6'),{requestId:id,targetId:'p7',petId:'a6'},clock,()=>0);
  await api.save(next,'opening-'+id,before);
  assert.equal((await ticket('member6',id)).status,200);
  const instant=roomFor('battle:'+id),store=instant.ctx.storage,meta=await store.get('meta'),opened=await store.get('room');
  assert.equal(opened.duel.end?.winner,1);assert.deepEqual(opened.moves,[]);
  const ws=socket();
  if(legacy){
   await store.put('room',{...opened,phase:'fighting',deadline:clock,absent:[null,null]});
   await instant.alarm();
  }else{
   assert.equal(opened.phase,'over');assert.equal(opened.deadline,undefined);
   db.injectFailure(q=>q.startsWith('INSERT INTO players'));
   try{await instant.join(ws,meta,'p6')}finally{db.injectFailure(null)}
   assert.equal(ws.last.phase,'over');assert.equal(ws.last.settled,false);assert.equal(ws.last.deadline,null);
   assert.deepEqual(recipients(id),[]);assert.equal(instant.alarmAt(),clock+10000);
   clock=instant.alarmAt();await instant.alarm();
  }
  const reconnected=socket();await instant.join(reconnected,meta,'p6');
  await instant.webSocketMessage(reconnected,JSON.stringify({t:'move',move:{type:'auto'}}));
  await instant.alarm();assert.equal(instant.alarmAt(),null);
  assert.equal(reconnected.last.phase,'over');assert.equal(reconnected.last.settled,true);
  assert.deepEqual((await store.get('room')).moves,[]);assert.deepEqual(reconnected.last.duel.steps,opened.duel.steps);
  const saved=(await api.load()).players.find(p=>p.id==='p6').pets;
  assert.equal(saved.manual,undefined);assert.equal(saved.battles.filter(b=>b.id===id).length,1);assert.deepEqual(recipients(id),['member7']);
  const log=saved.battles[0],args=[log.team.attackers,log.team.defenders,log.seed,log.v],auto={type:'auto'};
  assert.deepEqual(log.team.moves,[auto]);
  assert.deepEqual(api.manualFight(...args,log.team.moves,true,undefined,log.field),opened.duel,'零操作战报的托管占位不是额外的一招');
  assert.throws(()=>api.manualFight(...args,[auto]),/打完了/);
  for(const extra of [[auto,auto],[{type:'forfeit'}],[{type:'skill',skill:'tide'}]])assert.throws(()=>api.manualFight(...args,extra,true),/打完了/);
 }
 console.log('PASS 守方开场已决：新房间保存重试、旧房间闹钟收尾、重连及晚到操作只结算一次，零操作战报可重放。');
 clock+=day;await pause('p2',true);
 const two=await post('member1','petBattle',{targetId:'p2',petId:'a1',team:['a1','a2'],manual:true});
 assert.equal(two.status,200,await two.clone().text());
 assert.equal(mine(await api.load()).pets.manual.defenders.length,2,'暂停不减少手动团体战守方人数');
 console.log('PASS 自己出招: set out with manual, both sides held in the fight, no second sortie, only the attacker gets a ticket, no seed on the page, a move turned down, the other side answers at once, a timeout, walking out plays the rest, the result saved once, the replay is the same fight, a fight left open is played out.');
}finally{Date.now=originalNow;db.close?.()}
