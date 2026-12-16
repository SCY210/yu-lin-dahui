// 灵园争霸 end to end (docs/LINGYUAN.md): the real route and the real room class with a fake Durable Object context and fake
// sockets, on SQLite with fictional accounts only: opening and joining a table, the room list, pets and bots, tickets used at
// the start, turns played for the absent, rewards by rank once and within the daily limit, practice tables, buying tickets and
// the owner's rules.
import assert from 'node:assert/strict';
import {AsyncLocalStorage} from 'node:async_hooks';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {seedAccountNoticeFixture} from './helpers/account-notice.mjs';
import {sqliteD1} from './helpers/sqlite-d1.mjs';

mkdirSync('.test-output',{recursive:true});
const fixture=globalThis.__lingyuan={env:{},identity:new AsyncLocalStorage()};
await build({stdin:{contents:`export {GET,POST} from './app/api/lingyuan/route';export {LingyuanRoom} from './lib/lingyuan-room';export {load,save} from './lib/store';export {emptyState} from './lib/domain/types';export {coinFixture,coinEpoch} from './tests/helpers/automatic-coins-fixture';export {appendPetLedger,petCoinBalance} from './lib/domain/treasure-ledger';export {affinityFor} from './lib/domain/pet-catalog';export {botAct} from './lib/domain/lingyuan';`,resolveDir:process.cwd(),loader:'ts'},
 outfile:'.test-output/lingyuan-api.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'lingyuan-test',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'ly'}));
 b.onResolve({filter:/(?:^|\/)auth$/},()=>({path:'auth',namespace:'ly'}));
 b.onLoad({filter:/.*/,namespace:'ly'},a=>({loader:'js',contents:a.path==='env'
  ?'export const env=globalThis.__lingyuan.env;export class DurableObject{constructor(ctx,env){this.ctx=ctx;this.env=env}}'
  :'export const getAppUser=async()=>globalThis.__lingyuan.identity.getStore()??null;export const passwordEnabled=async()=>true;'}));
}}]});
globalThis.WebSocketRequestResponsePair=class{constructor(a,b){this.a=a;this.b=b}};
const db=sqliteD1();fixture.env.DB=db.db;
const api=await import(pathToFileURL(resolve('.test-output/lingyuan-api.mjs')).href);
let clock=Date.parse('2035-03-25T10:00:00Z');const realNow=Date.now;Date.now=()=>clock;

const objects=new Map();
function objectFor(name){
 if(objects.has(name))return objects.get(name);
 const storage=new Map(),sockets=[];let alarm=null;
 const ctx={storage:{get:async k=>structuredClone(storage.get(k)),put:async(k,v)=>{storage.set(k,structuredClone(v))},delete:async k=>storage.delete(k),setAlarm:async t=>{alarm=t},deleteAlarm:async()=>{alarm=null}},
  acceptWebSocket:ws=>{sockets.push(ws)},getWebSockets:()=>sockets.filter(ws=>!ws.closed),setWebSocketAutoResponse:()=>{},blockConcurrencyWhile:async f=>f()};
 const o=new api.LingyuanRoom(ctx,fixture.env);o.alarmAt=()=>alarm;objects.set(name,o);return o;
}
fixture.env.LINGYUAN={idFromName:name=>name,get:name=>({fetch:(url,init)=>objectFor(name).fetch(new Request(url,init))})};
const socket=()=>({sent:[],closed:false,readyState:1,send(m){if(this.closed)throw new Error('closed');this.sent.push(JSON.parse(m))},serializeAttachment(v){this.att=v},deserializeAttachment(){return this.att},close(){this.closed=true;this.readyState=3},
 get last(){return this.sent.filter(m=>m.t==='room').at(-1)},get errors(){return this.sent.filter(m=>m.t==='error').map(m=>m.message)}});
const origin='https://club.example',url=origin+'/api/lingyuan';
const user=id=>id?{userId:id,method:'password',displayName:'Fictional'}:null;
const get=id=>fixture.identity.run(user(id),()=>api.GET());
const send=(id,body)=>fixture.identity.run(user(id),()=>api.POST(new Request(url,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)})));
const check=async(res,expected=200)=>{const r=await res;assert.equal(r.status,expected,await r.clone().text());return r.json()};
async function seat(id,room,action={action:'join',room}){
 const out=await check(send(id,action)),o=objectFor(out.room),player=await o.ctx.storage.get('ticket:'+out.token);
 assert.ok(player,'the ticket opens the room');
 const ws=socket();await o.join(ws,player);return {ws,room:out.room,o,watch:out.watch};
}
const say=(t,msg)=>t.o.webSocketMessage(t.ws,JSON.stringify(msg));
const tickets=async player=>{const row=await db.db.prepare('SELECT payload FROM pet_lingyuan WHERE player_id=?').bind(player).first();return row?JSON.parse(row.payload):null};
const rewardsOf=async player=>(await api.load()).treasureLedger.filter(r=>r.playerId===player&&r.reason.startsWith('灵园争霸第'));
/** let the room play every turn by the clock, as nobody acts */
async function playOut(t){for(let n=0;n<6000;n++){const at=t.o.alarmAt();if(at===null)return n;clock=Math.max(clock,at);await t.o.alarm()}const st=await t.o.ctx.storage.get("room");throw new Error("the game did not end "+JSON.stringify({phase:st.phase,settled:st.settled,note:st.note,tries:st.tries,round:st.game?.round,gphase:st.game?.phase,due:st.due,clock,alarm:t.o.alarmAt()}))}

try{
 const s=api.coinFixture(),day=86400000;
 s.players[1].pets={items:[{id:'ly-pet',kind:'fire',at:api.coinEpoch-30*day,source:'draw',hatchedAt:api.coinEpoch-20*day,grownAt:api.coinEpoch-10*day,affinity:api.affinityFor(40,'fire'),curve:3}]};
 api.appendPetLedger(s,{playerId:'p1',delta:100,kind:'grant',reason:'测试',actor:'owner',at:api.coinEpoch,requestId:'seed-p1'});
 s.players[7].enabled=false;
 await seedAccountNoticeFixture(s);await api.save(s,'fictitious-lingyuan',api.emptyState());

 // signed out and guests are refused; a member sees one free ticket and no tables
 assert.equal((await get(null)).status,401);assert.equal((await get('member7')).status,403);
 let hall=await check(get('member1'));
 assert.equal(hall.tickets,1);assert.deepEqual(hall.rooms,[]);assert.equal(hall.rewardsLeft,2);assert.equal(hall.canEdit,undefined);
 await check(send('member1',{action:'create',maxRounds:7}),400);

 // member1 opens a table with their fire pet; member2 joins; the list shows it
 const a=await seat('member1',null,{action:'create',maxRounds:12});
 assert.equal(a.ws.last.phase,'lobby');assert.equal(a.ws.last.host,'p1');assert.equal(a.ws.last.pets[0].el,'火');assert.equal(a.ws.last.pet,'ly-pet');
 const b=await seat('member2',a.room);
 assert.deepEqual(b.ws.last.members.map(m=>m.name),['Fictional member1','Fictional member2']);assert.deepEqual(b.ws.last.pets,[]);
 hall=await check(get('member3'));assert.equal(hall.rooms.length,1);assert.equal(hall.rooms[0].phase,'lobby');assert.deepEqual(hall.rooms[0].names.length,2);

 // only the host adds bots and starts; nobody picks someone else's pet
 await say(b,{t:'bot',add:true});assert.match(b.ws.errors.at(-1),/房主/);
 await say(b,{t:'start'});assert.match(b.ws.errors.at(-1),/房主/);
 await say(b,{t:'pet',id:'ly-pet'});assert.match(b.ws.errors.at(-1),/自己的灵宠/);
 await say(a,{t:'bot',add:true});assert.equal(a.ws.last.bots,1);
 await say(a,{t:'rounds',n:12});

 // quick words: one at a time per person
 await say(b,{t:'emote',i:0});await say(b,{t:'emote',i:1});
 assert.equal(a.ws.sent.filter(m=>m.t==='emote').length,1);assert.equal(a.ws.sent.find(m=>m.t==='emote').text,'发财了');

 // start: two real members, so each uses a ticket; three seats; the fire pet sits with its element
 await say(a,{t:'start'});
 const g=a.ws.last.game;assert.equal(a.ws.last.phase,'playing');assert.equal(g.seats.length,3);
 assert.equal(g.seats.find(x=>x.playerId==='p1').el,'火');assert.ok(g.seats.some(x=>x.bot));
 assert.equal((await tickets('p1')).freeUsed,true);assert.equal((await tickets('p2')).freeUsed,true);
 assert.ok(a.ws.last.members.every(m=>m.ticket===true));
 hall=await check(get('member3'));assert.equal(hall.rooms[0].phase,'playing');

 // a move out of turn is refused; latecomers may only watch
 const off=g.seats.findIndex((x,i)=>x.playerId&&i!==g.turn);
 const offWs=g.seats[off].playerId==='p1'?a:b;
 await say(offWs,{t:'act',act:{t:'roll'}});assert.match(offWs.ws.errors.at(-1),/还没轮到你/);
 const watcher=await seat('member3',a.room);assert.equal(watcher.watch,true);assert.equal(watcher.ws.last.watch,true);
 await say(watcher,{t:'act',act:{t:'roll'}});assert.match(watcher.ws.errors.at(-1),/不在这一桌/);

 // whoever's turn it is may act; a player who leaves is played for within seconds
 const turn=a.ws.last.game.turn,mover=a.ws.last.game.seats[turn];
 if(mover.playerId){const t=mover.playerId==='p1'?a:b;await say(t,{t:'act',act:{t:'roll'}});assert.ok(a.ws.last.game.seq>=1)}
 b.ws.close();await b.o.webSocketClose(b.ws);
 assert.equal(a.ws.last.members.find(m=>m.playerId==='p2').present,false);
 assert.ok(a.o.alarmAt()-clock<=20000+6*180+1500);

 // the rest plays out; ranks pay once, by the owner's numbers
 await playOut(a);
 const end=a.ws.last;assert.equal(end.phase,'over');assert.equal(end.settled,true);
 const rules=hall.rules,rank=id=>end.game.ranking.findIndex(i=>end.game.seats[i].playerId===id);
 for(const id of ['p1','p2']){
  const got=await rewardsOf(id);assert.equal(got.length,1);assert.equal(got[0].delta,rules.rewards[rank(id)]);assert.equal(end.rewards[id],rules.rewards[rank(id)]);
  assert.equal((await tickets(id)).rewarded,1);
 }
 await a.o.alarm();assert.equal((await rewardsOf('p1')).length,1,'paid once');
 hall=await check(get('member3'));assert.equal(hall.rooms.length,0,'the finished table leaves the list');

 // buying tickets: the price, the daily limit, the balance; a repeated request buys once
 const balance=(await check(get('member1'))).balance,requestId=crypto.randomUUID();
 hall=await check(send('member1',{action:'buy',count:1,requestId}));
 assert.equal(hall.tickets,1);assert.equal(hall.balance,balance-40);
 hall=await check(send('member1',{action:'buy',count:1,requestId}));assert.equal(hall.balance,balance-40,'the same request again buys nothing');
 let r=await send('member1',{action:'buy',count:5,requestId:crypto.randomUUID()});assert.equal(r.status,400);assert.match((await r.json()).error,/还能买 4 张/);
 r=await send('member4',{action:'buy',count:1,requestId:crypto.randomUUID()});assert.equal(r.status,400);assert.match((await r.json()).error,/灵兽币不够/);

 // a second ranked table: member1 uses the bought ticket, member2 has none and plays without a reward
 const c=await seat('member1',null,{action:'create',maxRounds:12}),d=await seat('member2',c.room);
 await say(c,{t:'start'});
 assert.equal((await tickets('p1')).bought,0);assert.deepEqual(c.ws.last.members.map(m=>m.ticket),[true,false]);
 await playOut(c);
 assert.equal((await rewardsOf('p2')).length,1,'no ticket, no reward');
 assert.equal(c.ws.last.rewards.p2,undefined);
 assert.equal(d.ws.last.phase,'over');

 // a practice table (one member and bots) uses no ticket and pays nothing
 const before=await tickets('p3');
 const e=await seat('member3',null,{action:'create',maxRounds:12});
 await say(e,{t:'bot',add:true});await say(e,{t:'bot',add:true});await say(e,{t:'start'});
 assert.equal(await tickets('p3'),before);
 await playOut(e);assert.equal((await rewardsOf('p3')).length,0);assert.equal(e.ws.last.settled,true);

 // an empty lobby closes; a member leaving hands the table on
 const f=await seat('member4',null,{action:'create',maxRounds:20}),h=await seat('member5',f.room);
 await say(f,{t:'leave'});assert.equal(h.ws.last.host,'p5');
 await say(h,{t:'leave'});assert.equal(h.ws.last.phase,'over');
 const lonely=await seat('member6',null,{action:'create',maxRounds:20});
 clock+=16*60000;await lonely.o.alarm();assert.equal(lonely.ws.last.phase,'over');
 await check(send('member2',{action:'join',room:crypto.randomUUID()}),404);

 // 房主结束这一局（2026-12-16）：只有房主能结束；按现在的身家排名次，不发奖励，开局用掉的帖子照原样退回，只退一次
 const t4=await tickets('p4'),t5=await tickets('p5');
 const j=await seat('member4',null,{action:'create',maxRounds:30}),k=await seat('member5',j.room);
 await say(j,{t:'start'});assert.deepEqual(j.ws.last.members.map(m=>m.ticket),[true,true]);
 assert.equal((await tickets('p4')).freeUsed,true);
 await say(k,{t:'end'});assert.match(k.ws.errors.at(-1),/只有房主能结束/);assert.equal(j.ws.last.phase,'playing');
 await say(j,{t:'end'});
 const stopped=j.ws.last;assert.equal(stopped.phase,'over');assert.equal(stopped.settled,true);assert.equal(stopped.game.stopped,true);
 assert.equal(stopped.game.ranking.length,2);assert.deepEqual(stopped.rewards,{p4:0,p5:0});assert.match(stopped.note,/房主提前结束/);
 assert.equal(k.ws.last.phase,'over','everyone at the table sees it end');
 assert.deepEqual(await tickets('p4'),t4??(await tickets('p4')),'member4 has the free ticket back');assert.equal((await tickets('p4')).freeUsed,false);
 assert.equal((await tickets('p5')).freeUsed,false);if(t5)assert.equal((await tickets('p5')).bought,t5.bought);
 assert.equal((await rewardsOf('p4')).length,0);assert.equal((await rewardsOf('p5')).length,0);
 await say(j,{t:'end'});await j.o.alarm();assert.equal((await tickets('p4')).freeUsed,false);assert.equal(j.o.alarmAt(),null,'nothing left to retry');

 // the owner's rules; members may not change them
 const owned={ticketPrice:25,rewards:[90,40,10,0],rewardGames:1,buyPerDay:3};
 assert.equal((await send('member1',{action:'rules',rules:owned})).status,403);
 hall=await check(send('owner',{action:'rules',rules:owned}));assert.deepEqual(hall.rules,owned);assert.equal(hall.canEdit,true);
 assert.ok((await api.load()).audits.some(x=>x.action==='petLingyuanRules'));
 console.log('PASS 灵园争霸：开桌入座、桌子列表、灵宠与傀儡、开局用帖、轮次与离线代走、按名次发奖一次、无帖不领、练习局、买帖、散桌、房主结束这一局与宗主规则');
}finally{Date.now=realNow}
