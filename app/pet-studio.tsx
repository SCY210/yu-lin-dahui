'use client';
import {useState} from 'react';
import {petCatalog,type PetKind} from '../lib/domain/pet-catalog';
import {isScroll} from '../lib/domain/pet-practice-books';
import {battleRulesVersion,artEffect,artIds,artPower,moveBase,moveHealShare,petArts,skillDamageFactor,skillEffectId,skillsAt,type ArtId,type Skill} from '../lib/domain/pet-battle-rules';
import {atlasDefaults,skinDefaults,artElements,describeDesign,editKey,hostile,statuses,timed,triggers,type CraftedId,type Design,type Recipe,type Studio} from '../lib/domain/pet-design';
import type {CardContext} from './match-card';
import './pet-studio.css';

type Props={tab:'native'|'new';studio?:Studio;open:CardContext['open'];busy:boolean;close:()=>void};
const templates:Record<string,Design>={
 '破阵':{replace:true,power:1.4,power5:2.2,cool:4,trigger:'hit',chance:70,status:'weak',turns:2},
 '回春':{replace:true,heal:15,heal5:30,cool:4,trigger:'low',threshold:50,chance:100,status:'guard',turns:1},
 '连击':{replace:true,power:.5,power5:.75,hits:3,drain:30,cool:4,trigger:'hit',chance:100,status:'none'}
};
const artList=artIds.filter(id=>!isScroll(id)).map(id=>({id,...petArts[id],effect:artEffect(id,1)??''}));
const rounded=(x:number|undefined)=>x===undefined?'':String(Math.round(x*10000)/10000);
type NumericKey='bonus'|'power'|'power5'|'heal'|'heal5'|'drain'|'crit'|'cool'|'hits'|'turns'|'threshold'|'chance';

export default function SkillStudio(props:Props){
 const {studio,tab,close}=props;
 const [kind,setKind]=useState<PetKind|'art'>('baize');
 const [choice,setChoice]=useState('edict');
 const [recipe,setRecipe]=useState<CraftedId|''>('');
 const making=tab==='new';
 const list=kind==='art'?artList:skillsAt(kind,'ascend');
 const passiveTab=choice==='passive'&&(kind==='baize'||kind==='axolotl');
 const move=list.find(s=>s.id===choice)??list[0];
 const existing=recipe?studio?.arts[recipe]:undefined;
 const saved=making?existing:studio?.edits[editKey(kind,move.id)];
 return <section className="skill-studio" aria-label={making?'秘术制作器':'技能调校'}>
  <header><h3>{making?'秘术制作器':'技能调校'}</h3><button type="button" className="ghost" onClick={close}>收起</button></header>
  {making?<label>秘术名录<select value={recipe} onChange={e=>setRecipe(e.target.value as CraftedId|'')}>
   <option value="">＋ 新建秘术</option>{Object.entries(studio?.arts??{}).map(([id,a])=><option key={id} value={id}>{a.name} · {a.element}{a.active?'':' · 已停用'}</option>)}
  </select></label>:<>
   <div className="studio-tabs">{(['本命技能','已有秘术'] as const).map((text,i)=><button type="button" key={text} aria-pressed={(kind==='art')===!!i} onClick={()=>{setKind(i?'art':'baize');setChoice('')}}>{text}</button>)}</div>
   <div className="studio-grid">
    {kind!=='art'&&<label>灵宠<select value={kind} onChange={e=>{setKind(e.target.value as PetKind);setChoice('')}}>
     {petCatalog.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}
    </select></label>}
    <label>招式<select value={passiveTab?'passive':move.id} onChange={e=>setChoice(e.target.value)}>
     {list.map(s=><option key={s.id} value={s.id}>{s.name}{studio?.edits[editKey(kind,s.id)]?' · 已调':''}</option>)}
     {(kind==='baize'||kind==='axolotl')&&<option value="passive">{kind==='baize'?'被动 · 白泽图与观微':'被动 · 透明'}</option>}
    </select></label>
   </div>
   {!passiveTab&&<p className="studio-help"><b>原招</b>　{move.effect} · {move.cd===99?'被动':move.cd?'冷却 '+move.cd:'无冷却'}{kind==='art'?'。原始倍率按灵宠种类浮动，调校后的数值对所有可学灵宠相同。':''}</p>}
  </>}
  {!making&&passiveTab?<PassiveEditor key={kind+studio?.revision} {...props} atlas={kind==='baize'}/>:<Editor key={[tab,kind,move.id,recipe,studio?.revision].join('/')} {...props} kind={kind} move={move} saved={saved} recipe={recipe} existing={existing}/>}
 </section>;
}
function Editor({kind,move,saved,existing,recipe,studio,tab,open,busy}:Props&{kind:PetKind|'art';move:Skill;saved?:Design;existing?:Recipe;recipe:string}){
 const making=tab==='new',basic=!making&&!move.cd,passive=!making&&skillEffectId(move.id)==='rebirth';
 const [name,setName]=useState(existing?.name??'');
 const [element,setElement]=useState<Recipe['element']>(existing?.element??'通用');
 const [active,setActive]=useState(existing?.active??true);
 const [rule,setRule]=useState<Design>(()=>{
  if(existing){
   const design:Partial<Recipe>={...existing};
   delete design.name;delete design.element;delete design.active;
   return design as Design;
  }
  return saved??(making?templates['破阵']:{replace:false});
 });
 const [error,setError]=useState('');
 const patch=(changes:Partial<Design>)=>{setRule(r=>({...r,...changes}));setError('')};
 const trigger=rule.trigger??'cast',status=rule.status??'none',rewrite=rule.replace;
 const initial=(lv:number)=>{
  if(kind==='art'){const p=artPower(move.id as ArtId,lv);return {power:p.mult,heal:p.heal}}
  const base=moveBase(move.id,{kind},battleRulesVersion);
  return {power:base===undefined?undefined:base*skillDamageFactor(lv,battleRulesVersion,kind),heal:passive?.4:moveHealShare(move.id,lv,battleRulesVersion,kind)};
 };
 const number=(field:NumericKey,text:string,placeholder='',min=0,max=100,step='any')=>
  <label>{text}<input type="number" inputMode={step==='1'?'numeric':'decimal'} value={rule[field]??''} min={min} max={max} step={step} placeholder={placeholder||'原值'} onChange={e=>patch({[field]:e.target.value===''?undefined:e.target.valueAsNumber})}/></label>;
 const data:Design={...rule};
 if(!timed(status))delete data.turns;
 if(trigger!=='low'&&trigger!=='execute')delete data.threshold;
 const revision=studio?.revision??0;
 const title=making?name.trim():(kind==='art'?'所有适用灵宠':petCatalog.find(x=>x.id===kind)?.label)+' · '+move.name;
 const save=(reset=false)=>{
  if(!reset){
   if(making&&!/^[\p{Script=Han}a-zA-Z0-9·]{2,14}$/u.test(name.trim()))return setError('取一个 2 至 14 字的秘术名，可用汉字、字母、数字和间隔号。');
   if(!rewrite&&!Object.entries(data).some(([k,v])=>k!=='replace'&&v!==undefined))return setError('先调整一项数值，再保存。');
   if(data.power5!==undefined&&(data.power===undefined||data.power5<data.power)||data.heal5!==undefined&&(data.heal===undefined||data.heal5<data.heal))return setError('先填初始值，满级值不能低于初始值。');
   if(passive&&!data.heal)return setError('复活气血须大于 0。');
   if(rewrite&&!data.power&&!data.heal&&!data.bonus&&status==='none')return setError('至少设置一种伤害、回复或状态。');
   if(rewrite&&!data.power&&(basic||(!data.bonus&&(data.drain||data.pierce||data.crit!==undefined||hostile(status)))||(data.hits??1)>1||['hit','miss','immune','crit'].includes(trigger)))return setError('这种触发或效果需要攻击倍率。');
   if(!rewrite&&data.power===0)return setError('去掉攻击请使用改写效果。');
   if(rewrite&&!data.power&&data.chance===0)return setError('这招不会生效，请调整触发几率。');
   if(making&&!data.cool)return setError('自制秘术需要设置冷却。');
  }
  if(!reset&&rewrite&&((timed(status)&&!data.turns)||((trigger==='execute'||trigger==='low')&&!data.threshold)))return setError('请补全持续回合或触发气血。');
  if(!reset&&rewrite&&(trigger==='immune'||trigger==='miss')&&(hostile(status)||data.drain))return setError('未命中时不能吸血或给对方施加状态。');
  const payload=making?{type:'create',revision,...(recipe?{id:recipe}:{}),name:name.trim(),element,active,rule:data}:
    {type:'edit',revision,kind,skill:move.id,rule:reset?null:data};
  const action=reset?'恢复原招':making?(active?'发布秘术':existing?'停用秘术':'保存为停用'):'保存调校';
  open(action,'petSkillDesign',{},[],()=>payload,`「${title}」${reset?'将恢复系统原始规则':making&&!active?'将暂停学习和携带，保留已经修炼的等级':describeDesign(data,1)+'（Lv.1）'}。对全宗新对局生效，旧战报和已开打的对局不变。`);
 };
 return <form className="studio-form" onSubmit={e=>{e.preventDefault();save()}}>
  {making&&<>
   <div className="studio-grid"><label>秘术名称<input maxLength={14} placeholder="例如 星河引" value={name} onChange={e=>setName(e.target.value)}/></label>
    <label>可学五行<select value={element} onChange={e=>setElement(e.target.value as Recipe['element'])}>{artElements.map(x=><option key={x}>{x}</option>)}</select></label></div>
   <label className="studio-check"><input type="checkbox" checked={active} onChange={e=>setActive(e.target.checked)}/>开放学习与携带</label>
   <p className="studio-help">成年起可用悟道丹学习。停用或变更五行后，已学等级保留，不符合条件的灵宠暂时不能携带。</p>
   <div className="studio-tabs">{Object.keys(templates).map(t=><button type="button" key={t} onClick={()=>{setRule(templates[t]);setError('')}}>{t}模板</button>)}</div>
  </>}
  {!making&&!passive&&<div className="studio-tabs">
   <button type="button" aria-pressed={!rewrite} onClick={()=>setRule(saved&&!saved.replace?saved:{replace:false})}>只调数值</button>
   <button type="button" aria-pressed={rewrite} onClick={()=>setRule(saved?.replace?saved:{replace:true,power:initial(1).power??0,power5:initial(5).power,heal:initial(1).heal?Math.round(initial(1).heal!*100):undefined,trigger:'cast',status:'none',chance:100})}>改写效果</button>
  </div>}
  <p className="studio-help">{passive?'首次倒下时自动触发，原始回复 40%。':rewrite?'以以下设置替换招式原有效果，灵宠自身被动仍生效。':'留空沿用原值，原招特殊机制保留。'}{!passive&&'已填写的初始值到满级值均匀成长，满级留空则各级相同。'}</p>
  <div className="studio-grid">
   {!passive&&<>{number('power','初始倍率 ×',rewrite?'0':rounded(initial(1).power),0,8)}
    {number('power5','满级倍率 ×',rule.power!==undefined?'同初始':rewrite?'0':rounded(initial(5).power),0,8)}</>}
   {number('heal',passive?'复活气血 %':'初始回复 %',rewrite?'0':rounded((initial(1).heal??0)*100),passive?1:0)}
   {!passive&&<>{number('heal5','满级回复 %',rule.heal!==undefined?'同初始':rewrite?'0':rounded((initial(5).heal??0)*100))}
    {number('drain','伤害吸血 %',rewrite?'0':'')}{number('crit','基础会心 %')}
    {!basic&&number('cool','冷却回合',String(move.cd),making?1:0,12,'1')}
    {rewrite&&number('hits','攻击段数','1',1,5,'1')}</>}
  </div>
  {rewrite&&<>
   <label className="studio-check"><input type="checkbox" checked={!!rule.pierce} onChange={e=>patch({pierce:e.target.checked})}/>无视防御</label>
   <h4>附加效果与触发</h4>
   <div className="studio-grid">
    <label>附加状态<select value={status} onChange={e=>patch({status:e.target.value as Design['status'],turns:1})}>{Object.entries(statuses).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    {timed(status)&&number('turns','持续回合','1',1,5,'1')}
    <label>触发条件<select value={trigger} onChange={e=>patch({trigger:e.target.value as Design['trigger'],threshold:50})}>{Object.entries(triggers).filter(([id])=>id!=='full'||!making&&kind==='baize').map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    {(trigger==='low'||trigger==='execute')&&number('threshold','气血门槛 %','50',1)}
    {number('chance','触发概率 %','100')}
    {number('bonus','追加一击 ×','0',0,8)}
   </div>
   <p className="studio-help">每招判定一次，条件控制追加一击、回复、吸血和附加状态。气血按出招前计算，攻击本身照常结算。对手受到的异常需命中。</p>
  </>}
  <div className="studio-preview" aria-live="polite">
   <h4>{title||'新秘术'} · 预览</h4>
   {(passive?[1]:[1,5]).map(lv=><div key={lv}><b>{passive?'被动':'Lv.'+lv}</b><span>{describeDesign(data,lv)||'沿用原招'}</span></div>)}
  </div>
  {error&&<p role="alert">{error}</p>}
  <div className="pet-actions">
   <button type="submit" className="primary" disabled={busy}>{making?active?'发布秘术':existing?'停用秘术':'保存为停用':'保存调校'}</button>
   {!making&&saved&&<button type="button" className="ghost" disabled={busy} onClick={()=>save(true)}>恢复原招</button>}
  </div>
 </form>;
}

function PassiveEditor({atlas,studio,busy,open}:Props&{atlas:boolean}){
 const [book,setBook]=useState(studio?.atlas??atlasDefaults);
 const [skin,setSkin]=useState(studio?.skin??skinDefaults);
 const type=atlas?'atlas':'skin',caption=atlas?'白泽图与观微':'樱冠六角 · 透明';
 const preview=atlas?
  `化形开场 ${book.opening} 层，每层减伤 ${book.ward}%。满图伤害提高 ${book.burst}%，忽略 ${book.pierce}% 防御。${book.observe?'整招被免疫时满图，回复 '+book.immuneHeal+'% 气血并清除本招冷却。':'观微停用。'}`:
  skin.threshold?`成年起，每战一次。斗法中直击触及 ${skin.threshold}% 时锁血，连击余段免伤。透明两回合，每回合回复 ${skin.heal}%。`:'透明停用。';
 const save=(reset:boolean)=>open(reset?'恢复被动':'保存被动','petSkillDesign',{},[],()=>({type,revision:studio?.revision??0,values:reset?null:atlas?book:skin}),
  caption+' · '+(reset?'恢复系统原始规则。':preview)+'全宗新对局生效。');
 const field=(title:string,value:number,set:(n:number)=>void,max=100)=><label>{title}<input type="number" min="0" max={max} required value={Number.isNaN(value)?'':value} onChange={e=>set(e.target.valueAsNumber)}/></label>;
 return <form className="studio-form" onSubmit={e=>{e.preventDefault();save(false)}}>
  <h4>{caption}</h4>
  <div className="studio-grid">{atlas?<>
   {field('化形开场层数',book.opening,opening=>setBook({...book,opening}),2)}
   {field('每层减伤 %',book.ward,ward=>setBook({...book,ward}),40)}
   {field('破妄增伤 %',book.burst,burst=>setBook({...book,burst}),200)}
   {field('忽略防御 %',book.pierce,pierce=>setBook({...book,pierce}))}
   {field('观微回血 %',book.immuneHeal,immuneHeal=>setBook({...book,immuneHeal}))}
   <label className="studio-check"><input type="checkbox" checked={book.observe} onChange={e=>setBook({...book,observe:e.target.checked})}/>免疫时触发观微</label>
  </>:<>
   {field('触发血线 %',skin.threshold,threshold=>setSkin({...skin,threshold}))}
   {field('每回合回复 %',skin.heal,heal=>setSkin({...skin,heal}))}
  </>}</div>
  <div className="studio-preview" aria-live="polite">{preview}</div>
  <div className="pet-actions"><button type="submit" className="primary" disabled={busy}>保存被动</button>
   {studio?.[type]&&<button type="button" className="ghost" disabled={busy} onClick={()=>save(true)}>恢复被动</button>}</div>
 </form>;
}
