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
await build({stdin:{contents:`export {POST} from './app/api/club/route';export {POST as ticket} from './app/api/pet-duel/route';export {PetDuelRoom} from './lib/pet-duel-room';export {load,save} from './lib/store';export {emptyState} from './lib/domain/types';export {coinEpoch,coinFixture} from './tests/helpers/automatic-coins-fixture';`,resolveDir:process.cwd(),loader:'ts'},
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
let clock=api.coinEpoch;const originalNow=Date.now;Date.now=()=>clock;

// One room object per duel, as Durable Objects are; its storage, sockets and alarm are plain objects here.
const rooms=new Map();
function roomFor(name){
 if(!rooms.has(name)){
  const storage=new Map(),sockets=[];let alarm=null;
  const ctx={storage:{get:async k=>structuredClone(storage.get(k)),put:async(k,v)=>{storage.set(k,structuredClone(v))},setAlarm:async t=>{alarm=t},deleteAlarm:async()=>{alarm=null}},
   acceptWebSocket:ws=>{sockets.push(ws)},getWebSockets:()=>sockets.filter(ws=>!ws.closed),setWebSocketAutoResponse:()=>{},blockConcurrencyWhile:async f=>f()};
  const room=new api.PetDuelRoom(ctx,fixture.env);room.alarmAt=()=>alarm;rooms.set(name,room);
 }
 return rooms.get(name);
}
fixture.env.PET_DUEL={idFromName:name=>name,get:name=>({fetch:(url,init)=>roomFor(name).fetch(new Request(url,init))})};
const socket=()=>({sent:[],closed:false,send(m){this.sent.push(JSON.parse(m))},serializeAttachment(v){this.att=v},deserializeAttachment(){return this.att},close(){this.closed=true},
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
 const {url}=await r.json(),token=new URL(url,origin).searchParams.get('t'),room=roomFor(duelId),meta=await room.ctx.storage.get('meta');
 const player=await room.ctx.storage.get('ticket:'+token);assert.ok(player,'the ticket opens the room');
 const ws=socket();await room.join(ws,meta,player);return ws;
}
const say=(duelId,ws,msg)=>roomFor(duelId).webSocketMessage(ws,JSON.stringify(msg));
const day=86400000;
const pet=(id,kind,extra={})=>({id,kind,at:api.coinEpoch-30*day,source:'draw',affinity:0,hatchedAt:api.coinEpoch-20*day,grownAt:api.coinEpoch-10*day,...extra});

try{
 const s=api.coinFixture();
 s.players[1].pets={items:[pet('a1','tiger',{affinity:90}),pet('a2','fire',{affinity:10})]};
 s.players[2].pets={items:[pet('b1','qing',{affinity:50}),pet('b2','water',{affinity:40})]};
 await api.save(s,'fictional-seed',api.emptyState());

 let r=await post('member1','petDuelInvite',{targetId:'p2',size:2});assert.equal(r.status,200,await r.clone().text());
 let stored=await api.load();const duel=stored.settings.petDuels.at(-1);assert.equal(duel.status,'invited');
 r=await ticket('member2',duel.id);assert.equal(r.status,409,'the other side gets in once they have accepted');
 r=await ticket('member3',duel.id);assert.equal(r.status,404,'nobody else gets in');
 const one=await enter('member1',duel.id);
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

 // a few moves in turn; one player lets the time run out once
 const ws=[one,two];let timedOut=false;
 for(let k=0;k<6&&!one.last.duel.end;k++){
  const st=one.last.duel,who=st.replace??st.turn;
  if(st.replace!==undefined){await say(duel.id,ws[who],{t:'move',move:{type:'switch',to:st.sides[who].pets.findIndex(p=>p.hp>0)}});continue}
  if(!timedOut&&who===1){timedOut=true;const before=st.steps.length;clock+=20000;await room.alarm();assert.ok(one.last.duel.steps.length>before,'time out: the plain attack');continue}
  await say(duel.id,ws[1-who],{t:'move',move:{type:'skill',skill:'basic'}});assert.match(ws[1-who].sent.at(-1).message,/还没轮到你/);
  const skill=st.sides[who].pets[st.sides[who].active].f.kind==='tiger'?'swipe':'basic';
  await say(duel.id,ws[who],{t:'move',move:{type:'skill',skill}});
 }
 assert.ok(timedOut);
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
 r=await ticket('member1',duel.id);assert.equal(r.status,409,'a finished duel has no room to go back to');
 console.log('PASS pet duel: invite, tickets, both in the room, picks and the slow picker, turns, a timeout, leaving, the result saved once');
}finally{Date.now=originalNow;db.close?.()}
