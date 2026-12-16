'use client';
import {useCallback,useEffect,useRef,useState,type ReactNode} from 'react';
import {petStageNames} from '../lib/domain/pet-catalog';
import {battleInfo as petInfo} from '../lib/domain/pet-trial';
import {plateName,type FightStage} from '../lib/domain/pet-battle-rules';
import type {DuelState,DuelStep} from '../lib/domain/pet-duel-rules';
import {PetMark} from './pet-mark';
import {HpBar} from './pet-hp-bar';
import {arenaSrc,charmFacts,hitFacts,moonFacts,spiritFacts} from './pet-arena';
import {hitMark} from '../lib/client/pet-hit';
import {fieldAt} from '../lib/domain/pet-fields';
import {FieldBadge,FieldReveal} from './pet-field';

/** 约战的舞台 (app/pet-duel-room.tsx): the two pets on the stone ring of the 斗法回放 (public/lingchong/arena.html), this
 * member's on the left. Each move the room sends is acted out in turn — the attacker lunges, the other recoils or dodges,
 * heals glow, a pet that falls goes down — with the move's name, the damage and what it did floating over the ring, and
 * the 气血 bars follow the acting rather than jumping ahead. A switch brings the new pet on. Without 3D the two pictures
 * do the same in CSS. Moves already made when the room was opened are not played again. */
type Pet=DuelState['sides'][number]['pets'][number];
type Fx={id:number;side:0|1;text:string;cls:string};
const label=(kind:string)=>petInfo(kind)?.label??'灵宠';
/** How long each kind of step is acted out. */
/** Without 3D the frame itself still shakes on a fall or a 会心; with 3D the arena's camera does it. */
const shakeFlat=(s:DuelStep|null)=>!!s&&(!!s.down||!!s.hits?.some(h=>h.crit));
export const stepMs=(s:DuelStep)=>s.kind==='skill'?(s.down||s.rise?1700:1250):s.kind==='burn'?900:s.kind==='forfeit'?400:1000;

export function BattleSpeed({speed,change}:{speed:number;change:(n:number)=>void}){
 return <button type="button" className="ghost" title="切换动画倍速，不改变出招倒计时" onClick={()=>change(speed===3?1:speed+1)}>{speed} 倍速</button>;
}

export const arenaWaitMs=8000;
export type ArenaFallback=false|'error'|'nowebgl';
export function ReplayNotice({flat,retry}:{flat:ArenaFallback;retry:()=>void}){
 if(!flat)return <span className="pb-replay-wait" role="status">正在加载 3D 舞台…</span>;
 return <div className="pb-replay-fallback"><span role="status">{flat==='nowebgl'?'设备暂不支持 3D，已切换图文回放':'3D 加载失败，图文回放中'}</span>
  {flat==='error'&&<button type="button" className="ghost" onClick={retry}>重试 3D</button>}</div>;
}

/** `corner`: a control laid over the stage's top-right corner (the 斗法回放's 跳过). */
export function DuelStage({st,you,names,onPlaying,onReady,speed=1,corner,retryReplay}:{st:DuelState;you:0|1;names:[string,string];onPlaying?:(playing:boolean)=>void;onReady?:()=>void;speed?:number;corner?:ReactNode;retryReplay?:()=>void}){
 const them=(1-you) as 0|1;
 const seen=useRef(st.steps.length),queue=useRef<DuelStep[]>([]),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined),fxId=useRef(0);
 const [shown,setShown]=useState<DuelStep|null>(null),[fx,setFx]=useState<Fx[]>([]),[banner,setBanner]=useState<{side:0|1;text:string;n:number}|null>(null);
 const [act,setAct]=useState<{n:number;moves:[string,string]}|null>(null),[flat,setFlat]=useState<ArenaFallback>(false),[ready,setReady]=useState<{node:HTMLIFrameElement;src:string}|null>(null);
 const frame=useRef<HTMLIFrameElement>(null);
 // what is on the stage: the step being acted out, or the room as it stands once all are played
 const actives:[number,number]=shown?shown.active:[st.sides[0].active,st.sides[1].active];
 const hpOf=(i:0|1,k:number)=>shown?shown.hp[i][k]:st.sides[i].pets[k].hp;
 const pet=(i:0|1)=>st.sides[i].pets[actives[i]];
 const left=pet(you),right=pet(them);
 const src=arenaSrc(left.f,right.f,st.bv,st.field);
 // 场地（v72）：从头开始的一场先揭晓场地，揭晓完才开始播招式
 const [revealing,setRevealing]=useState(()=>fieldAt(st.field,st.bv)!=='plain'&&st.steps.length===0);
 const revealed=useCallback(()=>setRevealing(false),[]);
 const post=useCallback((m:Record<string,unknown>)=>{try{frame.current?.contentWindow?.postMessage(m,location.origin)}catch{/* gone */}},[]);
 useEffect(()=>{if(ready&&ready.node===frame.current)post({type:'arena:speed',speed})},[ready,src,post,speed]);
 useEffect(()=>{
  const listen=(e:MessageEvent)=>{if(e.origin!==location.origin||e.source!==frame.current?.contentWindow||!e.data)return;
   if(e.data.type==='arena:ready'&&frame.current){setReady({node:frame.current,src});onReady?.()}
   else if(e.data.type==='arena:nowebgl'||e.data.type==='arena:error'){setFlat(e.data.type==='arena:nowebgl'?'nowebgl':'error');onReady?.()}};
  addEventListener('message',listen);return()=>removeEventListener('message',listen);
 },[onReady,src]);
 useEffect(()=>{
  const pending=frame.current;if(flat||!pending||pending===ready?.node)return;
  const t=setTimeout(()=>{if(frame.current===pending){setFlat('error');onReady?.()}},arenaWaitMs);
  return()=>clearTimeout(t);
 },[src,flat,ready,onReady]);
 const float=useCallback((items:Omit<Fx,'id'>[])=>{
  const made=items.map(x=>({...x,id:++fxId.current}));setFx(f=>[...f.slice(-8),...made]);
  setTimeout(()=>setFx(f=>f.filter(x=>!made.includes(x))),1500/speed);
 },[speed]);
 const perform=useCallback((s:DuelStep)=>{
  const me:0|1=s.by===you?0:1,foe=(1-me) as 0|1;
  if(s.kind==='skill'||s.kind==='passive'){
   setBanner({side:me,text:s.name??'',n:s.n});
   const hits=s.hits??[],facts=hitFacts(hits);
   post({type:'arena:step',by:me,move:s.move,...spiritFacts(s,st.sides[s.by].pets[s.pet]?.f,st.bv),...moonFacts(st.sides[s.by].pets[s.pet]?.f,s,st.bv),...facts,...charmFacts(s,me),passive:s.kind==='passive',hit:!!hits.length,heal:!!s.heal||!!s.clearHeal,burn:false,stunned:!!s.stunned,foiled:!!s.foiled,down:!!s.down,rise:!!s.rise,downSide:foe,...(s.clear===undefined?{}:{clear:s.clear===you?0:1})});
   const attack=s.stunned?'dizzy':hits.length?'lunge':s.heal?'heal':'buff';
   const reaction=facts.outcomes.includes('hit')?'hurt':facts.outcomes.includes('dodge')?'dodge':'';
   setAct({n:s.n,moves:me===0?[attack,reaction]:[reaction,attack]});
   const out:Omit<Fx,'id'>[]=hits.map(h=>{
    const mark=hitMark(h,me);
    const prefix=mark.tone==='miss'?'':(h.crit?'会心 ':'')+(h.strong?'克制 ':'');
    return {side:mark.side,text:prefix+mark.text,cls:mark.tone};
   });
   if(s.heal)out.push({side:me,text:`+${s.heal}`,cls:'heal'});
   if(s.clearHeal)out.push({side:me,text:`透明回血 +${s.clearHeal}`,cls:'heal'});
   if(s.stunned)out.push({side:me,text:s.charmed?'魅惑':'麻痹',cls:'note'});
   if(s.foiled)out.push({side:me,text:'被骗了',cls:'note'});
   if(s.note&&!s.rise)out.push({side:me,text:s.move==='jade'&&s.plate&&!hits.length?plateName[s.plate]:s.note,cls:'note'});
   if(s.rise)out.push({side:foe,text:s.note?.startsWith('瑞兽重生')?'瑞兽重生':s.note?.includes('轮回')?'轮回回溯':'涅槃重生',cls:'heal'});
   if(s.down)out.push({side:foe,text:'倒下',cls:'down'});
   if(s.clear!==undefined)out.push({side:s.clear===you?0:1,text:'变透明',cls:'note'});
   // about when the move lands in the arena: a slash at 0.3 s, a bolt from afar at 0.6 s
   setTimeout(()=>float(out),440/speed);
  }else if(s.kind==='burn'){
   // the pet burning is `by` itself: the arena shows the hurt on the other of the two it is told
   post({type:'arena:step',by:(1-me) as 0|1,burn:true,poison:s.name==='中毒',down:!!s.down,rise:!!s.rise,downSide:me,...(s.clear===undefined?{}:{clear:me})});
   setAct({n:s.n,moves:me===0?['hurt','']:['','hurt']});
   float([{side:me,text:`${s.name??'灼烧'} -${s.burn??0}`,cls:s.field?'burn field':'burn'},...(s.down?[{side:me,text:'倒下',cls:'down'}]:[]),...(s.clear!==undefined?[{side:me,text:'变透明',cls:'note'}]:[])]);
  }else if(s.kind==='switch'||s.kind==='replace'){
   const p=st.sides[s.by].pets[s.to??s.active[s.by]];
   setBanner({side:me,text:`${s.by===you?'换上':names[s.by]+'换上'}${p?.name||label(p?.f.kind??'')}`,n:s.n});
   if(s.clearHeal)float([{side:me,text:`透明回血 +${s.clearHeal}`,cls:'heal'}]);
  }else if(s.kind==='skip'){
   post({type:'arena:step',by:me,stunned:!!s.stunned,foiled:!!s.foiled,...charmFacts(s,me)});float([{side:me,text:s.note??'动弹不得',cls:'note'}]);
  }
 },[float,post,st.sides,st.bv,you,names,speed]);
 // the queue plays one step at a time; kept in a ref so each step can schedule the next
 const play=useRef<()=>void>(()=>{});
 const timing=useRef({started:0,remaining:0,rate:1});
 useEffect(()=>{play.current=()=>{
  timer.current=undefined;
  const s=queue.current[0];
  if(!s){setShown(null);setBanner(null);onPlaying?.(false);return}
  if(revealing){onPlaying?.(true);return}
  if(!flat&&frame.current&&s.kind!=='switch'&&s.kind!=='replace'&&s.kind!=='forfeit'){
   const next=arenaSrc(st.sides[you].pets[s.active[you]].f,st.sides[them].pets[s.active[them]].f,st.bv,st.field);
   // 回放等舞台时队列还没播完；实时约战仍可先操作，不因模型加载锁住出招。
   if(next!==src){setShown(s);onPlaying?.(!!retryReplay);return}
   if(ready?.node!==frame.current){onPlaying?.(!!retryReplay);return}
  }
  queue.current.shift();onPlaying?.(true);setShown(s);perform(s);
  timing.current={started:performance.now(),remaining:stepMs(s),rate:speed};
  timer.current=setTimeout(()=>play.current(),stepMs(s)/speed);
 }},[perform,onPlaying,speed,flat,ready,src,st.sides,st.bv,st.field,you,them,retryReplay,revealing]);
 useEffect(()=>{
  const prev=timing.current;
  if(!timer.current||prev.rate===speed)return;
  clearTimeout(timer.current);
  const started=performance.now(),remaining=Math.max(0,prev.remaining-(started-prev.started)*prev.rate);
  timing.current={started,remaining,rate:speed};
  timer.current=setTimeout(()=>play.current(),remaining/speed);
 },[speed]);
 useEffect(()=>{
  if(st.steps.length<seen.current)seen.current=0;
  const fresh=st.steps.slice(seen.current);seen.current=st.steps.length;
  if(!fresh.length)return;
  queue.current.push(...fresh);
  if(!timer.current)play.current()
 },[st.steps,onPlaying]);
 useEffect(()=>{if(queue.current.length&&!timer.current)play.current()},[ready,flat,src,revealing]);
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 // once everything is played: the winner cheers
 const winner=st.end?(st.end.winner===you?0:1):null;
 useEffect(()=>{if(winner!==null&&!shown&&ready&&ready.node===frame.current)post({type:'arena:end',winner})},[winner,shown,ready,src,post]);
 const bar=(i:0|1,k:number,p:Pet,mine:boolean)=><div className={mine?'':'right'}>
  <b>{mine?'你的':names[i]+'的'}{p.name||label(p.f.kind)}</b>
  <small>{petStageNames[p.f.stage as FightStage]} Lv.{p.f.level} · {hpOf(i,k)}/{p.f.max}</small><HpBar hp={hpOf(i,k)} max={p.f.max} chip/></div>;
 return <div className="pd-stage">
  <div className="pb-replay-bars">{bar(you,actives[you],left,true)}{bar(them,actives[them],right,false)}</div>
  <div className={'pd-ring'+(flat&&shakeFlat(shown)?' shake':'')+(corner?' has-corner':'')}>
   {!flat&&<iframe key={src} ref={frame} src={src} title="约战"/>}
   {flat&&<div className="pd-flat">{[left,right].map((p,i)=><span key={i+':'+p.petId+':'+(act?.n??'')} className={'pd-flat-pet'+(i===1?' right':'')+(act?' '+(act.moves[i]||''):'')+(hpOf(i===0?you:them,actives[i===0?you:them])<=0?' down':'')} data-n={act?.n}>
    <PetMark kind={p.f.kind} stage={p.f.stage} size="entry"/></span>)}</div>}
   {banner&&<span key={banner.n} className={'pd-banner'+(banner.side===1?' right':'')}>{banner.text}</span>}
   <div className="pd-floats">{fx.map(x=><span key={x.id} className={`pd-fx ${x.cls}${x.side===1?' right':''}`} style={{animationDuration:`${1.4/speed}s`}}>{x.text}</span>)}</div>
   {retryReplay&&(flat||ready?.src!==src)&&<ReplayNotice flat={flat} retry={retryReplay}/>}
   <FieldBadge field={st.field} v={st.bv}/>
   {revealing&&<FieldReveal field={st.field} v={st.bv} speed={speed} onDone={revealed}/>}
   {corner}
  </div>
 </div>;
}
