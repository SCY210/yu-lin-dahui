import {achievementCatalog,achievementTargets,achievementParticipationDays,type AchievementMetric,type AchievementSummary} from '../achievement-catalog';
import {validTeams} from './match-format';
import {winner} from './social';
import type {State,Match} from './types';

/** A rout is a won game where the opponents score at most this; a deuce game is won after 20-all. A comeback is a win
 * right after this many losses in a row. Court time counts at most 90 minutes per match. */
const routMaxScore=10,deuceScore=20,comebackLosses=3,maxCourtMinutes=90;
const dateFormatter=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'});

function validResult(m:Match,now:number){
 return m.status==='complete'&&m.start!==null&&m.end!==null&&
  Number.isFinite(m.start)&&Number.isFinite(m.end)&&m.start>=0&&m.start<=m.end&&m.end<=now&&
  m.scoreA!==null&&m.scoreB!==null&&Number.isFinite(m.scoreA)&&Number.isFinite(m.scoreB)&&
  m.scoreA>=0&&m.scoreB>=0&&m.scoreA!==m.scoreB&&Array.isArray(m.a)&&Array.isArray(m.b)&&validTeams(m);
}

/** Derive lifetime achievements from authorized, completed facts in one pass.
 * No new tables or client-supplied award writes. Corrected/voided facts recalculate. */
export function achievementSnapshot(s:State,now=Date.now()):Record<string,AchievementSummary>{
 const eventIds=new Set(s.events.map(e=>e.id)),players=new Set(s.players.map(p=>p.id));
 const totals=new Map<string,{metrics:Record<AchievementMetric,number>;streak:number;losses:number;courtMinutes:number;dayWins:Map<string,number>;partners:Set<string>;opponents:Set<string>;days:Set<string>;dayAt:number[];partnerWins:Map<string,number>;bestPartnerId?:string;summary:AchievementSummary}>();
 for(const p of s.players)totals.set(p.id,{
  metrics:{matches:0,wins:0,bestStreak:0,partners:0,threeGameWins:0,opponentsBeaten:0,matchDays:0,partnerWins:0,routWins:0,deuceWins:0,comebacks:0,bestDayWins:0,courtHours:0,emptyDraws:0},streak:0,losses:0,courtMinutes:0,dayWins:new Map(),partners:new Set(),opponents:new Set(),days:new Set(),dayAt:[],partnerWins:new Map(),
  summary:{unlockedCount:0,totalLevels:0,matchDays:0,progress:Object.fromEntries(achievementCatalog.map(a=>[a.id,{current:0,unlockedAt:null,level:0,levelUnlockedAt:[null,null,null,null,null]}])) as AchievementSummary['progress']},
 });
 const seen=new Set<string>();
 const matches=s.matches.filter(m=>eventIds.has(m.eventId)&&validResult(m,now)).sort((a,b)=>a.end!-b.end!||a.id.localeCompare(b.id));
 for(const m of matches){
  if(seen.has(m.id))continue;seen.add(m.id);
  const winning=winner(m);
  const day=dateFormatter.format(m.end!),games=m.games?.length?m.games:[{a:m.scoreA!,b:m.scoreB!}],minutes=Math.min(maxCourtMinutes,(m.end!-m.start!)/60000);
  for(const side of ['a','b'] as const)for(const id of m[side]){
   const row=totals.get(id);if(!row)continue;
   row.metrics.matches++;
   if(!row.days.has(day)){row.days.add(day);row.dayAt.push(m.end!)}row.metrics.matchDays=row.days.size;
   row.courtMinutes+=minutes;row.metrics.courtHours=Math.floor(row.courtMinutes/60);
   // Game-level feats: every game this side won by a rout or after 20-all, in a won or lost match alike.
   for(const g of games){const mine=side==='a'?g.a:g.b,theirs=side==='a'?g.b:g.a;if(mine>theirs){if(theirs<=routMaxScore)row.metrics.routWins++;if(theirs>=deuceScore)row.metrics.deuceWins++}}
   row.summary.matchDays=row.days.size;
   for(const partner of m[side])if(partner!==id&&players.has(partner))row.partners.add(partner);
   row.metrics.partners=row.partners.size;
   if(side===winning){
    row.metrics.wins++;row.streak++;row.metrics.bestStreak=Math.max(row.metrics.bestStreak,row.streak);
    if(row.losses>=comebackLosses)row.metrics.comebacks++;row.losses=0;
    const dayWins=(row.dayWins.get(day)??0)+1;row.dayWins.set(day,dayWins);row.metrics.bestDayWins=Math.max(row.metrics.bestDayWins,dayWins);
    for(const opponent of m[side==='a'?'b':'a'])if(players.has(opponent))row.opponents.add(opponent);
    row.metrics.opponentsBeaten=row.opponents.size;
    for(const partner of m[side])if(partner!==id&&players.has(partner)){
     const wins=(row.partnerWins.get(partner)??0)+1;row.partnerWins.set(partner,wins);
     if(wins>row.metrics.partnerWins){row.metrics.partnerWins=wins;row.bestPartnerId=partner}
    }
    if(m.games?.length===3)row.metrics.threeGameWins++;
   }else{row.streak=0;row.losses++}
   for(const a of achievementCatalog){
    if(a.metric==='emptyDraws')continue;const progress=row.summary.progress[a.id];progress.current=row.metrics[a.metric];
    if(a.metric==='partnerWins'&&row.bestPartnerId)progress.partnerId=row.bestPartnerId;
    for(const [index,target]of achievementTargets[a.id].entries())if(progress.levelUnlockedAt[index]===null&&progress.current>=target&&row.metrics.matchDays>=achievementParticipationDays[a.id][index]){
     progress.levelUnlockedAt[index]=m.end;progress.level++;row.summary.totalLevels++;
     if(index===0){progress.unlockedAt=m.end;row.summary.unlockedCount++}
    }
   }
  }
 }
 // 多谢惠顾 comes from blind-box draws, not matches: a stage dates from the later of its N-th 空空如也 and the match that
 // reached its play-day count. Draws made before frameEmpty was kept still count from the latest frameDraws.
 for(const p of s.players){
  const row=totals.get(p.id);if(!row)continue;
  const at=[...new Set([...(p.frameEmpty?.at??[]),...(p.frameDraws??[]).filter(d=>d.tier==='none').map(d=>d.at)])].filter(t=>Number.isFinite(t)&&t<=now).sort((x,y)=>x-y);
  const count=Math.max(at.length,p.frameEmpty?.count??0);
  for(const a of achievementCatalog)if(a.metric==='emptyDraws'){
   const progress=row.summary.progress[a.id];progress.current=row.metrics.emptyDraws=count;
   for(const [index,target]of achievementTargets[a.id].entries()){
    const days=achievementParticipationDays[a.id][index];
    if(count<target||at.length<target||row.dayAt.length<days)break;
    const when=Math.max(at[target-1],row.dayAt[days-1]);
    progress.levelUnlockedAt[index]=when;progress.level++;row.summary.totalLevels++;
    if(index===0){progress.unlockedAt=when;row.summary.unlockedCount++}
   }
  }
 }
 return Object.fromEntries([...totals].map(([id,row])=>[id,row.summary]));
}
