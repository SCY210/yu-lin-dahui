/** 朏朏与同级全名录互换攻守。只使用固定种子和默认数值，不连接俱乐部。
 * npx esbuild scripts/pet-feifei-sim.ts --bundle --platform=node --format=esm --outfile=.test-output/feifei.mjs
 * node .test-output/feifei.mjs 600 [feifei|baize|feiyue] */
import {
 artsFor,battleRulesVersion,fight,isArt,movesOf,petDefense,petMaxHp,skillsAt,type FightStage,type SkillId,
} from '../lib/domain/pet-battle-rules';
import {teamFight} from '../lib/domain/pet-team-battle';
import {petKinds,petInfo,isPetKind,type PetKind} from '../lib/domain/pet-catalog';
import type {DuelFighter} from '../lib/domain/pet-duel-rules';

const n=Number(process.argv[2]??600),subject=process.argv[3]??'feifei';
if(!Number.isSafeInteger(n)||n<2||n%2||!isPetKind(subject))throw Error('请输入正偶数场次和灵宠编号');
const others=petKinds.filter(k=>k!==subject);
const kits:Partial<Record<PetKind,SkillId[]>>={
 feifei:['ffVeil','ffDream','xuanbing','pojun'],feiyue:['soar','lull','tide','sanmei'],
 baize:['siphon','edict','sanmei','pojun'],panda:['coil','mountain','budong','pojun'],
 turtle:['coil','mountain','budong','pojun'],tiger:['rend','storm','shenlei','pojun'],
 dijiang:['swallow','nine','wanjian','pojun'],bifang:['foxfire','ember','sanmei','pojun'],
 fuzhu:['surge','nourish','xuanbing','pojun'],
};
type Kit='本命'|'满级本命'|'满级配秘术';
function build(kind:PetKind,stage:FightStage,kit:Kit):DuelFighter{
 const level=stage==='baby'?5:20,max=petMaxHp(kind,stage,level);
 const base=skillsAt(kind,stage).filter(s=>s.id!=='rebirth').map(s=>s.id);
 const chosen=kit==='满级配秘术'?(kits[kind]??[...base.slice(-2),...artsFor(kind).slice(0,2)]):base;
 const arts=chosen.filter(isArt);
 const f:DuelFighter={kind,petId:kind,name:kind,stage,hp:max,max,level,defense:petDefense(kind,stage,level),
  ...(kit==='满级配秘术'?{moves:chosen,arts}:{}),
  skills:kit==='本命'?{}:Object.fromEntries([...base,...arts].map(id=>[id,5]))};
 if(arts.some(id=>!artsFor(kind).includes(id))||chosen.some(id=>!movesOf(f).some(m=>m.id===id)))throw Error(kind+' 配招有误');
 return f;
}
const trials:[FightStage,Kit,boolean][]=[
 ['baby','本命',false],['adult','本命',false],['ascend','本命',false],['ascend','满级本命',false],
 ['ascend','满级配秘术',false],['ascend','本命',true],['ascend','满级配秘术',true],
];
const pct=(wins:number,total=n)=>(wins*100/total).toFixed(1)+'%';
console.log(petInfo(subject)?.label,'v'+battleRulesVersion,others.length,'种对手',n*trials.length*others.length,'场');
for(const [stage,kit,turns] of trials){
 const a=build(subject,stage,kit),report:string[]=[];
 let wins=0;
 for(const other of others){
  const b=build(other,stage,kit);let won=0;
  for(let i=0;i<n;i++){
   const seed=(Math.imul(i+9783,0x9e3779b1)+371)>>>0,j=i%2,x=j?b:a,y=j?a:b;
   const winner=turns?teamFight([x],[y],seed).end!.winner:fight(x,y,seed).winner;
   if(winner===j)won++;
  }
  wins+=won;
  if(['feiyue','baize','feifei','puni','arceus'].includes(other))report.push('对'+petInfo(other)?.label+' '+pct(won));
 }
 console.log(stage,kit,turns?'轮流出招':'自动单挑',pct(wins,n*others.length),report.join('　'));
}
