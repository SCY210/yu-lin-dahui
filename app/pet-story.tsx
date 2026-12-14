'use client';
import {PetPlaybook} from './pet-playbook';
import {PetMark} from './pet-mark';
import {StoryLine,StoryScenery,StorySpeaker} from './pet-story-illustration';
import {saveStoryReading,storyPages,storyReadingIndex} from './pet-story-reader';
import {lazy,Suspense,useEffect,useRef,useState,type KeyboardEvent} from 'react';
import type {StoryView,StoryInput} from '../lib/domain/pet-story';
import './pet-story.css';

const chapters=['两面负碑','羽印错账','记分者密室','风从空位来','断桥两端','不记胜负的一局'];
type LegacyView=StoryView&{claimRemaining?:number;alreadyPaid?:boolean;legacyConflict?:boolean};
type Action=StoryInput extends infer T?T extends StoryInput?Omit<T,'rev'>:never:never;
async function request(command?:StoryInput,signal?:AbortSignal):Promise<LegacyView>{
 const r=await fetch('/api/pet-story',{cache:'no-store',signal,...(command?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)}:{})});
 const data=await r.json() as LegacyView & {error?:string};if(!r.ok)throw Error(data.error??'暂时无法读取剧情，请重试');
 return data;
}
const local=()=>{try{return window.localStorage}catch{return undefined}};
const OpeningPreview=lazy(()=>import('./pet-story-opening-preview'));
const NamefallVolume=lazy(()=>import('./pet-story-namefall'));
type StoryMode='volume'|'preview'|'legacy';
export function PetStory({actor,onExitNamefall}:{actor?:string;onExitNamefall?:()=>void}={}){
 const [mode,go]=useState<StoryMode>(()=>onExitNamefall?'volume':'legacy');
 const original=()=>go('legacy'),volume=()=>go('volume');
 if(mode==='legacy')return <StoryGame key={actor} actor={actor}
  tryOpening={()=>go(onExitNamefall?'volume':'preview')} returning={!!onExitNamefall}/>;
 return <Suspense fallback={<p role="status">正在点亮潭灯…</p>}>
  {mode==='volume'?<NamefallVolume key={actor} actor={actor} onPreview={()=>go('preview')} onLegacy={original}/>:
   <OpeningPreview exit={onExitNamefall??original} fromHub={!!onExitNamefall}
    openOriginal={onExitNamefall?original:undefined} openVolume={onExitNamefall?volume:undefined}/>}
 </Suspense>;
}
function StoryGame({actor,tryOpening,returning}:{actor?:string;tryOpening:()=>void;returning:boolean}){
 const [s,set]=useState<LegacyView|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[shown,setShown]=useState(false);
 const [reading,read]=useState<{node:string;index:number}>({node:'',index:0});
 const pending=useRef(false),heading=useRef<HTMLHeadingElement>(null),stage=useRef<HTMLElement>(null),text=useRef<HTMLDivElement>(null);
 const previous=useRef<string|undefined>(undefined),alive=useRef(true);
 const pages=s?storyPages(s.node,s.lines):[];
 const final=Math.max(0,pages.length-1),index=reading.node===s?.node?Math.min(reading.index,final):0;
 const fight=!!s?.battle,choices=index===final||!!s?.last||fight;
 const page=pages[index];
 const remaining=s?.claimRemaining??(s?.claimed?0:s?.reward??0);
 const node=s?.node;
 function show(view:LegacyView,resume:boolean){
  if(!alive.current)return;
  const end=Math.max(0,storyPages(view.node,view.lines).length-1);
  // 旧存档没有读到第几句的记录，恢复到可继续的本场末页；新的一幕从头读。
  const restored=resume?storyReadingIndex(local(),actor,view.node,end,view.rev>0?end:0):0;
  read(old=>old.node===view.node?old:{node:view.node,index:restored});set(view);
 }
 const load=()=>{setError('');void request().then(v=>show(v,true),e=>{if(alive.current)setError(String(e.message??e))})};
 useEffect(()=>{
  alive.current=true;
  const a=new AbortController();
  request(undefined,a.signal).then(v=>{if(!a.signal.aborted)show(v,true)},e=>{if(!a.signal.aborted)setError(String(e.message??e))});
  return()=>{alive.current=false;a.abort()};
 // 账号切换会换 key 并重建组件。
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 useEffect(()=>{
  if(!node)return;
  if(previous.current&&previous.current!==node){heading.current?.focus({preventScroll:true});stage.current?.scrollIntoView({block:'nearest'})}
  previous.current=node;
 },[node]);
 useEffect(()=>{if(text.current)text.current.scrollTop=0},[node,index]);
 useEffect(()=>{
  if(node&&reading.node===node)saveStoryReading(local(),actor,node,index);
 },[actor,index,node,reading.node]);
 function flip(delta:number){
  if(!s||fight||busy)return;
  const to=Math.max(0,Math.min(index+delta,final));
  if(to===index)return;
  read({node:s.node,index:to});
 }
 function keyboard(e:KeyboardEvent<HTMLElement>){
  if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||fight||busy||!(e.target instanceof HTMLElement))return;
  if(e.target.closest('button,input,textarea,select,summary,a,details,[contenteditable=true]'))return;
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
   e.preventDefault();flip(e.key==='ArrowRight'?1:-1);
  }
  if((e.key==='Enter'||e.key===' ')&&index<final){e.preventDefault();flip(1)}
 }
 async function act(cmd:Action){
  if(!s||pending.current)return;
  pending.current=true;setBusy(true);setError('');setShown(false);
  try{show(await request({...cmd,rev:s.rev} as StoryInput),false)}
  catch(e){if(alive.current)setError(e instanceof Error?e.message:'操作没有完成，请重试')}
  finally{pending.current=false;if(alive.current)setBusy(false)}
 }
 return <section className="pet-story" aria-label="灵宠剧情">
  <header><span className="story-kicker">落羽潭 · 第一卷</span><h2>没写完的第一场</h2><p>六章故事 · 自动存档 · 免费借宠</p></header>
  {error&&<p role="alert" className="story-error">{error} <button type="button" className="ghost" disabled={busy} onClick={load}>同步存档</button></p>}
  {!s&&!error&&<p role="status">正在翻开旧记分簿…</p>}
  {s&&<>
   <details className="story-chapters"><summary>第 {s.chapter} / {chapters.length} 章 <span>{chapters[s.chapter-1]}</span></summary>
    <nav aria-label="章节进度"><ol>{chapters.map((name,i)=><li key={name} aria-current={s.chapter===i+1?'step':undefined} className={s.chapter===i+1?'active':s.chapter>i+1?'passed':''}><span>{i+1}</span> {name}</li>)}</ol></nav>
   </details>
   <article ref={stage} className={`story-novel${fight?' story-novel-fight':''}`} aria-busy={busy} onKeyDown={keyboard}>
    <div className="story-frame"><StoryScenery s={s} speaker={fight?undefined:page?.speaker}/></div>
    <div className="story-script">
     <header className="story-script-top">
      <h3 ref={heading} tabIndex={-1}>{s.title}</h3>
      <span>{fight?'借宠战斗':choices?(s.canBegin?'战前':s.options.length?'作出选择':'本幕末页'):'剧情阅读'}</span>
     </header>
     {!fight&&page&&<>
      <div className="story-vn-text" ref={text} tabIndex={0} role="region" aria-label="当前对白" aria-live="polite">
       {page.speaker?<StorySpeaker speaker={page.speaker}/>:<b className="story-narrator">旁白</b>}
       <p>{page.text}</p>
      </div>
      {pages.length>1&&<div className="story-page-control">
       <button type="button" className="ghost" onClick={()=>flip(-1)} disabled={index===0||busy}>上一句</button>
       <small aria-label={`第${index+1}句，共${pages.length}句`}>{index+1} / {pages.length}</small>
       <button type="button" className="primary" onClick={()=>flip(1)} disabled={index===final||busy}>下一句 <span aria-hidden="true">›</span></button>
      </div>}
     </>}
    {choices&&s.court&&<figure className="story-court" aria-label="双打残局站位">
     <figcaption>站位图：左边白羽，右边青羽</figcaption><div>{s.court.map((pos,i)=><span key={i}>{pos}</span>)}</div>
    </figure>}
    {s.hint&&<p role="status" className="story-hint">{s.hint}</p>}
    {s.last&&<p role="status" className="story-hint">{s.last.text}</p>}
    {choices&&s.clues.length>0&&<details className="story-desk"><summary>查看已记线索（{s.clues.length}）</summary><ul>{s.clues.map(x=><li key={x}>{x}</li>)}</ul></details>}
    {choices&&s.tactic&&(!s.battle?<details className="story-desk"><summary>借宠提示</summary><p>{s.tactic}</p></details>:<button type="button" className="ghost" aria-expanded={shown} onClick={()=>setShown(!shown)}>战术提示</button>)}
    {s.tactic&&s.battle&&shown&&<p className="story-hint">{s.tactic}</p>}
    {s.battle&&<div className="story-combat">
     <div className="story-sides">{([s.battle.ours,s.battle.theirs] as const).map((team,i)=><div key={i}>
      <strong>{i===0?'借用灵宠':'剧情对手'}</strong>
      {team.map((pet,j)=><div key={j} className="story-health"><span className="story-pet-name">{i===0&&<PetMark kind={pet.kind} stage="ascend" size="entry"/>}<span>{j===s.battle!.active[i]?'在场 · ':''}{pet.name}{i===0?' · '+pet.species:''}</span></span><meter min={0} max={pet.max} value={pet.hp}>{pet.hp}/{pet.max}</meter><small>{pet.hp}/{pet.max}</small></div>)}
     </div>)}</div>
     <p>{s.battle.replace?'借宠倒下了，选后援上场。':'轮到你出招。敌方由剧情托管。'}</p>
     <div className="story-actions">
      {s.battle.actions.map(x=><button type="button" key={x.id} className="secondary" disabled={busy} onClick={()=>void act({type:'move',skill:x.id})}><b>{x.name}</b><small>{x.effect}</small></button>)}
      {s.battle.switches.map(x=><button type="button" key={x.to} className="ghost" disabled={busy} onClick={()=>void act({type:'switch',to:x.to})}>换上{x.name}</button>)}
      <button type="button" className="ghost" disabled={busy} onClick={()=>void act({type:'retreat'})}>退出本场（可重试）</button>
     </div>
     <details open className="story-desk"><summary>最近战况</summary><ol reversed>{[...s.battle.log].reverse().map((x,i)=><li key={i}>{x.side===0?'我方':'对手'} · {x.name}{x.hits.length?'：'+x.hits.join('、'):''}{x.heal?' · 回复 '+x.heal:''}{x.down?' · 倒下':''}{x.note?' · '+x.note:''}</li>)}</ol></details>
    </div>}
    {choices&&!fight&&<div className="story-actions">
     {s.options.length>0&&<b className="story-action-label">选择下一步</b>}
     {s.canBegin&&<b className="story-action-label">本幕遭遇</b>}
     {s.options.map(x=><button key={x.id} type="button" className="secondary" disabled={busy||!!x.locked} onClick={()=>void act({type:'choose',choice:x.id})}>{x.label}{x.locked&&<small>{x.locked}</small>}</button>)}
     {s.canContinue&&<button type="button" className="primary" disabled={busy} onClick={()=>void act({type:'continue'})}>继续剧情</button>}
     {s.canBegin&&<><button type="button" className="primary" disabled={busy} onClick={()=>void act({type:'begin'})}>{s.last?'重新挑战':'借宠迎战'}</button>{s.losses>0&&<small>已解锁下一次借宠气血支援。</small>}</>}
     {s.done&&(s.legacyConflict?<p role="status">旧领奖记录需同步后再试。</p>:
      s.alreadyPaid||remaining===0?<p role="status">本卷奖励已领齐，不会重复发放。</p>:
      <button type="button" className="primary" disabled={busy} onClick={()=>void act({type:'claim'})}>{s.claimed?'补领旧通关奖励':'领取旧通关奖励'} · {remaining} 灵兽币</button>)}
    </div>}
    </div>
   </article>
   {s.lines.length>0&&<details className="story-desk story-transcript" key={s.node}>
    <summary>回看本场原文</summary><div>{s.lines.map((line,i)=><StoryLine key={i} node={s.node} line={line} index={i}/>)}</div>
   </details>}
   <PetPlaybook name="剧情" tips={[
    ['调查','遇到矛盾的记录，先去不同地点核对线索再作答。可选调查不影响领奖。'],
    ['借宠','无需自带灵宠。战前看借宠招式，失利只重打当前关，不扣灵兽币、出征或正式气血。'],
    ['存档',`调查、线索和进行中的借宠战自动保存。六章结卷后可领第一卷奖励（与《失名夜》合计一次）。`]
   ]}/>
   <small className="story-save">离开此页可下次继续。每位正式球友仅可领一次结卷奖励。</small>
   {!fight&&<button type="button" className="secondary story-preview-button" onClick={tryOpening}>{returning?'返回《失名夜》第一卷':'试读新开篇：失名夜'}</button>}
  </>}
 </section>;
}
