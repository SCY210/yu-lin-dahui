import {test} from 'node:test';
import assert from 'node:assert/strict';
import {projectClubState} from '../lib/club-view';
import {clearSharedClubValues,deepFreeze,freezeSharedArrays,shareState,sharedStateUntil,sharedStateValue} from '../lib/club-view-shared';
import {clubViewValidUntil} from '../lib/club-read-cache';
import {month,type Account,type State} from '../lib/domain/types';
import {findById,markSharedRows,rowsWhere} from '../lib/domain/shared-rows';
import {largeClub} from './helpers/large-club-fixture';

// The read route shares one maintained, deep-frozen state per revision and clock window between all members' requests
// (lib/club-maintenance.ts), and the projection derives its viewer-independent parts from it once. These tests compare
// every response with an unshared projection of the same stored state at the same moment: several kinds of viewer,
// full and activity responses, later moments inside the window, a revision change and the window's clock boundary.
const minute=60000,hour=60*minute,day=24*hour;
// Freeze shared lists too: any in-place change of a shared list (push, sort, splice) fails here.
freezeSharedArrays(true);

function fixture(){
 const {s,live,at,next}=largeClub(36,24);
 // Coverage: blocked words (the masked copy), a deleted activity, a merged one, a member's draft, a simulation tester,
 // a game being played, signup acknowledgements and a running 化名符 (largeClub adds it with a 传音玉简).
 s.settings.blockedWords=['虚构禁词'];s.events[1].note='含虚构禁词的说明';
 s.events[2].deletedAt=s.events[2].end+hour;s.events[3].deletedAt=s.events[3].end+hour;s.events[3].mergedInto=s.events[4].id;
 s.accounts.find(a=>a.id==='p6')!.simulationTester=true;
 const playing=s.matches.find(m=>m.eventId===live.id&&m.status==='published')!;playing.status='playing';playing.start=at-5*minute;
 for(const r of s.registrations.filter(r=>r.eventId===next.id).slice(0,6))r.noticeAcknowledgements=[{id:'ack-'+r.id,eventId:next.id,playerId:r.playerId,version:'v1',at:at-day,actorId:r.playerId,kind:'self'}];
 return {s,live,at,next};
}
const viewers=(s:State)=>['p0','p1','p4','p5','p6','p9'].map(id=>s.accounts.find(a=>a.id===id)!);
const json=(value:unknown)=>JSON.stringify(value);
/** An unshared projection of an independent copy: the read path before any sharing. */
function plain(s:State,a:Account,at:number,activityId?:string){
 const period=month(at);return json(projectClubState(structuredClone(s),a,period,Number(period.slice(0,4)),at,activityId?{revision:s.revision,activityId}:undefined));
}
/** The shared state's projection. It must never fall back to a private copy (a shared row was about to change). */
function viaShared(s:State,a:Account,at:number,activityId?:string){
 const period=month(at),report=console.error;let fellBack=false;console.error=()=>{fellBack=true};
 try{return json(projectClubState(s,a,period,Number(period.slice(0,4)),at,{revision:s.revision,consumeState:true,activityId}))}
 finally{console.error=report;assert.equal(fellBack,false,'the projection tried to change the shared state')}
}
function same(actual:string,expected:string,label:string){if(actual!==expected)assert.deepEqual(JSON.parse(actual),JSON.parse(expected),label);}

/** One revision as the read route holds it: a deep-frozen copy shared from `from` until its clock boundary. */
function share(stored:State,from:number){
 const state=structuredClone(stored),until=sharedStateUntil(state,from);
 assert.ok(until>from,'the fixture moment has a window to share');
 return {state:shareState(state,from,until),until};
}

test('every viewer gets exactly the unshared response from a shared state, inside its window and at its boundary',()=>{
 clearSharedClubValues();
 const {s,live,at,next}=fixture();
 // Before the running activity, during it, just after it (voting open), after voting closed, and the next week.
 const moments=[live.start-2*hour,at,live.end+minute,live.end+day+2*hour,next.start-day];
 let compared=0;
 for(const from of moments){
  const {state,until}=share(s,from),later=from+Math.floor((until-from)*.6);
  assert.ok(Object.isFrozen(state)&&Object.isFrozen(state.events[0])&&Object.isFrozen(state.players[0].pets!.items),'the shared state is deep-frozen');
  // The first viewer derives the shared parts at `from`; the others reuse them at a later moment of the same window.
  for(const [i,viewer] of viewers(s).entries()){
   const t=i?later:from;
   same(viaShared(state,viewer,t),plain(s,viewer,t),viewer.id+' at '+new Date(t).toISOString());compared++;
   if(from<=live.end){same(viaShared(state,viewer,t,live.id),plain(s,viewer,t,live.id),viewer.id+' activity at '+new Date(t).toISOString());compared++}
  }
  // At the boundary the shared parts are no longer used; the response is computed afresh and still identical.
  assert.equal(sharedStateValue(state,'prepared-view',until,()=>1),undefined);
  for(const viewer of viewers(s).slice(0,3)){same(viaShared(state,viewer,until),plain(s,viewer,until),viewer.id+' at the boundary');compared++}
 }
 assert.equal(compared,57);
 clearSharedClubValues();
});

test('a new revision never reuses the previous revision’s shared parts',()=>{
 clearSharedClubValues();
 const {s,live,at}=fixture(),[owner,admin,member]=viewers(s);
 const first=share(s,at);
 const before=viaShared(first.state,member,at);same(before,plain(s,member,at),'first revision');
 // A score is entered and a member signs up: the stored revision changes and the next read shares a new state.
 const written=structuredClone(s),m=written.matches.find(m=>m.eventId===live.id&&m.status==='playing')!;
 Object.assign(m,{status:'complete',end:at+minute,scoreA:21,scoreB:18,games:[{a:21,b:18}]});written.revision++;
 const t=at+2*minute,second=share(written,t);
 for(const viewer of [owner,admin,member]){
  const after=viaShared(second.state,viewer,t);
  same(after,plain(written,viewer,t),viewer.id+' after the write');
  assert.notEqual(after,viaShared(first.state,viewer,t),'the write is visible');
 }
 clearSharedClubValues();
});

test('the shared window ends no later than any viewer’s conditional read or the history-only results',()=>{
 const {s,live,at}=fixture();
 for(const now of [live.start-2*hour,at,live.end+minute]){
  const until=sharedStateUntil(s,now);
  for(const viewer of viewers(s))assert.ok(until<=clubViewValidUntil(s,viewer,now),viewer.id);
  assert.ok(until<=now+5*minute);
  if(now>=live.start&&now<live.end)assert.ok(until<=now+15000,'at most 15 seconds while an activity runs');
 }
 // Legacy check-in attendance keeps a running activity on full refresh: nothing is shared then.
 const legacy=structuredClone(s);legacy.events.find(e=>e.id===live.id)!.attendanceMode='manual';
 assert.equal(sharedStateUntil(legacy,at),at);
});

test('shared-row lookups return what a scan returns and never let a caller change the shared rows',()=>{
 const rows=deepFreeze([{id:'a',eventId:'e1'},{id:'b',eventId:'e2'},{id:'a',eventId:'e1'},{id:'c',eventId:'e1'}]);
 assert.deepEqual(rowsWhere(rows,'eventId','e1'),rows.filter(r=>r.eventId==='e1'));
 assert.deepEqual(rowsWhere(rows,'eventId','none'),[]);
 const copy=rowsWhere(rows,'eventId','e1');copy.push({id:'z',eventId:'e1'});
 assert.equal(rowsWhere(rows,'eventId','e1').length,3,'the index is not changed through a returned list');
 assert.equal(findById(rows,'a'),rows[0],'the first match, as Array#find');
 assert.equal(findById(rows,undefined),undefined);
 const open=[{id:'x',eventId:'e'}];assert.equal(rowsWhere(open,'eventId','e').length,1);open.push({id:'y',eventId:'e'});
 assert.equal(rowsWhere(open,'eventId','e').length,2,'unfrozen lists are scanned each time');
 assert.throws(()=>{(rows[0] as {id:string}).id='changed'},TypeError);
 // Outside strict tests shared lists are only marked (frozen arrays are slow in V8); lookups treat them alike.
 const marked=[{id:'m',eventId:'e'},{id:'n',eventId:'f'}];markSharedRows(marked);
 assert.deepEqual(rowsWhere(marked,'eventId','e'),[marked[0]]);assert.equal(findById(marked,'n'),marked[1]);
});
