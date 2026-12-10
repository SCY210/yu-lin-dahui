// Delta club reads through the real GET handler (lib/club-parts.ts, lib/client/club-parts.ts): real SQLite migrations,
// the incremental reader and mocked authentication; fictional data only. Every response completed from parts must equal
// the full response an old client gets at the same moment, for the owner, an administrator, a member and a signed-in
// visitor without an account, and the ETag, account and export paths stay as they were.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sqliteD1} from './helpers/sqlite-d1.mjs';

mkdirSync('.test-output',{recursive:true});
const database=sqliteD1(),fixture=globalThis.__clubParts={env:{DB:database.db},user:null};
const outfile=resolve('.test-output/club-parts-api.mjs');
await build({stdin:{contents:`export {GET} from './app/api/club/route';export {save,load} from './lib/store';export {loadClubState} from './lib/club-maintenance';export {clubPartsRequest,mergeClubParts} from './lib/client/club-parts';export {largeClub} from './tests/helpers/large-club-fixture';export {emptyState,month} from './lib/domain/types';`,resolveDir:process.cwd(),loader:'ts'},
 bundle:true,platform:'node',format:'esm',outfile,plugins:[{name:'club-parts-fixture',setup(b){
  b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'fixture'}));
  b.onResolve({filter:/\/auth$/},()=>({path:'auth',namespace:'fixture'}));
  b.onLoad({filter:/.*/,namespace:'fixture'},a=>({loader:'js',contents:a.path==='env'?'export const env=globalThis.__clubParts.env;':'export const getAppUser=async()=>globalThis.__clubParts.user;'}));
 }}]});
const api=await import(pathToFileURL(outfile).href);
const realNow=Date.now;let now;Date.now=()=>now;
const write=async change=>{const before=await api.load(),after=structuredClone(before);change(after);await api.save(after,'fixture-write-'+crypto.randomUUID(),before)};
const as=id=>({userId:id,method:'password',username:id,displayName:id,email:''});
const get=(headers={},query='',host='https://club.invalid')=>api.GET(new Request(host+'/api/club?month='+api.month(now)+query,{headers}));
/** What an old client gets: the full response, parsed. */
const plain=async query=>{const r=await get({},query);assert.equal(r.status,200);assert.equal(r.headers.get('Content-Type'),'application/json');return {etag:r.headers.get('ETag'),text:await r.text()}};
/** A delta read as the client makes it, completed from what it holds. */
async function delta(held,query){
 const r=await get({'X-Club-Parts':api.clubPartsRequest(held)},query);assert.equal(r.status,200);
 const text=await r.text(),merged=api.mergeClubParts(JSON.parse(text),held);
 return {text,etag:r.headers.get('ETag'),merged,held:merged?.shapes?{data:merged.data,shapes:merged.shapes}:null};
}
try{
 const {s,live,at}=api.largeClub(14,12);
 now=at;await api.save(s,'seed',api.emptyState());
 for(const key of ['owner-request:correct-thursday-oct8-date:v1','owner-request:thursday-six-equal-337:v1']){const prior=await api.load();await api.save(structuredClone(prior),key,prior)}
 await api.loadClubState();
 const viewers=['p0','p1','p9'],held=new Map();
 for(const id of viewers){
  fixture.user=as(id);
  const full=await plain(),first=await delta(null);
  assert.ok(first.merged&&first.held,id+': a first read in parts');
  assert.deepEqual(first.merged.data,JSON.parse(full.text),id+': first read');
  assert.equal(first.etag,full.etag,'the same validator with or without parts');
  // An unchanged view still answers 304 with the header.
  const cached=await get({'If-None-Match':first.etag,'X-Club-Parts':api.clubPartsRequest(first.held)});assert.equal(cached.status,304);assert.equal(await cached.text(),'');
  held.set(id,first.held);
 }
 // A score correction in an activity everyone sees.
 await write(next=>{const visible=new Set(next.events.filter(e=>e.status!=='draft').map(e=>e.id)),m=next.matches.filter(m=>visible.has(m.eventId)&&m.status==='complete').at(-1);m.scoreB=m.scoreB===15?16:15;m.games=[{a:m.scoreA,b:m.scoreB}]});
 now+=60000;
 for(const id of viewers){
  fixture.user=as(id);
  const after=await delta(held.get(id)),full=await plain();
  assert.deepEqual(after.merged?.data,JSON.parse(full.text),id+': after a score write');
  assert.ok(after.text.length<full.text.length/3,`${id}: ${after.text.length} of ${full.text.length} characters after a score write`);
  held.set(id,after.held);
 }
 // Activity scope: parts held for the full view complete the activity response too.
 fixture.user=as('p9');
 const scoped=await delta(held.get('p9'),'&activity='+live.id),scopedFull=await plain('&activity='+live.id);
 assert.deepEqual(scoped.merged?.data,JSON.parse(scopedFull.text),'activity response');
 // A forged list: tokens never issued leave nothing out.
 const forged=await get({'X-Club-Parts':'1:'+'AAAAA'.repeat(50)});const forgedBody=JSON.parse(await forged.text());
 assert.deepEqual(api.mergeClubParts(forgedBody,null).data,JSON.parse((await plain()).text),'forged tokens');
 // Tokens of another account's view: only pieces with exactly the same content are left out; the member cannot complete
 // pieces it does not hold, and reads again in full.
 const borrowed=await get({'X-Club-Parts':api.clubPartsRequest(held.get('p0'))});const borrowedBody=JSON.parse(await borrowed.text());
 assert.equal(api.mergeClubParts(borrowedBody,null),null,'pieces left out are noticed');
 assert.deepEqual(api.mergeClubParts(borrowedBody,held.get('p0')).data,JSON.parse((await plain()).text),'content held under another account is exactly the member’s own');
 // A signed-in visitor without an account, unauthenticated requests and exports ignore the header.
 fixture.user=as('visitor-without-account');
 for(const headers of [{},{'X-Club-Parts':'1:'}]){const r=await get(headers,'','http://localhost');assert.equal(r.status,200);assert.deepEqual(await r.json(),{join:true,user:{name:'visitor-without-account'}})}
 const outside=await get({'X-Club-Parts':'1:'});assert.equal(outside.status,403);
 fixture.user=null;const anonymous=await get({'X-Club-Parts':api.clubPartsRequest(held.get('p1'))});assert.equal(anonymous.status,401);assert.ok(!('$parts' in await anonymous.json()));
 fixture.user=as('p1');const exported=await get({'X-Club-Parts':'1:'},'&export=1');assert.equal(exported.status,200);
 const exportedBody=await exported.json();assert.ok(!('$parts' in exportedBody)&&Array.isArray(exportedBody.matches),'exports stay full');
 console.log('PASS delta club reads: completed responses equal full ones for owner, administrator and member; ETag, visitor, 401 and export paths unchanged');
}finally{Date.now=realNow;database.close();delete globalThis.__clubParts}
