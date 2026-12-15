// Real handlers and transactional SQLite with fictional accounts only; no live requests.
import assert from 'node:assert/strict';
import {AsyncLocalStorage} from 'node:async_hooks';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sqliteD1} from './helpers/sqlite-d1.mjs';
import {seedAccountNoticeFixture} from './helpers/account-notice.mjs';

mkdirSync('.test-output',{recursive:true});
const fixture=globalThis.__soulTest={env:{},identity:new AsyncLocalStorage()};
await build({stdin:{contents:`export {GET,POST} from './app/api/club/route';export {load,save} from './lib/store';export {emptyState} from './lib/domain/types';export {coinEpoch,coinFixture} from './tests/helpers/automatic-coins-fixture';`,resolveDir:process.cwd(),loader:'ts'},outfile:'.test-output/soul-api.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'isolated-pets',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'pets'}));
 b.onResolve({filter:/(?:^|\/)auth$/},()=>({path:'auth',namespace:'pets'}));
 b.onLoad({filter:/.*/,namespace:'pets'},a=>({loader:'js',contents:a.path==='env'?'export const env=globalThis.__soulTest.env;':'export const getAppUser=async()=>globalThis.__soulTest.identity.getStore()??null;export const passwordEnabled=async()=>true;'}));
}}]});
const db=sqliteD1();fixture.env.DB=db.db;
const api=await import(pathToFileURL(resolve('.test-output/soul-api.mjs')).href);
const originalNow=Date.now;
let now=Date.parse('2026-12-20T22:59:55Z');
Date.now=()=>now;
const identity=id=>({userId:id,method:'password',displayName:'Fictional '+id});
const origin='https://club.example';
const get=async(id,headers={})=>fixture.identity.run(identity(id),()=>api.GET(new Request(origin+'/api/club',{headers})));
const post=async(id,action,payload,requestId=crypto.randomUUID(),revision)=>{
 revision??=(await api.load()).revision;
 return fixture.identity.run(identity(id),()=>api.POST(new Request(origin+'/api/club',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({action,payload,requestId,revision,actor:id})})));
};
const release=(id,petId,key,confirm=true)=>post(id,'petSoulRelease',{petId,confirm},key);
const ok=async r=>{assert.equal(r.status,200,await r.clone().text());return r.json()};
const info=async()=>(await ok(await get('member1'))).treasureShop.pets;
const fail=async r=>{assert.ok([400,403,409].includes(r.status),await r.clone().text())};
try{
 const s=api.coinFixture(),player=s.players[1],at=now-10000;
 const owned=Array.from({length:108},(_,i)=>({id:'soul-'+i,kind:'qing',source:'draw',at,hatchedAt:at,affinity:0,...(i>=6?{storage:'stored'}:{})}));
 owned[7].source='support';owned[8].source='gift';owned[9].hatchedAt=undefined;owned[10].battleUntil=now+1000;
 owned[15].kind='dragon';owned[15].source='shop';owned[15].price=50;owned[16].kind='feilian';owned[17].kind='kui';owned[19].kind='feilian';owned[20].kind='kui';
 player.pets={items:owned,guards:['soul-11'],carry:[{petId:'soul-0',at}]};
 await seedAccountNoticeFixture(s);await api.save(s,'fictional-soul-seed',api.emptyState());
 let v=await info();
 assert.equal(v.items.length,6);assert.equal(v.storage.length,100);assert.equal(v.waiting.length,2);assert.equal(v.soulReleaseLeft,3);
 for(const i of [0,7,8,9,10,11]){try{await fail(await release('member1','soul-'+i))}catch(e){throw Error('unexpected release '+i,{cause:e})}}
 await fail(await release('member2','soul-14'));await fail(await release('member1','soul-14',undefined,false));
 const key=crypto.randomUUID();
 db.injectFailure(q=>q.startsWith('INSERT INTO audits'));
 try{assert.equal((await release('member1','soul-14',key)).status,503)}finally{db.injectFailure(null)}
 assert.equal((await info()).soulReleaseLeft,3);
 assert.deepEqual((await api.load()).treasureLedger,s.treasureLedger,'注入审计失败时返币也回滚');
 const duplicate=await Promise.all([release('member1','soul-14',key),release('member1','soul-14',key)]);
 const firstReplies=await Promise.all(duplicate.map(ok));
 assert.equal(firstReplies.filter(x=>x.warehouseRefilled===true).length,1);
 assert.deepEqual(firstReplies.flatMap(x=>x.soulReleaseCoins??[]),[50]);
 assert.equal(firstReplies.filter(x=>x.duplicate===true).length,1);
 assert.equal((await info()).soulReleaseLeft,2);
 const fromShop=await ok(await release('member1','soul-15'));
 assert.equal(fromShop.warehouseRefilled,true);assert.equal(fromShop.soulReleaseCoins,100);
 assert.equal((await info()).soulReleaseLeft,1);
 const keys=[crypto.randomUUID(),crypto.randomUUID()],ids=['soul-16','soul-17'];
 const finals=await Promise.all(ids.map((id,i)=>release('member1',id,keys[i])));
 assert.equal(finals.filter(r=>r.status===200).length,1);
 const winner=finals.findIndex(r=>r.status===200);
 const third=await ok(finals[winner]);
 assert.equal(third.warehouseRefilled,undefined);assert.equal(third.soulReleaseCoins,150);
 const replay=await ok(await release('member1',ids[winner],keys[winner]));
 assert.equal(replay.duplicate,true);assert.equal(replay.warehouseRefilled,undefined);assert.equal(replay.soulReleaseCoins,undefined);
 v=await info();assert.equal(v.soulReleaseLeft,0);assert.equal(v.storage.length,99);assert.equal(v.waiting.length,0);
 await fail(await release('member1','soul-18'));
 const snap=await api.load(),credits=snap.treasureLedger.filter(r=>r.reason.startsWith('灵宠返魂·'));
 assert.deepEqual(credits.map(r=>r.delta).sort((a,b)=>a-b),[50,100,150]);assert.ok(credits.every(r=>r.currency==='pet'&&r.playerId==='p1'&&r.kind==='refund'));
 assert.equal(new Set(credits.map(r=>r.requestId)).size,3);
 assert.deepEqual(snap.treasureLedger.filter(r=>!r.reason.startsWith('灵宠返魂·')),s.treasureLedger);assert.equal(snap.audits.filter(a=>a.action==='petSoulRelease').length,3);
 now=Date.parse('2026-12-20T23:00:00Z');
 assert.equal((await info()).soulReleaseLeft,3);
 await ok(await release('member1','soul-18'));assert.equal((await info()).soulReleaseLeft,2);
 const updateCup=async (patch,key)=>{
  const prior=await api.load(),next=structuredClone(prior);
  next.settings.petCup={id:'fixture-cup',n:1,name:'测试杯',by:'owner',at:now-1000,bv:68,seed:1,signupEnd:now+60000,realmStart:now+120000,realmEnd:now+180000,knockoutStart:now+240000,roundGapHours:24,slotHours:1,limit:20,moveSec:60,entries:[{playerId:'p1',at:now-1000,pets:['soul-19','soul-20','soul-21']}],lineups:{},...patch};
  await api.save(next,key,prior);
 };
 await updateCup({},'fixture-real-cup-signup');
 const signup=await release('member1','soul-19');
 assert.equal(signup.status,400);assert.match((await signup.json()).error,/先修改或取消大赛报名/);
 await updateCup({signupEnd:now-1,lineups:{p1:{pets:['soul-19','soul-20','soul-21'],at:now}}},'fixture-real-cup-waiting');
 const locked=await release('member1','soul-19');
 assert.equal(locked.status,400);assert.match((await locked.json()).error,/已锁定/);
 await updateCup({doneAt:now},'fixture-real-cup-ended');
 assert.equal((await ok(await release('member1','soul-19'))).soulReleaseCoins,150);
 await updateCup({stoppedAt:now},'fixture-real-cup-cancelled');
 assert.equal((await ok(await release('member1','soul-20'))).soulReleaseCoins,150);
 assert.equal((await info()).soulReleaseLeft,0);
 console.log('PASS warehouse100/soul release: ownership, active protections, confirmation, overflow, idempotency, concurrent quota, rollback, Madrid reset and fixed rarity refunds');
}finally{Date.now=originalNow;db.close();delete globalThis.__soulTest}
