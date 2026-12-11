import {affinityFor,petAffinityPerLevel,petLevelOf,plainAffinityFor} from './pet-catalog';
import {petLevelCurveSince} from './pet-level-curve';
import type {State} from './types';

/** 修正亲密重复换算（2026-12-11 宗主决定）。12-11 早上 7:08 发布时新旧两个版本同时在线，亲密换算（pet-level-curve.ts）
 * 在 8 秒内来回多跑了 3 轮：旧版把已换算的亲密当成每级 50 再换到不分稀有度的曲线，新版再换到稀有度曲线，每轮都把亲密
 * 放大成近似平方。9:20 建立百级起点（pet-level-baseline.ts）时，超过旧 Lv.20 的被当成旧满级从 Lv.20 继续。
 * 这里只修那些被当成旧满级的灵宠（offset 大于 0、在第一次换算前领到）：按起点记下的亲密倒推那 3 轮，得到真实亲密，
 * 再把 offset 调大，让等级等于「真实亲密 + 起点之后攒的」。原始亲密不改；宗主用「提升球友灵宠」直接设过等级的不动；
 * 只会降低、不会抬高，重跑算出的 offset 相同，不再改动。其余受影响较轻的灵宠按宗主决定保持不变。 */
export const inflationRounds=3;
const flat=(level:number)=>(level-1)*petAffinityPerLevel;
function levelIn(value:number,curve:(level:number)=>number){
 let lo=1,hi=2;while(curve(hi)<=value)hi*=2;
 while(hi-lo>1){const mid=Math.floor((lo+hi)/2);if(curve(mid)<=value)lo=mid;else hi=mid}
 return lo;
}
function convert(value:number,from:(level:number)=>number,to:(level:number)=>number){
 const level=levelIn(value,from),part=(value-from(level))/(from(level+1)-from(level));
 return to(level)+Math.floor(part*(to(level+1)-to(level)));
}
/** What the 3 extra rounds made of `affinity` for a pet of `kind` (huge values stop early as Infinity). */
export function inflated(affinity:number,kind:string){
 let a=affinity;
 for(let i=0;i<inflationRounds;i++){if(a>1e13)return Infinity;a=convert(a,flat,plainAffinityFor);a=convert(a,plainAffinityFor,level=>affinityFor(level,kind))}
 return a;
}
/** The 亲密 a pet really had: the most whose 3 extra rounds come to no more than what was recorded. A common kind's
 * curve (×0.8) can shrink a small value a little, so the search looks above the record too. */
export function deflated(recorded:number,kind:string){
 let lo=0,hi=Math.max(0,Math.min(2*recorded+100,100000));
 while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(inflated(mid,kind)<=recorded)lo=mid;else hi=mid-1}
 return lo;
}
export function fixPetLevelInflation(s:State,now:number){
 const boosted=new Set(s.audits.filter(x=>x.action==='petOwnerBoost').map(x=>(x.changes as {petId?:string}|undefined)?.petId));
 const fixed:{playerId:string;petId:string;kind:string;fromLevel:number;toLevel:number}[]=[];
 for(const p of s.players)for(const pet of p.pets?.items??[]){
  const base=pet.levelBaseline;
  if(!base||base.offset<=0||pet.at>=petLevelCurveSince||boosted.has(pet.id))continue;
  const offset=base.affinity-deflated(base.affinity,pet.kind);
  if(offset<=base.offset)continue;
  const fromLevel=petLevelOf(pet);
  pet.levelBaseline={...base,offset,fixedAt:now};
  fixed.push({playerId:p.id,petId:pet.id,kind:pet.kind,fromLevel,toLevel:petLevelOf(pet)});
 }
 if(!fixed.length)return false;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:'system:pet-level-inflation',action:'fixPetLevelInflation',reason:`修正亲密重复换算：${fixed.length} 只被误当旧满级的灵宠改回真实等级（原始亲密不删）`,changes:{pets:fixed}});
 return true;
}
