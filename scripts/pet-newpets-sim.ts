/** 五只新灵宠设计稿的平衡模拟（五只新灵宠设计.md）。同一档内两两互打（新五只按对标档位，其余按 petRarity），交替先后手。
 * 运行：node_modules/.bin/tsx scripts/pet-newpets-sim.ts [每对场数=400] [阶段=ascend] [秘术=none|std|best|rand] [引擎=auto|manual] [等级=20] [技能等级=5] [输出 json]
 * - none：不带秘术，四个本命招。
 * - std：scripts/pet-art-tune.ts 的标准携带（破军 + 本系第一本，普攻 + 第二招）；成年只带破军。
 * - best：新灵宠改用 newLoadouts 里的携带（LOADOUT=a|b 选哪一套），其余同 std。
 * - rand：scripts/pet-stance-sim.ts 的做法，每场随机两本能学的系统秘术。
 * 调数值：node_modules/.bin/tsx scripts/pet-newpets-sim.ts tune [每对场数=200] [轮数=8]，打印 trialPower 和 artKindFactor。 */
import {artKindFactor,artsFor,battleRulesVersion,fight,petDefense,petMaxHp,skillsAt,artSlots,stageRank,type ArtId,type Fighter,type FightStage,type SkillId} from '../lib/domain/pet-battle-rules';
import {doubleProtection} from '../lib/domain/pet-practice-books';
import {trialPower} from '../lib/domain/pet-myths';
import {petKinds,petRarity,petInfo,designBeasts,type PetKind} from '../lib/domain/pet-catalog';
import {manualFight} from '../lib/domain/pet-manual-battle';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';

type Arts='none'|'std'|'best'|'rand';
const v=battleRulesVersion;
export const newKinds=designBeasts.map(p=>p.id) as string[];
/** 新灵宠带秘术时的携带：化形两本秘术加两个本命招，成年一本秘术加三个本命招。a 是主推，b 是另一套。 */
export const newLoadouts:Record<string,Record<string,{arts:ArtId[];own:SkillId[];adult:ArtId}>>={
 a:{
  huodou:{arts:['sanmei','stanceCorrode'],own:['hdGulp','hdBlaze'],adult:'sanmei'},
  wenyao:{arts:['xuanbing','stanceMirror'],own:['wyLeap','wySky'],adult:'xuanbing'},
  feilian:{arts:['pojun','stancePierce'],own:['flGale','flEight'],adult:'pojun'},
  dangkang:{arts:['stanceShatter','stanceRecoil'],own:['dkBrace','dkHarvest'],adult:'budong'},
  kui:{arts:['shenlei','stanceBolt'],own:['kuRoar','kuStorm'],adult:'shenlei'},
 },
 b:{
  huodou:{arts:['sanmei','scrollHold'],own:['hdGulp','hdBlaze'],adult:'pojun'},
  wenyao:{arts:['xuanbing','stanceMirror'],own:['wyDive','wySky'],adult:'pojun'},
  feilian:{arts:['pojun','scrollHold'],own:['flCalm','flEight'],adult:'wanjian'},
  dangkang:{arts:['budong','pojun'],own:['dkFeast','dkHarvest'],adult:'pojun'},
  kui:{arts:['shenlei','scrollHold'],own:['kuStep','kuStorm'],adult:'pojun'},
 },
};
/** 搜出来的各自最优携带（search 写入 .sim/best.json，BEST=1 时所有灵宠都用）。 */
let bestOf:Record<string,SkillId[]>={};
const force:Record<string,SkillId[]>={};
const cfg={n:400,stage:'ascend' as FightStage,arts:'none' as Arts,engine:'auto',level:20,skillLv:5,set:process.env.LOADOUT??'a'};
const kinds=petKinds.filter(k=>k!=='puni');
let seed=12345;const rand=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
const pick=<T,>(a:readonly T[])=>a[Math.floor(rand()*a.length)];
function pet(kind:PetKind):Fighter{
 const {stage,level,arts,skillLv}=cfg;
 const max=petMaxHp(kind,stage,level),own=skillsAt(kind,stage).map(s=>s.id),slots=arts==='none'?0:artSlots[stage];
 let carry:ArtId[]=[],moves:SkillId[]|undefined;
 if(slots){
  const legal=artsFor(kind,undefined,{v});
  if(arts==='rand'){for(let t=0;t<20&&carry.length<slots;t++){const a=pick(legal);if(!carry.includes(a)&&!doubleProtection([...carry,a]))carry.push(a)}}
  // ELEM=1：成年那一本改带本系老秘术（legal 的第一本），不带破军。
  else carry=(process.env.ELEM?legal:legal.slice().sort((a,b)=>a==='pojun'?-1:b==='pojun'?1:0)).slice(0,slots);
  moves=[...carry,...own.slice(1)].slice(0,3);
  const custom=arts==='best'?newLoadouts[cfg.set][kind]:undefined;
  if(custom){
   carry=slots===1?[custom.adult]:custom.arts;
   if(carry.some(a=>!legal.includes(a)))throw Error(kind+' 学不了 '+carry);
   moves=slots===1?[...carry,...own.slice(1)]:[...carry,...custom.own];
  }
 }
 const fixed=force[kind]??(slots===2?bestOf[kind]:undefined);
 if(fixed&&slots){moves=fixed;carry=fixed.filter(id=>!own.includes(id)) as ArtId[]}
 const skills:Fighter['skills']={};for(const id of [...own,...carry])skills[id]=skillLv;
 return {kind,stage,level,hp:max,max,defense:petDefense(kind,stage,level),skills,arts:carry,...(moves?{moves}:{})};
}
const duel=(f:Fighter,i:number)=>({...f,petId:'sim-'+i,name:f.kind,nature:'calm' as const});
function win(a:Fighter,b:Fighter,s:number):boolean{
 if(cfg.engine==='manual'){const st=manualFight([duel(a,0) as never],[duel(b,1) as never],s,v,[],true);return st.end!.winner===0}
 return fight(a,b,s,v).winner===0;
}
function vs(ka:PetKind,kb:PetKind){
 let w=0;const fixed=cfg.arts!=='rand',a0=pet(ka),b0=pet(kb);
 for(let i=0;i<cfg.n;i++){const a=fixed?a0:pet(ka),b=fixed?b0:pet(kb),f=i%2===1,s=(i*7919+13)>>>0;if(f?!win(b,a,s):win(a,b,s))w++}
 return w/cfg.n;
}
/** 五只新灵宠只能宗主赠蛋，稀有度都是 SP；调强度时按设计稿对标的档位分组（docs/PET_NEW_BEASTS.md）。 */
const designTier:Record<string,string>={huodou:'SR',wenyao:'SR',feilian:'SSR',dangkang:'SSR',kui:'SP'};
const rarityOf=(k:string)=>designTier[k]??petRarity[k as PetKind];
const tierOf=(k:string)=>kinds.filter(x=>rarityOf(x)===rarityOf(k));
const label=(k:string)=>petInfo(k)?.label??k;
const pct=(x:number)=>(x*100).toFixed(1).padStart(5)+'%';
function table(){
 const result:Record<string,Record<string,number>>={};
 for(const tier of ['R','SR','SSR','SP'] as const){
  const field=kinds.filter(k=>rarityOf(k)===tier);if(field.length<2)continue;
  const m:Record<string,Record<string,number>>={};
  for(const a of field)m[a]={};
  for(let i=0;i<field.length;i++)for(let j=i+1;j<field.length;j++){const p=vs(field[i],field[j]);m[field[i]][field[j]]=p;m[field[j]][field[i]]=1-p}
  Object.assign(result,m);
  console.log(`== ${tier} · ${cfg.stage} Lv.${cfg.level} 技能 Lv.${cfg.skillLv} · 秘术 ${cfg.arts}${cfg.arts==='best'?'/'+cfg.set:''} · ${cfg.engine} · 每对 ${cfg.n} 场`);
  for(const a of field){
   const all=Object.entries(m[a]),old=all.filter(([k])=>!newKinds.includes(k));
   const avg=(xs:[string,number][])=>xs.reduce((s,[,p])=>s+p,0)/Math.max(1,xs.length);
   const lo=all.reduce((x,y)=>y[1]<x[1]?y:x),hi=all.reduce((x,y)=>y[1]>x[1]?y:x);
   const d=(avg(all)-avg(old))*100;
   console.log(`${newKinds.includes(a)?'★':' '}${label(a).padEnd(6,'　')} 全档 ${pct(avg(all))}  只对旧宠 ${pct(avg(old))}  变化 ${(d>=0?'+':'')+d.toFixed(1)}  最差 ${label(lo[0])} ${pct(lo[1])}  最好 ${label(hi[0])} ${pct(hi[1])}`);
  }
 }
 return result;
}
/** 新灵宠对同稀有度旧灵宠的平均胜率，两个引擎取平均。 */
function rate(k:string){
 let s=0,c=0;
 for(const engine of ['auto','manual']){cfg.engine=engine;for(const b of tierOf(k)){if(b===k||newKinds.includes(b))continue;s+=vs(k as PetKind,b);c++}}
 return s/c;
}
function tune(n:number,rounds:number){
 cfg.n=n;
 const newKinds=process.env.KINDS?process.env.KINDS.split(','):designBeasts.map(p=>p.id as string);
 for(const stage of (process.env.STAGES?process.env.STAGES.split(','):['baby','adult','ascend']) as FightStage[]){
  cfg.stage=stage;cfg.arts='none';const at=stageRank[stage];
  for(let it=0;it<rounds;it++)for(const k of newKinds){
   const r=rate(k),p=trialPower[k as keyof typeof trialPower] as number[];
   p[at]=Math.round(p[at]*Math.pow(.5/Math.max(.05,r),it<4?.35:.2)*1000)/1000;
   if(it===rounds-1)console.log(stage,k,'不带秘术',pct(r),'→',p[at]);
  }
 }
 cfg.stage='ascend';cfg.arts='best';
 if(!process.env.NOARTS)for(let it=0;it<rounds;it++)for(const k of newKinds){
  let r=0;for(const set of ['a','b']){cfg.set=set;r+=rate(k)/2}
  const next=Math.min(1.25,Math.max(.8,Math.round((artKindFactor[k as PetKind]??1)*(1-(r-.5)*.8)*100)/100));
  artKindFactor[k as PetKind]=next;
  if(it===rounds-1)console.log('ascend',k,'带秘术（两套平均）',pct(r),'→ ×',next);
 }
 console.log('trialPower',JSON.stringify(Object.fromEntries(newKinds.map(k=>[k,trialPower[k as keyof typeof trialPower]]))));
 console.log('artKindFactor',JSON.stringify(Object.fromEntries(newKinds.map(k=>[k,artKindFactor[k as PetKind]??1]))));
}
// 试数值：TP='{"huodou":[.6,.7,.9]}' AK='{"huodou":1.1}'
if(process.env.TP)for(const [k,p] of Object.entries(JSON.parse(process.env.TP) as Record<string,number[]>))(trialPower as Record<string,number[]>)[k]=p;
if(process.env.AK)Object.assign(artKindFactor,JSON.parse(process.env.AK));
function search(list:string[],n:number){
 cfg.n=n;cfg.stage='ascend';cfg.arts='std';
 const found:Record<string,SkillId[]>=existsSync('.sim/best.json')?JSON.parse(readFileSync('.sim/best.json','utf8')):{};
 for(const k of list){
  const own=skillsAt(k as PetKind,'ascend').map(s=>s.id),legal=artsFor(k as PetKind,undefined,{v});
  const sets:SkillId[][]=[];
  const owns=(c:number)=>{const r:SkillId[][]=[];const go=(i:number,cur:SkillId[])=>{if(cur.length===c){r.push(cur);return}for(let j=i;j<own.length;j++)go(j+1,[...cur,own[j]])};go(0,[]);return r};
  for(let i=0;i<legal.length;i++){
   for(const o of owns(3))sets.push([legal[i],...o]);
   for(let j=i+1;j<legal.length;j++)if(!doubleProtection([legal[i],legal[j]]))for(const o of owns(2))sets.push([legal[i],legal[j],...o]);
  }
  sets.push(own);
  const peers=tierOf(k).filter(b=>b!==k&&(process.env.OLDONLY?!newKinds.includes(b):true));
  const scored=sets.map(set=>{force[k]=set;let s=0;for(const b of peers)s+=vs(k as PetKind,b as PetKind);return [set,s/peers.length] as const}).sort((x,y)=>y[1]-x[1]);
  delete force[k];
  const rates=scored.map(x=>x[1]),mid=rates[Math.floor(rates.length/2)];
  console.log(`${label(k)} ${sets.length} 套：最高 ${pct(rates[0])} 中位 ${pct(mid)} 最低 ${pct(rates.at(-1)!)} 不带秘术 ${pct(scored.find(x=>x[0]===own)![1])}`);
  for(const [set,r] of scored.slice(0,Number(process.env.TOP??4)))console.log('   ',pct(r),set.join(' '));
  found[k]=scored[0][0] as SkillId[];
 }
 if(process.env.SAVE)writeFileSync('.sim/best.json',JSON.stringify(found));
}
const argv=process.argv.slice(2);
if(process.env.BEST)bestOf=JSON.parse(readFileSync('.sim/best.json','utf8'));
if(argv[0]==='search')search(argv[1]==='all'?kinds:argv[1].split(','),Number(argv[2]??60));
else if(argv[0]==='row'){
 Object.assign(cfg,{n:Number(argv[2]??300),stage:argv[3]??'ascend',arts:argv[4]??'none',engine:argv[5]??'auto'});
 for(const k of argv[1].split(','))console.log(k,tierOf(k).filter(b=>b!==k).map(b=>[b,Math.round(vs(k as PetKind,b)*100)] as const).sort((x,y)=>x[1]-y[1]).map(x=>x.join(':')).join(' '));
}else if(argv[0]==='tune')tune(Number(argv[1]??200),Number(argv[2]??8));
else{
 const [n,stage,arts,engine,level,skillLv,out]=argv;
 Object.assign(cfg,{n:Number(n??400),stage:stage??'ascend',arts:arts??'none',engine:engine??'auto',level:Number(level??20),skillLv:Number(skillLv??5)});
 const result=table();
 if(out)writeFileSync(out,JSON.stringify(result));
}
