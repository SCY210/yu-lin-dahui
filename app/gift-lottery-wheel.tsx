'use client';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {createPortal} from 'react-dom';
import type {ClubData} from '../lib/contracts/club';
import {wheelTarget} from '../lib/client/lottery-wheel';
import './gift-lottery-wheel.css';

type Draw=ClubData['treasureShop']['lotteries'][number];
/** Slices take turns red and cream; an odd count ends on gold so no two alike meet. */
const slices=[{fill:'url(#lw-red)',ink:'#fff4dc'},{fill:'url(#lw-cream)',ink:'#8a2a1c'}],oddLast={fill:'url(#lw-gold)',ink:'#5a3206'};
const SPIN_MS=5600,R=150,C=170,BULBS=24,labelsUpTo=16;
const reducedMotion=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
const point=(deg:number,r:number)=>{const a=(deg-90)*Math.PI/180;return [C+r*Math.cos(a),C+r*Math.sin(a)]};
const short=(s:string)=>[...s].length>4?[...s].slice(0,4).join('')+'…':s;
/** Fixed bits of confetti: where each flies and how it turns, so a replay looks the same. */
const confetti=Array.from({length:28},(_,i)=>({x:Math.round(Math.cos(i*2.39)*(110+(i*37)%120)),y:Math.round(-80-((i*53)%180)),r:(i*67)%360,c:['#ffd36b','#ff6b6b','#fff3c4','#7fd4b8','#ffa94d'][i%5],d:(i%7)*45}));

/** 宗主抽奖轮盘 (宗主 2026-12-12): the members in the draw round a golden wheel that spins and stops on the one the
 * server drew, then the name in gold with a burst of confetti, laid over the whole page like 机缘匣开奖. */
export default function LotteryWheel({draw,name,onClose,replay=false}:{draw:Draw;name:(id:string)=>string;onClose:()=>void;replay?:boolean}){
 const n=draw.candidates.length,slice=360/n,winner=Math.max(0,draw.candidates.indexOf(draw.winnerId));
 // with reduced motion the wheel stands on the one drawn from the start
 const [target]=useState(()=>wheelTarget(winner,n,Math.random()-0.5)),[still]=useState(reducedMotion);
 const [angle,setAngle]=useState(still?target:0),[done,setDone]=useState(still);
 const button=useRef<HTMLButtonElement>(null),closeRef=useRef(onClose);
 useEffect(()=>{closeRef.current=onClose},[onClose]);
 useEffect(()=>{
  if(still)return;
  const go=setTimeout(()=>setAngle(target),80),end=setTimeout(()=>setDone(true),SPIN_MS+200);
  return()=>{clearTimeout(go);clearTimeout(end)};
 },[still,target]);
 // the page underneath stays put; Esc closes; focus on the one button, and back where it was afterwards
 useEffect(()=>{
  if(typeof document==='undefined')return;
  const back=document.activeElement as HTMLElement|null,before=document.body.style.overflow;document.body.style.overflow='hidden';
  const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();closeRef.current()}else if(e.key==='Tab'){e.preventDefault();button.current?.focus()}};
  document.addEventListener('keydown',onKey);button.current?.focus({preventScroll:true});
  return()=>{document.removeEventListener('keydown',onKey);document.body.style.overflow=before;back?.focus?.({preventScroll:true})};
 },[]);
 useEffect(()=>{if(done)button.current?.focus({preventScroll:true})},[done]);
 const look=(i:number)=>n%2===1&&i===n-1&&n>1?oddLast:slices[i%2];
 const winnerName=name(draw.winnerId);
 const scene=<div className="lw" role="dialog" aria-modal="true" aria-label={`天机轮盘 · ${draw.title}`} data-done={done?'':undefined} data-still={still?'':undefined}>
  <div className="lw-rays" aria-hidden="true"/>
  <header className="lw-head"><small>宗主 · 天机轮盘{replay?' · 回放':''}</small><h2>{draw.title}</h2>
   <p className="lw-prize"><span aria-hidden="true">🎁</span>{draw.prize}<i aria-hidden="true">·</i>{n} 位道友抽 1 位</p></header>
  <div className="lw-stage">
   <svg viewBox="0 0 340 340" className="lw-wheel" role="img" aria-label={done?`抽中 ${winnerName}`:'轮盘转动中'}>
    <defs>
     <radialGradient id="lw-red" cx="50%" cy="50%" r="50%"><stop offset="35%" stopColor="#e2434b"/><stop offset="100%" stopColor="#a8172a"/></radialGradient>
     <radialGradient id="lw-cream" cx="50%" cy="50%" r="50%"><stop offset="35%" stopColor="#fffaf0"/><stop offset="100%" stopColor="#f7e2bb"/></radialGradient>
     <radialGradient id="lw-gold" cx="50%" cy="50%" r="50%"><stop offset="35%" stopColor="#ffe08a"/><stop offset="100%" stopColor="#e3a52d"/></radialGradient>
     <linearGradient id="lw-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff1b8"/><stop offset=".35" stopColor="#e9b23c"/><stop offset=".6" stopColor="#a8701a"/><stop offset="1" stopColor="#ffd970"/></linearGradient>
     <radialGradient id="lw-hub" cx="40%" cy="35%" r="70%"><stop offset="0" stopColor="#fff6d0"/><stop offset=".55" stopColor="#f1bf4a"/><stop offset="1" stopColor="#a86c12"/></radialGradient>
    </defs>
    <circle cx={C} cy={C} r={R+16} fill="url(#lw-rim)"/>
    <circle cx={C} cy={C} r={R+3} fill="#5a1410"/>
    {Array.from({length:BULBS},(_,i)=>{const [x,y]=point(i*360/BULBS,R+9.5);return <circle key={i} cx={x} cy={y} r={3.6} className={'lw-bulb'+(i%2?' odd':'')}/>})}
    <g className="lw-spin" style={{transform:`rotate(${angle}deg)`,transition:angle&&!still?`transform ${SPIN_MS}ms cubic-bezier(.1,.66,.06,1)`:'none'}}>
     {draw.candidates.map((id,i)=>{const [x1,y1]=point(i*slice,R),[x2,y2]=point((i+1)*slice,R),big=slice>180?1:0,mid=(i+0.5)*slice,[tx,ty]=point(mid,R*0.64),s=look(i);
      return <g key={id} className={i===winner?'lw-slice win':'lw-slice'}>
       <path d={`M${C} ${C}L${x1} ${y1}A${R} ${R} 0 ${big} 1 ${x2} ${y2}Z`} fill={s.fill}/>
       {n<=labelsUpTo&&<text x={tx} y={ty} transform={`rotate(${mid-90} ${tx} ${ty})`} textAnchor="middle" dominantBaseline="central" fill={s.ink} className="lw-label">{short(name(id))}</text>}</g>})}
     {n>1&&n<=120&&draw.candidates.map((id,i)=>{const [x,y]=point(i*slice,R);return <line key={id} x1={C} y1={C} x2={x} y2={y} className="lw-sep"/>})}
    </g>
    <circle cx={C} cy={C} r={30} fill="url(#lw-hub)" className="lw-hub"/>
    <text x={C} y={C+1} textAnchor="middle" dominantBaseline="central" className="lw-hub-text">抽</text>
    <g className="lw-pointer"><path d={`M${C} 48 L${C-15} 12 Q${C} 0 ${C+15} 12 Z`} fill="url(#lw-hub)" stroke="#7a4708" strokeWidth={1.5}/><circle cx={C} cy={16} r={4.5} fill="#c0262f"/></g>
   </svg>
   {done&&!still&&<div className="lw-confetti" aria-hidden="true">{confetti.map((p,i)=><i key={i} style={{'--x':p.x+'px','--y':p.y+'px','--r':p.r+'deg',background:p.c,animationDelay:p.d+'ms'} as CSSProperties}/>)}</div>}
  </div>
  <div className="lw-result" aria-live="polite">{done?<><small>天机已定</small><b>{winnerName}</b><span>得此机缘：{draw.prize}</span>
   {!replay&&<em>奖品已送达 {winnerName}，TA 打开网站就会收到赏赐提醒</em>}</>:<span className="lw-wait">天机流转…</span>}</div>
  <button type="button" ref={button} className="lw-go" onClick={onClose}>{done?'甚好':'跳过'}</button>
 </div>;
 return typeof document==='undefined'?scene:createPortal(scene,document.body);
}
