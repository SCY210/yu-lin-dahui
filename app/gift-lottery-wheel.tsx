'use client';
import {useEffect,useState} from 'react';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import type {ClubData} from '../lib/contracts/club';
import {wheelTarget} from '../lib/client/lottery-wheel';
import './gift-lottery-wheel.css';

type Draw=ClubData['treasureShop']['lotteries'][number];
const colors=['#f2b84b','#e8746a','#6fb7a8','#8a7fd0','#f09cc0','#7fb2e5'];
const SPIN_MS=5200,R=140,C=150;
const labelsUpTo=16;
const reducedMotion=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
const point=(deg:number,r:number)=>{const a=(deg-90)*Math.PI/180;return [C+r*Math.cos(a),C+r*Math.sin(a)]};

/** 宗主抽奖轮盘 (宗主 2026-12-12): the members in the draw round a wheel that spins and stops on the one the server drew. */
export default function LotteryWheel({draw,name,onClose,replay=false}:{draw:Draw;name:(id:string)=>string;onClose:()=>void;replay?:boolean}){
 const n=draw.candidates.length,slice=360/n,winner=Math.max(0,draw.candidates.indexOf(draw.winnerId));
 // with reduced motion the wheel stands on the one drawn from the start
 const [target]=useState(()=>wheelTarget(winner,n,Math.random()-0.5)),[still]=useState(reducedMotion);
 const [angle,setAngle]=useState(still?target:0),[done,setDone]=useState(still);
 useEffect(()=>{
  if(still)return;
  const go=setTimeout(()=>setAngle(target),60),end=setTimeout(()=>setDone(true),SPIN_MS+160);
  return()=>{clearTimeout(go);clearTimeout(end)};
 },[still,target]);
 const short=(s:string)=>s.length>5?s.slice(0,5)+'…':s;
 return <Dialog open onOpenChange={o=>{if(!o)onClose()}}><DialogContent className="lottery-dialog">
  <DialogHeader><DialogTitle>宗主抽奖 · {draw.title}</DialogTitle><DialogDescription>奖品：{draw.prize} · 从 {n} 位球友里抽 1 位{replay?'（回放）':''}</DialogDescription></DialogHeader>
  <div className="lottery-stage">
   <svg viewBox="0 0 300 300" className="lottery-wheel" role="img" aria-label={done?`抽中 ${name(draw.winnerId)}`:'轮盘转动中'}>
    <g style={{transform:`rotate(${angle}deg)`,transformOrigin:'150px 150px',transition:angle&&!still?`transform ${SPIN_MS}ms cubic-bezier(.12,.62,.08,1)`:'none'}}>
     {draw.candidates.map((id,i)=>{const [x1,y1]=point(i*slice,R),[x2,y2]=point((i+1)*slice,R),big=slice>180?1:0,mid=(i+0.5)*slice,[tx,ty]=point(mid,R*0.62);
      // the last slice never the same colour as the first beside it
      const fill=i===winner&&done?'#fff3c4':i===n-1&&n>1&&i%colors.length===0?colors[2]:colors[i%colors.length];
      return <g key={id}>{n===1?<circle cx={C} cy={C} r={R} fill={fill}/>:<path d={`M${C} ${C}L${x1} ${y1}A${R} ${R} 0 ${big} 1 ${x2} ${y2}Z`} fill={fill} stroke="#fff" strokeWidth={n>60?0.4:1.5}/>}
       {n<=labelsUpTo&&<text x={tx} y={ty} transform={`rotate(${mid-90} ${tx} ${ty})`} textAnchor="middle" dominantBaseline="middle" className="lottery-label">{short(name(id))}</text>}</g>})}
     <circle cx={C} cy={C} r={18} className="lottery-hub"/>
    </g>
    <path d="M150 4 L139 26 L161 26 Z" className="lottery-pointer"/>
   </svg>
  </div>
  <p className={'lottery-result'+(done?' on':'')} aria-live="polite">{done?<>恭喜 <b>{name(draw.winnerId)}</b> 抽中 {draw.prize}！</>:'转动中…'}</p>
  {done&&!replay&&<p className="muted lottery-note">奖品已经发到 {name(draw.winnerId)} 那里，对方打开网站会收到赏赐提醒。</p>}
  <div className="actions"><button type="button" className="primary" onClick={onClose}>{done?'好的':'跳过'}</button></div>
 </DialogContent></Dialog>;
}
