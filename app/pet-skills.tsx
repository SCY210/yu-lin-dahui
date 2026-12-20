'use client';
import {lion,lionGuide,lionTiming,lionLinked} from '../lib/domain/pet-crystallion';
import {pearl,pearlTrait,pearlLimits,pearlActivation,pearlSet,pearlGuide,pearlWakeGuide} from '../lib/domain/pet-pearlcat';
import {useId,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import './pet-skills.css';
import type {ClubData} from '../lib/contracts/club';
import type {CardContext} from './match-card';
import {feifeiTrait,feifeiTactic} from '../lib/domain/pet-feifei';
import {isXiongshui,xiongshuiTraits} from '../lib/domain/pet-xiongshui';
import {mythTraits} from '../lib/domain/pet-myths';
import {isCrystalLion,isDesignKind} from '../lib/domain/pet-catalog';
import {ItemIcon} from './pet-items';
import {moonGuide} from '../lib/domain/pet-moon-phase';
import {PlateGuide} from './pet-plates';
import {strideNote,rewardNote} from '../lib/client/pet-battle-share';
import {describeDesign,healAt,type Design,atlasDefaults,skinDefaults,editKey,crafted} from '../lib/domain/pet-design';
import type {PetKind} from '../lib/domain/pet-catalog';
import {isScroll,stanceScroll,doubleProtection,scrollConflict,scrollGuardHelp,scrollMarkHelp,scrollScope} from '../lib/domain/pet-practice-books';
import {stanceHelp,stanceName,stanceOf} from '../lib/domain/pet-stances';
import {artPower,battleRulesVersion,designedPower,guardOnly,hitsOf,moveBase,moveHealShare,skillDamageFactor,snapshotSkills,baseMissChance,moveElement,adjustSkill,artInfo,hasPuniSeal,puniPassivesAt,skillEffectId,artEffect,artSlots,artsFor,elementOf,isArt,loadoutSize,skillGrowth,skillGrowthOf,skillLevelNote,skillMaxLevel,skillsAt,wisdomCost,type FightStage,type SkillId,type Skill,type ArtId} from '../lib/domain/pet-battle-rules';

/** 技能与秘术 (docs/PET_SKILLS.md) in a pet's panel: each move's level and what the next one costs in 悟道丹, the 秘术 it may
 * learn, and which it carries. 悟道丹 are bought in the 商店 (WisdomCard); the server checks everything again
 * (lib/domain/pet-skills.ts). */
type PetsView=ClubData['treasureShop']['pets'];
type Pet=PetsView['items'][number];
type Learning=NonNullable<PetsView['battle']>['learning'];
const count=(n:number)=>new Intl.NumberFormat('zh-CN').format(n);
const pct1=(x:number)=>`${Math.round(x*1000)/10}`;
const lvOf=(skills:Partial<Record<string,number>>|undefined,id:string)=>Math.min(skillMaxLevel,Math.max(1,skills?.[id]??1));

/** 招式的属性（v48 起克制按招式算）：通用秘术、普通攻击写「无属性」。 */
const arceusAll=(kind:string,e?:string)=>e&&kind==='arceus'?'全':e;
const elementName=(e?:string)=>e&&e!=='通用'?e+'系':'无属性';
const fullCost=Array.from({length:skillMaxLevel-1},(_,i)=>wisdomCost.artUp(i+1)).reduce((sum,cost)=>sum+cost,Number(wisdomCost.learn));
type Group='native'|'art'|'scroll'|'stance';
type Mine=NonNullable<Learning>['pets'][string];
type Props={pet:Pet;learning:Learning|undefined;open:CardContext['open'];busy:boolean;/** 囊中灵兽币：技能页里直接买悟道丹用（2026-12-16 用户） */balance?:number};
const groupOf=(id:string):Group=>stanceScroll(id)?'stance':isScroll(id)?'scroll':isArt(id)?'art':'native';
const moveGroups={stance:'三势',scroll:'九卷',art:'秘术',native:'本命'};

// 调校说明末尾已经带冷却。只搬走与当前技能字段完全一致的尾句，保留所有其他机制和数值。
const cooling=(cd:number)=>cd?'冷却 '+cd:'无冷却';
function effectBody(move:Skill){
 const end='，'+cooling(move.cd);
 return move.effect.endsWith(end)?move.effect.slice(0,-end.length):move.effect;
}

/** 修炼只比较本招的基础直击，不把伤害总和、追加一击或实战增益算成每击倍率。 */
const twoDigits=new Intl.NumberFormat('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:false});
const clean=(n:number)=>Math.round(n*1e6)/1e6;
function progression(a:number,b:number,percent=false){
 const show=(x:number,exact=false)=>percent?clean(x*100)+'%':'×'+(exact?clean(x):twoDigits.format(clean(x)));
 if(clean(a)===clean(b))return show(a)+'（不变）';
 const exact=show(a)===show(b);
 return show(a,exact)+' → '+show(b,exact);
}

function trainingEffect(id:SkillId,level:number,f:{kind:PetKind;stage:FightStage},rule:Design|undefined){
 const effect=skillEffectId(id),v=battleRulesVersion;
 const base=isArt(id)||rule?.replace?undefined:moveBase(effect,f,v);
 const at=(lv:number)=>{
  const art=isArt(id)&&!rule?.replace?artPower(id,lv,v,f.kind,f.stage):undefined;
  const raw=base===undefined?art?.mult:base*skillDamageFactor(lv,v,f.kind);
  return {power:designedPower(rule,lv,raw),art,heal:healAt(rule,lv)??(rule?.replace?undefined:art?.heal??moveHealShare(id,lv,v,f.kind))};
 };
 const a=at(level),b=at(level+1),parts:string[]=[];
 if(a.power!==undefined&&b.power!==undefined&&(a.power||b.power)){
  const hits=rule?.replace?rule.hits??1:b.art?.hits??hitsOf[effect]??1;
  const delta=progression(a.power,b.power);
  if(!rule?.replace&&effect==='ambush')parts.push('对方还没出手或上一招落空时，伤害 '+delta+'，否则仍为 ×1');
  else parts.push((hits>1?'连击 '+hits+' 次，每击':'基础伤害')+' '+delta);
  if(effect==='lionBreak'&&!rule?.replace&&rule?.power===undefined){
   const lit=(lv:number)=>lion.lit*skillDamageFactor(lv,v,f.kind);
   parts.push('晶核点亮时 '+progression(lit(level),lit(level+1)));
  }
  if(effect==='pearlTide'&&!rule?.replace&&rule?.power===undefined){
   const low=(lv:number)=>pearl.low*skillDamageFactor(lv,v,f.kind);
   parts.push('自身气血不高于一半时 '+progression(low(level),low(level+1)));
  }
  if(isScroll(id)){
   // 九卷后半段是独立的触发条件、御势或回响。只去掉和系统秘术完全相同的直击前缀。
   const note=artEffect(id,level+1,v,f.kind,f.stage),head=(hits===3?'连打三次，每次':hits===2?'连打两次，每次':'伤害')+' ×'+b.power+'。';
   if(note)parts.push(note.startsWith(head)?note.slice(head.length):note);
  }
 }
 const conditional=rule?.replace&&((rule.trigger??'cast')!=='cast'||(rule.chance??100)<100);
 if(!conditional&&(a.heal||b.heal)){
  const extra=!rule?.replace&&!isArt(id)&&rule?.heal===undefined&&guardOnly(id);
  parts.push((extra?'额外回复':'回复')+'气血上限的 '+progression(a.heal??0,b.heal??0,true));
 }
 if(rule?.replace){
  // 追加、吸血与带条件的治疗仍按真实调校描述，不能当作无条件回复。
  const rest=describeDesign({...rule,power:undefined,heal:conditional?rule.heal:undefined},level+1);
  if(rest)parts.push(rest);
 }else{
  if(a.art?.odds!==undefined&&b.art?.odds!==undefined)parts.push('冰封几率 '+progression(a.art.odds,b.art.odds,true));
  if(rule?.crit===undefined&&a.art?.crit!==undefined&&b.art?.crit!==undefined&&a.art.crit!==b.art.crit)
   parts.push('会心几率 '+progression(a.art.crit,b.art.crit,true));
  if(rule?.cool!==undefined)parts.push(cooling(rule.cool));
 }
 return parts.join('，')||'本级效果不变';
}

export function PetSkillPanel(props:Props){
 return props.pet.stage==='egg'?null:<SkillBook key={props.pet.id} {...props}/>;
}

function reveal(row:HTMLElement|null|undefined){
 if(!row)return;
 row.focus({preventScroll:true});
 row.scrollIntoView({block:'nearest',behavior:'instant'});
}

function SkillBook({pet,learning,open,busy,balance}:Props){
 const prefix=useId(),panel=useRef<HTMLElement>(null),pending=useRef<string|null>(null);
 const [group,show]=useState<Group>('native');
 // 只在打开技能、主动找招时定位。不监听滚动，也不在刷新余额或提交确认时跳回顶部。
 useLayoutEffect(()=>{
  const book=panel.current;if(!book)return;
  const portals=book.closest('.pet-body')?.querySelector<HTMLElement>('.pet-portals');
  const measure=()=>{
   // 页面本身为全站栏留了 scroll-padding；这里只补背包栏和实际差额，避免重复留白。
   const reserved=parseFloat(getComputedStyle(book.ownerDocument.documentElement).scrollPaddingTop)||0;
   book.style.setProperty('--pk-offset',(portals?.offsetHeight??0)-reserved+'px');
  };
  measure();book.scrollIntoView({block:'start',behavior:'instant'});
  if(!portals||typeof ResizeObserver==='undefined')return;
  const observer=new ResizeObserver(measure);observer.observe(portals);
  return ()=>observer.disconnect();
 },[]);
 useLayoutEffect(()=>{
  if(!pending.current)return;
  const row=panel.current?.ownerDocument.getElementById(pending.current);
  pending.current=null;
  reveal(row);
 },[group]);
 const find=(id:string)=>{
  const next=groupOf(id);
  if(next===group){reveal(panel.current?.ownerDocument.getElementById(prefix+'-'+id));return}
  pending.current=prefix+'-'+id;show(next);
 };
 const stage=pet.stage as FightStage,mine=learning?.pets[pet.id],held=learning?.wisdom.held??0,pill=learning?.wisdom.name??'悟道丹';
 const studio=learning?.studio,atlas=studio?.atlas??atlasDefaults,skin=studio?.skin??skinDefaults;
 const kind=pet.kind as PetKind,fighter={kind,stage};
 const now=skillsAt(kind,stage),all=skillsAt(kind,'ascend'),slots=artSlots[stage],arts=artsFor(kind,studio,{learned:mine?.arts});
 const ordinary=arts.filter(id=>!isScroll(id)),scrolls=arts.filter(id=>isScroll(id)&&!stanceScroll(id)),stances=arts.filter(stanceScroll);
 const native=snapshotSkills(kind,'ascend',[],studio);
 const known=mine?.arts??[],equipped=mine?.carried??mine?.equipped??[];
 const up=(id:SkillId,name:string,cost:number,lv:number,rule:Design|undefined)=>open(`修炼${name}`,'petSkillUp',{petId:pet.id,skill:id},[],x=>({petId:x.petId,skill:x.skill}),
  `${trainingEffect(id,lv,fighter,rule)}。用 ${cost} 颗${pill}，把${name}从 Lv.${lv} 修炼到 Lv.${lv+1}。储物戒里有 ${held} 颗。`);
 const spend=(cost:number,subject:string,level:number,onClick:()=>void)=>{
  const label=level?'修炼到 Lv.'+(level+1):'学习',short=held<cost;
  return <button type="button" className="pk-spend" disabled={busy||!mine||short} onClick={onClick} aria-haspopup="dialog"
   aria-label={(level?'修炼'+subject+'到 Lv.'+(level+1):'学习'+subject)+'，需 '+cost+' 颗'+pill+(short?'，有 '+held+' 颗':'')}>
    <span>{label}</span><small>{short?'还差 '+(cost-held)+' 颗':cost+' 颗'}</small>
   </button>;
 };
 const special=isCrystalLion(kind)?'晶翼与晶核':kind==='pearlcat'?'珠影回爪':kind==='moon'?'月相':kind==='arceus'?'五方创世碑':kind==='feifei'?'寄忧':kind==='baize'?'白泽图':kind==='axolotl'?'透明':kind==='puni'?'七道魂印':isXiongshui(kind)?'凶水被动':isDesignKind(kind)?mythTraits[kind].name:'';
 const heldArts=equipped.filter(isArt).length;
 const renderArt=(id:ArtId)=>{
  const art=artInfo(id,studio)!,rule=isScroll(id)?undefined:crafted(id)?studio?.arts[id]:studio?.edits[editKey('art',id)];
  const at=(n:number)=>adjustSkill({id,name:art.name,cd:'cd' in art?art.cd:art.cool??4,effect:artEffect(id,n,undefined,kind,stage)??''},rule,n,fighter);
  const learnt=known.includes(id),lv=lvOf(mine?.skills,id),on=equipped.includes(id),move=at(learnt?lv:1);
  const learn=()=>open(`学秘术：${art.name}`,'petArtLearn',{petId:pet.id,art:id},[],x=>({petId:x.petId,art:x.art}),
   `用 ${wisdomCost.learn} 颗${pill}学会${art.name}（Lv.1：${at(1).effect}；修炼到 Lv.${skillMaxLevel}：${at(skillMaxLevel).effect}）。储物戒里有 ${held} 颗。`);
  const cost=wisdomCost.artUp(lv);
  return <SkillRow key={id} prefix={prefix} move={move} element={art.element} level={learnt?lv:undefined} on={on}
   state={learnt?'已学':slots?'可学':'成年解锁'} label={crafted(id)?art.name+' · 自制':art.name}
   action={!learnt?slots>0&&spend(wisdomCost.learn,art.name,0,learn):lv<skillMaxLevel?
    spend(cost,art.name,lv,()=>up(id,art.name,cost,lv,rule)):<small className="pk-max">已满级</small>}>
   {kind==='zhulong'&&art.element==='火'&&<small className="pk-legacy">改系前已学 · 可继续使用</small>}
   {!learnt&&<details className="pk-preview"><summary>满级效果</summary>{effectBody(at(skillMaxLevel))}</details>}
   {learnt&&stage==='adult'&&!on&&<button type="button" className="pk-equip" disabled={busy} aria-haspopup="dialog"
    onClick={()=>open(`带上${art.name}`,'petArtEquip',{petId:pet.id,art:id},[],x=>({petId:x.petId,art:x.art}),
    `成年的灵宠只能带一个秘术进斗法和约战，算在四个携带技能里。换成${art.name}，修炼的等级都保留。`)}>换成这个</button>}
  </SkillRow>;
 };
 return <section className="pk-skills" aria-label="技能与秘术" ref={panel}>
  <div className="pk-paper">
   <Loadout pet={pet} stage={stage} mine={mine} open={open} busy={busy} find={find}/>
   <details className="pk-rules">
    <summary><span className="pk-balance"><ItemIcon kind="wisdom" size={25}/>{pill}<strong>{held}</strong>颗
     {/* 悟道丹也可以在技能页面买到（2026-12-16 用户）：和商店里的是同一个购买，点它不展开「修炼与五行」 */}
     {learning&&balance!==undefined&&<WisdomBuyButton wisdom={learning.wisdom} balance={balance} open={open} busy={busy}/>}</span><span>修炼与五行</span></summary>
    <div className="pk-notes">
     <p>储物戒里有 {held} 颗{pill}（上面点「买」，或在商店里买）。技能最高 Lv.{skillMaxLevel}。{studio&&'已调校的数值按技能等级显示，不再叠加默认成长。'}{isCrystalLion(kind)?<>本命伤害每级 +{pct1(skillGrowthOf(kind).dmg)}%。晶翼折光固定，不消耗悟道丹。</>:kind==='pearlcat'?<>本命伤害每级 +{pct1(skillGrowthOf(kind).dmg)}%。抱珠护身固定，不消耗悟道丹。珠影回爪不随修炼升级。</>:kind==='feifei'?<>本命招式每级伤害 +{pct1(skillGrowthOf(kind).dmg)}%，尾护上限和解忧的回复比例保持不变。</>:kind==='baize'?<>本命招式每升一级，伤害增加 {pct1(skillGrowthOf(kind).dmg)}%，吸血比例保持不变。</>:<>每级伤害和回复 +{pct1(skillGrowthOf(kind).dmg)}%，只防守的招式每级另回复 {pct1(skillGrowth.guardHeal*skillGrowthOf(kind).dmg/skillGrowth.step)}% 气血（每种灵宠按平衡调过）。</>}</p>
     <p>五行克制按出手那一招的属性算：普通攻击和通用秘术无属性，不克也不被克；秘术按秘术自己的属性；五曜碑灵的本命招式是全系，举起石板后跟石板。{elementOf(kind)==='雪'&&<b>雪系克火、克水，被雷克。</b>}</p>
     <details><summary>斗法结算 · 以大欺小</summary>看灵宠的亲密等级，不看招式等级，不降低招式伤害。{strideNote}{rewardNote}</details>
    </div>
   </details>
   {special&&<details className="pk-special"><summary>{special} · 机制说明</summary><div className="pk-notes">
  {pet.kind==='arceus'&&<PlateGuide stage={stage} moves={mine?.carried} studio={studio}/>}
  {isDesignKind(pet.kind)&&<><p className="pet-note">{mythTraits[pet.kind].effect}</p><p className="pet-note">被动不占招式位。对手的应对：{mythTraits[pet.kind].counter}</p></>}
  {isCrystalLion(pet.kind)&&<><p className="pet-note">{lionGuide}</p><p className="pet-note">{lionTiming}</p>
   {stage==='ascend'&&!lionLinked(stage,mine?.carried??now.map(m=>m.id),native)&&<p className="pet-note">晶核未激活。须携带原版晶翼折光和天翼破晶，且天翼倍率未被调校。</p>}</>}
  {pet.kind==='pearlcat'&&<><p className="pet-note">{pearlTrait}</p><p className="pet-note">被动不占招式位。{pearlLimits}</p>
   <p className="pet-note"><b>逆潮珠和醒珠 · {stage==='ascend'?pearlActivation(mine?.carried??now.map(m=>m.id),native):'化形后可用'}</b>　{pearlSet}</p>
   <p className="pet-note">{pearlGuide}</p><p className="pet-note">{pearlWakeGuide}</p></>}
  {pet.kind==='moon'&&<p className="pet-note">{moonGuide(stage,mine?.carried??now.map(m=>m.id),native)}</p>}
  {isXiongshui(pet.kind)&&<p className="pet-note">{xiongshuiTraits[pet.kind]}</p>}
  {pet.kind==='feifei'&&<div aria-label="忘忧朏朏的尾护和忧值"><h4>寄忧 · 被动</h4>
   <p className="pet-note">{feifeiTrait}</p>
   <p className="pet-note">{feifeiTactic}</p></div>}
  {pet.kind==='baize'&&<div aria-label="白泽图与洞悉万物"><h4>白泽图 · 被动</h4>
   <p className="pet-note">化形时开场自带 {atlas.opening} 层。每招造成直接伤害积 1 层，最多 2 层。每层使受到的直接伤害减少 {atlas.ward}%。秘术能积图、留图。</p>
   <p className="pet-note"><b>破妄</b>　满图后，本命招式命中时消耗 2 层，伤害提高 {atlas.burst}%，忽略 {atlas.pierce}% 防御。{!native?.siphon?.replace&&native?.siphon?.drain!==0&&'可用万象天诛收尾，也可用归元印吸血。'}</p>
   {atlas.observe&&<p className="pet-note"><b>观微</b>　整招被免疫时，白泽图蓄满，回复气血上限的 {atlas.immuneHeal}%，本招冷却清零。普通失手不触发。</p>}
   <p className="pet-note"><b>洞悉万物</b>　攻击看穿对方的技能闪避，但仍按五行克制结算；每一击依然有 {Math.round(baseMissChance()*100)}% 几率失手。</p></div>}
  {pet.kind==='axolotl'&&<p className="pet-note"><b>透明</b>　{skin.threshold?'成年起，每战一次。斗法中首次被直击打到 '+skin.threshold+'% 或更低时，保留 '+skin.threshold+'% 气血，连击余段免伤。透明两回合，每回合回复 '+skin.heal+'%。':'已停用'}</p>}
  {pet.kind==='puni'&&<div aria-label="七道被动魂印"><h4>七道魂印 · 被动</h4><p className="pet-note">随成长自动解锁、自动触发，不占四个主动技能位，不消耗悟道丹。以下为本站回合机制的适配效果。</p>
   <ul className="pb-skills">{puniPassivesAt().map(s=>{const active=hasPuniSeal({kind:'puni',stage},s.id);return <li key={s.id} className={active?'':'locked'}><b>{s.name}魂印</b>{s.effect}{!active?`（${s.stage==='adult'?'成年':'化形'}解锁）`:' · 已觉醒'}</li>})}</ul></div>}
   </div></details>}
  </div>
  <div className="pk-library">
   <div className="pk-groups" role="group" aria-label="技能分组">
    {([['native','本命招式'],['art','常规秘术'],['scroll','九卷秘术'],['stance','三势秘术']] as const).map(([tab,label])=>
     <button type="button" key={tab} aria-pressed={tab===group} aria-controls={prefix+'-'+tab} onClick={()=>show(tab)}>{label}</button>)}
   </div>
   <ul hidden={group!=='native'} className="pk-list" id={prefix+'-native'} aria-label="本命招式">{all.map(preview=>{
    const current=now.find(x=>x.id===preview.id),s=current??preview,lv=lvOf(mine?.skills,s.id);
    const passive=skillEffectId(s.id)==='rebirth',fixed=s.id==='pearlWall'||s.id==='lionWing',rule=native?.[s.id],move=adjustSkill(s,rule,lv,fighter);
    const note=fixed?'固定招式，不消耗悟道丹。':rule?'':skillLevelNote(lv,s.id,s.cd,kind),cost=wisdomCost.up(lv);
    const locked=!current?(skillsAt(kind,'adult').some(x=>x.id===s.id)?'成年':'化形')+'解锁':'';
    return <SkillRow key={s.id} prefix={prefix} move={move} label={s.name} passive={passive}
     element={arceusAll(kind,moveElement(fighter,s.id))} level={current&&!passive&&!fixed?lv:undefined} note={note}
     on={!!mine?.carried?.includes(s.id)} state={locked||(fixed?'固定招式':passive?'被动':'')}
     action={current&&!passive&&!fixed&&(lv>=skillMaxLevel?<small className="pk-max">已满级</small>:
      spend(cost,s.name,lv,()=>up(s.id,s.name,cost,lv,rule)))}/>;
   })}</ul>
   {(['art','scroll','stance'] as const).map(tab=>{
    const list=tab==='stance'?stances:tab==='scroll'?scrolls:ordinary;
    return <div key={tab} hidden={group!==tab} id={prefix+'-'+tab}>
     <details className="pk-guide">
      <summary><span className="pk-count">{slots?<><span>本组已学 {list.filter(id=>known.includes(id)).length}/{list.length}</span><span>共带 {heldArts}/{slots}</span></>:'成年以后才能学'}</span>{tab==='stance'?'三势说明':tab==='scroll'?'九卷说明':'配招规则'}</summary>
      <p className="pk-stance-help">{stanceHelp}</p>
      <p>{elementOf(kind)==='雪'?'水':elementOf(kind)}系和通用的可以学，成年最多带 {artSlots.adult} 个，化形最多带 {artSlots.ascend} 个，算在四个携带技能里。</p>
      <p>从学习到满级共 {fullCost} 颗{pill}。学会后在「换技能」里携带，下一场斗法或约战生效，也可先去演武免费试招。</p>
      <p>{scrollConflict}。</p>
      {tab!=='art'&&<><p>{scrollGuardHelp}</p>{tab==='scroll'&&<p>{scrollMarkHelp}</p>}</>}
      <p>{scrollScope}</p>
     </details>
     <ul className="pk-list" aria-label={tab==='stance'?'三势秘术':tab==='scroll'?'九卷秘术':'常规秘术'}>{list.map(renderArt)}</ul>
    </div>;
   })}
  </div>
 </section>;
}

function SkillRow({prefix,move,label,element,passive,level,on,state,note,action,children}:{
 prefix:string;move:Skill;label:string;element?:string;passive?:boolean;level?:number;on:boolean;state:string;note?:string;action:ReactNode;children?:ReactNode;
}){
 return <li id={prefix+'-'+move.id} data-skill={move.id} data-scroll={stanceScroll(move.id)?'stance':isScroll(move.id)?'nine':undefined}
  data-carried={on||undefined} className="pk-row" tabIndex={-1} aria-labelledby={prefix+'-'+move.id+'-name'}>
  <div className="pk-title" id={prefix+'-'+move.id+'-name'}>
   <b>{label}{level&&<small> Lv.{level}</small>}</b>
   {!passive&&<><small className="pk-element" data-element={element}>{elementName(element)}</small>{stanceOf(move.id)&&<small className="pk-stance" data-stance={stanceOf(move.id)} title={stanceHelp}>{stanceName[stanceOf(move.id)!]}势</small>}<small className="pk-cool">{cooling(move.cd)}</small></>}
   {on&&!passive?<small className="pk-on">已带</small>:state?<small className="pk-state">{state}</small>:null}
  </div>
  <div className="pk-effect">{effectBody(move)}{note&&<span>（{note}）</span>}</div>
  {action&&<div className="pk-action">{action}</div>}
  {children}
 </li>;
}

/** 携带技能 (rules v20; v25: 普通攻击 can be swapped out too): at most four moves into 斗法 and 约战, picked by 换技能. */
function Loadout({pet,stage,mine,open,busy,find}:{pet:Pet;stage:FightStage;mine:Mine|undefined;find:(id:string)=>void;open:CardContext['open'];busy:boolean}){
 const carried=mine?.carried,choices=mine?.choices??[];if(!carried?.length)return null;
 const names=new Map<string,string>([...skillsAt(pet.kind as PetKind,stage).map(s=>[s.id,s.name] as [string,string]),...choices.map(c=>[c.id,c.name] as [string,string])]);
 const rest=Math.min(loadoutSize,choices.length),slots=artSlots[stage];
 const caption=(id:SkillId)=>skillEffectId(id)==='rebirth'?'被动':moveGroups[groupOf(id)]+' Lv.'+lvOf(mine?.skills,id);
 const swap=()=>open('换技能','petLoadout',{petId:pet.id,moves:carried},[{key:'moves',label:`带哪 ${rest} 个（普通攻击也可以不带）`,type:'checklist',
  options:choices.map(c=>[c.id,c.name+(isArt(c.id)?'（秘术）':'')]),
  optionView:id=>{
   const choice=choices.find(c=>c.id===id);
   return choice&&<span className="pk-pick"><b>{choice.name}</b><small>{caption(choice.id)}</small></span>;
  }}],
  x=>{const moves=(x.moves as string[]|undefined)??[];
   if(!moves.length)throw new Error('至少选一个');if(moves.length>loadoutSize)throw new Error(`最多选 ${loadoutSize} 个`);
   if(moves.filter(m=>isArt(m)).length>slots)throw new Error(`${stage==='adult'?'成年':'现在'}最多带 ${slots} 个秘术`);
   if(doubleProtection(moves))throw new Error(scrollConflict);
   return {petId:x.petId,moves}},
  `斗法和约战最多带 ${loadoutSize} 个技能，普通攻击也可以换掉。${slots?`其中最多 ${slots} 个秘术。${stage==='ascend'?scrollConflict+'。':''}`:''}未选满按顺序补齐，全在冷却时自动普攻。换技能免费，保留等级，下一场生效。`);
 return <div className="pk-loadout">
  <div className="pk-loadhead">
   <h4>携带技能 <span>{carried.length}/{loadoutSize}</span></h4>
   {choices.length>loadoutSize?<button type="button" disabled={busy} aria-haspopup="dialog" onClick={swap}>
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7">
     <path d="M3 6h14l-4-4m4 12H3l4 4"/>
    </svg>换技能</button>:<small>自动携带</small>}
  </div>
  <div className="pk-slots" role="group" aria-label="已携带，点按查看招式">
   {Array.from({length:loadoutSize},(_,i)=>{
    const id=carried[i];if(!id)return <span key={i}>空位</span>;
    const name=names.get(id)??id;
    return <button type="button" key={id} onClick={()=>find(id)} data-group={groupOf(id)} aria-label={'查看'+name+'，'+caption(id)}>
     <b>{name}</b><small>{caption(id)}</small>
    </button>;
   })}
  </div>
 </div>;
}

/** 买悟道丹：商店的卡片和技能页的「买」按钮用同一个对话框 */
function wisdomBuy(w:Learning['wisdom'],balance:number,open:CardContext['open']){
 const room=Math.max(0,w.limit-w.held),most=Math.min(room,20,Math.floor(balance/w.price)),poor=most<1&&room>0;
 const buy=()=>open(`购买${w.name}`,'petWisdomBuy',{quantity:Math.min(3,most),expectedPrice:w.price},[{key:'quantity',label:`买几颗（最多 ${most} 颗）`,type:'number',min:1,max:most,step:1}],
  x=>({quantity:Number(x.quantity),expectedPrice:x.expectedPrice}),
  `${w.name} ${count(w.price)} 灵兽币一颗，买来存在储物戒里。在灵宠的「技能」里用：修炼技能（Lv.n 升一级用 n 颗）、学秘术（3 颗）和修炼秘术。最多存 ${w.limit} 颗。囊中现有 ${count(balance)} 灵兽币。`);
 return {room,poor,buy};
}
/** 技能页「修炼与五行」那一行里的小按钮 */
function WisdomBuyButton({wisdom:w,balance,open,busy}:{wisdom:Learning['wisdom'];balance:number;open:CardContext['open'];busy:boolean}){
 const {room,poor,buy}=wisdomBuy(w,balance,open);
 return <button type="button" className="pk-buy" disabled={busy||room<1||poor} title={room<1?`最多存 ${w.limit} 颗`:poor?'灵兽币不够':`${count(w.price)} 灵兽币一颗`}
  onClick={e=>{e.preventDefault();e.stopPropagation();buy()}}>{room<1?'已存满':poor?'灵兽币不够':'买'}</button>;
}

/** 悟道丹 in the 商店: bought and kept, like 回春丹 and 还魂丹; spent in each pet's 技能 panel. */
export function WisdomCard({data,open,busy}:{data:ClubData;open:CardContext['open'];busy:boolean}){
 const w=data.treasureShop.pets.battle?.learning?.wisdom,balance=data.treasureShop.petBalance;if(!w)return null;
 const {room,poor,buy}=wisdomBuy(w,balance,open);
 return <div className="pet-card"><ItemIcon kind="wisdom" size={36}/><div><b>{w.name}</b><small>修炼技能、学秘术 · {count(w.price)} 灵兽币一颗 · 持有 {w.held} 颗</small></div>
  <button type="button" className="secondary" disabled={busy||room<1||poor} onClick={buy}>{room<1?`最多存 ${w.limit} 颗`:poor?'灵兽币不够':'买下'}</button></div>;
}
