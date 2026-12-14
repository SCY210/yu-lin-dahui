// 历史版本 (lib/history-key.ts): after a 首领战 save the full club read reuses the history-only results, and must answer
// exactly what a fresh projection answers. Any other change, including a write that bypasses the store, starts a new
// history version. Fictional club, local SQLite; no remote bindings or production records.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sqliteD1} from './helpers/sqlite-d1.mjs';
mkdirSync('.test-output',{recursive:true});
const database=sqliteD1(),fixture=globalThis.__historyRead={env:{DB:database.db},user:null};
await build({stdin:{contents:`export {GET} from './app/api/club/route';export {save,load} from './lib/store';export {loadClubState,clearSharedClubStates} from './lib/club-maintenance';export {clearSharedClubValues} from './lib/club-view-shared';export {club} from './tests/helpers/performance-fixture';export {emptyState,month} from './lib/domain/types';export {affinityFor} from './lib/domain/pet-catalog';export {appendTreasureLedger} from './lib/domain/treasure-ledger';export {petRaidStart,petRaidHit} from './lib/domain/pet-raid';export {historyKeyOf} from './lib/history-key';`,resolveDir:process.cwd(),loader:'ts'},bundle:true,platform:'node',format:'esm',outfile:'.test-output/history-key-read.mjs',logLevel:'silent',plugins:[{name:'history-read',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'fixture'}));
 b.onResolve({filter:/\/auth$/},()=>({path:'auth',namespace:'fixture'}));
 b.onLoad({filter:/.*/,namespace:'fixture'},a=>({loader:'js',contents:a.path==='env'?'export const env=globalThis.__historyRead.env;':'export const getAppUser=async()=>globalThis.__historyRead.user;'}));
}}]});
const api=await import(pathToFileURL(resolve('.test-output/history-key-read.mjs')).href);
const realNow=Date.now;let now;Date.now=()=>now;
const asUser=a=>({userId:a.id,method:'password',username:a.id,displayName:a.id,email:''});
const kinds=['fire','qing','water','dragon','turtle','qilin','phoenix','kun','tiger','duck'];
try{
 const {s}=api.club(14,16);now=s.events.at(-1).end+86400000;
 let seed=5;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
 s.players.forEach(p=>{p.pets={items:Array.from({length:4},(_,k)=>({id:`${p.id}-${k}`,kind:kinds[Math.floor(rnd()*10)],source:'draw',at:now-40*86400000,hatchedAt:now-40*86400000,grownAt:now-30*86400000,ascendedAt:now-20*86400000,affinity:api.affinityFor(70,'fire'),curve:3})),carry:[{petId:`${p.id}-0`,at:now-30*86400000}]};
  api.appendTreasureLedger(s,{playerId:p.id,delta:2000,kind:'grant',currency:'pet',reason:'b',actor:'p0',at:now-1000,requestId:crypto.randomUUID()})});
 api.petRaidStart(s,s.accounts[0],{endAt:now+6*3600000},now-3600000);
 await api.save(s,'seed',api.emptyState());
 for(const key of ['owner-request:correct-thursday-oct8-date:v1','owner-request:thursday-six-equal-337:v1']){const prior=await api.load();await api.save(structuredClone(prior),key,prior)}
 const viewers=[s.accounts[0],s.accounts[3]];
 const read=async a=>{fixture.user=asUser(a);const r=await api.GET(new Request('https://club.invalid/api/club?month='+api.month(now)));assert.equal(r.status,200);return r.text()};
 const history=async()=>api.historyKeyOf(await api.loadClubState({incremental:true,shared:true}));
 // the cached answer, then a fresh one with every shared result forgotten: the same, byte for byte
 const same=async label=>{const warm=[];for(const a of viewers)warm.push(await read(a));api.clearSharedClubValues();api.clearSharedClubStates();
  for(const [i,a] of viewers.entries())assert.equal(await read(a),warm[i],label+': cached and fresh views differ for '+a.id);api.clearSharedClubValues();api.clearSharedClubStates()};
 for(const a of viewers)await read(a);
 const first=await history();assert.ok(first,'an incremental shared read has a history version');
 let who=1;const hit=async()=>{now+=20000;const before=await api.load(),next=structuredClone(before),p=next.players[who];
  p.pets.items.forEach(x=>{delete x.fight;delete x.raidUntil});
  api.petRaidHit(next,next.accounts[who],{petIds:p.pets.items.map(x=>x.id),expectedPrice:next.settings.petRaid.price,requestId:crypto.randomUUID()},now,()=>0.4);
  await api.save(next,'hit-'+now,before);who++};
 // warm caches across several 首领战 saves; every answer must still be exact
 for(let k=0;k<4;k++){await hit();for(const a of viewers)await read(a);await same('after raid save '+k)}
 // without forgetting, the version holds across raid saves; one that settles a pet falling (a wound feeds the season
 // points) is a history change. Which goes see a fall depends on the battle rules (v48 moved them), so both are allowed here.
 const wounds=async()=>JSON.stringify((await api.load()).players.map(p=>p.pets?.items.map(x=>x.wounds??[])));
 let held=0;
 for(let k=0;k<3;k++){
  await hit();for(const a of viewers)await read(a);const kept=await history(),w=await wounds();await hit();for(const a of viewers)await read(a);
  if(await wounds()===w){assert.equal(await history(),kept,'a 首领战 save keeps the history version');held++}
  else assert.notEqual(await history(),kept,'a 首领战 save that settles a fall is a history change');
 }
 assert.ok(held,'at least one 首领战 save with no fall kept the version');
 const kept=await history();
 // a score correction is a history change
 {const before=await api.load(),next=structuredClone(before),m=next.matches.find(m=>m.status==='complete');m.scoreB=m.scoreB===15?16:15;m.games=[{a:m.scoreA,b:m.scoreB}];now+=1000;await api.save(next,'score',before)}
 for(const a of viewers)await read(a);assert.notEqual(await history(),kept,'a score change starts a new history version');await same('after a score change');
 // so is a write that bypasses the store (here an audit row, as notification points do)
 for(const a of viewers)await read(a);const v=await history();
 database.sql.prepare('INSERT INTO audits(id,payload) VALUES(?,?)').run('outside',JSON.stringify({id:'outside',at:now,actor:'p1',action:'notificationPoints',reason:'x'}));
 // shared reads see it with the next revision (as before); a 首领战 save then must not keep the old history version
 await hit();for(const a of viewers)await read(a);assert.notEqual(await history(),v,'a direct SQL write starts a new history version');await same('after a direct SQL write');
 // and a pet wound from a settled go
 for(const a of viewers)await read(a);const w=await history();
 {const before=await api.load(),next=structuredClone(before);next.players[2].pets.items[0].wounds=[{at:now,heals:now+3600000}];now+=1000;await api.save(next,'wound',before)}
 for(const a of viewers)await read(a);assert.notEqual(await history(),w,'a wound starts a new history version');await same('after a wound');
 // 2026-12-12: pet changes the history never reads (feeding, skills, the 防守阵容, battle logs, visits, and their 灵宠 audits)
 // keep the version, with every answer still exact; random values in every such field, for several members
 let seed2=11;const rnd2=()=>{seed2=(seed2*16807)%2147483647;return seed2/2147483647};
 for(let k=0;k<3;k++){
  for(const a of viewers)await read(a);const h=await history();
  const before=await api.load(),next=structuredClone(before);
  for(const p of next.players.filter(()=>rnd2()<0.5)){
   if(!p.pets?.items?.length)continue;
   p.pets.guards=p.pets.items.slice(0,2).map(x=>x.id);p.pets.battleSeenAt=now-k;
   for(const x of p.pets.items){x.care={fed:Math.floor(rnd2()*9),at:now};x.skills=['s'+k];x.loadout=['s'+k];x.wins=Math.floor(rnd2()*9);x.fight={hp:Math.floor(rnd2()*9),max:9,at:now};x.name='宠'+k;x.affinity=Math.floor(rnd2()*99)}
   next.audits.push({id:'pet-'+k+'-'+p.id,at:now,actor:p.id,action:['petBattle','petFeed','petGuards'][k],changes:{}});
  }
  now+=1000;await api.save(next,'pets-'+k,before);
  for(const a of viewers)await read(a);assert.equal(await history(),h,'pet change '+k+' keeps the history version');await same('after pet change '+k);
 }
 // a pet growing up is a history change
 for(const a of viewers)await read(a);const g=await history();
 {const before=await api.load(),next=structuredClone(before);next.players[2].pets.items[0].grownAt=now-1;now+=1000;await api.save(next,'grow',before)}
 for(const a of viewers)await read(a);assert.notEqual(await history(),g,'growing up starts a new history version');await same('after growing up');
 console.log('PASS history version: 首领战 saves and pet changes the history never reads reuse the history-only results with byte-identical club reads; score changes, direct SQL writes, wounds and growing up start a new version');
}finally{Date.now=realNow;delete globalThis.__historyRead}
