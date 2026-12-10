// Optional local benchmark: node tests/club-parts-benchmark.mjs [--users=10] [--activities=151] [--members=80]
// Delta club reads (lib/club-parts.ts): bytes per response and server time per viewer, before and after, on the GET
// route's path (loadClubState with the shared state, clubViewValidUntil, projectClubState, serialization). The baseline
// bundle takes the projection files from baseRef and serializes with JSON.stringify, as every client was served before;
// the current one answers each viewer in parts from what it holds after its previous read. Both run in this process on
// separate SQLite databases, alternating which goes first. Rounds: the first load, a score correction in an activity
// members see, a revision that changes no big part (an audit entry) and a signup. Client time is JSON.parse plus the merge.
// Fictional data only (tests/helpers/large-club-fixture.ts). Local Node elapsed time without the time inside SQLite; not
// a Cloudflare CPU measurement.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {relative,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sqliteD1} from './helpers/sqlite-d1.mjs';

const arg=(name,fallback)=>Number(process.argv.find(a=>a.startsWith('--'+name+'='))?.split('=')[1]??fallback);
const users=arg('users',10),activities=arg('activities',151),members=arg('members',80);
const baseRef='d791509';
// The read-path files changed by delta reads; the baseline bundle takes them from baseRef.
const readPath=new Set(['lib/club-view.ts','lib/club-view-shared.ts','lib/domain/blocked-words.ts']);
mkdirSync('.test-output',{recursive:true});
globalThis.__partsBench={};
async function side(name){
 const database=sqliteD1();let sqlite=0;
 const timed=f=>async(...a)=>{const t=performance.now();try{return await f(...a)}finally{sqlite+=performance.now()-t}};
 const {prepare,batch}=database.db;database.db.batch=timed(batch);
 database.db.prepare=(...a)=>{const wrap=s=>({...s,bind:(...v)=>wrap(s.bind(...v)),first:timed(s.first),all:timed(s.all),run:timed(s.run)});return wrap(prepare(...a))};
 globalThis.__partsBench[name]={DB:database.db,CF_VERSION_METADATA:{id:'benchmark',timestamp:'2026-01-01T00:00:00Z'}};
 const outfile=resolve('.test-output/club-parts-benchmark-'+name+'.mjs');
 const parts=name==='current'?`export {clubReadBody} from './lib/club-parts';export {clubPartsRequest,mergeClubParts} from './lib/client/club-parts';`:'';
 await build({stdin:{contents:parts+`export {save,load} from './lib/store';export {loadClubState} from './lib/club-maintenance';export {projectClubState} from './lib/club-view';export {clubViewValidUntil} from './lib/club-read-cache';export {largeClub} from './tests/helpers/large-club-fixture';export {emptyState,month} from './lib/domain/types';`,resolveDir:process.cwd(),loader:'ts'},
  bundle:true,platform:'node',format:'esm',outfile,plugins:[{name:'bench-env',setup(b){
   b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'bench'}));
   b.onLoad({filter:/.*/,namespace:'bench'},()=>({loader:'js',contents:`export const env=globalThis.__partsBench.${name};`}));
   if(name==='baseline')b.onLoad({filter:/\.ts$/},a=>{const file=relative(process.cwd(),a.path).replaceAll('\\','/');return readPath.has(file)?{loader:'ts',contents:execFileSync('git',['show',baseRef+':'+file],{encoding:'utf8',windowsHide:true})}:undefined});
  }}]});
 return {name,database,api:await import(pathToFileURL(outfile).href),sqlite:{get:()=>sqlite,reset(){sqlite=0}}};
}
const sides=[await side('baseline'),await side('current')];
const realNow=Date.now;let now;Date.now=()=>now;
const ms=t=>Math.round(t*10)/10;
const viewers=['p0','p1','p5','p4','p6','p7','p8','p9','p10','p11','p12','p13','p14','p15','p16'].slice(0,users);
const rows=[],held=new Map();
const rounds=[
 ['first load',null],
 ['score correction',s=>{const visible=new Set(s.events.filter(e=>e.status!=='draft').map(e=>e.id)),m=s.matches.filter(m=>visible.has(m.eventId)&&m.status==='complete').at(-1);m.scoreB=m.scoreB===15?16:15;m.games=[{a:m.scoreA,b:m.scoreB}]}],
 ['revision without big changes',s=>{s.audits.push({id:'bench-audit',at:now,actor:'p0',action:'fixture',reason:'虚构'})}],
 ['signup',s=>{const e=s.events.find(e=>e.id==='e-next'),p=s.players.find(p=>!p.guestEventId&&!s.registrations.some(r=>r.eventId===e.id&&r.playerId===p.id)),r=s.registrations.find(r=>r.eventId===e.id);s.registrations.push({...structuredClone(r),id:'bench-signup',playerId:p.id,sequence:99})}],
];
try{
 const fixture=sides[0].api.largeClub(activities,members),{at}=fixture;
 now=at;
 for(const {api} of sides){
  await api.save(structuredClone(fixture.s),'seed',api.emptyState());
  for(const key of ['owner-request:correct-thursday-oct8-date:v1','owner-request:thursday-six-equal-337:v1']){const prior=await api.load();await api.save(structuredClone(prior),key,prior)}
  await api.loadClubState({incremental:true,shared:true});
 }
 for(const [r,[label,change]] of rounds.entries()){
  // One minute passes before the score correction; the later writes follow at the same moment, so only they change the view.
  if(r===1)now+=60000;
  if(change)for(const {api} of sides){const before=await api.load(),after=structuredClone(before);change(after);await api.save(after,'bench-'+r,before)}
  const period=sides[0].api.month(now),year=Number(period.slice(0,4));
  for(const {name,api,sqlite} of r%2?[...sides].reverse():sides){
   for(const [i,id] of viewers.entries()){
    sqlite.reset();const t0=performance.now();const state=await api.loadClubState({incremental:true,shared:true});const t1=performance.now(),inside=sqlite.get();
    const account=state.accounts.find(a=>a.id===id);assert.ok(account);
    api.clubViewValidUntil(state,account,now);const tv=performance.now();
    const view=api.projectClubState(state,account,period,year,now,{revision:state.revision,consumeState:true});const t2=performance.now();
    const body=name==='current'?api.clubReadBody(view,api.clubPartsRequest(held.get(id)??null)):JSON.stringify(view);const t3=performance.now();
    // The phone: parse, and complete from what it holds.
    const c0=performance.now(),parsed=JSON.parse(body),merged=name==='current'?api.mergeClubParts(parsed,held.get(id)??null):{data:parsed};const c1=performance.now();
    if(name==='current'){
     assert.deepEqual(merged.data,JSON.parse(JSON.stringify(view)),id+' '+label);
     held.set(id,{data:merged.data,shapes:merged.shapes});
    }
    rows.push({side:name,round:label,order:i,viewer:id,role:account.role,load:t1-t0-inside,project:t2-tv,serialize:t3-t2,server:t3-t0-inside,client:c1-c0,bytes:Buffer.byteLength(body),header:name==='current'?api.clubPartsRequest(held.get(id)).length:0});
   }
  }
 }
 const median=list=>{const v=[...list].sort((a,b)=>a-b);return v.length%2?v[(v.length-1)/2]:(v[v.length/2-1]+v[v.length/2])/2};
 const summary=rounds.map(([label])=>Object.fromEntries([['round',label],...sides.map(({name})=>{
  const mine=rows.filter(x=>x.side===name&&x.round===label),later=mine.filter(x=>x.order>0);
  return [name,{bytesMedian:median(mine.map(x=>x.bytes)),bytesMax:Math.max(...mine.map(x=>x.bytes)),firstViewerServer:ms(mine.find(x=>x.order===0).server),laterViewersServer:ms(median(later.map(x=>x.server))),laterViewersProject:ms(median(later.map(x=>x.project))),laterViewersSerialize:ms(median(later.map(x=>x.serialize))),serverPerRevision:ms(mine.reduce((a,x)=>a+x.server,0)),clientParseMerge:ms(median(mine.map(x=>x.client))),...(name==='current'?{requestHeaderMax:Math.max(...mine.map(x=>x.header))}:{})}];
 })]));
 const s=fixture.s,result={baseRef,users:viewers.length,fixture:{activities:s.events.length,players:s.players.length,accounts:s.accounts.length,matches:s.matches.length,registrations:s.registrations.length},summary,
  rows:rows.map(x=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,typeof v==='number'&&!['order','bytes','header'].includes(k)?ms(v):v]))),
  note:'UTF-8 bytes per response body before compression, and local Node elapsed milliseconds, excluding time inside SQLite. Not a Cloudflare CPU measurement.'};
 writeFileSync('.test-output/club-parts-benchmark.json',JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify({...result,rows:undefined},null,1));
}finally{Date.now=realNow;for(const {database} of sides)database.close();delete globalThis.__partsBench}
