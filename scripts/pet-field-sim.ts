/** 斗法场地平衡模拟（docs/PET_FIELDS.md）：同品阶、满血的任意两只，在每块场地各打 n 场，和平地比胜率偏移。
 * 看两件事：一块场地让一对灵宠的胜率最多偏多少；按默认权重把所有场地平均以后，每只灵宠的总胜率变了多少。
 * 先确认平地第 72 版和第 71 版逐场结果完全一样。
 * 运行：npx tsx scripts/pet-field-sim.ts [每对场数=400] [等级=20] [形态=ascend] */
import {fight,petMaxHp,type FightStage} from '../lib/domain/pet-battle-rules';
import {petKinds} from '../lib/domain/pet-catalog';
import {fieldIds,fields,fieldSince,type FieldId} from '../lib/domain/pet-fields';

const n=Number(process.argv[2]??400),level=Number(process.argv[3]??20),stage=(process.argv[4]??'ascend') as FightStage;
const kinds=petKinds.filter(k=>k!=='arceus'&&k!=='puni');
const make=(kind:typeof petKinds[number])=>{const max=petMaxHp(kind,stage,level);return {kind,stage,level,hp:max,max}};

// 1. 平地不改变任何结果
let same=0,checked=0;
for(const a of kinds.slice(0,8))for(const b of kinds.slice(0,8)){if(a===b)continue;
 for(let i=0;i<20;i++){const seed=i*104729+7;const x=fight(make(a),make(b),seed,fieldSince-1),y=fight(make(a),make(b),seed,fieldSince,{field:'plain'});
  checked++;if(JSON.stringify(x)===JSON.stringify(y))same++}}
console.log(`平地对照：${same}/${checked} 场与第 ${fieldSince-1} 版逐步一致`);

// 2. 每块场地的胜率
const rate=(a:string,b:string,field:FieldId)=>{let w=0;
 for(let i=0;i<n;i++){const flip=i%2===1,seed=i*7919+13;
  const r=flip?fight(make(b as never),make(a as never),seed,fieldSince,{field}):fight(make(a as never),make(b as never),seed,fieldSince,{field});
  if((r.winner===0)!==flip)w++}
 return w/n};
const base:Record<string,number>={},shift:Record<FieldId,{max:number;pair:string;all:number[]}>={} as never;
const avg:Record<string,Record<string,number>>={};
const total=fieldIds.reduce((s,id)=>s+fields[id].weight,0);
for(const a of kinds)for(const b of kinds){if(a>=b)continue;
 const p0=rate(a,b,'plain');base[a+'|'+b]=p0;
 let mixed=0;
 for(const id of fieldIds){
  const p=id==='plain'?p0:rate(a,b,id);mixed+=p*fields[id].weight/total;
  const d=Math.abs(p-p0);shift[id]??={max:0,pair:'',all:[]};shift[id].all.push(d);if(d>shift[id].max)shift[id]={all:shift[id].all,max:d,pair:`${a} 对 ${b}：${(p0*100).toFixed(0)}% → ${(p*100).toFixed(0)}%`};
 }
 (avg[a]??={})[b]=mixed-p0;(avg[b]??={})[a]=-(mixed-p0);
}
console.log(`\n== ${stage} Lv.${level}，每对 ${n} 场`);
for(const id of fieldIds)if(id!=='plain'){const all=[...shift[id].all].sort((x,y)=>y-x);console.log(`${fields[id].name.padEnd(5)} 最大 ${(shift[id].max*100).toFixed(0)}，90 分位 ${(all[Math.floor(all.length*0.1)]*100).toFixed(0)} 个百分点（${shift[id].pair}）`)}
console.log('\n按默认权重平均后，每只灵宠总胜率的变化：');
const rows=Object.entries(avg).map(([k,v])=>[k,Object.values(v).reduce((s,x)=>s+x,0)/Object.values(v).length] as const).sort((x,y)=>y[1]-x[1]);
console.log(rows.map(([k,d])=>`${k} ${d>=0?'+':''}${(d*100).toFixed(1)}`).join('  '));
console.log('最大',(Math.max(...rows.map(r=>Math.abs(r[1])))*100).toFixed(1),'个百分点');
