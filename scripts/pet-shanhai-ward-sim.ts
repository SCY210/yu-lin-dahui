/** 山海护势：只在本机用正式配招校验与演武场入口。手动两招后托管，不把样本当玩家战绩。
 * npx esbuild scripts/pet-shanhai-ward-sim.ts --bundle --platform=node --format=esm --outfile=.test-output/ward.mjs
 * node .test-output/ward.mjs [每对种子数=180] [等级=20] [阵容=old|hand|forms|control] */
import {practicePet,practiceLineups} from '../lib/client/pet-practice';
import {fight,type SkillId,type FightStage} from '../lib/domain/pet-battle-rules';
import {manualFight,type ManualMove} from '../lib/domain/pet-manual-battle';
import {petMaxLevel} from '../lib/domain/pet-catalog';
import {isTrialKind,type BattleKind} from '../lib/domain/pet-trial';

const count=Number(process.argv[2]??180),level=Number(process.argv[3]??20),mode=process.argv[4]??'old';
if(!Number.isSafeInteger(count)||count<1||!Number.isInteger(level)||level<1||level>petMaxLevel||!['old','hand','forms','control'].includes(mode))throw Error('检查种子数、等级和阵容');
const old:BattleKind[]=['dragon','phoenix','qilin','tiger','turtle','kun'];
const controls:BattleKind[]=['qinglong','zhulong','zhuque','qiongqi','taowu','taotie','xiezhi','pixiu','dijiang','bifang','fuzhu','feiyue','baize'];
const all:BattleKind[]=['dijiang','bifang','fuzhu','taowu','xiezhi'];
const kits:Partial<Record<BattleKind,SkillId[]>>={
 dragon:['scale','thunder','shenlei','pojun'],phoenix:['plume','cry','sanmei','pojun'],qilin:['jade','quake','bliss','pojun'],
 tiger:['crouch','storm','shenlei','pojun'],turtle:['shell','coil','mountain','pojun'],kun:['soar','swallow','nine','wanjian'],
 fuzhu:['veil','surge','nourish','xuanbing'],bifang:['spark','foxfire','ember','sanmei'],dijiang:['soar','swallow','nine','wanjian'],
 taowu:['twRush','twStand','twLast','pojun'],xiezhi:['xzAsk','xzMirror','xzJudge','shenlei']
};
const alt:Partial<Record<BattleKind,SkillId[]>>={dragon:['roar','thunder','shenlei','pojun'],turtle:['coil','mountain','budong','pojun']};
const stress:Partial<Record<BattleKind,SkillId[][]>>={
 taowu:[['twRush','twStand','twLast','budong'],['twRush','twStand','budong','pojun'],['twStand','twLast','budong','pojun']],
 fuzhu:[['veil','nourish','xuanbing','pojun'],['veil','surge','xuanbing','pojun'],['surge','nourish','xuanbing','pojun']]
};
function pet(kind:BattleKind,stage:FightStage,kit:string,chosen?:SkillId[]){
 const p=practicePet(kind,stage,level,'calm',isTrialKind(kind));
 if(kit==='max'||kit==='alt')p.moves=(chosen??(kit==='alt'?alt[kind]:undefined)??kits[kind]??p.moves).slice();
 p.skills=Object.fromEntries(p.moves.map(m=>[m,kit==='base'?1:5]));return p;
}
const fixed=(id:number)=>Math.imul(id,0x9e3779b9)>>>0;
const stages:FightStage[]=mode==='forms'?['baby','adult','ascend']:['ascend'];
const sets=mode==='forms'||mode==='control'?['base','native']:mode==='hand'?['max']:['base','native','max','alt'];
const pool=mode==='control'?controls:old;
const pct=(n:number,d:number)=>+(100*n/d).toFixed(2);
for(const stage of stages)for(const kit of sets)for(const kind of all){
 if(mode==='hand'&&!stress[kind])continue;
 const loadouts=mode==='hand'?[kits[kind],...stress[kind]!] : [undefined];
 for(const choices of loadouts){
  const first=pet(kind,stage,kit,choices);
  const counters=pool.filter(x=>x!==kind).map(k=>pet(k,stage,kit));
  const tests:SkillId[][]=[[]];
  if(mode==='hand')for(const a of first.moves)for(const b of first.moves)if(a!==b)tests.push([a,b]);
  for(const plan of tests)for(const engine of isTrialKind(kind)||mode==='control'||mode==='hand'?['practice']:['practice','auto']){
   const names=counters.map(x=>x.kind);
   const sets=counters.map(x=>[
    practiceLineups([[first],[x]],1),
    practiceLineups([[x],[first]],1)
   ]);
   for(const v of [52,53]){
    const scores:number[]=[];let total=0,wins=0;
    for(const [index,pair] of sets.entries()){
     let played=0,won=0;
     const a=controls.indexOf(kind),b=controls.indexOf(names[index]);
     for(const [position,[left,right]] of pair.entries()){
      if(plan.length&&position!==0)continue;
      for(let t=1;t<=count;t++){
       const seed=mode==='control'?(Math.imul(Math.min(a,b)+1,0x85ebca6b)^Math.imul(Math.max(a,b)+1,0xc2b2ae35)^Math.imul(t,0x9e3779b1))>>>0:fixed(t);
       const input:ManualMove[]=[];
       for(const skill of plan){
        if(manualFight(left,right,seed,v,input).end)break;
        input.push({type:'skill',skill});
       }
       const winner=engine==='auto'?fight(left[0],right[0],seed,v).winner:manualFight(left,right,seed,v,input,true).end?.winner;
       if(winner===undefined)throw Error('对战未结束');
       played++;won+=Number(winner===position);
      }
     }
     total+=played;wins+=won;scores.push(pct(won,played));
    }
    console.log(JSON.stringify({kind,stage,level,kit,engine,v,moves:first.moves,plan,mean:pct(wins,total),total,against:Object.fromEntries(names.map((x,i)=>[x,scores[i]]))}));
   }
  }
 }
}
