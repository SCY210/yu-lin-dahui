// 灵宠约战 end to end (docs/PET_DUEL.md): the real club and ticket handlers, the real room class with a fake Durable Object
// context and fake sockets, and transactional SQLite with fictional accounts only; no live requests.
import assert from 'node:assert/strict';
import {AsyncLocalStorage} from 'node:async_hooks';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sqliteD1} from './helpers/sqlite-d1.mjs';

mkdirSync('.test-output',{recursive:true});
const fixture=globalThis.__petDuel={env:{},identity:new AsyncLocalStorage()};
await build({stdin:{contents:`export {GET,POST} from './app/api/club/route';export {freezeSharedArrays} from './lib/club-view-shared';export {POST as ticket} from './app/api/pet-duel/route';export {GET as lobbyCount,POST as matchTicket} from './app/api/pet-duel/match/route';export {ClubReader} from './lib/club-reader-object';export {PetDuelRoom} from './lib/pet-duel-room';export {PetDuelLobby} from './lib/pet-duel-lobby';export {load,save} from './lib/store';export {appendTreasureLedger} from './lib/domain/treasure-ledger';export {emptyState} from './lib/domain/types';export {coinEpoch,coinFixture} from './tests/helpers/automatic-coins-fixture';`,resolveDir:process.cwd(),loader:'ts'},
 outfile:'.test-output/pet-duel-api.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'isolated-duel',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'duel'}));
 b.onResolve({filter:/(?:^|\/)auth$/},()=>({path:'auth',namespace:'duel'}));
 b.onLoad({filter:/.*/,namespace:'duel'},a=>({loader:'js',contents:a.path==='env'
  ?'export const env=globalThis.__petDuel.env;export class DurableObject{constructor(ctx,env){this.ctx=ctx;this.env=env}}'
  :'export const getAppUser=async()=>globalThis.__petDuel.identity.getStore()??null;export const passwordEnabled=async()=>true;export const getAppCredential=async()=>null;export const sessionCookie="yulin_session";export const hashToken=async t=>t;'}));
}}]});
globalThis.WebSocketRequestResponsePair=class{constructor(a,b){this.a=a;this.b=b}};
const db=sqliteD1();fixture.env.DB=db.db;
const api=await import(pathToFileURL(resolve('.test-output/pet-duel-api.mjs')).href);
// shared states are read by the duel routes and rooms (2026-12-12): any change in place must fail loudly
api.freezeSharedArrays(true);
let clock=api.coinEpoch;const originalNow=Date.now;Date.now=()=>clock;

// One room object per duel, as Durable Objects are; its storage, sockets and alarm are plain objects here.
const rooms=new Map();
function fakeObject(Kind){
 const storage=new Map(),sockets=[];let alarm=null;
 const ctx={storage:{get:async k=>structuredClone(storage.get(k)),put:async(k,v)=>{storage.set(k,structuredClone(v))},delete:async k=>storage.delete(k),setAlarm:async t=>{alarm=t},deleteAlarm:async()=>{alarm=null}},
  acceptWebSocket:ws=>{sockets.push(ws)},getWebSockets:()=>sockets.filter(ws=>!ws.closed),setWebSocketAutoResponse:()=>{},blockConcurrencyWhile:async f=>f()};
 const o=new Kind(ctx,fixture.env);o.alarmAt=()=>alarm;return o;
}
function roomFor(name){if(!rooms.has(name))rooms.set(name,fakeObject(api.PetDuelRoom));return rooms.get(name)}
fixture.env.PET_DUEL={idFromName:name=>name,get:name=>({fetch:(url,init)=>roomFor(name).fetch(new Request(url,init))})};
const lobby=fakeObject(api.PetDuelLobby);
fixture.env.PET_DUEL_LOBBY={idFromName:name=>name,get:name=>{assert.equal(name,'lobby');return {fetch:(url,init)=>lobby.fetch(new Request(url,init))}}};
const socket=()=>({sent:[],closed:false,readyState:1,send(m){if(this.closed)throw new Error('closed');this.sent.push(JSON.parse(m))},serializeAttachment(v){this.att=v},deserializeAttachment(){return this.att},close(){this.closed=true;this.readyState=3},
 get last(){return this.sent.filter(m=>m.t==='room').at(-1)}});

const identity=id=>({userId:id,method:'password',displayName:'Fictional '+id});
const origin='https://club.example';
const post=async(id,action,payload,requestId=crypto.randomUUID())=>{
 const revision=(await api.load()).revision;
 return fixture.identity.run(identity(id),()=>api.POST(new Request(origin+'/api/club',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({action,payload,requestId,revision,actor:id})})));
};
const ticket=(id,duelId)=>fixture.identity.run(identity(id),()=>api.ticket(new Request(origin+'/api/pet-duel',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({duelId})})));
async function enter(id,duelId){
 const r=await ticket(id,duelId);assert.equal(r.status,200,await r.clone().text());
 const data=await r.json();assert.deepEqual(Object.keys(data).sort(),['token','url'],'入场票不能携带种子、阵容或内部信息');
 assert.equal(r.headers.get('Cache-Control'),'no-store');
 const {url}=data,token=new URL(url,origin).searchParams.get('t'),room=roomFor(duelId),meta=await room.ctx.storage.get('meta');
 const player=await room.ctx.storage.get('ticket:'+token);assert.ok(player,'the ticket opens the room');
 const ws=socket();await room.join(ws,meta,player);return ws;
}
const say=(duelId,ws,msg)=>roomFor(duelId).webSocketMessage(ws,JSON.stringify(msg));
const day=86400000;
const pet=(id,kind,extra={})=>({id,kind,at:api.coinEpoch-30*day,source:'draw',affinity:0,hatchedAt:api.coinEpoch-20*day,grownAt:api.coinEpoch-10*day,...extra});

try{
 const s=api.coinFixture();
 s.players[1].pets={items:[pet('a1','tiger',{affinity:90}),pet('a2','fire',{affinity:10,arts:['scrollBell'],artOn:'scrollBell',skills:{scrollBell:3},loadout:['basic','spark','foxfire','scrollBell']})]};
 s.players[2].pets={items:[pet('b1','qing',{affinity:50}),pet('b2','water',{affinity:40})]};
 await api.save(s,'fictional-seed',api.emptyState());

 let r=await post('member1','petDuelInvite',{targetId:'p2',size:2});assert.equal(r.status,200,await r.clone().text());
 let stored=await api.load();const duel=stored.settings.petDuels.at(-1);assert.equal(duel.status,'invited');
 const reader=new api.ClubReader({},fixture.env),checks=[];
 let mode='normal',tickets=0;
 const actualRoom=fixture.env.PET_DUEL;
 fixture.env.PET_DUEL={...actualRoom,get:id=>({fetch:(url,init)=>{
  if(url.endsWith('/ticket'))tickets++;
  return actualRoom.get(id).fetch(url,init);
 }})};
 fixture.env.CLUB_READER={idFromName:name=>name,get:()=>({fetch:async req=>{
  if(req.headers.get('X-Club-Reader-Kind')!=='duel-entry')return reader.fetch(req);
  checks.push(await req.clone().json());
  if(mode==='old')return new Response('bad request',{status:400});
  const result=await reader.fetch(req);
  if(mode==='lost')throw Error('response lost');
  return result;
 }})};
 r=await ticket('member2',duel.id);assert.equal(r.status,409,'the other side gets in once they have accepted');
 r=await ticket('member3',duel.id);assert.equal(r.status,404,'nobody else gets in');
 assert.equal(tickets,0);assert.deepEqual(checks,[{duelId:duel.id},{duelId:duel.id}]);
 mode='old';assert.equal((await ticket('member3',duel.id)).status,404);
 mode='lost';const one=await enter('member1',duel.id);
 assert.equal(tickets,1,'资格响应丢失后重新核对，房间只签一张票');
 mode='normal';
 assert.equal(one.last.phase,'waiting');assert.deepEqual(one.last.present,[true,false]);

 r=await post('member2','petDuelAnswer',{duelId:duel.id,accept:true});assert.equal(r.status,200,await r.clone().text());
 const two=await enter('member2',duel.id),room=roomFor(duel.id);
 assert.equal(two.last.phase,'picking');assert.equal(one.last.phase,'picking','both hear it start');
 assert.deepEqual(one.last.roster.map(p=>p.petId),['a1','a2'],'each sees their own pets, most 亲密 first');assert.deepEqual(two.last.roster.map(p=>p.petId),['b1','b2']);
 assert.equal(room.alarmAt(),clock+20000,'20 seconds to pick');

 await say(duel.id,one,{t:'pick',pets:['a2','a2']});assert.match(one.sent.at(-1).message,/2 只不同/);
 await say(duel.id,one,{t:'pick',pets:['a2','a1']});assert.deepEqual(two.last.picked,[true,false]);
 clock+=20000;await room.alarm();
 let v=one.last;assert.equal(v.phase,'fighting','the slow one gets the pets with the most 亲密');
 assert.deepEqual(v.duel.sides.map(x=>x.pets.map(p=>p.petId)),[['a2','a1'],['b1','b2']]);assert.equal(v.duel.rng,0,'no peeking at the random numbers');

 // 选宠期遗留的提前唤醒不能延长下一招的时限。
 const beforeAlarm=room.alarmAt(),sentBefore=one.sent.length;
 clock+=500;await room.alarm();
 assert.equal(room.alarmAt(),beforeAlarm);assert.equal(one.sent.length,sentBefore);
 // a few moves in turn; one player lets the time run out once
 const ws=[one,two];let timedOut=false;
 for(let k=0;k<6&&!one.last.duel.end;k++){
  const st=one.last.duel,who=st.replace??st.turn;
  if(st.replace!==undefined){await say(duel.id,ws[who],{t:'move',move:{type:'switch',to:st.sides[who].pets.findIndex(p=>p.hp>0)}});continue}
  if(!timedOut&&who===1){timedOut=true;const before=st.steps.length;clock+=20000;await room.alarm();assert.ok(one.last.duel.steps.length>before,'time out: the plain attack');continue}
  await say(duel.id,ws[1-who],{t:'move',move:{type:'skill',skill:'basic'}});assert.match(ws[1-who].sent.at(-1).message,/还没轮到你/);
  if(k<=1)for(const id of ['scrollMountain','scrollHold','scrollWave','scrollAsh']){
   await say(duel.id,ws[who],{t:'move',move:{type:'skill',skill:id}});
   assert.equal(ws[who].sent.at(-1).t,'error');
   assert.equal(ws[who].last.duel.steps.length,st.steps.length);
  }
  const actor=st.sides[who].pets[st.sides[who].active];
  const skill=actor.petId==='a2'&&k<=1?'scrollBell':actor.f.kind==='tiger'?'swipe':'basic';
  await say(duel.id,ws[who],{t:'move',move:{type:'skill',skill}});
 }
 assert.ok(timedOut);assert.ok(one.last.duel.steps.some(s=>s.move==='scrollBell'));
 if(!one.last.duel.end){
  // the challenged side walks out: 20 seconds later it has lost
  two.closed=true;await room.webSocketClose(two);assert.equal(one.last.absent[1],clock);
  clock+=20000;await room.alarm();
  assert.equal(one.last.duel.end.winner,0);assert.equal(one.last.duel.end.reason,'left');
 }
 v=one.last;assert.equal(v.phase,'over');assert.equal(v.settled,true,'the result is written at once');
 stored=await api.load();
 const done=stored.settings.petDuels.find(x=>x.id===duel.id);assert.equal(done.status,'done');assert.equal(done.winner,v.duel.end.winner===0?'p1':'p2');
 const a=stored.players.find(p=>p.id==='p1'),b=stored.players.find(p=>p.id==='p2');
 assert.equal(a.pets.duels[0].id,duel.id);assert.equal(b.pets.duels[0].id,duel.id);assert.equal(a.pets.sorties.length,1,'a sortie for the challenger');
 assert.ok(a.pets.items.every(p=>p.fought===clock-0||p.fought<=clock),'both rest after it');
 await room.alarm();assert.equal((await api.load()).revision,stored.revision,'settled once');
 // over and settled: no more alarms, even with a player still marked as having walked out (it looped before, 2026-12-12)
 {const over=await room.ctx.storage.get('room');over.absent=[clock-60000,null];await room.ctx.storage.put('room',over);await room.alarm();assert.equal(room.alarmAt(),null,'a settled duel sets no more alarms')}
 r=await ticket('member1',duel.id);assert.equal(r.status,409,'a finished duel has no room to go back to');

 // 匹配: the next day. Both look for 1 against 1 in the lobby and meet; a third one with too few pets cannot even look.
 clock+=86400000;
 const matchTicket=(id,size)=>fixture.identity.run(identity(id),()=>api.matchTicket(new Request(origin+'/api/pet-duel/match',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({size})})));
 const seek=async(id,size)=>{const r=await matchTicket(id,size);assert.equal(r.status,200,await r.clone().text());const {url}=await r.json(),u=new URL(url,origin);
  assert.equal(u.pathname,'/api/pet-duel/match-ws');const t=u.searchParams.get('t'),ticket=await lobby.ctx.storage.get('ticket:'+t);assert.ok(ticket);
  const ws=socket();await lobby.join(ws,ticket);return ws};
 r=await matchTicket('member3',1);assert.equal(r.status,409);assert.match((await r.json()).error,/不够 1 只/);
 r=await matchTicket('member1',4);assert.equal(r.status,400);
 const seekA=await seek('member1',1);
 assert.ok(checks.some(x=>x.size===1),'匹配入场也使用常驻对象检查');
 assert.equal(seekA.sent.at(-1).t,'waiting');assert.equal(seekA.sent.at(-1).waiting[1],1);assert.equal(lobby.alarmAt(),clock+180000,'three minutes at most');
 r=await fixture.identity.run(identity('member2'),()=>api.lobbyCount());assert.deepEqual((await r.json()).waiting,{1:1,2:0,3:0},'others can see someone is waiting');
 const seekB2=await seek('member2',2);assert.equal(seekB2.sent.at(-1).t,'waiting','another size does not meet');
 const seekB=await seek('member2',1);assert.ok(seekB2.closed,'a newer search of the same member takes over');assert.equal(seekB2.sent.at(-1).t,'replaced');
 const met=seekA.sent.at(-1);assert.equal(met.t,'matched');assert.deepEqual(seekB.sent.at(-1),met);assert.ok(seekA.closed&&seekB.closed);
 stored=await api.load();const m=stored.settings.petDuels.find(x=>x.id===met.duelId);
 assert.equal(m.status,'accepted');assert.equal(m.match,true);assert.equal(m.from,'p1','the one who waited longer');assert.equal(m.to,'p2');
 const a1=await enter('member1',m.id),b1=await enter('member2',m.id);assert.equal(b1.last.phase,'picking');assert.equal(a1.last.phase,'picking','into the room as usual');
 r=await matchTicket('member1',1);assert.equal(r.status,409,'one duel at a time');
 // nobody comes: after three minutes the search ends
 clock+=86400000*2;
 const alone=await seek('member3',1).catch(()=>null);assert.equal(alone,null,'member3 still cannot');
 const waitA=await seek('member1',1);clock+=179000;await lobby.alarm();assert.equal(waitA.sent.at(-1).t,'waiting');
 clock+=1000;await lobby.alarm();assert.equal(waitA.sent.at(-1).t,'timeout');assert.ok(waitA.closed);assert.equal(lobby.alarmAt(),null)
 // matched, but only one comes into the room: after 5 minutes the room closes and so does the duel — no longer on, nobody
 // kept from looking again, no sortie used (it used to stay 「开始了」 for half an hour)
 const pair=async()=>{const x=await seek('member1',1),y=await seek('member2',1);const id=x.sent.at(-1).duelId;assert.equal(y.sent.at(-1).duelId,id);return id};
 const lone=await pair(),room1=roomFor(lone);
 assert.ok(await room1.ctx.storage.get('meta'),'the lobby opens the room at once');assert.equal(room1.alarmAt(),clock+300000,'its clock runs');
 const onlyA=await enter('member1',lone);assert.equal(onlyA.last.phase,'waiting');
 // 等人时离开，旧离场闹钟不应每次都重排在过去，重连也不能延长五分钟期限。
 const expires=clock+300000;
 onlyA.closed=true;await room1.webSocketClose(onlyA);
 assert.equal(room1.alarmAt(),expires,'单人离开不再启动离场倒计时');
 clock+=20000;await room1.alarm();
 assert.equal(room1.alarmAt(),expires,'等人时只保留开房截止时间');
 const returned=await enter('member1',lone);
 assert.equal(room1.alarmAt(),expires);
 clock=expires;await room1.alarm();
 assert.equal(returned.last.phase,'over');assert.equal(returned.last.settled,true,'the page refreshes the club data');assert.match(returned.last.note,/没有开始/);
 stored=await api.load();assert.equal(stored.settings.petDuels.find(x=>x.id===lone).status,'cancelled');
 assert.ok(stored.audits.some(x=>x.action==='petDuelClose'&&x.changes.duelId===lone));
 assert.equal(stored.players.find(p=>p.id==='p1').pets.sorties?.filter(t=>t>clock-day).length??0,0,'no sortie used');
 assert.equal(room1.alarmAt(),null,'nothing more to do');
 // matched and nobody comes in at all: the room's own clock closes it the same way
 const none=await pair();clock+=300000;await roomFor(none).alarm();
 stored=await api.load();assert.equal(stored.settings.petDuels.find(x=>x.id===none).status,'cancelled');
 r=await matchTicket('member1',1);assert.equal(r.status,200,'free to look again');
 // a duel won by knocking the other out pays 击倒羽币: the whole result must still be written (it used to be refused by
 // the ledger's account check, so it stayed 「开始了」 and nothing was recorded)
 clock+=day;
 let seeded=await api.load();const prev=structuredClone(seeded);
 seeded.players.find(p=>p.id==='p2').pets.items.push(pet('b3','duck',{grownAt:undefined,affinity:5}));
 // Formal 约战 is independent: no formal battle reward windows, and substantial earlier income.
 assert.deepEqual(seeded.settings.petBattleRewards?.winWindows??[],[]);
 for(const id of ['p1','p2'])api.appendTreasureLedger(seeded,{playerId:id,delta:1500,kind:'prize',reason:'斗法击倒对方',actor:'member'+id.slice(1),at:clock,requestId:'pet-battle:final-allowance-'+id});
 await api.save(seeded,'fictional-baby',prev);
 const ko=await pair(),koA=await enter('member1',ko),koB=await enter('member2',ko);
 await say(ko,koA,{t:'pick',pets:['a1']});await say(ko,koB,{t:'pick',pets:['b3']});assert.equal(koA.last.phase,'fighting');
 for(let k=0;k<80&&!koA.last.duel.end;k++){const st=koA.last.duel,who=st.turn;await say(ko,[koA,koB][who],{t:'move',move:{type:'skill',skill:who===0?'swipe':'peck'}})}
 const end=koA.last.duel.end;assert.equal(end.reason,'knockout',JSON.stringify(end));
 assert.equal(koA.last.settled,true,'written at once');assert.ok(koA.last.coins>0,'the winner gets 击倒羽币');
 stored=await api.load();assert.equal(stored.settings.petDuels.find(x=>x.id===ko).status,'done');
 const winner=end.winner===0?'p1':'p2',paid=stored.treasureLedger.find(x=>x.requestId==='pet-duel:'+ko);
 assert.equal(paid.playerId,winner);assert.equal(paid.delta,koA.last.coins);assert.equal(stored.accounts.find(x=>x.id===paid.actor)?.playerId,winner,'booked under the account of the winner');
 assert.equal(stored.players.find(p=>p.id==='p1').pets.duels[0].id,ko);
 // 匹配期间不能被揍: while member1 looks for a duel nobody may set out against them; once they stop, they may
 clock+=day;
 const looking=await seek('member1',1);
 r=await post('member2','petBattle',{targetId:'p1',petId:'b1'});assert.equal(r.status,409);assert.match((await r.json()).error,/正在匹配约战/);
 await lobby.webSocketMessage(looking,'cancel');
 assert.equal(db.sql.prepare('SELECT COUNT(*) AS n FROM pet_attack_inbox').get().n,0,'约战和未结算的挑战没有守家提醒');
 r=await post('member2','petBattle',{targetId:'p1',petId:'b1'});assert.equal(r.status,200,await r.clone().text());
 // Owner-only eligibility, including invitations, old match tickets and already-open picking rooms.
 const requireStatus=async(promise,status,re)=>{const response=await promise;assert.equal(response.status,status,await response.clone().text());if(re)assert.match((await response.clone().json()).error,re);return response};
 const setBan=(banned,playerId='p2',who='owner')=>post(who,'petBattleBan',{playerId,banned});
 const view=async id=>{const r=await requireStatus(fixture.identity.run(identity(id),()=>api.GET(new Request(origin+'/api/club'))),200);return r.json()};
 const battleView=d=>d.treasureShop.pets.battle;
 clock+=day;
 const banTarget='p2';
 await requireStatus(setBan(true,banTarget,'member1'),403);
 await requireStatus(setBan(true,'p0'),400,/宗主/);
 await requireStatus(setBan(true,'not-a-member'),400,/正式球友/);
 // A non-owner admin is also refused at the domain, not merely by hiding a button.
 {const state=await api.load(),before=structuredClone(state);state.accounts.find(x=>x.id==='member3').role='admin';await api.save(state,'fictional-deputy',before)}
 await requireStatus(setBan(true,banTarget,'member3'),403,/只有宗主/);
 const waitingId=crypto.randomUUID();
 await requireStatus(post('member2','petDuelInvite',{targetId:'p1',size:1},waitingId),200);
 await requireStatus(setBan(true),200);
 await requireStatus(setBan(true),200);
 stored=await api.load();assert.deepEqual(stored.settings.petBattleBans,[banTarget]);
 assert.equal(stored.audits.filter(x=>x.action==='petBattleBan').length,1);
 assert.equal(stored.settings.petDuels.find(x=>x.id===waitingId).status,'cancelled');
 await requireStatus(post('member1','petDuelAnswer',{duelId:waitingId,accept:true}),403,/暂时不能参加斗法/);
 const mine=battleView(await view('member2')),other=await view('member1'),owner=battleView(await view('owner'));
 assert.match(mine.banReason,/宗主暂停/);assert.equal(mine.duel.roster,0);assert.equal(mine.duel.current,undefined);
 assert.ok(owner.banTargets.some(x=>x.playerId===banTarget&&x.banned));assert.equal(battleView(other).banReason,null);
 assert.deepEqual(battleView(other).banTargets,[]);assert.ok(!('petBattleBans' in other.settings));
 for(const payload of [{},{manual:true},{team:['b1','b2']},{manual:true,team:['b1','b2']}]){
  await requireStatus(post('member2','petBattle',{targetId:'p1',petId:'b1',...payload}),403,/斗法资格.*暂停/);
 }
 // 禁攻不是免战：别人看见正常防守阵容，不能从公开视图判断谁被暂停。
 const defender=battleView(other).opponents.find(o=>o.playerId===banTarget);
 assert.ok(defender.team>=2);assert.equal(defender.lineup.length,defender.team);assert.ok(!('unavailable' in defender));
 await requireStatus(post('member2','petGuards',{petIds:['b2','b1']}),200);
 await requireStatus(post('member1','petBattle',{targetId:'p2',petId:'a1'}),200);
 const defended=battleView(await view('member2'));
 assert.equal(defended.battles[0].side,1);assert.equal(defended.unseen,0);
 assert.equal((await api.load()).players.find(p=>p.id===banTarget).pets.battles[0].defender.petId,'b2');
 await requireStatus(post('member2','petBattleSeen',{}),200);
 assert.equal(battleView(await view('member2')).seenAt,mine.seenAt,'旧弹窗不能覆盖隐藏期间的已读时间');
 await requireStatus(post('member1','petDuelInvite',{targetId:'p2',size:1}),403,/对方暂时/);
 await requireStatus(post('member2','petDuelInvite',{targetId:'p1',size:1}),403,/斗法资格/);
 await requireStatus(matchTicket('member2',1),409,/斗法资格/);
 await requireStatus(post('member2','petPracticeStart',{}),200);
 await requireStatus(post('member2','petVisit',{playerId:'p1'}),200);
 await requireStatus(setBan(false),200);
 const restored=battleView(await view('member2'));
 assert.equal(restored.banReason,null);assert.ok(restored.unseen>0);
 await requireStatus(post('member2','petBattleSeen',{}),200);
 assert.equal(battleView(await view('member2')).unseen,0);
 clock+=day;
 await requireStatus(post('member2','petBattle',{targetId:'p1',petId:'b1'}),200);
 clock+=day;
 // A match ticket issued before a ban cannot result in a new room after the ban.
 const oldSearch=await seek('member2',1);
 await requireStatus(setBan(true),200);
 const newSearch=await seek('member1',1);
 assert.equal(oldSearch.sent.at(-1).t,'error');assert.match(oldSearch.sent.at(-1).message,/斗法资格/);
 assert.equal(newSearch.sent.at(-1).t,'waiting');
 await lobby.webSocketMessage(newSearch,'cancel');
 await requireStatus(setBan(false),200);
 const pickedRoom=await pair(),pickerA=await enter('member1',pickedRoom),pickerB=await enter('member2',pickedRoom);
 await say(pickedRoom,pickerA,{t:'pick',pets:['a1']});assert.equal(pickerA.last.phase,'picking');
 await requireStatus(setBan(true),200);
 await say(pickedRoom,pickerB,{t:'pick',pets:['b1']});
 assert.equal(pickerA.last.phase,'over');assert.equal(pickerA.last.duel,undefined);assert.match(pickerA.last.note,/暂时不能参加斗法/);
 assert.equal((await api.load()).settings.petDuels.find(x=>x.id===pickedRoom).status,'cancelled');
 await requireStatus(setBan(false),200);
 const existing=await pair(),liveA=await enter('member1',existing),liveB=await enter('member2',existing);
 const [first,second]=liveA.last.you===0?[liveA,liveB]:[liveB,liveA];
 assert.equal(first.last.phase,'picking');
 await say(existing,liveA,{t:'pick',pets:['a1']});await say(existing,liveB,{t:'pick',pets:['b1']});
 assert.equal(first.last.phase,'fighting');
 await requireStatus(setBan(true),200);
 await say(existing,second,{t:'forfeit'});
 assert.equal(first.last.phase,'over');assert.equal((await api.load()).settings.petDuels.find(x=>x.id===existing).status,'done');
 await requireStatus(setBan(false),200);
 console.log('PASS owner duel ban: scoped eligibility, permission, expiry-free reversal, no disclosure, practice and garden, old queue, picking cancellation and existing combat settlement');
 console.log('PASS pet duel: invite, tickets, both in the room, picks and the slow picker, turns, a timeout, leaving, the result saved once; matching in the lobby, one search each, the timeout, a duel nobody came to closes, a knockout pays and is written, nobody attacks one who is looking');
}finally{Date.now=originalNow;db.close?.()}
