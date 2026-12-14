'use client';
import {useEffect,useRef,useState,type KeyboardEvent} from 'react';
import {PetMark} from './pet-mark';
import {StorySpeaker} from './pet-story-illustration';
import {saveStoryReading,storyReadingIndex} from './pet-story-reader';
import type {NamefallPlace,NamefallSpeaker} from '../lib/domain/pet-namefall-script';
import type {StoryView,StoryInput} from '../lib/domain/pet-story';
import './pet-story.css';

const places:Record<NamefallPlace,string>={
 'namefall-shore':'倒流的落羽潭','namefall-passage':'水洞与旧渡口',
 'namefall-stele':'倒悬潭底 · 裂碑','namefall-dawn':'落羽潭 · 林岸'
};
const names:Record<NamefallSpeaker,string>={wen:'闻铃',shadow:'碑影',bird:'青雀'};
type Beat={text:string;speaker?:NamefallSpeaker};
type View=StoryView&{
 volume:number;volumeId:string;
 place:NamefallPlace;aim:string;dialogue:Beat[];
 legacy:{eligible:boolean;claimed:boolean;remaining:number;conflict:boolean};
};
type Action=StoryInput extends infer T?T extends StoryInput?Omit<T,'rev'>:never:never;
type NewAction=Action|{type:'claimLegacy'}|{type:'restart'};
const local=()=>{try{return window.localStorage}catch{return undefined}};
async function read(command?:NewAction&{rev:number},signal?:AbortSignal):Promise<View>{
 const r=await fetch('/api/pet-namefall',{cache:'no-store',signal,...(command?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)}:{})});
 const body=await r.json() as View&{error?:string};
 if(!r.ok)throw Error(body.error??'暂时无法打开第一卷。');
 return body;
}

export default function PetStoryNamefall({actor,onPreview,onLegacy}:{actor?:string;onPreview:()=>void;onLegacy:()=>void}){
 const [v,set]=useState<View|null>(null),[index,page]=useState(0),[busy,wait]=useState(false),[error,err]=useState(''),[hint,showHint]=useState(false);
 const pending=useRef(false),active=useRef(true),position=useRef<string|null>(null),heading=useRef<HTMLHeadingElement>(null),text=useRef<HTMLDivElement>(null);
 const pages=v?.dialogue??[],last=Math.max(pages.length-1,0),now=pages[index];
 const fight=v?.battle,gate=index===last||!!v?.last||!!fight;
 function accept(next:View,restore:boolean,reset=false){
  if(!active.current)return;
  if(reset||next.node!==position.current){
   const key=`${next.volumeId}:${next.node}`;
   const max=Math.max(next.dialogue.length-1,0);
   position.current=next.node;
   page(restore&&!reset?storyReadingIndex(local(),actor,key,max,next.rev>0?max:0):0);
  }
  set(next);
 }
 function load(){err('');void read().then(v=>accept(v,true),e=>{if(active.current)err(e.message)})}
 useEffect(()=>{
  const a=new AbortController();active.current=true;
  read(undefined,a.signal).then(v=>{if(!a.signal.aborted)accept(v,true)},e=>{if(!a.signal.aborted)err(e.message)});
  return()=>{active.current=false;a.abort()};
 // 入口用 actor 作为 key，切换账号将卸载并重建该页面。
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 useEffect(()=>{if(text.current)text.current.scrollTop=0},[v?.node,index]);
 const node=v?.node,volumeKey=v?.volumeId;
 useEffect(()=>{if(node&&volumeKey)saveStoryReading(local(),actor,`${volumeKey}:${node}`,index)},[actor,index,node,volumeKey]);
 function flip(delta:number){if(!busy&&!fight)page(n=>Math.max(0,Math.min(last,n+delta)))}
 function keyboard(e:KeyboardEvent<HTMLElement>){
  if(fight||busy||e.defaultPrevented||e.metaKey||e.altKey||e.ctrlKey||!(e.target instanceof HTMLElement))return;
  if(e.target.closest('button,input,textarea,select,summary,a,details,[contenteditable=true]'))return;
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();flip(e.key==='ArrowRight'?1:-1)}
  if((e.key==='Enter'||e.key===' ')&&index<last){e.preventDefault();flip(1)}
 }
 async function act(cmd:NewAction){
  if(!v||pending.current)return;
  pending.current=true;wait(true);err('');showHint(false);
  try{
   const next=await read({...cmd,rev:v.rev});
   accept(next,false,cmd.type==='restart');
   if(next.node!==v.node)requestAnimationFrame(()=>heading.current?.focus({preventScroll:true}));
  }catch(e){if(active.current)err(e instanceof Error?e.message:'这次操作没有完成，请重试。')}
  finally{pending.current=false;if(active.current)wait(false)}
 }
 return <section className="pet-story" aria-label="失名夜 · 第一卷">
  <header><span className="story-kicker">落羽潭 · 第一卷</span><h2>失名夜</h2><p>六章 · 自动存档 · 免费借宠</p></header>
  {error&&<p role="alert" className="story-error">{error} <button type="button" className="ghost" disabled={busy} onClick={load}>同步存档</button></p>}
  {!v&&!error&&<p role="status">正在点亮潭灯…</p>}
  {v&&<>
   <aside className="story-volume-prize" aria-label="第一卷奖励">
    <strong>第一卷结卷奖励 · {v.reward} 灵兽币</strong>
    {v.legacy.conflict?<p role="status">旧领奖记录需同步后再试。</p>:v.claimed?<p role="status">本卷奖励已领齐，不会重复发放。</p>:
     v.legacy.eligible&&v.legacy.remaining>0?<><p>你已通关旧剧情，无须重打，可领本卷剩余 {v.legacy.remaining} 灵兽币。</p>
      <button type="button" className="secondary" disabled={busy} onClick={()=>void act({type:'claimLegacy'})}>领取旧通关奖励 · {v.legacy.remaining} 灵兽币</button></>:
     <p>通关本卷可领一次。开篇试读不算通关。</p>}
   </aside>
   <article className={`story-novel${fight?' story-novel-fight':''}`} aria-busy={busy} onKeyDown={keyboard}>
    <div className="story-frame"><figure className="story-scenery">
     {/* eslint-disable-next-line @next/next/no-img-element -- 已离线压缩的静态 WebP。 */}
     <img className="story-scene-image" src={`/lingchong/story/${v.place}.webp`} alt="" loading="lazy" decoding="async"/>
     {!fight&&now?.speaker==='wen'&&
      // eslint-disable-next-line @next/next/no-img-element -- 与对白复用同一张小图。
      <img className="story-scene-person" src="/lingchong/story/wen.webp" alt="" loading="lazy" decoding="async"/>}
     <figcaption>{places[v.place]}</figcaption>
    </figure></div>
    <div className="story-script">
     <header className="story-script-top">
      <h3 ref={heading} tabIndex={-1}>{v.title}</h3>
      <span>{v.done?'全卷完成':`第 ${v.chapter} / 6 章`}</span>
     </header>
     <p className="story-volume-aim"><b>{v.done?'结卷':'现在做什么'}</b> {v.aim}</p>
     {!fight&&now&&<>
      <div className="story-vn-text" ref={text} tabIndex={0} role="region" aria-label="当前对白" aria-live="polite">
       {now.speaker==='wen'?<StorySpeaker speaker="wen" displayName={v.chapter===1&&['shore','descent','rope','wedge','fight-stele'].includes(v.node)?'提灯人':undefined}/>:<b className="story-narrator">{now.speaker?names[now.speaker]:'旁白'}</b>}
       <p>{now.text}</p>
      </div>
      {pages.length>1&&<div className="story-page-control">
       <button type="button" className="ghost" disabled={busy||index===0} onClick={()=>flip(-1)}>上一句</button>
       <small>{index+1} / {pages.length}</small>
       <button type="button" className="primary" disabled={busy||index===last} onClick={()=>flip(1)}>下一句</button>
      </div>}
     </>}
     {gate&&v.last&&<p className="story-hint" role="status">{v.last.text}</p>}
     {gate&&v.tactic&&<><button type="button" className="ghost" aria-expanded={hint} onClick={()=>showHint(!hint)}>出招提示</button>
      {hint&&<p className="story-hint">{v.tactic}</p>}</>}
     {fight&&<div className="story-combat">
      <div className="story-sides">{([fight.ours,fight.theirs] as const).map((team,i)=><div key={i}>
       <strong>{i===0?'借用灵宠':'对手'}</strong>
       {team.map((pet,j)=><div key={j} className="story-health">
        <span className="story-pet-name">{i===0&&<PetMark kind={pet.kind} stage="ascend" size="entry"/>}<span>{i===0?pet.species:pet.name}{j===fight.active[i]?' · 在场':''}</span></span>
        <meter min={0} max={pet.max} value={pet.hp}>{pet.hp}/{pet.max}</meter><small>{pet.hp}/{pet.max}</small>
       </div>)}
      </div>)}</div>
      <p>{fight.replace?'选一只借宠上场。':'轮到你出招。'}</p>
      <div className="story-actions">
       {fight.actions.map(x=><button type="button" key={x.id} className="secondary" disabled={busy} onClick={()=>void act({type:'move',skill:x.id})}><b>{x.name}</b><small>{x.effect}</small></button>)}
       {fight.switches.map(x=><button type="button" key={x.to} className="ghost" disabled={busy} onClick={()=>void act({type:'switch',to:x.to})}>换上{x.name}</button>)}
       <button type="button" className="ghost" disabled={busy} onClick={()=>void act({type:'retreat'})}>退出本场（可重试）</button>
      </div>
      <details className="story-desk"><summary>最近战况</summary><ol reversed>{[...fight.log].reverse().map((x,i)=><li key={i}>{x.side===0?'我方':'对手'} · {x.name}{x.hits.length?'：'+x.hits.join('、'):''}{x.heal?' · 回复 '+x.heal:''}{x.down?' · 倒下':''}{x.note?' · '+x.note:''}</li>)}</ol></details>
     </div>}
     {gate&&!fight&&<div className="story-actions">
      {v.options.map(x=><button key={x.id} type="button" className="secondary" disabled={busy||!!x.locked} onClick={()=>void act({type:'choose',choice:x.id})}>{x.label}{x.locked&&<small>{x.locked}</small>}</button>)}
      {v.canContinue&&<button type="button" className="primary" disabled={busy} onClick={()=>void act({type:'continue'})}>继续剧情</button>}
      {v.canBegin&&<button type="button" className="primary" disabled={busy} onClick={()=>void act({type:'begin'})}>{v.last?'重新挑战':'借宠迎战'}</button>}
      {v.done&&v.claimed&&<button type="button" className="secondary" disabled={busy} onClick={()=>void act({type:'restart'})}>重玩本卷（不重复发奖）</button>}
      {v.done&&!v.claimed&&!v.legacy.eligible&&!v.legacy.conflict&&<button type="button" className="primary" disabled={busy} onClick={()=>void act({type:'claim'})}>领取第一卷奖励 · {v.reward} 灵兽币</button>}
     </div>}
    </div>
   </article>
   {pages.length>0&&<details className="story-desk story-transcript" key={v.node}>
    <summary>回看本场原文</summary><div>{pages.map((p,i)=><p key={i}>{p.speaker&&<b>{names[p.speaker]}： </b>}{p.text}</p>)}</div>
   </details>}
  </>}
  <div className="story-alternate-links">
   <button type="button" className="ghost story-legacy-link" onClick={onPreview}>重看开篇试读（无奖励）</button>
   <button type="button" className="ghost story-legacy-link" onClick={onLegacy}>旧剧情／原存档</button>
  </div>
 </section>;
}
