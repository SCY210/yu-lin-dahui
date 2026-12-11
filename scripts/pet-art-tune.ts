/** 秘术种类系数（artKindFactor，斗法规则第 24 版，docs/PET_SKILLS.md）：化形 Lv.20、自己的技能全 Lv.5、每种带破军和自己五行的秘术
 * Lv.5，同稀有度互打；把每种灵宠的系数往它不带秘术（第 23 版）时的平均胜率调，但只在 0.8～1.25 之间（宗主选的折中），
 * 秘术对每种灵宠都还是高一档，强弱尽量少变。
 * 运行：npx esbuild scripts/pet-art-tune.ts --bundle --platform=node --outfile=<临时文件>.mjs && node <临时文件>.mjs [每对场数] [轮数] */
import {artKindFactor,artsFor,edgeOf,fight,petDefense,petMaxHp,skillsAt,type Fighter} from '../lib/domain/pet-battle-rules';
import {petKinds,type PetKind} from '../lib/domain/pet-catalog';
const n=Number(process.argv[2]??60),rounds=Number(process.argv[3]??8),level=20,stage='ascend' as const;
const kinds=petKinds.filter(k=>k!=='puni');
// 2026-12-11 宗主选的折中：系数只在 0.8～1.25 之间，秘术对每种灵宠都还是高一档，强弱尽量少变
const low=0.8,high=1.25;
function pet(kind:PetKind,arts:boolean):Fighter{
 const max=petMaxHp(kind,stage,level),own=skillsAt(kind,stage).map(s=>s.id),carry=arts?artsFor(kind).slice().sort((a,b)=>a==='pojun'?-1:b==='pojun'?1:0).slice(0,2):[];
 const skills:Fighter['skills']={};for(const id of [...own,...carry])skills[id]=5;
 return {kind,stage,level,hp:max,max,defense:petDefense(kind,stage,level),skills,arts:carry,moves:[...carry,...own.slice(1)].slice(0,3)};
}
const vs=(a:Fighter,b:Fighter,v:number)=>{let w=0;for(let i=0;i<n;i++){const f=i%2===1,r=f?fight(b,a,i*7919+13,v):fight(a,b,i*7919+13,v);if((r.winner===0)!==f)w++}return w/n};
const peers=(k:PetKind)=>kinds.filter(x=>x!==k&&edgeOf(x)===edgeOf(k));
const field=(arts:boolean,v:number)=>Object.fromEntries(kinds.map(k=>[k,peers(k).reduce((s,b)=>s+vs(pet(k,arts),pet(b,arts),v),0)/Math.max(1,peers(k).length)])) as Record<PetKind,number>;
const target=field(false,23);
for(let round=0;round<rounds;round++){
 const now=field(true,24);let worst=0;
 for(const k of kinds){const gap=now[k]-target[k];worst=Math.max(worst,Math.abs(gap));artKindFactor[k]=Math.min(high,Math.max(low,Math.round((artKindFactor[k]??1)*(1-gap*0.8)*100)/100))}
 console.log(`第 ${round+1} 轮 最大偏差 ${(worst*100).toFixed(1)}%`);
}
const last=field(true,24);
console.log(kinds.map(k=>`${k} 目标 ${(target[k]*100).toFixed(0)}% 现在 ${(last[k]*100).toFixed(0)}% ×${artKindFactor[k]}`).join('\n'));
console.log('artKindFactor='+JSON.stringify(Object.fromEntries(kinds.map(k=>[k,artKindFactor[k]??1]))).replace(/"/g,''));
