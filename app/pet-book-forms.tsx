'use client';
import {pearl,pearlSet} from '../lib/domain/pet-pearlcat';
import {petSpeedLabel} from '../lib/domain/pet-speed';
import {SpeedHelp} from './pet-speed';
import {crystalGuide} from '../lib/domain/pet-crystallion';
import {useCallback,useEffect,useId,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {isCrystalLion,isDesignKind,isXmasPet,isShanhaiKind,isZodiacKind,petCatalog,petHatchGames,petStageNames} from '../lib/domain/pet-catalog';
import {isMyth,mythTraits} from '../lib/domain/pet-myths';
import {battleInfo,practiceBeasts,type BattleKind} from '../lib/domain/pet-trial';
import {PetMark} from './pet-mark';
import {NatureTable,RarityBadge,RarityNote,StageStats} from './pet-rarity';
import {petTrainingMaxLevel,petMaxLevel} from '../lib/domain/pet-catalog';
import {isXiongshui,xiongshuiTraits} from '../lib/domain/pet-xiongshui';
import './pet-book-forms.css';

type Entry=(typeof petCatalog)[number];
const recastZodiac=new Set(['raindragon','cloudsheep','thundermonkey']);

const forms=['baby','adult','ascend'] as const;
/** 图鉴看数值的几个等级：刚孵出、普通培养上限、宗主能提升到的上限。 */
const bookLevels=[1,petTrainingMaxLevel,petMaxLevel] as const;
type Form=typeof forms[number];
type Preview={kind:BattleKind;initial:Form};
const ownerEgg=(kind:BattleKind)=>kind==='starDeer'||kind==='chaoling'||kind==='darkfox'||kind==='pearlcat'||isCrystalLion(kind);
type BookProps={shanhaiOn?:boolean;listed:Entry[];summary:ReactNode;describe:(pet:Entry)=>ReactNode;owned:ReadonlySet<string>};
const pages=['收藏图鉴','限定预览','山海试用'] as const;

/** 收藏和获得途径仍取自原图鉴。另两册只看造型，不把试用兽或赠予限定宠算进蛋池。 */
export default function PetBookForms({shanhaiOn,listed,summary,describe,owned}:BookProps){
 const [page,setPage]=useState(0),[preview,setPreview]=useState<Preview|null>(null);
 const limited=petCatalog.filter(c=>c.pool==='gift'&&!listed.some(p=>p.id===c.id));
 const close=useCallback(()=>setPreview(null),[]);
 const entries=page===0?listed:page===1?limited:practiceBeasts;
 const group=useId();
 return <>
  <div className="pet-book-pages" role="group" aria-label="图鉴分册">{pages.map((title,i)=>
   <button key={title} type="button" aria-pressed={page===i} onClick={()=>setPage(i)}>{title}</button>)}</div>
  <p className="pet-note" aria-live="polite">{page===0?summary:page===1?'限定灵宠不计入收藏图鉴。':shanhaiOn?'山海八兽可在演武场试用，也可从灵蛋召唤获得。':'山海八兽仅供演武场试用，不能获取，不计入收藏。'}</p>
  <RarityNote/>
  <SpeedHelp/>
  <div className="pet-book-list">
   {entries.map(c=>{
   const missing=page===0&&!owned.has(c.id);
   return <button type="button" className={'pet-card pet-book-row'+(missing?' missing':'')} key={c.id}
    aria-label={'预览'+c.label+'形态'} aria-describedby={group+c.id} aria-haspopup="dialog"
    onClick={e=>{
     const mark=(e?.target as HTMLElement|undefined)?.closest('[data-form]')?.getAttribute('data-form');
     setPreview({kind:c.id,initial:forms.find(s=>s===mark)??'baby'});
    }}>
    <span className="pet-book-forms" aria-hidden="true">{forms.map(stage=>
     <span key={stage} data-form={stage} title={petStageNames[stage]}><PetMark kind={c.id} stage={stage} size="ring"/></span>)}</span>
    <span id={group+c.id}>{page===0?describe(c):<><b>{c.label}<RarityBadge kind={c.id}/></b><small>{c.element} · {page===2?shanhaiOn?'试用／可从灵蛋召唤获得':'仅供试用':c.id==='feifei'?'仅宗主赠予':ownerEgg(c.id)?'宗主赠送灵蛋':isDesignKind(c.id)?'灵蛋召唤':isXiongshui(c.id)?'凶水首领战奖励':isXmasPet(c.id)?'圣诞首领战 · 雪晶兑换':'仅供预览'}</small></>}<small className="pet-speed">{petSpeedLabel({kind:c.id,stage:'baby'})}</small></span>
    <span className="pet-book-open" aria-hidden="true">预览</span>
   </button>;
  })}</div>
  {preview&&<FormDialog {...preview} shanhaiOn={shanhaiOn} close={close}/>}
 </>;
}

function sharedModel(kind:BattleKind,stage:Form){
 if(kind==='emberhorse')return '十二辰灵兽 · 可从灵蛋召唤获得。';
 if(isZodiacKind(kind))return stage==='adult'?'成年与幼崽同源，身形与四肢比例不同。':'十二辰灵兽 · 可从灵蛋召唤获得。';
 if(kind==='arceus')return '幼崽是悬空碑心，成年显出石甲与双手，化形时五块符碑环绕。';
 if(kind==='psyduck')return '幼崽和成年共用造型，比例和动作不同；化形后变为哥达鸭。';
 if(kind==='chaoling')return '走路时爱心会变成小挂坠，坐下后再抱回怀里。';
 if(kind==='feifei')return '仅宗主可赠予灵蛋。化形带上藏忧，进场即有尾护。';
  if(isXmasPet(kind))return '圣诞首领战「霜鹿劫礼」的灵宠，在霜鹿小铺用雪晶兑换（每人每种一颗），灵蛋召唤也能召出，宗主也可以赠送。';
  if(isXiongshui(kind))return '首领战「凶水 · 九婴」的奖励，灵蛋召唤也能召出，宗主也可以赠送。'+xiongshuiTraits[kind].split('：')[0]+'等被动见技能页。';
 if(kind==='pearlcat'){
  const moves=['双珠戏浪两段各 ×'+pearl.twins];
  if(stage!=='baby')moves.push('抱珠护身直击减伤 '+pearl.wall*100+'%');
  if(stage==='ascend')moves.push('碎月潮 ×'+pearl.tide+'，半血及以下 ×'+pearl.low.toFixed(2));
  return '斗法基础：'+moves.join('；')+'。化形解锁珠影回爪，每段直击受伤后有 40% 机会立即反击。'+(stage==='ascend'?pearlSet:'');
 }
 if(isCrystalLion(kind))return '仅宗主可赠予灵蛋。'+crystalGuide(stage);
 if(kind==='darkfox')return '仅宗主可赠予灵蛋。可在演武场试用，化形后习得九尾折影。';
 if(kind==='starDeer')return '三个阶段保留同一只鹿的原形，随成长逐步变大。';
 if(kind==='puni')return '三个阶段共用原形，体型、材质和光环随成长变化。';
 if(isDesignKind(kind)&&isMyth(kind))return '灵蛋召唤可召出，宗主也能赠予灵蛋。被动「'+mythTraits[kind].name+'」：'+mythTraits[kind].effect;
}

/** 只接受名录种类和阶段。没有玩家数据、照顾队列、练习次数或升阶入口。 */
function FormDialog({kind,initial,shanhaiOn,close}:Preview&{shanhaiOn?:boolean;close:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),frame=useRef<HTMLIFrameElement>(null);
 const [stage,setStage]=useState(initial),[ready,setReady]=useState(false),[failure,setFailure]=useState('');
 const [level,setLevel]=useState<number>(petTrainingMaxLevel);
 const [model,setModel]=useState<{id:string;note:string}|null>(null);
 const [faceDetail,setFaceDetail]=useState(false);
 const pair=kind==='jinwu'||kind==='jiuying';
 const feifei=kind==='feifei',zodiac=isZodiacKind(kind);
 const chaoling=kind==='chaoling',label=battleInfo(kind)!.label,title=useId(),group=useId();
 const id='book-'+kind+'-'+stage,shown=!failure&&model?.id===id;
 const source='/lingchong/stage.html?book=1'+(pair?'&regalia=20261216sun1':kind==='roselion'?'&roselion=20261216rose1':kind==='crystallion'?'&crystallion=20261215lion1':kind==='pearlcat'?'&pearlcat=20261215pearl4':kind==='darkfox'?'&darkfox=20261214ink2':chaoling?'&chaoling=20261215hug1':feifei?'&pet=feifei':zodiac?(recastZodiac.has(kind)?'&zodiac=20261216r3':'&zodiac=20261216z1'):isShanhaiKind(kind)?'&trial='+kind:'');
 useLayoutEffect(()=>{
  const box=dialog.current;if(!box)return;
  const opener=document.activeElement;
  box.showModal();
  return ()=>{box.close();if(opener instanceof HTMLElement)opener.focus({preventScroll:true})};
 },[]);
 useLayoutEffect(()=>{
  const receive=(e:MessageEvent)=>{
   if(!frame.current||e.origin!==location.origin||e.source!==frame.current.contentWindow)return;
   const msg=e.data;
   if(msg?.type==='lc:ready')setReady(true);
   if(msg?.type==='lc:bookShown'&&msg.id===id)setModel({id,note:typeof msg.note==='string'?msg.note:''});
   if(msg?.type==='lc:nowebgl')setFailure('此设备不支持 3D，已显示形态图。');
   if(msg?.type==='lc:unavailable'&&(!msg.id||msg.id===id))setFailure('模型暂未加载，已显示形态图。');
   if(msg?.type==='lc:bookClose')close();
  };
  addEventListener('message',receive);
  return ()=>removeEventListener('message',receive);
 },[id,close]);
 useEffect(()=>{
  if(!ready||failure)return;
  frame.current?.contentWindow?.postMessage({type:'lc:state',visitor:true,pet:{
   id,kind,stage,name:label,hatch:petHatchGames,inNest:false,canHatch:false,care:{}
  }},location.origin);
 },[ready,failure,id,kind,stage,label]);
 useEffect(()=>{
  if(kind!=='pearlcat'||!shown)return;
  frame.current?.contentWindow?.postMessage({type:'lc:bookMotion',id,action:faceDetail?'face':'full'},location.origin);
 },[kind,shown,id,faceDetail]);
 useEffect(()=>{
  if(shown||failure)return;
  const timer=setTimeout(()=>setFailure('模型加载超时，已显示形态图。'),15000);
  return ()=>clearTimeout(timer);
 },[id,shown,failure]);
 return <dialog className="pet-form-dialog" aria-labelledby={title} ref={dialog} onCancel={e=>{e.preventDefault();close()}}
  onClick={e=>{if(e.target===e.currentTarget)close()}}>
  <div className="pet-form-inner">
   <header><div><small>{isShanhaiKind(kind)?shanhaiOn?'山海试用 · 灵蛋召唤可获取':'山海试用 · 不可获取':feifei?'限定灵宠 · 仅宗主赠予':ownerEgg(kind)?'限定灵宠 · 宗主赠送灵蛋':zodiac?'十二辰灵兽 · 灵蛋召唤':isDesignKind(kind)?'异兽灵宠 · 灵蛋召唤':isXiongshui(kind)?'凶水首领战奖励 · 灵蛋召唤':isXmasPet(kind)?'圣诞雪晶兑换 · 灵蛋召唤':'灵宠图鉴 · 形态预览'}</small><h3><span id={title}>{label}</span><RarityBadge kind={kind}/><small className="pet-speed">{petSpeedLabel({kind,stage})}</small></h3></div>
    <button className="pet-form-close" style={isCrystalLion(kind)||kind==='pearlcat'?{flex:'none',whiteSpace:'nowrap'}:undefined} type="button" onClick={close} aria-label="关闭形态预览">关闭</button></header>
   <div className="pet-form-scene" aria-busy={!shown&&!failure}>
    {!failure&&<iframe ref={frame} src={kind==='emberhorse'?source+'&horse=20261216fire1':source} data-pet-kind={kind} title={label+' · '+petStageNames[stage]+'造型'} />}
    {!shown&&<div className="pet-form-poster"><PetMark kind={kind} stage={stage} size="entry"/>
     <span role="status">{failure||'正在加载造型…'}</span>
     {failure&&<button type="button" onClick={()=>{setReady(false);setFailure('')}}>重试 3D</button>}</div>}
   </div>
   <div className="pet-form-switch" role="radiogroup" aria-label="选择形态">
    {forms.map(form=><label key={form}>
     <input type="radio" name={group} value={form} checked={form===stage} onChange={()=>{setModel(null);setStage(form)}}/>
     <span><PetMark kind={kind} stage={form} size="ring"/>{petStageNames[form]}</span>
    </label>)}
   </div>
   {(zodiac||pair||chaoling||feifei||kind==='darkfox'||kind==='pearlcat'||isCrystalLion(kind))&&<div className="pet-chaoling-actions" role="group" aria-label="动作鉴赏">
    {(zodiac?[['walk','踏步'],['look','顾盼'],['signature','招牌动作'],['idle','收势']]:
      kind==='jinwu'?[['soar','振翅'],['preen','理羽'],['corona','唤日']]:
      kind==='jiuying'?[['patrol','探首'],['duet','水火相和'],['coil','摆尾']]:
      isCrystalLion(kind)?[['walk','踱步'],['roar','低吼'],['wings','展翼']]:
      kind==='pearlcat'?[['paw','抬爪'],['steps','轻步']]:kind==='darkfox'?[['fan',stage==='baby'?'摇尾':stage==='adult'?'舒尾':'展尾'],['bloom','踏花']]:
      feifei?[['walk','漫步'],['run','奔跑'],['jump','跳跃'],['crawl','爬行'],['sit','坐下'],['stand','起身']]:
      [['walk','走几步'],['probe','探头'],['shake','抖抖水'],['hug','抱紧爱心'],['wave','挥挥爪'],['doze','打个盹']]).map(([action,name])=>
     <button key={action} type="button" disabled={!shown} onClick={()=>{
      frame.current?.contentWindow?.postMessage({type:'lc:bookMotion',id,action},location.origin);
     }}>{kind==='emberhorse'&&action==='signature'?(stage==='baby'?'试蹄':stage==='adult'?'扬蹄':'焰踏'):name}</button>)}
    {kind==='pearlcat'&&<button type="button" disabled={!shown} onClick={()=>setFaceDetail(v=>!v)}>
     {faceDetail?'看全身':'看脸饰'}
    </button>}
   </div>}
   <div className="pet-form-numbers">
    <div className="pet-stage-levels" role="group" aria-label="看哪一级的数值"><small>各阶段数值</small>{bookLevels.map(l=>
     <button key={l} type="button" aria-pressed={l===level} onClick={()=>setLevel(l)}>Lv.{l}</button>)}</div>
    <StageStats kind={kind} level={level} stage={stage}/>
    <details className="pet-nature-preview"><summary>性格一览 · 每个性格的几率</summary><NatureTable/></details>
   </div>
   <div className="pet-form-caption" aria-live="polite">
    {shown&&model.note&&<p>{model.note}</p>}
    <small>{sharedModel(kind,stage)||'仅供预览，不影响实际成长。'}{shown?' 拖动可旋转。':''}</small>
   </div>
  </div>
 </dialog>;
}
