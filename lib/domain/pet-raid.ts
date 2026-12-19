import {petSlots,receivePet} from './pet-storage';
import {z} from 'zod';
import {parseDomainCommand} from './command-contract';
import {appendPetLedger,petCoinBalance} from './treasure-ledger';
import type {RealmLedger} from './realm-rating';
import {countedGames,gamesOf,holding,member,newPet,petOf,storageClock} from './pets';
import {activeCapture} from './pet-capture-rules';
import {inDuel} from './pet-duel-store';
import {battleSide,fightStage,hpRate,isWounded,keepSorties,limitsOf,petHp,raidBuffOn,setFight,sortieBlock,sortieState} from './pet-battle';
import {withoutScrolls} from './pet-practice-books';
import {battleBuffs,battleRulesVersion,sortieShare,woundHealAt} from './pet-battle-rules';
import {bossFighter,raidLeadRanks,raidPrizes,raidTeamLimit,raidRewardOf,rewardCoins,rewardEgg,leadRanks,type RaidReward,raidQueue,raidRulesVersion,timelineOf,escortsAfter,type RaidEvent,type RaidBoss,type RaidBossFighter,type RaidFighter} from './pet-raid-rules';
import {coalSwap,bellMult,coopAt,coopWindows,emptyBag,emptyXmas,energyNow,flakeRule,flakesOf,giftName,giftOf,giftPerDay,hornNo,nextEase,thiefAt,thiefRule,thiefSpots,treeFloor,treeNeed,treeRule,xmasAoe,xmasCoalKing,xmasDecoy,xmasDefaults,xmasEndAt,xmasFirstHead,xmasHornCoins,xmasHp,xmasLevel,xmasMaxMult,xmasOpenEnergy,xmasShop,xmasShopDays,xmasSleigh,xmasSock,xmasStages,xmasTune,type Gift,type XmasState,type XmasGood} from './pet-raid-xmas';
import {breathOf,edgeByRank,featuredDraw,headsOf,jiuyingDefaults,jiuyingHeads,jiuyingKind,jiuyingLeadIndex,jiuyingStages,median,meritEvent,meritOf,rosterPower,raidDay,raidHour,raidEventIds,raidEvents,seedOf,stageStartOf,tideAt,tuneOf,weightedDraw,zaochiPhase,type JiuyingTune,type RaidMech,type RaidMechKind,type RaidRole} from './pet-raid-events';
import {seededRandom} from './pet-battle-rules';
import {isXiongshuiPet,petFruitItem,petInfo,petLevelOf,petPeachItem,type PetHolding,type PetKind} from './pet-catalog';
import {wisdomLimit} from './pet-support';
import {isClubOwner} from './ownership';
import {madridDateTime} from '../time-planning';
import {fail,type Account,type State} from './types';

/** 首领战 (docs/PET_RAID.md, 2026-12-11 宗主): the owner opens it with an end time; three 护法 one after another, then
 * 白泽, all at Lv.100. A member pays a few 灵兽币 a go and sends up to raidTeamLimit (6) of their pets at once against
 * the boss on now; the pets fight with their own 气血 and keep what is left.
 *
 * 实时: a go is fought once when it starts (pet-raid-rules.ts raidFight), but its moves land on the clock
 * (raidTimeline), and everyone's goes against the same boss count together in time order (raidQueue). advanceRaid plays
 * the clock forward: the move that brings the boss to 0 ends every go still going at that moment (their pets keep the
 * 气血 they had then) and brings on the next boss; 白泽 falling hands out the prizes, once. Pages work out the 气血 between
 * saves the same way (petRaidView, app/pet-raid.tsx), so a save is needed only when a go starts, ends or a boss falls:
 * on the next write (lib/domain/commands.ts) or read (lib/club-maintenance.ts). */
export type RaidCast={kind:string;role:'护法'|'首领'}[];
/** 三大护法，再是白泽。 */
export const raidCast:RaidCast=[{kind:'wolf',role:'护法'},{kind:'panda',role:'护法'},{kind:'leopard',role:'护法'},{kind:'baize',role:'首领'}];
/** 首领都是 Lv.100 出场；白泽防御 ×3（2026-12-11 宗主：宗主会发奖励加速），每 3 招群攻一次。 */
/** 白泽身边的三护法（2026-12-11 宗主）：各 1 万气血，全宗共享、倒下就没了（2026-12-12），和白泽一起上；灵宠随机打白泽或还没倒的护法。 */
export const raidDefaults={price:5,guardianHp:50000,bossHp:100000,escortHp:10000,
 guardian:{level:100,boost:0.7,guard:1},boss:{level:100,boost:0.9,guard:3,aoe:3,aoeName:'万象天辉'}} as const;
/** 名次奖励（表在 pet-raid-rules.ts，页面也要用）：默认第 1 名白泽蛋，第 2–6 名随机一颗护法蛋；灵兽币按名次，第 11 名起参与奖。宗主可以改（petRaidEdit）。 */
export {raidPrizes,raidTeamLimit};
export const raidFeedLimit=30;

/** One go: what it takes to fight it again, and how far it has counted (`done` moves, `dealt` 气血 off the boss and,
 * at 白泽, off its escorts too, as far as their shared 气血 went: that counts for the ranking but not against 白泽). */
export type RaidLog={id:string;playerId:string;at:number;v:number;bv:number;seed:number;stage:number;boss:RaidBossFighter;team:RaidFighter[];/** 跳过的时刻（2026-12-15）：之后的招都在这一刻落下 */skip?:number;
 petIds:string[];end:number;done:number;dealt:number;/** 白泽的三护法，开打时的样子（气血是那一刻全宗共享的） */escorts?:RaidFighter[];/** it ended early: the boss fell (to this go or another) or time ran out */cut?:boolean;won?:boolean;
 /** 九婴活动（2026-12-15）：逆势加成、本队强度、当天前几次全额功勋、羿弓 ×2、这一场的功勋 */edge?:number;power?:number;full?:boolean;bow?:boolean;merit?:number;/** 这一队有几只是当天的特攻灵宠 */feat?:number;
 /** 霜鹿劫礼：打完掉的礼盒、用掉了铃铛、顶着谁砸的雪帽上场（只是样子）、按伤害得的雪晶 */gift?:Gift&{swap?:true};flakes?:number;bell?:boolean;snow?:string};
export type RaidPrize={playerId:string;rank:number;damage:number;coins:number;egg?:{kind:string;petId:string};/** 九婴活动：功勋，和抽签另得的灵蛋 */merit?:number;extra?:{kind:string;petId:string;why:string}[]};
/** 九婴活动的阶段奖励：倒下的是第几关、这一关出过手的人（各得 coins 灵兽币）、抽中这一害灵蛋的人 */
export type RaidStageReward={stage:number;at:number;coins:number;players:string[];eggs:{playerId:string;kind:string;petId:string}[]};
export type RaidBossEntry=RaidBoss&{role:RaidRole;downAt?:number;downBy?:string;/** 九婴活动：哪一关（封豨……金乌）、首领机制、射日没有血条 */id?:string;mech?:RaidMechKind;endless?:true};
export type PetRaid={id:string;by:string;at:number;endAt:number;price:number;stage:number;
 bosses:RaidBossEntry[];
 damage:Record<string,{d:number;at:number;hits:number}>;
 feed:{at:number;playerId:string;stage:number;damage:number;pets:number;down?:boolean;merit?:number}[];
 /** 哪一场活动（2026-12-15 宗主可选）：没有就是昆仑，下面的九婴字段都没有 */event?:'jiuying'|'xmas';
 /** 霜鹿劫礼（2026-12-19，pet-raid-xmas.ts）：体力、礼盒、雪晶、圣诞树、断角；凶水灵蛋是哪一场九婴开出来的（照常上架） */xmas?:XmasState;xiongshuiFrom?:string;
 /** 九婴活动：潮汐、九首和抽签都从它推出来 */seed?:number;/** 宗主改过的九婴规则数字（tuneOf） */tune?:Partial<JiuyingTune>;
 /** 九婴活动：每人的功勋（达到这个数的时间，排名同分先到的在前）、当天出手次数（马德里日界线）、最近一队的强度、各关出手次数、射日伤害 */
 merit?:Record<string,{m:number;at:number}>;/** 收回保底功勋（2026-12-15）：每人已经收回了多少 */floorBack?:Record<string,number>;daily?:Record<string,{day:string;n:number}>;power?:Record<string,number>;stageHits?:Record<string,Record<string,number>>;
 sun?:Record<string,{d:number;at:number;hits:number}>;
 /** 羿弓：这一轮蓄力出过手的人，和每次蓄满开的窗口 */bow?:{by:string[];fired:{at:number;until:number;by:string}[]};
 /** 九婴长头的计时起点（最近一次斩头、长头或九婴出场） */jy?:{mark:number};
 /** 特攻：哪个小时抽到哪几种（键是 raidHour；那一小时第一次出手时定下，之后不变；只留最近 48 个）。早先的键是日期 */featured?:Record<string,string[]>;
 /** 每人领到第几个功勋里程碑 */milestones?:Record<string,number>;stageRewards?:RaidStageReward[];
 /** 最终结算的抽签（九婴灵蛋第二颗、金乌灵蛋） */lottery?:{playerId:string;kind:string;petId:string;why:string}[];
 /** 球友攻击加成：每只出战灵宠的伤害 ×这个，宗主实时调（2026-12-11），没有就是 1 */atk?:number;
 /** 宗主改过的奖励（raidRewardOf） */reward?:RaidReward;
 /** 白泽身边三护法的全宗共享气血（第一次在白泽这一关出手时放上，顺序同护法） */escorts?:{hp:number;max:number;downAt?:number;downBy?:string}[];
 /** 宗主取消了资格的球友（2026-12-11）：不能再出手；打出的伤害照样算在首领身上，但不进排行榜、不领奖；宗主可以恢复 */excluded?:string[];
 /** goes still being fought */live:RaidLog[];
 /** each member's last finished go, to watch again */logs:Record<string,RaidLog>;wonAt?:number;stoppedAt?:number;prizes?:RaidPrize[]};

const id=z.string().min(1).max(80),requestId=z.string().uuid(),hp=z.number().int().min(1).max(100000000);
/** event：哪一场活动（2026-12-15），不带就是昆仑；九婴活动的 guardianHp 是每一害的气血，bossHp 是九婴的 */
export const petRaidStartInput=z.object({event:z.enum(raidEventIds).optional(),/** 霜鹿劫礼不填就按 xmasEndAt */endAt:z.number().int().optional(),price:z.number().int().min(0).max(1000).optional(),guardianHp:hp.optional(),bossHp:hp.optional()}).strict();
/** 防御倍数（2026-12-11 宗主可以实时调）：0.5–10 倍，按一位小数算。 */
const guard=z.number().min(0.5).max(10).transform(x=>Math.round(x*10)/10);
/** 首领的防御倍数可以调到 20（2026-12-15 宗主：防御再加点） */
const bossGuardInput=z.number().min(0.5).max(20).transform(x=>Math.round(x*10)/10);
const coin=z.number().int().min(0).max(10000);
/** 奖励（2026-12-11 宗主可以改）：从第 1 名起最多 50 个名次的灵兽币，之后每人一样多；护法灵蛋、白泽灵蛋（2026-12-12）各是第几名到第几名，
 * 都是 0 就不发，两段不能重叠（petRaidEdit 查，旧页面不带白泽灵蛋的名次）。 */
const ranks=z.tuple([z.number().int().min(0).max(200),z.number().int().min(0).max(200)]),ranksOk=([a,b]:[number,number])=>a===0&&b===0||a>=1&&a<=b;
const rewardInput=z.object({coins:z.array(coin).min(1).max(50),rest:coin,eggs:ranks,lead:ranks.optional()}).strict()
 .refine(w=>ranksOk(w.eggs),{message:'护法灵蛋的名次要前小后大，不发就都填 0'})
 .refine(w=>!w.lead||ranksOk(w.lead),{message:'白泽灵蛋的名次要前小后大，不发就都填 0'});
/** 九婴活动的规则数字（2026-12-15 宗主可以改，只改带了的；pet-raid-events.ts JiuyingTune） */
const share=z.number().min(0).max(1),times=z.number().min(1).max(10);
const tuneInput=z.object({fengxiPer:z.number().min(0).max(2),fengxiFloor:z.number().min(0.5).max(10),bindEvery:z.number().int().min(2).max(20),bindRescue:z.number().min(0.05).max(5),
 drain:z.number().min(0).max(2),frenzyAt:share,frenzyHit:times,frenzyTaken:times,shieldMinutes:z.number().int().min(1).max(720),shieldTaken:z.number().min(0.05).max(1),spearCounter:z.number().min(0).max(2),
 regrowMinutes:z.number().int().min(5).max(1440),tideMult:times,bowNeed:z.number().int().min(1).max(200),bowMinutes:z.number().int().min(1).max(120),bowMult:times,edgeMax:times,dailyCap:z.number().int().min(0).max(1000),shareSorties:z.number().int().min(0).max(1),roundCap:z.number().int().min(3).max(400),roundHit:z.number().min(0).max(1),featCount:z.number().int().min(0).max(10),featAtk:times,featGuard:times,
 meritBase:z.number().int().min(0).max(100000),meritPer:z.number().min(0).max(10000),meritPow:z.number().min(0.3).max(1),dailyFull:z.number().int().min(0).max(100),dailyLate:share,
 milestones:z.array(z.number().int().min(1).max(100000000)).max(10),milestoneCoins:z.array(coin).max(10),stageCoins:coin,stageEggs:z.number().int().min(0).max(10),
 lotteryMerit:z.number().int().min(0).max(100000000),sunLottery:z.number().int().min(0).max(10)}).partial().strict()
 .refine(t=>!t.milestones||t.milestones.every((x,i)=>i===0||x>t.milestones![i-1]),{message:'功勋里程碑要从小到大'});
export const petRaidEditInput=z.object({endAt:z.number().int().optional(),price:z.number().int().min(0).max(1000).optional(),hp:hp.optional(),guardianGuard:bossGuardInput.optional(),bossGuard:bossGuardInput.optional(),/** 各关首领的气血上限（2026-12-15 宗主可改）：键是第几关（从 0 起） */maxHp:z.record(z.string().regex(/^\d+$/),hp).optional(),/** 首领的伤害倍数（2026-12-15 宗主：还没倒下的都改成这个） */bossHit:z.number().min(0.1).max(10).optional(),/** 收回保底功勋（2026-12-15 宗主：之前保底太高） */floorBack:z.literal(true).optional(),atk:guard.optional(),reward:rewardInput.optional(),
 /** 九婴活动的规则数字 */tune:tuneInput.optional(),
 /** 取消（on）或恢复某位参战球友的排名资格 */exclude:z.object({playerId:id,on:z.boolean()}).strict().optional(),
 /** 撤回某位球友打在现在这位首领身上的伤害：首领加回这么多气血，他的伤害扣掉这么多 */revoke:z.object({playerId:id,amount:hp}).strict().optional()}).strict();
export const petRaidStopInput=z.object({}).strict();
export const petRaidHitInput=z.object({petIds:z.array(id).min(1).max(50),expectedPrice:z.number().int().min(0).max(1000),requestId,/** 九婴活动：射金乌（和九婴同时出场） */sun:z.boolean().optional()}).strict();
/** 跳过自己正在打的这一场（2026-12-15 宗主：画面和灵宠都跳过然后回来） */
export const petRaidSkipInput=z.object({goId:id}).strict();
/** 霜鹿劫礼：拿雪球砸一位球友，他下一队灵宠顶着雪帽上场（只是样子，不影响战斗） */
export const petRaidSnowInput=z.object({playerId:id}).strict();
/** 霜鹿劫礼：给圣诞树挂灯；找礼物小贼（第几个藏身处）；小铺兑换（带上看到的价，防止改价以后换错） */
export const petRaidLampInput=z.object({}).strict();
export const petRaidSearchInput=z.object({spot:z.number().int().min(0).max(thiefSpots.length-1)}).strict();
export const petRaidShopInput=z.object({item:z.enum(xmasShop.map(x=>x.id) as [string,...string[]]),expectedPrice:z.number().int().min(0),requestId}).strict();
const schemas={petRaidSnow:petRaidSnowInput,petRaidLamp:petRaidLampInput,petRaidSearch:petRaidSearchInput,petRaidShop:petRaidShopInput,petRaidStart:petRaidStartInput,petRaidEdit:petRaidEditInput,petRaidStop:petRaidStopInput,petRaidHit:petRaidHitInput,petRaidSkip:petRaidSkipInput};

export const raidOf=(s:Pick<State,'settings'>)=>s.settings.petRaid;
/** Open for new goes now. */
export const raidOn=(r:PetRaid|undefined,now:number):r is PetRaid=>!!r&&!r.wonAt&&!r.stoppedAt&&now<r.endAt;
/** 射日那一关（金乌）在第几关；昆仑没有 */
export const sunIndex=(r:Pick<PetRaid,'event'|'bosses'>)=>meritEvent(r)?r.bosses.findIndex(b=>b.endless):-1;
/** 金乌和九婴同时出场（2026-12-15 用户：金乌排行榜也搞出来，同时打，九婴没了就结束活动）：九婴这一关还没倒，就能选打九婴还是射金乌 */
/** 霜鹿劫礼：七关都打完以后，剩下的时间可以追雪橇 */
const sleighOpen=(r:Pick<PetRaid,'bosses'|'stage'|'wonAt'>)=>!r.wonAt&&r.bosses[r.stage]?.downAt!==undefined;
export const sunOpen=(r:Pick<PetRaid,'event'|'bosses'|'stage'|'wonAt'>)=>r.event==='xmas'?sleighOpen(r):sunIndex(r)>=0&&!r.wonAt&&r.stage===jiuyingLeadIndex&&r.bosses[jiuyingLeadIndex]?.downAt===undefined;
/** Over, won or not: what comes after it (the 昆仑灵蛋 in the shop) may open. */
export const raidOver=(s:Pick<State,'settings'>,now:number)=>{const r=raidOf(s);return !!r&&!raidOn(r,now)};
const maxDays=7;
function endTime(endAt:number|undefined,now:number){
 if(endAt===undefined)fail('请填结束时间');
 if(endAt<=now+60000)fail('结束时间要在一分钟以后');
 if(endAt>now+maxDays*86400000)fail(`首领战最长 ${maxDays} 天`);
 return endAt;
}
function owner(s:State,a:Account){if(!isClubOwner(s,a))fail('403: 只有宗主可以开关首领战')}

/** Where each pet of a go stands after its `done` moves. */
const teamAfter=(f:RaidLog)=>f.done?timelineOf(f).steps[f.done-1].hp.team:f.team.map(x=>x.hp);

/** 一招落下：扣这一关首领（和白泽护法）的气血，记进这一场和累计伤害；返回这一关的首领 */
function land(r:PetRaid,f:RaidLog,e:RaidEvent){
 // 每一场打的是它自己那一关：九婴这一关时，有的人打九婴、有的人射金乌（2026-12-15）
 const boss=r.bosses[f.stage]??r.bosses[r.stage];
 const heads=boss.mech==='jiuying'?headsOf(boss.hp,boss.max):0;
 // 射日没有血条（2026-12-15）：伤害照算，金乌的气血不扣，永远不倒
 if(boss.endless){if(e.delta>0){f.dealt+=e.delta;const m=r.damage[f.playerId]??{d:0,at:e.t,hits:0};r.damage[f.playerId]={...m,d:m.d+e.delta,at:e.t};
  const sun=(r.sun??={})[f.playerId]??{d:0,at:e.t,hits:0};r.sun[f.playerId]={...sun,d:sun.d+e.delta,at:e.t}}}
 else if(e.delta>0){const d=Math.min(e.delta,boss.hp);boss.hp-=d;f.dealt+=d;
  if(d>0){const m=r.damage[f.playerId]??{d:0,at:e.t,hits:0};r.damage[f.playerId]={...m,d:m.d+d,at:e.t}}}
 else if(e.delta<0)boss.hp=Math.min(boss.max,boss.hp-e.delta);
 if(heads&&r.jy&&headsOf(boss.hp,boss.max)<heads)r.jy.mark=e.t;
 // 护法的气血也是全宗共享的：打掉的（最多打到 0）算进这一场的伤害和排名，不扣白泽的气血；倒下就没了
 if(e.esc&&r.escorts){const {hp,took}=escortsAfter(r.escorts.map(x=>x.hp),r.escorts.map(x=>x.max),e.esc),d=took.reduce((n,x)=>n+x,0);
  r.escorts.forEach((x,k)=>{x.hp=hp[k];if(x.hp<=0&&x.downAt===undefined){x.downAt=e.t;x.downBy=f.playerId}});
  if(d>0){f.dealt+=d;const m=r.damage[f.playerId]??{d:0,at:e.t,hits:0};r.damage[f.playerId]={...m,d:m.d+d,at:e.t}}}
 f.done=e.i+1;
 return boss;
}
/** Play the clock forward to `now` (no further than the end time). `dry` works on a copy for a page: no pets, 灵兽币 or
 * prizes touched. Returns whether anything a save needs happened: a go ended, a boss fell, or the end time passed. */
export function advanceRaid(s:State,r:PetRaid,now:number,actor:string,random:()=>number=Math.random,dry=false){
 r.live??=[];
 if(r.event==='xmas')return advanceXmas(s,r,now,actor,dry);
 let decisive=false;const until=Math.min(now,r.endAt);
 for(;;){
  if(r.wonAt||!r.live.length)break;
  let fell=false;
  for(const e of raidQueue(r.live.map(f=>({f,events:timelineOf(f).events})),until)){
   const f=e.f,boss=land(r,f,e);
   if(!boss.endless&&boss.hp<=0){
    boss.hp=0;boss.downAt=e.t;boss.downBy=f.playerId;fell=true;decisive=true;
    for(const g of r.live)finishGo(s,r,g,e.t,{cut:g.done<timelineOf(g).events.length,won:g===f},dry,actor);
    r.live=[];
    // 九婴活动：每倒下一害（含九婴）发阶段奖励
    if(r.event==='jiuying'&&!dry)stageReward(s,r,f.stage,e.t,actor);
    // 九婴倒下活动就结束（2026-12-15 用户：九婴没了就结束了活动）：射金乌的那几场一起收尾，马上按功勋和射日伤害结算
    if(r.event==='jiuying'&&boss.mech==='jiuying'){r.wonAt=e.t;if(!dry)settleJiuying(s,r,e.t,actor)}
    else if(r.stage<r.bosses.length-1){r.stage++;if(r.bosses[r.stage].mech==='jiuying')r.jy={mark:e.t}}
    else{r.wonAt=e.t;if(!dry)settleRaid(s,r,e.t,actor,random)}
    break;
   }
  }
  if(!fell)break;
 }
 // goes played out to the end, or stopped by the end time or by the owner
 const stop=now>=r.endAt?r.endAt:r.stoppedAt;
 for(const f of [...r.live]){const t=timelineOf(f);
  if(f.done>=t.events.length&&t.end<=now||stop!==undefined){finishGo(s,r,f,Math.min(t.end,stop??Infinity),{cut:f.done<t.events.length},dry,actor);r.live=r.live.filter(x=>x!==f);decisive=true}}
 // 九婴活动打到结束时间：九婴倒下了就按功勋结算（射日比到最后一刻）；没倒就不发最终奖励
 if(jiuyingDone(r,now)){r.wonAt=r.endAt;if(!dry)settleJiuying(s,r,r.endAt,actor);decisive=true}
 return decisive;
}
/** 霜鹿劫礼（2026-12-19）：首领倒了马上换下一关，气血按这一关出过手的人数和打得快慢定；圣诞树重新点。七关打完以后追雪橇，
 * 到结束时间按功勋结算，首领没打完也结算。 */
function advanceXmas(s:State,r:PetRaid,now:number,actor:string,dry:boolean){
 let decisive=false;const x=r.xmas??=emptyXmas(),last=xmasStages.length-1;
 for(;!r.wonAt;){
  let fell=false;
  for(const e of raidQueue(r.live.map(f=>({f,events:timelineOf(f).events})),Math.min(now,r.endAt))){
   const f=e.f,b=land(r,f,e);if(b.endless)continue;
   // 断角：气血过半断一角，打倒再断一角
   if(b.mech==='horns'&&b.hp<=b.max/2&&!x.horns.some(h=>h.n===hornNo(f.stage,true))){breakHorn(s,r,f.stage,true,e.t,f.playerId,actor,dry);decisive=true}
   if(b.hp>0)continue;
   b.hp=0;b.downAt=e.t;b.downBy=f.playerId;fell=decisive=true;
   if(b.mech==='horns')breakHorn(s,r,f.stage,false,e.t,f.playerId,actor,dry);
   for(const g of r.live)finishGo(s,r,g,e.t,{cut:g.done<timelineOf(g).events.length,won:g===f},dry,actor);
   r.live=[];
   const came=Object.keys(r.stageHits?.[f.stage]??{}).filter(id=>!r.excluded?.includes(id));
   for(const id of came){const bag=x.bags[id]??=emptyBag();bag.flakes+=flakeRule.down;bag.earned+=flakeRule.down}
   if(!dry){payHorns(s,r,f.stage,e.t,actor);stageReward(s,r,f.stage,e.t,actor)}
   if(r.stage<last){
    const head=came.length||xmasFirstHead,ease=nextEase(x.stages[r.stage]?.ease??1,e.t-stageStartOf(r,r.stage));
    r.stage++;x.stages[r.stage]={head,ease};x.tree={lamps:0,tier:0};
    const next=r.bosses[r.stage];next.max=next.hp=xmasHp(r.stage,head,ease);
   }
   break;
  }
  if(fell)continue;
  const shut=now>=r.endAt,stop=r.stoppedAt??(shut?r.endAt:undefined);
  for(const f of [...r.live]){const t=timelineOf(f);
   if(f.done>=t.events.length&&t.end<=now||stop!==undefined){finishGo(s,r,f,Math.min(t.end,stop??Infinity),{cut:f.done<t.events.length},dry,actor);r.live=r.live.filter(y=>y!==f);decisive=true}}
  if(r.stoppedAt===undefined&&shut){decisive=true;if(!dry)payHorns(s,r,r.stage,r.endAt,actor);r.wonAt=r.endAt;if(!dry)settleXmas(s,r,r.endAt,actor)}
  break;
 }
 return decisive;
}
/** 断一角：记下谁断的；打过这一关驯鹿的人各得 xmasHornCoins，之后再来的在它倒下或活动结束时补发（payHorns） */
function breakHorn(s:State,r:PetRaid,stage:number,half:boolean,at:number,by:string,actor:string,dry:boolean){
 const n=hornNo(stage,half);r.xmas!.horns.push({n,at,by,players:[]});
 if(dry)return;
 s.audits.push({id:crypto.randomUUID(),at,actor,action:'petRaidStage',reason:`霜鹿劫礼：极夜驯鹿断第 ${n} 角，打过它的人各 ${xmasHornCoins} 灵兽币`,changes:{raidId:r.id,stage,horn:n,by}});
 payHorns(s,r,stage,at,actor);
}
function payHorns(s:State,r:PetRaid,stage:number,at:number,actor:string){
 const came=Object.keys(r.stageHits?.[stage]??{}).filter(id=>raidPlayer(s,r,id)).sort();
 for(const h of r.xmas?.horns??[])if(Math.floor((h.n-1)/2)===stage-5)for(const playerId of came)if(!h.players.includes(playerId)){
  h.players.push(playerId);
  appendPetLedger(s,{playerId,delta:xmasHornCoins,kind:'prize',reason:`首领战：极夜驯鹿断第 ${h.n} 角`,actor,at,requestId:`pet-raid:${r.id}:horn:${h.n}:${playerId}`});
 }
}
/** 出手得的雪晶：按伤害折算（flakesOf），每天最多 flakeRule.day；被取消资格的没有 */
function goFlakes(r:PetRaid,log:RaidLog){
 if(r.excluded?.includes(log.playerId))return 0;
 const x=r.xmas??=emptyXmas(),bag=x.bags[log.playerId]??=emptyBag(),sleigh=!!r.bosses[log.stage]?.endless,today=raidDay(log.at);
 if(bag.day?.day!==today)bag.day={day:today,n:0};
 if(log.dealt>0)bag.day.k=(bag.day.k??0)+1;
 const n=Math.min(flakesOf(log.dealt,sleigh?xmasSleigh.ref:xmasStages[log.stage].ref,sleigh,(bag.day.k??0)<=flakeRule.first),Math.max(0,flakeRule.day-bag.day.n));
 bag.day.n+=n;bag.flakes+=n;bag.earned+=n;return n;
}
/** 礼盒落袋：灵兽币记账，灵果进储物戒（满了就算了），雪球、铃铛、煤记在这一场里；煤每攒 coalSwap.need 块换一次灵兽币。出手满 xmasSock.hits 次另发一次圣诞袜 */
function openGift(s:State,r:PetRaid,log:RaidLog,at:number,actor:string){
 const g=log.gift,playerId=log.playerId;if(!g||!raidPlayer(s,r,playerId))return;
 const x=r.xmas??=emptyXmas(),bag=x.bags[playerId]??=emptyBag(),pay=(delta:number,reason:string,tag:string)=>appendPetLedger(s,{playerId,delta,kind:'prize',reason,actor,at,requestId:`pet-raid:${r.id}:${tag}`});
 bag.boxes++;
 if(g.kind==='coins')pay(g.n,'首领战礼盒','gift:'+log.id);
 else if(g.kind==='fruit'){const h=holding(s.players.find(p=>p.id===playerId)!),was=h.fruits??0;h.fruits=Math.max(was,Math.min(petFruitItem.holdLimit,was+g.n));
  s.audits.push({id:crypto.randomUUID(),at,actor,action:'petRaidGift',reason:`首领战礼盒：${giftName(g)}`,changes:{raidId:r.id,playerId,fruits:h.fruits-was}})}
 else if(g.kind==='ball')bag.balls+=g.n;
 else if(g.kind==='bell')bag.bells+=g.n;
 else{bag.coal+=g.n;if(bag.coal%coalSwap.need===0){g.swap=true;pay(coalSwap.coins,`首领战礼盒：攒够 ${coalSwap.need} 块煤，圣诞老人心软了`,'coal:'+log.id)}}
 bag.last={...g,at};
 if(!x.socks[playerId]&&(r.damage[playerId]?.hits??0)>=xmasSock.hits){x.socks[playerId]=true;pay(xmasSock.coins,`首领战圣诞袜：出手满 ${xmasSock.hits} 次`,'sock:'+playerId)}
}
/** 霜鹿劫礼结算（结束时间到）：按功勋名次只发灵兽币，不发灵蛋（2026-12-19 宗主）；煤最多的人拿安慰奖。宗主上榜不领奖 */
function settleXmas(s:State,r:PetRaid,at:number,actor:string){
 if(r.prizes)return;
 const w=raidRewardOf(r),ranking=raidPaid(raidRanking(r),raidHost(s)).filter(x=>x.paid!==null&&raidPlayer(s,r,x.playerId));
 r.prizes=ranking.map(({playerId,rank,damage,merit,paid})=>{
  const coins=rewardCoins(w,paid!);
  if(coins)appendPetLedger(s,{playerId,delta:coins,kind:'prize',reason:`首领战功勋第 ${rank} 名${paid!==rank?`（宗主不领奖，按第 ${paid} 名发）`:''}`,actor,at,requestId:`pet-raid:${r.id}:${playerId}`});
  return {playerId,rank,damage,coins,merit};
 });
 const bags=r.xmas?.bags??{},king=ranking.map(x=>({playerId:x.playerId,coal:bags[x.playerId]?.coal??0})).sort((a,b)=>b.coal-a.coal)[0];
 if(king?.coal){r.xmas!.coalKing=king;appendPetLedger(s,{playerId:king.playerId,delta:xmasCoalKing,kind:'prize',reason:`首领战：攒煤最多（${king.coal} 块）`,actor,at,requestId:`pet-raid:${r.id}:coal-king`})}
 s.audits.push({id:crypto.randomUUID(),at,actor,action:'petRaidWin',reason:'霜鹿劫礼结算：按功勋发灵兽币',changes:{raidId:r.id,players:r.prizes.length,...(king?.coal?{coalKing:king}:{})}});
}
/** 霜鹿劫礼的协力玩法共用的检查：活动开着、没被取消资格 */
function xmasTurn(s:State,a:Account,now:number,verb:string){
 const p=member(s,a,verb),r=raidOf(s);if(!r||r.event!=='xmas')fail('现在没有霜鹿劫礼');
 advanceRaid(s,r,now,a.id);if(!raidOn(r,now))fail('活动已经结束了');
 if(r.excluded?.includes(p.id))fail('宗主取消了你这次首领战的资格');
 const x=r.xmas!;return {p,r,x,bag:x.bags[p.id]??=emptyBag()};
}
/** 挂灯和抓小贼只在开放的时段里（coopWindows） */
function coopOpen(r:PetRaid,now:number,what:string){
 const {open,next}=coopAt(coopWindows(r.at,r.endAt),now);if(open)return;
 fail(next?`${what}还没开，下次 ${madridDateTime(next.from).slice(5,16).replace('-','月').replace('T','日 ')} 开`:`${what}这次活动已经开完了`);
}
/** 往这一关的树上添 n 盏灯；够一档就削首领：一层降防御（mechFor），二、三层削气血，最多削到还剩 treeFloor */
function lightUp(s:State,r:PetRaid,n:number,at:number,actor:string){
 const x=r.xmas!,b=r.bosses[r.stage],t=x.tree,head=x.stages[r.stage]?.head??xmasFirstHead;if(b.downAt!==undefined)return;
 t.lamps+=n;
 while(t.tier<treeRule.tiers.length&&t.lamps>=treeNeed(t.tier,head)){
  const tier=treeRule.tiers[t.tier++],cut='cut' in tier?Math.max(0,Math.min(Math.round(b.max*tier.cut),b.hp-Math.round(b.max*treeFloor))):0;b.hp-=cut;
  s.audits.push({id:crypto.randomUUID(),at,actor,action:'petRaidStage',reason:`霜鹿劫礼：圣诞树${tier.name}，${tier.effect}`,changes:{raidId:r.id,stage:r.stage,tier:t.tier,cut}});
 }
}
/** 挂一盏灯 */
export function petRaidLamp(s:State,a:Account,input:unknown,now:number){
 petRaidLampInput.parse(input);const {p,r,x,bag}=xmasTurn(s,a,now,'挂灯');coopOpen(r,now,'挂灯');
 if(r.bosses[r.stage].downAt!==undefined)fail('七关都打完了，树已经全亮');
 if(x.tree.tier>=treeRule.tiers.length)fail('这一关的树已经全亮了，下一关再来');
 const today=raidDay(now),was=x.lit[p.id],n=was?.day===today?was.n:0;
 if(n>=treeRule.perDay)fail(`这次已经挂了 ${treeRule.perDay} 盏，下次开放再来`);
 if(was&&now<was.at+treeRule.cool)fail(`隔 ${treeRule.cool/60000} 分钟才能再挂一盏`);
 x.lit[p.id]={day:today,n:n+1,at:now};bag.flakes+=treeRule.flakes;bag.earned+=treeRule.flakes;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petRaidLamp',reason:'首领战：给圣诞树挂灯',changes:{raidId:r.id,stage:r.stage}});
 lightUp(s,r,1,now,a.id);
}
/** 找礼物小贼：每次开放一人一次。找到了，这一轮找过的人都有雪晶，树上多几盏灯，换个地方重新藏 */
export function petRaidSearch(s:State,a:Account,input:unknown,now:number){
 const c=petRaidSearchInput.parse(input),{p,r,x,bag}=xmasTurn(s,a,now,'抓小贼'),t=x.thief,today=raidDay(now);coopOpen(r,now,'抓小贼');
 if(x.sought[p.id]?.day===today)fail('这次已经找过了，下次开放再来');
 if(t.out.includes(c.spot))fail(`${thiefSpots[c.spot]}已经有人找过了，换个地方`);
 const hit=thiefAt(r.seed??0,t.round)===c.spot,pay=(id:string,n:number)=>{const b=x.bags[id]??=emptyBag();b.flakes+=n;b.earned+=n};
 x.sought[p.id]={day:today,spot:c.spot,hit};bag.flakes+=thiefRule.search;bag.earned+=thiefRule.search;if(!t.by.includes(p.id))t.by.push(p.id);
 if(hit){for(const id of t.by)pay(id,thiefRule.share);pay(p.id,thiefRule.finder);
  x.thief={round:t.round+1,out:[],by:[],last:{at:now,by:p.id,spot:c.spot,n:t.by.length}}}
 else t.out.push(c.spot);
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petRaidSearch',reason:`首领战：在${thiefSpots[c.spot]}找礼物小贼${hit?'，抓到了':''}`,changes:{raidId:r.id,round:t.round,spot:c.spot,hit,...(hit?{players:t.by}:{})}});
 if(hit)lightUp(s,r,thiefRule.lamps,now,a.id);
}
/** 小铺什么时候关门：活动结束（或宗主提前结束）以后再开 xmasShopDays 天 */
export const xmasShopUntil=(r:Pick<PetRaid,'endAt'|'stoppedAt'>)=>Math.min(r.endAt,r.stoppedAt??Infinity)+xmasShopDays*86400000;
const shopOpen=(r:PetRaid|undefined,now:number)=>r?.event==='xmas'&&now<xmasShopUntil(r);
/** 活动小铺：用雪晶换。灵蛋来源「首领战」，不能卖；灵兽币记账 */
/** 小铺的道具直接放进储物戒；存满了就不换，不扣雪晶 */
function giveGood(h:PetHolding,good:XmasGood,n:number){
 const room=(held:number,max:number,name:string)=>{if(held+n>max)fail(`${name}最多存 ${max}，你有 ${held}，先用掉一些再来换`);return held+n};
 switch(good){
  case 'wisdom':h.potions={...h.potions,wisdom:room(h.potions?.wisdom??0,wisdomLimit,'悟道丹')};break;
  case 'peach':h.peaches=room(h.peaches??0,petPeachItem.holdLimit,petPeachItem.name);break;
  case 'fruit':h.fruits=room(h.fruits??0,petFruitItem.holdLimit,petFruitItem.name);break;
  case 'break':h.breaks=(h.breaks??0)+n;break;
  case 'pill':h.pills=(h.pills??0)+n;break;
  case 'quicken':h.quickensBought=(h.quickensBought??0)+n;break;
 }
}
export function petRaidShop(s:State,a:Account,input:unknown,now:number){
 const c=petRaidShopInput.parse(input),p=member(s,a,'在活动小铺兑换'),r=raidOf(s);if(!r||!shopOpen(r,now))fail('霜鹿小铺已经关门了');
 if(s.audits.some(x=>x.action==='petRaidShop'&&(x.changes as {requestId?:string}|undefined)?.requestId===c.requestId))return;
 advanceRaid(s,r,now,a.id);
 if(r.excluded?.includes(p.id))fail('宗主取消了你这次首领战的资格');
 const item=xmasShop.find(x=>x.id===c.item)!,bag=(r.xmas??=emptyXmas()).bags[p.id]??=emptyBag(),got=bag.bought?.[item.id]??0;
 if(c.expectedPrice!==item.price)fail('409: 价格已更新，请刷新后重新确认');
 if(got>=item.limit)fail(item.kind?'这颗灵蛋每人只能换一颗':`最多换 ${item.limit} 份，你已经换满了`);
 if(bag.flakes<item.price)fail(`雪晶不够：要 ${item.price}，你有 ${bag.flakes}`);
 if(item.good)giveGood(holding(p),item.good,item.n??1);
 bag.flakes-=item.price;(bag.bought??={})[item.id]=got+1;
 const egg=item.kind?giveEgg(s,p.id,item.kind,now):undefined;
 if(item.coins)appendPetLedger(s,{playerId:p.id,delta:item.coins,kind:'prize',reason:'霜鹿小铺：雪晶换灵兽币',actor:a.id,at:now,requestId:c.requestId});
 if(item.balls)bag.balls+=item.balls;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petRaidShop',reason:`霜鹿小铺：${item.price} 雪晶换${item.name}`,changes:{raidId:r.id,item:item.id,requestId:c.requestId,left:bag.flakes,...(egg?{egg}:{})}});
}
/** 霜鹿劫礼：砸雪球。雪球从礼盒里来；被砸的人下一队灵宠顶着雪帽上场，战况里写明是谁砸的 */
export function petRaidSnow(s:State,a:Account,input:unknown,now:number){
 const c=petRaidSnowInput.parse(input),{p,r,x,bag}=xmasTurn(s,a,now,'扔雪球');if(!bag.balls)fail('你手里没有雪球，出手开礼盒有机会拿到，小铺也能换');
 if(c.playerId===p.id)fail('不能砸自己');
 if(!s.players.some(y=>y.id===c.playerId&&y.enabled)||!r.damage[c.playerId])fail('只能砸这次出过手的道友');
 if(x.snow[c.playerId])fail('他头上已经顶着雪帽了，换个人砸');
 bag.balls--;x.snow[c.playerId]={by:p.id,at:now};x.throws=[{at:now,by:p.id,to:c.playerId},...x.throws].slice(0,20);
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petRaidSnow',reason:'首领战扔雪球',changes:{raidId:r.id,to:c.playerId}});
}
/** 九婴活动到了结束时间、九婴已经倒下、还没结算 */
const jiuyingDone=(r:PetRaid,now:number)=>r.event==='jiuying'&&!r.wonAt&&r.stoppedAt===undefined&&now>=r.endAt&&!r.live.length&&r.bosses[jiuyingLeadIndex]?.downAt!==undefined;
function finishGo(s:State,r:PetRaid,f:RaidLog,at:number,o:{cut?:boolean;won?:boolean},dry:boolean,actor='system'){
 const log:RaidLog={...f,...(o.cut?{cut:true}:{}),...(o.won?{won:true}:{})};
 // 功勋（九婴活动，2026-12-15）：保底 500 + 40×√(加成后伤害)，当天第 9 次起减半；按这一场打完时实际算到的伤害
 let merit:number|undefined;
 if(r.event==='xmas'){
  log.flakes=goFlakes(r,log);
  if(f.dealt>0&&(r.xmas?.bags[f.playerId]?.day?.k??0)<=giftPerDay)log.gift=giftOf(r.seed??0,f.id);
  // 还没打到一下首领就先倒了：体力退回来，不算白跑
  const e=r.xmas?.energy[f.playerId];if(o.cut&&f.dealt<=0&&e){const full=tuneOf(r).dailyCap;r.xmas!.energy[f.playerId]={...e,n:Math.min(full,e.n+1)}}
 }
 if(meritEvent(r)){merit=meritOf(f.dealt,f.full!==false,tuneOf(r));log.merit=merit;
  const m=(r.merit??={})[f.playerId]??{m:0,at};r.merit[f.playerId]={m:m.m+merit,at}}
 r.logs[f.playerId]=log;
 r.feed=[{at,playerId:f.playerId,stage:f.stage,damage:f.dealt,pets:f.team.length,...(o.won?{down:true}:{}),...(merit!==undefined?{merit}:{})},...r.feed].slice(0,raidFeedLimit);
 if(dry)return;
 if(r.event==='xmas')openGift(s,r,log,at,actor);
 else if(merit!==undefined)grantMilestones(s,r,f.playerId,at,actor);
 const p=s.players.find(x=>x.id===f.playerId);if(!p)return;
 const left=teamAfter(f),rate=hpRate(s);
 f.petIds.forEach((petId,i)=>{const pet=p.pets?.items.find(x=>x.id===petId);if(!pet)return;
  delete pet.raidUntil;
  // 霜鹿劫礼：每次都满血上阵，打完灵宠原来多少气血还是多少，体力是唯一的门槛（2026-12-19 宗主：干等恢复会让人不想玩）
  if(r.event==='xmas')return;
  const before={hp:f.team[i].hp,max:f.team[i].max};
  setFight(pet,before,Math.max(0,left[i]),at,rate);
  if(left[i]<=0)pet.wounds=[...(pet.wounds??[]).slice(-4),{at,heals:woundHealAt(0,before.max,at,rate)}];
 });
}
/** Before a write and on a read (lib/club-maintenance.ts): settle what the clock has decided. True when it changed the state. */
/** Damage one go's events from index `from` through time `until` (cumulative sums cached per timeline). */
const dealtSums=new WeakMap<readonly RaidEvent[],number[]>();
function dealtUntil(events:readonly RaidEvent[],from:number,until:number){
 let sums=dealtSums.get(events);
 if(!sums){sums=[0];for(const e of events)sums.push(sums[sums.length-1]+Math.max(0,e.delta));dealtSums.set(events,sums)}
 let lo=from,hi=events.length;while(lo<hi){const m=(lo+hi)>>1;if(events[m].t<=until)lo=m+1;else hi=m}
 return sums[lo]-sums[from];
}
/** Whether the clock may have decided something by now: the end time or a stop, a go played out, or enough damage
 * landed that the boss could be down (heals ignored, so this never says no when it might). Cheap: no copy, no replay.
 * Every read runs this (lib/club-maintenance.ts); only a yes pays for the full trial below. */
export function raidDue(r:PetRaid,now:number){
 if(r.wonAt)return false;
 // 九婴活动：没人在打也会按时间变的，结束时结算和九婴长头
 if(r.event==='jiuying'&&r.stoppedAt===undefined){
  if(jiuyingDone({...r,live:r.live??[]},now))return true;
 }
 // 霜鹿劫礼：结束时间到了就结算，没人在打也要算
 if(r.event==='xmas'&&r.stoppedAt===undefined&&now>=r.endAt)return true;
 if(!r.live?.length)return false;
 if(now>=r.endAt||r.stoppedAt!==undefined)return true;
 let dealt=0;
 for(const f of r.live){const t=timelineOf(f);if(t.end<=now)return true;if(f.stage===r.stage)dealt+=dealtUntil(t.events,f.done,now)}
 const boss=r.bosses[r.stage];
 // 霜鹿劫礼：七关打完以后大家在追雪橇，没有要结的；驯鹿气血过半要断角
 if(r.event==='xmas'){if(boss.downAt!==undefined)return false;
  if(boss.mech==='horns'&&boss.hp>boss.max/2)return dealt>=boss.hp-boss.max/2}
 return dealt>=boss.hp;
}
export function advancePetRaid(s:State,now:number){
 const r=raidOf(s);if(!r||!raidDue(r,now))return false;
 const trial=structuredClone(r);
 if(!advanceRaid(s,trial,now,'system',Math.random,true))return false;
 return advanceRaid(s,r,now,s.settings.ownerAccountId??'system');
}

export function petRaidStart(s:State,a:Account,input:unknown,now:number,cast:RaidCast=raidCast){
 owner(s,a);const c=petRaidStartInput.parse(input);
 const was=raidOf(s);if(raidOn(was,now))fail('已经有一场首领战在进行');
 // 雪晶和小铺都存在这一场里，换一场就没了：等小铺关门
 if(shopOpen(was,now))fail(`霜鹿小铺还开着（到 ${madridDateTime(xmasShopUntil(was!)).slice(5,16).replace('T',' ')}），道友还要换灵蛋，关门以后再开新的首领战`);
 if(c.event==='jiuying')return startJiuying(s,a,c,now);
 if(c.event==='xmas')return startXmas(s,a,c,now);
 const missing=cast.filter(x=>!petInfo(x.kind as PetKind));if(missing.length)fail('首领战的灵宠还没上架');
 const d=raidDefaults,bosses=cast.map(x=>{const lead=x.role==='首领',o=lead?d.boss:d.guardian,max=lead?c.bossHp??d.bossHp:c.guardianHp??d.guardianHp;
  return {kind:x.kind as PetKind,name:petInfo(x.kind as PetKind)!.name,role:x.role,level:o.level,max,hp:max,boost:o.boost,guard:o.guard,...(lead?{aoe:d.boss.aoe,aoeName:d.boss.aoeName}:{})}});
 const r:PetRaid={id:crypto.randomUUID(),by:a.id,at:now,endAt:endTime(c.endAt,now),price:c.price??d.price,stage:0,bosses,damage:{},feed:[],live:[],logs:{}};
 s.settings.petRaid=r;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petRaidStart',reason:'宗主开启首领战',changes:{raidId:r.id,endAt:r.endAt,price:r.price,hp:bosses.map(b=>b.max)}});
 return r;
}
/** 凶水 · 九婴（2026-12-15 宗主）：五害依次出场，再是九婴，九婴倒下开启射日。新灵宠还没进图鉴的用占位灵宠（jiuyingKind）。 */
export const jiuyingReady=()=>[...jiuyingStages.map(x=>x.id),'tiangou'].every(id=>!!petInfo(jiuyingKind(id)));
function startJiuying(s:State,a:Account,c:z.infer<typeof petRaidStartInput>,now:number){
 if(!jiuyingReady())fail('首领战的灵宠还没上架');
 const d=jiuyingDefaults,seed=crypto.getRandomValues(new Uint32Array(1))[0];
 const bosses:RaidBossEntry[]=jiuyingStages.map(x=>{const max=x.role==='射日'?d.sunHp:x.role==='首领'?c.bossHp??d.bossHp:c.guardianHp??x.hp??d.bossHp;
  return {kind:jiuyingKind(x.id),id:x.id,name:x.name,role:x.role,mech:x.mech,level:x.level,max,hp:max,boost:x.boost,guard:x.guard,...(x.aoe?{aoe:x.aoe,aoeName:x.aoeName}:{}),...(x.role==='射日'?{endless:true as const}:{})}});
 const r:PetRaid={id:crypto.randomUUID(),by:a.id,at:now,endAt:endTime(c.endAt,now),price:c.price??d.price,stage:0,bosses,damage:{},feed:[],live:[],logs:{},event:'jiuying',seed,
  // 2026-12-15 宗主：这一场的灵兽币奖励都是昆仑的 10 倍（阶段奖励、里程碑在 jiuyingTuneDefaults）
  reward:{coins:raidPrizes.coins.map(x=>x*10),rest:raidPrizes.rest*10,eggs:[...raidPrizes.guardianEggRanks],lead:[...raidLeadRanks]}};
 s.settings.petRaid=r;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petRaidStart',reason:'宗主开启首领战：凶水 · 九婴',changes:{raidId:r.id,event:'jiuying',endAt:r.endAt,price:r.price,hp:bosses.map(b=>b.max),seed}});
 return r;
}
/** 霜鹿劫礼（2026-12-19 宗主）：七关一个接一个；第一关按 xmasFirstHead 位算气血，后面的换关时再定 */
export const xmasReady=()=>[...xmasStages.map(x=>x.kind),...xmasShop.flatMap(x=>x.kind?[x.kind]:[]),xmasSleigh.kind].every(k=>!!petInfo(k));
function startXmas(s:State,a:Account,c:z.infer<typeof petRaidStartInput>,now:number){
 if(!xmasReady())fail('首领战的灵宠还没上架');
 const seed=crypto.getRandomValues(new Uint32Array(1))[0],endAt=c.endAt===undefined?xmasEndAt(now):endTime(c.endAt,now),prior=raidOf(s),sl=xmasSleigh;
 const bosses:RaidBossEntry[]=xmasStages.map((x,i)=>{const max=xmasHp(i,xmasFirstHead);
  return {kind:x.kind,id:x.id,name:x.name,role:x.role,mech:x.mech,level:xmasLevel,max,hp:max,boost:x.boost,guard:x.guard,aoe:xmasAoe,aoeName:x.aoeName}});
 bosses.push({kind:sl.kind,id:sl.id,name:sl.name,role:sl.role,mech:sl.mech,level:xmasLevel,max:sl.hp,hp:sl.hp,boost:sl.boost,guard:sl.guard,aoe:xmasAoe,aoeName:sl.aoeName,endless:true});
 const from=prior?.event==='jiuying'?prior.id:prior?.xiongshuiFrom;
 const r:PetRaid={id:crypto.randomUUID(),by:a.id,at:now,endAt,price:c.price??xmasDefaults.price,stage:0,bosses,damage:{},feed:[],live:[],logs:{},event:'xmas',seed,xmas:emptyXmas(),tune:{...xmasTune},
  ...(from?{xiongshuiFrom:from}:{}),reward:{coins:raidPrizes.coins.map(x=>x*5),rest:raidPrizes.rest*5,eggs:[0,0],lead:[0,0]}};
 s.settings.petRaid=r;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petRaidStart',reason:'宗主开启首领战：霜鹿劫礼',changes:{raidId:r.id,event:'xmas',endAt,price:r.price,hp:bosses[0].max,seed}});
 return r;
}
/** 封豨破甲：全宗门每多一个出过手的人，防御倍数降 fengxiPer，最低 fengxiFloor（宗主设的防御比下限还低就按宗主的） */
export function fengxiGuard(r:PetRaid){
 const b=r.bosses.find(x=>x.mech==='fengxi');if(!b)return 1;
 const t=tuneOf(r),n=Object.values(r.damage).filter(x=>x.hits>0).length;
 return Math.max(Math.min(t.fengxiFloor,b.guard),Math.round((b.guard-t.fengxiPer*n)*10)/10);
}
/** 这一场出手开打时，现在这一关首领带的机制（存在这一场的首领上，回放照这一场来） */
/** 特攻（2026-12-15 宗主，改成每小时换）：从宗里有人孵出来的种类里抽（谱尼和凶水八宠不算），这一小时第一次出手时存进这一场，之后不变 */
/** 羿之慈心看道友的实力：孵出来的灵宠（不含谱尼）里最强 6 只，不看这一次带几只；全宗其他参战道友也照他们现在的实力算 */
function playerPower(s:State,id:string){
 const p=s.players.find(x=>x.id===id);
 return rosterPower((p?.pets?.items??[]).filter(x=>x.hatchedAt&&x.kind!=='puni').flatMap(x=>{const stage=fightStage(x);return stage?[{kind:x.kind,stage,level:petLevelOf(x)}]:[]}));
}
const othersPower=(s:State,r:PetRaid,me:string)=>Object.keys(r.power??{}).filter(id=>id!==me).map(id=>playerPower(s,id)).filter(x=>x>0);
/** 这个人现在出手的大羿加持：按功勋名次（edgeByRank），还没上榜的算最后一名之后 */
function edgeNow(r:PetRaid,id:string,edgeMax:number){
 const board=raidRanking(r),me=board.find(x=>x.playerId===id);
 return edgeByRank(me?.rank??board.length+1,me?board.length:board.length+1,edgeMax);
}
function featuredFor(s:State,r:PetRaid,now:number,keep:boolean){
 const day=raidHour(now),got=r.featured?.[day];if(got)return got;
 const pool=[...new Set(s.players.filter(p=>p.enabled).flatMap(p=>(p.pets?.items??[]).filter(x=>x.hatchedAt).map(x=>x.kind as string)))].filter(k=>k!=='puni'&&!isXiongshuiPet(k));
 const kinds=featuredDraw(r.seed??0,day,pool,tuneOf(r).featCount);
 if(keep){const f=r.featured??={};f[day]=kinds;const keys=Object.keys(f).sort();for(const k of keys.slice(0,Math.max(0,keys.length-48)))delete f[k]}
 return kinds;
}
/** 群攻：存在这一关上的；九婴活动开得早、存档里五害还没有群攻的，照现在的默认补上（2026-12-15 宗主：每个首领都要有群攻） */
function aoeOf(r:PetRaid,boss:RaidBossEntry){
 if(boss.aoe)return {aoe:boss.aoe,aoeName:boss.aoeName};
 const st=r.event==='jiuying'?jiuyingStages.find(x=>x.mech===boss.mech):undefined;
 return st?.aoe?{aoe:st.aoe,aoeName:st.aoeName}:undefined;
}
const treeGuard=(r:PetRaid,guard:number)=>r.event==='xmas'&&(r.xmas?.tree.tier??0)>=1?Math.min(guard,Math.max(1,Math.round((guard-treeRule.guard)*10)/10)):guard;
function mechFor(r:PetRaid,now:number,stage=r.stage){
 const b=r.bosses[stage];if(!meritEvent(r)||!b.mech)return;
 const t=tuneOf(r),seed=r.seed??0,mech:RaidMech={kind:b.mech,...(r.event==='jiuying'?{tide:tideAt(seed,r.at,now).element,tideMult:t.tideMult}:{})};
 let guard=b.guard;
 if(b.mech==='fengxi')guard=fengxiGuard(r);
 else if(b.mech==='xiushe')Object.assign(mech,{bindEvery:t.bindEvery,bindRescue:t.bindRescue});
 else if(b.mech==='yayu')Object.assign(mech,{drain:t.drain,frenzyAt:t.frenzyAt,frenzyHit:t.frenzyHit,frenzyTaken:t.frenzyTaken});
 else if(b.mech==='zaochi'){const ph=zaochiPhase(stageStartOf(r,stage),now,t.shieldMinutes).phase;mech.phase=ph;if(ph==='shield')mech.shieldTaken=t.shieldTaken;else mech.spearCounter=t.spearCounter}
 else if(b.mech==='jiuying')mech.heads=jiuyingHeads(seed);
 if(b.mech==='jiuying'||b.mech==='sun'||b.mech==='horns')mech.steady=true;
 // 圣诞树亮了一层：防御降一截（不低于 1，本来就更低的照旧）
 if(r.event==='xmas'&&stage===r.stage&&!b.endless)guard=treeGuard(r,guard);
 return {mech,guard};
}
/** 羿弓：窗口开着就 ×bowMult；不然记下这一位（每人一轮只算一次），蓄满 bowNeed 位就开 bowMinutes 分钟的窗口，这一场也算 */
function bowFor(r:PetRaid,playerId:string,now:number,t:JiuyingTune){
 const b=r.bow??={by:[],fired:[]},last=b.fired[b.fired.length-1];
 if(last&&now<last.until)return 'on' as const;
 if(!b.by.includes(playerId))b.by.push(playerId);
 if(b.by.length<t.bowNeed)return 'off' as const;
 b.fired=[...b.fired,{at:now,until:now+t.bowMinutes*60000,by:playerId}].slice(-50);b.by=[];
 return 'fired' as const;
}
/** The owner, until 白泽 falls or it is called off: a later or earlier end (time having run out, a later one opens it
 * again), the price of a go, or the 气血 the boss on now has left. */
/** 每人这一场拿过的保底功勋：照出手记录（petRaidHit）一次次算，每次按当时的保底和当天第几次（前 dailyFull 次全额，之后 ×dailyLate），
 * 保底和全额次数照宗主改规则的记录（petRaidEdit 的 tune）当时的值。按出手时刻算，打完那一刻才结算的功勋大致对得上。 */
export function meritFloors(s:State,r:PetRaid){
 const of=new Map(s.accounts.map(x=>[x.id,x.playerId])),mine=(x:{changes?:unknown})=>(x.changes as {raidId?:string}|undefined)?.raidId===r.id;
 const start=s.audits.find(x=>x.action==='petRaidStart'&&mine(x)),startTune=(start?.changes as {tune?:Partial<JiuyingTune>}|undefined)?.tune;
 let t=tuneOf({tune:startTune});const out=new Map<string,number>(),n=new Map<string,string>();const count=new Map<string,number>();
 for(const x of [...s.audits].filter(mine).sort((a,b)=>a.at-b.at)){
  const tune=(x.changes as {tune?:Partial<JiuyingTune>}).tune;
  if(x.action==='petRaidEdit'&&tune)t={...t,...tune};
  if(x.action!=='petRaidHit')continue;
  const p=of.get(x.actor);if(!p)continue;
  const day=raidDay(x.at),k=n.get(p)===day?(count.get(p)??0)+1:1;n.set(p,day);count.set(p,k);
  out.set(p,(out.get(p)??0)+t.meritBase*(k<=t.dailyFull?1:t.dailyLate));
 }
 return out;
}
/** 收回保底功勋：每人减去拿过的保底（不到 0），记下已经收回多少，再点一次只收新拿的；里程碑已经发的灵兽币和灵蛋不收回 */
function floorBack(s:State,r:PetRaid){
 let total=0;
 for(const [p,f] of meritFloors(s,r)){
  const done=r.floorBack?.[p]??0,d=Math.round(f-done);if(d<=0)continue;
  const m=r.merit?.[p];if(m)m.m=Math.max(0,m.m-d);
  (r.floorBack??={})[p]=f;total+=d;
 }
 return total;
}
export function petRaidEdit(s:State,a:Account,input:unknown,now:number){
 owner(s,a);const c=petRaidEditInput.parse(input),r=raidOf(s);if(!r)fail('现在没有首领战');
 advanceRaid(s,r,now,a.id);
 const jy=meritEvent(r),xm=r.event==='xmas';
 if(r.wonAt)fail(jy?raidEvents[r.event!].name+'已经结算了':'白泽已经被打倒了，首领战结束了');
 if(r.stoppedAt)fail('首领战已经结束了');
 if(!Object.keys(c).length)fail('没有改动');
 if(c.tune&&!jy)fail('这些规则只有凶水 · 九婴才有');
 if(xm){
  if(r.bosses[r.stage].downAt!==undefined&&(c.hp!==undefined||c.revoke))fail('七关都打完了，不能改气血');
  if(Object.keys(c.maxHp??{}).some(k=>Number(k)!==r.stage))fail('后面几关的气血换关时按人数自动定，只能改现在这一关的');
  if(c.tune?.stageEggs||c.reward&&(c.reward.eggs[0]||c.reward.lead?.[0]))fail('霜鹿劫礼不按名次发灵蛋，灵蛋在活动小铺用雪晶换');
 }
 if((c.hp!==undefined||c.revoke)&&r.bosses[r.stage].endless)fail('射日没有血条，不能改气血');
 if(c.endAt!==undefined)r.endAt=endTime(c.endAt,now);
 if(c.price!==undefined)r.price=c.price;
 // 气血上限：还没开打的整条换成新的；正在打的保留已经打掉的部分（新上限 − 已打掉，至少 1）；倒下的和射日不改
 if(c.maxHp)for(const [k,max] of Object.entries(c.maxHp)){
  const b=r.bosses[Number(k)];if(!b)fail('没有这一关');if(b.downAt!==undefined||b.endless)fail(`${b.name}不能改气血上限`);
  b.hp=b.hp>=b.max?max:Math.max(1,max-(b.max-b.hp));b.max=max;
 }
 if(c.hp!==undefined){const b=r.bosses[r.stage];b.hp=Math.min(c.hp,b.max)}
 // 防御：只管还没被打倒的；已经开打的那一场照它开打时的防御打完，下一场起按新的（九婴活动：五害按护法的，九婴和金乌按首领的）
 for(const b of r.bosses)if(b.downAt===undefined){const g=b.role==='首领'||b.role==='射日'?c.bossGuard:c.guardianGuard;if(g!==undefined)b.guard=g}
 if(c.tune){const next={...r.tune,...c.tune},ms=next.milestones??tuneOf(r).milestones;
  if(ms.some((x,i)=>i>0&&x<=ms[i-1]))fail('功勋里程碑要从小到大');
  r.tune=next}
 if(c.floorBack&&r.event!=='jiuying')fail('只有凶水 · 九婴才有功勋');
 if(c.floorBack){const back=floorBack(s,r);if(!back)fail('没有可以收回的保底功勋')}
 if(c.bossHit!==undefined)for(const b of r.bosses)if(b.downAt===undefined)b.boost=c.bossHit;
 if(c.atk!==undefined){if(c.atk===1)delete r.atk;else r.atk=c.atk}
 if(c.reward){
  // 旧页面没带白泽灵蛋的名次：照现在的
  const lead=c.reward.lead??leadRanks(raidRewardOf(r)),eggs=c.reward.eggs;
  if(lead[0]&&eggs[0]&&lead[0]<=eggs[1]&&eggs[0]<=lead[1])fail('白泽灵蛋和护法灵蛋的名次不能重叠');
  r.reward={coins:c.reward.coins,rest:c.reward.rest,eggs:[eggs[0],eggs[1]],lead:[lead[0],lead[1]]};
 }
 if(c.exclude){
  const {playerId,on}=c.exclude;if(!r.damage[playerId])fail('这位球友没有参加这次首领战');
  const rest=(r.excluded??[]).filter(x=>x!==playerId);if(on)rest.push(playerId);
  if(rest.length)r.excluded=rest;else delete r.excluded;
 }
 // 撤回伤害（2026-12-11 宗主：用谱尼犯规打出的伤害）：只能加回现在这位首领的气血，已经倒下的不救回来
 if(c.revoke){
  const {playerId,amount}=c.revoke,mine=r.damage[playerId],b=r.bosses[r.stage];
  if(!mine)fail('这位球友没有参加这次首领战');
  if(amount>mine.d)fail(`他一共只打了 ${mine.d} 点伤害`);
  if(b.hp+amount>b.max)fail(`${b.name}最多加回到 ${b.max} 气血，现在是 ${b.hp}`);
  b.hp+=amount;r.damage[playerId]={...mine,d:mine.d-amount};
 }
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petRaidEdit',reason:'宗主调整首领战',changes:{raidId:r.id,...c}});
}
/** Called off: the goes on now stop where they are, no prizes. */
export function petRaidStop(s:State,a:Account,input:unknown,now:number){
 owner(s,a);petRaidStopInput.parse(input);const r=raidOf(s);if(!r)fail('现在没有首领战');
 advanceRaid(s,r,now,a.id);
 if(!raidOn(r,now))fail('现在没有进行中的首领战');
 r.stoppedAt=now;advanceRaid(s,r,now,a.id);
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petRaidStop',reason:'宗主结束首领战（不发奖）',changes:{raidId:r.id}});
}

/** 跳过（2026-12-15 宗主：画面和灵宠都跳过然后回来）：自己正在打的这一场，剩下的招不再按 0.4 秒一招慢慢落，
 * 全部挪到现在一起落下（timelineOf 的 skip），马上结算：伤害、功勋、首领倒下照常算，灵宠马上回来，可以接着出手。
 * 已经打完、被同门打倒首领或时间到的，什么都不做。 */
export function petRaidSkip(s:State,a:Account,input:unknown,now:number){
 const c=petRaidSkipInput.parse(input),p=member(s,a,'跳过首领战'),r=raidOf(s);if(!r)fail('现在没有首领战');
 advanceRaid(s,r,now,a.id);
 const go=r.live?.find(x=>x.id===c.goId);if(!go)return;
 if(go.playerId!==p.id)fail('403: 只能跳过自己的出手');
 go.skip=now;go.end=now;
 advanceRaid(s,r,now,a.id);
}

/** 出手: the chosen pets, all on the field together, against the boss on now, on the clock from now. */
export function petRaidHit(s:State,a:Account,input:unknown,now:number,random:()=>number=Math.random,history?:RealmLedger){
 const c=petRaidHitInput.parse(input),p=member(s,a,'参加首领战'),r=raidOf(s);
 if(!r)fail('现在没有首领战');
 if(new Set(c.petIds).size>raidTeamLimit)fail(`每次最多派 ${raidTeamLimit} 只灵宠`);
 const prior=r.live?.find(x=>x.id===c.requestId)??(r.logs[p.id]?.id===c.requestId?r.logs[p.id]:undefined);if(prior)return prior;
 advanceRaid(s,r,now,a.id,random);
 const jy=meritEvent(r),xm=r.event==='xmas';
 if(r.wonAt)fail(jy?raidEvents[r.event!].name+'已经结束了':'白泽已经被打倒了');
 if(!raidOn(r,now))fail('首领战已经结束');
 if(c.expectedPrice!==r.price)fail('409: 出手的灵兽币已更新，请刷新后重新确认');
 if(r.excluded?.includes(p.id))fail('宗主取消了你这次首领战的资格，不能再出手');
 if(r.live.some(x=>x.playerId===p.id))fail('你的灵宠还在打，这一场打完再出手');
 if(new Set(c.petIds).size!==c.petIds.length)fail('同一只灵宠只能上一次');
 // 九婴活动的出手上限（2026-12-15 宗主可调）：每人每天（马德里日界线）最多 dailyCap 次，0 是不限
 // 宗主开了「和斗法共用出征次数」：每次出手用掉一次出征次数，用完了等它按斗法的节奏回来
 const share=jy&&tuneOf(r).shareSorties===1,L=limitsOf(s);
 if(share){const block=sortieBlock(L,holding(p),now);if(block)fail(block.replace('出征次数用完了','出征次数（和斗法共用）用完了'))}
 if(jy){const cap=tuneOf(r).dailyCap,d=r.daily?.[p.id];if(!xm&&cap>0&&d?.day===raidDay(now)&&d.n>=cap)fail(`今天已经出手 ${cap} 次，到上限了，明天再来`)}
 // 霜鹿劫礼：出手要一点体力，按时间恢复（energyNow）；上限为 0 就是不限
 const energy=xm&&tuneOf(r).dailyCap>0?energyNow(r.xmas!.energy[p.id],r.at,tuneOf(r).dailyCap,tuneOf(r).regrowMinutes,now):null;
 if(energy&&energy.n<1)fail(`体力用完了，${madridDateTime(energy.next!).slice(11,16)} 恢复一点`);
 if(inDuel(s,p.id,now))fail('你正在约战，打完再来');
 // 射金乌（2026-12-15）：九婴还在的时候和九婴同时能打；不射就打现在这一关
 if(c.sun&&!sunOpen(r))fail(xm?'七关都打完，才能追雪橇':jy?'金乌和九婴一起出场以后才能射日':'这场首领战没有射日');
 // 霜鹿劫礼：七关都打完了，出手就是追雪橇
 const target=c.sun||xm&&sunOpen(r)?sunIndex(r):r.stage;
 const h=holding(p),rate=hpRate(s),games=history?countedGames(s,history.byPlayer.get(p.id)):gamesOf(s,p.id,now);
 const team=c.petIds.map(petId=>{
  const pet=petOf(p,petId),stage=fightStage(pet),name=pet.name??petInfo(pet.kind)?.name??'灵宠';
  if(!stage)fail('灵蛋不能上阵，孵出来才行');
  // 谱尼不能参加首领战（2026-12-11 宗主：用谱尼打首领算犯规）
  if(pet.kind==='puni')fail('谱尼不能参加首领战');
  if(activeCapture(pet,now))fail(`「${name}」被羁押在别人座下`);
  const hp=petHp(pet,h,games,now,rate);if(xm)return {pet,hp:{...hp,hp:hp.max}};
  if(isWounded(pet,hp))fail(`「${name}」重伤未愈，先恢复一下`);
  if(hp.hp<hp.max*sortieShare)fail(`「${name}」气血不到 ${Math.round(sortieShare*100)}%，先养一养`);
  return {pet,hp};
 });
 // 九婴活动（2026-12-15 宗主）：每次出征要带上背包里所有能出战的灵宠（谱尼、被羁押、重伤、气血不够的不算），不能只派一只
 if(jy){
  const missing=petSlots(h).bag.filter(pet=>{
   if(c.petIds.includes(pet.id)||!fightStage(pet)||pet.kind==='puni'||activeCapture(pet,now))return false;
   if(xm)return true;
   const hp=petHp(pet,h,games,now,rate);return !isWounded(pet,hp)&&hp.hp>=hp.max*sortieShare;
  });
  if(missing.length)fail(`${raidEvents[r.event!].name}每次要带上背包里所有能出战的灵宠，还差${missing.map(x=>`「${x.name??petInfo(x.kind)?.name??'灵宠'}」`).join('')}`);
 }
 if(petCoinBalance(s,p.id)<r.price)fail('囊中灵兽币不足');
 // 白泽（首领）不受五行克制（2026-12-11 宗主）：存在这一场的首领上，回放照这一场来；护法照旧
 // 九婴活动（2026-12-15）：五害照五行克制，九婴、金乌和白泽一样不受五行克制（2026-12-15 宗主，跟着 steady）；机制和这一刻的潮汐存在这一场的首领上（mechFor）；封豨的防御按破甲以后的
 const boss=r.bosses[target],mf=mechFor(r,now,target),foe={...bossFighter(mf?{...boss,guard:mf.guard}:boss),...(aoeOf(r,boss)?{aoe:aoeOf(r,boss)!.aoe,aoeName:aoeOf(r,boss)!.aoeName}:{}),...(!jy&&boss.role==='首领'||jy&&mf?.mech.steady?{noElement:true}:{}),...(mf?{mech:mf.mech}:{}),...(jy?{rounds:tuneOf(r).roundCap,roundHit:tuneOf(r).roundHit,scrolls:true as const}:{})};
 // 白泽带着三护法一起上（2026-12-11 宗主）：护法照各自的设定，气血全宗共享（各 1 万），倒下的躺在那里不再出手
 const guards=r.bosses.filter(b=>b.role==='护法');
 if(!jy&&boss.role==='首领')r.escorts??=guards.map(()=>({hp:raidDefaults.escortHp,max:raidDefaults.escortHp}));
 const escorts=!jy&&boss.role==='首领'&&r.escorts?guards.map((b,k)=>bossFighter({...b,max:r.escorts![k].max,hp:r.escorts![k].hp})):[];
 // 伏魔丹（2026-12-12 宗主）：服下后 1 小时内开打的每一场，灵宠伤害再 ×2，和宗主的攻击加成相乘
 const fury=raidBuffOn(h,now)?battleBuffs.raid.mult:1;
 let atk=(r.atk??1)*fury,bell=false;let featAtk=1,feat:string[]=[];const sides=team.map(x=>{const b=battleSide(p,x.pet,x.hp,s.settings.petStudio);return jy?b:withoutScrolls(b)});
 // 九婴活动（2026-12-15）：逆势加成（本队强度对比全宗已参战队伍的中位数，1–5 倍）、羿弓 ×2、当天第几次（功勋全额还是减半）
 let extra:Pick<RaidLog,'edge'|'power'|'full'|'bow'|'feat'|'bell'|'snow'>={},bow:'on'|'off'|'fired'='off';
 if(jy){
  const t=tuneOf(r),power=playerPower(s,p.id),edge=edgeNow(r,p.id,t.edgeMax);
  bow=bowFor(r,p.id,now,t);
  const day=raidDay(now),d=r.daily?.[p.id],n=d?.day===day?d.n+1:1;(r.daily??={})[p.id]={day,n};(r.power??={})[p.id]=power;
  atk*=edge*(bow==='off'?1:t.bowMult);
  if(energy)r.xmas!.energy[p.id]={n:energy.n-1,at:energy.at};
  // 霜鹿劫礼：礼盒里的铃铛这一场用掉一个（已经到顶就留着）；所有倍数乘起来最多 xmasMaxMult 倍
  if(xm){const bag=r.xmas?.bags[p.id];if(bag?.bells&&atk<xmasMaxMult){bag.bells--;bell=true;atk*=bellMult}atk=Math.min(xmasMaxMult,atk)}
  // 每日特攻：强度按加成以前算（逆势加成不因特攻变小），之后那只攻击、防御各乘一下
  feat=featuredFor(s,r,now,true);featAtk=t.featAtk;const hot=sides.filter(x=>feat.includes(x.kind)).length;
  for(const x of sides)if(feat.includes(x.kind)&&x.defense!==undefined)x.defense*=t.featGuard;
  extra={edge,power,full:xm||n<=t.dailyFull,...(bow==='off'?{}:{bow:true}),...(hot?{feat:hot}:{}),...(bell?{bell:true}:{}),...(r.xmas?.snow[p.id]?{snow:r.xmas.snow[p.id].by}:{})};
  if(r.xmas)delete r.xmas.snow[p.id];
  const hits=(r.stageHits??={})[target]??={};hits[p.id]=(hits[p.id]??0)+1;
 }
 const fighters=sides.map(x=>{const b=atk*(feat.includes(x.kind)?featAtk:1);return {...x,...(b!==1?{boost:b}:{})}}),seed=Math.floor(random()*4294967296)>>>0;
 const go:RaidLog={id:c.requestId,playerId:p.id,at:now,v:raidRulesVersion,bv:battleRulesVersion,seed,stage:target,boss:foe,team:fighters,petIds:c.petIds,end:now,done:0,dealt:0,...(escorts.length?{escorts}:{}),...extra};
 go.end=timelineOf(go).end;
 if(r.price)appendPetLedger(s,{playerId:p.id,delta:-r.price,kind:'redeem',reason:'首领战出手',actor:a.id,at:now,requestId:c.requestId});
 for(const x of team)x.pet.raidUntil=go.end;
 if(share)h.sorties=[...keepSorties(L,h.sorties,now),now];
 r.live.push(go);
 const mine=r.damage[p.id]??{d:0,at:now,hits:0};r.damage[p.id]={...mine,hits:mine.hits+1};
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petRaidHit',reason:`首领战出手：${boss.name}`,changes:{raidId:r.id,stage:xm?target:r.stage,pets:team.length,goId:go.id,...(fury!==1?{fury}:{}),...(jy?{edge:go.edge}:{}),...(go.bow?{bow:true}:{})}});
 // 羿弓蓄满（全服广播：宗门事务记录，页面上 petRaidView 的 jiuying.bow 显示窗口）
 if(bow==='fired')s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petRaidBow',reason:`${xm?'圣诞钟声敲响':'羿弓蓄满'}：接下来 ${tuneOf(r).bowMinutes} 分钟全员伤害 ×${tuneOf(r).bowMult}`,changes:{raidId:r.id,until:r.bow!.fired[r.bow!.fired.length-1].until}});
 return go;
}

/** 打倒白泽：名次按累计伤害，同样多的先打到的在前。蛋直接放进储物戒（满了也放），灵兽币记入宝阁。 */
export type RaidRankRow={playerId:string;rank:number;damage:number;hits:number;/** 九婴活动按功勋排 */merit?:number};
/** 宗主（2026-12-15 用户：宗主可以上去打，会上榜但是没有奖励，奖励往后顺延）：照样出手、上排行榜，阶段奖励和功勋里程碑照拿；
 * 名次奖励（灵兽币、名次灵蛋）和按排名抽的签不给宗主，后面的人按「去掉宗主以后的名次」领（paid）。 */
export const raidHost=(s:State)=>s.accounts.find(a=>a.id===s.settings.ownerAccountId)?.playerId;
/** 排行榜每一行加上领奖按的名次：宗主是 null，排在宗主后面的人往前顶一位 */
export function raidPaid<T extends {playerId:string}>(board:T[],host?:string):(T&{paid:number|null})[]{
 let n=0;return board.map(x=>({...x,paid:host&&x.playerId===host?null:++n}));
}
export function raidRanking(r:PetRaid):RaidRankRow[]{
 // 九婴活动（2026-12-15 宗主：不能强者恒强）：按功勋排，同样多的先到的在前；伤害照样显示
 if(meritEvent(r))return Object.entries(r.merit??{}).filter(([playerId,x])=>x.m>0&&!r.excluded?.includes(playerId)).sort(([ia,x],[ib,y])=>y.m-x.m||x.at-y.at||(ia<ib?-1:1))
  .map(([playerId,x],i)=>({playerId,rank:i+1,damage:r.damage[playerId]?.d??0,hits:r.damage[playerId]?.hits??0,merit:x.m}));
 return Object.entries(r.damage).filter(([playerId,x])=>x.d>0&&!r.excluded?.includes(playerId)).sort(([ia,x],[ib,y])=>y.d-x.d||x.at-y.at||(ia<ib?-1:1)).map(([playerId,x],i)=>({playerId,rank:i+1,damage:x.d,hits:x.hits}));
}
export const raidCoinsFor=(rank:number,w:RaidReward=raidRewardOf({}))=>rewardCoins(w,rank);
function settleRaid(s:State,r:PetRaid,now:number,actor:string,random:()=>number){
 if(r.prizes)return;
 const guardians=r.bosses.filter(b=>b.role==='护法').map(b=>b.kind),lead=r.bosses[r.bosses.length-1].kind;
 const w=raidRewardOf(r);
 r.prizes=raidPaid(raidRanking(r),raidHost(s)).flatMap(({playerId,rank,damage,paid})=>{
  const p=s.players.find(x=>x.id===playerId);if(!p||paid===null)return [];
  const egg0=rewardEgg(w,paid),kind=egg0==='lead'?lead:egg0==='guardian'&&guardians.length?guardians[Math.min(guardians.length-1,Math.floor(random()*guardians.length))]:undefined;
  let egg:RaidPrize['egg'];
  if(kind){const pet=newPet(kind,'raid',now);receivePet(holding(p),pet,storageClock(s,p,now));egg={kind,petId:pet.id}}
  const coins=raidCoinsFor(paid,w);
  if(coins)appendPetLedger(s,{playerId,delta:coins,kind:'prize',reason:`首领战第 ${rank} 名${paid!==rank?`（宗主不领奖，按第 ${paid} 名发）`:''}`,actor,at:now,requestId:`pet-raid:${r.id}:${playerId}`});
  return [{playerId,rank,damage,coins,...(egg?{egg}:{})}];
 });
 s.audits.push({id:crypto.randomUUID(),at:now,actor,action:'petRaidWin',reason:'首领战打倒白泽，按伤害发奖',changes:{raidId:r.id,players:r.prizes.length}});
}

// —— 凶水 · 九婴的奖励（2026-12-15 宗主）：抽签都用存下的种子（seedOf 按用途分开），同样的存档抽出同样的结果；都记宗门事务 ——
/** 灵蛋直接放进储物戒（满了也放），来源「首领战」，不能卖；和昆仑一样走 receivePet */
function giveEgg(s:State,playerId:string,kind:PetKind,at:number){
 const p=s.players.find(x=>x.id===playerId);if(!p)return;
 const pet=newPet(kind,'raid',at);receivePet(holding(p),pet,storageClock(s,p,at));return {kind:kind as string,petId:pet.id};
}
const raidPlayer=(s:State,r:PetRaid,id:string)=>!r.excluded?.includes(id)&&s.players.some(p=>p.id===id);
/** 阶段奖励：倒下的这一关出过手的人各 stageCoins 灵兽币；五害的灵蛋 stageEggs 颗，按这一关的出手次数加权抽签（不按伤害），一人最多一颗 */
function stageReward(s:State,r:PetRaid,stage:number,at:number,actor:string){
 const b=r.bosses[stage];if(!b||b.endless||r.stageRewards?.some(x=>x.stage===stage))return;
 const t=tuneOf(r),hits=r.stageHits?.[stage]??{},players=Object.keys(hits).filter(id=>hits[id]>0&&raidPlayer(s,r,id)).sort();
 if(t.stageCoins)for(const playerId of players)appendPetLedger(s,{playerId,delta:t.stageCoins,kind:'prize',reason:`首领战阶段奖励：${b.name}倒下`,actor,at,requestId:`pet-raid:${r.id}:stage:${stage}:${playerId}`});
 const winners=b.role==='五害'?weightedDraw(players.map(id=>({id,w:hits[id]})),t.stageEggs,seedOf(r.seed??0,`stage:${stage}`)):[];
 const eggs=winners.flatMap(playerId=>{const e=giveEgg(s,playerId,jiuyingKind(b.id??b.kind),at);return e?[{playerId,...e}]:[]});
 (r.stageRewards??=[]).push({stage,at,coins:t.stageCoins,players,eggs});
 s.audits.push({id:crypto.randomUUID(),at,actor,action:'petRaidStage',reason:`首领战阶段奖励：${b.name}倒下，${players.length} 人各 ${t.stageCoins} 灵兽币${eggs.length?`，按出手次数抽中 ${eggs.length} 颗${b.name}灵蛋`:''}`,
  changes:{raidId:r.id,stage,players:players.length,coins:t.stageCoins,eggs:eggs.map(x=>({playerId:x.playerId,kind:x.kind,petId:x.petId})),hits}});
}
/** 功勋里程碑：每个只领一次（记到第几个），第一个另发天狗灵蛋（人人可得）；宗主取消了资格的不发 */
function grantMilestones(s:State,r:PetRaid,playerId:string,at:number,actor:string){
 if(!raidPlayer(s,r,playerId))return;
 const t=tuneOf(r),m=r.merit?.[playerId]?.m??0,got=r.milestones?.[playerId]??0;let n=got;
 while(n<t.milestones.length&&m>=t.milestones[n]){
  const coins=t.milestoneCoins[n]??0,egg=n===0?giveEgg(s,playerId,jiuyingKind('tiangou'),at):undefined;
  if(coins)appendPetLedger(s,{playerId,delta:coins,kind:'prize',reason:`首领战功勋达到 ${t.milestones[n]}`,actor,at,requestId:`pet-raid:${r.id}:milestone:${n}:${playerId}`});
  s.audits.push({id:crypto.randomUUID(),at,actor,action:'petRaidMilestone',reason:`首领战功勋里程碑：达到 ${t.milestones[n]}${egg?'，天狗灵蛋':''}${coins?`，${coins} 灵兽币`:''}`,changes:{raidId:r.id,playerId,milestone:t.milestones[n],coins,...(egg?{egg}:{})}});
  n++;
 }
 if(n!==got)(r.milestones??={})[playerId]=n;
}
/** 射日伤害排行（金乌灵蛋） */
export function sunRanking(r:PetRaid){
 return Object.entries(r.sun??{}).filter(([playerId,x])=>x.d>0&&!r.excluded?.includes(playerId)).sort(([ia,x],[ib,y])=>y.d-x.d||x.at-y.at||(ia<ib?-1:1)).map(([playerId,x],i)=>({playerId,rank:i+1,damage:x.d}));
}
/** 最终结算（结束时间到、九婴已经倒下）：按功勋排名，灵兽币照奖励表；九婴灵蛋给 lead 名次（默认第 1 名），另 1 颗在功勋达到 lotteryMerit 的人里抽；
 * 五害灵蛋给 eggs 名次（默认第 2–6 名）各随机一颗；金乌灵蛋给射日伤害第 1 名，再在其余射日出过手的人里抽 sunLottery 颗。 */
function settleJiuying(s:State,r:PetRaid,at:number,actor:string){
 if(r.prizes)return;
 const w=raidRewardOf(r),t=tuneOf(r),seed=r.seed??0,lead=r.bosses[jiuyingLeadIndex],harms=r.bosses.filter(b=>b.role==='五害'),sun=r.bosses.find(b=>b.endless);
 const host=raidHost(s),ranking=raidPaid(raidRanking(r),host).filter(x=>x.paid!==null),pick=seededRandom(seedOf(seed,'harm-eggs')),leadWon=new Set<string>();
 r.prizes=ranking.flatMap(({playerId,rank,damage,merit,paid})=>{
  if(!s.players.some(p=>p.id===playerId)||paid===null)return [];
  const e=rewardEgg(w,paid),kind=e==='lead'?jiuyingKind(lead.id??lead.kind):e==='guardian'&&harms.length?jiuyingKind(harms[Math.min(harms.length-1,Math.floor(pick()*harms.length))].id??''):undefined;
  const egg=kind?giveEgg(s,playerId,kind,at):undefined;if(e==='lead')leadWon.add(playerId);
  const coins=rewardCoins(w,paid);
  if(coins)appendPetLedger(s,{playerId,delta:coins,kind:'prize',reason:`首领战功勋第 ${rank} 名${paid!==rank?`（宗主不领奖，按第 ${paid} 名发）`:''}`,actor,at,requestId:`pet-raid:${r.id}:${playerId}`});
  return [{playerId,rank,damage,coins,merit,...(egg?{egg}:{})}];
 });
 const lottery:NonNullable<PetRaid['lottery']>=[];
 const draw=(ids:string[],count:number,tag:string,kind:PetKind,why:string)=>{for(const playerId of weightedDraw(ids.map(id=>({id,w:1})),count,seedOf(seed,tag))){const e=giveEgg(s,playerId,kind,at);if(e)lottery.push({playerId,...e,why})}};
 draw(ranking.filter(x=>(x.merit??0)>=t.lotteryMerit&&!leadWon.has(x.playerId)).map(x=>x.playerId),1,'lead-lottery',jiuyingKind(lead.id??lead.kind),`功勋达到 ${t.lotteryMerit} 抽中`);
 if(sun){const board=sunRanking(r).filter(x=>x.playerId!==host&&raidPlayer(s,r,x.playerId));
  if(board[0]){const e=giveEgg(s,board[0].playerId,jiuyingKind(sun.id??sun.kind),at);if(e)lottery.push({playerId:board[0].playerId,...e,why:'射日伤害第 1 名'})}
  draw(board.slice(1).map(x=>x.playerId),t.sunLottery,'sun-lottery',jiuyingKind(sun.id??sun.kind),'射日抽中')}
 r.lottery=lottery;
 for(const x of lottery){const prize=r.prizes.find(y=>y.playerId===x.playerId);if(prize)prize.extra=[...(prize.extra??[]),{kind:x.kind,petId:x.petId,why:x.why}]}
 s.audits.push({id:crypto.randomUUID(),at,actor,action:'petRaidWin',reason:'凶水 · 九婴结算：按功勋发奖，抽签发九婴、金乌灵蛋',changes:{raidId:r.id,players:r.prizes.length,lottery:lottery.map(x=>({playerId:x.playerId,kind:x.kind,why:x.why}))}});
}

/** What a member sees, the clock played forward to now on a copy: the bosses, the board, the goes being fought (to
 * work the 气血 out between refreshes; others' pets go without their names), their own last go, and after a win the prizes. */
export function petRaidView(s:State,a:Account,now:number){
 const stored=raidOf(s),ownerNow=isClubOwner(s,a),ready=raidCast.every(x=>!!petInfo(x.kind as PetKind));
 // 宗主开启时选活动（2026-12-15）：canStart 是昆仑，canStartJiuying 是凶水 · 九婴；副宗主和球友都没有
 const jyReady=ownerNow&&jiuyingReady(),xmReady=ownerNow&&xmasReady();
 if(!stored)return {raid:null,canStart:ownerNow&&ready,canStartJiuying:jyReady,canStartXmas:xmReady,defaults:raidDefaults,jiuyingDefaults};
 // 演算只向 logs 写入新战报，视图只读取本人的上一场。不要为每位观看者复制其他人的历史回放。
 const mineLast=stored.logs[a.playerId];
 const r=structuredClone({...stored,logs:mineLast?{[a.playerId]:mineLast}:{}});
 advanceRaid(s,r,now,a.id,Math.random,true);
 const host=raidHost(s),names=new Map(s.players.map(x=>[x.id,x.name])),ranking=raidPaid(raidRanking(r),host),me=ranking.find(x=>x.playerId===a.playerId);
 // 宗主看全部参战的人（取消或恢复排名资格用）；被取消的本人只知道自己被取消了
 // onBoss：最近的出手记录（最多 30 条）里，他打在现在这位首领身上的伤害，撤回伤害时作参考
 const entrants=ownerNow?Object.entries(r.damage).filter(([,x])=>x.d>0||x.hits>0).sort(([,x],[,y])=>y.d-x.d).map(([playerId,x])=>({playerId,name:names.get(playerId)??'',damage:x.d,excluded:!!r.excluded?.includes(playerId),
  onBoss:r.feed.filter(f=>f.playerId===playerId&&f.stage===r.stage).reduce((n,f)=>n+f.damage,0)})):null;
 const named=<T extends {playerId:string}>(x:T)=>({...x,name:names.get(x.playerId)??''});
 const go=(f:RaidLog)=>({...named(f),team:f.playerId===a.playerId?f.team:f.team.map(x=>({...x,name:''}))});
 const jy=meritEvent(r),merits=jy?jiuyingView(r,a.playerId,now,names,featuredFor(s,r,now,false),playerPower(s,a.playerId),median(othersPower(s,r,a.playerId)),tuneOf(r).shareSorties===1?sortieState(limitsOf(s),s.players.find(x=>x.id===a.playerId)?.pets?.sorties,now):null):null;
 // 假驯鹿没倒以前照真驯鹿的样子显示，倒了露出真身
 const mask=(b:RaidBossEntry)=>b.mech!=='decoy'?b:b.downAt===undefined?{...b,kind:xmasDecoy.kind}:{...b,id:xmasDecoy.id,name:xmasDecoy.name};
 // 圣诞树只削现在这一关
 const tonight=r.bosses[r.stage],treeOn=(b:{kind:string;name:string})=>(g:number)=>b.name===mask(tonight).name?treeGuard(r,g):g;
 return {canStart:ownerNow&&ready&&!raidOn(r,now),canStartJiuying:jyReady&&!raidOn(r,now),canStartXmas:xmReady&&!raidOn(r,now),defaults:raidDefaults,jiuyingDefaults,raid:{id:r.id,event:r.event??'kunlun' as const,eventName:raidEvents[r.event??'kunlun'].name,asOf:now,on:raidOn(r,now),at:r.at,endAt:r.endAt,price:r.price,atk:r.atk??1,escortHp:raidDefaults.escortHp,
  escorts:r.bosses.filter(b=>b.role==='护法').map((b,k)=>{const e=r.escorts?.[k];return {kind:b.kind,name:b.name,max:e?.max??raidDefaults.escortHp,hp:e?.hp??raidDefaults.escortHp,downByName:e?.downBy?names.get(e.downBy)??'':null}}),reward:raidRewardOf(r),stage:r.stage,
  bosses:r.bosses.map(mask).map(b=>({kind:b.kind,name:b.name,role:b.role,level:b.level,boost:b.boost,max:b.max,hp:b.hp,guard:treeOn(b)(b.mech==='fengxi'&&b.downAt===undefined?fengxiGuard(r):b.guard),aoe:b.aoe??null,aoeName:b.aoeName??null,down:b.downAt!==undefined,downAt:b.downAt??null,downByName:b.downBy?names.get(b.downBy)??'':null,
   ...(b.id?{id:b.id}:{}),...(b.mech?{mech:b.mech}:{}),...(b.endless?{endless:true as const}:{})})),
  board:ranking.slice(0,10).map(named),me:me??null,players:ranking.length,hits:Object.values(r.damage).reduce((n,x)=>n+x.hits,0),
  feed:r.feed.slice(0,12).map(named),live:r.live.map(go),mine:r.live.find(x=>x.playerId===a.playerId)?.id??null,last:r.logs[a.playerId]??null,
  wonAt:r.wonAt??null,stoppedAt:r.stoppedAt??null,prizes:r.prizes?.map(named)??null,myPrize:r.prizes?.find(x=>x.playerId===a.playerId)??null,
  excludedMe:!!r.excluded?.includes(a.playerId),/** 宗主上榜但不领奖：页面标出来；自己是宗主时另有一句说明 */host:host??null,hostMe:!!host&&host===a.playerId,entrants,jiuying:r.event==='jiuying'?merits:null,xmas:r.event==='xmas'&&merits?{...merits,...xmasView(r,a.playerId,now,names)}:null}};
}
/** 霜鹿劫礼另外要的：七关的玩法、体力、圣诞树、小贼、断角、自己的礼盒和雪晶、小铺。会随时间变的（体力、冷却、小铺关门）只给起点时刻，页面自己算 */
function xmasView(r:PetRaid,me:string,now:number,names:Map<string,string>){
 const x=r.xmas??emptyXmas(),name=(id:string)=>names.get(id)??'',bag=x.bags[me]??emptyBag(),t=tuneOf(r),head=x.stages[r.stage]?.head??xmasFirstHead,e=x.energy[me];
 return {stages:xmasStages.map((n,i)=>({title:n.title,rule:n.rule,head:x.stages[i]?.head??null})),
  energy:{...(e??{n:Math.min(t.dailyCap,xmasOpenEnergy),at:r.at}),max:t.dailyCap,minutes:t.regrowMinutes},
  coop:coopWindows(r.at,r.endAt),
  tree:{lamps:x.tree.lamps,tier:x.tree.tier,needs:treeRule.tiers.map((_,i)=>treeNeed(i,head)),mine:x.lit[me]??null},
  thief:{round:x.thief.round,out:x.thief.out,seekers:x.thief.by.map(name),mine:x.sought[me]??null,last:x.thief.last?{...x.thief.last,byName:name(x.thief.last.by)}:null},
  shop:{until:xmasShopUntil(r),items:xmasShop.map(i=>({...i,got:bag.bought?.[i.id]??0}))},
  bag,sock:!!x.socks[me],hits:r.damage[me]?.hits??0,
  horns:x.horns.map(h=>({n:h.n,at:h.at,byName:name(h.by),mine:h.players.includes(me)})),
  snowed:x.snow[me]?{byName:name(x.snow[me].by),at:x.snow[me].at}:null,
  /** 能砸的人：这次出过手、头上还没有雪帽的 */targets:Object.keys(r.damage).filter(id=>id!==me&&!x.snow[id]&&names.has(id)).map(id=>({playerId:id,name:name(id)})).sort((a,b)=>a.name<b.name?-1:1),
  throws:x.throws.slice(0,5).map(t=>({at:t.at,byName:name(t.by),toName:name(t.to),me:t.to===me})),
  coalKing:x.coalKing?{name:name(x.coalKing.playerId),coal:x.coalKing.coal}:null};
}
/** 九婴活动页面要的（2026-12-15）：各关机制此刻的状态、潮汐、羿弓、九首、功勋和里程碑、阶段奖励、射日排行和结算抽签。别人的队伍强度只给中位数。 */
function jiuyingView(r:PetRaid,me:string,now:number,names:Map<string,string>,featured:string[],myPower:number,others:number,/** 和斗法共用的出征次数；没开共用是 null */sortie:ReturnType<typeof sortieState>|null){
 const t=tuneOf(r),seed=r.seed??0,tide=tideAt(seed,r.at,now),named=<T extends {playerId:string}>(x:T)=>({...x,name:names.get(x.playerId)??''});
 const lastBow=r.bow?.fired[r.bow.fired.length-1],bowOn=!!lastBow&&now<lastBow.until;
 const lead=r.bosses[jiuyingLeadIndex],heads=jiuyingHeads(seed),alive=lead?headsOf(lead.hp,lead.max):0;
 const zi=r.bosses.findIndex(x=>x.mech==='zaochi'),z=zi===r.stage?zaochiPhase(stageStartOf(r,zi),now,t.shieldMinutes):null;
 const got=r.milestones?.[me]??0,day=r.daily?.[me],today=day?.day===raidDay(now)?day.n:0;
 const sun=sunRanking(r),mySun=sun.find(x=>x.playerId===me);
 return {tune:t,
  /** 这一小时的特攻灵宠 */featured:{kinds:featured,atk:t.featAtk,guard:t.featGuard},
  tide:{element:tide.element,mult:t.tideMult,next:tide.next},
  bow:{charge:bowOn?t.bowNeed:r.bow?.by.length??0,need:t.bowNeed,mult:t.bowMult,minutes:t.bowMinutes,until:bowOn?lastBow!.until:null,lastAt:lastBow?.at??null,lastByName:lastBow?names.get(lastBow.by)??'':null,charged:!!r.bow?.by.includes(me)},
  fengxi:{guard:fengxiGuard(r),floor:t.fengxiFloor,per:t.fengxiPer,players:Object.values(r.damage).filter(x=>x.hits>0).length},
  zaochi:z?{phase:z.phase,next:z.next,shieldTaken:t.shieldTaken,spearCounter:t.spearCounter}:null,
  heads:lead?{alive,total:heads.length,list:heads,breath:breathOf(heads,alive),down:lead.downAt!==undefined}:null,
  /** 金乌和九婴同时出场：能选射金乌（sunOpen），九婴倒下活动就结束 */sunOpen:sunOpen(r),
  mine:{merit:r.merit?.[me]?.m??0,today,dailyCap:t.dailyCap,sortie,dailyFull:t.dailyFull,dailyLate:t.dailyLate,edge:r.logs[me]?.edge??null,power:myPower,/** 现在出手的大羿加持（按功勋名次） */edgeNow:edgeNow(r,me,t.edgeMax),
   milestones:t.milestones.map((at,i)=>({at,coins:t.milestoneCoins[i]??0,egg:i===0?jiuyingKind('tiangou'):null,got:i<got}))},
  /** 全宗其他参战道友实力（最强 6 只）的中位数（不含自己，和开打时 edgeOf 用的一样），页面只拿来估自己的加持 */
  median:others,
  stageRewards:(r.stageRewards??[]).map(x=>({stage:x.stage,name:r.bosses[x.stage]?.name??'',at:x.at,coins:x.coins,players:x.players.length,mine:x.players.includes(me),eggs:x.eggs.map(named)})),
  sun:{board:sun.slice(0,10).map(named),me:mySun??null},
  lottery:(r.lottery??[]).map(named)};
}

export function applyPetRaid(s:State,a:Account,action:string,input:unknown,now:number,history?:RealmLedger){
 const parsed=parseDomainCommand(schemas,action,input);if(!parsed)return false;
 switch(parsed.action){
  case 'petRaidStart':petRaidStart(s,a,parsed.payload,now);break;
  case 'petRaidEdit':petRaidEdit(s,a,parsed.payload,now);break;
  case 'petRaidStop':petRaidStop(s,a,parsed.payload,now);break;
  case 'petRaidHit':petRaidHit(s,a,parsed.payload,now,Math.random,history);break;
  case 'petRaidSnow':petRaidSnow(s,a,parsed.payload,now);break;
  case 'petRaidLamp':petRaidLamp(s,a,parsed.payload,now);break;
  case 'petRaidSearch':petRaidSearch(s,a,parsed.payload,now);break;
  case 'petRaidShop':petRaidShop(s,a,parsed.payload,now);break;
  case 'petRaidSkip':petRaidSkip(s,a,parsed.payload,now);break;
 }
 return true;
}
