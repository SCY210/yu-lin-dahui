// ClubReader (lib/club-reader.ts): the club's full reads, the 首领战 view and 光顾灵宠园 go to one warm Durable Object and
// must answer exactly what the Worker answers by itself; 304s, exports and a failing Object stay in the Worker.
// Fictional club, local SQLite, a fake Durable Object namespace; no remote bindings or production records.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sqliteD1} from './helpers/sqlite-d1.mjs';
mkdirSync('.test-output',{recursive:true});
const database=sqliteD1(),fixture=globalThis.__clubReader={env:{DB:database.db,CF_VERSION_METADATA:{id:'test-build',timestamp:''}},user:null};
await build({stdin:{contents:`export {GET} from './app/api/club/route';export {GET as raidGET} from './app/api/pet-raid/route';export {GET as gardenGET} from './app/api/pet-garden/route';export {ClubReader} from './lib/club-reader-object';export {clubPartsHeader} from './lib/club-parts';export {save,load} from './lib/store';export {clearSharedClubStates} from './lib/club-maintenance';export {clearSharedClubValues} from './lib/club-view-shared';export {club} from './tests/helpers/performance-fixture';export {emptyState,month} from './lib/domain/types';export {affinityFor} from './lib/domain/pet-catalog';export {appendTreasureLedger} from './lib/domain/treasure-ledger';export {petRaidStart} from './lib/domain/pet-raid';`,resolveDir:process.cwd(),loader:'ts'},
 bundle:true,platform:'node',format:'esm',outfile:'.test-output/club-reader.mjs',alias:{'@':resolve('.')},external:['react','react-dom'],logLevel:'error',plugins:[{name:'f',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'fixture'}));
 b.onResolve({filter:/(?:^|\/)auth$/},()=>({path:'auth',namespace:'fixture'}));
 b.onLoad({filter:/.*/,namespace:'fixture'},a=>({loader:'js',contents:a.path==='env'?'export const env=globalThis.__clubReader.env;export class DurableObject{constructor(ctx,env){this.ctx=ctx;this.env=env}}':'export const getAppUser=async()=>globalThis.__clubReader.user;export const getAppCredential=async()=>null;export const passwordEnabled=async()=>true;'}));
}}]});
const api=await import(pathToFileURL(resolve('.test-output/club-reader.mjs')).href);
const realNow=Date.now;let now;Date.now=()=>now;
const asUser=a=>({userId:a.id,method:'password',username:a.id,displayName:'道友'+a.id,email:'',fullName:null});
const kinds=['fire','qing','water','dragon','turtle','qilin','phoenix','kun','tiger','duck'];
// a fake namespace: one ClubReader, every stub reaching it; `broken` makes the call fail as an unreachable Object would
let calls=0,broken=false;const reader=new api.ClubReader({},fixture.env);
const binding={idFromName:name=>{assert.equal(name,'club');return name},get:()=>({fetch:async request=>{calls++;if(broken)throw new Error('Durable Object reset');assert.ok(request instanceof Request);const r=await reader.fetch(request);for(const v of request.headers.values())assert.ok(/^[ -~]*$/.test(v),'ASCII header values only');return immutable(r)}})};
// as a Durable Object's response: its headers cannot be changed (the Worker then adds security headers to a copy)
function immutable(r){const h=r.headers;Object.defineProperty(r,'headers',{value:new Proxy(h,{get(t,k){if(k==='set'||k==='append'||k==='delete')return()=>{throw new TypeError("Can't modify immutable headers.")};const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v}})});return r}
const forget=()=>{api.clearSharedClubValues();api.clearSharedClubStates()};
try{
 const {s}=api.club(14,16);now=s.events.at(-1).end+86400000;
 let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
 s.players.forEach(p=>{p.pets={items:Array.from({length:3},(_,k)=>({id:`${p.id}-${k}`,kind:kinds[Math.floor(rnd()*10)],source:'draw',at:now-40*86400000,hatchedAt:now-40*86400000,grownAt:now-30*86400000,affinity:api.affinityFor(12,'fire'),curve:3})),carry:[{petId:`${p.id}-0`,at:now-30*86400000}]};
  api.appendTreasureLedger(s,{playerId:p.id,delta:500,kind:'grant',reason:'b',actor:'p0',at:now-1000,requestId:crypto.randomUUID()})});
 api.petRaidStart(s,s.accounts[0],{endAt:now+6*3600000},now-3600000);
 await api.save(s,'seed',api.emptyState());
 for(const key of ['owner-request:correct-thursday-oct8-date:v1','owner-request:thursday-six-equal-337:v1']){const prior=await api.load();await api.save(structuredClone(prior),key,prior)}
 const owner=s.accounts[0],member=s.accounts[3],q='?month='+api.month(now);
 const ask=async(user,handler,path,headers={})=>{fixture.user=user;const r=await handler(new Request('https://club.invalid'+path,{headers}));r.headers.set('X-Frame-Options','DENY');return {status:r.status,etag:r.headers.get('ETag'),body:await r.text()}};
 const reads=[[asUser(owner),api.GET,'/api/club'+q],[asUser(member),api.GET,'/api/club'+q],[asUser(member),api.GET,'/api/club'+q,{[api.clubPartsHeader]:'stats,battle'}],
  [asUser(member),api.raidGET,'/api/pet-raid'],[asUser(member),api.gardenGET,'/api/pet-garden?playerId='+s.players[1].id],[asUser(member),api.gardenGET,'/api/pet-garden'],
  [{...asUser(member),userId:'nobody'},api.GET,'/api/club'+q]];
 const all=async()=>{const out=[];for(const r of reads)out.push(await ask(...r));return out};
 // in the Worker alone (no binding: Sites, or before the Object exists)
 forget();const here=await all();
 assert.deepEqual(here.map(x=>x.status),[200,200,200,200,200,400,403]);
 // through the Object: the same status, validator and bytes, every read handed over
 forget();fixture.env.CLUB_READER=binding;const there=await all();
 assert.equal(calls,reads.length,'each read went to the ClubReader');
 for(const [i,x] of there.entries())assert.deepEqual(x,here[i],'read '+i+' differs through the ClubReader');
 // warm: again through the Object without forgetting, still the same
 for(const [i,x] of (await all()).entries())assert.deepEqual(x,here[i],'warm read '+i+' differs');
 // a 304 is answered in the Worker, without the Object
 calls=0;const again=await ask(asUser(member),api.GET,'/api/club'+q,{'If-None-Match':here[1].etag});
 assert.equal(again.status,304);assert.equal(calls,0,'no Object call for a 304');
 // exports stay in the Worker
 const exported=await ask(asUser(owner),api.GET,'/api/club'+q+'&export=1');assert.equal(exported.status,200);assert.equal(calls,0,'exports are read in the Worker');
 // the Object failing: the Worker reads by itself, the same answer
 broken=true;forget();for(const [i,x] of (await all()).entries())assert.deepEqual(x,here[i],'fallback read '+i+' differs');assert.ok(calls>0);broken=false;
 // no sign-in never reaches the Object
 calls=0;assert.equal((await ask(null,api.GET,'/api/club'+q)).status,401);assert.equal((await ask(null,api.raidGET,'/api/pet-raid')).status,401);assert.equal(calls,0);
 // the Object answers only what the Worker names
 assert.equal((await reader.fetch(new Request('https://club.invalid/api/club'))).status,400);
 assert.equal((await reader.fetch(new Request('https://club.invalid/api/club',{headers:{'X-Club-Reader-Kind':'write','X-Club-Reader-User':encodeURIComponent(JSON.stringify(asUser(owner)))}}))).status,400);
 console.log('PASS club reader: club, 首领战 and 灵宠园 reads through the one ClubReader are byte-identical to the Worker\'s; 304s and exports stay in the Worker; a failing Object falls back');
}finally{Date.now=realNow;delete globalThis.__clubReader}
