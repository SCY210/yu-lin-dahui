import {affinityFor} from './pet-catalog';
import type {State} from './types';

/** 百级版本合并时间，取首次可能发布的最早边界，避免把新版诞生的灵宠误作旧宠。 */
export const petHundredLevelSince=Date.parse('2026-12-11T00:15:08Z');

/** 先完成旧曲线换算，再为旧宠建立起点。原始亲密和战报不改；20 级以下保留全部进度，
 * 旧满级从 20 级零进度继续。每只灵宠的标记随记录持久化，重读、重试、转移都不再重置。 */
export function migratePetLevelBaseline(s:State,now:number){
 if(now<petHundredLevelSince)return false;
 let pets=0,restored=0;
 for(const p of s.players)for(const pet of p.pets?.items??[]){
  if(pet.levelBaseline)continue;
  const offset=pet.at<petHundredLevelSince?Math.max(0,pet.affinity-affinityFor(20,pet.kind)):0;
  pet.levelBaseline={version:1,at:now,affinity:pet.affinity,offset};pets++;if(offset>0)restored++;
 }
 if(!pets)return false;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:'system:pet-level-baseline',action:'migratePetLevelBaseline',reason:'保留旧灵宠原有等级：旧满级从20级继续，历史溢出亲密留存，新增亲密按百级曲线升级',changes:{pets,restored}});
 return true;
}
