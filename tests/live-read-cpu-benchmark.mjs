// Optional local benchmark: node tests/live-read-cpu-benchmark.mjs [--minutes=3] [--step=5] [--activities=150] [--members=80]
// What a full club read costs while an activity runs and nobody writes: one read every `step` seconds (rotating through
// members, as phones poll), through the GET route's loadClubState (incremental SQLite read, decoding, maintenance),
// clubViewValidUntil, projectClubState and JSON. The read path before 2026-12-12 (baseRef: history-only results capped at
// 15 seconds while an activity runs) and the current one run side by side in this process on separate databases,
// alternating which goes first. Fictional data only (tests/helpers/large-club-fixture.ts). Local Node elapsed time without
// the time spent inside SQLite; not a Cloudflare CPU measurement.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {relative,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sqliteD1} from './helpers/sqlite-d1.mjs';

const arg=(name,fallback)=>Number(process.argv.find(a=>a.startsWith('--'+name+'='))?.split('=')[1]??fallback);
const minutes=arg('minutes',3),step=arg('step',5)*1000,activities=arg('activities',150),members=arg('members',80);
const baseRef='06c220b';
// The files changed by the 2026-12-12 live history window; the baseline bundle takes them from baseRef.
const changed=new Set(['lib/club-view-shared.ts','lib/club-view.ts']);
mkdirSync('.test-output',{recursive:true});
globalThis.__liveBench={};
async function side(name){
 const database=sqliteD1();let sqlite=0;
 const timed=f=>async(...a)=>{const t=performance.now();try{return await f(...a)}finally{sqlite+=performance.now()-t}};
 const {prepare,batch}=database.db;database.db.batch=timed(batch);
 database.db.prepare=(...a)=>{const wrap=s=>({...s,bind:(...v)=>wrap(s.bind(...v)),first:timed(s.first),all:timed(s.all),run:timed(s.run)});return wrap(prepare(...a))};
 globalThis.__liveBench[name]={DB:database.db,CF_VERSION_METADATA:{id:'benchmark',timestamp:'2026-01-01T00:00:00Z'}};
 const outfile=resolve('.test-output/live-read-cpu-benchmark-'+name+'.mjs');
 await build({stdin:{contents:`export {save,load} from './lib/store';export {loadClubState} from './lib/club-maintenance';export {projectClubState} from './lib/club-view';export {clubViewValidUntil} from './lib/club-read-cache';export {largeClub} from './tests/helpers/large-club-fixture';export {emptyState,month} from './lib/domain/types';`,resolveDir:process.cwd(),loader:'ts'},
  bundle:true,platform:'node',format:'esm',outfile,logLevel:'silent',plugins:[{name:'bench-env',setup(b){
   b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'bench'}));
   b.onLoad({filter:/.*/,namespace:'bench'},()=>({loader:'js',contents:`export const env=globalThis.__liveBench.${name};`}));
   if(name==='baseline')b.onLoad({filter:/\.ts$/},a=>{const file=relative(process.cwd(),a.path).replaceAll('\\','/');return changed.has(file)?{loader:'ts',contents:execFileSync('git',['show',baseRef+':'+file],{encoding:'utf8',windowsHide:true})}:undefined});
  }}]});
 return {name,database,api:await import(pathToFileURL(outfile).href),sqlite:{get:()=>sqlite,reset(){sqlite=0}}};
}
const sides=[await side('baseline'),await side('current')];
const realNow=Date.now;let now;Date.now=()=>now;
const ms=t=>Math.round(t*10)/10;
const rows=[];
try{
 const fixture=sides[0].api.largeClub(activities,members),{live,at}=fixture;
 const viewers=fixture.s.accounts.filter(a=>a.id!=='p0').map(a=>a.id);
 now=at;
 for(const {api} of sides){
  await api.save(structuredClone(fixture.s),'seed',api.emptyState());
  for(const key of ['owner-request:correct-thursday-oct8-date:v1','owner-request:thursday-six-equal-337:v1']){const prior=await api.load();await api.save(structuredClone(prior),key,prior)}
  // Settle the clock-driven maintenance once and warm the module, as after the first read following a deploy.
  await api.loadClubState({incremental:true,shared:true});
 }
 const start=at+step,period=sides[0].api.month(start),year=Number(period.slice(0,4));
 assert.ok(start+minutes*60000<live.end,'the walk stays inside the running activity');
 for(let i=0,t=start;t<start+minutes*60000;i++,t+=step){
  now=t;const id=viewers[i%viewers.length];
  for(const {name,api,sqlite} of i%2?[...sides].reverse():sides){
   sqlite.reset();const t0=performance.now();const state=await api.loadClubState({incremental:true,shared:true});const t1=performance.now(),inside=sqlite.get();
   const account=state.accounts.find(a=>a.id===id);assert.ok(account);
   api.clubViewValidUntil(state,account,now);
   const view=api.projectClubState(state,account,period,year,now,{revision:state.revision,consumeState:true});
   const body=JSON.stringify(view);const t2=performance.now();
   assert.equal(view.me.id,id);
   rows.push({side:name,at:(t-start)/1000,viewer:id,revision:state.revision,cpu:t2-t0-inside,load:t1-t0-inside,bytes:body.length});
  }
 }
 const summary=list=>{const v=list.map(x=>x.cpu).sort((a,b)=>a-b),q=p=>ms(v[Math.min(v.length-1,Math.floor(p*v.length))]);return {reads:v.length,median:q(.5),p90:q(.9),max:ms(v.at(-1)),total:ms(v.reduce((a,b)=>a+b,0)),over100ms:v.filter(x=>x>100).length,revisions:[...new Set(list.map(x=>x.revision))]}};
 const result={baseRef,stepSeconds:step/1000,minutes,fixture:{activities:fixture.s.events.length,accounts:fixture.s.accounts.length,matches:fixture.s.matches.length,audits:fixture.s.audits.length},
  summary:Object.fromEntries(sides.map(({name})=>[name,summary(rows.filter(x=>x.side===name))])),
  // Without the first (cold) read and the two reads after a clock-driven maintenance write changed the revision.
  quiet:Object.fromEntries(sides.map(({name})=>{const mine=rows.filter(x=>x.side===name);return [name,summary(mine.filter((x,i)=>i>0&&x.revision===mine[i-1].revision&&(i<2||x.revision===mine[i-2].revision)))]})),
  series:Object.fromEntries(sides.map(({name})=>[name,rows.filter(x=>x.side===name).map(x=>ms(x.cpu))])),
  note:'Local Node elapsed milliseconds per read, excluding time inside SQLite. Not a Cloudflare CPU measurement.'};
 writeFileSync('.test-output/live-read-cpu-benchmark.json',JSON.stringify({...result,rows},null,2)+'\n');
 console.log(JSON.stringify(result,null,1));
}finally{Date.now=realNow;for(const {database} of sides)database.close();delete globalThis.__liveBench}
