/** 调平工具（docs/PET_BATTLE.md）：每个品阶分别反复模拟，按每只对同一稀有度灵宠的平均胜率微调攻击，直到都接近 50%。
 * 常见灵宠只和常见的比，珍稀和宗主赠予的（加成相同）互相比；稀有度之间的差距由 rarityEdge 决定。
 * 打印的 power 表抄回 lib/domain/pet-battle-rules.ts。 */
import {edgeOf,fight,petMaxHp,power,stageRank,type FightStage} from '../lib/domain/pet-battle-rules';
import {petKinds} from '../lib/domain/pet-catalog';
const n=Number(process.argv[2]??300);
for(const stage of ['baby','adult','ascend'] as FightStage[]){
 const at=stageRank[stage];
 for(let it=0;it<16;it++){
  const rate:Record<string,number>={};
  for(const a of petKinds){let w=0,c=0;for(const b of petKinds){if(a===b||edgeOf(a)!==edgeOf(b))continue;
   for(let i=0;i<n;i++){const ma=petMaxHp(a,stage,5),mb=petMaxHp(b,stage,5),flip=i%2===1,seed=(it*1000003+i*7919+13)>>>0;
    const r=flip?fight({kind:b,stage,level:5,hp:mb,max:mb},{kind:a,stage,level:5,hp:ma,max:ma},seed):fight({kind:a,stage,level:5,hp:ma,max:ma},{kind:b,stage,level:5,hp:mb,max:mb},seed);
    if((r.winner===0)!==flip)w++;c++}}
   rate[a]=w/c}
  const step=it<8?0.4:0.2;
  for(const k of petKinds)power[k][at]=Math.round(power[k][at]*Math.pow(0.5/rate[k],step)*1000)/1000;
  if(it===15)console.log(stage,Object.entries(rate).map(([k,v])=>`${k}:${(v*100).toFixed(1)}`).join(' '));
 }
}
console.log(JSON.stringify(power));
