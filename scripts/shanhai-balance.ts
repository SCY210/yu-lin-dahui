/** 只读山海经蛋的同级循环赛。每对灵宠互换位置，按场次生成固定种子，独立统计每一种配招。
 * 运行方法见 docs/PET_SHANHAI.md。 */
import {battleRulesVersion,fight,isArt,movesOf,petDefense,petMaxHp,skillsAt,type FightStage,type SkillId} from '../lib/domain/pet-battle-rules';
import {teamFight} from '../lib/domain/pet-team-battle';
import {petInfo,shanhaiPool} from '../lib/domain/pet-catalog';

const n=Number(process.argv[2]??600);
if(!Number.isSafeInteger(n)||n<2||n%2)throw Error('每对的场次必须是正偶数');
const kits:Record<string,SkillId[]>={
 baize:['siphon','edict','sanmei','pojun'],feiyue:['soar','lull','tide','sanmei'],
 qinglong:['qlRise','qlSea','xuanbing','pojun'],zhuque:['zqSend','zqSky','sanmei','pojun'],
 zhulong:['zlNight','zlEclipse','sanmei','pojun'],qiongqi:['qqHunt','qqWing','wanjian','pojun'],
 taowu:['twRush','twLast','budong','pojun'],taotie:['ttBite','ttFeast','budong','pojun'],
 xiezhi:['xzAsk','xzJudge','shenlei','pojun'],pixiu:['pxStore','pxVault','shenlei','pojun'],
 turtle:['coil','mountain','budong','pojun'],tiger:['rend','storm','shenlei','pojun'],
 phoenix:['cry','rebirth','sanmei','pojun'],qilin:['quake','bliss','budong','pojun'],kun:['swallow','nine','wanjian','pojun'],
 fuzhu:['fzMark','fzFlood','xuanbing','pojun'],bifang:['bfWarn','bfSky','sanmei','pojun'],dijiang:['djPair','djDrum','wanjian','pojun'],
};
const experiments:[FightStage,'基础'|'满级'|'秘术','单挑'|'轮流'][]=[
 ['baby','基础','单挑'],['adult','基础','单挑'],['ascend','基础','单挑'],['ascend','满级','单挑'],
 ['ascend','秘术','单挑'],['ascend','秘术','轮流'],['ascend','基础','轮流']
];
const battles=shanhaiPool.length*(shanhaiPool.length-1)*n/2;
const pct=(v:number)=>(v*100).toFixed(1)+'%';
const summary=experiments.map(([stage,setup,engine])=>{
 const level=stage==='baby'?5:20;
 const team=shanhaiPool.map(kind=>{
  const max=petMaxHp(kind,stage,level),own=skillsAt(kind,stage).map(s=>s.id);
  const moves=setup==='秘术'?kits[kind]:own,arts=moves.filter(isArt);
  const skills=Object.fromEntries([...own,...arts].map(k=>[k,setup==='基础'?1:5]));
  const f={kind,petId:kind,name:kind,stage,hp:max,max,level,defense:petDefense(kind,stage,level),moves,arts,skills};
  if(moves.some(id=>!movesOf(f).some(s=>s.id===id)))throw Error('无效配招 '+kind);
  return f;
 });
 const wins=team.map(()=>0);
 let short=0;
 for(let a=0;a<team.length;a++)for(let b=a+1;b<team.length;b++)for(let i=0;i<n;i++){
  const seed=(Math.imul(i+6540,0x9e3779b1)+371)>>>0;
  const left=i%2?b:a,right=i%2?a:b;
  const result=engine==='单挑'?fight(team[left],team[right],seed):teamFight([team[left]],[team[right]],seed);
  const winner='winner' in result?result.winner:result.end?.winner;
  if(winner===undefined)throw Error('战斗未分胜负');
  wins[winner===0?left:right]++;
  if(result.steps.length<=2)short++;
 }
 console.log(stage,setup,engine,battles+' 场，两步内结束 '+pct(short/battles));
 return wins.map(w=>w/(n*(team.length-1)));
});
console.log('第 '+battleRulesVersion+' 版，合计 '+battles*experiments.length+' 场。各列为对其余十七只的胜率。');
console.log('| 神兽 | 幼崽 | 成年 | 化形 | 化形满级 | 携秘术 | 携秘术轮流 | 化形轮流 | 化形五项均值 |');
console.log('|---|---:|---:|---:|---:|---:|---:|---:|---:|');
for(const [i,kind] of shanhaiPool.entries()){
 const row=summary.map(test=>test[i]);
 const mean=row.slice(2).reduce((a,b)=>a+b)/5;
 console.log('| '+petInfo(kind)!.label+' | '+[...row,mean].map(pct).join(' | ')+' |');
}
