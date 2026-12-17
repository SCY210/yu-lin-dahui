import {awardPetWinCoins} from './pet-win-coins';
import {winWindowOpen} from './pet-win-windows';
import {winWindowsInput} from './pet-window-input';
import {petBattleSpeed} from './pet-speed';
import {limitsOf,hpRate,fightStage,petHp,maxOf} from './pet-health';
import {z} from 'zod';
import {changePetHealGrant,petHealAccess,petHealGrantInput} from './pet-healing';
import {bagPets} from './pet-storage';
import {practiceState,practiceStep,practiceCountdown} from './pet-practice-clock';
import {guestIds,isGuest} from './guests';
import {eventRankingEnabled} from './event-ranking';
import {parseDomainCommand} from './command-contract';
import {appendPetLedger,petCoinBalance} from './treasure-ledger';
import {boostTargets,bestHomePet,countedGames,carriedOwnPet,isHiddenPet,eggPriceOf,pokeEggPriceOf,kunlunEggPriceOf,beastEggPriceOf,xiongshuiEggPriceOf,fruitPriceOf,peachPriceOf,naturePriceOf,quickenPriceOf,gamesOf,holding,member,petDay,petOf} from './pets';
import {activeCapture,captureRules} from './pet-capture-rules';
import {captureView,petCaptureFree,petCaptureSchemas,petCaptureSwitch,petRansom,petRelease,petRope,petWard,rescueOf,revengeOn,ropeOffer} from './pet-capture';
import {madridWeek} from './pet-buffs';
import {petPlayCutoff} from './pet-activity-shared';
import {gainPetAffinity,petInfo,petAffinityOf,petLevelOf,type PetBattleLog,type PetBattleSide,type PetHolding,type PetRecord} from './pet-catalog';
import {pickField} from './pet-fields';
import {botFoe,botLogLimit,botRefreshMs,botRewardsOf,botSeeds,botTierInfo,botTiers,petBotRewardsInput,type PetBotLog} from './pet-bots';
import {fieldView,petFields,petFieldsInput} from './pet-field-settings';
import {defendBusyUntil,guardLineupMax,battleRewardRange,loseFine,type BattleRewards,winnerHp,battleLimitRange,battleLogLimit,battlePotions,battleBuffs,buffMs,buffAheadCap,buffUntil,msToReach,restingUntil,battleRecovery,potionHoldLimit,battleRulesVersion,battleSpirit,fineOf,rewardShare,winCoinsAmount,levelStride,fight,hourShare,recoverLine,recoverShare,guardRecovering,guardRecoveryLine,guardRecoveryShare,sortieShare,stageRank,woundHealAt,woundLine,woundShare,type BattleLimits} from './pet-battle-rules';
import {realmLedger,type RatedGame,type RealmLedger} from './realm-rating';
import {fail,type Account,type Player,type State} from './types';
import {clubOwnerPlayerId,isClubOwner} from './ownership';
import {assertPetBattleEligible,petBattleBan,petBattleBanInput,petBattleBanned,petBattleBanReason} from './pet-battle-ban';
import {petDefenseOf} from './pet-defense';
import {natureOf} from './pet-natures';
import {fightLearning,petSkillView,wisdomPriceOf} from './pet-skills';
import {inDuel} from './pet-duel-store';
import {petDuelView} from './pet-duel';
import {petRaidView} from './pet-raid';
import {petCupView} from './pet-cup';
import {teamFight,teamPlayed,teamRules,teamWinnerHp,teamLeader} from './pet-team-battle';
import {manualFight,manualOpenMs,type ManualMove} from './pet-manual-battle';
import type {DuelState} from './pet-duel-rules';

/** 灵宠斗法 (docs/PET_BATTLE.md): send a pet to fight the pet another member carries. The server fights with a random
 * seed (lib/domain/pet-battle-rules.ts), keeps what is left of both pets' 气血, and records the battle for both sides
 * so either can watch it again. A knock-out (重伤, until 气血 is back at 25%) and a win (战意) count in the owner's next activity; that part is
 * worked out from the records (lib/domain/pet-buffs.ts battleMarks). 羁押 is in lib/domain/pet-capture.ts; a rescue
 * (营救) is a battle against the pet holding one's own, and 报仇 a stronger hit on the captor. */
const id=z.string().min(1).max(80);
const requestId=z.string().uuid();
export const petBotBattleInput=z.object({tier:z.enum(botTiers),petId:id,requestId}).strict();
export const petBattleInput=z.object({targetId:id,petId:id,requestId,/** 团体斗法：派出的 2–3 只，按上场顺序，第一只就是 petId */team:z.array(id).min(2).max(3).optional(),/** 自己出招（2026-12-13）：攻击方在约战房间里一招一招选 */manual:z.literal(true).optional(),/** 营救: the caught pet of one's own to win back. */rescue:id.optional()}).strict();
const potionKind=z.enum(['heal','revive']),price=z.number().int().min(1).max(1000000);
export const petPotionInput=z.object({petId:id,kind:potionKind,expectedPrice:price.optional(),useHeld:z.literal(true).optional(),requestId}).strict().refine(v=>(v.expectedPrice===undefined)!==(v.useHeld===undefined),'请选择服存着的丹药还是现买');
export const petPotionBuyInput=z.object({kind:potionKind,expectedPrice:price,requestId}).strict();
const ownerPrice=z.number().int().min(1).max(100000);
/** 灵果 is optional so an older page that only sends the two potions still works. */
export const petPotionPriceInput=z.object({nature:ownerPrice.optional(),heal:ownerPrice,revive:ownerPrice,fruit:ownerPrice.optional(),egg:ownerPrice.optional(),pokeEgg:ownerPrice.optional(),kunlunEgg:ownerPrice.optional(),xiongshuiEgg:ownerPrice.optional(),beastEgg:ownerPrice.optional(),quicken:ownerPrice.optional(),wisdom:ownerPrice.optional(),peach:ownerPrice.optional(),raidBuff:ownerPrice.optional(),regenBuff:ownerPrice.optional()}).strict();
export const petBuffInput=z.union([
 z.object({kind:z.enum(['raid','regen']),expectedPrice:price,store:z.literal(true).optional(),requestId}).strict(),
 z.object({kind:z.enum(['raid','regen']),useHeld:z.literal(true),requestId}).strict(),
]);
const ranged=([least,most]:readonly [number,number])=>z.number().int().min(least).max(most);
export const petBattleLimitsInput=z.object({sortieCap:ranged(battleLimitRange.sortieCap),sortieEvery:ranged(battleLimitRange.sortieEvery),fullMinutes:ranged(battleLimitRange.fullMinutes),challengedPerDay:ranged(battleLimitRange.challengedPerDay),/** 旧页面不发，沿用原值 */restMinutes:ranged(battleLimitRange.restMinutes).optional()}).strict();
export const petBattleRewardsInput=z.object({knockout:ranged(battleRewardRange.knockout),affinity:ranged(battleRewardRange.affinity),fine:ranged(battleRewardRange.fine),winWindows:winWindowsInput.optional(),
 // 旧页面仍能改其余三项，历史额度值不覆盖新时段。
 dailyWinCap:z.number().int().min(0).max(1_000_000).optional()}).strict();
/** 斗法奖励（宗主设的，或默认）：击倒灵兽币、赢了加的亲密、进攻方输了扣的灵兽币。 */
export function rewardsOf(s:Pick<State,'settings'>):Required<BattleRewards>{
 const set=s.settings.petBattleRewards;
 return {knockout:set?.knockout??battleSpirit.knockout,affinity:set?.affinity??battleSpirit.affinity,fine:set?.fine??loseFine.coins,winWindows:set?.winWindows??[]};
}
export {limitsOf,hpRate,fightStage,petHp} from './pet-health';
export const petReviveAllInput=z.object({}).strict();
/** Everyone (nothing given), one member (playerId) or the members ticked (playerIds, 2026-12-11). */
export const petBattleResetInput=z.object({playerId:z.string().min(1).max(200).optional(),playerIds:z.array(z.string().min(1).max(200)).min(1).max(500).optional()}).strict();
export const petRevivePlayerInput=z.object({playerId:z.string().min(1).max(200)}).strict();
/** 伏魔丹、回元丹 at the prices the owner set, or the defaults. */
export function buffsOf(s:Pick<State,'settings'>){
 const set=s.settings.petPotionPrices;
 return {raid:{...battleBuffs.raid,price:set?.raidBuff??battleBuffs.raid.price},regen:{...battleBuffs.regen,price:set?.regenBuff??battleBuffs.regen.price}};
}
/** Whether 伏魔丹 is on for this member right now: a 首领战 go started now does ×2. */
export const raidBuffOn=(h:PetHolding|undefined,now:number)=>buffUntil(h?.buffs?.raid,now)>now;
/** The potions at the prices the owner set, or the defaults. */
export function potionsOf(s:Pick<State,'settings'>){
 const set=s.settings.petPotionPrices;
 return {heal:{...battlePotions.heal,price:set?.heal??battlePotions.heal.price},revive:{...battlePotions.revive,price:set?.revive??battlePotions.revive.price}};
}
export const petBattleSeenInput=z.object({}).strict();
/** 防守阵容（2026-12-12 宗主）：最多 3 只自己已破壳的灵宠，按守家的先后；空的就是不设，照原来的（带着的那只守家，团体战其余按亲密）。 */
export const petGuardsInput=z.object({petIds:z.array(id).max(guardLineupMax)}).strict();
const schemas={petBotBattle:petBotBattleInput,petBotRefresh:z.object({}).strict(),petBotRewards:petBotRewardsInput,petHeal:z.object({petId:id}).strict(),petHealGrant:petHealGrantInput,petPracticeStart:z.object({}).strict(),petGuards:petGuardsInput,petBattleBan:petBattleBanInput,petBattleReset:petBattleResetInput,petBattle:petBattleInput,petPotion:petPotionInput,petPotionBuy:petPotionBuyInput,petPotionPrice:petPotionPriceInput,petBuff:petBuffInput,petBattleLimits:petBattleLimitsInput,petBattleRewards:petBattleRewardsInput,petReviveAll:petReviveAllInput,petRevivePlayer:petRevivePlayerInput,petBattleSeen:petBattleSeenInput,petFields:petFieldsInput,...petCaptureSchemas};

const day=86400000;
/** 重伤: knocked out and its 气血 (petHp) still below woundShare. Climbing back there by time, games, 灵果 or a 回春丹 ends it;
 * so does a 还魂丹. */
export function isWounded(pet:PetRecord,hp:{hp:number;max:number}){
 return (pet.wounds??[]).some(w=>w.cured===undefined)&&hp.hp<woundLine(hp.max);
}
/** 重伤后休养: its latest 重伤 is from its last fight and its 气血 is not yet back at recoverLine. Others may not challenge it
 * (a 重伤 one included). A fight of its own (setting out once out of 重伤) ends it, as does climbing back to recoverLine. */
export function recovering(pet:PetRecord,hp:{hp:number;max:number}){
 const last=Math.max(...(pet.wounds??[]).map(w=>w.at));
 return Number.isFinite(last)&&last>=(pet.fought??0)&&hp.hp<recoverLine(hp.max);
}
/** May others challenge it now: with neither severe injury nor either kind of recovery. */
const challengeable=(pet:PetRecord,hp:{hp:number;max:number})=>!isWounded(pet,hp)&&!recovering(pet,hp)&&!guardRecovering(pet,hp);
export {winnerHp} from './pet-battle-rules';
/** Records 气血 `hp` now, `before` being what it had just before. A 重伤 it had already climbed out of by time ends when it
 * did, one this lifts it out of ends now, and one it stays in gets the time when time alone will end it. */
export function setFight(pet:PetRecord,before:{hp:number;max:number},hp:number,now:number,rate:number){
 const max=before.max,line=woundLine(max);
 if(pet.wounds?.some(w=>w.cured===undefined)){
  const healed=before.hp>=line?Math.min(now,pet.fight?woundHealAt(pet.fight.hp,max,pet.fight.at,rate):now):hp>=line?now:undefined;
  pet.wounds=pet.wounds.map(w=>w.cured!==undefined?w:healed!==undefined?{at:w.at,cured:Math.max(w.at,healed)}:{...w,heals:woundHealAt(hp,max,now,rate)});
 }
 if(pet.guardRecovery&&(before.hp>=guardRecoveryLine(max)||hp>=guardRecoveryLine(max)||hp<=0))delete pet.guardRecovery;
 pet.fight={hp,at:now};
}
/** The role is assigned from the sides of the actual fight, never from a command payload. */
export function recordPetFight(pet:PetRecord,before:{hp:number;max:number},hp:number,now:number,rate:number,role:'active'|'guard',knockedOut=false){
 if(role==='active'){
  pet.lastActiveFight=now;
  delete pet.guardRecovery;
 }else if(pet.lastActiveFight===undefined){
  // Old saves only recorded fought. Keep a possible pre-existing active cooldown instead of replacing it.
  pet.lastActiveFight=pet.fought??null;
 }
 setFight(pet,before,hp,now,rate);
 pet.fought=now;
 if(role!=='guard'||knockedOut||hp<=0){delete pet.guardRecovery;return false}
 if(hp<before.hp&&hp<guardRecoveryLine(before.max)){pet.guardRecovery=true;return true}
 return false;
}
/** 战意 waiting for the next activity: a win after which the owner has not started playing yet. From petPlayCutoff on
 * 战意 brings nothing to 打球 any more (lib/domain/pet-buffs.ts carriedAt), so none is shown as waiting. */
export function hasSpirit(s:Pick<State,'matches'>,playerId:string,pet:PetRecord,now:number){
 if(now>=petPlayCutoff)return false;
 const last=Math.max(...(pet.spirits??[]));if(!Number.isFinite(last))return false;
 return !s.matches.some(m=>m.end!=null&&(m.start??m.end)>last&&(m.a.includes(playerId)||m.b.includes(playerId)));
}
// 马德里现代时区与 UTC 相差整小时，夏令时切换也不会在同一 UTC 小时内跨日。
// 同次投影里多只灵宠可能在同一小时被挑战；只换算一次当地日期和周次，不跨请求保留。
function battleCounter(now:number){
 const calendar=new Map<number,{date:string;week:number}>();
 function period(t:number){
  const key=t>=0?Math.floor(t/3600000):t;
  let value=calendar.get(key);
  if(!value){value={date:petDay(t),week:madridWeek(t)};calendar.set(key,value)}
  return value;
 }
 return (times?:readonly number[])=>{
  let today=0,week=0;
  if(times?.length){
   const current=period(now);
   for(const t of times){const when=period(t);if(when.date===current.date)today++;if(when.week===current.week)week++}
  }
  return {today,week};
 };
}
const recent=(times:readonly number[]|undefined,now:number,keep:number)=>(times??[]).filter(t=>now-t<keep);
/** 出征次数（2026-12-11 起，宗主要求）：最多攒 sortieCap 次，用掉的每 sortieEvery 分钟回来 1 次。从出征记录重算：每出征一次，
 * 「攒满」的时刻往后推一格，最多推到这次出征后 sortieCap 格（宗主重置或以前的记录比上限多时不会欠账）。`next` 是下一次回来的时刻。 */
export function sortieState(L:Pick<BattleLimits,'sortieCap'|'sortieEvery'>,times:readonly number[]|undefined,now:number){
 const step=L.sortieEvery*60000;let full=0;
 for(const t of (times??[]).filter(t=>t<=now).sort((x,y)=>x-y))full=Math.min(Math.max(full,t)+step,t+L.sortieCap*step);
 const missing=Math.min(L.sortieCap,Math.max(0,Math.ceil((full-now)/step)));
 return {left:L.sortieCap-missing,cap:L.sortieCap,next:missing?full-(missing-1)*step:null};
}
/** Keep enough sorties to work the count out again (sortieState) and for the owner's day and week counts. */
export const keepSorties=(L:Pick<BattleLimits,'sortieCap'|'sortieEvery'>,times:readonly number[]|undefined,now:number)=>recent(times,now,Math.max(8*day,L.sortieCap*L.sortieEvery*60000));
/** Add to a member's 累计 (PetHolding.tally): what the owner of the club sees in the overview. */
export function addTally(h:PetHolding,now:number,add:Partial<Record<'sorties'|'challenged'|'beaten',number>>){
 const t=h.tally??{since:now,sorties:0,challenged:0,beaten:0};
 h.tally={...t,sorties:t.sorties+(add.sorties??0),challenged:t.challenged+(add.challenged??0),beaten:t.beaten+(add.beaten??0)};
}
/** A pet as it goes into a fight (斗法, and 首领战 in lib/domain/pet-raid.ts). */
export function battleSide(p:Player,pet:PetRecord,hp:{hp:number;max:number},studio?:State['settings']['petStudio']):PetBattleSide{
 const stage=fightStage(pet)!,level=petLevelOf(pet);
 return {playerId:p.id,petId:pet.id,kind:pet.kind,stage,level,hp:hp.hp,max:hp.max,defense:petDefenseOf(pet.kind,stage,level),nature:natureOf(pet),name:pet.name??petInfo(pet.kind)?.name??'',...fightLearning(pet,stage,studio)};
}
export function rival(s:State,targetId:string){
 const q=s.players.find(x=>x.id===targetId);
 if(!q?.enabled||isGuest(s,q.id)||!s.accounts.some(x=>x.playerId===q.id))fail('对方不是已启用的正式球友');
 return q;
}
/** 守家: the pet a member carries defends; one caught from someone else does not fight, so while carrying one (or after it
 * went home) their own pet with the most 亲密 defends instead (自动携带, 2026-12-11, 宗主要求). When the carried one is 重伤,
 * the next one stands in (2026-12-10, 宗主要求): of their other hatched pets at home, not hidden and not 重伤, the one with
 * the most 亲密 (the order of their 灵宠园). With none fit, the carried one is still the target, and so not to be fought. */
export function guardOf(s:State,q:Player,games:readonly RatedGame[],now:number){
 // 防守阵容（2026-12-12）：设了就按阵容的先后，第一只能守的守家；阵容里都守不了，再照原来的（homeGuard）。
 // 2026-12-13 宗主（满血了没上场）：前面那只正在斗法或气血见底时，轮到后面能打的；阵容里都不能打，才仍由第一只没重伤的守（挑战时照旧提示原因）。
 // 同日起不限每天被挑战次数，守家也不用喘口气（defendBusyUntil）
 const L=limitsOf(s),rate=hourShare(L),lineup=lineupOf(s,q,now).map(x=>({x,hp:petHp(x,q.pets,games,now,rate)})).filter(y=>challengeable(y.x,y.hp));
 const first=lineup.find(y=>y.hp.hp>=1&&defendBusyUntil(y.x)<=now)??lineup[0];
 return first?{pet:first.x,standIn:false}:homeGuard(s,q,games,now);
}
/** 守家，不看防守阵容：带着的那只，重伤了由替补。 */
function homeGuard(s:State,q:Player,games:readonly RatedGame[],now:number){
 // 重伤后休养 (气血 under recoverShare after a knock-out) counts as 重伤 here: it neither defends nor may be challenged
 const rate=hpRate(s),fit=(x:PetRecord)=>challengeable(x,petHp(x,q.pets,games,now,rate));
 const carried=carriedOwnPet(q.pets,now)??bestHomePet(q.pets,now);
 if(!carried||!fightStage(carried)||isHiddenPet(s,q.id,carried))return undefined;
 if(fit(carried))return {pet:carried,standIn:false};
 const next=bagPets(q.pets).filter(x=>x.id!==carried.id&&fightStage(x)&&!activeCapture(x,now)&&!isHiddenPet(s,q.id,x)&&fit(x)).sort((x,y)=>petAffinityOf(y)-petAffinityOf(x))[0];
 return next?{pet:next,standIn:true}:{pet:carried,standIn:false};
}
function opponent(s:State,q:Player,games:readonly RatedGame[],now:number){
 const guard=guardOf(s,q,games,now);
 if(!guard)fail('对方没有携带已破壳的灵宠');
 return guard.pet;
}
/** Why this member cannot set out right now, if they cannot. */
export function sortieBlock(L:BattleLimits,h:PetHolding|undefined,now:number){
 const st=sortieState(L,h?.sorties,now);
 if(st.left<1)return `出征次数用完了，约 ${Math.max(1,Math.ceil(((st.next??now)-now)/60000))} 分钟后回来 1 次`;
}

/** 派灵宠出征: fight the pet the other member carries now, whatever the stages of the two (2026-12-10: 以大欺小 allowed).
 * 营救 (`rescue`): fight the captor's pet that caught one's own instead; any stage, outside the sortie limits, once a
 * day, and winning brings it home and leaves the captor's pet 重伤 (its 气血 below 25%). */
export function petBattle(s:State,a:Account,input:unknown,now:number,random:()=>number=Math.random,history?:RealmLedger){
 const c=petBattleInput.parse(input),p=member(s,a,'斗法'),h=holding(p);
 const prior=h.battles?.find(b=>b.id===c.requestId);if(prior)return prior;
 if(c.manual)fail('自己出招请用 petManualStart');
 assertPetBattleEligible(s,p.id); // 暂停限制发起者，守方只按正常守家条件判断。
 manualExpire(s,p,now);if(h.manual)fail('还有一场自己出招的斗法没打完，打完再出征');
 if(c.team)return teamBattle(s,a,c,p,h,now,random,history);
 const mine=petOf(p,c.petId),stage=fightStage(mine);if(!stage)fail('灵蛋不能出征，孵出来才行');
 if(activeCapture(mine,now))fail('它被羁押在别人座下，不能出征');
 if(c.targetId===p.id)fail('不能挑战自己');
 const rescue=c.rescue!==undefined?rescueOf(s,p,c.rescue,now):undefined;
 if(c.rescue!==undefined){
  if(!rescue||rescue.cap.by!==c.targetId)fail('它没有被这位球友羁押');
  if(!rescue.guard||!fightStage(rescue.guard))fail('对方座下没有能应战的灵宠');
  if(rescue.triedToday)fail('今天已经营救过一次了，明天再来');
 }
 // 同一场交手中，双方的战绩和守家资格取自同一次回放，不跨状态或时间复用。
 const q=rival(s,c.targetId),ledger=history??realmLedger(s,now);
 const defenderGames=countedGames(s,ledger.byPlayer.get(q.id));
 const theirs=rescue?rescue.guard!:opponent(s,q,defenderGames,now);
 if(inDuel(s,p.id,now))fail('你正在约战，打完再出征');
 if(inDuel(s,q.id,now))fail('对方正在约战，稍后再来');
 const L=limitsOf(s);
 if(restingUntil(mine,L)>now)fail(`它刚打完一场，喘口气再出征（约 ${Math.ceil((restingUntil(mine,L)-now)/60000)} 分钟）`);
 if(defendBusyUntil(theirs)>now)fail(`对方的灵宠正在斗法，过 ${Math.ceil((defendBusyUntil(theirs)-now)/60000)} 分钟再来`);
 if(!rescue){const block=sortieBlock(L,h,now);if(block)fail(block)}
 const rate=hourShare(L),myHp=petHp(mine,h,countedGames(s,ledger.byPlayer.get(p.id)),now,rate),theirHp=petHp(theirs,q.pets,defenderGames,now,rate);
 if(isWounded(mine,myHp))fail(`它重伤未愈，气血回到 ${Math.round(woundShare*100)}% 就好：慢慢会恢复，也可以喂灵果或服丹药`);
 if(!rescue&&isWounded(theirs,theirHp))fail('对方的灵宠重伤未愈，不能挑战');
 if(!rescue&&recovering(theirs,theirHp))fail(`对方的灵宠刚被打倒，气血回到 ${Math.round(recoverShare*100)}% 之前不能挑战`);
 if(!rescue&&guardRecovering(theirs,theirHp))fail(`对方的灵宠正在守家休养，气血回到 ${Math.round(guardRecoveryShare*100)}% 之前不能挑战`);
 if(myHp.hp<myHp.max*sortieShare)fail(`气血不到 ${Math.round(sortieShare*100)}%，先养一养再出征`);
 if(!rescue&&theirHp.hp<1)fail('对方的灵宠还没缓过来');
 // a rescue goes ahead even against a worn-out guard: it still stands up to fight
 if(rescue)theirHp.hp=Math.max(1,theirHp.hp);
 const revenge=revengeOn(p,q.id,now);
 const attacker={...battleSide(p,mine,myHp,s.settings.petStudio),...(revenge?{boost:captureRules.revenge.boost}:{})},defender=battleSide(q,theirs,theirHp,s.settings.petStudio),seed=Math.floor(random()*4294967296)>>>0;
 const field=pickField(seed,now,s.settings.petFields),r=fight(attacker,defender,seed,battleRulesVersion,{field});
 if(revenge)revenge.avenged=true;
 const sides=[{p,h,pet:mine},{p:q,h:holding(q),pet:theirs}] as const;
 // 胜利灵兽币单独计算。战意、亲密、回血和败扣继续用旧比例。
 const [won,lost]=r.winner===0?[attacker,defender]:[defender,attacker],share=rewardShare(won,lost,battleRulesVersion),R=rewardsOf(s),softRest={count:0};
 sides.forEach((x,i)=>{
  // a guard beaten in a rescue is left 重伤 too: its 气血 goes below the line
  const before=i===0?myHp:theirHp,beaten=rescue&&i===1&&r.winner===0,fought=beaten?Math.min(r.hp[i],woundLine(before.max)-1):r.hp[i];
  const hp=i===r.winner?winnerHp(i,before.hp,fought,before.max,share):fought;
  if(recordPetFight(x.pet,before,hp,now,rate,i===0?'active':'guard',r.hp[i]<=0||beaten))softRest.count++;
  if(r.hp[i]<=0||beaten)x.pet.wounds=[...(x.pet.wounds??[]).slice(-4),{at:now,heals:woundHealAt(Math.max(0,hp),before.max,now,rate)}];
  if(i===r.winner){if(share>0)x.pet.spirits=[...(x.pet.spirits??[]).slice(-4),now];gainPetAffinity(x.pet,Math.round(R.affinity*share));x.pet.wins=(x.pet.wins??0)+1}
  else x.pet.losses=(x.pet.losses??0)+1;
 });
 addTally(h,now,{sorties:rescue?0:1});addTally(holding(q),now,{challenged:1,beaten:r.winner===0?1:0});
 if(rescue){
  rescue.cap.tries=[...(rescue.cap.tries??[]).slice(-4),now];
  if(r.winner===0){rescue.cap.until=now;rescue.cap.how='rescue'}
 }else{
  theirs.challenged=[...recent(theirs.challenged,now,8*day),now];
  h.sorties=[...keepSorties(L,h.sorties,now),now];
 }
 // 斗法输了扣灵兽币 (v19): only the side that set out, when it loses (2026-12-11 宗主); not in a rescue; only what it has
 const fine=rescue||r.winner===0?0:Math.min(petCoinBalance(s,p.id),fineOf(won,lost,battleRulesVersion,R.fine));
 const rawCoins=r.knockout?winCoinsAmount(R.knockout,won,lost,battleRulesVersion):0;
 const coins=awardPetWinCoins(s,{playerId:sides[r.winner].p.id,actor:a.id,at:now,id:c.requestId,coins:rawCoins}),log:PetBattleLog={id:c.requestId,at:now,v:battleRulesVersion,seed,...(field!=='plain'?{field}:{}),attacker,defender,winner:r.winner,knockout:r.knockout,coins,...(rawCoins>0&&coins===0?{outsideWinWindow:true as const}:{}),...(fine?{fine}:{}),...(rescue?{rescue:rescue.pet.id}:{})};
 if(fine)appendPetLedger(s,{playerId:p.id,delta:-fine,kind:'redeem',reason:'斗法输了',actor:a.id,at:now,requestId:`pet-battle-fine:${c.requestId}`});
 for(const x of sides)x.h.battles=[log,...(x.h.battles??[])].slice(0,battleLogLimit);
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petBattle',reason:'灵宠斗法',changes:{attacker:p.id,defender:q.id,winner:sides[r.winner].p.id,knockout:r.knockout,battleId:log.id,...(softRest.count?{guardRestCount:softRest.count}:{}),...(rescue?{rescue:rescue.pet.id,rescued:r.winner===0}:{}),...(revenge?{revenge:true}:{})}});
 return log;
}
/** 斗法人机（宗主 2026-12-15，docs/PET_BOTS.md）：挑战自己的三档傀儡之一。和出征一样占 1 次出征次数、打完喘口气，
 * 真实气血照扣、打空就重伤；赢了按难度得灵兽币、亲密照常加，那一档马上换一只新的；输了按难度扣灵兽币（扣到 0 为止）。
 * 不看胜利灵兽币时段和以大欺小，不计入灵宠胜负，也不进球友之间的战报、羁押和宗门总览。 */
export function petBotBattle(s:State,a:Account,input:unknown,now:number,random:()=>number=Math.random,history?:RealmLedger):PetBotLog{
 const c=petBotBattleInput.parse(input),p=member(s,a,'斗法'),h=holding(p);
 const prior=h.botBattles?.find(b=>b.id===c.requestId);if(prior)return prior;
 assertPetBattleEligible(s,p.id);
 manualExpire(s,p,now);if(h.manual)fail('还有一场自己出招的斗法没打完，打完再出征');
 const mine=petOf(p,c.petId),stage=fightStage(mine);if(!stage)fail('灵蛋不能出征，孵出来才行');
 if(activeCapture(mine,now))fail('它被羁押在别人座下，不能出征');
 if(inDuel(s,p.id,now))fail('你正在约战，打完再出征');
 const L=limitsOf(s);
 if(restingUntil(mine,L)>now)fail(`它刚打完一场，喘口气再出征（约 ${Math.ceil((restingUntil(mine,L)-now)/60000)} 分钟）`);
 const block=sortieBlock(L,h,now);if(block)fail(block);
 const ledger=history??realmLedger(s,now),rate=hourShare(L),myHp=petHp(mine,h,countedGames(s,ledger.byPlayer.get(p.id)),now,rate);
 if(isWounded(mine,myHp))fail(`它重伤未愈，气血回到 ${Math.round(woundShare*100)}% 就好：慢慢会恢复，也可以喂灵果或服丹药`);
 if(myHp.hp<myHp.max*sortieShare)fail(`气血不到 ${Math.round(sortieShare*100)}%，先养一养再出征`);
 const tier=botTiers.indexOf(c.tier),seeds=botSeeds(p.id,h.bots);
 const attacker=battleSide(p,mine,myHp,s.settings.petStudio),defender=botFoe(seeds[tier],c.tier,{stage,level:attacker.level},s.settings.petStudio);
 const seed=Math.floor(random()*4294967296)>>>0,field=pickField(seed,now,s.settings.petFields),r=fight(attacker,defender,seed,battleRulesVersion,{field});
 const won=r.winner===0,R=rewardsOf(s),B=botRewardsOf(s),hp=won?winnerHp(0,myHp.hp,r.hp[0],myHp.max,1):r.hp[0];
 recordPetFight(mine,myHp,hp,now,rate,'active',r.hp[0]<=0);
 if(r.hp[0]<=0)mine.wounds=[...(mine.wounds??[]).slice(-4),{at:now,heals:woundHealAt(Math.max(0,hp),myHp.max,now,rate)}];
 if(won)gainPetAffinity(mine,R.affinity);
 h.sorties=[...keepSorties(L,h.sorties,now),now];addTally(h,now,{sorties:1});
 const name=botTierInfo[c.tier].name,coins=won?B.win[tier]:0,fine=won?0:Math.min(petCoinBalance(s,p.id),B.fine[tier]);
 if(coins)appendPetLedger(s,{playerId:p.id,delta:coins,kind:'prize',reason:`斗法人机（${name}）`,actor:a.id,at:now,requestId:`pet-bot:${c.requestId}`});
 if(fine)appendPetLedger(s,{playerId:p.id,delta:-fine,kind:'redeem',reason:`斗法人机输了（${name}）`,actor:a.id,at:now,requestId:`pet-bot-fine:${c.requestId}`});
 // 打赢的那一档换一只新傀儡；输了留着，可以再来
 if(won){seeds[tier]=Math.floor(random()*4294967296)>>>0;h.bots={...h.bots,seeds:[...seeds]}}
 const log:PetBotLog={id:c.requestId,at:now,v:battleRulesVersion,seed,...(field!=='plain'?{field}:{}),attacker,defender,winner:r.winner,knockout:r.knockout,coins,...(fine?{fine}:{}),bot:c.tier};
 h.botBattles=[log,...(h.botBattles??[])].slice(0,botLogLimit);
 return log;
}
/** 「换一批」：三档傀儡都换新的，之后要等 botRefreshMs。 */
export function petBotRefresh(s:State,a:Account,now:number,random:()=>number=Math.random){
 const p=member(s,a,'斗法'),h=holding(p),at=h.bots?.refreshedAt??0;
 if(now<at+botRefreshMs)fail(`409: 约 ${Math.ceil((at+botRefreshMs-now)/60000)} 分钟后才能再换一批`);
 h.bots={seeds:botTiers.map(()=>Math.floor(random()*4294967296)>>>0),refreshedAt:now};
}
/** 宗主改人机奖励；副宗主不行。 */
export function petBotRewards(s:State,a:Account,input:unknown,now:number){
 if(!isClubOwner(s,a))fail('403: 只有宗主可以改人机奖励');
 const c=petBotRewardsInput.parse(input),before=botRewardsOf(s);
 s.settings.petBotRewards={win:[...c.win],fine:[...c.fine]};
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petBotRewards',reason:'调整斗法人机奖励',changes:{before,after:s.settings.petBotRewards}});
}
/** 球友自己的人机：种子（页面按出征的那只生成傀儡）、下次能「换一批」的时刻、奖励表。 */
// 只给固定时刻，页面自己和时钟比，不新增按时间失效的读取边界。
function botView(s:State,p:Player|undefined){
 if(!p)return null;
 const at=p.pets?.bots?.refreshedAt;
 return {seeds:botSeeds(p.id,p.pets?.bots),refreshAt:at?at+botRefreshMs:null,rewards:botRewardsOf(s)};
}
/** 防守阵容里现在还在、已破壳、没被押走、没藏起来的灵宠，按设的先后。 */
export function lineupOf(s:Pick<State,'accounts'|'settings'>,q:Player,now:number){
 const items=bagPets(q.pets);
 return (q.pets?.guards??[]).flatMap(id=>{const x=items.find(y=>y.id===id);return x&&fightStage(x)&&!activeCapture(x,now)&&!isHiddenPet(s,q.id,x)?[x]:[]});
}
/** 设防守阵容：自己的、已破壳的灵宠，最多 3 只、不重复，先后就是守家的先后；一只都不选就是取消。被押走的也能放进去，回来了才守。 */
export function petGuards(s:State,a:Account,input:unknown){
 const c=petGuardsInput.parse(input),p=member(s,a,'设防守阵容');
 if(new Set(c.petIds).size!==c.petIds.length)fail('同一只灵宠只能放一次');
 for(const petId of c.petIds){const pet=petOf(p,petId);if(!fightStage(pet))fail('灵蛋不能守家，孵出来才行')}
 const h=holding(p);if(c.petIds.length)h.guards=[...c.petIds];else delete h.guards;
}
/** 团体斗法里对方能派出的灵宠：设了防守阵容的按阵容的先后打头（2026-12-12），然后是带着守家的那只，其余按亲密从高到低；没被羁押、没重伤或休养、没在首领战或自己出招的斗法里，
 * 气血不是空的。2026-12-13 起不限每天被挑战次数，守家不用喘口气。 */
export function teamGuards(s:State,q:Player,games:readonly RatedGame[],now:number,L:BattleLimits=limitsOf(s)){
 const rate=hourShare(L),guard=homeGuard(s,q,games,now)?.pet;
 const ok=(x:PetRecord)=>{if(!fightStage(x)||activeCapture(x,now)||isHiddenPet(s,q.id,x)||defendBusyUntil(x)>now)return;
  const hp=petHp(x,q.pets,games,now,rate);return challengeable(x,hp)&&hp.hp>=1?{pet:x,hp}:undefined};
 const lineup=lineupOf(s,q,now),first=[...lineup,...(guard&&!lineup.includes(guard)?[guard]:[])];
 const all=bagPets(q.pets).filter(x=>!first.includes(x)).sort((x,y)=>petAffinityOf(y)-petAffinityOf(x));
 return [...first,...all].flatMap(x=>{const y=ok(x);return y?[y]:[]});
}
/** 团体斗法 (2026-12-11 宗主): 2 or 3 of one's own against as many of theirs, in one sortie. Each pet that came on rests,
 * and each of theirs counts as challenged; the fallen are 重伤 and the winner's still standing get 赢了回血. Rewards by
 * the number of pets (rewardsOf): 击倒灵兽币 for each of theirs knocked out, 亲密 and 战意 for each of the winner's that
 * came on, 全胜 (none of the winner's fell) a bonus, and losing as the side that set out costs the fine × the team size.
 * 赢了回满 (2026-12-12): the winner's that came on, the fallen too, end at full 气血 (teamWinnerHp).
 * 以大欺小 compares the strongest of each side. */
function teamBattle(s:State,a:Account,c:ReturnType<typeof petBattleInput.parse>,p:Player,h:PetHolding,now:number,random:()=>number,history?:RealmLedger):PetBattleLog{
 const t=teamSetup(s,c,p,h,now,c.team!,history);
 const seed=Math.floor(random()*4294967296)>>>0,{attackers,defenders}=teamSides(s,p,t);
 return teamFinish(s,a.id,c.requestId,p,h,t.q,t.mine,t.theirs,attackers,defenders,seed,battleRulesVersion,teamFight(attackers,defenders,seed,battleRulesVersion,pickField(seed,now,s.settings.petFields)),!!t.revenge,now);
}
/** Who fights in a 团体斗法 or a 自己出招 one (1–3 a side), and every check before it starts. */
function teamSetup(s:State,c:ReturnType<typeof petBattleInput.parse>,p:Player,h:PetHolding,now:number,ids:readonly string[],history?:RealmLedger){
 if(c.rescue!==undefined)fail(ids.length>1?'营救只能单挑':'营救只能全自动');
 if(ids[0]!==c.petId)fail('打头阵的要是选的出征灵宠');
 if(new Set(ids).size!==ids.length)fail('同一只灵宠只能派一次');
 if(c.targetId===p.id)fail('不能挑战自己');
 const q=rival(s,c.targetId);
 if(h.manual)fail('还有一场自己出招的斗法没打完，打完再出征');
 if(inDuel(s,p.id,now))fail('你正在约战，打完再出征');
 if(inDuel(s,q.id,now))fail('对方正在约战，稍后再来');
 const L=limitsOf(s),rate=hourShare(L),block=sortieBlock(L,h,now);if(block)fail(block);
 const ledger=history??realmLedger(s,now),games=countedGames(s,ledger.byPlayer.get(p.id));
 const mine=ids.map(id=>{
  const pet=petOf(p,id),stage=fightStage(pet),name=`「${pet.name||petInfo(pet.kind)?.name||'灵宠'}」`;
  if(!stage)fail('灵蛋不能出征，孵出来才行');
  if(activeCapture(pet,now))fail(`${name}被羁押在别人座下，不能出征`);
  if(restingUntil(pet,L)>now)fail(`${name}刚打完一场，喘口气再出征（约 ${Math.ceil((restingUntil(pet,L)-now)/60000)} 分钟）`);
  const hp=petHp(pet,h,games,now,rate);
  if(isWounded(pet,hp))fail(`${name}重伤未愈，不能出征`);
  if(hp.hp<hp.max*sortieShare)fail(`${name}气血不到 ${Math.round(sortieShare*100)}%，先养一养再出征`);
  return {pet,hp};
 });
 const defenderGames=countedGames(s,ledger.byPlayer.get(q.id)),ready=teamGuards(s,q,defenderGames,now,L);
 if(ready.length<ids.length)fail(ready.length?`对方现在只有 ${ready.length} 只灵宠能应战，派 ${ready.length} 只${ready.length>1?'或单挑':'单挑'}吧`:'对方现在没有能应战的灵宠');
 // 自己出招的单挑打的就是页面上显示的守家那只（guardOf），它得现在能应战
 if(ids.length===1){const g=guardOf(s,q,defenderGames,now)?.pet,x=ready.find(y=>y.pet.id===g?.id);if(!x)fail('对方守家的灵宠现在不能应战');return {q,mine,theirs:[x],revenge:revengeOn(p,q.id,now)}}
 return {q,mine,theirs:ready.slice(0,ids.length),revenge:revengeOn(p,q.id,now)};
}
function teamSides(s:State,p:Player,t:ReturnType<typeof teamSetup>){
 return {attackers:t.mine.map(x=>({...battleSide(p,x.pet,x.hp,s.settings.petStudio),...(t.revenge?{boost:captureRules.revenge.boost}:{})})),defenders:t.theirs.map(x=>battleSide(t.q,x.pet,x.hp,s.settings.petStudio))};
}
type TeamPet={pet:PetRecord|undefined;hp:{hp:number;max:number}};
/** What a 团体斗法 (or a 自己出招 one) that has been fought out to `st` brings both sides: 气血, 重伤, 亲密, 战意, the
 * tallies, 灵兽币 and the record. A pet no longer there when it is settled (a 自己出招 fight takes a while) is passed over. */
function teamFinish(s:State,actor:string,requestId:string,p:Player,h:PetHolding,q:Player,mine:TeamPet[],theirs:TeamPet[],attackers:PetBattleSide[],defenders:PetBattleSide[],seed:number,v:number,st:DuelState,revenge:boolean,now:number,moves?:ManualMove[],winOpenAtStart?:boolean):PetBattleLog{
 const L=limitsOf(s),rate=hourShare(L),size=attackers.length;
 if(revenge){const r=revengeOn(p,q.id,now);if(r)r.avenged=true}
 const winner=st.end!.winner,lost=(1-winner) as 0|1,played:[boolean[],boolean[]]=[teamPlayed(st,0),teamPlayed(st,1)];
 const ends:[number[],number[]]=[st.sides[0].pets.map(x=>x.hp),st.sides[1].pets.map(x=>x.hp)],teams=[attackers,defenders];
 // 自己出招的对局可能跨版本，结算和回放均按开局的版本和阵容，不重读目前等级。
 const wonRank=teamLeader(teams[winner]),lostRank=teamLeader(teams[lost]);
 const share=rewardShare(wonRank,lostRank,v),R=rewardsOf(s),qh=holding(q),softRest={count:0};
 [mine,theirs].forEach((list,i)=>list.forEach((x,k)=>{
  if(!x.pet)return;
  delete x.pet.battleUntil;
  if(!played[i][k])return;
  const end=ends[i][k],hp=i===winner?teamWinnerHp(i as 0|1,x.hp.hp,end,x.hp.max,share):end;
  if(recordPetFight(x.pet,x.hp,hp,now,rate,i===0?'active':'guard',end<=0))softRest.count++;
  if(hp<=0)x.pet.wounds=[...(x.pet.wounds??[]).slice(-4),{at:now,heals:woundHealAt(Math.max(0,hp),x.hp.max,now,rate)}];
  if(i===winner){if(share>0)x.pet.spirits=[...(x.pet.spirits??[]).slice(-4),now];gainPetAffinity(x.pet,Math.round(R.affinity*share));x.pet.wins=(x.pet.wins??0)+1}
  else x.pet.losses=(x.pet.losses??0)+1;
  if(i===1)x.pet.challenged=[...recent(x.pet.challenged,now,8*day),now];
 }));
 addTally(h,now,{sorties:1});addTally(qh,now,{challenged:1,beaten:winner===0?1:0});
 h.sorties=[...keepSorties(L,h.sorties,now),now];
 const knocked=ends[lost].filter(x=>x<=0).length,clean=ends[winner].every((x,k)=>!played[winner][k]||x>0);
 // 净击倒 (2026-12-13 宗主): the 击倒灵兽币 is for each of theirs knocked out less each of the winner's own that fell, never
 // below 0 (3 对 3, three knocked out and two fallen: one 击倒灵兽币). The record says how many fell on each side.
 const fallen=ends[winner].filter((x,k)=>played[winner][k]&&x<=0).length,net=Math.max(0,knocked-fallen);
 // 全胜 is for a team: one pet alone (自己出招 单挑) gets the 击倒灵兽币 as in an auto 单挑
 const sweep=clean&&size>1?winCoinsAmount(R.knockout*teamRules.sweepShare*size,wonRank,lostRank,v):0;
 const base=winCoinsAmount(R.knockout,wonRank,lostRank,v,net),rawCoins=base+sweep;
 const winnerId=winner===0?p.id:q.id;
 const coins=awardPetWinCoins(s,{playerId:winnerId,actor,at:now,id:requestId,coins:rawCoins,sweep:sweep>0,winOpenAtStart});
 const paidSweep=Math.max(0,coins-base);
 const fine=winner===0?0:Math.min(petCoinBalance(s,p.id),fineOf(wonRank,lostRank,v,R.fine*size));
 const log:PetBattleLog={id:requestId,at:now,v,seed,...(st.field?{field:st.field}:{}),attacker:attackers[0],defender:defenders[0],winner,knockout:st.end!.reason==='knockout',coins,...(rawCoins>0&&coins===0?{outsideWinWindow:true as const}:{}),...(fine?{fine}:{}),
  team:{attackers,defenders,ends,played,...(paidSweep?{sweep:paidSweep}:{}),...((v>=levelStride.since?clean&&size>1:!!sweep)&&!paidSweep?{cleanWin:true as const}:{}),...(share>=1?{healed:true as const}:{}),...(moves?{moves}:{})}};
 if(fine)appendPetLedger(s,{playerId:p.id,delta:-fine,kind:'redeem',reason:'斗法输了',actor,at:now,requestId:`pet-battle-fine:${requestId}`});
 for(const x of [h,qh])x.battles=[log,...(x.battles??[])].slice(0,battleLogLimit);
 const how=moves?`自己出招的灵宠斗法（${size} 对 ${size}）`:`灵宠团体斗法（${size} 对 ${size}）`;
 s.audits.push({id:crypto.randomUUID(),at:now,actor,action:'petBattle',reason:how,changes:{attacker:p.id,defender:q.id,winner:winnerId,knockout:log.knockout,battleId:log.id,team:size,knocked,...(softRest.count?{guardRestCount:softRest.count}:{}),...(moves?{manual:true}:{}),...(revenge?{revenge:true}:{})}});
 return log;
}
/** 自己出招 (2026-12-13 宗主): set out as in 单挑 or 团体斗法, but the attacker picks each move in the 约战 room; the
 * defenders are chosen and checked now and both sides stay in the fight (battleUntil) until it is settled
 * (petManualSettle). Nothing else changes until then; the sortie counts when it is settled. */
export function petManualStart(s:State,a:Account,input:unknown,now:number,random:()=>number=Math.random,history?:RealmLedger){
 const c=petBattleInput.parse(input),p=member(s,a,'斗法'),h=holding(p);
 if(h.manual?.id===c.requestId||h.battles?.some(b=>b.id===c.requestId))return;
 assertPetBattleEligible(s,p.id); // 暂停限制发起者，守方只按正常守家条件判断。
 manualExpire(s,p,now);
 const t=teamSetup(s,c,p,h,now,c.team??[c.petId],history),seed=Math.floor(random()*4294967296)>>>0,{attackers,defenders}=teamSides(s,p,t);
 const fieldOf=(x:number)=>pickField(x,now,s.settings.petFields);
 for(const x of [...t.mine,...t.theirs])x.pet.battleUntil=now+manualOpenMs;
 h.manual={id:c.requestId,at:now,winOpenAtStart:winWindowOpen(s.settings.petBattleRewards?.winWindows??[],now),targetId:t.q.id,attackers,defenders,seed,v:battleRulesVersion,...(fieldOf(seed)!=='plain'?{field:fieldOf(seed)}:{}),...(t.revenge?{revenge:true as const}:{})};
}
/** The end of a 自己出招 fight: played again from its seed with the attacker's moves (the rest for them, if they ran
 * out), then settled as a 团体斗法. Called by the room once the fight is over, or with no moves when it was left open
 * too long (manualExpire). The same battle settled twice gives its record back. */
export function petManualSettle(s:State,playerId:string,battleId:string,moves:readonly ManualMove[],now:number){
 const p=s.players.find(x=>x.id===playerId),h=p?.pets;
 const done=h?.battles?.find(b=>b.id===battleId);if(done)return done;
 const m=h?.manual;if(!p||!h||!m||m.id!==battleId)return;
 const q=s.players.find(x=>x.id===m.targetId);
 const free=()=>{delete h.manual;for(const [who,list] of [[p,m.attackers],[q,m.defenders]] as const)for(const f of list){const pet=who?.pets?.items.find(x=>x.id===f.petId);if(pet)delete pet.battleUntil}};
 if(!q){free();return}
 let st:DuelState,kept=[...moves];
 try{st=manualFight(m.attackers,m.defenders,m.seed,m.v,kept,true,undefined,m.field)}catch{kept=[];st=manualFight(m.attackers,m.defenders,m.seed,m.v,[],true,undefined,m.field)}
 const pets=(who:Player,list:PetBattleSide[]):TeamPet[]=>list.map(f=>({pet:who.pets?.items.find(x=>x.id===f.petId),hp:{hp:f.hp,max:f.max}}));
 delete h.manual;
 return teamFinish(s,s.accounts.find(x=>x.playerId===p.id)?.id??p.id,m.id,p,h,q,pets(p,m.attackers),pets(q,m.defenders),m.attackers,m.defenders,m.seed,m.v,st,!!m.revenge,now,kept.length?kept:[{type:'auto'}],
  // 旧版已开的房间没有快照，按结算时的有效配置核对原开场时刻，不用结算时刻。
  m.winOpenAtStart??winWindowOpen(s.settings.petBattleRewards?.winWindows??[],m.at));
}
/** A 自己出招 fight left open past manualOpenMs (its room gone or failing): played out for the attacker and settled. */
export function manualExpire(s:State,p:Player,now:number){
 const m=p.pets?.manual;if(m&&now>=m.at+manualOpenMs)petManualSettle(s,p.id,m.id,[],now);
}
/** 服下一颗伏魔丹或回元丹：接在还在生效的时段后面再加 1 小时。买的（petBuff）和灵兽世界炼的（lib/domain/pet-world-play.ts）都走这里；
 * 已经攒到上限由调用方先拦（buffAhead）。 */
export const buffAhead=(h:PetHolding|undefined,kind:import('./pet-battle-rules').BattleBuff,now:number)=>Math.max(0,buffUntil(h?.buffs?.[kind],now)-now);
export function addBuffWindow(s:State,p:Player,kind:import('./pet-battle-rules').BattleBuff,now:number){
 const h=holding(p),list=h.buffs?.[kind]??[],from=Math.max(now,buffUntil(list,now));
 // windows that ended more than a week ago no longer matter: every pet has been full since (fullMinutes is at most 3 days)
 h.buffs={...h.buffs,[kind]:[...list.filter(x=>x.until>now-7*86400000),{from,until:from+buffMs}].slice(-40)};
 if(kind==='regen'){const games=gamesOf(s,p.id,now),rate=hpRate(s);
  for(const pet of bagPets(h)){if(!pet.wounds?.some(w=>w.cured===undefined))continue;const hp=petHp(pet,h,games,now,rate);if(!hp.max)continue;
   const heals=now+msToReach(hp.hp,woundLine(hp.max),hp.max,rate,now,h.buffs.regen);
   pet.wounds=pet.wounds.map(w=>w.cured===undefined&&(w.heals??Infinity)>heals?{...w,heals}:w)}}
 return {from,until:from+buffMs};
}
/** 储物戒存量与药效独立。旧页面的原价购买仍会当场服下；新页面可以只买来存，或只从存量取。 */
export function petBuff(s:State,a:Account,input:unknown,now:number){
 const c=petBuffInput.parse(input),p=member(s,a,'服用丹药'),h=holding(p),buff=buffsOf(s)[c.kind];
 const stock=h.potions?.[c.kind]??0,store='store' in c&&c.store,held='useHeld' in c;
 const reason=store?`储存${buff.name}`:buff.name;
 const prior=s.treasureLedger.find(r=>r.actor===a.id&&r.requestId===c.requestId);
 if(prior){if(held||prior.playerId!==p.id||prior.reason!==reason)fail('此请求编号已经用于其他操作');return}
 if(s.audits.some(x=>x.action==='petBuff'&&x.actor===a.id&&(x.changes as {requestId?:string}|undefined)?.requestId===c.requestId))return;
 if(!held&&c.expectedPrice!==buff.price)fail(`409: ${buff.name}价格已更新，请刷新后重新确认`);
 if(store&&stock>=potionHoldLimit)fail(`${buff.name}最多存 ${potionHoldLimit} 颗`);
 if(!store&&buffAhead(h,c.kind,now)+buffMs>buffAheadCap)fail(`${buff.name}最多攒 ${buffAheadCap/3600000} 小时`);
 if(held){
  if(stock<1)fail(`没有存着的${buff.name}`);
  h.potions={...h.potions,[c.kind]:stock-1};
 }else{
  if(petCoinBalance(s,p.id)<buff.price)fail('囊中灵兽币不足');
  appendPetLedger(s,{playerId:p.id,delta:-buff.price,kind:'redeem',reason,actor:a.id,at:now,requestId:c.requestId});
  if(store)h.potions={...h.potions,[c.kind]:stock+1};
 }
 const period=store?{}:addBuffWindow(s,p,c.kind,now);
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petBuff',reason:store?`购买并存入${buff.name}`:`服用${buff.name}`,
  changes:{playerId:p.id,kind:c.kind,price:held?0:buff.price,requestId:c.requestId,...period}});
}
/** Buy a 回春丹 or 还魂丹 to keep: any time, full 气血 or not, up to potionHoldLimit of each. One charge per request. */
export function petPotionBuy(s:State,a:Account,input:unknown,now:number){
 const c=petPotionBuyInput.parse(input),p=member(s,a,'购买丹药'),h=holding(p),potion=potionsOf(s)[c.kind];
 const prior=s.treasureLedger.find(r=>r.actor===a.id&&r.requestId===c.requestId);
 if(prior){if(prior.playerId!==p.id||prior.reason!==potion.name)fail('此请求编号已经用于其他操作');return}
 if(c.expectedPrice!==potion.price)fail(`409: ${potion.name}价格已更新，请刷新后重新确认`);
 const held=h.potions?.[c.kind]??0;if(held>=potionHoldLimit)fail(`${potion.name}最多存 ${potionHoldLimit} 颗`);
 if(petCoinBalance(s,p.id)<potion.price)fail('囊中灵兽币不足');
 appendPetLedger(s,{playerId:p.id,delta:-potion.price,kind:'redeem',reason:potion.name,actor:a.id,at:now,requestId:c.requestId});
 h.potions={...h.potions,[c.kind]:held+1};
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petPotionBuy',reason:`购买${potion.name}`,changes:{playerId:p.id,kind:c.kind,price:potion.price}});
}
// 只恢复当前宠的气血与相应伤势，不动丹药、出征时钟、免战或对战记录。
function petHeal(s:State,a:Account,petId:string,now:number,history?:RealmLedger){
 const p=member(s,a,'恢复气血'),access=petHealAccess(s,a,p,now);
 if(!access)fail('403: 尚未获得宗主赐予的随时回血权限');
 const pet=petOf(p,petId);
 if(!fightStage(pet))fail('灵蛋不能回血');
 const blocked=access(pet);if(blocked)fail(blocked);
 const games=history?countedGames(s,history.byPlayer.get(p.id)):gamesOf(s,p.id,now);
 const rate=hpRate(s),hp=petHp(pet,p.pets,games,now,rate);
 if(hp.hp>=hp.max)fail('它的气血已满');
 setFight(pet,hp,hp.max,now,rate);
}
/** 回春丹 (half its 气血 back) or 还魂丹 (full, and no longer 重伤; one a week): one kept (useHeld), or bought and
 * taken at once. A resent request changes nothing. */
export function petPotion(s:State,a:Account,input:unknown,now:number){
 const c=petPotionInput.parse(input),p=member(s,a,'服用丹药'),h=holding(p),pet=petOf(p,c.petId),potion=potionsOf(s)[c.kind];
 const prior=s.treasureLedger.find(r=>r.actor===a.id&&r.requestId===c.requestId);
 if(prior){if(prior.playerId!==p.id||prior.reason!==potion.name)fail('此请求编号已经用于其他操作');return}
 if(s.audits.some(x=>x.action==='petPotion'&&x.actor===a.id&&(x.changes as {requestId?:string}|undefined)?.requestId===c.requestId))return;
 const stage=fightStage(pet);if(!stage)fail('灵蛋用不上丹药');
 if(c.useHeld){if((h.potions?.[c.kind]??0)<1)fail(`没有存着的${potion.name}`)}
 else if(c.expectedPrice!==potion.price)fail(`409: ${potion.name}价格已更新，请刷新后重新确认`);
 const rate=hpRate(s),hp=petHp(pet,h,gamesOf(s,p.id,now),now,rate),wounded=isWounded(pet,hp);
 if(c.kind==='heal'&&hp.hp>=hp.max)fail('它的气血是满的');
 if(c.kind==='revive'){
  if(!wounded&&hp.hp>=hp.max)fail('它没有受伤');
 }
 if(c.useHeld)h.potions={...h.potions,[c.kind]:(h.potions?.[c.kind]??0)-1};
 else{
  if(petCoinBalance(s,p.id)<potion.price)fail('囊中灵兽币不足');
  appendPetLedger(s,{playerId:p.id,delta:-potion.price,kind:'redeem',reason:potion.name,actor:a.id,at:now,requestId:c.requestId});
 }
 if(c.kind==='heal')setFight(pet,hp,Math.min(hp.max,hp.hp+Math.round(hp.max*battleRecovery.heal)),now,rate);
 else{delete pet.guardRecovery;pet.fight={hp:hp.max,at:now};pet.wounds=(pet.wounds??[]).map(w=>w.cured===undefined?{...w,cured:now}:w)}
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petPotion',reason:potion.name,changes:{playerId:p.id,petId:pet.id,requestId:c.requestId,...(c.useHeld?{held:true}:{price:potion.price})}});
}
/** 宗主改灵宠道具价格（丹药、灵果、灵蛋、催灵火）: applies from the next purchase; a confirmation opened at the old price is refused (409).
 * An older page that leaves 灵果, 灵蛋 or 催灵火 out keeps their prices. */
export function petPotionPrice(s:State,a:Account,input:unknown,now:number){
 if(!isClubOwner(s,a))fail('403: 只有宗主可以改丹药价格');
 const c=petPotionPriceInput.parse(input),before=potionsOf(s),fruitBefore=fruitPriceOf(s),fruit=c.fruit??fruitBefore,eggBefore=eggPriceOf(s),egg=c.egg??eggBefore,quickenBefore=quickenPriceOf(s),quicken=c.quicken??quickenBefore,pokeBefore=pokeEggPriceOf(s),pokeEgg=c.pokeEgg??pokeBefore,kunlunBefore=kunlunEggPriceOf(s),kunlunEgg=c.kunlunEgg??kunlunBefore,xiongshuiBefore=xiongshuiEggPriceOf(s),xiongshuiEgg=c.xiongshuiEgg??xiongshuiBefore,beastBefore=beastEggPriceOf(s),beastEgg=c.beastEgg??beastBefore;
 const wisdomBefore=wisdomPriceOf(s),wisdom=c.wisdom??wisdomBefore,peachBefore=peachPriceOf(s),peach=c.peach??peachBefore,natureBefore=naturePriceOf(s),nature=c.nature??natureBefore;
 const buffsBefore=buffsOf(s),raidBuff=c.raidBuff??buffsBefore.raid.price,regenBuff=c.regenBuff??buffsBefore.regen.price;
 s.settings.petPotionPrices={heal:c.heal,revive:c.revive,fruit,spiritEgg:egg,pokeEgg,kunlunEgg,xiongshuiEgg,beastEgg,quicken,wisdom,peach,nature,raidBuff,regenBuff};
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petPotionPrice',reason:`灵宠道具价格：回春丹 ${c.heal}、还魂丹 ${c.revive}、灵果 ${fruit}、灵蛋 ${egg}、宝可梦灵蛋 ${pokeEgg}、昆仑灵蛋 ${kunlunEgg}、凶水灵蛋 ${xiongshuiEgg}、异兽灵蛋 ${beastEgg}、催灵火 ${quicken}、悟道丹 ${wisdom}、蟠桃 ${peach}、洗心丹 ${nature}、伏魔丹 ${raidBuff}、回元丹 ${regenBuff} 灵兽币`,changes:{raidBuff:[buffsBefore.raid.price,raidBuff],regenBuff:[buffsBefore.regen.price,regenBuff],nature:[natureBefore,nature],wisdom:[wisdomBefore,wisdom],peach:[peachBefore,peach],heal:[before.heal.price,c.heal],revive:[before.revive.price,c.revive],fruit:[fruitBefore,fruit],egg:[eggBefore,egg],pokeEgg:[pokeBefore,pokeEgg],kunlunEgg:[kunlunBefore,kunlunEgg],xiongshuiEgg:[xiongshuiBefore,xiongshuiEgg],beastEgg:[beastBefore,beastEgg],quicken:[quickenBefore,quicken]}});
}
/** 宗主改出征次数和回血: how many sorties a member can hold and how often one comes back, how long 气血 takes to come back
 * in full by time alone, and how often one pet may be challenged a day. From now on. */
export function petBattleLimits(s:State,a:Account,input:unknown,now:number){
 if(!isClubOwner(s,a))fail('403: 只有宗主可以改出征次数、冷却和回血');
 const c=petBattleLimitsInput.parse(input),before=limitsOf(s);
 const rest=c.restMinutes??before.restMinutes;
 s.settings.petBattleLimits={sortieCap:c.sortieCap,sortieEvery:c.sortieEvery,fullMinutes:c.fullMinutes,challengedPerDay:c.challengedPerDay,restMinutes:rest};
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petBattleLimits',reason:`出征次数和回血：最多攒 ${c.sortieCap} 次出征，每 ${c.sortieEvery} 分钟回来 1 次；气血只靠时间 ${c.fullMinutes} 分钟回满；每只灵宠每天最多被挑战 ${c.challengedPerDay} 次；打完喘口气 ${rest} 分钟`,changes:{sortieCap:[before.sortieCap,c.sortieCap],sortieEvery:[before.sortieEvery,c.sortieEvery],fullMinutes:[before.fullMinutes,c.fullMinutes],challengedPerDay:[before.challengedPerDay,c.challengedPerDay],restMinutes:[before.restMinutes,rest]}});
}
/** 宗主改斗法奖励 (2026-12-11 宗主): 击倒对方得几灵兽币、赢了加几亲密、进攻方输了扣几灵兽币。From the next 斗法 on; 约战 and 首领战 are not
 * touched, 以大欺小 still takes its share off (rewardShare). */
export function petBattleRewards(s:State,a:Account,input:unknown,now:number){
 if(!isClubOwner(s,a))fail('403: 只有宗主可以改斗法奖励');
 const c=petBattleRewardsInput.parse(input),before=rewardsOf(s);
 const winWindows=c.winWindows??before.winWindows;
 s.settings.petBattleRewards={knockout:c.knockout,affinity:c.affinity,fine:c.fine,winWindows};
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petBattleRewards',reason:`斗法奖励：击倒对方得 ${c.knockout} 灵兽币，赢了亲密 +${c.affinity}，出征输了扣 ${c.fine} 灵兽币，胜利灵兽币时段${winWindows.length?' '+winWindows.length+' 段':'未配置'}`,
  changes:{knockout:[before.knockout,c.knockout],affinity:[before.affinity,c.affinity],fine:[before.fine,c.fine],winWindows:[before.winWindows,winWindows]}});
}
/** 宗主赏赐全员回满: each hatched pet in a member’s bag, gets its full 气血 back and leaves 重伤, at once. It is
 * no 还魂丹: nobody's weekly 还魂丹 is used up, and no coins move. */
export function petReviveAll(s:State,a:Account,input:unknown,now:number){
 if(!isClubOwner(s,a))fail('403: 只有宗主可以赏赐全员回满');
 petReviveAllInput.parse(input);
 let pets=0,cured=0;
 for(const p of s.players){
  if(!p.enabled||isGuest(s,p.id))continue;
  const r=reviveHolding(p.pets,now);pets+=r.pets;cured+=r.cured;
 }
 s.settings.petReviveAll=[...(s.settings.petReviveAll??[]),{id:crypto.randomUUID(),at:now,from:a.playerId,pets}].slice(-5);
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petReviveAll',reason:`宗主赏赐：全员灵宠回满气血（${pets} 只，解除重伤 ${cured} 只）`,changes:{pets,cured}});
 return {pets,cured};
}
/** Full 气血 and no 重伤 for every hatched pet in the bag. */
function reviveHolding(h:PetHolding|undefined,now:number){
 let pets=0,cured=0;
 for(const pet of bagPets(h)){
  const stage=fightStage(pet);if(!stage)continue;
  const hurt=(pet.wounds??[]).some(w=>w.cured===undefined);
  delete pet.guardRecovery;pet.fight={hp:maxOf(pet,stage),at:now};
  if(hurt){pet.wounds=pet.wounds!.map(w=>w.cured===undefined?{...w,cured:now}:w);cured++}
  pets++;
 }
 return {pets,cured};
}
/** 宗主恢复一位球友的灵宠: like 赏赐全员回满, for one member only (docs/PET_BATTLE.md). Their hatched pets in the bag get full 气血 back and leave 重伤; no 还魂丹 is used and no coins move. Only that member is told. */
export function petRevivePlayer(s:State,a:Account,input:unknown,now:number){
 if(!isClubOwner(s,a))fail('403: 只有宗主可以恢复球友的灵宠');
 const c=petRevivePlayerInput.parse(input),p=s.players.find(x=>x.id===c.playerId);
 if(!p||!p.enabled||isGuest(s,p.id))fail('找不到这位球友');
 const {pets,cured}=reviveHolding(p.pets,now);
 if(!pets)fail(`${p.name}的背包里还没有破壳的灵宠`);
 const h=p.pets!;h.ownerRevives=[...(h.ownerRevives??[]),{id:crypto.randomUUID(),at:now,from:a.playerId,pets}].slice(-5);
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petRevivePlayer',reason:`宗主恢复${p.name}的灵宠：回满气血（${pets} 只，解除重伤 ${cured} 只）`,changes:{playerId:p.id,pets,cured}});
 return {pets,cured};
}
/** 宗主重置出征和防守次数（2026-12-10 起按宗主要求）：一位球友或全体，今天和本周已经出征的次数、每只灵宠今天已经被挑战的
 * 次数都清零，马上可以再出征、再被挑战。营救每天一次不受影响。 */
export function petBattleReset(s:State,a:Account,input:unknown,now:number){
 if(!isClubOwner(s,a))fail('403: 只有宗主可以重置出征次数');
 const c=petBattleResetInput.parse(input);
 const ids=c.playerIds?[...new Set(c.playerIds)]:c.playerId?[c.playerId]:undefined;
 const targets=ids?ids.map(id=>s.players.find(p=>p.id===id)):s.players.filter(p=>p.enabled&&!isGuest(s,p.id));
 if(ids&&targets.some(p=>!p?.enabled||isGuest(s,p.id)))fail('找不到这位球友');
 let players=0;
 for(const p of targets){const h=p!.pets;if(!h)continue;
  const had=!!h.sorties?.length||h.items.some(x=>x.challenged?.length);
  delete h.sorties;for(const pet of h.items)delete pet.challenged;if(had)players++;
 }
 const names=targets.map(p=>p!.name),who=!ids?'全体球友':names.length>5?`${names.slice(0,5).join('、')} 等 ${names.length} 位球友`:names.join('、');
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petBattleReset',reason:`宗主重置${who}的出征和防守次数`,changes:{...(ids?.length===1?{playerId:ids[0]}:ids?{playerIds:ids}:{}),players}});
 return {players};
}
/** For the owner: members whose hatched pets can be restored, with how many are hurt. */
function reviveTargets(s:State,guests:ReadonlySet<string>,gamesFor:(id:string)=>readonly RatedGame[],now:number,rate:number){
 return s.players.filter(p=>p.enabled&&!guests.has(p.id)).flatMap(p=>{
  const items=bagPets(p.pets).filter(x=>fightStage(x));if(!items.length)return [];
  const games=gamesFor(p.id);
  let hurt=0,wounded=0;
  for(const pet of items){const hp=petHp(pet,p.pets,games,now,rate);if(hp.hp<hp.max)hurt++;if(isWounded(pet,hp))wounded++}
  return [{playerId:p.id,name:p.name,pets:items.length,hurt,wounded}];
 }).sort((x,y)=>y.wounded-x.wounded||y.hurt-x.hurt||x.name.localeCompare(y.name,'zh-CN'));
}
/** 灵果 also bring 气血 back: call around petCare with the fruit it actually took. */
export function fruitHeal(s:State,a:Account,petId:unknown,now:number,care:()=>void){
 const p=s.players.find(x=>x.id===a.playerId),pet=typeof petId==='string'?p?.pets?.items.find(x=>x.id===petId):undefined;
 const before=pet?.care?.day===petDay(now)?pet.care.fruit??0:0,rate=hpRate(s),start=pet&&p&&fightStage(pet)&&pet.fight?petHp(pet,p.pets,gamesOf(s,p.id,now),now,rate):undefined;
 care();
 const fed=(pet?.care?.day===petDay(now)?pet.care.fruit??0:0)-before;
 if(pet&&start&&fed>0&&start.hp<start.max)setFight(pet,start,Math.min(start.max,start.hp+Math.round(start.max*battleRecovery.fruit*fed)),now,rate);
}
export function applyPetBattle(s:State,a:Account,action:string,input:unknown,now:number,history?:RealmLedger){
 const parsed=parseDomainCommand(schemas,action,input);if(!parsed)return false;
 switch(parsed.action){
  case 'petBattle':if((parsed.payload as {manual?:boolean}|undefined)?.manual)petManualStart(s,a,parsed.payload,now,Math.random,history);else petBattle(s,a,parsed.payload,now,Math.random,history);break;
  case 'petHealGrant':changePetHealGrant(s,a,parsed.payload,now);break;
  case 'petHeal':petHeal(s,a,parsed.payload.petId,now,history);break;
  case 'petPotion':petPotion(s,a,parsed.payload,now);break;
  case 'petPotionBuy':petPotionBuy(s,a,parsed.payload,now);break;
  case 'petPotionPrice':petPotionPrice(s,a,parsed.payload,now);break;
  case 'petBuff':petBuff(s,a,parsed.payload,now);break;
  case 'petBattleBan':petBattleBan(s,a,parsed.payload,now);break;
  case 'petBattleLimits':petBattleLimits(s,a,parsed.payload,now);break;
  case 'petFields':petFields(s,a,parsed.payload,now);break;
  case 'petBattleRewards':petBattleRewards(s,a,parsed.payload,now);break;
  case 'petBotBattle':petBotBattle(s,a,parsed.payload,now,Math.random,history);break;
  case 'petBotRefresh':petBotRefresh(s,a,now);break;
  case 'petBotRewards':petBotRewards(s,a,parsed.payload,now);break;
  case 'petReviveAll':petReviveAll(s,a,parsed.payload,now);break;
  case 'petRevivePlayer':petRevivePlayer(s,a,parsed.payload,now);break;
  case 'petBattleReset':petBattleReset(s,a,parsed.payload,now);break;
  case 'petGuards':petGuards(s,a,parsed.payload);break;
  case 'petPracticeStart':{
   const h=holding(member(s,a,'练习斗法'));
   const state=practiceState(h.practiceFullAt,now);
   if(!state.left)fail('409: 练习次数已用完，'+practiceCountdown(state.next!,now)+' 后恢复 1 次');
   h.practiceFullAt=Math.max(now,state.fullAt)+practiceStep;
   break;
  }
  case 'petBattleSeen':{const p=member(s,a,'查看战报');if(!petBattleBanned(s,p.id))holding(p).battleSeenAt=now;break}
  case 'petRope':petRope(s,a,parsed.payload,now);break;
  case 'petWard':petWard(s,a,parsed.payload,now);break;
  case 'petRansom':petRansom(s,a,parsed.payload,now);break;
  case 'petRelease':petRelease(s,a,parsed.payload,now);break;
  case 'petCaptureSwitch':petCaptureSwitch(s,a,parsed.payload,now);break;
  case 'petCaptureFree':petCaptureFree(s,a,parsed.payload,now);break;
 }
 return true;
}

/** The member's own 斗法 view: each pet's 气血 and marks, what is left this week, their battles and who they may challenge. */
/** For the owner only: every 斗法 and 光顾 in the club, newest first. Each battle is kept by both sides; counted once. */
export const overviewLimit=60;
/** 宗主看每位球友：今天和本周出征、灵宠被挑战几次（宗主重置后从 0 算），累计（不受重置影响）和灵宠的胜负；被挑战多的排前面。 */
function memberCounts(s:State,count:ReturnType<typeof battleCounter>,members:Set<string>){
 return s.players.filter(p=>p.enabled&&members.has(p.id)).map(p=>{const h=p.pets,items=h?.items??[];
  const sorties=count(h?.sorties),challenged=count(items.flatMap(x=>x.challenged??[]));
  return {playerId:p.id,name:p.name,sortiesToday:sorties.today,sortiesWeek:sorties.week,challengedToday:challenged.today,challengedWeek:challenged.week,
   wins:items.reduce((n,x)=>n+(x.wins??0),0),losses:items.reduce((n,x)=>n+(x.losses??0),0),tally:h?.tally??null};
 }).sort((x,y)=>y.challengedWeek-x.challengedWeek||y.sortiesWeek-x.sortiesWeek||(y.tally?.challenged??0)-(x.tally?.challenged??0)||x.name.localeCompare(y.name,'zh-CN'));
}
function clubOverview(s:State,count:ReturnType<typeof battleCounter>,members:Set<string>){
 const names=new Map(s.players.map(x=>[x.id,x.name])),seen=new Set<string>(),battles:PetBattleLog[]=[],visits:{by:string;to:string;at:number}[]=[];
 for(const p of s.players){
  for(const b of p.pets?.battles??[])if(!seen.has(b.id)){seen.add(b.id);battles.push(b)}
  for(const v of p.pets?.visits??[])visits.push({by:v.by,to:p.id,at:v.at});
 }
 const side=(x:PetBattleSide)=>({name:names.get(x.playerId)??'',kind:x.kind,petName:x.name,stage:x.stage});
 return {
  // 宗主看回放（2026-12-12 宗主：去看看具体发生了什么）：每场带上完整战报（种子、双方当时的灵宠），照攻方的视角回放
  battles:battles.sort((x,y)=>y.at-x.at).slice(0,overviewLimit).map(b=>({replay:{...b,attackerName:names.get(b.attacker.playerId)??'',defenderName:names.get(b.defender.playerId)??'',side:0 as 0|1,ropeOffer:null},id:b.id,at:b.at,...(b.team?{team:b.team.attackers.length}:{}),attacker:side(b.attacker),defender:side(b.defender),winner:b.winner,knockout:b.knockout,rescue:!!b.rescue,rope:b.rope?.result??null})),
  visits:visits.sort((x,y)=>y.at-x.at).slice(0,overviewLimit).map(v=>({at:v.at,by:names.get(v.by)??'',to:names.get(v.to)??''})),
  members:memberCounts(s,count,members),limits:limitsOf(s),
 };
}
export function petBattleView(s:State,a:Account,ledger:RealmLedger,now:number){
 // 仅本次读取共用成员、计分活动及个人战绩。全部活动都计分时不必逐局过滤；其余情形保留原顺序和筛选。
 const events=s.events.some(e=>!eventRankingEnabled(e))?new Map(s.events.map(e=>[e.id,e])):undefined;
 const filtered=new Map<string,RatedGame[]>();
 function gamesFor(id:string){
  const games=ledger.byPlayer.get(id);
  if(!events)return games??[];
  let list=filtered.get(id);
  if(!list){list=countedGames(s,games,events);filtered.set(id,list)}
  return list;
 }
 const L=limitsOf(s),p=s.players.find(x=>x.id===a.playerId),h=p?.pets,mine=p?gamesFor(p.id):[];
 const names=new Map(s.players.map(x=>[x.id,x.name]));
 const pets=Object.fromEntries(bagPets(h).filter(x=>fightStage(x)).map(pet=>{const hp=petHp(pet,h,mine,now,hourShare(L));
  return [pet.id,{...hp,...(restingUntil(pet,L)>now?{resting:restingUntil(pet,L)}:{}),full:msToReach(hp.hp,hp.max,hp.max,hourShare(L),now,h?.buffs?.regen),wounded:isWounded(pet,hp),recovering:recovering(pet,hp),guardRecovering:guardRecovering(pet,hp),spirit:!!p&&hasSpirit(s,p.id,pet,now),wins:pet.wins??0,losses:pet.losses??0}]}));
 // 对手与宗门总览使用相同的正式成员判断。每次读取只建一次名单和计分活动索引。
 const guests=guestIds(s),members=new Set(s.accounts.map(x=>x.playerId).filter(id=>!guests.has(id)));
 const owner=isClubOwner(s,a),ownerId=owner?clubOwnerPlayerId(s):undefined;
 const bans=new Set(s.settings.petBattleBans??[]);
 const banTargets=owner?s.players.filter(x=>x.id!==ownerId&&members.has(x.id)&&(x.enabled||bans.has(x.id)))
  .map(x=>({playerId:x.id,name:x.name,banned:bans.has(x.id)})).sort((x,y)=>Number(y.banned)-Number(x.banned)||x.name.localeCompare(y.name,'zh-CN')):[];
 const opponents=!p?[]:s.players.filter(q=>q.id!==p.id&&q.enabled&&members.has(q.id)).flatMap(q=>{
  const games=gamesFor(q.id),guard=guardOf(s,q,games,now),pet=guard?.pet,stage=pet&&fightStage(pet);if(!guard||!pet||!stage)return [];
  const hp=petHp(pet,q.pets,games,now,hourShare(L)),ready=teamGuards(s,q,games,now,L).slice(0,3);
  // 团战阵容 (2026-12-13 宗主): who would defend a 团体斗法 now, in order (派 n 只就对上前 n 只); no names, as in the record
  // 只为已经公开的守方和阵容附上速度，不传昵称、灵宠编号或性格。首发相同时复用结果。
  const speed=petBattleSpeed({kind:pet.kind,stage,nature:natureOf(pet)});
  const lineup=ready.map(y=>{
   const st=fightStage(y.pet)!;
   return {kind:y.pet.kind,stage:st,level:petLevelOf(y.pet),hp:y.hp.hp,max:y.hp.max,
    speed:y.pet===pet?speed:petBattleSpeed({kind:y.pet.kind,stage:st,nature:natureOf(y.pet)})};
  });
  return [{playerId:q.id,name:q.name,kind:pet.kind,stage,speed,level:petLevelOf(pet),hp:hp.hp,max:hp.max,wounded:isWounded(pet,hp),...(recovering(pet,hp)?{recovering:true}:{}),...(guardRecovering(pet,hp)?{guardRecovering:true}:{}),...(guard.standIn?{standIn:true}:{}),
   tired:false,busy:false,/** 团体斗法：对方现在能派出几只（最多 3） */team:ready.length,lineup,...(defendBusyUntil(pet)>now?{fighting:true}:{})}];
 }).sort((x,y)=>stageRank[y.stage]-stageRank[x.stage]||y.level-x.level||x.name.localeCompare(y.name,'zh-CN'));
 // a pet's name is seen only by its owner, so the other side's is left out
 const withBot=<T,>(x:T)=>x as T&{bot?:PetBotLog['bot']};
 const battles=(h?.battles??[]).map(b=>{const side=(b.attacker.playerId===p?.id?0:1) as 0|1;
  const rope=side===0?ropeOffer(s,p,b,now):undefined;
  return withBot({...b,attacker:side===0?b.attacker:{...b.attacker,name:''},defender:side===1?b.defender:{...b.defender,name:''},attackerName:names.get(b.attacker.playerId)??'',defenderName:names.get(b.defender.playerId)??'',side,ropeOffer:rope??null})});
 // 人机战报单独存，这里按时间并进战报列表，页面照常回放；傀儡的名字就是对手名
 if(h?.botBattles?.length){battles.push(...h.botBattles.map(b=>({...b,attackerName:p?.name??'',defenderName:b.defender.name,side:0 as const,ropeOffer:null})));battles.sort((x,y)=>y.at-x.at)}
 // 自己出招打到一半：页面据此打开（或回到）约战房间；种子和双方的详细数值只在房间里
 const manual=h?.manual?{id:h.manual.id,at:h.manual.at,until:h.manual.at+manualOpenMs,targetName:names.get(h.manual.targetId)??'',size:h.manual.attackers.length,winOpenAtStart:h.manual.winOpenAtStart}:null;
 const count=battleCounter(now),sorties=count(h?.sorties);
 const banReason=p?petBattleBanReason(s,p.id):null;
 return {pets,opponents,battles,manual,/** 防守阵容（2026-12-12）：设了的、现在还在的，按先后 */guards:(h?.guards??[]).filter(id=>pets[id]),unseen:banReason?0:battles.filter(b=>b.side===1&&Math.max(b.at,b.rope?.at??0)>(h?.battleSeenAt??0)).length,seenAt:h?.battleSeenAt??0,capture:captureView(s,a,now),
  practice:practiceState(h?.practiceFullAt,now),
  sortiesToday:sorties.today,sortiesWeek:sorties.week,sorties:sortieState(L,h?.sorties,now),limits:L,rewards:rewardsOf(s),/** 斗法场地（v72）：开关、出现权重、固定场地，说明里按它算几率 */fields:fieldView(s,now),banReason,block:banReason??sortieBlock(L,h,now)??null,
  // 活动进行中也能斗法（2026-12-11 宗主），busy 只为旧页面保留
  raid:petRaidView(s,a,now),cup:petCupView(s,a,now),busy:false,potions:potionsOf(s),buffs:buffsOf(s),buffsOn:{raid:buffUntil(h?.buffs?.raid,now)||null,regen:buffUntil(h?.buffs?.regen,now)||null},owner,banTargets,overview:owner?clubOverview(s,count,members):null,reviveTargets:owner?reviveTargets(s,guests,gamesFor,now,hourShare(L)):[],boostTargets:owner?boostTargets(s,members):[],potionsHeld:{heal:h?.potions?.heal??0,revive:h?.potions?.revive??0},buffsHeld:{raid:h?.potions?.raid??0,regen:h?.potions?.regen??0},potionHoldLimit,duel:petDuelView(s,p,now,mine),learning:petSkillView(s,a),bots:botView(s,p)};
}
