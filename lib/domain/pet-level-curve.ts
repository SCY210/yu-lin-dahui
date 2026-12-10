import {affinityFor,petAffinityPerLevel} from './pet-catalog';
import type {State} from './types';

/** 新曲线生效的时刻：之前领到的灵宠，亲密还是按旧规则（每级 50）记的。 */
export const petLevelCurveSince=Date.parse('2026-12-10T22:00:00Z');
/** 一次性换算（2026-12-10 宗主要求升级越往上越难）：旧规则每级 50 亲密，新规则见 pet-catalog 的 petLevelCurve。
 * 新曲线生效前领到、还没换算过的灵宠，换到新曲线上同一级、同样的进度比例，等级和斗法属性都不变，记 `curve: 2`；
 * 之后照新曲线升级。没有这样的灵宠时什么都不改。 */
export function migratePetLevelCurve(s:State,now:number){
 let pets=0;
 for(const p of s.players)for(const pet of p.pets?.items??[]){
  if(pet.curve===2||pet.at>=petLevelCurveSince)continue;
  const old=Math.max(0,pet.affinity),level=Math.floor(old/petAffinityPerLevel)+1,part=(old%petAffinityPerLevel)/petAffinityPerLevel;
  pet.affinity=affinityFor(level)+Math.floor(part*(affinityFor(level+1)-affinityFor(level)));pet.curve=2;pets++;
 }
 if(!pets)return false;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:'system:pet-level-curve',action:'migratePetLevelCurve',reason:'灵宠亲密等级改为越往上越难：已有灵宠的亲密按原等级和进度换算，等级不变',changes:{pets}});
 return true;
}
