// Actual club GET/POST and migrated SQLite, synthetic identities and a controlled clock.
import assert from 'node:assert/strict';
import {AsyncLocalStorage} from 'node:async_hooks';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sqliteD1} from './helpers/sqlite-d1.mjs';

mkdirSync('.test-output',{recursive:true});
const fixture=globalThis.__petWinCap={env:{},identity:new AsyncLocalStorage()};
await build({stdin:{contents:`export {GET,POST} from './app/api/club/route';export {load,save} from './lib/store';export {appendTreasureLedger} from './lib/domain/treasure-ledger';export {emptyState} from './lib/domain/types';export {coinEpoch,coinFixture} from './tests/helpers/automatic-coins-fixture';export {affinityFor} from './lib/domain/pet-catalog';export {petMaxHp} from './lib/domain/pet-battle-rules';export {manualOpenMs} from './lib/domain/pet-manual-battle';`,resolveDir:process.cwd(),loader:'ts'},outfile:'.test-output/pet-win-cap-api.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'isolated-win-cap',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'win-cap'}));
 b.onResolve({filter:/(?:^|\/)auth$/},()=>({path:'auth',namespace:'win-cap'}));
 b.onLoad({filter:/.*/,namespace:'win-cap'},a=>({loader:'js',contents:a.path==='env'?'export const env=globalThis.__petWinCap.env;':'export const getAppUser=async()=>globalThis.__petWinCap.identity.getStore()??null;export const passwordEnabled=async()=>true;'}));
}}]});
const db=sqliteD1();fixture.env.DB=db.db;
const api=await import(pathToFileURL(resolve('.test-output/pet-win-cap-api.mjs')).href);
const origin='https://club.example',originalNow=Date.now,hour=3600000;
let clock=api.coinEpoch;Date.now=()=>clock;
const member=i=>({userId:i?'member'+i:'owner',method:'password',displayName:'Fictional '+i});
const get=(i,headers={})=>fixture.identity.run(member(i),()=>api.GET(new Request(origin+'/api/club',{headers})));
const post=async(i,action,payload,key=crypto.randomUUID(),revision)=>{
 revision??=(await api.load()).revision;
 return fixture.identity.run(member(i),()=>api.POST(new Request(origin+'/api/club',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({action,payload,requestId:key,revision,actor:member(i).userId})})));
};
const tryBattle=(i,target,payload={},key,revision)=>post(i,'petBattle',{targetId:'p'+target,petId:'pet'+i,...payload},key,revision);
const checkOK=async p=>{const r=await p;assert.equal(r.status,200,await r.clone().text());return r};
const checkFail=async(p,re,status=400)=>{const r=await p;assert.equal(r.status,status,await r.clone().text());assert.match((await r.json()).error,re)};
const view=async i=>(await (await get(i)).json()).treasureShop.pets.battle;
const h=(s,i)=>s.players[i].pets;
function equip(s,i,kind,level,extra={}){
 const at=api.coinEpoch-3600000,record={id:'pet'+i,kind,at,hatchedAt:at,grownAt:at,ascendedAt:at,source:'draw',affinity:api.affinityFor(level,kind),curve:3,nature:'steady',levelBaseline:{version:1,at,affinity:0,offset:0},...extra};
 s.players[i].pets={items:[record],carry:[{petId:record.id,at}],guards:[record.id]};
 return record;
}
async function setup(name,equipScenario){
 const previous=await api.load(),next=api.coinFixture();next.revision=previous.revision;equipScenario(next);
 await api.save(next,'fictional-win-'+name,previous);await checkOK(get(1));
}
async function seeded(seed,f){
 const real=Math.random;Math.random=()=>seed/4294967296;
 try{return await f()}finally{Math.random=real}
}
try{
 const t0=clock;
 // The same recipient can win two attacks committed concurrently by different players; cap is decided at commit/retry.
 clock=t0+8*hour;
 await setup('daily-winning-coins',s=>{
  equip(s,1,'puni',25);
  for(const i of [2,3,4,5,6]){const pet=equip(s,i,'fire',25);pet.fight={hp:Math.ceil(api.petMaxHp('fire','ascend',25)*.25),at:clock}}
  s.accounts.find(a=>a.id==='member6').role='admin';
  api.appendTreasureLedger(s,{playerId:'p1',delta:1493,kind:'prize',reason:'斗法击倒对方',actor:'member1',at:clock,requestId:'pet-battle:earlier-that-day'});
  api.appendTreasureLedger(s,{playerId:'p1',delta:500,kind:'prize',reason:'约战击倒对方',actor:'member1',at:clock,requestId:'pet-duel:excluded'});
 });
 assert.equal((await view(1)).rewards.dailyWinCap,1500);
 const reward={knockout:30,affinity:5,fine:5},winAwards=state=>state.treasureLedger.filter(x=>x.playerId==='p1'&&x.requestId?.startsWith('pet-battle:')&&!x.requestId.includes(':earlier-'));
 await checkFail(post(6,'petBattleRewards',{...reward,dailyWinCap:300}),/只有宗主/,403);
 await checkFail(post(2,'petBattleRewards',{...reward,dailyWinCap:300}),/只有宗主/,403);
 await checkFail(post(0,'petBattleRewards',{...reward,dailyWinCap:-1}),/./);
 await checkOK(post(0,'petBattleRewards',reward));
 const startRevision=(await api.load()).revision,k1=crypto.randomUUID(),k2=crypto.randomUUID();
 await seeded(2172,async()=>{const res=await Promise.all([tryBattle(2,1,{},k1,startRevision),tryBattle(3,1,{},k2,startRevision)]);for(const r of res)await checkOK(r)});
 let snapshot=await api.load(),victories=h(snapshot,1).battles;
 assert.equal(victories.length,2);assert.ok(victories.every(b=>b.winner===1&&b.knockout&&b.coinsLimited));
 assert.deepEqual(victories.map(b=>b.coins).sort((a,b)=>a-b),[0,7]);assert.deepEqual(winAwards(snapshot).map(r=>r.delta),[7]);
 assert.equal((await checkOK(tryBattle(2,1,{},k1))).status,200,'retry cannot pay twice');
 await checkOK(post(0,'petBattleRewards',{...reward,dailyWinCap:0}));
 await checkOK(post(0,'petBattleRewards',{...reward,affinity:6}));
 assert.equal((await view(1)).rewards.dailyWinCap,0,'older forms preserve the configured cap');
 await seeded(2172,()=>checkOK(tryBattle(4,1)));
 assert.equal(h(await api.load(),1).battles[0].coins,0);
 await checkOK(post(0,'petBattleRewards',{...reward,dailyWinCap:1510}));
 await seeded(2172,()=>checkOK(tryBattle(5,1)));
 snapshot=await api.load();assert.equal(h(snapshot,1).battles[0].coins,10);assert.deepEqual(winAwards(snapshot).map(r=>r.delta).sort((a,b)=>a-b),[7,10]);
 // The same payout path handles team sweep flags and manually-started matches settled by the real timeout path.
 clock+=hour;
 await setup('team-and-manual',s=>{
  for(const [i,kind] of [[1,'puni'],[2,'fire'],[3,'fire']]){
   const main=equip(s,i,kind,25);
   if(i!==3){const reserve={...main,id:'reserve'+i};h(s,i).items.push(reserve);h(s,i).guards.push(reserve.id)}
  }
  api.appendTreasureLedger(s,{playerId:'p1',delta:1499,kind:'prize',reason:'斗法击倒对方',actor:'member1',at:clock,requestId:'pet-battle:earlier-before-team'});
 });
 await seeded(2172,()=>checkOK(tryBattle(1,2,{team:['pet1','reserve1']})));
 let log=h(await api.load(),1).battles[0];
 assert.equal(log.winner,0);assert.equal(log.coins,1);assert.equal(log.coinsLimited,true);assert.equal(log.team.sweep,undefined);assert.equal(log.team.cleanWin,true);
 clock+=2*60000;
 await seeded(2172,()=>checkOK(tryBattle(1,3,{manual:true})));
 const manual=h(await api.load(),1).manual;
 clock=manual.at+api.manualOpenMs+1;
 await checkFail(tryBattle(1,2),/喘口气/);
 log=h(await api.load(),1).battles[0];
 assert.equal(log.id,manual.id);assert.equal(log.winner,0);assert.equal(log.coins,0);assert.equal(log.coinsLimited,true);assert.ok(log.team.moves.length);
 assert.deepEqual(winAwards(await api.load()).map(r=>r.delta),[1]);
 console.log('PASS daily pet win cap: owner form/default/legacy, real defensive wins, concurrent distinct settlement, cap lowering/raising and actual payouts');
}finally{Date.now=originalNow;db.close();delete globalThis.__petWinCap}
