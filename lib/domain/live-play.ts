import {matchingStopped} from './matching-participation';
import {awaitingArrival,clearFilledPointsWaiting,pointsSession} from './points-attendance';
import {cancelPendingScheduling,plannedPlayStarted} from './scheduling';
import {z} from 'zod';
import {parseDomainCommand} from './command-contract';
import {liveActivityAvailable,liveAvailabilityTime} from './live-window';
import {bookingAllowsPlayer,registrationSpans} from './booking-signups';
import {fixedPartnerTeams} from './fixed-partners';
import {lockSplits,lockedPartners,pickFour} from './locked-pairs';
import {apartOf,keepApart} from './apart-pairs';
import {duelFour,schedulableDuels} from './duels';
import {balanceCost,compareBalance,compareLiveDoublesBalance,compareLiveDoublesPriority,newbieExposure} from './match-balance';
import {doublesTypeMismatch,genderMismatches} from './gender-balance';
import {matchHistory} from './match-history';
import {authorizeEventAction,canManageEvent,canRecordScore} from './permissions';
import {isClubOwner} from './ownership';
import {canEnableEventRanking} from './event-ranking';
import {decorateMatch} from './play';
import {markRanked} from './all-ranked';
import {eventPairingOdds,hasMustWish,newbieGuestHostPairs,oddsDraw,oddsRandom} from './pairing-odds';
import {eventFormat,courtPlayers,isPractice} from './match-format';
import {fail,month,type State,type Event,type Account,type Match,type LivePlay} from './types';

const id=z.string().min(1).max(100);
const schemas={
 liveStart:z.object({eventId:id}),livePause:z.object({eventId:id,paused:z.boolean()}),
 livePreference:z.object({eventId:id,playerId:id,avoidConsecutive:z.boolean()}),
 liveReady:z.object({eventId:id,playerId:id}),
 liveNext:z.object({eventId:id,courtId:id,allowSame:z.boolean().optional()}),
};
const playing=(m:Match)=>m.status==='playing';
const physical=(s:Pick<State,'bookings'>,e:Event,courtId:string)=>{
 const b=s.bookings.find(b=>b.id===courtId);return JSON.stringify([b?.venue??e.venue,b?.name??courtId]);
};
export function liveAppearances(s:Pick<State,'matches'>,eventId:string,playerId:string){
 return s.matches.filter(m=>m.eventId===eventId&&m.start!==null&&['playing','complete','forfeit'].includes(m.status)&&[...m.a,...m.b].includes(playerId)&&(!m.noShow?.length||m.noShow.includes(playerId))).length;
}
export function livePresentIds(s:Pick<State,'players'|'registrations'|'bookings'|'attendance'>,e:Event,now:number){
 const at=liveAvailabilityTime(e,now);
 const enabled=new Set(s.players.filter(p=>p.enabled&&!e.noShowHold?.includes(p.id)&&!matchingStopped(e,p.id)).map(p=>p.id));
 return s.registrations.filter(r=>r.eventId===e.id&&r.status==='confirmed'&&!awaitingArrival(e,r.playerId)&&enabled.has(r.playerId)&&
  registrationSpans(s as State,e,r).some(span=>span.start<=at&&(span.end??e.end)>at)&&
  !s.attendance.some(at=>at.eventId===e.id&&at.playerId===r.playerId&&at.state==='paused'&&at.end===null))
  .sort((a,b)=>a.sequence-b.sequence||a.playerId.localeCompare(b.playerId)).map(r=>r.playerId);
}
/** Only a voluntary break (the do-not-play-consecutively preference) keeps a player off. Retired automatic breaks
 * (`win-limit`, `two-wins`) may remain in stored data and are ignored. */
export function liveResting(e:Event,playerId:string,venue?:string){
 return !!e.livePlay?.rest.some(rest=>rest.reason===undefined&&rest.playerId===playerId&&(!venue||rest.venue===venue));
}
const winners=(m:Match)=>m.status==='complete'&&m.scoreA!==null&&m.scoreB!==null&&m.scoreA!==m.scoreB?(m.scoreA>m.scoreB?m.a:m.b):[];
/** Each player's current run of live wins in a row, whatever their partners or courts; a loss resets it. */
export function liveWinStreaks(s:Pick<State,'matches'|'rounds'>,e:Event){
 const rounds=new Set(s.rounds.filter(r=>r.eventId===e.id&&r.live).map(r=>r.id));
 const runs=new Map<string,number>();
 const games=s.matches.filter(m=>m.eventId===e.id&&rounds.has(m.roundId)&&m.start!==null&&['complete','forfeit'].includes(m.status)).sort((a,b)=>(a.end??a.start!)-(b.end??b.start!)||a.start!-b.start!);
 for(const m of games){const won=new Set(winners(m));for(const id of [...m.a,...m.b])runs.set(id,won.has(id)?(runs.get(id)??0)+1:0)}
 return runs;
}
/** Turns live play on without starting a game: the organiser's 开始实时排场 then fills the free courts, while the clock
 * at the activity's start only turns it on, so each court waits for 开始组队 (docs/LIVE_PLAY.md). */
export function enableLivePlay(s:State,e:Event){
 cancelPendingScheduling(s,e.id);
 e.schedulingMode='live';
 const config=configuration(e);config.enabled=true;config.paused=false;e.playMode='balanced';
}
function configuration(e:Event):LivePlay{
 return e.livePlay??={enabled:false,paused:false,preferences:[],completions:[],rest:[]};
}
/** 连打上限 (docs/LIVE_PLAY.md): at most this many live games in a row while others can take the place. */
export const maxLiveStraight=2;
/** Whether a player's latest `count` live games of this activity were played straight, each starting with no game of
 * the activity started without them since the one before ended, and no game has started without them since the last. */
export function playedStraight(s:Pick<State,'matches'>,eventId:string,playerId:string,count:number){
 const all=s.matches.filter(m=>m.eventId===eventId&&m.start!==null&&['playing','complete','forfeit'].includes(m.status));
 const mine=all.filter(m=>[...m.a,...m.b].includes(playerId)&&(!m.noShow?.length||m.noShow.includes(playerId))).sort((a,b)=>b.start!-a.start!);
 if(mine.length<count||mine[0].status==='playing')return false;
 const restedBetween=(from:number,to:number)=>all.some(m=>m.start!>=from&&m.start!<to&&![...m.a,...m.b].includes(playerId));
 if(restedBetween(mine[0].end??mine[0].start!,Infinity))return false;
 for(let i=0;i+1<count;i++)if(restedBetween(mine[i+1].end??mine[i+1].start!,mine[i].start!))return false;
 return true;
}
/** splits: the team splits allowed by hidden pairing odds (lib/domain/pairing-odds.ts); all three when omitted. */
function pair(s:State,e:Event,ids:string[],history:ReturnType<typeof matchHistory>,rating:(id:string)=>number,female:(id:string)=>boolean,splits?:string[][][]){
 const size=eventFormat(e)==='singles'?1:2;
 const compare=size===2?compareLiveDoublesBalance:compareBalance;
 const cost=(order:string[])=>{
  const a=order.slice(0,size),b=order.slice(size);
  const mean=(t:string[])=>t.reduce((n,id)=>n+rating(id),0)/size;
  return balanceCost([Math.abs(mean(a)-mean(b))],history.variety(a,b),size===2?genderMismatches(s,a,b,rating):0,history.rematches(a,b),size===2?history.cohorts(order):0,size===2?history.partnerPenalty(a,b):0,0,0,0,size===2?history.liveMixedRepeats(a,b):0,doublesTypeMismatch(a,b,female),newbieExposure(order,rating,female),history.together(order));
 };
 const [first,...others]=splits?splits.map(split=>split.flat()):size===2?[ids,[ids[0],ids[2],ids[1],ids[3]],[ids[0],ids[3],ids[1],ids[2]]]:[ids];
 let best=first,bestCost=cost(first);
 for(const candidate of others){
  const next=cost(candidate);if(compare(next,bestCost)<0){best=candidate;bestCost=next}
 }
 return {a:best.slice(0,size),b:best.slice(size),cost:bestCost};
}

/** Every live game starts on an explicit request, the first one on a court included: 开始组队 on one court (liveNext) or
 * the organiser's 开始实时排场 / 安排空闲场地 for every free court (liveStart), or a no-show replacement. Nothing starts a game
 * on its own: not the activity's start, a court slot opening, an arrival or a score (docs/LIVE_PLAY.md; a member's bounty
 * offer stays open until their first game starts, docs/BOUNTIES.md). Everyone leaves the court after
 * each game and the next four come from a queue (docs/LIVE_PLAY.md): waiting players before the just-finished ones,
 * longest wait first, then fewer games; then the existing pairing algorithm splits them into teams. Attendance/court
 * times constrain availability internally; no duration is guessed. Returns the started matches. */
export function fillLiveCourts(s:State,e:Event,now:number,next:{courtId?:string;allowSame?:boolean}){
 const started:Match[]=[],apart=apartOf(s);
 const config=e.livePlay;
 // Only an explicit action can create overtime matches; clock maintenance must
 // never restart an old activity just because its participants remain signed up.
 if(e.tournament||isPractice(e)||!config?.enabled||config.paused||!liveActivityAvailable(e,now)||now<e.start)return started;
 const at=liveAvailabilityTime(e,now);
 // A manual request (liveNext for one court, or the organiser starting live play for every free court) also fills
 // courts that have already had a game.
 const target=next?.courtId?physical(s,e,next.courtId):null,manual=!!next;
 const present=livePresentIds(s,e,now),busy=new Set(s.matches.filter(playing).flatMap(m=>[...m.a,...m.b]));
 const courts=s.bookings.filter(b=>b.eventId===e.id&&!b.extra&&b.start<=at&&b.end>at)
  .sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
 const handled=new Set<string>();
 // 锁组 (lib/domain/locked-pairs.ts): fair turns first; two locked players who are both free and due play together, as
 // one team. When only one of them starts a game here, the other does not start on another court in the same call.
 const doubles=eventFormat(e)==='doubles',released=new Set<string>();
 const women=new Set(s.players.filter(p=>(p.profile?.gender??p.guestGender)==='female').map(p=>p.id));
 const female=(id:string)=>women.has(id);
 const history=matchHistory(s,e.id,true,female),ratings=new Map(s.players.map(p=>[p.id,p.rating]));
 const rating=(id:string)=>ratings.get(id)??1000;
 const counts=new Map<string,number>(),lastTurns=new Map<string,number>();
 for(const m of s.matches)if(m.eventId===e.id&&m.start!==null)for(const id of [...m.a,...m.b]){
  lastTurns.set(id,Math.max(lastTurns.get(id)??0,m.start));
  if(['playing','complete','forfeit'].includes(m.status)&&(!m.noShow?.length||m.noShow.includes(id)))counts.set(id,(counts.get(id)??0)+1);
 }
 const appearances=(id:string)=>counts.get(id)??0;
 // Games owed: each live game started while a player was present gives them their share (players per court divided by
 // everyone present then, from the round's eligible list), minus the games they played. Late arrivals and early
 // leavers are compared by this, not by raw games played, which would let a late arrival jump the queue all evening.
 const share=new Map<string,number>(),size=courtPlayers(e);
 const compare=size===4?compareLiveDoublesBalance:compareBalance;
 for(const r of s.rounds)if(r.eventId===e.id&&r.live&&r.eligible.length)for(const id of r.eligible)share.set(id,(share.get(id)??0)+size/r.eligible.length);
 const owed=(id:string)=>(share.get(id)??0)-appearances(id);
 // Someone who has not played yet has waited since they arrived, not since the activity started.
 const arrived=new Map(present.map(id=>{const r=s.registrations.find(r=>r.eventId===e.id&&r.playerId===id&&r.status==='confirmed');const span=r?registrationSpans(s,e,r).find(span=>span.start<=at&&(span.end??e.end)>at):undefined;return [id,Math.max(e.start,span?.start??e.start)] as const}));
 const last=(id:string)=>lastTurns.get(id)??arrived.get(id)??0;
 // The game each player last played in, to keep a whole game from coming back on court as one block.
 const lastGame=new Map<string,string>(),lastStart=new Map<string,number>();
 for(const m of s.matches)if(m.eventId===e.id&&m.start!==null&&['playing','complete','forfeit'].includes(m.status))for(const id of [...m.a,...m.b])if(m.start>=(lastStart.get(id)??-1)){lastStart.set(id,m.start);lastGame.set(id,m.id)}
 // The bench is a queue: whoever has waited longest since their last game goes first, then fewer games. This keeps
 // both the games played and the longest wait about even (docs/LIVE_PLAY.md).
 const fairOrder=(a:string,b:string)=>last(a)-last(b)||owed(b)-owed(a)||present.indexOf(a)-present.indexOf(b)||a.localeCompare(b);
 // Games started since each player's last game; it grows as this call starts games too.
 const waits=new Map<string,number>();
 for(const m of s.matches)if(m.eventId===e.id&&m.start!==null&&['playing','complete','forfeit'].includes(m.status))for(const id of present)if(m.start>last(id))waits.set(id,(waits.get(id)??0)+1);
 const waited=(id:string)=>waits.get(id)??0;
 // Bench players already passed over since their last game.
 const passed=new Set<string>();
 for(const r of s.rounds)if(r.eventId===e.id&&r.live)for(const id of r.livePassed??[])if(r.start>last(id)||!lastTurns.has(id)&&r.start>=last(id))passed.add(id);
 const previousByCourt=new Map<string,Match>();
 for(const m of s.matches)if(m.eventId===e.id&&m.start!==null&&!['playing','draft','published'].includes(m.status)){
  const key=physical(s,e,m.courtId),old=previousByCourt.get(key);
  if(!old||(m.end??m.start)>(old.end??old.start!)||((m.end??m.start)===(old.end??old.start!)&&(m.start>old.start!||(m.start===old.start&&m.id.localeCompare(old.id)<0))))previousByCourt.set(key,m);
 }
 for(const court of courts){
  const key=physical(s,e,court.id),venue=court.venue??e.venue;
  if(handled.has(key))continue;handled.add(key);
  if(target!==null&&key!==target)continue;
  if(s.matches.some(m=>m.eventId===e.id&&playing(m)&&physical(s,e,m.courtId)===key))continue;
  // Waiting players get the next turn before this court's just-finished players, even when the latter have fewer
  // games or started their previous game earlier. Derive this from stored matches so pause/resume and concurrent
  // retries keep the same order.
  const previous=previousByCourt.get(key);
  if(previous&&!manual)continue;
  const justFinished=new Set(previous?[...previous.a,...previous.b]:[]);
  const order=(a:string,b:string)=>Number(justFinished.has(a))-Number(justFinished.has(b))||fairOrder(a,b);
  // For strength, variety and rematches the pairing may swap in a candidate whose wait differs by at most one game and
  // who has not played more, so nobody is passed over for more than about one extra game or plays ahead of others.
  const sameTurn=(a:string,b:string)=>justFinished.has(a)===justFinished.has(b)&&Math.abs(waited(a)-waited(b))<=1&&owed(b)>=owed(a)-.5;
  // The order is a preference, not an eligibility lock. When short, any available player can fill the court,
  // including the ones who have just finished.
  const ready=present.filter(id=>!busy.has(id)&&!liveResting(e,id,venue)&&bookingAllowsPlayer(s,e.id,court.id,id,at,at+1)).sort(order);
  const allowed=released.size?ready.filter(id=>!released.has(id)):ready;
  // 连打上限 (the club, November 2026): whoever played their last two games straight, with no game started without them
  // since, rests this one whenever the others can fill the court (for fixed partners: two whole teams).
  // A 锁组 rests together, so the two keep coming back on court as a pair.
  const straight=(id:string)=>playedStraight(s,e.id,id,maxLiveStraight),lockedTo=doubles?lockedPartners(e,allowed):new Map<string,string>();
  // 不同场 (lib/domain/apart-pairs.ts): the queue keeps at most one of a kept-apart pair, so whoever is picked or swapped
  // in from it never shares a game with the other; the later, less due one waits for another court or game.
  const rested=keepApart(allowed.filter(id=>!straight(id)&&!(lockedTo.has(id)&&straight(lockedTo.get(id)!))),apart);
  const fixedTeams=eventFormat(e)==='doubles'&&e.pointsChoice?.selectedMode==='fixed'?(e.pointsChoice.teams??[]):undefined;
  const enough=fixedTeams?fixedTeams.filter(team=>team.length===2&&team.every(id=>rested.includes(id))).length>=2:rested.length>=courtPlayers(e);
  const pool=enough?rested:keepApart(allowed,apart);
  const locks=doubles?lockedPartners(e,pool):new Map<string,string>();
  // Swaps for strength, variety or broken blocks keep the queue: nobody left on the bench may have waited more than one
  // game longer than a waiting player chosen, and someone already passed over once since their last game is not passed
  // over again. Pairwise swaps within one game could otherwise chain, across games too, and skip one player again and
  // again (docs/LIVE_PLAY.md).
  const lowestWait=(ids:string[])=>Math.min(Infinity,...ids.filter(id=>!justFinished.has(id)).map(waited));
  const fairCut=(ids:string[])=>{
   const lowest=lowestWait(ids);if(lowest===Infinity)return true;
   return pool.every(id=>ids.includes(id)||justFinished.has(id)||waited(id)<=lowest+(passed.has(id)?0:1));
  };
  let teams:{a:string[];b:string[]}|undefined,duelTeams:{a:string[];b:string[]}|undefined;
  const duelPick=()=>{const first=locks.size?pickFour(pool,locks,sameTurn)!:pool.slice(0,4),four=duelFour(pool,first,schedulableDuels(s,e,locks),sameTurn);return four?{a:four.slice(0,2),b:four.slice(2)}:undefined};
  if(eventFormat(e)==='doubles'&&e.pointsChoice?.selectedMode==='fixed'){
   const fixed=e.pointsChoice.teams??fixedPartnerTeams(s,e);e.pointsChoice.teams=fixed;
   const candidates=fixed.filter(team=>team.length===2&&team.every(id=>pool.includes(id)))
    .sort((a,b)=>Number(a.some(id=>justFinished.has(id)))-Number(b.some(id=>justFinished.has(id)))||Math.max(...a.map(last))-Math.max(...b.map(last))||order(a[0],b[0]));
   if(candidates.length>=2){
    let chosen=candidates.slice(0,2);
    const cost=(ts:string[][])=>{
     const [a,b]=ts;
     const gap=Math.abs(a.reduce((sum,id)=>sum+rating(id),0)-b.reduce((sum,id)=>sum+rating(id),0))/2;
     return balanceCost([gap],history.variety(a,b,0),genderMismatches(s,a,b,rating),history.rematches(a,b),history.cohorts(ts.flat()),0,0,0,0,history.liveMixedRepeats(a,b),doublesTypeMismatch(a,b,female),newbieExposure(ts.flat(),rating,female),history.together(ts.flat()));
    };
    let bestCost=cost(chosen);
    for(let pass=0;pass<2;pass++)for(let i=0;i<2;i++)for(const candidate of candidates.slice(0,16)){
     if(chosen.includes(candidate)||chosen[i].some((id,j)=>!sameTurn(id,candidate[j])))continue;
     const next=[...chosen];next[i]=candidate;const nextCost=cost(next);
     if(compare(nextCost,bestCost)<0){chosen=next;bestCost=nextCost}
    }
    // Two teams that came off one game together would only play each other again: bring in another team, first one
    // that would not get ahead in games, then the best balance.
    const from=(team:string[])=>lastGame.get(team[0]);
    if(from(chosen[0])&&from(chosen[0])===from(chosen[1])){
     let best:string[][]|undefined,bestAhead=Infinity,bestOptionCost:ReturnType<typeof cost>|undefined;
     for(let i=0;i<2;i++)for(const candidate of candidates.slice(0,16)){
      if(chosen.includes(candidate)||from(candidate)===from(chosen[0]))continue;
      const option=[...chosen];option[i]=candidate;
      const ahead=Math.max(0,Math.round(Math.min(...chosen[i].map(owed))-Math.min(...candidate.map(owed)))),optionCost=cost(option);
      if(!best||ahead<bestAhead||(ahead===bestAhead&&compare(optionCost,bestOptionCost!)<0)){best=option;bestAhead=ahead;bestOptionCost=optionCost}
     }
     if(best)chosen=best;
    }
    teams={a:chosen[0],b:chosen[1]};
   }
  }else if(doubles&&pool.length>=4&&(duelTeams=duelPick())){
   // 天机战帖 (lib/domain/duels.ts): an accepted duel's four, brought together within the turn margin of 锁组, play it.
   teams=duelTeams;
  }else if(pool.length>=courtPlayers(e)){
   const first=locks.size?pickFour(pool,locks,sameTurn)!:pool.slice(0,courtPlayers(e));
   let chosen=pair(s,e,first,history,rating,female,lockSplits(first,locks));
   // Swaps leave locked players alone, so a pair is neither split nor half brought in.
   for(let pass=0;pass<2;pass++)for(let i=0;i<courtPlayers(e);i++)for(const candidate of pool.slice(0,16)){
    const ids=[...chosen.a,...chosen.b],replaced=ids[i];if(ids.includes(candidate)||locks.has(replaced)||locks.has(candidate)||!sameTurn(replaced,candidate))continue;
    ids[i]=candidate;if(!fairCut(ids))continue;const next=pair(s,e,ids,history,rating,female,lockSplits(ids,locks));
    if(compare(next.cost,chosen.cost)<0)chosen=next;
   }
   // 实力碾压 (docs/LIVE_PLAY.md): when no fair swap avoids a gap above CRUSH_GAP, the queue gives way by one more game:
   // a candidate who waited up to two games less (instead of one) may come in, and the bench may wait one game longer
   // than usual. Only a swap that makes the crush smaller is taken; game counts stay as even as before.
   if(chosen.cost.crush>0){
    const looseTurn=(a:string,b:string)=>justFinished.has(a)===justFinished.has(b)&&Math.abs(waited(a)-waited(b))<=2&&owed(b)>=owed(a)-1.5;
    const looseCut=(ids:string[])=>{const lowest=lowestWait(ids);return lowest===Infinity||pool.every(id=>ids.includes(id)||justFinished.has(id)||waited(id)<=lowest+(passed.has(id)?1:2))};
    for(let pass=0;pass<2&&chosen.cost.crush>0;pass++)for(let i=0;i<courtPlayers(e);i++)for(const candidate of pool.slice(0,16)){
     const ids=[...chosen.a,...chosen.b],replaced=ids[i];if(ids.includes(candidate)||locks.has(replaced)||locks.has(candidate)||!looseTurn(replaced,candidate))continue;
     ids[i]=candidate;if(!looseCut(ids))continue;const next=pair(s,e,ids,history,rating,female,lockSplits(ids,locks));
     if(next.cost.mismatches<=chosen.cost.mismatches&&next.cost.crush<chosen.cost.crush)chosen=next;
    }
   }
   // Everyone leaves after each game, so a whole game could come back on court as one block and the same people
   // would only swap partners. Break up three or four from one earlier game by bringing in others (just-finished
   // players included): first those who would not get ahead in games, then the best balance.
   if(eventFormat(e)==='doubles')for(let round=0;round<2;round++){
    const ids=[...chosen.a,...chosen.b],tally=new Map<string,number>();
    for(const id of ids){const game=lastGame.get(id);if(game)tally.set(game,(tally.get(game)??0)+1)}
    const block=[...tally].find(([,n])=>n>=3)?.[0];if(!block)break;
    // Prefer options that keep the queue fair, then those that do not put anyone ahead in games, then balance.
    let best:ReturnType<typeof pair>|undefined,bestAhead=Infinity,bestUnfair=true;
    for(let i=0;i<ids.length;i++)if(lastGame.get(ids[i])===block)for(const candidate of pool.slice(0,16)){
     if(ids.includes(candidate)||lastGame.get(candidate)===block||locks.has(ids[i])||locks.has(candidate))continue;
     const option=[...ids];option[i]=candidate;
     const split=pair(s,e,option,history,rating,female,lockSplits(option,locks)),ahead=Math.max(0,Math.round(owed(ids[i])-owed(candidate))),unfair=!fairCut(option);
     // Gender protection and no 实力碾压 come first (the club, November 2026), then a fair queue, games, balance.
     const guard=(c:typeof split.cost)=>[c.mismatches,c.crush] as const,[gm,gc]=guard(split.cost),[bm,bc]=best?guard(best.cost):[Infinity,Infinity];
     if(!best||(gm!==bm?gm<bm:gc!==bc?gc<bc:unfair!==bestUnfair?!unfair:ahead!==bestAhead?ahead<bestAhead:compare(split.cost,best.cost)<0)){best=split;bestAhead=ahead;bestUnfair=unfair}
    }
    // Breaking the block never adds a gender mismatch or a 实力碾压: then the block stays.
    if(!best||best.cost.mismatches>chosen.cost.mismatches||best.cost.mismatches===chosen.cost.mismatches&&best.cost.crush>chosen.cost.crush)break;chosen=best;
   }
   // 萌新来宾 and their host get an extra chance to be partners when few newbies are present (newbieGuestHostPairs).
   const odds=eventFormat(e)==='doubles'?eventPairingOdds(s,e.id):undefined,together=eventFormat(e)==='doubles'?newbieGuestHostPairs(s,present,rating,now):[];
   if(odds||together.length){
    // 锁组 in these four are kept: the draw only chooses among the splits that keep them together.
    const four=[...chosen.a,...chosen.b],draw=oddsDraw(odds,four,oddsRandom(Math.floor(now/1000)+started.length*7919+[...court.id].reduce((n,c)=>n*31+c.charCodeAt(0)|0,0)),lockSplits(four,locks),together),drawn=pair(s,e,four,history,rating,female,draw.splits);
    // A rule at 0% or 100% always holds (hasMustWish). Any other draw respects protection, balance, doubles category
    // and rotation, and gives way when it would make them worse. A drawn 萌新来宾 pair only keeps gender protection.
    if(hasMustWish(odds,four)||draw.boosted&&drawn.cost.mismatches<=chosen.cost.mismatches||compareLiveDoublesPriority(drawn.cost,chosen.cost)<=0)chosen=drawn;
   }
   teams={a:chosen.a,b:chosen.b};
  }
  if(!teams)continue;
  const participants=[...teams.a,...teams.b];
  for(const id of participants){const other=locks.get(id);if(other!==undefined&&!participants.includes(other))released.add(other)}
  if(eventFormat(e)==='singles'&&previous&&target!==null&&!next?.allowSame&&participants.every(id=>justFinished.has(id)))fail('409: 场下暂时没有可换的人，请等待其他球友或选择继续原班人马');
  participants.forEach(id=>busy.add(id));
  const sequence=1+s.matches.filter(m=>m.eventId===e.id&&m.start!==null&&m.status!=='cancelled'&&physical(s,e,m.courtId)===key).length;
  const roundId=crypto.randomUUID();
  const lowest=lowestWait(participants),skipped=pool.filter(id=>!participants.includes(id)&&!justFinished.has(id)&&waited(id)>lowest);
  skipped.forEach(id=>passed.add(id));
  s.rounds.push({id:roundId,eventId:e.id,start:now,duration:0,status:'playing',eligible:[...present],rest:present.filter(id=>!participants.includes(id)&&!busy.has(id)),seed:sequence,live:true,liveSequence:sequence,...(skipped.length?{livePassed:skipped}:{})});
  const match:Match={...teams,id:crypto.randomUUID(),eventId:e.id,roundId,courtId:court.id,status:'playing',start:now,end:null,scoreA:null,scoreB:null,monthly:true,elo:true,locked:false,enteredBy:null,games:[]};
  decorateMatch(s,e,match);markRanked(match,e);s.matches.push(match);history.add(match);started.push(match);
  for(const id of participants){counts.set(id,appearances(id)+1);lastTurns.set(id,now);waits.set(id,0);lastGame.set(id,match.id)}
  for(const id of present)if(!participants.includes(id))waits.set(id,waited(id)+1);
  clearFilledPointsWaiting(s,e);
  const season=month(now);if(!s.seasons.some(p=>p.id===season))s.seasons.push({id:season,rules:{...s.settings.rules},version:1});
 }
 return started;
}

/** A requested break lasts until a later-started match at the same venue finishes.
 * With insufficient substitutes the court waits; nobody is forced to play. */
export function finishLiveMatch(s:State,e:Event,m:Match,now:number){
 if(!e.livePlay?.enabled)return;
 const config=e.livePlay,venue=s.bookings.find(b=>b.id===m.courtId)?.venue??e.venue;
 let completion=config.completions.find(c=>c.venue===venue);
 if(!completion){completion={venue,count:0};config.completions.push(completion)}completion.count++;
 config.rest=config.rest.filter(rest=>rest.reason===undefined&&(rest.venue!==venue||m.start===null||m.start<rest.after));
 for(const playerId of [...m.a,...m.b])if(config.preferences.some(p=>p.playerId===playerId&&p.avoidConsecutive)){
  config.rest=config.rest.filter(p=>p.playerId!==playerId||p.venue!==venue);config.rest.push({playerId,venue,after:m.end??now});
 }
}

export async function applyLivePlay(s:State,a:Account,action:string,input:unknown,now:number){
 const command=parseDomainCommand(schemas,action,input);if(!command)return false;
 const p=command.payload;
 const e=s.events.find(e=>e.id===p.eventId&&e.deletedAt===undefined)??fail('活动不存在或已删除');
 if(!liveActivityAvailable(e,now))fail('活动未开放、已取消或已手动提前结束，不能使用实时排场');
 if(e.tournament)fail('赛事请使用对战表安排比赛');
 if(isPractice(e))fail('练球活动不生成比赛或积分');
 const manager=canManageEvent(a,e)||canEnableEventRanking(s,a,e);
 if(command.action==='liveNext'){
  // Like score entry: anyone signed up for the activity, its organiser or an administrator.
  if(!manager&&!canRecordScore(s,a,e))fail('403: 只有本活动已接龙的球友、创建者或副宗主可以开始组队');
  // After the scheduled end only the organisers may start overtime games (docs/LIVE_PLAY.md).
  if(now>=e.end&&!manager&&a.simulationTester!==true&&!isClubOwner(s,a))fail('403: 活动已结束，只有宗主、副宗主、长老或活动创建者可以加时开新局');
  if(!e.livePlay?.enabled||e.livePlay.paused||now<e.start)fail('实时排场未开启、已暂停或活动尚未开始');
  // The first games start together with 开始比赛 (pointsPlay) or the organiser's 开始实时排场; until then no court starts alone.
  if(!plannedPlayStarted(s,e))fail('请先点「开始比赛」，各片场同时开打第一局');
  const started=fillLiveCourts(s,e,now,{courtId:command.payload.courtId,allowSame:command.payload.allowSame});
  if(!started.length)fail('这片场地正在比赛，或可上场的人数不足，暂时无法组队');
  s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action,reason:'录分后开始组队',changes:{eventId:e.id,courtId:command.payload.courtId,matchIds:started.map(m=>m.id)}});
  return true;
 }
 if(command.action==='liveStart'||command.action==='livePause'){
  authorizeEventAction(s,a,command.action,p);
  if(!manager)fail('403: 只有活动创建者或副宗主可以开始或暂停排场');
 }else{
  const p=command.payload;
  const player=s.players.find(player=>player.id===p.playerId);
  if(!player||!s.registrations.some(r=>r.eventId===e.id&&r.playerId===player.id&&r.status==='confirmed'))fail('只有正式接龙球友可以调整轮休');
  if(!manager&&player.id!==a.playerId&&player.ownerId!==a.id)fail('403: 只能调整自己或代报名朋友的轮休');
 }
 if(action==='liveStart'&&now<e.start)fail('请在活动进行时开始实时排场');
 const config=configuration(e);
 if(command.action==='liveStart'){
  enableLivePlay(s,e);
  // The organiser's 开始实时排场 is a start too: it counts as 开始比赛 for this activity.
  e.pointsSession??=pointsSession();e.pointsSession.startedAt??=now;e.pointsSession.playStartedAt??=now;
 }else if(command.action==='livePause')config.paused=command.payload.paused;
 else if(command.action==='livePreference'){
  const p=command.payload;
  config.preferences=config.preferences.filter(pref=>pref.playerId!==p.playerId);
  config.preferences.push({playerId:p.playerId,avoidConsecutive:p.avoidConsecutive});
  if(!p.avoidConsecutive)config.rest=config.rest.filter(rest=>rest.playerId!==p.playerId);
 }else config.rest=config.rest.filter(rest=>rest.playerId!==command.payload.playerId);
 if(command.action==='liveStart')fillLiveCourts(s,e,now,{allowSame:true});
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action,reason:action==='livePreference'?'调整连续上场意愿':action==='liveReady'?'轮休后准备上场':'实时公平排场',changes:p});
 return true;
}
