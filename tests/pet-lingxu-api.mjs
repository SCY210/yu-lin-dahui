import assert from 'node:assert/strict';
import {AsyncLocalStorage} from 'node:async_hooks';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {seedAccountNoticeFixture} from './helpers/account-notice.mjs';
import {sqliteD1} from './helpers/sqlite-d1.mjs';

// 灵墟寻宝 (docs/LINGXU.md) through the real route and SQLite: daily dice, rolls decided by the server, the board kept by
// seed, coins and items in the same transaction, buying, the merchant, repeats of one request and the owner's rules.
mkdirSync('.test-output',{recursive:true});
const fixture=globalThis.__lingxu={env:{},identity:new AsyncLocalStorage()};
await build({stdin:{contents:`export {GET,POST} from './app/api/pet-lingxu/route';export {load,save} from './lib/store';export {emptyState} from './lib/domain/types';export {coinFixture,coinEpoch} from './tests/helpers/automatic-coins-fixture';export {appendPetLedger,petCoinBalance} from './lib/domain/treasure-ledger';export {affinityFor} from './lib/domain/pet-catalog';export {boardOf} from './lib/domain/lingxu-play';export {lingxuEnd} from './lib/domain/lingxu';`,resolveDir:process.cwd(),loader:'ts'},outfile:'.test-output/pet-lingxu-api.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'lingxu-test',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'lingxu'}));
 b.onResolve({filter:/(?:^|\/)auth$/},()=>({path:'auth',namespace:'lingxu'}));
 b.onLoad({filter:/.*/,namespace:'lingxu'},a=>({loader:'js',contents:a.path==='env'?'export const env=globalThis.__lingxu.env;':'export const getAppUser=async()=>globalThis.__lingxu.identity.getStore()??null;export const passwordEnabled=async()=>true;'}));
}}]});
const db=sqliteD1();fixture.env.DB=db.db;
const api=await import(pathToFileURL(resolve('.test-output/pet-lingxu-api.mjs')).href);
const origin='https://club.example',url=origin+'/api/pet-lingxu',realNow=Date.now,realRandom=crypto.getRandomValues.bind(crypto);
let now=Date.parse('2035-03-25T10:00:00Z');Date.now=()=>now;
const user=i=>i===null?null:{userId:i?'member'+i:'owner',method:'password',displayName:'Fictional'};
const get=i=>fixture.identity.run(user(i),()=>api.GET());
const send=(i,body)=>fixture.identity.run(user(i),()=>api.POST(new Request(url,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)})));
const check=async(res,expected=200)=>{const r=await res;assert.equal(r.status,expected,await r.clone().text());return r.json()};
const roll=(i=1,requestId=crypto.randomUUID())=>check(send(i,{action:'roll',requestId}));
/** Every random draw of the route comes from this list, then from the real generator: 0.99 rolls a 6. */
let script=[];
crypto.getRandomValues=a=>{if(script.length&&a instanceof Uint32Array&&a.length===1){a[0]=Math.floor(script.shift()*4294967296)>>>0;return a}return realRandom(a)};
const lingxuCoins=async player=>(await api.load()).treasureLedger.filter(r=>r.playerId===player&&r.reason==='灵墟寻宝').reduce((n,r)=>n+r.delta,0);
try{
 const s=api.coinFixture();s.players[7].enabled=false;
 const pet={id:'lx-pet',kind:'fire',at:api.coinEpoch-86400000,source:'draw',hatchedAt:api.coinEpoch-86400000,grownAt:api.coinEpoch-3600000,affinity:api.affinityFor(40,'fire'),curve:3};
 s.players[1].pets={items:[pet]};
 api.appendPetLedger(s,{playerId:'p1',delta:500,kind:'grant',reason:'测试',actor:'owner',at:api.coinEpoch,requestId:'seed-p1'});
 await seedAccountNoticeFixture(s);
 await api.save(s,'fictitious-lingxu',api.emptyState());

 // guests and the signed-out are refused; a member gets today's five dice on a fresh board with only 山门 shown
 await check(get(null),401);await check(get(7),403);
 let st=await check(get(1));
 assert.equal(st.dice,5);assert.equal(st.pos,0);assert.equal(st.round,1);assert.equal(st.tiles.length,36);
 assert.deepEqual(st.tiles.map((t,i)=>t===null?null:i),[0,...Array(35).fill(null)]);assert.equal(st.tiles[0],'start');
 assert.equal(st.petId,'lx-pet');assert.equal(st.balance,500);
 const again=await check(get(1));assert.deepEqual(again.tiles,st.tiles,'reading again changes nothing');assert.equal(again.dice,5);
 const board=api.boardOf(JSON.parse((await db.db.prepare('SELECT payload FROM pet_lingxu WHERE player_id=?').bind('p1').first()).payload).seed);
 assert.equal(board[0],'start');assert.equal(board[api.lingxuEnd],'end');

 // a roll moves as far as the server's die says and opens only the tile it lands on
 script=[0.5];
 const first=await roll();
 assert.equal(first.last.roll,4);assert.equal(first.pos,first.last.to);assert.equal(first.dice,4+(first.last.dice??0),'one die spent; a 机缘 tile on the random board hands one back');
 assert.equal(first.tiles.filter(t=>t!==null).length,2+(first.last.to!==4?1:0),'landing, and the spot a portal or trap moved it to');
 assert.equal(first.tiles[4],board[4]);
 // the same request again: nothing more happens
 const id=crypto.randomUUID();
 const once=await roll(1,id),twice=await roll(1,id);
 assert.equal(twice.dice,once.dice);assert.equal(twice.last.id,id);assert.equal(twice.total.rolls,once.total.rolls);

 // what the rolls paid is in the ledger, kept apart under 灵墟寻宝
 assert.equal(await lingxuCoins('p1'),once.total.coins);

 // out of dice: refused, nothing changes
 while((await check(get(1))).dice>0){const r=await roll();if(r.offer)await check(send(1,{action:'offer',accept:false,requestId:crypto.randomUUID()}))}
 let r=await send(1,{action:'roll',requestId:crypto.randomUUID()});assert.equal(r.status,400,await r.clone().text());

 // buying: the price each, at most ten a day
 const before=(await check(get(1))).balance;
 st=await check(send(1,{action:'buy',count:2,requestId:crypto.randomUUID()}));
 assert.equal(st.dice,2);assert.equal(st.balance,before-60);assert.equal(st.bought,2);
 r=await send(1,{action:'buy',count:9,requestId:crypto.randomUUID()});assert.equal(r.status,400);
 assert.match((await r.json()).error,/还能买 8 个/);

 // the next day: five more, never above the cap of fifteen; the day's buying starts again
 now+=86400000;st=await check(get(1));assert.equal(st.dice,7);assert.equal(st.bought,0);
 for(let d=0;d<3;d++){now+=86400000;st=await check(get(1))}
 assert.equal(st.dice,15,'kept at the cap');

 // to the vault: four sixes from 山门 reach it whatever the tiles are (portals forward, traps back are both fine)
 const startRound=st.round;
 for(let n=0;n<12&&(await check(get(1))).round===startRound;n++){script=[0.99];const x=await roll();if(x.offer)await check(send(1,{action:'offer',accept:false,requestId:crypto.randomUUID()}))}
 st=await check(get(1));
 assert.equal(st.round,startRound+1,'reached the vault');assert.equal(st.pos,0);
 assert.deepEqual(st.tiles.map((t,i)=>t===null?null:i),[0,...Array(35).fill(null)],'a new board');
 const vault=st.log.find(e=>e.to===35);assert.ok(vault&&vault.coins>=60,'the vault paid');
 assert.equal(st.total.rounds,1);

 // the merchant: an offer stays until the next roll, buying takes the coins
 const rec=JSON.parse((await db.db.prepare('SELECT payload FROM pet_lingxu WHERE player_id=?').bind('p1').first()).payload);
 rec.offer={kind:'fruit',price:5,tile:rec.pos};
 await db.db.prepare('UPDATE pet_lingxu SET payload=? WHERE player_id=?').bind(JSON.stringify(rec),'p1').run();
 const fruits=(await api.load()).players[1].pets.fruits??0,coins=(await check(get(1))).balance;
 st=await check(send(1,{action:'offer',accept:true,requestId:crypto.randomUUID()}));
 assert.equal(st.offer,undefined);assert.equal(st.balance,coins-5);assert.equal((await api.load()).players[1].pets.fruits,fruits+1);
 r=await send(1,{action:'offer',accept:true,requestId:crypto.randomUUID()});assert.equal(r.status,400,'gone once bought');

 // choosing the pet to take: only one's own hatched pets
 r=await send(1,{action:'pet',petId:'nobody'});assert.equal(r.status,400);
 st=await check(send(1,{action:'pet',petId:'lx-pet'}));assert.equal(st.petId,'lx-pet');

 // members without pets still play; a beast passes them by
 st=await check(get(2));assert.equal(st.pets.length,0);assert.equal(st.petId,undefined);
 await roll(2);

 // the owner's rules; nobody else may change them
 const rules={freePerDay:3,hold:6,price:20,buyPerDay:4};
 r=await send(1,{action:'rules',rules});assert.equal(r.status,403);
 st=await check(send(0,{action:'rules',rules}));assert.deepEqual(st.rules,rules);
 assert.ok((await api.load()).audits.some(a=>a.action==='petLingxuRules'));
 now+=86400000;st=await check(get(2));assert.equal(st.dice,Math.min(6,4+3),'the new daily gift and cap');
 r=await send(2,{action:'buy',count:5,requestId:crypto.randomUUID()});assert.equal(r.status,400,'the new buying limit');assert.match((await r.json()).error,/最多买 4 个/);
 console.log('PASS 灵墟寻宝 API: daily dice and cap, server rolls, one tile shown, repeats ignored, coins in the ledger, buying limits, a new board at the vault, the merchant, choosing a pet, the owner\'s rules');
}finally{Date.now=realNow;crypto.getRandomValues=realRandom}
