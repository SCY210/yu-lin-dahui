import {changesOnlyMemberData} from './club-write-scope';
import {apply} from './domain/commands';
import {env} from 'cloudflare:workers';
import {petsFrozen} from './pet-freeze';
import {activateAutomaticCoins,reconcileAutomaticCoins} from './domain/automatic-coins';
import {coinRewardStart} from './coin-reward-clock';
import {grantPetDeputyGift,grantFeiyueDeputyGift} from './domain/pet-deputy-gift';
import {grantHostRaidTeam} from './domain/pet-host-raid-team';
import {refundPuniSealTraining} from './domain/pet-puni-migration';
import {grantPetLaunchGifts} from './domain/pet-launch-gifts';
import {migratePetLevelCurve} from './domain/pet-level-curve';
import {splitPetCoins} from './domain/pet-coin-split';
import {migratePetLevelBaseline} from './domain/pet-level-baseline';
import {fixPetLevelInflation} from './domain/pet-level-inflation';
import {settlePetSlots} from './domain/pet-storage';
import {settlePetSupport} from './domain/pet-support';
import {autoCarry,storageClock} from './domain/pets';
import {advancePetRaid} from './domain/pet-raid';
import {advancePetCup} from './domain/pet-cup';
import {startDuePointsSessions} from './domain/points-auto-start';
import {deleteUnplayedPlanned} from './domain/planned-cleanup';
import {enableAllRanked} from './domain/all-ranked';
import {enableRoleRankedEvents} from './domain/event-ranking';
import {enableEloRealms} from './domain/realm-rating';
import {enableSignedRanking} from './domain/signed-ranking';
import {mergeStrengthRating,strengthAlgorithm} from './domain/ranking';
import {refreshStrength,shareState,sharedRealmLedger,sharedStateUntil} from './club-view-shared';
import {fail,month} from './domain/types';
import {loadWithRestore,readClubSnapshot,save,raw} from './store';
import {forgetHistoryKey} from './history-key';
import type {State} from './domain/types';
import {enableDefaultAttendance} from './domain/attendance';
import {ensureClubOwner,clubOwnerId} from './domain/ownership';
import {runRequestedEventDateRepair,requestedEventDateRepair} from './requested-event-date-repair';
import {runRequestedThursdaySplit,requestedThursdaySplit} from './requested-thursday-split';
import {archiveAudits,archiveStatement} from './audit-archive';

// 只记住“无需入账”的结论。账本对象的有效期由 sharedHistoryValidUntil 控制，
// 在活动结束、比赛结束等时刻自动失效。版本和游标还必须同时相同，包括绕过 save 的改动。
const checkedRewards=new WeakMap<object,{revision:number;cursor:number}>();

/** One maintenance pass over a freshly decoded state: saves what changed. `quiet` is true when nothing had to be saved,
 * so the state is exactly the stored revision plus the clock-driven 修为 refresh. Returns null when a concurrent writer
 * won and another attempt may follow. */
async function maintain(state:State,restore:()=>State,now:number,retry:boolean,cursor?:number,verified?:{from:number;until:number}):Promise<{state:State;quiet:boolean}|null>{
 let snapshot:State|null=null;const previous=()=>snapshot??=restore();
 const ownershipChanged=ensureClubOwner(state),attendanceChanged=enableDefaultAttendance(state,now),rankingChanged=enableSignedRanking(state,now),allRankedChanged=enableAllRanked(state,now),rankedEventsChanged=enableRoleRankedEvents(state,now),realmMigration=enableEloRealms(state,now);
 // While nothing has changed yet, this state is exactly the stored revision, so the clock-driven 修为 refresh and the
 // coin ledger can be shared between requests of the same revision (lib/club-view-shared.ts).
 // 灵宠搬到寻灵以后（lib/pet-freeze.ts）这里不再跑任何灵宠结算，灵宠资料只读。
 // 旧灵宠资料删掉以后（lib/domain/old-bonuses.ts），就算开关不在了也不能再跑：那些一次性迁移会把它们当新的重做一遍。
 const frozen=!!state.settings.oldBonuses||await petsFrozen();
 let slotsChanged=false;
 if(!frozen)for(const p of state.players)if(p.pets&&settlePetSlots(p.pets,storageClock(state,p,now)))slotsChanged=true;
 const launchGiftsChanged=!frozen&&grantPetLaunchGifts(state,now),deputyGiftChanged=!frozen&&[grantPetDeputyGift(state,now),grantFeiyueDeputyGift(state,now),grantHostRaidTeam(state,now)].some(Boolean),levelCurveChanged=!frozen&&migratePetLevelCurve(state,now),levelBaselineChanged=!frozen&&[migratePetLevelBaseline(state,now),fixPetLevelInflation(state,now)].some(Boolean),carryChanged=!frozen&&[slotsChanged,autoCarry(state,now),advancePetRaid(state,now),advancePetCup(state,now)].some(Boolean);
 const puniTrainingChanged=!frozen&&refundPuniSealTraining(state,now);
 const coinSplitChanged=!frozen&&splitPetCoins(state,now);
 const supportChanged=!frozen&&settlePetSupport(state,now);
 // old 灵宠, 机缘阁 and 灵环 audit records move out of the state, a few hundred at a time (lib/audit-archive.ts)
 const archived=archiveAudits(state,now);
 const quiet=!coinSplitChanged&&!supportChanged&&!archived&&!puniTrainingChanged&&!deputyGiftChanged&&!launchGiftsChanged&&!levelCurveChanged&&!levelBaselineChanged&&!carryChanged&&!ownershipChanged&&!attendanceChanged&&!rankingChanged&&!allRankedChanged&&!rankedEventsChanged&&!realmMigration;
 // A changed state is no longer what was stored: its history-only results key by revision again (lib/history-key.ts).
 if(!quiet)forgetHistoryKey(state);
 const strengthMerge=quiet&&state.settings.initialized&&state.settings.strengthVersion===strengthAlgorithm?refreshStrength(state,now):mergeStrengthRating(state,now);
 const pointsStarted=await startDuePointsSessions(state,now,apply);
 const unplayedDeleted=deleteUnplayedPlanned(state,now);
 const coinPolicyStarted=activateAutomaticCoins(state,coinRewardStart(env.CF_VERSION_METADATA?.timestamp,now));
 const ledger=quiet&&!strengthMerge&&!pointsStarted&&!unplayedDeleted.length&&!coinPolicyStarted?sharedRealmLedger(state,now):undefined;
 const checked=ledger&&checkedRewards.get(ledger);
 const unchanged=cursor!==undefined&&checked?.cursor===cursor&&checked.revision===state.revision;
 // 只有本次维护也没有改动、且仍在原时钟窗口内才采信提交时的核对。
 const justChecked=ledger&&verified&&verified.from<=now&&now<verified.until;
 const coinRewardsChanged=!unchanged&&!justChecked&&reconcileAutomaticCoins(state,now,ledger);
 if(!unchanged&&!coinRewardsChanged&&ledger&&cursor!==undefined)checkedRewards.set(ledger,{revision:state.revision,cursor});
 if(quiet&&!unplayedDeleted.length&&!coinPolicyStarted&&!coinRewardsChanged&&!pointsStarted&&!strengthMerge)return {state,quiet:true};
 if(unplayedDeleted.length)state.audits.push({id:crypto.randomUUID(),at:now,actor:'system:planned-cleanup',action:'deleteUnplayedPlanned',reason:'活动结束，删除未开打也未录分的预排对局',changes:{matchIds:unplayedDeleted}});
 if(ownershipChanged)state.audits.push({id:crypto.randomUUID(),at:now,actor:'system:club-owner',action:'protectClubOwner',reason:'为已验证的网站所有者启用宗主最高权限保护',changes:{accountId:clubOwnerId(state)}});
 if(attendanceChanged)state.audits.push({id:crypto.randomUUID(),at:now,actor:'system:default-attendance',action:'enableDefaultAttendance',reason:'正式报名默认参加，移除签到操作'});
 if(realmMigration)state.audits.push({id:crypto.randomUUID(),at:now,actor:'system:elo-realms',action:'enableEloRealms',reason:'累计成长规则停用，境界改由修为（Elo，每人从1000起）决定；按全部已有比赛记录从头回算，季度与年度榜积分改为修为变化之和',changes:realmMigration});
 if(strengthMerge)state.audits.push({id:crypto.randomUUID(),at:now,actor:'system:strength-merge',action:'mergeStrengthRating',reason:'分组实力统一为修为：自动分组、搭档模式和让分建议改用与显示相同的修为分数（双打和单打都计入）',changes:strengthMerge});
 if(rankingChanged)state.audits.push({id:crypto.randomUUID(),at:now,actor:'system:signed-ranking',action:'enableSignedRanking',reason:'启用胜局加分、负局扣分与负积分；只更新默认规则和本月赛季，境界与实力分不变',changes:{period:month(now),rulesBefore:previous().settings.rules,rulesAfter:state.settings.rules,seasonsBefore:previous().seasons,seasonsAfter:state.seasons}});
 forgetHistoryKey(state);
 try{await save(state,'club-maintenance:'+crypto.randomUUID(),previous(),[],archived?[archiveStatement(archived)]:[]);return {state,quiet:false}}catch(error){
  if(retry&&String(error).includes('UNIQUE constraint failed: commits'))return null;
  throw error;
 }
}

/** The read-only club state of the latest revision, shared by every GET of this isolate. It is deep-frozen and served
 * only inside the clock window in which a fresh maintenance pass would still change nothing (sharedStateUntil). Only
 * one is held: requests always read the newest revision, and a state already handed out stays with its requests. */
const sharedStates=new Map<number,{cursor:number;from:number;until:number;state:State}>(),sharedLimit=1;
const pendingStates=new Map<string,Promise<State|null>>();
function sharedEntry(revision:number,cursor:number,now:number){const hit=sharedStates.get(revision);return hit&&hit.cursor===cursor&&hit.from<=now&&now<hit.until?hit.state:null}
/** The maintained state of the latest revision, decoded and maintained once per isolate and revision instead of once
 * per request. Returns null when this request must take the ordinary path (a write happened or another one won). */
async function sharedClubState():Promise<State|null>{
 const {revision,cursor,checked,restore,forMaintenance}=await readClubSnapshot();
 // 通知积分等直接写入只推进游标，相同 revision 也可能是另一份快照。
 const key=revision+'.'+cursor;
 const now=Date.now(),hit=sharedEntry(revision,cursor,now);
 if(hit)return hit;
 // Requests arriving together after a write wait for one pass instead of each decoding and maintaining the club.
 const running=pendingStates.get(key);
 if(running){const state=await running.catch(()=>null);return state&&sharedEntry(revision,cursor,Date.now())===state?state:null}
 const job=(async()=>{
  const result=await maintain(forMaintenance(),restore,now,true,cursor,checked);
  // 非共享结果必须完全可写，不能把冻结的历史行交给调用方修改。
  if(!result?.quiet)return result?structuredClone(result.state):null;
  const state=result.state,until=sharedStateUntil(state,now);
  if(until<=now)return structuredClone(state);
  shareState(state,now,until);
  sharedStates.delete(revision);sharedStates.set(revision,{cursor,from:now,until,state});
  while(sharedStates.size>sharedLimit)sharedStates.delete(sharedStates.keys().next().value!);
  return state;
 })();
 pendingStates.set(key,job);
 try{return await job}finally{pendingStates.delete(key)}
}

/** Upgrade current activities once; completed historical attendance stays intact. `shared` (incremental GET reads
 * only) may return a deep-frozen state shared with other requests of the same revision: callers must not modify it. */
export async function loadClubState(options:{incremental?:boolean;shared?:boolean}={}){
 const keys=[requestedEventDateRepair.key,requestedThursdaySplit.key];
 const done=new Set((await raw().prepare('SELECT key FROM commits WHERE key IN (?,?)').bind(...keys).all<{key:string}>()).results.map(row=>row.key));
 // Keep pending jobs ordered; completed jobs share one indexed lookup.
 if(!done.has(requestedEventDateRepair.key))await runRequestedEventDateRepair();
 if(!done.has(requestedThursdaySplit.key))await runRequestedThursdaySplit();
 if(options.shared&&options.incremental){const state=await sharedClubState();if(state)return state}
 for(let attempt=0;attempt<4;attempt++){
  // The untouched snapshot is only needed when something changes; rebuild it from the fetched rows on demand.
  const {state,restore}=await loadWithRestore(options),result=await maintain(state,restore,Date.now(),attempt<3);
  if(result)return result.state;
 }
 fail('409: 活动数据正在更新，请稍后重试');
}

/** A write's starting point (lib/club-write.ts): the latest maintained state to change, and the untouched snapshot
 * save() compares it with. When this isolate holds the shared state of the latest revision (the warm ClubReader nearly
 * always does), that read-only state is the snapshot and the write changes a copy, so the club is not read and decoded
 * again; otherwise the state is read as before and the snapshot is a copy. */
export async function loadClubStateForWrite(action?:string,payload?:unknown):Promise<{state:State;previous:State}>{
 const state=await loadClubState({incremental:true,shared:true});
 // 光顾只改球友。进行中的首领战可能同时结算，需允许改设置、球友，追加审计和流水，
 // 并照常校正自动奖励。每张表有独立的列表，历史行沿用只读引用，save 可跳过相同行。
 // 常规首次录分可能自动推进、重排或补排本活动。赛事首次录分仍走完整副本。
 // 每次重试都重新查当前状态；校验、授权、对阵和旧比分检查留给 apply 原样执行。
 const matchId=action==='score'&&payload&&typeof payload==='object'&&'matchId' in payload?payload.matchId:undefined;
 const index=typeof matchId==='string'?state.matches.findIndex(m=>m.id===matchId):-1;
 const target=state.matches[index];
 const correction=target?.status==='complete'?target:undefined;
 const activity=target&&!correction?state.events.find(e=>e.id===target.eventId):undefined;
 const first=activity&&!activity.tournament&&(target.status==='playing'||target.status==='published')?activity:undefined;
 // 同一活动的报名和候补需要一起修改，其他活动仍可用于检查时段冲突。
 const signup=action==='register'||action==='cancel'||action==='courtRegister'||action==='courtCancel';
 const eventId=signup&&payload&&typeof payload==='object'
  ?action==='register'||action==='cancel'?('eventId' in payload?payload.eventId:undefined)
   :'bookingId' in payload?state.bookings.find(b=>b.id===payload.bookingId)?.eventId:undefined
  :undefined;
 const signupEvent=typeof eventId==='string'?state.events.find(e=>e.id===eventId):undefined;
 if((changesOnlyMemberData(action)||correction||first||signupEvent)&&Object.isFrozen(state)){
  const mutable=structuredClone({settings:state.settings,players:state.players});
  const copy={...state};
  for(const key of Object.keys(state) as (keyof State)[]){
   const value=state[key];
   if(Array.isArray(value)&&key!=='players')Object.assign(copy,{[key]:value.slice()});
  }
  // 录分走逐行校正，未变的奖励明细可与原快照共享。光顾仍保留完整可写明细。
  if(action==='petVisit')copy.treasureRewardClaims=structuredClone(state.treasureRewardClaims);
  if(signupEvent){
   for(const [i,r] of copy.registrations.entries())if(r.eventId===signupEvent.id)copy.registrations[i]=structuredClone(r);
   for(const [i,r] of copy.attendance.entries())if(r.eventId===signupEvent.id)copy.attendance[i]=structuredClone(r);
  }else if(first){
   // 其他活动仍留在列表里参与占场和人员冲突检查。时段切换可改变本活动任何未开局的对阵。
   copy.events[copy.events.indexOf(first)]=structuredClone(first);
   for(const [i,r] of copy.rounds.entries())if(r.eventId===first.id)copy.rounds[i]=structuredClone(r);
   for(const [i,m] of copy.matches.entries())if(m.eventId===first.id)copy.matches[i]=structuredClone(m);
  }else if(correction){
   const round=copy.rounds.findIndex(r=>r.id===correction.roundId);
   if(round>=0)copy.rounds[round]=structuredClone(copy.rounds[round]);
   copy.matches[index]=structuredClone(correction);
  }
  return {state:{...copy,...mutable},previous:state};
 }
 return Object.isFrozen(state)?{state:structuredClone(state),previous:state}:{state,previous:structuredClone(state)};
}

/** Test hooks: the revisions held, and forgetting every shared maintained state. */
export function sharedClubStateRevisions(){return [...sharedStates.keys()]}
export function clearSharedClubStates(){sharedStates.clear();pendingStates.clear()}
