'use client';
import type {ClubData} from '../lib/contracts/club';
import type {CardContext} from './match-card';
import {feifeiTrait,feifeiTactic} from '../lib/domain/pet-feifei';
import {ItemIcon} from './pet-items';
import {PlateGuide} from './pet-plates';
import {strideNote,rewardNote} from '../lib/client/pet-battle-share';
import {atlasDefaults,skinDefaults,editKey,crafted} from '../lib/domain/pet-design';
import type {PetKind} from '../lib/domain/pet-catalog';
import {isScroll,doubleProtection,scrollConflict} from '../lib/domain/pet-practice-books';
import {snapshotSkills,baseMissChance,moveElement,adjustSkill,artInfo,hasPuniSeal,puniPassivesAt,skillEffectId,artEffect,artSlots,artsFor,elementOf,isArt,loadoutSize,skillGrowth,skillGrowthOf,skillLevelNote,skillMaxLevel,skillsAt,wisdomCost,type FightStage,type SkillId} from '../lib/domain/pet-battle-rules';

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
const elTag=(e?:string)=><small className="pb-el">{e&&e!=='通用'?e+'系':'无属性'}</small>;
export function PetSkillPanel({pet,learning,open,busy}:{pet:Pet;learning:Learning|undefined;open:CardContext['open'];busy:boolean}){
 if(pet.stage==='egg')return null;
 const stage=pet.stage as FightStage,mine=learning?.pets[pet.id],held=learning?.wisdom.held??0,pill=learning?.wisdom.name??'悟道丹';
 const studio=learning?.studio,atlas=studio?.atlas??atlasDefaults,skin=studio?.skin??skinDefaults;
 const kind=pet.kind as PetKind,fighter={kind,stage};
 const now=skillsAt(kind,stage),all=skillsAt(kind,'ascend'),slots=artSlots[stage],arts=artsFor(kind,studio,{learned:mine?.arts});
 // 锁定招式按解锁后预览，已解锁的用本阶段的机制。调校范围与实战快照相同。
 const native=snapshotSkills(kind,'ascend',[],studio);
 const known=mine?.arts??[],equipped=mine?.carried??mine?.equipped??[];
 const up=(id:SkillId,name:string,cost:number,lv:number,what:string)=>open(`修炼${name}`,'petSkillUp',{petId:pet.id,skill:id},[],x=>({petId:x.petId,skill:x.skill}),
  `用 ${cost} 颗${pill}，把${name}从 Lv.${lv} 修炼到 Lv.${lv+1}：${what}。储物戒里有 ${held} 颗。`);
 const button=(cost:number,label:string,onClick:()=>void,off=false)=><button type="button" className="secondary" disabled={busy||off||!learning||held<cost} onClick={onClick}>{held<cost?`${label} · 要 ${cost} 颗（有 ${held}）`:`${label} · ${cost} 颗`}</button>;
 return <section className="pk-skills" aria-label="技能与秘术">
  <Loadout pet={pet} stage={stage} mine={mine} open={open} busy={busy}/>
  {pet.kind==='arceus'&&<PlateGuide stage={stage} moves={mine?.carried} studio={studio}/>}
  {pet.kind==='feifei'&&<div aria-label="忘忧朏朏的尾护和忧值"><h4>寄忧 · 被动</h4>
   <p className="pet-note">{feifeiTrait}</p>
   <p className="pet-note">{feifeiTactic}</p></div>}
  {pet.kind==='baize'&&<div aria-label="白泽图与洞悉万物"><h4>白泽图 · 被动</h4>
   <p className="pet-note">化形时开场自带 {atlas.opening} 层。每招造成直接伤害积 1 层，最多 2 层。每层使受到的直接伤害减少 {atlas.ward}%。秘术能积图、留图。</p>
   <p className="pet-note"><b>破妄</b>　满图后，本命招式命中时消耗 2 层，伤害提高 {atlas.burst}%，忽略 {atlas.pierce}% 防御。{!native?.siphon?.replace&&native?.siphon?.drain!==0&&'可用万象天诛收尾，也可用归元印吸血。'}</p>
   {atlas.observe&&<p className="pet-note"><b>观微</b>　整招被免疫时，白泽图蓄满，回复气血上限的 {atlas.immuneHeal}%，本招冷却清零。普通失手不触发。</p>}
   <p className="pet-note"><b>洞悉万物</b>　攻击看穿对方的技能闪避，但仍按五行克制结算；每一击依然有 {Math.round(baseMissChance()*100)}% 几率失手。</p></div>}
  {pet.kind==='axolotl'&&<p className="pet-note"><b>透明</b>　{skin.threshold?'成年起，气血首次低于 '+skin.threshold+'% 时透明两回合，每回合回复气血上限的 '+skin.heal+'%。':'已停用'}</p>}
  {pet.kind==='puni'&&<div aria-label="七道被动魂印"><h4>七道魂印 · 被动</h4><p className="pet-note">随成长自动解锁、自动触发，不占四个主动技能位，不消耗悟道丹。以下为本站回合机制的适配效果。</p>
   <ul className="pb-skills">{puniPassivesAt().map(s=>{const active=hasPuniSeal({kind:'puni',stage},s.id);return <li key={s.id} className={active?'':'locked'}><b>{s.name}魂印</b>{s.effect}{!active?`（${s.stage==='adult'?'成年':'化形'}解锁）`:' · 已觉醒'}</li>})}</ul></div>}
  <details className="pet-note"><summary>斗法结算 · 以大欺小</summary>看灵宠的亲密等级，不看招式等级，不降低招式伤害。{strideNote}{rewardNote}</details>
  <p className="pet-note">五行克制按出手那一招的属性算：普通攻击和通用秘术无属性，不克也不被克；秘术按秘术自己的属性；阿尔宙斯的本命招式是全系，举起石板后跟石板。</p>
  <p className="pet-note">储物戒里有 {held} 颗{pill}（商店里买）。技能最高 Lv.{skillMaxLevel}。{studio&&'已调校的数值按技能等级显示，不再叠加默认成长。'}{pet.kind==='feifei'?<>本命招式每级伤害 +{pct1(skillGrowthOf('feifei').dmg)}%，尾护上限和解忧的回复比例保持不变。</>:pet.kind==='baize'?'本命招式每升一级，伤害增加 10%，吸血比例保持不变。':<>每级伤害和回复 +{pct1(skillGrowthOf(pet.kind as never).dmg)}%，只防守的招式每级另回复 {pct1(skillGrowth.guardHeal*skillGrowthOf(pet.kind as never).dmg/skillGrowth.step)}% 气血（每种灵宠按平衡调过）。</>}</p>
  <ul className="pb-skills">{all.map(preview=>{const current=now.find(x=>x.id===preview.id),s=current??preview,open_=!!current,lv=lvOf(mine?.skills,s.id),max=lv>=skillMaxLevel,passive=skillEffectId(s.id)==='rebirth',rule=native?.[s.id],note=rule?'':skillLevelNote(lv,s.id,s.cd,pet.kind as never),cost=wisdomCost.up(lv);
   return <li key={s.id} className={open_?'':'locked'}><b>{s.name}{open_&&!passive?` Lv.${lv}`:''}</b>{!passive&&elTag(arceusAll(pet.kind,moveElement({kind:pet.kind as never,stage},s.id)))}{adjustSkill(s,rule,lv,fighter).effect}{note?`（${note}）`:''}{!open_?`（${skillsAt(pet.kind as never,'adult').some(x=>x.id===s.id)?'成年':'化形'}解锁）`:''}
    {open_&&!passive&&!max&&<div className="pet-actions">{button(cost,`修炼到 Lv.${lv+1}`,()=>up(s.id,s.name,cost,lv,rule?adjustSkill(s,rule,lv+1,fighter).effect:skillLevelNote(lv+1,s.id,s.cd,pet.kind as never)))}</div>}
    {open_&&!passive&&max&&<small className="pk-max">已满级</small>}</li>})}</ul>
  <h4>秘术 <small>{slots?`${elementOf(pet.kind as never)}系和通用的可以学，${stage==='adult'?'成年最多带 1 个':'化形最多带 2 个'}，算在四个携带技能里`:'成年以后才能学'}</small></h4>
  <details className="pet-note"><summary>九卷秘术 · 如何配招</summary>
   <p>从学习到满级共 17 颗悟道丹。学会后在「换技能」里携带，下一场斗法或约战生效，也可先去演武免费试招。</p>
   <p>{scrollConflict}。重击压回响，御势接重击，伏印的回响绕过御势。换宠、倒下或重生会解除伏印。</p>
   <p>首领战和落羽潭自动用本命补位，不改变已选技能。</p>
  </details>
  <ul className="pb-skills">{arts.map(id=>{const art=artInfo(id,studio)!,rule=isScroll(id)?undefined:crafted(id)?studio?.arts[id]:studio?.edits[editKey('art',id)];
   const effectAt=(n:number)=>adjustSkill({id,name:art.name,cd:('cd' in art?art.cd:art.cool??4),effect:artEffect(id,n,undefined,kind,stage)??''},rule,n,fighter).effect;
   const learnt=known.includes(id),lv=lvOf(mine?.skills,id),on=equipped.includes(id);
   const learn=()=>open(`学秘术：${art.name}`,'petArtLearn',{petId:pet.id,art:id},[],x=>({petId:x.petId,art:x.art}),`用 ${wisdomCost.learn} 颗${pill}学会${art.name}（Lv.1：${effectAt(1)}；修炼到 Lv.5：${effectAt(5)}）。储物戒里有 ${held} 颗。`);
   const upArt=()=>up(id,art.name,wisdomCost.artUp(lv),lv,effectAt(lv+1));
   return <li key={id} className={learnt?'':'locked'} data-scroll={isScroll(id)?'nine':undefined}>
    <div className="pk-art-title"><b>{art.name}{crafted(id)?' · 自制':''}{learnt?` Lv.${lv}`:''}</b>{elTag(art.element)}
     {isScroll(id)&&<small>九卷 · 冷却 4</small>}{learnt&&slots?<small>{on?'带着':'没带'}</small>:null}</div>
    {pet.kind==='zhulong'&&art.element==='火'&&<small>改系前已学 · 可继续使用</small>}
    {effectAt(learnt?lv:1)}
    {!learnt&&(isScroll(id)?<details><summary>满级效果</summary>{effectAt(skillMaxLevel)}</details>:`（满级：${effectAt(skillMaxLevel)}）`)}
    <div className="pet-actions">
     {!learnt&&slots>0&&button(wisdomCost.learn,'学习',learn)}
     {learnt&&lv<skillMaxLevel&&button(wisdomCost.artUp(lv),`修炼到 Lv.${lv+1}`,upArt)}
     {learnt&&lv>=skillMaxLevel&&<small className="pk-max">已满级</small>}
     {learnt&&stage==='adult'&&!on&&<button type="button" className="ghost" disabled={busy} onClick={()=>open(`带上${art.name}`,'petArtEquip',{petId:pet.id,art:id},[],x=>({petId:x.petId,art:x.art}),`成年的灵宠只能带一个秘术进斗法和约战，算在四个携带技能里。换成${art.name}，修炼的等级都保留。`)}>换成这个</button>}
    </div></li>})}</ul>
 </section>;
}

/** 携带技能 (rules v20; v25: 普通攻击 can be swapped out too): at most four moves into 斗法 and 约战, picked by 换技能. */
function Loadout({pet,stage,mine,open,busy}:{pet:Pet;stage:FightStage;mine:NonNullable<Learning>['pets'][string]|undefined;open:CardContext['open'];busy:boolean}){
 const carried=mine?.carried,choices=mine?.choices??[];if(!carried?.length)return null;
 const names=new Map<string,string>([...skillsAt(pet.kind as never,stage).map(s=>[s.id,s.name] as [string,string]),...choices.map(c=>[c.id,c.name] as [string,string])]);
 const rest=Math.min(loadoutSize,choices.length),slots=artSlots[stage];
 const swap=()=>open('换技能','petLoadout',{petId:pet.id,moves:carried},[{key:'moves',label:`带哪 ${rest} 个（普通攻击也可以不带）`,type:'checklist',options:choices.map(c=>[c.id,c.name+(isArt(c.id)?'（秘术）':'')])}],
  x=>{const moves=(x.moves as string[]|undefined)??[];
   if(!moves.length)throw new Error('至少选一个');if(moves.length>loadoutSize)throw new Error(`最多选 ${loadoutSize} 个`);
   if(moves.filter(m=>isArt(m)).length>slots)throw new Error(`${stage==='adult'?'成年':'现在'}最多带 ${slots} 个秘术`);
   if(doubleProtection(moves))throw new Error(scrollConflict);
   return {petId:x.petId,moves}},
  `每只灵宠斗法和约战最多带 ${loadoutSize} 个技能，自己选，普通攻击也可以换掉；四个都在冷却时，它会本能地普通攻击一下。选不满 ${loadoutSize} 个的按顺序补上。${slots?`秘术也算在里面，${stage==='adult'?'成年最多带 1 个':'化形最多带 2 个'}。${stage==='ascend'?scrollConflict+'。':''}`:''}换技能不花悟道丹，修炼的等级都保留，下一场起生效。`);
 return <div className="pk-loadout"><p className="pet-note"><b>携带技能 {carried.length}/{loadoutSize}</b>：{carried.map(id=>names.get(id)??id).join('、')}</p>
  {choices.length>loadoutSize&&<div className="pet-actions"><button type="button" className="secondary" disabled={busy} onClick={swap}>换技能</button></div>}</div>;
}

/** 悟道丹 in the 商店: bought and kept, like 回春丹 and 还魂丹; spent in each pet's 技能 panel. */
export function WisdomCard({data,open,busy}:{data:ClubData;open:CardContext['open'];busy:boolean}){
 const w=data.treasureShop.pets.battle?.learning?.wisdom,balance=data.treasureShop.balance;if(!w)return null;
 const room=Math.max(0,w.limit-w.held),most=Math.min(room,20,Math.floor(balance/w.price)),poor=most<1&&room>0;
 const buy=()=>open(`购买${w.name}`,'petWisdomBuy',{quantity:Math.min(3,most),expectedPrice:w.price},[{key:'quantity',label:`买几颗（最多 ${most} 颗）`,type:'number',min:1,max:most,step:1}],
  x=>({quantity:Number(x.quantity),expectedPrice:x.expectedPrice}),
  `${w.name} ${count(w.price)} 羽币一颗，买来存在储物戒里。在灵宠的「技能」里用：修炼技能（Lv.n 升一级用 n 颗）、学秘术（3 颗）和修炼秘术。最多存 ${w.limit} 颗。囊中现有 ${count(balance)} 羽币。`);
 return <div className="pet-card"><ItemIcon kind="wisdom" size={36}/><div><b>{w.name}</b><small>修炼技能、学秘术 · {count(w.price)} 羽币一颗 · 持有 {w.held} 颗</small></div>
  <button type="button" className="secondary" disabled={busy||room<1||poor} onClick={buy}>{room<1?`最多存 ${w.limit} 颗`:poor?'羽币不够':'买下'}</button></div>;
}
