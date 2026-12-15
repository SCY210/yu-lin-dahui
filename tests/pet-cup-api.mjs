// 灵宠大赛 end to end (docs/PET_CUP.md): the real club handler, the /api/pet-cup ticket route and the real room class with a
// fake Durable Object context and fake sockets, and transactional SQLite with fictional accounts only; no live requests.
import assert from 'node:assert/strict';
import {AsyncLocalStorage} from 'node:async_hooks';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sqliteD1} from './helpers/sqlite-d1.mjs';

mkdirSync('.test-output',{recursive:true});
const fixture=globalThis.__petCup={env:{},identity:new AsyncLocalStorage()};
await build({stdin:{contents:`export {GET,POST} from './app/api/club/route';export {freezeSharedArrays} from './lib/club-view-shared';export {POST as cupTicket} from './app/api/pet-cup/route';export {PetDuelRoom} from './lib/pet-duel-room';export {load,save} from './lib/store';export {emptyState} from './lib/domain/types';export {coinEpoch,coinFixture} from './tests/helpers/automatic-coins-fixture';export {gameTimes} from './lib/domain/pet-cup';`,resolveDir:process.cwd(),loader:'ts'},
 outfile:'.test-output/pet-cup-api.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'isolated-cup',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'cup'}));
 b.onResolve({filter:/(?:^|\/)auth$/},()=>({path:'auth',namespace:'cup'}));
 b.onLoad({filter:/.*/,namespace:'cup'},a=>({loader:'js',contents:a.path==='env'
  ?'export const env=globalThis.__petCup.env;export class DurableObject{constructor(ctx,env){this.ctx=ctx;this.env=env}}'
  :'export const getAppUser=async()=>globalThis.__petCup.identity.getStore()??null;export const passwordEnabled=async()=>true;export const getAppCredential=async()=>null;export const sessionCookie="yulin_session";export const hashToken=async t=>t;'}));
}}]});
globalThis.WebSocketRequestResponsePair=class{constructor(a,b){this.a=a;this.b=b}};
const db=sqliteD1();fixture.env.DB=db.db;
const api=await import(pathToFileURL(resolve('.test-output/pet-cup-api.mjs')).href);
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
const ok=async(id,action,payload)=>{const r=await post(id,action,payload);assert.equal(r.status,200,`${action}: ${await r.clone().text()}`);return r};
const ticket=(id,body)=>fixture.identity.run(identity(id),()=>api.cupTicket(new Request(origin+'/api/pet-cup',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)})));
async function enter(id,body){
 const r=await ticket(id,body);assert.equal(r.status,200,await r.clone().text());
 const data=await r.json();assert.deepEqual(Object.keys(data).sort(),['token','url','watch'],'入场票不能携带种子、阵容或场地安排');
 const {url}=data,duelId=new URL(url,origin).searchParams.get('duel'),token=new URL(url,origin).searchParams.get('t'),room=roomFor(duelId),meta=await room.ctx.storage.get('meta');
 const player=await room.ctx.storage.get('ticket:'+token);assert.ok(player);
 const ws=socket();await room.join(ws,meta,player);return {ws,room,duelId,watch:data.watch};
}
const day=86400000,H=3600000;
const pet=(id,kind,extra={})=>({id,kind,at:api.coinEpoch-30*day,source:'draw',affinity:0,hatchedAt:api.coinEpoch-20*day,grownAt:api.coinEpoch-10*day,...extra});

try{
 const s=api.coinFixture();
 s.players[1].pets={items:[pet('a1','tiger'),pet('a2','fire'),pet('a3','water'),pet('a4','qing')]};
 s.players[2].pets={items:[pet('b1','qing'),pet('b2','water'),pet('b3','fire')]};
 s.players[3].pets={items:[pet('c1','fire'),pet('c2','tiger')]};
 await api.save(s,'fictional-seed',api.emptyState());
 const t0=clock,times={signupEnd:t0+24*H,realmStart:t0+24*H,realmEnd:t0+48*H,knockoutStart:t0+72*H,roundGapHours:24,slotHours:2,limit:60,moveSec:15};

 // 只有宗主能开；副宗主、普通球友都不行
 // the first read runs the club's one-time upkeep on the seed (a new revision); the owner's form is sent after a read
 await fixture.identity.run(identity('owner'),()=>api.GET(new Request(origin+'/api/club')));
 let r=await post('member1','petCupStart',times);assert.equal(r.status,403,await r.clone().text());
 await ok('owner','petCupStart',times);
 let stored=await api.load();assert.ok(stored.settings.petCup);assert.ok(stored.audits.some(a=>a.action==='petCupStart'));
 // 页面看到的大赛：没有种子
 r=await fixture.identity.run(identity('member1'),()=>api.GET(new Request(origin+'/api/club')));
 const page=await r.text();assert.ok(page.includes('"cup"'));assert.ok(!page.includes(`"seed":${stored.settings.petCup.seed}`),'种子不进页面');

 // 报名：3–6 只自己的已破壳灵宠
 r=await post('member3','petCupJoin',{pets:['c1','c2']});assert.equal(r.status,400,'少于 3 只不能报');
 await ok('member1','petCupJoin',{pets:['a1','a2','a3']});
 await ok('member2','petCupJoin',{pets:['b1','b2','b3']});

 // 秘境：时间到自动开；做一件事
 clock=times.realmStart+1000;
 await ok('member1','petCupRealm',{action:{type:'explore'}});
 stored=await api.load();assert.equal(stored.settings.petCup.realm.players.p1.acts,1);
 // 秘境关闭：两人直接进决赛
 clock=times.realmEnd+1000;
 await ok('member1','petCupLineup',{pets:['a4','a1','a2','a3']});
 stored=await api.load();const m=stored.settings.petCup.matches[0];
 assert.deepEqual(m.sides.slice().sort(),['p1','p2']);
 // 淘汰赛：准备 → 禁场 → 排阵
 clock=times.knockoutStart+60000;
 await ok('member1','petCupReady',{matchId:m.id});
 r=await post('member1','petCupLineup',{pets:['a1','a2','a3']});assert.equal(r.status,400,'这一轮开打后不能换宠');
 await ok('member2','petCupReady',{matchId:m.id});
 r=await ticket('member1',{matchId:m.id,n:1});assert.equal(r.status,409,'禁场还没完不能进房间');
 await ok('member1','petCupBan',{matchId:m.id,n:1,field:'lava'});
 await ok('member2','petCupBan',{matchId:m.id,n:1,field:null});
 await ok('member1','petCupOrder',{matchId:m.id,n:1,pets:['a2','a1','a3','a4']});
 await ok('member2','petCupOrder',{matchId:m.id,n:1,pets:['b3','b2','b1']});

 // 开房即开打：两边阵容按交的顺序；页面拿不到以后的场地
 const one=await enter('member1',{matchId:m.id,n:1});
 assert.equal(one.watch,false);
 let v=one.ws.last;assert.equal(v.phase,'fighting');assert.equal(v.cup,true);
 const mine=v.duel.sides[v.you].pets.map(p=>p.petId);
 assert.deepEqual(mine,['a2','a1','a3','a4']);
 assert.equal(v.duel.cup.fields.length,1,'只给现在这块场地');assert.notEqual(v.duel.cup.fields[0],'lava','禁掉的不会抽到');
 assert.equal(v.duel.rng,0);
 // 观战：别人也能进，只看不动
 const fan=await enter('member4',{matchId:m.id,n:1});
 assert.equal(fan.watch,true);assert.equal(fan.ws.last.watch,true);
 await one.room.webSocketMessage(fan.ws,JSON.stringify({t:'forfeit'}));
 assert.equal(one.ws.last.duel.end,undefined,'观战的人不能替谁认输');
 // 对手不在房间：轮到对手时 2 秒后自动出招；一直打到这一局结束（按时出招的一方用时间到自动出招）
 for(let n=0;n<2000&&one.ws.last.phase!=='over';n++){clock=Math.max(clock+1,one.room.alarmAt()??clock+1);await one.room.alarm()}
 v=one.ws.last;assert.equal(v.phase,'over');assert.equal(v.settled,true);
 stored=await api.load();
 const g1=stored.settings.petCup.matches[0].games[0];
 assert.ok(g1.result,'结果写回俱乐部');assert.ok(['ko','limit'].includes(g1.result.reason));
 assert.equal(stored.settings.petCup.matches[0].games.length,2,'下一局 2 分钟后开始');
 assert.equal(stored.settings.petCup.matches[0].games[1].start,g1.result.at+120000);
 console.log('PASS pet cup api: owner-only start, sign-up rules, 秘境 opens on time, lineup locks once a round starts, bans and secret orders, the room starts at once with the submitted orders and only the current field, spectators watch only, away moves are played, the result is written back and the next game is scheduled');
}finally{Date.now=originalNow;db.close?.()}
