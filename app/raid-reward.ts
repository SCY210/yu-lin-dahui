import type {RaidReward} from '../lib/domain/pet-raid-rules';
import {raidRewardOf,rewardCoins,rewardEgg} from '../lib/domain/pet-raid-rules';

/** 首领战奖励的说法 (docs/PET_RAID.md): from the reward this raid has now, which the 宗主 may change (2026-12-11). */
/** A view saved before rewards could change (or cached on the phone) has none: the standing one. */
export const rewardOr=(w:RaidReward|undefined)=>w??raidRewardOf({});
const span=(a:number,b:number)=>a===b?`${a}`:`${a}–${b}`;
/** The rules in full: 「第 1 名白泽灵蛋 + 200 羽币；第 2–6 名随机一颗护法灵蛋；第 2–10 名依次 150、120…羽币；第 11 名起每人 20 羽币」. */
export function rewardRules(given:RaidReward|undefined,lead:string){
 const w=rewardOr(given);
 const n=w.coins.length,[lo,hi]=w.eggs,parts=[`第 1 名${lead}灵蛋 + ${w.coins[0]} 羽币`];
 if(lo)parts.push(`第 ${span(lo,hi)} 名随机一颗护法灵蛋`);
 if(n>1)parts.push(n===2?`第 2 名 ${w.coins[1]} 羽币`:`第 2–${n} 名依次 ${w.coins.slice(1).join('、')} 羽币`);
 parts.push(w.rest?`第 ${n+1} 名起每人 ${w.rest} 羽币`:`第 ${n+1} 名起没有羽币`);
 return parts.join('；');
}
/** The story's short line. */
export function rewardShort(given:RaidReward|undefined,lead:string){
 const w=rewardOr(given);
 const [lo,hi]=w.eggs;
 return `伤害第 1 名得${lead}灵蛋 + ${w.coins[0]} 羽币；${lo?`第 ${span(lo,hi)} 名各得一颗护法灵蛋；`:''}前 ${w.coins.length} 名按名次发羽币${w.rest?`，之后每人 ${w.rest}，人人有份`:''}。`;
}
/** What a place would bring if 白泽 falls. */
export function rewardAt(given:RaidReward|undefined,rank:number,lead:string){
 const w=rewardOr(given);
 const egg=rewardEgg(w,rank);
 return {egg:egg==='lead'?lead+'灵蛋':egg==='guardian'?'护法灵蛋':'',coins:rewardCoins(w,rank)};
}
/** 「200,150 120、100」 as typed into the form: the numbers, in order. */
export const coinsTyped=(text:string)=>text.split(/[,，、\s]+/).filter(Boolean).map(Number);
