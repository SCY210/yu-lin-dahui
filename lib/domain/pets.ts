import {companionProgress,petStage,petHp,hpRate} from './pet-health';
import {petCarryDayGames,petDaysSince,petNestDayGames,petPlayCutoff} from './pet-activity-shared';
import {z} from 'zod';
import {petHundredLevelSince} from './pet-level-baseline';
import {isGuest} from './guests';
import {petHealAccess,petHealTargets} from './pet-healing';
import {isClubOwner} from './ownership';
import {parseDomainCommand} from './command-contract';
import {appendPetLedger,petCoinBalance} from './treasure-ledger';
import {eventRankingEnabled} from './event-ranking';
import {realmLedger,type RatedGame} from './realm-rating';
import {fail,type Account,type Player,type State} from './types';
import {isXmasPet,isZodiacKind,petZodiacEggOdds,petZodiacEggPrice,isDesignKind,petBeastEggOdds,petBeastEggPrice,isShanhaiKind,manualGiftKind,sameElement,petBagLimit,petStorageLimit,petSoulCoins,petRarity,affinityFor,affinityRemaining,gainPetAffinity,petTrainingCapMessage,petTrainingMaxLevel,feedGainOf,petAffinityOf,petLevelOf,petMaxLevel,petPokeKinds,legacySpiritEggName,isRaidPet,isXiongshuiPet,petKunlunEggOdds,petKunlunEggPrice,petXiongshuiEggOdds,petXiongshuiEggPrice,petBreakItem,petCareKinds,petCareRules,petDrawPool,petEggOdds,petEggPrice,petEggKinds,petPokeEggOdds,petPokeEggPrice,petShanhaiEggOdds,petShanhaiEggPrice,type PetEggKind,petFruitItem,petPeachItem,petHoldLimit,petGrowth,petHatchAffinity,petHatchGames,petInfo,petKinds,petNameMax,petPillPrice,petQuickenItem,petWarmGain,type PetHolding,type PetKind,type PetRecord,type PetStage} from './pet-catalog';
export * from './pet-catalog';
import {battleRecovery,petBattleActionNames,petBattleAdminActions,petCaptureAdminActions,petDefense,petStats,type FightStage} from './pet-battle-rules';
import {drawNature,natureOf,petNatureItem,petNatures} from './pet-natures';
import {bagPets,petSlots,receivePet,removePet,settlePetSlots,placePet,type StorageClock} from './pet-storage';
import {graduate,recordSupportDay,supportActive,supportBonus,supportEggCount,supportView} from './pet-support';
import {changeDungeonHours,dungeonHoursInput} from './pet-window-input';
import {changeTarnExchange,changeTarnRewards,tarnExchangeInput,tarnRewardsInput} from './tarn-admin';
import {madridWeek} from './pet-buffs';
import {inDuel} from './pet-duel-store';
import {activeCapture} from './pet-capture-rules';
import {petSummon as summonRule,petSummonName,secureRandom,summonDraw,summonLogEggs,summonOdds} from './pet-summon';
import {changeWeeklyReward,claimWeekly,clearWeekly,weeklyCommands,weeklyRewardOf,weeklyView} from './pet-weekly-claim';

const id=z.string().min(1).max(80);
const requestId=z.string().uuid();
const careCount=z.number().int().min(0).max(100);
export const petClaimInput=z.object({requestId}).strict();
export const petNestInput=z.object({petId:id}).strict();
export const petNestOutInput=z.object({petId:id}).strict();
export const petWarmInput=z.object({petId:id}).strict();
export const petHatchInput=z.object({petId:id}).strict();
export const petGrowInput=z.object({petId:id}).strict();
export const petCarryInput=z.object({petId:id}).strict();
export const petRenameInput=z.object({petId:id,name:z.string().trim().min(1).max(40).transform(v=>v.normalize('NFC')).refine(v=>[...v].length<=petNameMax,`名字最多 ${petNameMax} 个字`).refine(v=>!/[\r\n<>]/.test(v),'名字不能包含换行或尖括号')}).strict();
export const petCareInput=z.object({petId:id,...Object.fromEntries(petCareKinds.map(k=>[k,careCount.optional()])) as Record<typeof petCareKinds[number],z.ZodOptional<typeof careCount>>}).strict();
export const petPillBuyInput=z.object({expectedPrice:z.number().int().min(1).max(1000000),requestId}).strict();
export const petAscendInput=z.object({petId:id}).strict();
/** 破境丹: `useHeld` takes one kept from 宗门赏赐; otherwise it is bought at `expectedPrice`. */
export const petEggSellInput=z.object({petId:id,requestId}).strict();
export const petFeedInput=z.object({petId:id,foodId:id,requestId}).strict();
export const petHideInput=z.object({petId:id,hidden:z.boolean()}).strict();
export const petBreakInput=z.object({petId:id,useHeld:z.literal(true).optional(),eggId:id.optional(),expectedPrice:z.number().int().min(1).max(1000000).optional(),requestId}).strict().refine(v=>v.useHeld||v.eggId||v.expectedPrice!==undefined,'请确认破境丹价格');
export const petGiftInput=z.object({playerId:id,kind:z.enum(petKinds)}).strict();
/** 宗主提升灵宠：提升到哪一阶、亲密到哪一级，至少给一个。 */
export const petOwnerBoostInput=z.object({playerId:id,petId:id,stage:z.enum(['adult','ascend']).optional(),level:z.number().int().min(1).max(petMaxLevel).optional()}).strict().refine(v=>v.stage!==undefined||v.level!==undefined,'要选提升到哪一阶或亲密到哪一级');
/** 宗主收回灵蛋：按 petId 指定；旧版页面只传 kind 时收回这一种里最早的那颗。 */
export const petGiftRevokeInput=z.object({playerId:id,petId:id.optional(),kind:z.enum(petKinds).optional()}).strict().refine(v=>!!v.petId||!!v.kind,'要指定收回哪颗灵蛋');
/** 灵蛋召唤（lib/domain/pet-summon.ts）：抽 1 次或 10 次；expectedPrice 是一抽的价格。种类、稀有度和保底都由服务器决定。 */
export const petSummonInput=z.object({count:z.union([z.literal(1),z.literal(summonRule.ten)]),expectedPrice:z.number().int().min(1).max(1000000),requestId}).strict();
export const petEggBuyInput=z.object({egg:z.enum(petEggKinds).optional(),expectedPrice:z.number().int().min(1).max(1000000),requestId}).strict();
export const petVisitInput=z.object({playerId:id}).strict();
export const petFruitBuyInput=z.object({quantity:z.number().int().min(1).max(petFruitItem.holdLimit),expectedPrice:z.number().int().min(1).max(1000000),requestId}).strict();
export const petPeachBuyInput=z.object({quantity:z.number().int().min(1).max(petPeachItem.holdLimit),expectedPrice:z.number().int().min(1).max(1000000),requestId}).strict();
export const petPeachFeedInput=z.object({petId:id,quantity:z.number().int().min(1).max(petPeachItem.holdLimit),requestId}).strict();
/** The price of one 蟠桃: the owner's, or the default. */
export const peachPriceOf=(s:Pick<State,'settings'>)=>s.settings.petPotionPrices?.peach??petPeachItem.price;
/** 洗心丹：花灵兽币给一只已破壳的灵宠马上换一个性格（lib/domain/pet-natures.ts）。 */
export const petNatureInput=z.object({petId:id,expectedPrice:z.number().int().min(1).max(1000000),requestId}).strict();
export const naturePriceOf=(s:Pick<State,'settings'>)=>s.settings.petPotionPrices?.nature??petNatureItem.price;
/** The price of one 灵果: the owner's, or the default. */
export const fruitPriceOf=(s:Pick<State,'settings'>)=>s.settings.petPotionPrices?.fruit??petFruitItem.price;
/** The 灵蛋 price the owner set, or the default. */
// 2026-12-10 宗主把灵蛋改为 50 灵兽币：之前存下的价格（egg）不再读取，宗主之后改的存在 spiritEgg。
export const eggPriceOf=(s:Pick<State,'settings'>)=>s.settings.petPotionPrices?.spiritEgg??petEggPrice;
/** The 宝可梦灵蛋 price the owner set, or the default. */
export const pokeEggPriceOf=(s:Pick<State,'settings'>)=>s.settings.petPotionPrices?.pokeEgg??petPokeEggPrice;
/** The 昆仑灵蛋 price the owner set, or the default. */
export const kunlunEggPriceOf=(s:Pick<State,'settings'>)=>s.settings.petPotionPrices?.kunlunEgg??petKunlunEggPrice;
/** 昆仑灵蛋在宝阁上架了没有：有过一场首领战，而且已经结束（打赢、宗主结束或时间到）。和 lib/domain/pet-raid.ts 的 raidOver 一样，
 * 不从那里引入，因为 pet-raid.ts 引入了这个文件。之后开的别的活动（凶水 · 九婴，2026-12-15）在昆仑那场之后，昆仑灵蛋照常上架。 */
export const kunlunEggOpen=(s:Pick<State,'settings'>,now:number)=>{const r=s.settings.petRaid;return !!r&&(!!r.event||!!r.wonAt||!!r.stoppedAt||now>=r.endAt)};
/** The 凶水灵蛋 price the owner set, or the default. */
export const xiongshuiEggPriceOf=(s:Pick<State,'settings'>)=>s.settings.petPotionPrices?.xiongshuiEgg??petXiongshuiEggPrice;
/** 凶水灵蛋在宝阁上架了没有（2026-12-15 宗主「什么时候打完什么时候上线」）：最新一场首领战是「凶水 · 九婴」，而且已经结束
 * （打赢、宗主结束或到了结束时间）。活动进行中不卖；之后宗主再开一场首领战，打完以前也不卖。
 * 例外是霜鹿劫礼（2026-12-19）：它接在九婴后面开，凶水灵蛋照常上架（xiongshuiFrom 记着是哪一场九婴开出来的）。 */
export const xiongshuiEggOpen=(s:Pick<State,'settings'>,now:number)=>{const r=s.settings.petRaid;return !!r&&(r.event==='xmas'?!!r.xiongshuiFrom:r.event==='jiuying'&&(!!r.wonAt||!!r.stoppedAt||now>=r.endAt))};
/** The 异兽灵蛋 price the owner set, or the default (150). */
export const beastEggPriceOf=(s:Pick<State,'settings'>)=>s.settings.petPotionPrices?.beastEgg??petBeastEggPrice;
/** 宝阁灵蛋: name, price and odds. */
export const eggOf=(s:Pick<State,'settings'>,egg:PetEggKind)=>egg==='zodiac'?{name:'生肖灵蛋',price:petZodiacEggPrice,odds:petZodiacEggOdds}:egg==='shanhai'?{name:'山海灵蛋',price:petShanhaiEggPrice,odds:petShanhaiEggOdds}:egg==='poke'?{name:legacySpiritEggName,price:pokeEggPriceOf(s),odds:petPokeEggOdds}:egg==='kunlun'?{name:'昆仑灵蛋',price:kunlunEggPriceOf(s),odds:petKunlunEggOdds}:egg==='xiongshui'?{name:'凶水灵蛋',price:xiongshuiEggPriceOf(s),odds:petXiongshuiEggOdds}:egg==='beast'?{name:'异兽灵蛋',price:beastEggPriceOf(s),odds:petBeastEggOdds}:{name:'灵蛋',price:eggPriceOf(s),odds:petEggOdds};
/** Which 宝阁灵蛋 a kind comes out of, for an egg bought before its price was kept. */
export const eggKindOf=(kind:PetKind):PetEggKind=>isZodiacKind(kind)?'zodiac':isDesignKind(kind)?'beast':isXiongshuiPet(kind)?'xiongshui':isShanhaiKind(kind)?'shanhai':petPokeKinds.includes(kind)?'poke':isRaidPet(kind)?'kunlun':'spirit';
/** 卖蛋价（2026-12-11 起按宗主要求）：买这颗蛋时付的灵兽币的一半，向下取整。没有买价的（免费领的，或记下买价之前买的）
 * 按现在同一种灵蛋（宝可梦就是宝可梦灵蛋，昆仑四灵就是昆仑灵蛋，凶水八宠就是凶水灵蛋）价格的一半。 */
/** 首领战发的灵蛋不能卖，凶水八宠除外（2026-12-16 宗主：凶水蛋卖不掉是 bug），按凶水灵蛋现价的一半卖。 */
export const raidEggLocked=(pet:Pick<PetRecord,'source'|'kind'>)=>pet.source==='raid'&&!isXiongshuiPet(pet.kind);
export const eggSellPriceOf=(s:Pick<State,'settings'>,pet:PetRecord)=>Math.floor(Math.max(0,pet.price??eggOf(s,eggKindOf(pet.kind)).price)/2);
/** The 催灵火 price the owner set, or the default. */
export const quickenPriceOf=(s:Pick<State,'settings'>)=>s.settings.petPotionPrices?.quicken??petQuickenItem.price;
export const petQuickenInput=z.object({petId:id,expectedPrice:z.number().int().min(1).max(1000000).optional(),useHeld:z.literal(true).optional(),requestId}).strict().refine(v=>(v.expectedPrice===undefined)!==(v.useHeld===undefined),'请选择用存着的催灵火还是花灵兽币');
/** 催灵火 a member still holds from 宗门赏赐 (lib/domain/gift-packs.ts) and 霜鹿小铺 (lib/domain/pet-raid.ts). */
export function quickensHeld(p:Pick<Player,'pets'>){
 const got=(p.pets?.quickenGifts??[]).reduce((n,g)=>n+g.quantity,0)+(p.pets?.quickensBought??0);
 return Math.max(0,got-(p.pets?.quickensUsed??0));
}
// takeId 可缺：旧页面的「存入仓库」只发 storeId，给一句看得懂的话，不报 takeId Required（2026-12-13 宗主）。
const soulReleaseInput=z.object({petId:id,confirm:z.literal(true),requestId}).strict();
const petStorageInput=z.object({storeId:id,takeId:id.optional()}).strict();
const schemas={...weeklyCommands,petDungeonHours:dungeonHoursInput,petTarnExchange:tarnExchangeInput,petTarnRewards:tarnRewardsInput,petSupportEggs:petClaimInput,petStorage:petStorageInput,petSoulRelease:soulReleaseInput,petNature:petNatureInput,petPeachBuy:petPeachBuyInput,petPeachFeed:petPeachFeedInput,petOwnerBoost:petOwnerBoostInput,petEggSell:petEggSellInput,petFeed:petFeedInput,petHide:petHideInput,petBreak:petBreakInput,petClaim:petClaimInput,petNest:petNestInput,petNestOut:petNestOutInput,petWarm:petWarmInput,petHatch:petHatchInput,petGrow:petGrowInput,petCarry:petCarryInput,petRename:petRenameInput,petCare:petCareInput,petPillBuy:petPillBuyInput,petAscend:petAscendInput,petGift:petGiftInput,petGiftRevoke:petGiftRevokeInput,petEggBuy:petEggBuyInput,petSummon:petSummonInput,petQuicken:petQuickenInput,petVisit:petVisitInput,petFruitBuy:petFruitBuyInput};
export const petActions=[...Object.keys(schemas),...petBattleActionNames,...petCaptureAdminActions,...petBattleAdminActions];
/** A member's own pet actions touch only their own record, so they may rebase onto newer data (app/api/club/route.ts).
 * 灵宠大赛的球友操作（报名、秘境、禁场、排阵……）改的是 settings.petCup，但每次都在最新的数据上重新校验和执行，所以也可以重放；
 * 否则秘境里别人走一步、到点崩塌一次，大家手里的页面就都要刷新。宗主的开、改、停（petBattleAdminActions）不重放。 */
export const petSelfActions=petActions.filter(a=>a!=='petDungeonHours'&&a!=='petWeeklyReward'&&a!=='petTarnExchange'&&a!=='petTarnRewards'&&a!=='petGift'&&a!=='petGiftRevoke'&&a!=='petOwnerBoost'&&!([...petCaptureAdminActions,...petBattleAdminActions] as readonly string[]).includes(a));
/** 收到宗主赠予的灵蛋就不再免费领取。 */
const hasGift=(h:PetHolding|undefined)=>!!h?.items.some(x=>x.source==='gift');
/** 新来的都是灵蛋，灵蛋只放仓库（2026-12-13）：仓库满了就先不发。 */
function roomFor(h:PetHolding,count=1){
 if(h.items.length+count>petHoldLimit)fail(`灵宠背包和仓库合计最多放 ${petHoldLimit} 只灵宠和灵蛋`+(count>1?`，现在放不下 ${count} 颗新灵蛋`:''));
 const {stored,waiting}=petSlots(h),free=petStorageLimit-stored.length-waiting.length;
 if(free<count)fail(count>1?`仓库只剩 ${Math.max(0,free)} 格，放不下 ${count} 颗灵蛋：灵蛋只能放在仓库，先孵出、喂掉或卖掉几颗`:`仓库满了（${petStorageLimit} 格）：灵蛋只能放在仓库，先孵出、喂掉或卖掉几颗`);
}
export function isPetAction(action:string){return petActions.includes(action)}

const madridDay=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'});
export const petDay=(t:number)=>madridDay.format(t);

/** The counted games a player finished: the same rated games as the realm ledger, practice activities excluded. */
export function countedGames(s:Pick<State,'events'>,games:readonly RatedGame[]|undefined,index?:ReadonlyMap<string,State['events'][number]>){
 if(!games?.length)return [];
 const events=index??new Map(s.events.map(e=>[e.id,e]));
 return games.filter(g=>{const e=events.get(g.eventId);return !e||eventRankingEnabled(e)});
}
/** The egg's stays in the nest: earlier ones before it was swapped or taken out, and the one still going on. */
const nestSpansOf=(pet:PetRecord)=>[...(pet.nestSpans??[]),...(pet.nestAt===undefined?[]:[[pet.nestAt,Infinity] as [number,number]])];
/** 孵化进度（满 petHatchGames 破壳）：每捂一天蛋加 petWarmGain；petPlayCutoff 以前开打、在巢里时打完的局照旧各算 1；
 * 从 petPlayCutoff 起，蛋在孵化巢里每满一天算 petNestDayGames。只增不减：旧局数不动，天数只会随时间变多。 */
export function hatchProgress(pet:PetRecord,games:readonly RatedGame[],now:number){
 if(pet.hatchedAt||pet.quickenedAt!==undefined)return petHatchGames;
 const spans=nestSpansOf(pet);
 let progress=(pet.warmDays?.length??0)*petWarmGain;
 if(spans.length){
  progress+=petDaysSince(spans,now).days*petNestDayGames;
  for(const g of games){
   if(progress>=petHatchGames)break;
   if(g.start<petPlayCutoff&&spans.some(([from,to])=>g.end>from&&g.end<=to))progress++;
  }
 }
 return Math.min(petHatchGames,progress);
}
/** 条件读取的时钟边界（lib/club-read-cache.ts）：这位球友的孵化进度或陪伴进度下一次因为「满一天」而变的时刻。 */
export function nextPetDayAt(h:PetHolding|undefined,now:number){
 let at=Infinity;if(!h)return at;
 const egg=h.nest?h.items.find(x=>x.id===h.nest):undefined;
 if(egg&&!egg.hatchedAt&&egg.quickenedAt===undefined)at=petDaysSince(nestSpansOf(egg),now).next;
 const carried=lastCarry(h),pet=carried&&carried.from===undefined?h.items.find(x=>x.id===carried.petId):undefined;
 if(pet&&!pet.ascendedAt)at=Math.min(at,companionProgress(pet,h.carry,[],now).next);
 return at;
}
export {companionGames,companionProgress,petStage} from './pet-health';
// 相同时刻取列表中最后一条，与原先稳定排序后取末项一致。
function lastCarry(h:PetHolding|undefined){
 const list=h?.carry;if(!list?.length)return;
 let last=list[0];
 for(const item of list)if(item.at>=last.at)last=item;
 return last;
}
/** The id last picked to carry, even if it is away in 羁押 now or was a caught pet since sent home. */
export const carriedPetId=(h:PetHolding|undefined)=>lastCarry(h)?.petId;
/** The own pet the carry records name now: the one picked, unless it is away in 羁押 or gone. */
export function pickedOwnPet(h:PetHolding|undefined,now:number){
 const c=lastCarry(h),pet=c&&c.from===undefined?bagPets(h).find(x=>x.id===c.petId):undefined;
 return pet&&!activeCapture(pet,now)?pet:undefined;
}
/** 自动携带的人选：自己背包里已破壳、没被押走的灵宠中亲密最高的（同样高的取先得到的）。 */
export function bestHomePet(h:PetHolding|undefined,now:number){
 return bagPets(h).filter(x=>x.hatchedAt&&!activeCapture(x,now)).sort((a,b)=>petAffinityOf(b)-petAffinityOf(a)||a.at-b.at)[0];
}
/** The member's own pet with them now: the one picked, unless it is away in 羁押. 自动携带（2026-12-11 起按宗主要求）：
 * 没选自己的灵宠时（从没选过，选的那只被押走、喂掉或被夺走）就算带着亲密最高的那只；记录由 autoCarry 补上。
 * 带着押来的灵宠时仍算没带自己的（守家另见 lib/domain/pet-battle.ts guardOf）。 */
export function carriedOwnPet(h:PetHolding|undefined,now:number){
 const picked=pickedOwnPet(h,now);if(picked)return picked;
 return lastCarry(h)?.from===undefined?bestHomePet(h,now):undefined;
}
/** 自动携带（2026-12-11 起按宗主要求）：谁身上没带自己的灵宠，也没带着还押在座下的灵宠，就补一条携带记录，带上亲密最高的
 * 那只（bestHomePet）。押来的灵宠回去了的，从它回去那一刻算起；其余从现在算起。每次维护时跑一遍，没有要补的什么都不改。 */
export function autoCarry(s:State,now:number){
 const fixed:{playerId:string;petId:string}[]=[];
 for(const p of s.players){const h=p.pets;if(!h?.items.length)continue;
  const last=lastCarry(h);let at=now;
  if(last&&last.from===undefined&&pickedOwnPet(h,now))continue;
  if(last&&last.from!==undefined){
   const cap=s.players.find(o=>o.id===last.from)?.pets?.items.find(x=>x.id===last.petId)?.captures?.find(c=>c.at===last.cap);
   if(cap&&cap.until>now)continue;
   if(cap)at=Math.max(last.at,cap.until);
  }
  const best=bestHomePet(h,now);if(!best)continue;
  h.carry=[...(h.carry??[]),{petId:best.id,at:Math.max(at,best.hatchedAt??at),free:true}];fixed.push({playerId:p.id,petId:best.id});
 }
 if(!fixed.length)return false;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:'system:pet-auto-carry',action:'petAutoCarry',reason:'没有携带自己的灵宠，自动携带亲密最高的一只',changes:{carried:fixed}});
 return true;
}
/** A pet away in 羁押 cannot be cared for, grown or carried by its owner until it is back. */
function home(pet:PetRecord,now:number){if(activeCapture(pet,now))fail('它被羁押在别人座下，回来以后才行')}

/** 进化（长成成年、化形、破境丹）以后气血回满、重伤解除：气血上限变大了，旧的气血不再算数（2026-12-10 修）。 */
function evolved(pet:PetRecord,now:number){
 delete pet.fight;delete pet.guardRecovery;
 if(pet.wounds?.some(w=>w.cured===undefined))pet.wounds=pet.wounds.map(w=>w.cured===undefined?{...w,cured:now}:w);
}
export function member(s:State,a:Account,doing:string){
 const p=s.players.find(p=>p.id===a.playerId);
 if(!p?.enabled||isGuest(s,p.id)||!s.accounts.some(x=>x.playerId===p.id))fail(`只有已启用的正式球友可以${doing}`);
 return p;
}
export const holding=(p:Player):PetHolding=>p.pets??(p.pets={items:[]});
function ownedPet(p:Player,petId:string){
 const pet=p.pets?.items.find(x=>x.id===petId);
 if(!pet)fail('你没有这只灵宠');
 return pet;
}
/** 出战、配招、喂养等操作只接受背包中的灵宠；灵蛋都在仓库，孵化、卖蛋、喂掉直接用仓库里的（待安置的不行）。 */
export function petOf(p:Player,petId:string){
 const pet=ownedPet(p,petId),{bag,stored}=petSlots(p.pets);
 if(!bag.includes(pet)&&!(stored.includes(pet)&&!pet.hatchedAt))fail(pet.hatchedAt?'请先将这只灵宠取回背包':'这颗灵蛋还在排队等仓库空位');
 return pet;
}
export function gamesOf(s:State,playerId:string,now:number){return countedGames(s,realmLedger(s,now).byPlayer.get(playerId))}
export function storageClock(s:State,p:Player,now:number):StorageClock{
 let games:RatedGame[]|undefined;
 return {now,rate:hpRate(s),games:()=>games??=gamesOf(s,p.id,now)};
}
export function newPet(kind:PetKind,source:PetRecord['source'],now:number,extra:Partial<PetRecord>={}):PetRecord{return {id:crypto.randomUUID(),kind,at:now,source,affinity:0,...(now>=petHundredLevelSince?{levelBaseline:{version:1 as const,at:now,affinity:0,offset:0}}:{}),...extra}}
/** Put an egg straight into the nest when the nest is empty. */
function nestIfEmpty(h:PetHolding,pet:PetRecord,now:number){if(pet.storage!=='waiting'&&!pet.hatchedAt&&!h.nest){h.nest=pet.id;pet.nestAt=now}}
/** 灵墟寻宝宝库里捡到的灵蛋（lib/domain/lingxu-play.ts）：和抽到的蛋一样进仓库；仓库或背包满了不给，返回 null 由调用方改发灵兽币。 */
export function grantEgg(s:State,p:Player,kind:PetKind,now:number){
 const h=holding(p);try{roomFor(h)}catch{return null}
 const pet=newPet(kind,'draw',now);receivePet(h,pet,storageClock(s,p,now));nestIfEmpty(h,pet,now);return pet;
}

/** 领取灵蛋：每人一次，服务器从随机池里抽一只，抽中结果记下，不能重抽。 */
export function petClaim(s:State,a:Account,input:unknown,now:number,random:()=>number=Math.random){
 const c=petClaimInput.parse(input),p=member(s,a,'领取灵蛋'),h=holding(p);
 const prior=h.items.find(x=>x.requestId===c.requestId);if(prior)return prior;
 if(h.claimedAt)fail('灵蛋已经领过了，每人只能领一颗');
 if(hasGift(h))fail('已收到宗主赠予的灵蛋，不能再免费领取');
 const pool=petDrawPool.filter(k=>!h.items.some(x=>x.kind===k));if(!pool.length)fail('这些灵宠你都有了');roomFor(h);
 const kind=pool[Math.min(pool.length-1,Math.floor(random()*pool.length))];
 const pet=newPet(kind,'draw',now,{requestId:c.requestId});
 receivePet(h,pet,storageClock(s,p,now));h.claimedAt=now;nestIfEmpty(h,pet,now);
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petClaim',reason:'领取灵蛋',changes:{playerId:p.id,kind,petId:pet.id}});
 return pet;
}
/** 绑定蛋只走基础灵蛋的概率表。不能从客户端指定种类、档次、数量或价格。 */
function rollEgg(odds:typeof petEggOdds,random:()=>number){
 let roll=random();
 for(const o of odds){if(roll<o.chance)return o.kind;roll-=o.chance}
 return odds[odds.length-1].kind;
}
export function petSupportEggs(s:State,a:Account,input:unknown,now:number,random:()=>number=Math.random){
 const c=petClaimInput.parse(input),p=member(s,a,'领取扶持灵蛋'),h=holding(p);
 if(h.support?.eggs?.requestId===c.requestId)return h.support.eggs.count;
 if(!supportActive(s,h))fail('当前不在灵宠扶持计划内');
 if(h.support?.eggs)fail('绑定灵蛋已经领过，每人只能补领一次');
 const count=supportEggCount(h);
 if(!count)fail('灵宠和灵蛋已满三只，无需补领');
 const clock=storageClock(s,p,now);
 const items=Array.from({length:count},()=>newPet(rollEgg(petEggOdds,random),'support',now));
 for(const egg of items){receivePet(h,egg,clock);nestIfEmpty(h,egg,now)}
 h.support={...h.support,eggs:{at:now,requestId:c.requestId,count}};
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petSupportEggs',reason:'领取绑定基础灵蛋',
  changes:{playerId:p.id,requestId:c.requestId,egg:'spirit',count,petIds:items.map(x=>x.id),kinds:items.map(x=>x.kind)}});
 return count;
}
/** 宗主赠予灵蛋：任何种类都能送（2026-12-21 起），可重复赠同种；仓库满了不能送。只认宗主，副宗主和普通球友都不行。
 * POST /api/club 的请求键和这颗蛋同事务提交，因此重发同一次确认不会多送。 */
export function petGift(s:State,a:Account,input:unknown,now:number){
 if(!isClubOwner(s,a))fail('403: 只有宗主可以赠予灵蛋');
 const c=petGiftInput.parse(input);
 const p=s.players.find(x=>x.id===c.playerId);
 if(!p?.enabled||isGuest(s,p.id)||!s.accounts.some(x=>x.playerId===p.id))fail('只能赠予已启用的正式球友');
 const h=holding(p);roomFor(h);
 const pet=newPet(c.kind,'gift',now,{giftedBy:a.id});receivePet(h,pet,storageClock(s,p,now));nestIfEmpty(h,pet,now);
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petGift',reason:'宗主赠予灵蛋',changes:{playerId:p.id,kind:c.kind,petId:pet.id}});
 return pet;
}
const stageOrder:Record<PetStage,number>={egg:-1,baby:0,adult:1,ascend:2};
const stageLabel:Record<PetStage,string>={egg:'灵蛋',baby:'幼崽',adult:'成年',ascend:'化形'};
/** 宗主提升灵宠（2026-12-11 起，按宗主要求）：宗主给任何一位已启用正式球友（包括自己）的一只破壳灵宠，直接提升品阶和亲密
 * 等级，只升不降。不看局数、亲密和化形丹，不扣任何人的灵兽币；正被羁押的也行。升品阶和破境丹一样气血回满、解除重伤；亲密
 * 直接设到那一级的起点（有百级起点的照样按 offset 换算）。记入宗门事务记录。 */
export function petOwnerBoost(s:State,a:Account,input:unknown,now:number){
 if(!isClubOwner(s,a))fail('403: 只有宗主可以提升球友的灵宠');
 const c=petOwnerBoostInput.parse(input),p=s.players.find(x=>x.id===c.playerId);
 if(!p?.enabled||isGuest(s,p.id)||!s.accounts.some(x=>x.playerId===p.id))fail('只能提升已启用正式球友的灵宠');
 const pet=ownedPet(p,c.petId);
 if(!pet.hatchedAt)fail('灵蛋要先孵出来才能提升');
 const fromStage=petStage(pet),fromLevel=petLevelOf(pet);
 if(c.stage&&stageOrder[c.stage]<stageOrder[fromStage])fail(`只能提升：它现在已经是${stageLabel[fromStage]}`);
 if(c.level!==undefined&&c.level<fromLevel)fail(`只能提升：它现在已经 Lv.${fromLevel}`);
 const stageUp=!!c.stage&&stageOrder[c.stage]>stageOrder[fromStage],levelUp=c.level!==undefined&&c.level>fromLevel;
 if(!stageUp&&!levelUp)fail('它已经是这个品阶和等级了');
 settlePetSlots(holding(p),storageClock(s,p,now));
 // 入库时若一直满血就没有气血记录，升阶或升级前先保留原来的数值。
 if(pet.storage&&!pet.fight)pet.fight={hp:petHp(pet,p.pets,[],now,hpRate(s)).hp,at:now,paused:true};
 if(stageUp){if(!pet.grownAt)pet.grownAt=now;if(c.stage==='ascend')pet.ascendedAt=now;if(!pet.storage)evolved(pet,now)}
 if(levelUp)pet.affinity=affinityFor(c.level!,pet.kind)+(pet.levelBaseline?.offset??0);
 const toStage=petStage(pet),toLevel=petLevelOf(pet),name=pet.name??petInfo(pet.kind)?.name??'';
 const what=[stageUp?`品阶${stageLabel[fromStage]}→${stageLabel[toStage]}`:'',levelUp?`亲密 Lv.${fromLevel}→Lv.${toLevel}`:''].filter(Boolean).join('，');
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petOwnerBoost',reason:`宗主提升${p.name}的${petInfo(pet.kind)?.label??''}「${name}」：${what}`,
  changes:{playerId:p.id,petId:pet.id,kind:pet.kind,fromStage,toStage,fromLevel,toLevel}});
 return pet;
}
/** For the owner: every hatched pet of an enabled member, to pick one to raise. */
export function boostTargets(s:State,members:ReadonlySet<string>=new Set(s.accounts.map(a=>a.playerId))){
 return s.players.filter(p=>p.enabled&&members.has(p.id)).flatMap(p=>(p.pets?.items??[]).filter(x=>x.hatchedAt).map(pet=>({
  playerId:p.id,petId:pet.id,player:p.name,name:pet.name??petInfo(pet.kind)?.name??'',kind:pet.kind,label:petInfo(pet.kind)?.label??pet.kind,stage:petStage(pet),level:petLevelOf(pet)})))
  .sort((x,y)=>x.player.localeCompare(y.player,'zh-CN')||stageOrder[y.stage]-stageOrder[x.stage]||y.level-x.level);
}
/** 宗主收回灵蛋：任何还没破壳的蛋都能收回（免费领的、赠予的、宝阁买的）。宝阁买的照付的灵兽币退还；免费领的收回后不能再领。
 * 它在孵化巢里就空出巢，换上储物戒里下一颗没孵的蛋。 */
export function petGiftRevoke(s:State,a:Account,input:unknown,now:number){
 if(!isClubOwner(s,a))fail('403: 只有宗主可以收回灵蛋');
 const c=petGiftRevokeInput.parse(input),p=s.players.find(x=>x.id===c.playerId),h=p?.pets;
 const pet=c.petId?h?.items.find(x=>x.id===c.petId):h?.items.find(x=>x.kind===c.kind&&!x.hatchedAt)??h?.items.find(x=>x.kind===c.kind);
 if(!p||!h||!pet)fail('对方没有这颗灵蛋');
 if(pet.hatchedAt)fail('已经破壳的灵宠不能收回');
 removePet(h,pet,storageClock(s,p,now));
 if(h.nest===pet.id){h.nest=undefined;const next=petSlots(h).stored.find(x=>!x.hatchedAt);if(next)nestIfEmpty(h,next,now)}
 const refund=pet.source==='shop'?pet.price??0:0;
 if(refund>0)appendPetLedger(s,{playerId:p.id,delta:refund,kind:'refund',reason:'宗主收回宝阁灵蛋，退还灵兽币',actor:a.id,at:now,requestId:`pet-revoke:${pet.id}`});
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petGiftRevoke',reason:'宗主收回灵蛋',changes:{playerId:p.id,kind:pet.kind,petId:pet.id,source:pet.source,refund}});
}
/** 宝阁灵蛋：扣灵兽币，按 petEggOdds 随机一只（可能和已有的重复），收进储物戒；孵化巢空着就直接放进去。同一请求编号重发不重复扣费。
 * 2026-12-21 起（宗主「只能有召唤，灵蛋就不卖了」）所有灵蛋停售，新蛋只从灵蛋召唤（petSummon）来；旧请求重发仍返回当时那颗。
 * 下面的写法留着：宗主改主意时把 eggsOnSale 改回 true 就能恢复。onSale 只给测试用，用来摆出停售以前买下的蛋；命令入口不传。 */
export const eggsOnSale=false;
export function petEggBuy(s:State,a:Account,input:unknown,now:number,random:()=>number=Math.random,{onSale=eggsOnSale}:{onSale?:boolean}={}){
 const c=petEggBuyInput.parse(input),p=member(s,a,'购买灵蛋'),h=holding(p),egg=eggOf(s,c.egg??'spirit'),price=egg.price;
 if(!onSale){const prior=h.items.find(x=>x.requestId===c.requestId);if(prior)return prior;fail(`${egg.name}已经停售，新灵蛋请到灵宠园「${petSummonName}」；已有的灵蛋照常孵化、出售`)}
 if(c.egg==='kunlun'&&!kunlunEggOpen(s,now))fail('昆仑灵蛋要等首领战结束以后才上架');
 if(c.egg==='xiongshui'&&!xiongshuiEggOpen(s,now))fail('凶水灵蛋要等凶水 · 九婴首领战结束以后才上架');
 const prior=h.items.find(x=>x.requestId===c.requestId);if(prior)return prior;
 if(c.egg==='poke')fail('初灵蛋已下架，已有灵蛋可照常孵化');
 if(s.treasureLedger.some(r=>r.actor===a.id&&r.requestId===c.requestId))fail('此请求编号已经用于其他操作');
 if(c.expectedPrice!==price)fail(`409: ${egg.name}价格已更新，请刷新后重新确认`);
 roomFor(h);
 if(petCoinBalance(s,p.id)<price)fail('囊中灵兽币不足');
 const kind=rollEgg(egg.odds,random);
 appendPetLedger(s,{playerId:p.id,delta:-price,kind:'redeem',reason:egg.name,actor:a.id,at:now,requestId:c.requestId});
 const pet=newPet(kind,'shop',now,{requestId:c.requestId,price});receivePet(h,pet,storageClock(s,p,now));nestIfEmpty(h,pet,now);
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petEggBuy',reason:'宝阁购买'+egg.name,changes:{playerId:p.id,egg:c.egg??'spirit',kind,petId:pet.id,price}});
 return pet;
}
/** 灵蛋召唤（docs/PET_SUMMON.md）：一次请求里扣灵兽币、发灵蛋、更新保底计数、记流水和审计，哪一步不成都不落地。
 * 先核对价格、仓库放不放得下、灵兽币够不够，都通过了才抽。同一请求编号重发不重复扣币发蛋，返回当时的结果。
 * 召出的是普通购买蛋（source 'shop'、price 是一抽的价格、summon 标记），卖蛋得一半。 */
export function petSummon(s:State,a:Account,input:unknown,now:number,random:()=>number=secureRandom){
 const c=petSummonInput.parse(input),p=member(s,a,petSummonName),h=holding(p),price=summonRule.price,total=price*c.count;
 const prior=s.treasureLedger.find(r=>r.actor===a.id&&r.requestId===c.requestId);
 if(prior){if(prior.playerId!==p.id||prior.kind!=='redeem'||!prior.reason.startsWith(petSummonName))fail('此请求编号已经用于其他操作');return h.summon?.log.find(x=>x.id===c.requestId)?.eggs??[]}
 if(c.expectedPrice!==price)fail(`409: ${petSummonName}价格已更新，请刷新后重新确认`);
 roomFor(h,c.count);
 if(petCoinBalance(s,p.id)<total)fail(`囊中灵兽币不足：${c.count>1?'十连':'召唤一次'}要 ${total} 灵兽币`);
 const before=h.summon?.misses??0,{eggs:drawn,misses}=summonDraw(before,c.count,random),clock=storageClock(s,p,now);
 appendPetLedger(s,{playerId:p.id,delta:-total,kind:'redeem',reason:c.count>1?`${petSummonName}·十连`:petSummonName,actor:a.id,at:now,requestId:c.requestId});
 const pets=drawn.map(d=>{const pet=newPet(d.kind,'shop',now,{price,summon:true});receivePet(h,pet,clock);nestIfEmpty(h,pet,now);return pet});
 const eggs=drawn.map(d=>({k:d.kind,...(d.guaranteed?{g:1 as const}:{})}));
 const log=[...(h.summon?.log??[]),{id:c.requestId,at:now,eggs}];
 while(log.length>1&&log.reduce((n,x)=>n+x.eggs.length,0)>summonLogEggs)log.shift();
 h.summon={misses,total:(h.summon?.total??0)+c.count,log};
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petSummon',reason:`${petSummonName} ${c.count} 次，花 ${total} 灵兽币`,
  changes:{playerId:p.id,requestId:c.requestId,count:c.count,price,total,missesBefore:before,missesAfter:misses,eggs:drawn.map((d,i)=>({petId:pets[i].id,kind:d.kind,rarity:d.rarity,guaranteed:d.guaranteed}))}});
 return eggs;
}
/** 灵蛋召唤给页面看的：价格、十连几抽、保底抽数和还差几抽、每档每只的概率、自己最近的召唤（新的在前）。 */
export function summonView(h:PetHolding|undefined){
 const pity=summonRule.pity;
 return {price:summonRule.price,ten:summonRule.ten,pity,left:Math.max(1,pity-(h?.summon?.misses??0)),total:h?.summon?.total??0,odds:summonOdds(),
  log:[...(h?.summon?.log??[])].reverse().map(x=>({id:x.id,at:x.at,eggs:x.eggs.map(e=>({kind:e.k,guaranteed:!!e.g}))}))};
}
/** 放入孵化巢：孵化巢一次只放一颗；在巢里每满一天算 1 点孵化进度（2026-12-18 起不再看打球）。 */
export function petNest(s:State,a:Account,input:unknown,now:number){
 const c=petNestInput.parse(input),p=member(s,a,'孵蛋'),h=holding(p),pet=petOf(p,c.petId);
 if(pet.hatchedAt)fail('它已经破壳了');
 if(h.nest===pet.id)return pet;
 // 换蛋: the egg in the nest goes back to the ring and keeps the games it has; this one takes its place
 const current=h.nest?h.items.find(x=>x.id===h.nest):undefined;
 if(current&&!current.hatchedAt&&current.nestAt!==undefined){current.nestSpans=[...(current.nestSpans??[]),[current.nestAt,now]];current.nestAt=undefined}
 h.nest=pet.id;pet.nestAt=now;
 if(current&&!current.hatchedAt)s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petNest',reason:'孵化巢换蛋',changes:{playerId:p.id,out:current.id,in:pet.id}});
 return pet;
}
/** 移出孵化巢（2026-12-12 宗主）：只有一颗蛋时没法换蛋，也就没法把它拿出来喂掉；现在可以直接拿回储物戒，孵化巢空着。
 * 拿出来的蛋保留已孵的局数，以后放回去接着算（和换蛋一样记在 nestSpans）。已经拿出来的再按一次不报错。 */
export function petNestOut(s:State,a:Account,input:unknown,now:number){
 const c=petNestOutInput.parse(input),p=member(s,a,'孵蛋'),h=holding(p),pet=petOf(p,c.petId);
 if(pet.hatchedAt)fail('它已经破壳了');
 if(h.nest!==pet.id)return pet;
 if(pet.nestAt!==undefined){pet.nestSpans=[...(pet.nestSpans??[]),[pet.nestAt,now]];pet.nestAt=undefined}
 h.nest=undefined;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petNestOut',reason:'移出孵化巢',changes:{playerId:p.id,petId:pet.id,kind:pet.kind}});
 return pet;
}
/** 捂蛋：每天第一次长按孵化巢里的蛋，孵化进度加 0.5。 */
export function petWarm(s:State,a:Account,input:unknown,now:number){
 const c=petWarmInput.parse(input),p=member(s,a,'捂蛋'),h=holding(p),pet=petOf(p,c.petId),day=petDay(now);
 if(h.nest!==pet.id||pet.hatchedAt)fail('只能捂孵化巢里的蛋');
 if(h.items.some(x=>x.warmDays?.includes(day)))fail('今天已经捂过蛋了');
 pet.warmDays=[...(pet.warmDays??[]),day];return pet;
}
/** 催灵火：把孵化巢里的蛋一下子孵好，客户端随即播破壳演出并确认 petHatch。用宗门赏赐送的（useHeld）不花灵兽币，
 * 否则花灵兽币当场买一把。同一请求编号重发不重复扣费、不重复扣数量。 */
/** 光顾 is recorded on the garden visited, once per visitor per Madrid day, the last 30 kept; only the owner reads them
 * (lib/domain/pet-battle.ts petBattleView). Looking at one's own garden is not a visit. */
export const visitKeep=30;
export function petVisit(s:State,a:Account,input:unknown,now:number){
 const c=petVisitInput.parse(input),me=member(s,a,'光顾灵宠园');
 if(c.playerId===me.id)return;
 const p=s.players.find(x=>x.id===c.playerId);
 if(!p?.enabled||isGuest(s,p.id)||!s.accounts.some(x=>x.playerId===p.id))fail('这位球友没有灵宠园');
 const h=holding(p),today=petDay(now);
 if(h.visits?.some(v=>v.by===me.id&&petDay(v.at)===today))return;
 h.visits=[...(h.visits??[]),{by:me.id,at:now}].slice(-visitKeep);
}
export function petQuicken(s:State,a:Account,input:unknown,now:number){
 const c=petQuickenInput.parse(input),p=member(s,a,'使用催灵火'),h=holding(p);
 const prior=s.treasureLedger.find(r=>r.actor===a.id&&r.requestId===c.requestId);
 if(prior){if(prior.playerId!==p.id||prior.reason!==petQuickenItem.name)fail('此请求编号已经用于其他操作');return petOf(p,c.petId)}
 if(s.audits.some(x=>x.action==='petQuicken'&&x.actor===a.id&&(x.changes as {requestId?:string}|undefined)?.requestId===c.requestId))return petOf(p,c.petId);
 const pet=petOf(p,c.petId);
 if(pet.hatchedAt)fail('它已经破壳了');
 if(h.nest!==pet.id)fail('先把蛋放进孵化巢，再烧催灵火');
 if(hatchProgress(pet,gamesOf(s,p.id,now),now)>=petHatchGames)fail('它已经孵好了，等它破壳就行');
 if(c.useHeld){
  if(quickensHeld(p)<1)fail(`储物戒里没有${petQuickenItem.name}了`);
  h.quickensUsed=(h.quickensUsed??0)+1;
 }else{
  if(c.expectedPrice!==quickenPriceOf(s))fail(`409: ${petQuickenItem.name}价格已更新，请刷新后重新确认`);
  if(petCoinBalance(s,p.id)<quickenPriceOf(s))fail('囊中灵兽币不足');
  appendPetLedger(s,{playerId:p.id,delta:-quickenPriceOf(s),kind:'redeem',reason:petQuickenItem.name,actor:a.id,at:now,requestId:c.requestId});
 }
 pet.quickenedAt=now;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petQuicken',reason:c.useHeld?'使用存着的催灵火':'使用催灵火',changes:{playerId:p.id,petId:pet.id,kind:pet.kind,requestId:c.requestId,...(c.useHeld?{held:true}:{price:quickenPriceOf(s)})}});
 return pet;
}
/** 破壳：进度满了由客户端播完演出后确认；服务器按记录核对，破壳后不再退回。 */
export function petHatch(s:State,a:Account,input:unknown,now:number){
 const c=petHatchInput.parse(input),p=member(s,a,'孵蛋'),h=holding(p),pet=petOf(p,c.petId);
 if(pet.hatchedAt)return pet;
 if(h.nest!==pet.id)fail('它还没放进孵化巢');
 if(hatchProgress(pet,gamesOf(s,p.id,now),now)<petHatchGames)fail(`还没孵好：孵化进度要满 ${petHatchGames}，蛋在孵化巢里每满一天加 ${petNestDayGames}，每天捂蛋加 ${petWarmGain}`);
 pet.hatchedAt=now;gainPetAffinity(pet,petHatchAffinity);h.nest=undefined;
 // 在仓库孵出来的：背包有空位就进背包，满了先留在仓库（2026-12-13）
 settlePetSlots(h,storageClock(s,p,now));
 if(!carriedPetId(h)&&bagPets(h).includes(pet))h.carry=[...(h.carry??[]),{petId:pet.id,at:now}];
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petHatch',reason:'灵蛋破壳',changes:{playerId:p.id,kind:pet.kind,petId:pet.id}});
 return pet;
}
export function canGrow(pet:PetRecord,games:number){return !!pet.hatchedAt&&!pet.grownAt&&games>=petGrowth.adult.games&&petLevelOf(pet)>=petGrowth.adult.level}
export function canAscend(pet:PetRecord,games:number){return !!pet.grownAt&&!pet.ascendedAt&&games>=petGrowth.ascend.games&&petLevelOf(pet)>=petGrowth.ascend.level}
/** 长成成年：条件满足后由客户端播完演出确认。 */
export function petGrow(s:State,a:Account,input:unknown,now:number){
 const c=petGrowInput.parse(input),p=member(s,a,'培养灵宠'),h=holding(p),pet=petOf(p,c.petId);
 if(pet.grownAt)return pet;home(pet,now);
 if(!canGrow(pet,companionProgress(pet,h.carry,gamesOf(s,p.id,now),now).games))fail(`还不能长大：陪伴进度要满 ${petGrowth.adult.games}（携带它每满一天加 ${petCarryDayGames}），亲密到 Lv.${petGrowth.adult.level}`);
 pet.grownAt=now;evolved(pet,now);return pet;
}
/** Whom a member holds in 羁押 now: the pet, its owner and the capture. */
export function heldBy(s:Pick<State,'players'>,playerId:string,now:number){
 return s.players.flatMap(o=>(o.pets?.items??[]).flatMap(pet=>{const cap=activeCapture(pet,now);return cap?.by===playerId?[{owner:o,pet,cap}]:[]}));
}
/** 携带：同一时间只带一只，随时可以换（2026-12-10 起不限次数）。羁押来的灵宠也能带；被押走的不能。手上那只被押走了
 * 或者押来的已经回去了，再换一只记为 free。 */
export function petCarry(s:State,a:Account,input:unknown,now:number){
 const c=petCarryInput.parse(input),p=member(s,a,'携带灵宠'),h=holding(p),own=p.pets?.items.find(x=>x.id===c.petId);
 const caught=own?undefined:heldBy(s,p.id,now).find(x=>x.pet.id===c.petId);
 if(!own&&!caught)fail('你没有这只灵宠');
 const pet=own??caught!.pet;
 if(!pet.hatchedAt)fail('灵蛋不能携带，孵出来才行');
 if(own){if(!bagPets(h).includes(own))fail('请先将这只灵宠取回背包');home(own,now)}
 const list=h.carry??[],last=lastCarry(h);
 if(last?.petId===pet.id&&(own?last.from===undefined:last.cap===caught!.cap.at))return pet;
 const lost=!!last&&(last.from!==undefined?!heldBy(s,p.id,now).some(x=>x.pet.id===last.petId&&x.cap.at===last.cap):!pickedOwnPet(h,now));
 h.carry=[...list,{petId:pet.id,at:now,...(caught?{from:caught.owner.id,cap:caught.cap.at}:{}),...(lost?{free:true}:{})}];return pet;
}
export function petRename(s:State,a:Account,input:unknown){
 const c=petRenameInput.parse(input),p=member(s,a,'给灵宠起名'),pet=petOf(p,c.petId);
 pet.name=c.name;return pet;
}
/** 灵果还会回血。只服够升级或回血所需的数量，避免库存白扣。 */
function fruitForHealing(s:State,p:Player,pet:PetRecord,now:number,counted?:readonly RatedGame[]){
 if(!pet.hatchedAt||!pet.fight)return 0;
 const {hp,max}=petHp(pet,p.pets,counted??gamesOf(s,p.id,now),now,hpRate(s));
 return Math.max(0,Math.ceil((max-hp-.5)/(max*battleRecovery.fruit)));
}
/** 照顾灵宠：客户端攒几次再一起报，服务器按当天上限截断。灵果先用当天免费的，再用买来存着的。返回实际加的亲密度。 */
export function petCare(s:State,a:Account,input:unknown,now:number){
 const c=petCareInput.parse(input),p=member(s,a,'照顾灵宠'),pet=petOf(p,c.petId),day=petDay(now);
 if(!pet.hatchedAt)fail('灵蛋还没破壳');home(pet,now);
 const care=pet.care?.day===day?{...pet.care}:{day},room=affinityRemaining(petAffinityOf(pet),pet.kind);let gain=0,freeGain=0;
 const support=supportActive(s,p.pets);
 const earned=()=>gain+(support?supportBonus(pet,freeGain):0);
 for(const kind of petCareKinds){
  const rule=petCareRules[kind],used=care[kind]??0;
  const toTrain=Math.ceil(Math.max(0,room-earned())/rule.gain),requested=c[kind]??0;
  const useful=Math.max(toTrain,kind==='fruit'&&requested>toTrain&&toTrain<Math.ceil(1/battleRecovery.fruit)?fruitForHealing(s,p,pet,now):0),want=Math.min(requested,useful);
  const free=Math.max(0,Math.min(want,rule.max-used));
  // bought 灵果 go past the day's free ones; the day's count then runs above the limit
  const bought=kind==='fruit'?Math.min(want-free,p.pets?.fruits??0):0,take=free+bought;
  if(bought)p.pets!.fruits=(p.pets!.fruits??0)-bought;
  if(take){care[kind]=used+take;gain+=take*rule.gain;freeGain+=free*rule.gain}
 }
 if(!gain)return 0;
 const gained=gainPetAffinity(pet,earned());
 pet.care=care;
 if(support&&gained){recordSupportDay(s,a,p,now,day);graduate(p.pets!,now)}
 return gained;
}
/** 买化形丹：扣灵兽币，收进储物戒。同一请求编号重发不重复扣费。 */
export function petPillBuy(s:State,a:Account,input:unknown,now:number){
 const c=petPillBuyInput.parse(input),p=member(s,a,'购买化形丹'),h=holding(p);
 const prior=s.treasureLedger.find(r=>r.actor===a.id&&r.requestId===c.requestId);
 if(prior){if(prior.playerId!==p.id||prior.kind!=='redeem'||prior.reason!=='化形丹')fail('此请求编号已经用于其他操作');return h.pills??0}
 if(c.expectedPrice!==petPillPrice)fail('409: 化形丹价格已更新，请刷新后重新确认');
 if(petCoinBalance(s,p.id)<petPillPrice)fail('囊中灵兽币不足');
 appendPetLedger(s,{playerId:p.id,delta:-petPillPrice,kind:'redeem',reason:'化形丹',actor:a.id,at:now,requestId:c.requestId});
 h.pills=(h.pills??0)+1;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petPillBuy',reason:'购买化形丹',changes:{playerId:p.id,price:petPillPrice}});
 return h.pills;
}
/** 买灵果：一次买几个，存着，当天免费的喂完以后接着喂。同一请求编号重发不重复扣费。 */
export function petFruitBuy(s:State,a:Account,input:unknown,now:number){
 const c=petFruitBuyInput.parse(input),p=member(s,a,'购买灵果'),h=holding(p),price=fruitPriceOf(s),total=price*c.quantity;
 const prior=s.treasureLedger.find(r=>r.actor===a.id&&r.requestId===c.requestId);
 if(prior){if(prior.playerId!==p.id||prior.kind!=='redeem'||prior.reason!==petFruitItem.name)fail('此请求编号已经用于其他操作');return h.fruits??0}
 if(c.expectedPrice!==price)fail('409: 灵果价格已更新，请刷新后重新确认');
 const held=h.fruits??0;if(held+c.quantity>petFruitItem.holdLimit)fail(`灵果最多存 ${petFruitItem.holdLimit} 个，现在还能买 ${Math.max(0,petFruitItem.holdLimit-held)} 个`);
 if(petCoinBalance(s,p.id)<total)fail('囊中灵兽币不足');
 appendPetLedger(s,{playerId:p.id,delta:-total,kind:'redeem',reason:petFruitItem.name,actor:a.id,at:now,requestId:c.requestId});
 h.fruits=held+c.quantity;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petFruitBuy',reason:`购买灵果 ${c.quantity} 个`,changes:{playerId:p.id,quantity:c.quantity,price}});
 return h.fruits;
}
/** 蟠桃：花灵兽币买来存着，最多 petPeachItem.holdLimit 个；同一请求编号重发不重复扣费。 */
export function petPeachBuy(s:State,a:Account,input:unknown,now:number){
 const c=petPeachBuyInput.parse(input),p=member(s,a,'购买蟠桃'),h=holding(p),price=peachPriceOf(s),total=price*c.quantity;
 const prior=s.treasureLedger.find(r=>r.actor===a.id&&r.requestId===c.requestId);
 if(prior){if(prior.playerId!==p.id||prior.kind!=='redeem'||prior.reason!==petPeachItem.name)fail('此请求编号已经用于其他操作');return h.peaches??0}
 if(c.expectedPrice!==price)fail(`409: ${petPeachItem.name}价格已更新，请刷新后重新确认`);
 const held=h.peaches??0;if(held+c.quantity>petPeachItem.holdLimit)fail(`${petPeachItem.name}最多存 ${petPeachItem.holdLimit} 个，现在还能买 ${Math.max(0,petPeachItem.holdLimit-held)} 个`);
 if(petCoinBalance(s,p.id)<total)fail('囊中灵兽币不足');
 appendPetLedger(s,{playerId:p.id,delta:-total,kind:'redeem',reason:petPeachItem.name,actor:a.id,at:now,requestId:c.requestId});
 h.peaches=held+c.quantity;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petPeachBuy',reason:`购买${petPeachItem.name} ${c.quantity} 个`,changes:{playerId:p.id,quantity:c.quantity,price}});
 return h.peaches;
}
/** 洗心丹（2026-12-11 起按宗主要求）：一次付 naturePriceOf 灵兽币，已破壳、在家的灵宠按几率换一个新性格，不会和原来一样。
 * 同一请求编号重发不重复扣费、不再换。 */
export function petNature(s:State,a:Account,input:unknown,now:number,random:()=>number=Math.random){
 const c=petNatureInput.parse(input),p=member(s,a,'换性格'),pet=petOf(p,c.petId),price=naturePriceOf(s);
 const prior=s.treasureLedger.find(r=>r.actor===a.id&&r.requestId===c.requestId);
 if(prior){if(prior.playerId!==p.id||prior.kind!=='redeem'||prior.reason!==petNatureItem.name)fail('此请求编号已经用于其他操作');return natureOf(pet)}
 if(!pet.hatchedAt)fail('灵蛋还没有性格，破壳后再换');
 if(activeCapture(pet,now))fail('它被羁押在外，回来后再换');
 if(c.expectedPrice!==price)fail(`409: ${petNatureItem.name}价格已更新，请刷新后重新确认`);
 if(petCoinBalance(s,p.id)<price)fail('囊中灵兽币不足');
 const from=natureOf(pet),to=drawNature(random(),from);
 appendPetLedger(s,{playerId:p.id,delta:-price,kind:'redeem',reason:petNatureItem.name,actor:a.id,at:now,requestId:c.requestId});
 pet.nature=to;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petNature',reason:`服下${petNatureItem.name}，性格从「${petNatures[from].name}」换成「${petNatures[to].name}」`,changes:{playerId:p.id,petId:pet.id,from,to,price}});
 return to;
}
/** 喂蟠桃：一次喂几个存着的蟠桃，每个加 petPeachItem.gain 亲密，不占每天照顾的次数。同一请求编号重发只算一次。 */
export function petPeachFeed(s:State,a:Account,input:unknown,now:number){
 const c=petPeachFeedInput.parse(input),p=member(s,a,'喂蟠桃'),h=holding(p),pet=petOf(p,c.petId);
 if(s.audits.some(x=>x.actor===a.id&&x.action==='petPeachFeed'&&(x.changes as {requestId?:string}|undefined)?.requestId===c.requestId))return pet;
 if(!pet.hatchedAt)fail('灵蛋还没破壳');home(pet,now);
 const left=affinityRemaining(petAffinityOf(pet),pet.kind);
 if(!left)fail(petTrainingCapMessage);
 const maxQuantity=Math.ceil(left/petPeachItem.gain);
 if(c.quantity>maxQuantity)fail(`到达培养上限最多需要 ${maxQuantity} 个${petPeachItem.name}，请减少数量`);
 const held=h.peaches??0;if(held<c.quantity)fail(`储物戒里只有 ${held} 个${petPeachItem.name}`);
 const from=petLevelOf(pet),gain=gainPetAffinity(pet,c.quantity*petPeachItem.gain);
 h.peaches=held-c.quantity;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petPeachFeed',reason:`喂${petPeachItem.name} ${c.quantity} 个，亲密 +${gain}`,changes:{playerId:p.id,petId:pet.id,quantity:c.quantity,gain,fromLevel:from,toLevel:petLevelOf(pet),requestId:c.requestId}});
 return pet;
}
/** 化形：成年灵宠满足局数和亲密度，服下一颗化形丹。 */
export function petAscend(s:State,a:Account,input:unknown,now:number){
 const c=petAscendInput.parse(input),p=member(s,a,'化形'),h=holding(p),pet=petOf(p,c.petId);
 if(pet.ascendedAt)return pet;home(pet,now);
 if(!(h.pills??0))fail('储物戒里没有化形丹');
 if(!canAscend(pet,companionProgress(pet,h.carry,gamesOf(s,p.id,now),now).games))fail(`还不能化形：要成年、陪伴进度满 ${petGrowth.ascend.games}（携带它每满一天加 ${petCarryDayGames}）、亲密到 Lv.${petGrowth.ascend.level}`);
 h.pills=(h.pills??0)-1;pet.ascendedAt=now;evolved(pet,now);
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petAscend',reason:'灵宠化形',changes:{playerId:p.id,kind:pet.kind,petId:pet.id}});
 return pet;
}
/** 破境丹：让破壳的灵宠马上升到下一阶（幼崽→成年→化形），不看局数和亲密，也不用化形丹。宗门赏赐存着的先用（useHeld），
 * 否则花灵兽币买了当场服下。2026-12-13 起（宗主）同一种的灵蛋也能当破境丹用（eggId）：那颗蛋没了，和喂掉一样，
 * 宗主赠予的和孵化巢里的不能用。 */
export function petBreak(s:State,a:Account,input:unknown,now:number){
 const c=petBreakInput.parse(input),p=member(s,a,'使用破境丹'),h=holding(p),pet=petOf(p,c.petId);
 const prior=s.treasureLedger.find(r=>r.actor===a.id&&r.requestId===c.requestId);
 if(prior){if(prior.playerId!==p.id||prior.reason!==petBreakItem.name)fail('此请求编号已经用于其他操作');return pet}
 if((c.useHeld||c.eggId)&&s.audits.some(x=>x.actor===a.id&&x.action==='petBreak'&&(x.changes as {requestId?:string}|undefined)?.requestId===c.requestId))return pet;
 if(!pet.hatchedAt)fail('灵蛋要先孵出来才能破境');
 if(pet.ascendedAt)fail('它已经化形，是最终形态了');
 if(activeCapture(pet,now))fail('它被押走了，回来以后才能破境');
 const egg=c.eggId?petOf(p,c.eggId):undefined;
 if(egg){
  if(egg.hatchedAt)fail('只有还没破壳的灵蛋能当破境丹用');
  if(egg.kind!==pet.kind)fail('只有同一种的灵蛋能当破境丹用');
  const why=notFood(egg,now,carriedOwnPet(h,now)?.id,h.nest);if(why)fail(why.replace('喂掉','当破境丹用'));
 }
 else if(c.useHeld){if(!(h.breaks??0))fail(`储物戒里没有${petBreakItem.name}`)}
 else{
  if(c.expectedPrice!==petBreakItem.price)fail(`409: ${petBreakItem.name}价格已更新，请刷新后重新确认`);
  if(petCoinBalance(s,p.id)<petBreakItem.price)fail('囊中灵兽币不足');
 }
 home(pet,now);
 const from=petStage(pet);
 if(egg)removePet(h,egg,storageClock(s,p,now));
 else if(c.useHeld)h.breaks=(h.breaks??0)-1;
 else appendPetLedger(s,{playerId:p.id,delta:-petBreakItem.price,kind:'redeem',reason:petBreakItem.name,actor:a.id,at:now,requestId:c.requestId});
 if(pet.grownAt)pet.ascendedAt=now;else pet.grownAt=now;
 evolved(pet,now);
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petBreak',reason:egg?'用同种灵蛋破境':'服下破境丹',changes:{playerId:p.id,kind:pet.kind,petId:pet.id,from,to:petStage(pet),requestId:c.requestId,...(egg?{eggId:egg.id}:c.useHeld?{held:true}:{price:petBreakItem.price})}});
 return pet;
}
const soulReleaseLimit=3;
function soulReleaseLeft(h:PetHolding|undefined,week:number){return h?.soulRelease?.week===week?Math.max(0,soulReleaseLimit-h.soulRelease.used):soulReleaseLimit}
function releaseBlock(s:State,p:Player,h:PetHolding,x:PetRecord,now:number,dueling:boolean){
 if(!x.hatchedAt)return '灵蛋不能返魂';
 if(x.source==='support'||x.source==='gift')return '绑定或宗主赠予的灵宠不能返魂';
 if(activeCapture(x,now))return '被羁押的灵宠不能返魂';
 if(h.nest===x.id||h.guards?.includes(x.id)||lastCarry(h)?.petId===x.id)return '正在携带、守家或孵化，不能返魂';
 if(dueling||Math.max(x.battleUntil??0,x.raidUntil??0)>now)return '正在出战或约战，结束后才能返魂';
 const cup=s.settings.petCup;
 if(cup&&!cup.doneAt&&!cup.stoppedAt){
  const entered=cup.entries.some(e=>e.playerId===p.id&&e.pets.includes(x.id));
  const locked=cup.lineups?.[p.id]?.pets.includes(x.id)||cup.matches?.some(m=>m.winner===undefined&&m.sides.some((id,i)=>id===p.id&&m.games.some(g=>!g.result&&g.orders[i]?.pets.includes(x.id))));
  if(entered&&now<cup.signupEnd&&!locked)return '这只灵宠已登记，请先修改或取消大赛报名，再返魂';
  if(entered||locked)return '这只灵宠已锁定在进行中的灵宠大赛，暂不能返魂';
 }
}
export function petSoulRelease(s:State,a:Account,c:z.infer<typeof soulReleaseInput>,now:number){
 const p=member(s,a,'返魂'),h=p.pets;
 const x=h&&petSlots(h).stored.find(x=>x.id===c.petId);
 if(!h||!x)fail('409: 只能返魂自己仓库中已安置的灵宠，请刷新');
 const block=releaseBlock(s,p,h,x,now,inDuel(s,p.id,now));
 if(block)fail(block);
 const week=madridWeek(now),left=soulReleaseLeft(h,week);
 if(!left)fail('本周 3 次返魂已用完，马德里时间周一 00:00 重置');
 const waiting=new Set(petSlots(h).waiting.map(pet=>pet.id));
 removePet(h,x,storageClock(s,p,now));
 const warehouseRefilled=waiting.size>0&&petSlots(h).stored.some(pet=>waiting.has(pet.id));
 h.soulRelease={week,used:soulReleaseLimit-left+1};
 const refund=petSoulCoins(x.kind),rarity=petRarity[x.kind];
 appendPetLedger(s,{playerId:p.id,delta:refund,kind:'refund',reason:'灵宠返魂·'+(x.name??petInfo(x.kind)?.name??'灵宠'),actor:a.id,at:now,requestId:'pet-soul-release:'+a.id+':'+c.requestId});
 s.audits.push({id:crypto.randomUUID(),actor:a.id,at:now,action:'petSoulRelease',reason:'永久返魂仓库灵宠',changes:{playerId:p.id,petId:x.id,kind:x.kind,remaining:left-1,warehouseRefilled,refund,rarity}});
}
/** 背包优先放满，仓库只接受一进一出的互换。先核对两只的位置，避免旧页面移错灵宠。 */
export function petStorage(s:State,a:Account,input:unknown,now:number){
 const c=petStorageInput.parse(input),p=member(s,a,'整理灵宠'),h=holding(p);
 if(!c.takeId)fail(`背包要满 ${petBagLimit} 只才能存入仓库：第 ${petBagLimit+1} 只起自动入库，之后在背包点「与仓库互换」一进一出。请刷新页面再试`);
 const {bag,stored}=petSlots(h);
 const out=bag.find(x=>x.id===c.storeId),back=stored.find(x=>x.id===c.takeId);
 if(!out||!back)fail('409: 灵宠位置已变，请刷新后再试');
 if(!back.hatchedAt)fail('灵蛋只能放在仓库，孵出来以后才能换进背包');
 if(inDuel(s,p.id,now))fail('正在约战，结束后才能整理灵宠');
 for(const pet of [out,back]){
  home(pet,now);
  if(Math.max(pet.battleUntil??0,pet.raidUntil??0)>now)fail('这只灵宠正在出战，打完再调整');
 }
 const carried=carriedOwnPet(h,now),clock=storageClock(s,p,now);
 settlePetSlots(h,clock);
 if(h.nest===out.id)petNestOut(s,a,{petId:out.id},now);
 if(h.guards?.includes(out.id))h.guards=h.guards.filter(id=>id!==out.id);
 placePet(h,out,'stored',clock);
 placePet(h,back,undefined,clock);
 // 入库从这一刻结束携带，不改过去的陪伴局数与加成。
 if(carried===out){
  const next=bestHomePet(h,now);
  h.carry=[...(h.carry??[]),{petId:next?.id??'',at:now,free:true}];
 }else if(!carried&&!lastCarry(h)?.from){
  const next=bestHomePet(h,now);
  if(next)h.carry=[...(h.carry??[]),{petId:next.id,at:now,free:true}];
 }
}
export function applyPets(s:State,a:Account,action:string,input:unknown,now:number){
 const parsed=parseDomainCommand(schemas,action,input);if(!parsed)return false;
 switch(parsed.action){
  case 'petWeeklyReward':changeWeeklyReward(s,a,parsed.payload,now);break;
  case 'petWeeklyClear':clearWeekly(s,a,member(s,a,'参加山海试炼'),parsed.payload,now);break;
  case 'petWeeklyClaim':claimWeekly(s,a,member(s,a,'领取山海试炼奖励'),parsed.payload,now);break;
  case 'petSoulRelease':petSoulRelease(s,a,parsed.payload,now);break;
  case 'petStorage':petStorage(s,a,parsed.payload,now);break;
  case 'petClaim':petClaim(s,a,parsed.payload,now);break;
  case 'petSupportEggs':petSupportEggs(s,a,parsed.payload,now);break;
  case 'petDungeonHours':changeDungeonHours(s,a,parsed.payload,now);break;
  case 'petTarnExchange':changeTarnExchange(s,a,parsed.payload,now);break;
  case 'petTarnRewards':changeTarnRewards(s,a,parsed.payload,now);break;
  case 'petGift':petGift(s,a,parsed.payload,now);break;
  case 'petGiftRevoke':petGiftRevoke(s,a,parsed.payload,now);break;
  case 'petNest':petNest(s,a,parsed.payload,now);break;
  case 'petNestOut':petNestOut(s,a,parsed.payload,now);break;
  case 'petWarm':petWarm(s,a,parsed.payload,now);break;
  case 'petHatch':petHatch(s,a,parsed.payload,now);break;
  case 'petGrow':petGrow(s,a,parsed.payload,now);break;
  case 'petCarry':petCarry(s,a,parsed.payload,now);break;
  case 'petRename':petRename(s,a,parsed.payload);break;
  case 'petCare':petCare(s,a,parsed.payload,now);break;
  case 'petPillBuy':petPillBuy(s,a,parsed.payload,now);break;
  case 'petEggBuy':petEggBuy(s,a,parsed.payload,now);break;
  case 'petSummon':petSummon(s,a,parsed.payload,now);break;
  case 'petAscend':petAscend(s,a,parsed.payload,now);break;
  case 'petQuicken':petQuicken(s,a,parsed.payload,now);break;
  case 'petVisit':petVisit(s,a,parsed.payload,now);break;
  case 'petFruitBuy':petFruitBuy(s,a,parsed.payload,now);break;
  case 'petNature':petNature(s,a,parsed.payload,now);break;
  case 'petPeachBuy':petPeachBuy(s,a,parsed.payload,now);break;
  case 'petPeachFeed':petPeachFeed(s,a,parsed.payload,now);break;
  case 'petBreak':petBreak(s,a,parsed.payload,now);break;
  case 'petHide':petHide(s,a,parsed.payload,now);break;
  case 'petFeed':petFeed(s,a,parsed.payload,now);break;
  case 'petEggSell':petEggSell(s,a,parsed.payload,now);break;
  case 'petOwnerBoost':petOwnerBoost(s,a,parsed.payload,now);break;
 }
 return true;
}

/** The member's own 灵宠 view: every egg and pet with what the records say about it. Nobody else sees this. */
export function petView(s:State,a:Account,games:readonly RatedGame[]|undefined,now:number){
 const p=s.players.find(x=>x.id===a.playerId),h=p?.pets,counted=countedGames(s,games),day=petDay(now),carried=carriedOwnPet(h,now)?.id;
 const {bag,stored,waiting}=petSlots(h);
 // 同一次查看只筛一次可喂材料，保持背包在前、仓库灵蛋在后的顺序。写入时仍重新核验。
 const storedEggs=stored.filter(x=>!x.hatchedAt);
 const foods=bag.length?[...bag,...storedEggs].filter(x=>!notFood(x,now,carried)):[];
 const heal=petHealAccess(s,a,p,now);
 const releaseWeek=madridWeek(now),releaseDuel=!!p&&inDuel(s,p.id,now);
 const summary=(pet:PetRecord)=>({...(pet.source==='support'?{bound:true}:{}),...(pet.hatchedAt?{health:petHp(pet,h,counted,now,hpRate(s))}:{}),id:pet.id,kind:pet.kind,name:pet.name??petInfo(pet.kind)?.name??'',stage:petStage(pet),level:petLevelOf(pet),hatch:hatchProgress(pet,counted,now),away:!!activeCapture(pet,now)});
 const full=(pet:PetRecord)=>{
  const stage=petStage(pet),hatch=hatchProgress(pet,counted,now),companion=companionProgress(pet,h?.carry,counted,now).games,away=!!activeCapture(pet,now),level=petLevelOf(pet);
  const nature=natureOf(pet),stats=(st:FightStage)=>petStats(pet.kind,st,level,petDefense(pet.kind,st,level),nature);
  return {id:pet.id,kind:pet.kind,name:pet.name??petInfo(pet.kind)?.name??'',source:pet.source,...(pet.hidden?{hidden:true}:{}),stage,affinity:petAffinityOf(pet),level,...(pet.levelBaseline?.offset?{levelRestored:true}:{}),
   ...(heal&&stage!=='egg'?{selfHeal:{blocked:heal(pet)}}:{}),
   hatch,inNest:h?.nest===pet.id,carried:carried===pet.id,games:companion,
   canHatch:stage==='egg'&&h?.nest===pet.id&&hatch>=petHatchGames,canGrow:!away&&canGrow(pet,companion),canAscend:!away&&canAscend(pet,companion),away,
   // 攻击、防御、气血上限 now and at the next stage (what a 破境丹 or growing up brings)
   ...(stage==='egg'?{}:{nature,stats:stats(stage as FightStage),...(stage==='ascend'?{}:{nextStats:stats(stage==='baby'?'adult':'ascend')})}),
   // 喂同种灵宠: the duplicates that may be fed to it, and the 亲密 the next level needs
   foods:!pet.hatchedAt||away||level>=petTrainingMaxLevel?[]:foods.filter(x=>x.id!==pet.id&&canFeedOn(x,pet)).map(x=>x.id),
   ...(level<petTrainingMaxLevel?{nextAffinity:affinityFor(level+1,pet.kind)}:{}),fruitForHealing:p&&affinityRemaining(petAffinityOf(pet),pet.kind)<Math.ceil(1/battleRecovery.fruit)*petCareRules.fruit.gain?fruitForHealing(s,p,pet,now,counted):0,
   care:Object.fromEntries(Object.keys(petCareRules).map(k=>[k,pet.care?.day===day?pet.care[k as keyof typeof petCareRules]??0:0])),
   // 卖蛋: what this egg sells for, half of what was paid for it
   ...(stage==='egg'&&pet.source!=='support'&&pet.source!=='gift'&&!raidEggLocked(pet)?{sellPrice:eggSellPriceOf(s,pet)}:{})};
 };
 // 灵蛋只放仓库（2026-12-13）：背包只有破壳的；仓库里的灵蛋另给全量，孵化、卖蛋、看进度都用它
 const items=bag.map(full),eggs=storedEggs.map(full);
 // 旧页面仍识别此可选字段。停售后不再返回蛋池；旧买价另由 eggOf 保留。
 const retiredOffer: {pokeEgg?: {price:number;odds:typeof petPokeEggOdds}}={};
 return {...retiredOffer,weeklyTrial:p?.enabled?weeklyView(s,p,now):undefined,weeklyRewardCoins:weeklyRewardOf(s),
  dungeonRevision:s.settings.petDungeonHours?.revision,dungeonHours:isClubOwner(s,a)?s.settings.petDungeonHours:undefined,
  tarnExchange:s.settings.tarnExchange,tarnRewards:s.settings.tarnRewards,support:p?.enabled?supportView(s,h,now,day):undefined,items,eggs,storage:stored.map(x=>({...summary(x),releaseBlock:p&&h?releaseBlock(s,p,h,x,now,releaseDuel):undefined})),soulReleaseLeft:soulReleaseLeft(h,releaseWeek),waiting:waiting.map(summary),nest:h?.nest??null,pills:h?.pills??0,pillPrice:petPillPrice,breakItem:petBreakItem,breaks:h?.breaks??0,quicken:{name:petQuickenItem.name,price:quickenPriceOf(s),held:p?quickensHeld(p):0},fruit:{name:petFruitItem.name,price:fruitPriceOf(s),held:h?.fruits??0,holdLimit:petFruitItem.holdLimit,free:petCareRules.fruit.max},natureItem:{name:petNatureItem.name,price:naturePriceOf(s)},peach:{name:petPeachItem.name,price:peachPriceOf(s),held:h?.peaches??0,holdLimit:petPeachItem.holdLimit,gain:petPeachItem.gain},// 灵蛋全部停售（2026-12-21），只剩灵蛋召唤
  summon:summonView(h),holdLimit:petHoldLimit,canClaim:!!p&&!h?.claimedAt&&!hasGift(h),
  ...(isClubOwner(s,a)?{healTargets:petHealTargets(s)}:{}),
  warmedToday:(h?.items??[]).some(x=>x.warmDays?.includes(day)),
  giftKinds:isClubOwner(s,a)?giftablePets():[],canHide:!!p&&canHidePets(s,p.id)};
}
/** 卖蛋：没破壳的灵蛋卖回宗门，得买价一半的灵兽币（eggSellPriceOf），储物戒空出一格；孵化巢里的也能卖（孵化进度一起没了）。
 * 宗主赠予的不能卖；首领战发的只有凶水八宠能卖（raidEggLocked）。同一请求编号重发只算一次。 */
export function petEggSell(s:State,a:Account,input:unknown,now:number){
 const c=petEggSellInput.parse(input),p=member(s,a,'卖蛋'),h=holding(p);
 if(s.treasureLedger.some(r=>r.actor===a.id&&r.requestId===c.requestId))return;
 const egg=petOf(p,c.petId);
 if(egg.hatchedAt)fail('只能卖还没破壳的灵蛋');
 if(egg.source==='support')fail('绑定灵蛋不能出售');
 if(egg.source==='gift')fail('宗主赠予的灵蛋不能卖');
 if(raidEggLocked(egg))fail(isXmasPet(egg.kind)?'霜鹿小铺换来的灵蛋不能卖':'昆仑首领战奖励的灵蛋不能卖');
 const price=eggSellPriceOf(s,egg);
 removePet(h,egg,storageClock(s,p,now));if(h.nest===egg.id)h.nest=undefined;
 appendPetLedger(s,{playerId:p.id,delta:price,kind:'refund',reason:'卖灵蛋',actor:a.id,at:now,requestId:c.requestId});
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petEggSell',reason:'卖灵蛋',changes:{playerId:p.id,petId:egg.id,kind:egg.kind,price,...(egg.price!==undefined?{paid:egg.price}:{}),requestId:c.requestId}});
}
/** 孵化巢里的蛋也能喂（2026-12-13 宗主）；当破境丹用仍要先拿出来（breakNest）。 */
function notFood(food:PetRecord,now:number,carried:string|undefined,breakNest?:string){
 if(food.source==='support')return '绑定灵蛋和绑定灵宠不能喂掉';
 if(food.source==='gift')return '宗主赠予的灵宠不能喂掉';
 if(activeCapture(food,now))return '被羁押的灵宠不能喂掉';
 if(carried===food.id)return '正带着的灵宠不能喂掉，先换一只携带';
 if(breakNest===food.id)return '孵化巢里的蛋不能喂掉，先把它拿出来';
}
/** 喂灵蛋只限同属性（2026-12-13 起按宗主要求，之前 2026-12-11 起不限种类）：没破壳的灵蛋只能喂给同属性的已破壳灵宠（sameElement），
 * 同一种的翻倍（feedGainOf）；已破壳的仍只能喂给同一种。 */
export const canFeedOn=(food:Pick<PetRecord,'kind'|'hatchedAt'>,pet:Pick<PetRecord,'kind'>)=>food.hatchedAt?food.kind===pet.kind:sameElement(food.kind,pet.kind);
export function petFeed(s:State,a:Account,input:unknown,now:number){
 const c=petFeedInput.parse(input),p=member(s,a,'喂灵宠'),h=holding(p);
 if(s.audits.some(x=>x.action==='petFeed'&&x.actor===a.id&&(x.changes as {requestId?:string}|undefined)?.requestId===c.requestId))return petOf(p,c.petId);
 const pet=petOf(p,c.petId),food=petOf(p,c.foodId);
 if(pet.id===food.id)fail('不能喂给它自己');
 if(!canFeedOn(food,pet))fail(food.hatchedAt?'已破壳的灵宠只能喂给同一种的灵宠':`灵蛋只能喂给同属性的灵宠：${petInfo(food.kind)?.label??'这颗蛋'}是${petInfo(food.kind)?.element}属性，${petInfo(pet.kind)?.label??'它'}是${petInfo(pet.kind)?.element}属性`);
 if(!pet.hatchedAt)fail('要喂给已经破壳的灵宠');
 if(petLevelOf(pet)>=petTrainingMaxLevel)fail(petTrainingCapMessage);
 home(pet,now);
 const why=notFood(food,now,carriedOwnPet(h,now)?.id);if(why)fail(why);
 const before=petLevelOf(pet);
 const gain=gainPetAffinity(pet,feedGainOf({kind:food.kind,hatched:!!food.hatchedAt},pet));
 const fromNest=h.nest===food.id;
 removePet(h,food,storageClock(s,p,now));
 // 喂掉孵化巢里的蛋：巢空出来，换上仓库里下一颗没孵的
 if(fromNest){h.nest=undefined;const next=petSlots(h).stored.find(x=>!x.hatchedAt);if(next)nestIfEmpty(h,next,now)}
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petFeed',reason:food.hatchedAt?'把重复的灵宠喂给同种灵宠':food.kind===pet.kind?'把灵蛋喂给同种灵宠（亲密翻倍）':'把灵蛋喂给同属性的别种灵宠',changes:{playerId:p.id,petId:pet.id,foodId:food.id,kind:food.kind,gain,level:[before,petLevelOf(pet)],requestId:c.requestId}});
 return pet;
}
/** 隐藏: only the owner of the club and 副宗主 (admins) may hide their pets; a hidden pet of anyone else counts as shown. */
export function canHidePets(s:Pick<State,'accounts'|'settings'>,playerId:string){
 const a=s.accounts.find(x=>x.playerId===playerId);return !!a&&(a.role==='admin'||isClubOwner(s as State,a));
}
/** Whether others may not see, visit, challenge or rope this pet of `playerId`. */
export const isHiddenPet=(s:Pick<State,'accounts'|'settings'>,playerId:string,pet:Pick<PetRecord,'hidden'>|undefined)=>!!pet?.hidden&&canHidePets(s,playerId);
/** 宗主和副宗主隐藏自己的灵宠：想藏几只藏几只，灵蛋也行。藏起来的别人哪里都看不到，不能光顾、挑战或甩缚灵索。 */
export function petHide(s:State,a:Account,input:unknown,now:number){
 const c=petHideInput.parse(input),p=member(s,a,'隐藏灵宠'),pet=petOf(p,c.petId);
 if(!canHidePets(s,p.id))fail('403: 只有宗主和副宗主可以隐藏灵宠');
 if(!!pet.hidden===c.hidden)return pet;
 if(c.hidden)pet.hidden=true;else delete pet.hidden;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petHide',reason:c.hidden?'隐藏灵宠':'取消隐藏灵宠',changes:{playerId:p.id,petId:pet.id,hidden:c.hidden}});
 return pet;
}
/** What everyone may see: the pet a member carries, for the mark beside their avatar. */
export function carriedPetBadge(p:Pick<Player,'pets'>,now:number,hide=false):{kind:PetKind;stage:PetStage;level:number}|undefined{
 const pet=carriedOwnPet(p.pets,now);if(hide&&pet?.hidden)return undefined;
 return pet?{kind:pet.kind,stage:petStage(pet),level:petLevelOf(pet)}:undefined;
}
/** Gift eligibility depends on the catalogue, never the recipient's private holdings. */
export const giftablePets=()=>petKinds.filter(manualGiftKind);
/** For the owner's 收回灵蛋 button: every egg this member has not hatched yet, with where it came from. */
export const revocablePets=(p:Pick<Player,'pets'>|undefined)=>(p?.pets?.items??[]).filter(x=>!x.hatchedAt).map(x=>({id:x.id,kind:x.kind,source:x.source}));
