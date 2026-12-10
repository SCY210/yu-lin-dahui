/** 灵宠斗法平衡模拟（docs/PET_BATTLE.md）：同品阶、满血的任意两只各打几千场，看胜率是否在 40%~60%。
 * 运行：npx esbuild scripts/pet-battle-sim.ts --bundle --platform=node --outfile=<临时文件>.mjs && node <临时文件>.mjs */
import {elementEdge,fight,petMaxHp,type FightStage} from '../lib/domain/pet-battle-rules';
import {petKinds} from '../lib/domain/pet-catalog';
// EDGE=1.05：临时换一个五行克制系数看看效果
if(process.env.EDGE)Object.assign(elementEdge,{strong:Number(process.env.EDGE),weak:1/Number(process.env.EDGE)});
const n=Number(process.argv[2]??4000),level=Number(process.argv[3]??5);
let worst=0;
for(const stage of ['baby','adult','ascend'] as FightStage[]){
 const rows:string[]=[],total:Record<string,number>={};let rounds=0,kos=0,fights=0;
 for(const a of petKinds)for(const b of petKinds){if(a===b)continue;
  let w=0;for(let i=0;i<n;i++){const ma=petMaxHp(a,stage,level),mb=petMaxHp(b,stage,level);
   // alternate who is challenged, so the tie rule evens out
   const flip=i%2===1,r=flip?fight({kind:b,stage,level,hp:mb,max:mb},{kind:a,stage,level,hp:ma,max:ma},i*7919+13):fight({kind:a,stage,level,hp:ma,max:ma},{kind:b,stage,level,hp:mb,max:mb},i*7919+13);
   if((r.winner===0)!==flip)w++;rounds+=r.rounds;if(r.knockout)kos++;fights++}
  const p=w/n;total[a]=(total[a]??0)+p/(petKinds.length-1);worst=Math.max(worst,Math.abs(p-0.5));
  if(p<0.4||p>0.6)rows.push(`${a} vs ${b}: ${(p*100).toFixed(1)}%`);
 }
 console.log(`== ${stage}: 平均 ${(rounds/fights).toFixed(1)} 回合，击倒 ${(kos/fights*100).toFixed(0)}%`);
 console.log(Object.entries(total).map(([k,v])=>`${k} ${(v*100).toFixed(1)}%`).join('  '));
 if(rows.length)console.log('超出范围：'+rows.join('；'));
}
console.log('最大偏差',(worst*100).toFixed(1)+'%');
