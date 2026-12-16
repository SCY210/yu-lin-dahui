import {activeCapture} from './pet-capture-rules';
import {petLevelOf,type PetCarry,type PetHolding,type PetRecord,type PetStage} from './pet-catalog';
import {battleLimits,battleRecovery,hourShare,hpNow,msToReach,petMaxHp,type BattleLimits,type FightStage} from './pet-battle-rules';
import type {RatedGame} from './realm-rating';
import type {State} from './types';

/** The 斗法 limits the owner set, or the defaults. */
/** 2026-12-11 以前存下的每天、每周出征次数不再读取。 */
export function limitsOf(s:Pick<State,'settings'>):BattleLimits{
 const set=s.settings.petBattleLimits,L:BattleLimits={...battleLimits};
 for(const k of ['sortieCap','sortieEvery','fullMinutes','challengedPerDay','restMinutes'] as const){const v=set?.[k];if(typeof v==='number')L[k]=v}
 return L;
}
/** 气血每小时回上限的几成（宗主设的回满时间）。 */
export const hpRate=(s:Pick<State,'settings'>)=>hourShare(limitsOf(s));
/** Games its owner began while this pet was the one carried; not while it was away in 羁押. */
export function companionGames(pet:PetRecord,carry:readonly PetCarry[]|undefined,games:readonly RatedGame[]){
 // 大部分灵蛋从未携带，不必为每一颗复制、排序全部携带历史。
 if(!games.length||!carry?.some(c=>c.petId===pet.id&&c.from===undefined))return 0;
 const list=[...carry].sort((a,b)=>a.at-b.at);
 const spans=list.flatMap((c,i)=>c.petId===pet.id&&c.from===undefined?[[c.at,list[i+1]?.at??Infinity] as const]:[]);
 let played=0;
 for(const g of games)if(spans.some(([from,to])=>g.start>=from&&g.start<to)&&!activeCapture(pet,g.start))played++;
 return played;
}
export const petStage=(pet:PetRecord):PetStage=>pet.ascendedAt?'ascend':pet.grownAt?'adult':pet.hatchedAt?'baby':'egg';
export const fightStage=(pet:PetRecord):FightStage|undefined=>{const st=petStage(pet);return st==='egg'?undefined:st};
export const maxOf=(pet:PetRecord,stage:FightStage)=>petMaxHp(pet.kind,stage,petLevelOf(pet));
/** Games it was carried for since its 气血 was last recorded: each brings some back. */
function gamesSince(pet:PetRecord,h:PetHolding|undefined,games:readonly RatedGame[],since:number){
 return companionGames(pet,h?.carry,games.filter(g=>g.end>since));
}
export function petHp(pet:PetRecord,h:PetHolding|undefined,games:readonly RatedGame[],now:number,rate:number){
 const stage=fightStage(pet);if(!stage)return {hp:0,max:0};
 const max=maxOf(pet,stage);
 if(pet.fight?.paused)return {hp:Math.min(pet.fight.hp,max),max};
 return {hp:hpNow(pet.fight,max,now,pet.fight?gamesSince(pet,h,games,pet.fight.at):0,rate,h?.buffs?.regen),max};
}

/** Exact natural-recovery boundary for an integer health threshold, respecting earned game health and 回元丹. */
export function petHpReachAt(pet:PetRecord,h:PetHolding|undefined,games:readonly RatedGame[],now:number,rate:number,line:(max:number)=>number){
 const stage=fightStage(pet),stored=pet.fight;
 if(!stage||!stored||stored.paused)return Infinity;
 const max=maxOf(pet,stage),to=line(max),regen=h?.buffs?.regen,played=gamesSince(pet,h,games,stored.at);
 if(hpNow(stored,max,now,played,rate,regen)>=to)return Infinity;
 const base=stored.hp+max*battleRecovery.game*played;
 const at=Math.max(now+1,stored.at+msToReach(base,to,max,rate,stored.at,regen));
 return hpNow(stored,max,at,played,rate,regen)>=to?at:at+1;
}
