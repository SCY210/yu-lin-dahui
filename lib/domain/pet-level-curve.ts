import {affinityFor,petAffinityPerLevel,plainAffinityFor} from './pet-catalog';
import type {State} from './types';

/** 2026-12-10 晚上第一次换算：从这以后领到的灵宠，亲密按不分稀有度的递增曲线（plainAffinityFor）记。 */
export const petLevelCurveSince=Date.parse('2026-12-10T22:00:00Z');
/** 第二次（同晚，宗主要求稀有度越高升级越难）：从这以后领到的灵宠，亲密直接按各自稀有度的曲线（affinityFor）记。 */
export const petRarityCurveSince=Date.parse('2026-12-10T23:00:00Z');
/** 一次性换算：每只灵宠换到它这一种的新曲线上同一级、同样的进度比例，等级和斗法属性都不变，记 `curve: 3`；之后照新曲线升级。
 * 旧亲密按它当时的规则读：最早每级 50（petAffinityPerLevel）；`curve: 2` 或第一次换算后领到的按 plainAffinityFor。
 * 没有要换算的灵宠时什么都不改。 */
export function migratePetLevelCurve(s:State,now:number){
 let pets=0;
 for(const p of s.players)for(const pet of p.pets?.items??[]){
  if(pet.curve===3||pet.at>=petRarityCurveSince)continue;
  const plain=pet.curve===2||pet.at>=petLevelCurveSince,old=Math.max(0,pet.affinity);
  const from=plain?plainAffinityFor:(lv:number)=>(lv-1)*petAffinityPerLevel;
  let level=1;while(from(level+1)<=old)level++;
  const part=(old-from(level))/(from(level+1)-from(level));
  pet.affinity=affinityFor(level,pet.kind)+Math.floor(part*(affinityFor(level+1,pet.kind)-affinityFor(level,pet.kind)));pet.curve=3;pets++;
 }
 if(!pets)return false;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:'system:pet-level-curve',action:'migratePetLevelCurve',reason:'灵宠亲密等级按稀有度区分难度：已有灵宠的亲密按原等级和进度换算，等级不变',changes:{pets}});
 return true;
}
