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
  const use=!process.env.DOUBLE?['pojun']:[...new Set(['pojun',spec].filter(Boolean))];
  const own=[target,'zhencang'].includes(kind)&&!process.env.DOUBLE?(kind===target?['yRain','yWing','ySea']:['zWind','zBolt','zOrder']):base.slice(-(4-use.length));
  f.arts=use;f.moves=[...own,...use];
  f.skills=Object.fromEntries([...base,...use].map(id=>[id,5]));
  if(f.moves.some(k=>!movesOf(f).some(m=>m.id===k)))throw Error(kind+' invalid '+f.moves);
 }
 return f;
}
const results=[];
for(const full of (process.env.LEVELS||'0,1,2').split(',').map(Number)){
 const arr=all.map(k=>build(k,full));
 for(const turns of [false,true]){
  const m=all.map(()=>all.map(()=>null));
  for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){
   if(!kinds.includes(all[i])&&!kinds.includes(all[j]))continue;
   const a=arr[i],b=arr[j];let won=0;
   for(let z=0;z<n;z++){
    const order=z%2,x=order?b:a,y=order?a:b;
    const winner=turns?teamFight([x],[y],seed(z)).end!.winner:fight(x,y,seed(z)).winner;
    if(winner===order)won++;
   }
   m[i][j]=won/n;m[j][i]=1-won/n;
  }
  const scores=all.map((id,i)=>{
   const eligible=m[i].filter((x,j)=>x!==null&&!isExclusivePet(all[j]));
   return {id,name:arr[i].name,allRate:m[i].filter(x=>x!==null).reduce((a,b)=>a+b,0)/(all.length-1),rate:eligible.reduce((a,b)=>a+b,0)/eligible.length,vs:m[i][all.indexOf(target)]};
  }).filter(x=>kinds.includes(x.id)).sort((a,b)=>b.rate-a.rate);
  results.push({full,turns,m,scores});
  console.log(full,turns?'交替':'单挑',all.length,scores.slice(0,7).map(x=>x.id+' '+(x.rate*100).toFixed(1)).join('  '),'对震苍',m[all.indexOf(target)][all.indexOf('zhencang')]);
  fs.writeFileSync(tag+'.json',JSON.stringify({all,stage,n,extra,config,version:battleRulesVersion,results}));
 }
}
