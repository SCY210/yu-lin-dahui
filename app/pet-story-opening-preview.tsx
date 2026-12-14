'use client';
import {useEffect,useRef,useState} from 'react';
import {readySkills} from '../lib/domain/pet-duel-rules';
import type {ManualMove} from '../lib/domain/pet-manual-battle';
import {openingBattle} from './pet-story-opening-battle';
import {openingPaths,openingScenes,openingTurns,type OpeningChoice,type OpeningSceneId} from './pet-story-opening-script';
import {StorySpeaker} from './pet-story-illustration';
import {PetMark} from './pet-mark';

export default function StoryOpeningPreview({exit,fromHub,openOriginal,openVolume}:{exit:()=>void;fromHub:boolean;openOriginal?:()=>void;openVolume?:()=>void}){
 const [scene,go]=useState<OpeningSceneId>('fall'),[at,turn]=useState(0),[choice,setChoice]=useState<OpeningChoice>('rope');
 const [moves,setMoves]=useState<ManualMove[]>([]),[attempts,retry]=useState(0),[error,setError]=useState('');
 const heading=useRef<HTMLHeadingElement>(null),last=useRef<OpeningSceneId|null>(null);
 useEffect(()=>{
  if(last.current!==null&&last.current!==scene)heading.current?.focus({preventScroll:true});
  last.current=scene;
 },[scene]);
 const view=openingScenes[scene],line=view.beats[at],final=at>=view.beats.length-1;
 const battle=scene==='battle'?openingBattle(choice,moves,attempts):null;
 const finished=battle?.end?.winner,winner=finished===0;
 const timedOut=finished===undefined&&moves.length>=openingTurns;
 const lost=finished===1||timedOut;
 const active=battle&&finished===undefined&&!timedOut;
 function visit(next:OpeningSceneId){go(next);turn(0);setError('')}
 function enter(path:OpeningChoice){setChoice(path);setMoves([]);retry(0);visit('battle')}
 function cast(move:ManualMove){
  if(!active)return;
  const next=[...moves,move];
  try{openingBattle(choice,next,attempts);setMoves(next);setError('')}
  catch{setError('青雀现在不能使这招，换一招试试。')}
 }
 return <section className="pet-story" aria-label="失名夜试读">
  <header className="story-preview-bar">
   <div><span className="story-kicker">落羽潭 · 替代开篇试读</span><h2>失名夜</h2><p>独立预演，不改正式剧情进度，不发奖励。</p></div>
   {!fromHub&&<button type="button" className="secondary" onClick={exit}>返回正式剧情</button>}
  </header>
  <article className={`story-novel${battle?' story-novel-fight':''}`}>
   <div className="story-frame">
    <figure className={`story-scenery story-preview-${scene}`}>
     {/* eslint-disable-next-line @next/next/no-img-element -- 复用已经离线压缩的剧情图。 */}
     <img className="story-scene-image" src={`/lingchong/story/${view.place}.webp`} alt="" decoding="async"/>
     {line?.speaker==='wen'&&
      // eslint-disable-next-line @next/next/no-img-element -- 同一张透明立绘已经离线压缩。
      <img className="story-scene-person" src="/lingchong/story/wen.webp" alt="" decoding="async"/>}
     <figcaption>{{'namefall-shore':'落羽潭 · 倒流的夜','namefall-passage':'逆潮 · 露水石洞','namefall-stele':'倒悬潭底 · 裂碑','namefall-dawn':'落羽潭 · 浮光林岸'}[view.place]}</figcaption>
    </figure>
   </div>
   <div className="story-script">
    <header className="story-script-top">
     <h3 ref={heading} tabIndex={-1}>{view.title}</h3>
     <span>{battle?'借宠战斗':scene==='descend'&&final?'作出选择':'开篇预演'}</span>
    </header>
    {line&&<div className="story-vn-text" role="region" aria-label="当前对白" aria-live="polite">
     {line.speaker?<StorySpeaker speaker={line.speaker} displayName={scene==='end'?undefined:'提灯人'}/>:<b className="story-narrator">旁白</b>}
     <p>{line.text}</p>
    </div>}
    {!battle&&<div className="story-page-control">
     <button type="button" className="ghost" disabled={at===0} onClick={()=>turn(at-1)}>上一句</button>
     <small>{at+1} / {view.beats.length}</small>
     {!final&&<button type="button" className="primary" onClick={()=>turn(at+1)}>下一句</button>}
    </div>}
    {final&&scene==='fall'&&<div className="story-actions"><button type="button" className="primary" onClick={()=>visit('descend')}>接灯，沿露出的石阶下潭</button></div>}
    {final&&scene==='descend'&&<div className="story-actions">{(['rope','wedge'] as const).map(x=>
     <button key={x} type="button" className="secondary" onClick={()=>enter(x)}><b>{openingPaths[x].label}</b><small>{openingPaths[x].effect}</small></button>)}</div>}
    {battle&&<>
     {moves.length===0&&<p>{openingPaths[choice].after}</p>}
     <div className="story-sides">{battle.sides.map((side,i)=>{
      const pet=side.pets[0];
      return <div className="story-health" key={i}>
       <span className="story-pet-name">{i===0&&<PetMark kind="qing" stage="ascend" size="entry"/>}<b>{pet.name}</b></span>
       <meter min={0} max={pet.f.max} value={pet.hp}>{pet.hp}/{pet.f.max}</meter>
       <small>气血 {pet.hp}/{pet.f.max}</small>
      </div>
     })}</div>
     {error&&<p role="alert">{error}</p>}
     {!winner&&!lost&&<p className="story-hint"><strong>念出名字还剩 {openingTurns-moves.length} 次行动。</strong> 青雀的风招克制土系碑影，别让它把脚环上的字念完。</p>}
     {moves.length>0&&<ul className="story-preview-log" aria-label="最近战况">{battle.steps.slice(-2).map(s=>
      <li key={s.n}>{s.by===0?'青雀':'碑影'} · {s.name??s.kind}{s.hits?.length?' · '+s.hits.map(h=>h.miss?'落空':h.immune?'免伤':`-${h.damage}`).join('、'):''}{s.note?' · '+s.note:''}</li>)}</ul>}
     <div className="story-actions">
      {active&&readySkills(battle,0).map(skill=><button type="button" key={skill.id} className="secondary" onClick={()=>cast({type:'skill',skill:skill.id})}><b>{skill.name}</b><small>{skill.effect}</small></button>)}
      {winner&&<button type="button" className="primary" onClick={()=>visit('shoreWin')}>带青雀上岸</button>}
      {lost&&<><p role="status">{timedOut?'碑影把最后一个音节念了出来，灯芯猛地一暗。':'青雀从你手边落下，灯芯猛地一暗。'}闻铃把你拽了上来。可以重试，不扣任何资源。</p>
       <button type="button" className="primary" onClick={()=>{retry(attempts+1);setMoves([])}}>重试这场</button></>}
     </div>
    </>}
    {scene==='shoreWin'&&final&&<div className="story-actions"><button type="button" className="primary" onClick={()=>visit('end')}>把名字的光带回岸上</button></div>}
    {scene==='end'&&final&&<div className="story-actions"><p role="status">试读结束 · 下幕待续：追着空中的蹄印。正式进度未改变。</p>
     <button type="button" className="primary" onClick={exit}>{fromHub?'结束试读，返回副本':'结束试读，返回正式剧情'}</button></div>}
   </div>
  </article>
  {openVolume&&!active&&<button type="button" className="secondary story-preview-button" onClick={openVolume}>返回正式第一卷</button>}
  {openOriginal&&!active&&<button type="button" className="ghost story-legacy-link" onClick={openOriginal}>旧剧情／原存档</button>}
 </section>;
}
