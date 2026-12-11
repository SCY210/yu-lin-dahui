// Optional local benchmark: node tests/club-read-cpu-benchmark.mjs [--users=10] [--revisions=5] [--activities=150] [--members=80]
// What a club read costs after a write bumped the revision, for several users reading the same revision: the GET
// route's loadClubState (incremental SQLite read, decoding, in-memory maintenance), clubViewValidUntil, projectClubState
// and JSON. The read path before per-revision sharing (Git commit baseRef) and the current one run side by side in
// this process on separate databases, alternating which goes first, so machine load affects both alike.
// Fictional data only (tests/helpers/large-club-fixture.ts); no remote binding, real record, password or token is
// used. Local Node elapsed time without the time spent inside SQLite (a D1 network wait in production); not a
// Cloudflare CPU measurement. 150 activities (3,000 matches) keep the stored club under the incremental reader's
// 32 MiB snapshot cap (lib/incremental-store.ts); above it every read falls back to a full read and decode. The real
// club passed the earlier 16 MiB cap in December 2026 (docs/PERFORMANCE_BUDGET.md).
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {relative,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sqliteD1} from './helpers/sqlite-d1.mjs';

const arg=(name,fallback)=>Number(process.argv.find(a=>a.startsWith('--'+name+'='))?.split('=')[1]??fallback);
const users=arg('users',10),revisions=arg('revisions',5),activities=arg('activities',150),members=arg('members',80);
const baseRef='047745f';
// The read-path files changed by per-revision sharing; the baseline bundle takes them from baseRef.
const readPath=new Set(['lib/store.ts','lib/club-maintenance.ts','lib/club-view.ts','lib/club-view-shared.ts','lib/club-read-cache.ts','lib/domain/attendance.ts','lib/domain/activity-acknowledgement.ts','lib/domain/activity-voting.ts','lib/domain/realm-rating.ts']);
mkdirSync('.test-output',{recursive:true});
globalThis.__clubBench={};
async function side(name){
 const database=sqliteD1();let sqlite=0;
 const timed=f=>async(...a)=>{const t=performance.now();try{return await f(...a)}finally{sqlite+=performance.now()-t}};
 const {prepare,batch}=database.db;database.db.batch=timed(batch);
 database.db.prepare=(...a)=>{const wrap=s=>({...s,bind:(...v)=>wrap(s.bind(...v)),first:timed(s.first),all:timed(s.all),run:timed(s.run)});return wrap(prepare(...a))};
 globalThis.__clubBench[name]={DB:database.db,CF_VERSION_METADATA:{id:'benchmark',timestamp:'2026-01-01T00:00:00Z'}};
 const outfile=resolve('.test-output/club-read-cpu-benchmark-'+name+'.mjs');
 await build({stdin:{contents:`export {save,load} from './lib/store';export {loadClubState} from './lib/club-maintenance';export {projectClubState} from './lib/club-view';export {clubViewValidUntil} from './lib/club-read-cache';export {largeClub} from './tests/helpers/large-club-fixture';export {emptyState,month} from './lib/domain/types';`,resolveDir:process.cwd(),loader:'ts'},
  bundle:true,platform:'node',format:'esm',outfile,plugins:[{name:'bench-env',setup(b){
   b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'bench'}));
   b.onLoad({filter:/.*/,namespace:'bench'},()=>({loader:'js',contents:`export const env=globalThis.__clubBench.${name};`}));
   if(name==='baseline')b.onLoad({filter:/\.ts$/},a=>{const file=relative(process.cwd(),a.path).replaceAll('\\','/');return readPath.has(file)?{loader:'ts',contents:execFileSync('git',['show',baseRef+':'+file],{encoding:'utf8',windowsHide:true})}:undefined});
  }}]});
 return {name,database,api:await import(pathToFileURL(outfile).href),sqlite:{get:()=>sqlite,reset(){sqlite=0}}};
}
const sides=[await side('baseline'),await side('current')];
const realNow=Date.now;let now;Date.now=()=>now;
const ms=t=>Math.round(t*10)/10;
const viewers=['p0','p1','p5','p4','p6','p7','p8','p9','p10','p11','p12','p13','p14','p15','p16'].slice(0,users);
const rows=[];
try{
 const fixture=sides[0].api.largeClub(activities,members),{live,at}=fixture;
 now=at;
 for(const {api} of sides){
  await api.save(structuredClone(fixture.s),'seed',api.emptyState());
  for(const key of ['owner-request:correct-thursday-oct8-date:v1','owner-request:thursday-six-equal-337:v1']){const prior=await api.load();await api.save(structuredClone(prior),key,prior)}
  // Settle maintenance once (as after the first read following a deploy) and warm the module.
  await api.loadClubState({incremental:true,shared:true});
 }
 for(let r=0;r<revisions;r++){
  if(r){
   // A write between rounds of polls: a score correction in the running activity, one minute later.
   now+=60000;
   for(const {api} of sides){const before=await api.load(),after=structuredClone(before),m=after.matches.find(m=>m.eventId===live.id&&m.status==='complete');m.scoreB=m.scoreB===15?16:15;m.games=[{a:m.scoreA,b:m.scoreB}];await api.save(after,'bench-write-'+r,before)}
  }
  const period=sides[0].api.month(now),year=Number(period.slice(0,4));
  for(const {name,api,sqlite} of r%2?[...sides].reverse():sides){
   for(const [i,id] of viewers.entries()){
    // As the GET route: load (possibly a shared, read-only state), sign the validator, project, serialize.
    sqlite.reset();const t0=performance.now();const state=await api.loadClubState({incremental:true,shared:true});const t1=performance.now(),inside=sqlite.get();
    const account=state.accounts.find(a=>a.id===id);assert.ok(account);
    const until=api.clubViewValidUntil(state,account,now);assert.ok(until>=now);const tv=performance.now();
    const view=api.projectClubState(state,account,period,year,now,{revision:state.revision,consumeState:true});const t2=performance.now();
    const body=JSON.stringify(view);const t3=performance.now();
    assert.equal(view.me.id,id);
    rows.push({side:name,round:r,revision:state.revision,order:i,viewer:id,role:account.role,load:t1-t0-inside,sqlite:inside,validity:tv-t1,project:t2-tv,json:t3-t2,cpu:t3-t0-inside,bytes:body.length});
   }
  }
 }
 const median=list=>{const v=[...list].sort((a,b)=>a-b);return ms(v[Math.floor(v.length/2)])};
 const stages=list=>Object.fromEntries(['load','validity','project','json','cpu'].map(k=>[k,median(list.map(x=>x[k]))]));
 const report=Object.fromEntries(sides.map(({name})=>{
  const mine=rows.filter(x=>x.side===name);
  const perRevision=Array.from({length:revisions},(_,r)=>mine.filter(x=>x.round===r).reduce((a,x)=>a+x.cpu,0));
  return [name,{firstReadAfterWrite:stages(mine.filter(x=>x.order===0)),laterReadsSameRevision:stages(mine.filter(x=>x.order>0)),cpuPerRevision:median(perRevision),responseBytes:Math.max(...mine.map(x=>x.bytes))}];
 }));
 const s=fixture.s,result={baseRef,usersPerRevision:viewers.length,revisions,
  fixture:{activities:s.events.length,players:s.players.length,accounts:s.accounts.length,matches:s.matches.length,registrations:s.registrations.length,treasureRewardClaims:s.treasureRewardClaims.length,treasureLedger:s.treasureLedger.length,treasureOrders:s.treasureOrders.length,audits:s.audits.length},
  medians:report,rows:rows.map(x=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,typeof v==='number'&&!['round','revision','order','bytes'].includes(k)?ms(v):v]))),
  note:'Local Node elapsed milliseconds (median), excluding time inside SQLite. Not a Cloudflare CPU measurement.'};
 writeFileSync('.test-output/club-read-cpu-benchmark.json',JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify({...result,rows:undefined},null,1));
}finally{Date.now=realNow;for(const {database} of sides)database.close();delete globalThis.__clubBench}
