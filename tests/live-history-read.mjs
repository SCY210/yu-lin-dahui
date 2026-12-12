// 进行中的活动 (2026-12-12): the history-only results (boards, 修为, achievements, bonds, talisman effects, strength) stay
// cached until their next registered clock moment (sharedHistoryValidUntil, lib/club-view-shared.ts), no longer 15 seconds
// at most while an activity runs. The shared maintained state itself is still rebuilt every 15 seconds at most. This walk
// polls a running activity every 5 seconds, across many 15-second windows, a match end with no write (its points, 修为 and
// achievements count from that moment), a 化名符 name running out and the end of the activity (realms settle), and checks
// every cached answer byte for byte against one computed with every shared cache forgotten, for the owner, a member and a
// member with drafts of their own, full and activity-scoped. Fictional club, local SQLite; no remote binding or real record.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sqliteD1} from './helpers/sqlite-d1.mjs';
mkdirSync('.test-output',{recursive:true});
const database=sqliteD1(),fixture=globalThis.__liveHistory={env:{DB:database.db},user:null};
const contents=`export {GET} from './app/api/club/route';export {save,load} from './lib/store';export {clearSharedClubStates} from './lib/club-maintenance';export {clearSharedClubValues,sharedClubValueMisses} from './lib/club-view-shared';export {club} from './tests/helpers/performance-fixture';export {emptyState,month} from './lib/domain/types';`;
// Two copies of the read path on the same database: `warm` keeps its isolate caches through the walk (as a ClubReader
// does), `fresh` forgets every shared result and shared state before each read.
async function bundle(name){
 const outfile=resolve('.test-output/live-history-read-'+name+'.mjs');
 await build({stdin:{contents,resolveDir:process.cwd(),loader:'ts'},bundle:true,platform:'node',format:'esm',outfile,logLevel:'silent',plugins:[{name:'live-history',setup(b){
  b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'fixture'}));
  b.onResolve({filter:/\/auth$/},()=>({path:'auth',namespace:'fixture'}));
  b.onLoad({filter:/.*/,namespace:'fixture'},a=>({loader:'js',contents:a.path==='env'?'export const env=globalThis.__liveHistory.env;':'export const getAppUser=async()=>globalThis.__liveHistory.user;'}));
 }}]});
 return import(pathToFileURL(outfile).href);
}
const warm=await bundle('warm'),fresh=await bundle('fresh');
const realNow=Date.now;let now;Date.now=()=>now;
const second=1000,minute=60*second;
const asUser=a=>({userId:a.id,method:'password',username:a.id,displayName:a.id,email:''});
try{
 const {s}=warm.club(24,22),live=s.events.at(-1);
 // The running activity: rounds 0-3 played, round 4 scored with its end still ahead (an early score: it counts for
 // points, 修为 and achievements only from that moment, without a write), rounds 5-9 not played yet.
 const T=live.start+75*minute,matchEnd=T+37*second,aliasEnd=T+62*second;
 const later=new Set(s.rounds.filter(r=>r.eventId===live.id).slice(5).map(r=>r.id));
 s.rounds=s.rounds.filter(r=>!later.has(r.id));s.matches=s.matches.filter(m=>!later.has(m.roundId));
 for(const m of s.matches)if(m.roundId===live.id+'r4'){m.start=matchEnd-12*minute;m.end=matchEnd}
 // A 化名符 name that runs out during the walk: boards and lists carry it.
 s.treasureProducts.push({id:'prod-alias',name:'化名符',description:'',price:60,stock:999,kind:'alias',active:true,created:0,updated:0,hornSpecs:[{hours:1,price:60}]});
 s.treasureOrders.push({id:'alias-walk',playerId:'p4',accountId:'p4',productId:'prod-alias',productName:'化名符',kind:'alias',price:60,quantity:1,total:60,status:'fulfilled',created:T-hourOf(1),updated:T-hourOf(1),requestId:'req-alias-walk',hornText:'无名道友',hornHours:1,hornEnd:aliasEnd});
 now=T-30*second;await warm.save(s,'seed',warm.emptyState());
 for(const key of ['owner-request:correct-thursday-oct8-date:v1','owner-request:thursday-six-equal-337:v1']){const prior=await warm.load();await warm.save(structuredClone(prior),key,prior)}
 const owner=s.accounts[0],member=s.accounts[3],drafter=s.accounts[5];
 assert.ok(s.events.some(e=>e.status==='draft'&&e.creatorId===drafter.id),'the third viewer has drafts of their own');
 const read=async(api,a,activity)=>{fixture.user=asUser(a);const r=await api.GET(new Request('https://club.invalid/api/club?month='+warm.month(now)+(activity?'&activity='+live.id:'')));assert.equal(r.status,200);return r.text()};
 const reads=[[owner,false],[member,false],[drafter,false],[owner,true],[member,true]];
 /** Every cached answer at `now`, compared with a fresh one; returns the revision answered. */
 const poll=async label=>{
  let revision;
  for(const [a,activity] of reads){
   const cached=await read(warm,a,activity);
   fresh.clearSharedClubValues();fresh.clearSharedClubStates();
   assert.equal(cached,await read(fresh,a,activity),label+': cached and fresh '+(activity?'activity':'full')+' views differ for '+a.id);
   const r=JSON.parse(cached).revision;assert.ok(revision===undefined||revision===r);revision=r;
  }
  return revision;
 };
 // Settle the clock-driven maintenance once (the activity turns on live play when first read), then warm the caches.
 now=T-20*second;await poll('settle');now=T-10*second;await poll('settle');
 now=T;const revision=await poll('start');
 // 1. Polls every 5 seconds for two minutes, with no write. The history-only results are computed again only when a
 // registered moment passes (the match end, the name running out), not every 15 seconds.
 const windows=new Set();let recomputed=[];
 for(let t=T+5*second;t<=T+2*minute;t+=5*second){
  const before=warm.sharedClubValueMisses(),prev=now;now=t;
  assert.equal(await poll(new Date(t).toISOString()),revision,'no write during the walk');
  windows.add(Math.floor((t-T)/15000));
  const crossed=[matchEnd,aliasEnd].some(at=>prev<at&&at<=t),computed=warm.sharedClubValueMisses()-before;
  if(computed)recomputed.push(t-T);
  assert.ok(crossed||computed===0,`history-only results recomputed at T+${(t-T)/1000}s although no registered moment passed`);
 }
 assert.ok(windows.size>=8,'the walk spans many 15-second windows');
 assert.deepEqual(recomputed,[40000,65000],'recomputed exactly when the match ended and when the name ran out');
 // The match end really changed what members see (otherwise the walk would prove nothing about that moment).
 now=matchEnd-1;const beforeEnd=await read(warm,owner,false);now=matchEnd;assert.notEqual(await read(warm,owner,false),beforeEnd,'the early-scored match counts from its end');
 // 2. Across the end of the activity (realms settle, the activity concludes), every answer still exact.
 for(let t=live.end-30*second;t<=live.end+30*second;t+=5*second){now=t;await poll('around the activity end '+new Date(t).toISOString())}
 console.log('PASS live history: polls every 5 s through a running activity reuse the history-only results across 15-second windows and recompute them only at registered moments; every cached answer equals a fresh one byte for byte');
}finally{Date.now=realNow;database.close?.();delete globalThis.__liveHistory}
function hourOf(n){return n*60*minute}
