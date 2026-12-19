/** 凶水八宠强度模拟（2026-12-15）：和红档、金档的同形态灵宠互换先后手对打。只用固定种子和默认数值，不连接俱乐部。
 * npx esbuild scripts/pet-xiongshui-sim.ts --bundle --platform=node --format=esm --outfile=.test-output/xiongshui-sim.mjs
 * node .test-output/xiongshui-sim.mjs 120 [jiuying,zaochi,...]
 * 设 TUNE='{"zaochi":{"field":"red","t":[.48,.48,.48]}}' 时先按目标胜率二分攻击系数（本命 Lv.1 自动单挑）和秘术系数（化形满级带秘术）。
 * 幼崽 Lv.5，成年和化形 Lv.20；「满配」是本命和秘术都 Lv.5、带下面 kits 里的四招；「轮流」用团体斗法的约战引擎自动出招。 */
import {artKindFactor,artsFor,fight,isArt,movesOf,petDefense,petMaxHp,powerFrom,skillsAt,type FightStage,type SkillId} from '../lib/domain/pet-battle-rules';
import {teamFight} from '../lib/domain/pet-team-battle';
import {isPetKind,type PetKind} from '../lib/domain/pet-catalog';
import type {DuelFighter} from '../lib/domain/pet-duel-rules';
import {xiongshuiKinds,xiongshuiSince} from '../lib/domain/pet-xiongshui';

const red:PetKind[]=['dragon','phoenix','qilin','tiger','turtle','kun','axolotl','moon','fairy','psyduck','pikachu','wolf','panda','leopard','starDeer','chaoling','pearlcat'];
const gold:PetKind[]=['baize','feiyue','feifei','darkfox','fuzhu','bifang','dijiang'];
const kits:Partial<Record<PetKind,SkillId[]>>={
 feifei:['ffVeil','ffDream','xuanbing','pojun'],feiyue:['soar','lull','tide','sanmei'],baize:['siphon','edict','sanmei','pojun'],
 panda:['coil','mountain','budong','pojun'],turtle:['coil','mountain','budong','pojun'],tiger:['rend','storm','shenlei','pojun'],
 dijiang:['soar','nine','wanjian','pojun'],bifang:['foxfire','ember','sanmei','pojun'],fuzhu:['surge','nourish','xuanbing','pojun'],
 leopard:['crouch','storm','xuanbing','pojun'],dragon:['roar','thunder','shenlei','pojun'],pikachu:['roar','thunder','shenlei','pojun'],
 fengxi:['fxQuake','fxRush','budong','pojun'],dafeng:['dfLift','dfStorm','wanjian','pojun'],xiushe:['xsCoil','xsSwallow','xuanbing','pojun'],
 yayu:['yyBurn','yyDevour','sanmei','pojun'],zaochi:['zcShield','zcBolt','shenlei','pojun'],jiuying:['jyBlaze','jyNine','xuanbing','pojun'],
 jinwu:['jwRise','jwFall','sanmei','pojun'],tiangou:['tgHowl','tgEclipse','wanjian','pojun'],
 // 圣诞四宠（2026-12-19）：同一套办法调，编号写在命令行里
 snowpuff:['surge','mountain','xuanbing','pojun'],pinehog:['zap','storm','shenlei','pojun'],giftcoon:['swallow','nine','wanjian','pojun'],polardeer:['xdBall','xdSleigh','xuanbing','pojun'],
};
function build(kind:PetKind,stage:FightStage,full:boolean):DuelFighter{
 const level=stage==='baby'?5:20,max=petMaxHp(kind,stage,level);
 const base=skillsAt(kind,stage).filter(s=>s.id!=='rebirth').map(s=>s.id);
 const chosen=full?kits[kind]??[...base.slice(-2),...artsFor(kind).slice(0,2)]:base;
 const arts=chosen.filter(isArt);
 const f:DuelFighter={kind,petId:kind,name:kind,stage,hp:max,max,level,defense:petDefense(kind,stage,level),
  ...(full?{moves:chosen,arts}:{}),skills:full?Object.fromEntries([...base,...arts].map(id=>[id,5])):{}};
 if(chosen.some(id=>!movesOf(f).some(m=>m.id===id)))throw Error(kind+' 配招有误');
 return f;
}
function rate(kind:PetKind,other:PetKind,stage:FightStage,full:boolean,turns:boolean,n:number){
 const a=build(kind,stage,full),b=build(other,stage,full);let won=0;
 for(let i=0;i<n;i++){
  const seed=(Math.imul(i+9783,0x9e3779b1)+371)>>>0,j=i%2,x=j?b:a,y=j?a:b;
  if((turns?teamFight([x],[y],seed).end!.winner:fight(x,y,seed).winner)===j)won++;
 }
 return won/n;
}
const field=(f:'red'|'gold')=>f==='red'?red:gold;
const avg=(kind:PetKind,list:PetKind[],stage:FightStage,full:boolean,turns:boolean,n:number)=>{
 const rest=list.filter(o=>o!==kind);return rest.reduce((s,o)=>s+rate(kind,o,stage,full,turns,n),0)/rest.length;
};
const pct=(x:number)=>(x*100).toFixed(1)+'%';
const setPower=(kind:PetKind,p:number[])=>{powerFrom[kind]=[{since:xiongshuiSince,p:[p[0],p[1],p[2]]}]};

const n=Number(process.argv[2]??120),kinds=(process.argv[3]?process.argv[3].split(','):[...xiongshuiKinds]) as PetKind[];
if(!Number.isSafeInteger(n)||n<2||n%2||kinds.some(k=>!isPetKind(k)))throw Error('请输入正偶数场次和灵宠编号');
const tune:Record<string,{field:'red'|'gold';t:[number,number,number]}>=JSON.parse(process.env.TUNE??'{}');
const spots=(process.env.SPOT??'leopard,dijiang,baize,feiyue,arceus,tiger,kun,turtle,panda').split(',') as PetKind[];
for(const kind of kinds){
 const goal=tune[kind];
 if(goal){
  const p=[...powerFrom[kind]!.at(-1)!.p];
  (['baby','adult','ascend'] as FightStage[]).forEach((stage,i)=>{
   let lo=.3,hi=2.2;
   for(let k=0;k<9;k++){const mid=(lo+hi)/2;p[i]=mid;setPower(kind,p);if(avg(kind,field(goal.field),stage,false,false,n)<goal.t[i])lo=mid;else hi=mid}
   p[i]=Math.round((lo+hi)/2*1000)/1000;setPower(kind,p);
  });
  let lo=.8,hi=1.25;
  for(let k=0;k<6;k++){const mid=(lo+hi)/2;artKindFactor[kind]=mid;if(avg(kind,field(goal.field),'ascend',true,false,n)<goal.t[2])lo=mid;else hi=mid}
  artKindFactor[kind]=Math.round((lo+hi)/2*100)/100;
 }
 console.log(`== ${kind} 攻击系数 ${JSON.stringify(powerFrom[kind]!.at(-1)!.p)} 秘术系数 ${artKindFactor[kind]??1}`);
 for(const [stage,full,turns] of [['baby',false,false],['adult',false,false],['ascend',false,false],['ascend',true,false],['ascend',false,true],['ascend',true,true]] as [FightStage,boolean,boolean][])
  console.log(`  ${stage} ${full?'满配':'本命'} ${turns?'轮流':'自动'}  对红 ${pct(avg(kind,red,stage,full,turns,n))}  对金 ${pct(avg(kind,gold,stage,full,turns,n))}`);
 for(const [full,turns] of [[false,false],[true,false],[true,true]] as [boolean,boolean][])
  console.log(`  化形${full?'满配':'本命'}${turns?'轮流':'自动'}：`+spots.filter(o=>o!==kind).map(o=>o+' '+pct(rate(kind,o,'ascend',full,turns,n))).join(' | '));
}
