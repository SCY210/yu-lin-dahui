// The read route shares one maintained, read-only club state per revision within an isolate (lib/club-maintenance.ts).
// Real SQLite migrations, the incremental reader and the GET handler with mocked authentication; fictional data only.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sqliteD1} from './helpers/sqlite-d1.mjs';

mkdirSync('.test-output',{recursive:true});
const database=sqliteD1(),fixture=globalThis.__sharedRead={env:{DB:database.db},user:null};
const outfile=resolve('.test-output/club-read-shared-api.mjs');
await build({stdin:{contents:`export {GET} from './app/api/club/route';export {save,load} from './lib/store';export {loadClubState,sharedClubStateRevisions,clearSharedClubStates} from './lib/club-maintenance';export {projectClubState} from './lib/club-view';export {clearSharedClubValues,freezeSharedArrays} from './lib/club-view-shared';export {largeClub} from './tests/helpers/large-club-fixture';export {emptyState,month} from './lib/domain/types';`,resolveDir:process.cwd(),loader:'ts'},
 bundle:true,platform:'node',format:'esm',outfile,plugins:[{name:'shared-read-fixture',setup(b){
  b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'fixture'}));
  b.onResolve({filter:/\/auth$/},()=>({path:'auth',namespace:'fixture'}));
  b.onLoad({filter:/.*/,namespace:'fixture'},a=>({loader:'js',contents:a.path==='env'?'export const env=globalThis.__sharedRead.env;':'export const getAppUser=async()=>globalThis.__sharedRead.user;'}));
 }}]});
const api=await import(pathToFileURL(outfile).href);
// Freeze shared lists too: any in-place change of a shared list (push, sort, splice) fails here.
api.freezeSharedArrays(true);
const realNow=Date.now;let now;Date.now=()=>now;
const write=async change=>{const before=await api.load(),after=structuredClone(before);change(after);await api.save(after,'fixture-write-'+crypto.randomUUID(),before)};
const read=()=>api.loadClubState({incremental:true,shared:true});
try{
 const {s,live,at}=api.largeClub(14,12);
 now=at;await api.save(s,'seed',api.emptyState());
 for(const key of ['owner-request:correct-thursday-oct8-date:v1','owner-request:thursday-six-equal-337:v1']){const prior=await api.load();await api.save(structuredClone(prior),key,prior)}
 await api.loadClubState();api.clearSharedClubStates();

 // Requests arriving together decode and maintain the revision once and all read the same frozen state.
 const together=await Promise.all(Array.from({length:6},read));
 assert.ok(together.every(x=>x===together[0]),'one maintained state per revision');
 assert.ok(Object.isFrozen(together[0])&&Object.isFrozen(together[0].matches[0])&&Object.isFrozen(together[0].players[0]),'deep-frozen');
 assert.equal(await read(),together[0],'a later read of the same revision reuses it');
 assert.throws(()=>{together[0].players[0].name='changed'},TypeError,'callers cannot change it');
 // Writes and exports keep their own mutable state, equal to the shared one.
 const own=await api.loadClubState({incremental:true});
 assert.ok(own!==together[0]&&!Object.isFrozen(own));assert.deepEqual(JSON.parse(JSON.stringify(own)),JSON.parse(JSON.stringify(together[0])));

 // Every viewer's GET response equals a projection of a freshly loaded, unshared state at the same moment.
 const asUser=a=>({userId:a.id,method:'password',username:a.id,displayName:a.id,email:''});
 const get=async scope=>{const r=await api.GET(new Request('https://club.invalid/api/club?month='+api.month(now)+(scope?'&activity='+scope:'')));assert.equal(r.status,200);return r.json()};
 const check=async label=>{
  for(const id of ['p0','p1','p4','p5']){
   for(const scope of [undefined,live.id]){
    const account=own.accounts.find(a=>a.id===id);fixture.user=asUser(account);
    const body=await get(scope),fresh=await api.loadClubState({incremental:true}),period=api.month(now);
    for(const key of ['accountNotice','loginAccounts','auth'])delete body[key];
    const expected=JSON.parse(JSON.stringify(api.projectClubState(fresh,fresh.accounts.find(a=>a.id===id),period,Number(period.slice(0,4)),now,scope?{revision:fresh.revision,activityId:scope}:undefined)));
    assert.deepEqual(body,expected,label+': '+id+(scope?' activity':''));
   }
  }
 };
 await check('first revision');
 const first=await read();
 now+=10000;await check('later inside the window');

 // A write changes the revision: the next read shares a new state and the previous one is not served again.
 await write(next=>{const m=next.matches.find(m=>m.eventId===live.id&&m.status==='complete');m.scoreB=m.scoreB===15?16:15;m.games=[{a:m.scoreA,b:m.scoreB}]});
 const second=await read();assert.notEqual(second,first);assert.equal(second.revision,first.revision+1);
 await check('after a write');
 // Only the latest revision is held.
 for(let i=0;i<3;i++){await write(next=>{next.audits.push({id:'fixture-audit-'+i,at:now,actor:'p0',action:'fixture',reason:'虚构'})});await read()}
 assert.deepEqual(api.sharedClubStateRevisions(),[(await api.load()).revision],'bounded');

 // Past the clock window the same revision is maintained again (a live activity: 15 seconds at most).
 const held=await read();now+=16000;const again=await read();
 assert.notEqual(again,held);assert.equal(again.revision,held.revision);
 await check('after the clock window');

 // A pass that has to save is not shared: the reader gets the saved state, the next read shares the new revision.
 await write(next=>{delete next.settings.automaticCoins});
 const saved=await read();assert.ok(!Object.isFrozen(saved),'a saving pass is not shared');
 const settled=await read();assert.ok(Object.isFrozen(settled));assert.equal(settled.revision,saved.revision);
 console.log('PASS shared club read state: one maintenance per revision, bounded, identical responses');
}finally{Date.now=realNow;database.close();delete globalThis.__sharedRead}
