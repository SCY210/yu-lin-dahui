import {test} from 'node:test';
import assert from 'node:assert/strict';
import {projectClubState} from '../lib/club-view';
import {clearSharedClubValues,freezeSharedArrays,shareState,sharedStateUntil} from '../lib/club-view-shared';
import {clubReadBody} from '../lib/club-parts';
import {clubPartsRequest,mergeClubParts,type HeldClubParts} from '../lib/client/club-parts';
import {clubCacheMaxAge,createClubCacheWriter,validClubCache,type CachedClubRead} from '../lib/client/club-cache';
import {month,type Account,type State} from '../lib/domain/types';
import {largeClub} from './helpers/large-club-fixture';

// 宗门资料本机缓存 (lib/client/club-cache.ts): the view last read in parts is kept on the device and completes the first
// read after the app opens again. These tests check what may be taken from storage, that a stored view (after the
// structured clone IndexedDB makes) completes a later response to exactly the full one, how saves are coalesced, and
// that another account's stored view is not accepted as its own.
const day=24*3600e3;
freezeSharedArrays(true);
const serve=(stored:State,at:number)=>({state:shareState(structuredClone(stored),at,sharedStateUntil(stored,at)),at});
function view({state,at}:{state:State;at:number},a:Account){
 const period=month(at);
 return projectClubState(state,state.accounts.find(x=>x.id===a.id)!,period,Number(period.slice(0,4)),at,{revision:state.revision,consumeState:true}) as object;
}
const full=(v:object)=>JSON.parse(JSON.stringify(v));
const entry=(over:Partial<CachedClubRead>={}):CachedClubRead=>({data:{me:{id:'acc-1'}},shapes:{me:'AAAAAAAAAAAAAAAA'},period:'2026-12',year:2026,scope:'',accountId:'acc-1',savedAt:1000,...over});

test('only a well-formed, recent read that names its own account is taken from storage',()=>{
 const now=1000+day;
 assert.deepEqual(validClubCache(entry(),now),entry());
 assert.equal(validClubCache(null,now),null);
 assert.equal(validClubCache('x',now),null);
 assert.equal(validClubCache({...entry(),data:{}},now),null,'no account in the view');
 assert.equal(validClubCache(entry({accountId:'acc-2'}),now),null,'the view belongs to another account');
 assert.equal(validClubCache(entry({accountId:''}),now),null);
 assert.equal(validClubCache({...entry(),shapes:null},now),null);
 assert.equal(validClubCache({...entry(),year:'2026'},now),null);
 assert.equal(validClubCache(entry({savedAt:now-clubCacheMaxAge-1}),now),null,'too old');
 assert.equal(validClubCache(entry({savedAt:now+3600e3}),now),null,'saved in the future');
});

test('saves wait for idle time, keep only the latest view, and stop for good after sign-out',async()=>{
 const written:CachedClubRead[]=[],idle:(()=>void)[]=[];
 const writer=createClubCacheWriter(async e=>{written.push(e);return true},run=>{idle.push(run)});
 writer.save(entry({savedAt:1}));writer.save(entry({savedAt:2}));
 assert.equal(idle.length,1,'one idle callback for several saves');
 assert.equal(written.length,0,'nothing is written before idle time');
 idle.shift()!();await Promise.resolve();
 assert.deepEqual(written.map(e=>e.savedAt),[2],'only the latest view is written');
 writer.save(entry({savedAt:3}));writer.reset();idle.shift()!();await Promise.resolve();
 assert.equal(written.length,1,'reset drops the unsaved view');
 writer.save(entry({savedAt:4}));idle.shift()!();await Promise.resolve();
 assert.deepEqual(written.map(e=>e.savedAt),[2,4],'and later views are saved again');
 writer.save(entry({savedAt:5}));writer.stop();idle.shift()?.();await Promise.resolve();
 writer.save(entry({savedAt:6}));assert.equal(idle.length,0);
 assert.deepEqual(written.map(e=>e.savedAt),[2,4],'nothing is saved after stop');
});

test('a stored view completes the first read after reopening to exactly the full response',()=>{
 clearSharedClubValues();
 const {s,at}=largeClub(36,24),member=s.accounts.find(a=>a.id==='p5')!;
 const first=view(serve(s,at),member),body=clubReadBody(first,clubPartsRequest(null)),merged=mergeClubParts(JSON.parse(body),null)!;
 assert.ok(merged.shapes,'the first read answers in parts');
 // What IndexedDB gives back is a structured clone of what was saved.
 const stored=structuredClone({data:merged.data,shapes:merged.shapes}) as HeldClubParts;
 // Days later: a score correction and a new revision.
 const next=structuredClone(s),m=next.matches.filter(x=>x.status==='complete').at(-1)!;
 m.scoreB=m.scoreB===15?16:15;m.games=[{a:m.scoreA!,b:m.scoreB}];next.revision++;
 const later=view(serve(next,at+day),member),fullBody=JSON.stringify(later),delta=clubReadBody(later,clubPartsRequest(stored));
 const completed=mergeClubParts(JSON.parse(delta),stored);
 assert.ok(completed,'the stored parts complete the response');
 assert.deepEqual(completed.data,full(later));
 // A day later the time-dependent parts (social stats, achievements, boards) are sent again; matches, rounds and
 // registrations, most of the view, come from the device.
 assert.ok(delta.length<fullBody.length/2,`only changed parts are sent (${delta.length} of ${fullBody.length} bytes)`);
 clearSharedClubValues();
});

test('another account\'s stored view never completes this account\'s read as its own',()=>{
 clearSharedClubValues();
 const {s,at}=largeClub(36,24),a=s.accounts.find(x=>x.id==='p5')!,b=s.accounts.find(x=>x.id==='p9')!,revision=serve(s,at);
 const va=view(revision,a),ma=mergeClubParts(JSON.parse(clubReadBody(va,clubPartsRequest(null))),null)!;
 const storedA=structuredClone({data:ma.data,shapes:ma.shapes}) as HeldClubParts;
 const vb=view(revision,b),merged=mergeClubParts(JSON.parse(clubReadBody(vb,clubPartsRequest(storedA))),storedA);
 // The completed view carries B's own `me`: app/club-app.tsx compares it with the stored view's and reads again in full.
 assert.ok(merged);
 assert.notEqual((merged.data as {me:{id:string}}).me.id,(storedA.data as {me:{id:string}}).me.id);
 assert.deepEqual(merged.data,full(vb),'what is completed is still exactly B\'s full view');
 clearSharedClubValues();
});
