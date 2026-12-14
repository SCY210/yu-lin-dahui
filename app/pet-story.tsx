'use client';
import {PetPlaybook} from './pet-playbook';
import {useEffect,useRef,useState} from 'react';
import type {StoryView,StoryInput} from '../lib/domain/pet-story';
import './pet-story.css';

const chapters=['两面负碑','羽印错账','记分者密室','风从空位来','断桥两端','不记胜负的一局'];
type Action=StoryInput extends infer T?T extends StoryInput?Omit<T,'rev'>:never:never;
async function request(command?:StoryInput,signal?:AbortSignal):Promise<StoryView>{
 const r=await fetch('/api/pet-story',{cache:'no-store',signal,...(command?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)}:{})});
 const data=await r.json() as StoryView & {error?:string};if(!r.ok)throw Error(data.error??'暂时无法读取剧情，请重试');
 return data;
}
export function PetStory(){
 const [s,set]=useState<StoryView|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[shown,setShown]=useState(false);
 const pending=useRef(false),heading=useRef<HTMLHeadingElement>(null),oldNode=useRef<string|undefined>(undefined);
 const load=()=>{setError('');void request().then(set,e=>setError(String(e.message??e)))};
 useEffect(()=>{const a=new AbortController();request(undefined,a.signal).then(set,e=>{if(!a.signal.aborted)setError(String(e.message??e))});return()=>a.abort()},[]);
 useEffect(()=>{if(oldNode.current&&oldNode.current!==s?.node)heading.current?.focus();oldNode.current=s?.node},[s?.node]);
 async function act(cmd:Action){
  if(!s||pending.current)return;
  pending.current=true;setBusy(true);setError('');setShown(false);
  try{set(await request({...cmd,rev:s.rev} as StoryInput))}
  catch(e){setError(e instanceof Error?e.message:'操作没有完成，请重试')}
  finally{pending.current=false;setBusy(false)}
 }
 return <section className="pet-story" aria-label="灵宠剧情">
  <header><span className="story-kicker">落羽潭 · 第一卷</span><h2>没写完的第一场</h2><p>六章独立故事 · 进度自动保存 · 灵宠借用，不耗出征、正式气血或羽币</p></header>
  {error&&<p role="alert" className="story-error">{error} <button type="button" className="ghost" disabled={busy} onClick={load}>同步存档</button></p>}
  {!s&&!error&&<p role="status">正在翻开旧记分簿…</p>}
  {s&&<>
   <PetPlaybook name="剧情" tips={[
    ['调查','遇到矛盾的记录，先去不同地点核对线索再作答。可选调查不影响领奖。'],
    ['借宠','无需自带灵宠。战前看借宠招式，失利只重打当前关，不扣羽币、出征或正式气血。'],
    ['存档',`调查、线索和进行中的借宠战自动保存。六章结卷后可领一次 ${s.reward} 羽币。`]
   ]}/>
   <nav aria-label="章节进度"><ol>{chapters.map((name,i)=><li key={name} aria-current={s.chapter===i+1?'step':undefined} className={s.chapter===i+1?'active':s.chapter>i+1?'passed':''}><span>{i+1}</span> {name}</li>)}</ol></nav>
   <article className="story-paper" aria-busy={busy}>
    <p className="story-kicker">第 {s.chapter} / {chapters.length} 章</p>
    <h3 ref={heading} tabIndex={-1}>{s.title}</h3>
    {s.lines.map((line,i)=><p key={i}>{line}</p>)}
    {s.court&&<figure className="story-court" aria-label="双打残局站位">
     <figcaption>站位图：左边白羽，右边青羽</figcaption><div>{s.court.map((pos,i)=><span key={i}>{pos}</span>)}</div>
    </figure>}
    {s.hint&&<p role="status" className="story-hint">{s.hint}</p>}
    {s.last&&<p role="status" className="story-hint">{s.last.text}</p>}
    {s.clues.length>0&&<details className="story-desk"><summary>查看已记线索（{s.clues.length}）</summary><ul>{s.clues.map(x=><li key={x}>{x}</li>)}</ul></details>}
    {s.tactic&&(!s.battle?<details className="story-desk"><summary>借宠提示</summary><p>{s.tactic}</p></details>:<button type="button" className="ghost" aria-expanded={shown} onClick={()=>setShown(!shown)}>战术提示</button>)}
    {s.tactic&&s.battle&&shown&&<p className="story-hint">{s.tactic}</p>}
    {s.battle&&<div className="story-combat">
     <div className="story-sides">{([s.battle.ours,s.battle.theirs] as const).map((team,i)=><div key={i}>
      <strong>{i===0?'借用灵宠':'剧情对手'}</strong>
      {team.map((pet,j)=><div key={j} className="story-health"><span>{j===s.battle!.active[i]?'在场 · ':''}{pet.name}{i===0?' · '+pet.species:''}</span><meter min={0} max={pet.max} value={pet.hp}>{pet.hp}/{pet.max}</meter><small>{pet.hp}/{pet.max}</small></div>)}
     </div>)}</div>
     <p>{s.battle.replace?'借宠倒下了，选后援上场。':'轮到你出招。敌方由剧情托管。'}</p>
     <div className="story-actions">
      {s.battle.actions.map(x=><button type="button" key={x.id} className="secondary" disabled={busy} onClick={()=>void act({type:'move',skill:x.id})}><b>{x.name}</b><small>{x.effect}</small></button>)}
      {s.battle.switches.map(x=><button type="button" key={x.to} className="ghost" disabled={busy} onClick={()=>void act({type:'switch',to:x.to})}>换上{x.name}</button>)}
      <button type="button" className="ghost" disabled={busy} onClick={()=>void act({type:'retreat'})}>退出本场（可重试）</button>
     </div>
     <details open className="story-desk"><summary>最近战况</summary><ol reversed>{[...s.battle.log].reverse().map((x,i)=><li key={i}>{x.side===0?'我方':'对手'} · {x.name}{x.hits.length?'：'+x.hits.join('、'):''}{x.heal?' · 回复 '+x.heal:''}{x.down?' · 倒下':''}{x.note?' · '+x.note:''}</li>)}</ol></details>
    </div>}
    <div className="story-actions">
     {s.options.map(x=><button key={x.id} type="button" className="secondary" disabled={busy||!!x.locked} onClick={()=>void act({type:'choose',choice:x.id})}>{x.label}{x.locked&&<small>{x.locked}</small>}</button>)}
     {s.canContinue&&<button type="button" className="primary" disabled={busy} onClick={()=>void act({type:'continue'})}>继续剧情</button>}
     {s.canBegin&&<><button type="button" className="primary" disabled={busy} onClick={()=>void act({type:'begin'})}>{s.last?'重新挑战':'借宠迎战'}</button>{s.losses>0&&<small>已解锁下一次借宠气血支援。</small>}</>}
     {s.done&&(s.claimed?<p role="status">已领取 {s.reward} 羽币。不重复发放。</p>:<button type="button" className="primary" disabled={busy} onClick={()=>void act({type:'claim'})}>领取结卷奖励 · {s.reward} 羽币</button>)}
    </div>
   </article>
   <small className="story-save">离开此页可下次继续。每位正式球友仅可领一次结卷奖励。</small>
  </>}
 </section>;
}
