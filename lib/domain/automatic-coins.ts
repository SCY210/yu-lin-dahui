import {attendanceForEvent} from './attendance';
import {awaitingArrival} from './points-attendance';
import {guestIds} from './guests';
import {clubOwnerId} from './ownership';
import {gameFacts} from './game-facts';
import {realmLedger,type RealmLedger} from './realm-rating';
import {gamePoints,visitSeasonWins,seasonGameScope} from './season-points';
import {seasonGamePointsFactor} from './game-points';
import {appendTreasureLedger,automaticRewardPool,sumCoinAmounts} from './treasure-ledger';
import {eventRankingEnabled} from './event-ranking';
import {bountyOutcome} from './bounties';
import {battleMarks,carriedAt,madridWeek,markOf,petCarriers,petCompanionCoins,petTailwindPerEvent,petTigerMargin,petTurtleGames,petWeeklyLimit,talentAt} from './pet-buffs';
import {battleSpirit} from './pet-battle-rules';
import {petPlayCutoff} from './pet-activity-shared';
import type {RatedGame} from './realm-rating';
import {fail,type Event,type State,type TreasureRewardClaim} from './types';

export const participationCoins=5;
/** Attending this many points matches in a row earns attendanceStreakCoins; the count then starts again. */
export const attendanceStreakLength=4;
export const defaultAttendanceStreakCoins=20;
export const attendanceStreakCoins=(s:Pick<State,'settings'>)=>s.settings.attendanceStreakCoins??defaultAttendanceStreakCoins;
const automaticKinds=new Set(['automatic_reward','automatic_correction']);

/** Explicit rollout boundary, persisted atomically with the first reconciliation.
 * Freeze historical IDs too: changing their dates later must never backfill them. */
export function activateAutomaticCoins(s:State,now:number){
 if(s.settings.automaticCoins)return false;
 if(!Number.isSafeInteger(now)||now<0)fail('羽币奖励启用时间无效');
 s.settings.automaticCoins={version:'win-points-v1',activatedAt:now,excludedEventIds:s.events.filter(e=>e.end<=now||e.status==='ended').map(e=>e.id).sort()};
 return true;
}

function total(values:number[]){return sumCoinAmounts(values,'羽币奖励账本异常，请联系宗主')}
function desiredTotal(s:State,playerId:string){return total((s.treasureRewardClaims??[]).filter(r=>r.playerId===playerId).map(r=>r.amount))}
function creditedTotal(s:State,playerId:string){return total(s.treasureLedger.filter(r=>r.playerId===playerId&&automaticKinds.has(r.kind)).map(r=>r.delta))}
/** Outstanding overpayment never becomes a negative spendable wallet. New automatic
 * entitlements offset it before any additional coins are credited. */
export function pendingAutomaticCorrection(s:State,playerId:string){return Math.max(0,creditedTotal(s,playerId)-desiredTotal(s,playerId))}

function endedRewardEvent(e:Event,activatedAt:number,excluded:Set<string>,now:number){
 return !excluded.has(e.id)&&e.status!=='cancelled'&&e.status!=='draft'&&Number.isFinite(e.end)&&e.end>activatedAt&&e.end<=now;
}
/** Lookups for participation, built once per reconciliation instead of scanning every signup, match and derived
 * attendance per activity and player. Same answers: the first signup row wins, as with Array.find. */
type ParticipationIndex={signups:Map<string,string[]>;registrations:Map<string,State['registrations'][number]>;played:Set<string>;attendance:Map<string,ReturnType<typeof attendanceForEvent>>};
const pair=(eventId:string,playerId:string)=>eventId+'\u0000'+playerId;
function participationIndex(s:State,now:number,members:Set<string>):ParticipationIndex{
 const signups=new Map<string,string[]>(),order=new Map([...members].map((id,i)=>[id,i]));
 const registrations=new Map<string,State['registrations'][number]>();
 for(const r of s.registrations){
  const key=pair(r.eventId,r.playerId);
  if(registrations.has(key))continue;
  registrations.set(key,r);
  if(!members.has(r.playerId))continue;
  const list=signups.get(r.eventId)??[];list.push(r.playerId);signups.set(r.eventId,list);
 }
 // 保留原来按账号的发奖顺序，同一人重复报名只看第一条。
 for(const list of signups.values())list.sort((a,b)=>order.get(a)!-order.get(b)!);
 const played=new Set<string>();
 for(const m of s.matches)if(m.end!==null&&m.end<=now&&gameFacts(m).length>0)for(const id of [...m.a,...m.b])played.add(pair(m.eventId,id));
 return {signups,registrations,played,attendance:new Map()};
}
function participation(s:State,e:Event,playerId:string,now:number,index:ParticipationIndex){
 const registration=index.registrations.get(pair(e.id,playerId));
 if(!registration)return false;
 // A real played result can establish arrival even after a missing-player report,
 // waitlist promotion or an organiser correcting the signup afterwards.
 if(index.played.has(pair(e.id,playerId)))return true;
 if(e.noShowHold?.includes(playerId)||awaitingArrival(e,playerId))return false;
 if(registration.status==='waitlist')return false;
 let attendance=index.attendance.get(e.id);if(!attendance){attendance=attendanceForEvent(s,e);index.attendance.set(e.id,attendance)}
 return attendance.some(a=>a.playerId===playerId&&Math.min(a.end??e.end,e.end,now)>Math.max(a.start,e.start));
}

/** Build current entitlements from the same rated-game iterator as the board.
 * Owner grants, losses and attendance/notification/MVP points are never sources. */
function rewardEntitlements(s:State,now:number,ledger?:RealmLedger){
 const policy=s.settings.automaticCoins;if(!policy)return [];
 const excluded=new Set(policy.excludedEventIds),prior=new Map<string,number>();
 for(const row of s.treasureRewardClaims??[])prior.set(row.id,row.amount);
 const events=new Map(s.events.filter(e=>endedRewardEvent(e,policy.activatedAt,excluded,now)).map(e=>[e.id,e]));
 // Account disabling does not cancel genuine attendance or an earned entitlement.
 const guests=guestIds(s),ids=new Set(s.players.map(p=>p.id));
 const members=new Set(s.accounts.map(a=>a.playerId).filter(id=>ids.has(id)&&!guests.has(id)));
 const claims:TreasureRewardClaim[]=[],index=participationIndex(s,now,members);
 for(const e of events.values())for(const playerId of index.signups.get(e.id)??[])if(participation(s,e,playerId,now,index)){
  const id=JSON.stringify(['participation',e.id,playerId]);
  if(e.deletedAt===undefined||prior.has(id))claims.push({id,eventId:e.id,playerId,source:'participation',amount:participationCoins,updated:now});
 }
 claims.push(...attendanceStreakClaims(s,now,events,index,prior));
 const rated=ledger??realmLedger(s,now);
 // A completed bounty pays the coins frozen when it was accepted (lib/domain/bounties.ts).
 for(const e of events.values())for(const b of e.bounties??[])if(b.coins>0&&members.has(b.playerId)&&bountyOutcome(s,e,b,now,id=>rated.byPlayer.get(id)??[])==='completed'){
  const id=JSON.stringify(['bounty',e.id,b.playerId]);
  if(e.deletedAt===undefined||prior.has(id))claims.push({id,eventId:e.id,playerId:b.playerId,source:'bounty',amount:b.coins,updated:now});
 }
 claims.push(...petCoinClaims(s,now,events,members,index,rated,prior));
 // Score the complete history before applying the reward rollout boundary:
 // earlier games establish (or break) a streak but receive no retroactive coins.
 // The canonical scope keeps quarters and singles/doubles streaks independent.
 const matches=new Map(s.matches.map(match=>[match.id,match]));
 visitSeasonWins(rated.games,g=>seasonGameScope(g,matches.get(g.matchId)!),(g,wins)=>{
  const e=events.get(g.eventId);if(!e||!members.has(g.playerId))return;
  const amount=gamePoints(g,wins)*seasonGamePointsFactor(e);if(!(amount>0))return;
  const id=JSON.stringify(['match_win',g.matchId,g.gameIndex,g.playerId]);
  if(e.deletedAt===undefined||prior.has(id))claims.push({id,eventId:g.eventId,playerId:g.playerId,source:'match_win',matchId:g.matchId,gameIndex:g.gameIndex,amount,updated:now});
 });
 return claims;
}

const gameOrder=(a:RatedGame,b:RatedGame)=>a.end-b.end||a.matchId.localeCompare(b.matchId)||a.gameIndex-b.gameIndex;
/** 灵宠加成，只到 petPlayCutoff 为止 (lib/domain/pet-buffs.ts, docs/PETS.md): 陪伴羽币 for taking part with a hatched pet carried when the
 * activity started, and the coin talents of a grown one. Activities are worked out in the order they started, so the
 * weekly limits go to the earliest ones; a limit counts only what was actually paid. Once the 灵宠 records are gone
 * (settings.oldBonuses, lib/domain/old-bonuses.ts) what was paid stands as it is. */
function petCoinClaims(s:State,now:number,events:Map<string,Event>,members:Set<string>,index:ParticipationIndex,rated:RealmLedger,prior:ReadonlyMap<string,number>){
 if(s.settings.oldBonuses)return (s.treasureRewardClaims??[]).filter(row=>row.source==='pet'&&row.amount>0);
 const pets=petCarriers(s.players),claims:TreasureRewardClaim[]=[];if(!pets.size)return claims;
 const weekly=new Map<string,number>(),ordered=[...events.values()].sort((a,b)=>a.start-b.start||a.id.localeCompare(b.id)),marks=battleMarks(s.players,s.matches);
 // 仅在该球友有天赋时，为他按活动建一次索引，避免每场都扫描整份战绩。
 const gamesByPlayer=new Map<string,Map<string,RatedGame[]>>();
 function gamesAt(playerId:string,eventId:string){
  let byEvent=gamesByPlayer.get(playerId);
  if(!byEvent){
   byEvent=Map.groupBy(rated.byPlayer.get(playerId)??[],g=>g.eventId);
   gamesByPlayer.set(playerId,byEvent);
  }
  return (byEvent.get(eventId)??[]).sort(gameOrder);
 }
 // 同场共用马德里周次。只为有每周上限的天赋计算，活动按开场时间排序。
 let weekStart:number|undefined,week=0;
 for(const e of ordered){
  // 打球和灵宠分开以后开始的活动不再有灵宠加成；活动按开场时间排好了，后面的都不用看。之前的照原样算，不会扣回。
  if(e.start>=petPlayCutoff)break;
  for(const [playerId,h] of pets){
  const carried=members.has(playerId)?carriedAt(h,e.start):undefined;if(!carried)continue;
  // 斗法: a pet knocked out sits this activity out; one that won brings 战意 (lib/domain/pet-battle-rules.ts)
  const mark=markOf(marks,playerId,e.id,carried.pet.id);if(mark.wounded)continue;
  const add=(source:string,raw:number)=>{const amount=mark.spirit?Math.ceil(raw*(source==='pet_companion'?battleSpirit.companion:battleSpirit.talent)):raw;const id=JSON.stringify([source,e.id,playerId]);if(amount>0&&(e.deletedAt===undefined||prior.has(id))){claims.push({id,eventId:e.id,playerId,source:'pet',amount,updated:now});return true}return false};
  if(participation(s,e,playerId,now,index))add('pet_companion',petCompanionCoins[carried.stage]);
  const talent=talentAt(h,e.start);if(!talent)continue;
  const games=eventRankingEnabled(e)?gamesAt(playerId,e.id):[];
  const limit=petWeeklyLimit[talent.kind];
  if(limit!==undefined&&weekStart!==e.start){weekStart=e.start;week=madridWeek(e.start)}
  const limitKey=week+'|'+playerId,room=limit===undefined?Infinity:limit-(weekly.get(limitKey)??0);
  let times=0,amount=0;
  if(talent.kind==='dijiang'||talent.kind==='qing'||talent.kind==='wolf'){let run=0;for(const g of games){run=g.won?run+1:0;if(run>=3&&times<petTailwindPerEvent)times++}amount=times*talent.value}
  else if(talent.kind==='feiyue'||talent.kind==='puni'||talent.kind==='bifang'||talent.kind==='fire'||talent.kind==='mink'||talent.kind==='fairy'||talent.kind==='pikachu'||talent.kind==='leopard'){if(room>0&&games.some(g=>g.won)){times=1;amount=talent.value}}
  else if(talent.kind==='fuzhu'||talent.kind==='water'||talent.kind==='pangolin'||talent.kind==='psyduck'||talent.kind==='panda'){if(room>0&&games.some(g=>!g.won)){times=1;amount=talent.value}}
  else if(talent.kind==='dragon'||talent.kind==='baize'){if(room>0&&games.filter(g=>g.won).length>=3){times=1;amount=talent.value}}
  else if(talent.kind==='phoenix'){let losses=0;for(const g of games){if(g.won){if(losses>=2&&times<room)times++;losses=0}else losses++}amount=times*talent.value}
  else if(talent.kind==='qilin'){for(const b of e.bounties??[])if(times<room&&b.playerId===playerId&&b.coins>0&&bountyOutcome(s,e,b,now,id=>rated.byPlayer.get(id)??[])==='completed'){times++;amount+=Math.ceil(b.coins*talent.value/100)}}
  else if(talent.kind==='tiger'){for(const g of games)if(g.won&&g.margin>=petTigerMargin.points&&times<petTigerMargin.perEvent)times++;amount=times*talent.value}
  else if(talent.kind==='turtle'||talent.kind==='arceus'){if(room>0&&games.length>=petTurtleGames){times=1;amount=talent.value}}
  else if(talent.kind==='kun'){if(room>0&&games.some((g,i)=>i>0&&i+1<games.length&&!games[i-1].won&&g.won&&games[i+1].won)){times=1;amount=talent.value}}
  if(add('pet_talent',amount)&&limit!==undefined)weekly.set(limitKey,(weekly.get(limitKey)??0)+times);
  }
 }
 return claims;
}

/** Points matches held (ranked, not tournaments, not cancelled, draft or deleted), in the order they started. */
function heldPointsMatches(s:State,now:number){
 return s.events.filter(e=>e.deletedAt===undefined&&eventRankingEnabled(e)&&!e.tournament&&!['draft','cancelled'].includes(e.status)&&Number.isFinite(e.end)&&e.end<=now)
  .sort((a,b)=>a.start-b.start||a.id.localeCompare(b.id));
}
/** Every attendanceStreakLength points matches in a row that a member attended on time earn coins on the last of them.
 * Missing one, or being reported late in one, starts the count again; singles and doubles count together. The whole
 * history establishes or breaks a run, but only activities inside the reward rollout earn. An awarded run keeps the
 * amount it was awarded with, so changing the setting only affects new runs. */
function attendanceStreakClaims(s:State,now:number,rewardable:Map<string,Event>,index:ParticipationIndex,priorAmounts:Map<string,number>){
 const claims:TreasureRewardClaim[]=[],coins=attendanceStreakCoins(s);
 let runs=new Map<string,number>();
 for(const e of heldPointsMatches(s,now)){
  const late=new Set((e.pointsSession?.attendance??[]).filter(row=>row.late).map(row=>row.playerId));
  // 下一场只继承这场准时参加的人。未报名、缺席和迟到都会断掉连续到场。
  const next=new Map<string,number>();
  for(const playerId of index.signups.get(e.id)??[]){
   if(late.has(playerId)||!participation(s,e,playerId,now,index))continue;
   const run=(runs.get(playerId)??0)+1;
   next.set(playerId,run);
   if(run%attendanceStreakLength||!rewardable.has(e.id))continue;
   const id=JSON.stringify(['attendance_streak',e.id,playerId]),amount=priorAmounts.get(id)||coins;
   if(amount>0)claims.push({id,eventId:e.id,playerId,source:'attendance_streak',amount,updated:now});
  }
  runs=next;
 }
 return claims;
}

/** Caller saves this alongside business changes under the store revision gate.
 * Each source is unique and mutable only as an entitlement; money movements stay
 * append-only. Replaying polling, cron, edits or voids cannot re-award a source. */
/** `ledger`: an already computed realmLedger(s,now) for this exact state, when the caller has one to share. */
export function reconcileAutomaticCoins(s:State,now:number,ledger?:RealmLedger){
 if(!s.settings.automaticCoins)return false;
 const actor=clubOwnerId(s);if(!s.accounts.some(a=>a.id===actor))return false;
 // Persisted source amounts are the reconciliation checkpoint. In particular,
 // existing correction debt must not consume a later independent owner grant
 // or order refund just because maintenance runs again.
 const previousDesired=new Map<string,number>();
 for(const row of s.treasureRewardClaims??[])previousDesired.set(row.playerId,total([previousDesired.get(row.playerId)??0,row.amount]));
 const desired=new Map<string,TreasureRewardClaim>();
 for(const row of rewardEntitlements(s,now,ledger))desired.set(row.id,row);
 s.treasureRewardClaims??=[];
 let changed=false;
 for(const [i,row] of s.treasureRewardClaims.entries()){
  const next=desired.get(row.id);
  if(row.amount!==(next?.amount??0)||next&&row.eventId!==next.eventId){
   // 录分副本可以持有上版冻结的行，真正需要补扣才复制该行。
   const claim=Object.isFrozen(row)?{...row}:row;
   claim.amount=next?.amount??0;
   if(next)claim.eventId=next.eventId;
   claim.updated=now;s.treasureRewardClaims[i]=claim;changed=true;
  }
  desired.delete(row.id);
 }
 if(desired.size){s.treasureRewardClaims.push(...desired.values());changed=true}
 // 每个钱包按原顺序累加，保留半枚羽币和溢出检查。
 const credits=new Map<string,number>(),needs=new Map<string,number>();
 for(const r of s.treasureLedger)if(automaticKinds.has(r.kind))credits.set(r.playerId,total([credits.get(r.playerId)??0,r.delta]));
 // 所有明细都没变时差额必为零。已发流水仍逐笔校验，不能因快路径放过无效金额。
 if(!changed)return false;
 for(const r of s.treasureRewardClaims)needs.set(r.playerId,total([needs.get(r.playerId)??0,r.amount]));
 const players=new Set([...needs.keys(),...credits.keys()]);
 for(const playerId of players){
  const before=previousDesired.get(playerId)??0,change=(needs.get(playerId)??0)-before,pendingBefore=Math.max(0,(credits.get(playerId)??0)-before);
  const delta=change<0?-Math.min(automaticRewardPool(s,playerId),-change):Math.max(0,change-pendingBefore);
  if(!delta)continue;
  const kind=delta>0?'automatic_reward' as const:'automatic_correction' as const;
  const reason=delta>0?'活动结束自动结算：胜局积分、参与、连续到场、悬赏奖励与灵宠加成':'比分或活动记录修正，校正自动奖励';
  appendTreasureLedger(s,{playerId,delta,kind,reason,actor,at:now,requestId:`automatic:${crypto.randomUUID()}`});
  changed=true;
 }
 return changed;
}
