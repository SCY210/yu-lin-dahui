import {test} from 'node:test';
import assert from 'node:assert/strict';
import {projectClubState} from '../lib/club-view';
import {clearSharedClubValues,freezeSharedArrays,shareState,sharedStateUntil} from '../lib/club-view-shared';
import {clubReadBody,heldClubParts} from '../lib/club-parts';
import {clubPartsRequest,mergeClubParts,type HeldClubParts} from '../lib/client/club-parts';
import {month,type Account,type State} from '../lib/domain/types';
import {largeClub} from './helpers/large-club-fixture';

// Delta club reads (lib/club-parts.ts, lib/client/club-parts.ts): a client completes every response in parts from the
// view it holds. These tests compare each completed view with the full response of the same moment (parsed JSON, deep
// equality) for every kind of viewer, on the first read, after small writes, when keys disappear, when the scope or the
// identity changes, with forged or stale headers, and for old clients, which must get byte-identical full JSON.
const minute=60000,hour=60*minute,day=24*hour;
freezeSharedArrays(true);

function fixture(blocked=false){
 const {s,live,at,next}=largeClub(36,24);
 if(blocked){s.settings.blockedWords=['虚构禁词'];s.events[1].note='含虚构禁词的说明'}
 // A member's own draft, a tester and signup acknowledgements (filtered per viewer).
 s.accounts.find(a=>a.id==='p6')!.simulationTester=true;
 for(const r of s.registrations.filter(r=>r.eventId===next.id).slice(0,6))r.noticeAcknowledgements=[{id:'ack-'+r.id,eventId:next.id,playerId:r.playerId,version:'v1',at:at-day,actorId:r.playerId,kind:'self'}];
 return {s,live,at,next};
}
/** Owner, administrator, a member with a draft, plain members and a tester. */
const viewers=(s:State)=>['p0','p1','p5','p9','p6'].map(id=>s.accounts.find(a=>a.id===id)!);
type Revision={state:State;at:number};
/** One stored revision as the read route serves it: a deep-frozen state shared from `at`. */
function serve(stored:State,at:number):Revision{return {state:shareState(structuredClone(stored),at,sharedStateUntil(stored,at)),at}}
function view({state,at}:Revision,a:Account,activityId?:string){
 const period=month(at);
 return projectClubState(state,state.accounts.find(x=>x.id===a.id)!,period,Number(period.slice(0,4)),at,{revision:state.revision,consumeState:true,activityId}) as object;
}
/** The client's side of one read: the request header from what it holds, the response, the completed view. */
function read(v:object,held:HeldClubParts|null){
 const body=clubReadBody(v,clubPartsRequest(held)),merged=mergeClubParts(JSON.parse(body),held);
 return {body,merged,held:merged?.shapes?{data:merged.data as Record<string,unknown>,shapes:merged.shapes}:null};
}
const full=(v:object)=>JSON.parse(JSON.stringify(v));
/** A score correction in the latest activity members can see. */
function scoreWrite(s:State){
 const next=structuredClone(s),visible=new Set(next.events.filter(e=>e.status!=='draft').map(e=>e.id));
 const m=next.matches.filter(m=>visible.has(m.eventId)&&m.status==='complete').at(-1)!;
 m.scoreB=m.scoreB===15?16:15;m.games=[{a:m.scoreA!,b:m.scoreB}];next.revision++;
 return next;
}

test('an old client gets byte-identical full JSON, with or without shared parts and blocked words',()=>{
 for(const blocked of [false,true]){
  clearSharedClubValues();
  const {s,live,at}=fixture(blocked),revision=serve(s,at);
  for(const a of viewers(s))for(const scope of [undefined,live.id]){
   const shared=view(revision,a,scope);
   assert.equal(clubReadBody(shared,null),JSON.stringify(shared),a.id+(scope?' activity':''));
   // Twice: the second time every shared part comes from the cache.
   assert.equal(clubReadBody(shared,null),JSON.stringify(shared));
   const period=month(at),plain=projectClubState(structuredClone(s),a,period,Number(period.slice(0,4)),at,scope?{revision:s.revision,activityId:scope}:undefined);
   assert.equal(clubReadBody(plain,null),JSON.stringify(plain),a.id+' unshared');
   assert.equal(JSON.stringify(shared),JSON.stringify(plain),a.id+': sharing more parts does not change the view');
  }
  // An unknown protocol version is an old client too.
  const v=view(revision,viewers(s)[2]);
  assert.equal(clubReadBody(v,'2:abcde'),JSON.stringify(v));
 }
 clearSharedClubValues();
});

test('first reads, small writes and quiet revisions complete to exactly the full response for every viewer',()=>{
 clearSharedClubValues();
 const {s,at}=fixture();
 let stored=s,revision=serve(stored,at);
 const held=new Map<string,HeldClubParts|null>();
 for(const a of viewers(s)){
  const v=view(revision,a),first=read(v,null);
  assert.ok(first.merged&&first.held,a.id+': a first read answers in parts');
  assert.deepEqual(first.merged.data,full(v),a.id+' first read');
  held.set(a.id,first.held);
 }
 // A score correction: only the touched pieces travel.
 stored=scoreWrite(stored);revision=serve(stored,at+minute);
 for(const a of viewers(s)){
  const v=view(revision,a),before=held.get(a.id)!,next=read(v,before),whole=JSON.stringify(v);
  assert.ok(next.merged,a.id+': completed from the view held');
  assert.deepEqual(next.merged.data,full(v),a.id+' after a score write');
  assert.ok(next.body.length<whole.length*.25,`${a.id}: ${next.body.length} of ${whole.length} characters after a score write`);
  const data=next.merged.data as Record<string,unknown>;
  assert.notEqual(data,before.data,'a new object, so React sees the change');
  assert.equal(data.seasons,before.data.seasons,'an unchanged part keeps the object held');
  held.set(a.id,next.held);
 }
 // A revision that changes no big part (an audit entry at the same moment): little more than the revision travels.
 const quiet=structuredClone(stored);quiet.audits.push({id:'fixture-audit',at:at+minute,actor:'p0',action:'fixture',reason:'虚构'});quiet.revision++;
 revision=serve(quiet,at+minute);
 for(const a of viewers(s)){
  const v=view(revision,a),next=read(v,held.get(a.id)!);
  assert.deepEqual(next.merged?.data,full(v),a.id+' after a quiet revision');
  assert.ok(next.body.length<JSON.stringify(v).length*.02,`${a.id}: ${next.body.length} characters after a quiet revision`);
  held.set(a.id,next.held);
 }
 // A signup with an acknowledgement: rows filtered per viewer stay exact.
 const signup=structuredClone(quiet),nextEvent=signup.events.find(e=>e.id==='e-next')!,player=signup.players.find(p=>!p.guestEventId&&!signup.registrations.some(r=>r.eventId===nextEvent.id&&r.playerId===p.id))!;
 signup.registrations.push({...structuredClone(signup.registrations.find(r=>r.eventId===nextEvent.id)!),id:'reg-fixture',playerId:player.id,sequence:99,noticeAcknowledgements:[{id:'ack-fixture',eventId:nextEvent.id,playerId:player.id,version:'v1',at:at,actorId:'p1',kind:'self'}]});signup.revision++;
 revision=serve(signup,at+minute);
 for(const a of viewers(s)){const v=view(revision,a),next=read(v,held.get(a.id)!);assert.deepEqual(next.merged?.data,full(v),a.id+' after a signup')}
 clearSharedClubValues();
});

test('scope and identity changes, removed keys and forged or stale headers never yield a wrong view',()=>{
 clearSharedClubValues();
 const {s,live,at}=fixture(true),revision=serve(s,at),[owner,admin,creator,member]=viewers(s);
 const scoped=read(view(revision,member,live.id),null).held!,whole=read(view(revision,member),null).held!;
 // Hashes held for another scope or identity only leave out pieces with exactly the same content.
 for(const [label,held,a,scope] of [['full view from activity parts',scoped,member,undefined],['activity from full-view parts',whole,member,live.id],['administrator from a member’s parts',whole,admin,undefined],['member from the owner’s parts',read(view(revision,owner),null).held!,member,undefined]] as const){
  const v=view(revision,a,scope),next=read(v,held);
  assert.deepEqual(next.merged?.data,full(v),label);
 }
 // A key that disappears (the activity was deleted: the response falls back to the full view, without activityScope).
 const deleted=structuredClone(s);deleted.events.find(e=>e.id===live.id)!.deletedAt=at;deleted.revision++;
 const later=serve(deleted,at+minute),scopedAfter=projectClubState(later.state,later.state.accounts.find(x=>x.id===creator.id)!,month(at),Number(month(at).slice(0,4)),at+minute,{revision:deleted.revision,consumeState:true});
 const creatorScoped=read(view(revision,creator,live.id),null).held!;
 assert.ok('activityScope' in creatorScoped.data);
 const dropped=read(scopedAfter,creatorScoped);
 assert.deepEqual(dropped.merged?.data,full(scopedAfter));assert.ok(!('activityScope' in (dropped.merged!.data as object)),'removed keys are dropped');
 // Forged tokens the server never issued: nothing matches, everything is sent.
 const v=view(revision,member),forged=clubReadBody(v,'1:'+'AAAAA'.repeat(40)+'zzzzz-____');
 assert.deepEqual(mergeClubParts(JSON.parse(forged),null)?.data,full(v));
 // Claiming pieces it does not hold (copied from someone else's view of this revision) leaves them out of the
 // response; the client cannot complete it, so it reads again in full without the header.
 const claimed=JSON.parse(clubReadBody(v,clubPartsRequest(whole)));
 assert.equal(mergeClubParts(claimed,null),null,'a piece left out that is not held is detected');
 assert.equal(mergeClubParts(claimed,{data:{},shapes:whole.shapes}),null,'shapes without the data held are not enough');
 assert.deepEqual(JSON.parse(clubReadBody(v,null)),full(v),'the full re-read');
 // A held view whose segment counts do not match what is held (tampered or corrupted) is not used.
 const tampered={data:{...whole.data,matches:(whole.data.matches as unknown[]).slice(1)},shapes:whole.shapes};
 const stale=JSON.parse(clubReadBody(view(serve(scoreWrite(s),at+minute),member),clubPartsRequest(tampered)));
 assert.equal(mergeClubParts(stale,tampered),null);
 // Malformed or oversized headers hold nothing; responses that do not match their own list are rejected.
 assert.equal(heldClubParts(null),null);assert.equal(heldClubParts('2:AAAAA'),null);
 assert.equal(heldClubParts('1:AAAA')!.size,0);assert.equal(heldClubParts('1:'+'AAAAA'.repeat(2000))!.size,0);assert.equal(heldClubParts('1:AA AA')!.size,0);
 assert.equal(mergeClubParts({revision:1,$parts:{}},null),null,'a key outside the list');
 assert.equal(mergeClubParts({$parts:{revision:'not-a-hash'}},null),null);
 assert.equal(mergeClubParts(JSON.parse('{"$parts":{"__proto__":"AAAAAAAAAAAAAAAA"}}'),null),null);
 assert.deepEqual(mergeClubParts({setup:true,user:{name:'虚构'}},whole),{data:{setup:true,user:{name:'虚构'}},shapes:null},'a response not in parts is used as it is');
 clearSharedClubValues();
});

test('shared parts are cut and hashed once per revision and scope, and the request header stays compact',()=>{
 clearSharedClubValues();
 const {s,at}=fixture(),revision=serve(s,at),[,admin,,member]=viewers(s);
 const first=read(view(revision,member),null).held!;
 const header=clubPartsRequest(first);
 assert.match(header,/^1:([A-Za-z0-9_-]{5})*$/);
 assert.ok(header.length<4096,'fits a header compression table: '+header.length);
 // Viewers of the same workspace receive the same objects for the big parts.
 const a=view(revision,member) as Record<string,unknown>,b=view(revision,s.accounts.find(x=>x.id==='p7')!) as Record<string,unknown>;
 // (Signup rows with acknowledgements are rebuilt per viewer, so registrations is shared only without them.)
 for(const key of ['social','matches','attendance','rounds','settlements','payments','bookings','costs','matchBondTiers','achievements','quarterlyLeaderboard'])assert.equal(a[key],b[key],key+' is shared');
 // Administrators see 修为 values on the boards: their boards are their own.
 assert.notEqual((view(revision,admin) as Record<string,unknown>).quarterlyLeaderboard,a.quarterlyLeaderboard);
 const timed=(f:()=>void)=>{const t=performance.now();f();return performance.now()-t};
 const cold=view(serve(s,at),member),once=timed(()=>clubReadBody(cold,header)),again=Math.min(...[1,2,3].map(()=>timed(()=>clubReadBody(cold,header))));
 assert.ok(again<once,`a second serialization reuses the cached pieces (${again.toFixed(1)} ms vs ${once.toFixed(1)} ms)`);
 clearSharedClubValues();
});
