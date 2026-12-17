import {fight,skillsAt,petMaxHp,petDefense,movesOf,battleRulesVersion,skillDamageFactor,petStats,elementsOf,artKindFactor,artsFor,isArt,petArts} from '../../../lib/domain/pet-battle-rules';
import {teamFight} from '../../../lib/domain/pet-team-battle';
import {petInfo,petCatalog,isExclusivePet} from '../../../lib/domain/pet-catalog';
import {tide as config,kit,getOrder,shift} from './design';
import fs from 'node:fs';
const all=petCatalog.map(p=>p.id),n=+process.argv[2]||32,extra=+process.argv[3]||0,tag=process.argv[4]||'pilot';
const kinds=process.env.MEMBERS?process.env.MEMBERS.split(','):all;
if(process.env.FACTOR)config.factor[2]=+process.env.FACTOR;
if(process.env.EXTRA)Object.assign(config,JSON.parse(process.env.EXTRA));
const target='xuanxiao';
const seed=(i:number)=>(Math.imul(i+extra+19891,0x9e3779b1)+371)>>>0;
const stage=process.env.STAGE||'ascend';
function build(kind,full){
 const level=stage==='baby'?5:20,max=petMaxHp(kind,stage,level);
 let base=skillsAt(kind,stage).filter(s=>s.id!=='rebirth').map(s=>s.id);
 const f={kind,stage,hp:max,max,petId:kind,name:petInfo(kind)?.label,level,defense:petDefense(kind,stage,level),skills:Object.fromEntries(base.map(id=>[id,full?5:1])),style:process.env.STYLE||'smart'};
 if(full===2&&kind!=='puni'){
  const arts=artsFor(kind).filter(id=>['pojun','shenlei','wanjian','sanmei','xuanbing','budong'].includes(id));
  const spec=arts.find(x=>x!=='pojun');
  const use=[target,'zhencang'].includes(kind)&&!process.env.DOUBLE?['pojun']:[...new Set(['pojun',spec].filter(Boolean))];
  const own=[target,'zhencang'].includes(kind)&&!process.env.DOUBLE?(kind===target?['yRain','yWing','ySea']:['zWind','zBolt','zOrder']):base.slice(-(4-use.length));
  f.arts=use;f.moves=[...own,...use];
  f.skills=Object.fromEntries([...base,...use].map(id=>[id,5]));
  if(f.moves.some(k=>!movesOf(f).some(m=>m.id===k)))throw Error(kind+' invalid '+f.moves);
 }
 return f;
}
const report=[];
for(const [desc,full,double,style,gate] of [
 ['本命初阶',0,false,'smart',1],['本命满修',1,false,'smart',1],['满修一秘术',2,false,'smart',1],['满修双秘术',2,true,'smart',1],
 ['三印提前收',0,false,'early',1],['关闭宿敌被动',0,false,'smart',0],['三印满修',1,false,'early',1]
]){
 if(double)process.env.DOUBLE='1';else delete process.env.DOUBLE;
 process.env.STYLE=style;config.gate=gate;
 for(const turns of [false,true]){
  const a=build('xuanxiao',full),b=build('zhencang',full);let won=0,proc=0,w1=0,w2=0,n1=0;
  for(let i=0;i<n;i++){
   const j=i%2,x=j?b:a,y=j?a:b;
   const g=turns?teamFight([x],[y],seed(i)):fight(x,y,seed(i)),win=(turns?g.end.winner:g.winner)===j;
   won+=Number(win);
   proc+=Number(g.steps.some(s=>s.note?.includes('断堤之誓')));
   const first=g.steps.find(s=>!s.passive&&s.move&&!s.stunned&&s.kind!=='passive');
   if(first?.by===j){n1++;w1+=Number(win)}else w2+=Number(win)
  }
  report.push({desc,full,double,style,gate,turns,n,won,proc,n1,w1,w2});
  console.log(desc,turns?'轮流':'单挑',won/n,proc/n)
 }
}
fs.writeFileSync(tag+'.json',JSON.stringify(report));
