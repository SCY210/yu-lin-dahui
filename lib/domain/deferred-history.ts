import type {State} from './types';

/** 历史按需 (docs/PERFORMANCE_BUDGET.md): how long an ended activity's rounds and matches stay in the full club view. */
export const historyWindowDays=30;
const day=24*3600e3;

/** The first moment of the window, at a UTC day boundary, so every read of one day leaves out the same activities. */
export function historyCutoff(now:number){return Math.floor(now/day)*day-historyWindowDays*day}

export type DeferredHistory={eventIds:string[];matches:State['matches'];rounds:State['rounds']};

/**
 * The full view keeps rounds and matches only for activities that ended within the window. Older activities' are read
 * when one is opened (its activity scope has them all). Matches still to be scored or in play, and those a challenge
 * refers to, always stay, with their rounds, so score reminders and challenges keep working.
 * Returns what to send and which activities left something out (the page waits for their scoped read).
 */
export function deferHistory(s:Pick<State,'events'|'matches'|'rounds'|'challenges'>,now:number):DeferredHistory{
 const cutoff=historyCutoff(now),old=new Set(s.events.filter(e=>e.end<cutoff&&e.status!=='draft').map(e=>e.id));
 if(!old.size)return {eventIds:[],matches:s.matches,rounds:s.rounds};
 const referenced=new Set(s.challenges.flatMap(c=>c.matchId?[c.sourceMatchId,c.matchId]:[c.sourceMatchId]));
 const left=new Set<string>();
 const matches=s.matches.filter(m=>{
  const keep=!old.has(m.eventId)||(m.status!=='complete'&&m.status!=='cancelled')||referenced.has(m.id);
  if(!keep)left.add(m.eventId);
  return keep;
 });
 const keptRounds=new Set(matches.map(m=>m.roundId));
 const rounds=s.rounds.filter(r=>{
  const keep=!old.has(r.eventId)||keptRounds.has(r.id);
  if(!keep)left.add(r.eventId);
  return keep;
 });
 return {eventIds:[...left].sort(),matches,rounds};
}
