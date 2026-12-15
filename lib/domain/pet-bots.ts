/** 斗法人机（宗主 2026-12-15）：每位球友有三只傀儡（简单、普通、困难）可以挑战，按难度得失灵兽币。
 * 傀儡的种类和性格由本人的种子决定，品阶跟出征的那只一样，等级按难度差几级，所以每只灵宠都打得到合适的对手。
 * 服务端（lib/domain/pet-battle.ts petBotBattle）和页面用同一个函数生成，显示的就是会打的。 */
import {z} from 'zod';
import {botRewardMax,botTierInfo,botTiers,defaultBotRewards,type BotRewards,type BotTier} from './pet-bot-tiers';
export * from './pet-bot-tiers';
import {petDrawPool,petInfo,petRareKinds,shanhaiBeasts,type PetBattleLog,type PetBattleSide,type PetKind,type PetRecord} from './pet-catalog';
import {petMaxHp,type FightStage} from './pet-battle-rules';
import {petDefenseOf} from './pet-defense';
import {fightLearning} from './pet-skills';
import {petNatures,type NatureId} from './pet-natures';
import type {State} from './types';

const pools:Record<BotTier,readonly PetKind[]>={
 easy:petDrawPool,
 normal:[...petDrawPool,...petRareKinds],
 hard:[...petRareKinds,...shanhaiBeasts.map(b=>b.id as PetKind)],
};
const natureIds=Object.keys(petNatures) as NatureId[];
export const botLevelMax=100;

const amount=z.number().int().min(0).max(botRewardMax);
export const petBotRewardsInput=z.object({win:z.tuple([amount,amount,amount]),fine:z.tuple([amount,amount,amount])}).strict();
export const botRewardsOf=(s:Pick<State,'settings'>):BotRewards=>s.settings.petBotRewards??defaultBotRewards;

export type BotSeeds=[number,number,number];
export type PetBotLog=PetBattleLog&{bot:BotTier};

function mix(seed:number,salt:number){
 let x=(seed^Math.imul(salt+1,0x9e3779b1))>>>0;
 x=Math.imul(x^x>>>16,0x85ebca6b)>>>0;x=Math.imul(x^x>>>13,0xc2b2ae35)>>>0;
 return (x^x>>>16)>>>0;
}
function textSeed(text:string){
 let x=2166136261;
 for(let i=0;i<text.length;i++)x=Math.imul(x^text.charCodeAt(i),16777619)>>>0;
 return x;
}
/** 没换过的球友用账号算出的固定种子，读取时不写库。 */
export function botSeeds(playerId:string,saved?:{seeds?:readonly number[]}):BotSeeds{
 const base=textSeed('bot:'+playerId);
 return botTiers.map((_,i)=>{const v=saved?.seeds?.[i];return Number.isInteger(v)&&v!>=0?v!>>>0:mix(base,i)}) as BotSeeds;
}
/** 傀儡的种类、性格（只看种子）。 */
export function botLook(seed:number,tier:BotTier){
 const pool=pools[tier],kind=pool[mix(seed,1)%pool.length],nature=natureIds[mix(seed,2)%natureIds.length];
 return {kind,nature,name:botTierInfo[tier].puppet+'·'+(petInfo(kind)?.label??'灵宠')};
}
export const botLevel=(tier:BotTier,level:number)=>Math.max(1,Math.min(botLevelMax,level+botTierInfo[tier].levelGap));
/** 按出征那只的品阶和等级生成满血傀儡。 */
export function botFoe(seed:number,tier:BotTier,mine:{stage:FightStage;level:number},studio?:State['settings']['petStudio']):PetBattleSide{
 const look=botLook(seed,tier),level=botLevel(tier,mine.level),stage=mine.stage,max=petMaxHp(look.kind,stage,level);
 const pet={id:'bot-'+tier+'-'+seed,kind:look.kind,nature:look.nature} as unknown as PetRecord;
 return {playerId:'bot',petId:pet.id,kind:look.kind,stage,level,hp:max,max,defense:petDefenseOf(look.kind,stage,level),nature:look.nature,name:look.name,...fightLearning(pet,stage,studio)};
}
