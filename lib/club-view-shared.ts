import {historyKeyOf} from './history-key';
import type {State} from './domain/types';
import {nextAliasEnd} from './domain/alias';
import {month} from './domain/types';
import {awardVotingClosesAt} from './domain/activity-voting';
import {inactivityDeadline,realmLedger} from './domain/realm-rating';
import {replayRating} from './domain/ranking';
import {nextQuarterStart} from './ranking-quarter';
import {madridEpoch} from './time-planning';
import {clubViewValidUntil} from './club-read-cache';
import {isSharedRows,markSharedRows} from './domain/shared-rows';
import type {Account} from './domain/types';

/** Most of a club view (修为 ledger, ranking boards, history statistics) is computed from the full history and
 * is the same for every viewer. Within one Worker isolate it is computed once per stored revision and reused by
 * every member's request until the next moment those results could change on the clock, or `maxAge` at most.
 * Only the read route opts in, keyed by the revision it loaded from storage; viewer-specific parts (draft
 * visibility, permissions, fees) are always computed per request. A cold isolate simply computes again.
 * Outside a running activity the clock moments below are the only ones these results depend on, so they are kept up to
 * `maxAge` (the same five minutes as the conditional-read validators); while an activity runs, at most `liveMaxAge`. */
const maxAge=5*60000,liveMaxAge=15000,limit=16;
/** Madrid midnight at the start of the month after `now` (summer and winter offsets included). */
function nextMonthStart(now:number){
 const [year,mon]=month(now).split('-').map(Number);
 return madridEpoch((mon===12?year+1:year)+'-'+String(mon===12?1:mon+1).padStart(2,'0')+'-01T00:00');
}
const entries=new Map<string,{from:number;expires:number;value:unknown}>();

/** The earliest future time at which a history-only result could change without a write. */
export function sharedViewValidUntil(s:Pick<State,'events'|'matches'|'attendance'>&Partial<Pick<State,'treasureOrders'>>,now:number){
 let expires=now+(s.events.some(e=>e.deletedAt===undefined&&e.start<=now&&now<e.end)?liveMaxAge:maxAge);
 const boundary=(at:number|null|undefined)=>{if(typeof at==='number'&&Number.isFinite(at)&&at>now&&at<expires)expires=at};
 boundary(nextQuarterStart(month(now)));
 boundary(nextMonthStart(now));
 for(const e of s.events){boundary(e.start);boundary(e.end);boundary(e.signupDeadline);boundary(e.cancelDeadline);boundary(awardVotingClosesAt(e))}
 for(const m of s.matches){boundary(m.start);boundary(m.end);if(m.end!==null&&Number.isFinite(m.end))boundary(inactivityDeadline(m.end))}
 for(const a of s.attendance){boundary(a.start);boundary(a.end)}
 // Boards and lists carry 化名符 names (lib/domain/alias.ts): they expire with the name.
 if(s.treasureOrders)boundary(nextAliasEnd({treasureOrders:s.treasureOrders},now));
 return expires;
}

export function sharedClubValue<T>(key:string,now:number,validUntil:()=>number,compute:()=>T):T{
 const hit=entries.get(key);
 if(hit&&hit.from<=now&&now<hit.expires)return hit.value as T;
 const value=compute();
 entries.delete(key);entries.set(key,{from:now,expires:validUntil(),value});
 while(entries.size>limit)entries.delete(entries.keys().next().value!);
 return value;
}

/** The 修为 ledger of an unchanged stored revision (the maintenance coin reconciliation). */
/** Keyed by the history version when the state has one (lib/history-key.ts): a 首领战 save leaves it alone. */
const historyOrRevision=(s:State)=>historyKeyOf(s)??String(s.revision);
export function sharedRealmLedger(s:State,now:number){return sharedClubValue('coin-ledger|'+historyOrRevision(s),now,()=>sharedViewValidUntil(s,now),()=>realmLedger(s,now))}

/** Same effect as mergeStrengthRating once the migration marker is set (it returns null): the clock-driven 修为
 * refresh of every player and the rating change list, computed once per revision and validity window. */
function strengthResult(state:State,now:number){
 return sharedClubValue('strength|'+historyOrRevision(state),now,()=>sharedViewValidUntil(state,now),()=>{
  // replayRating only mutates players and replaces ratingChanges. Do not clone/parse the entire
  // club (especially audits and old derived history) to get an independent replay.
  const work={players:state.players.map(p=>({...p})),matches:state.matches,events:state.events,accounts:state.accounts,audits:state.audits,ratingChanges:[] as State['ratingChanges']};
  replayRating(work,now);
  return {players:new Map(work.players.map(p=>[p.id,{rating:p.rating,ratedGames:p.ratedGames}])),changes:work.ratingChanges};
 });
}
export function refreshStrength(state:State,now:number){
 const result=strengthResult(state,now);
 for(const p of state.players){const r=result.players.get(p.id);if(r){p.rating=r.rating;p.ratedGames=r.ratedGames}}
 state.ratingChanges=result.changes.map(change=>({...change}));
 return null;
}

let strictArrays=false;
/** Test hook: also freeze the arrays of shared values, so a test fails on any in-place change of a shared list. */
export function freezeSharedArrays(on:boolean){strictArrays=on}
/** Freeze a value and every object it holds; its arrays are marked as shared rows (lib/domain/shared-rows.ts) and
 * frozen only under freezeSharedArrays. A subtree already handled is skipped. Reading each property first also
 * settles lazily decoded fields (lib/store.ts) before they are frozen. */
export function deepFreeze<T>(value:T):T{
 if(value===null||typeof value!=='object'||Object.isFrozen(value))return value;
 if(Array.isArray(value)){
  if(isSharedRows(value))return value;
  markSharedRows(value);for(const item of value)deepFreeze(item);
  return strictArrays?Object.freeze(value):value;
 }
 for(const key of Object.keys(value))deepFreeze((value as Record<string,unknown>)[key]);
 return Object.freeze(value);
}
/** A value deepFreeze handled: a frozen object, or a list marked or frozen by it, whose content never changes. Only deepFreeze
 * freezes or marks values in this code, so it is safe to cache what is derived from such a value by its identity. */
export function isSharedValue(value:unknown):value is object{
 return value!==null&&typeof value==='object'&&(Array.isArray(value)?isSharedRows(value):Object.isFrozen(value));
}
/** States shared between requests (lib/club-maintenance.ts): the clock window in which they stay exact, and values derived
 * from them alone. Weakly held, so they go when the state is evicted. */
const sharedStates=new WeakMap<object,{from:number;until:number;derived:Map<string,unknown>}>();
/** Until when a maintained state stays exactly what a fresh load and maintenance pass would give, and every view built
 * from it what a fresh projection would give: the next clock boundary of the history-only results or of any viewer's
 * conditional read (an administrator's covers every activity). Never later than those windows allow. */
const everyone:Account={id:'',email:'',role:'admin',playerId:''};
export function sharedStateUntil(s:State,now:number){return Math.min(sharedViewValidUntil(s,now),clubViewValidUntil(s,everyone,now))}
/** Mark a maintained state as shared by every request of its revision from `from` until `until`: it is deep-frozen
 * (deepFreeze), so a caller that tried to change a row would fail loudly instead of leaking into another member's view. */
export function shareState<T extends object>(state:T,from:number,until:number):T{
 deepFreeze(state);sharedStates.set(state,{from,until,derived:new Map()});return state;
}
/** A value computed from a shared state and the clock alone, once per state while its window lasts; undefined when
 * `state` is not shared or `now` is outside its window (the caller then computes as usual). The result is deep-frozen. */
export function sharedStateValue<T>(state:object,key:string,now:number,compute:()=>T):T|undefined{
 const shared=sharedStates.get(state);
 if(!shared||now<shared.from||now>=shared.until)return undefined;
 if(!shared.derived.has(key))shared.derived.set(key,deepFreeze(compute()));
 return shared.derived.get(key) as T;
}

/** Test hook: forget every shared result. */
export function clearSharedClubValues(){entries.clear()}
