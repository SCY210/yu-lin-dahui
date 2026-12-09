import type {State} from './domain/types';
import {nextAliasEnd} from './domain/alias';
import {month} from './domain/types';
import {awardVotingClosesAt} from './domain/activity-voting';
import {inactivityDeadline,realmLedger} from './domain/realm-rating';
import {replayRating} from './domain/ranking';
import {nextQuarterStart} from './ranking-quarter';
import {madridEpoch} from './time-planning';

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
export function sharedRealmLedger(s:State,now:number){return sharedClubValue('coin-ledger|'+s.revision,now,()=>sharedViewValidUntil(s,now),()=>realmLedger(s,now))}

/** Same effect as mergeStrengthRating once the migration marker is set (it returns null): the clock-driven 修为
 * refresh of every player and the rating change list, computed once per revision and validity window. */
function strengthResult(state:State,now:number){
 return sharedClubValue('strength|'+state.revision,now,()=>sharedViewValidUntil(state,now),()=>{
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

/** Test hook: forget every shared result. */
export function clearSharedClubValues(){entries.clear()}
