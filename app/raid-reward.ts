import type {RaidReward} from '../lib/domain/pet-raid-rules';
import {leadRanks,raidRewardOf,rewardCoins,rewardEgg} from '../lib/domain/pet-raid-rules';

/** 首领战奖励的说法 (docs/PET_RAID.md): from the reward this raid has now, which the 宗主 may change (2026-12-11). */
/** A view saved before rewards could change (or cached on the phone) has none: the standing one. */
export const rewardOr=(w:RaidReward|undefined)=>w??raidRewardOf({});
const span=(a:number,b:number)=>a===b?`${a}`:`${a}–${b}`;
/** 白泽灵蛋只给第 1 名（默认）时照原来的说法把它和第 1 名的灵兽币写在一起；宗主改过名次（2026-12-12）就分开写。 */
const leadOnlyFirst=(w:RaidReward)=>{const [a,b]=leadRanks(w);return a===1&&b===1};
/** The rules in full: 「第 1 名白泽灵蛋 + 200 灵兽币；第 2–6 名随机一颗护法灵蛋；第 2–10 名依次 150、120…灵兽币；第 11 名起每人 20 灵兽币」. */
export function rewardRules(given:RaidReward|undefined,lead:string){
 const w=rewardOr(given);
 const n=w.coins.length,[lo,hi]=w.eggs,[a,b]=leadRanks(w),parts:string[]=[];
 if(leadOnlyFirst(w))parts.push(`第 1 名${lead}灵蛋 + ${w.coins[0]} 灵兽币`);
 else if(a)parts.push(`第 ${span(a,b)} 名各一颗${lead}灵蛋`);
 if(lo)parts.push(`第 ${span(lo,hi)} 名随机一颗护法灵蛋`);
 const from=leadOnlyFirst(w)?2:1;
 if(n>=from)parts.push(n===from?`第 ${n} 名 ${w.coins[n-1]} 灵兽币`:`第 ${from}–${n} 名依次 ${w.coins.slice(from-1).join('、')} 灵兽币`);
 parts.push(w.rest?`第 ${n+1} 名起每人 ${w.rest} 灵兽币`:`第 ${n+1} 名起没有灵兽币`);
 return parts.join('；');
}
/** The story's short line. */
export function rewardShort(given:RaidReward|undefined,lead:string){
 const w=rewardOr(given);
 const [lo,hi]=w.eggs,[a,b]=leadRanks(w);
 const eggs=leadOnlyFirst(w)?`伤害第 1 名得${lead}灵蛋 + ${w.coins[0]} 灵兽币；`:a?`伤害第 ${span(a,b)} 名各得一颗${lead}灵蛋；`:'';
 return `${eggs}${lo?`第 ${span(lo,hi)} 名各得一颗护法灵蛋；`:''}前 ${w.coins.length} 名按名次发灵兽币${w.rest?`，之后每人 ${w.rest}，人人有份`:''}。`;
}
/** What a place would bring if 白泽 falls. */
export function rewardAt(given:RaidReward|undefined,rank:number,lead:string){
 const w=rewardOr(given);
 const egg=rewardEgg(w,rank);
 return {egg:egg==='lead'?lead+'灵蛋':egg==='guardian'?'护法灵蛋':'',coins:rewardCoins(w,rank)};
}
/** 「200,150 120、100」 as typed into the form: the numbers, in order. */
export const coinsTyped=(text:string)=>text.split(/[,，、\s]+/).filter(Boolean).map(Number);
