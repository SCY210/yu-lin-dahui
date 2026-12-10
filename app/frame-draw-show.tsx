'use client';
import {useEffect,useLayoutEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {AvatarImage} from './avatar';
import {FramedAvatar} from './avatar-frame';
import {avatarFrames,type AvatarFrameId,type FramePrizeTier} from '../lib/domain/avatar-frame-catalog';
import './frame-draw-show.css';

type Player=Parameters<typeof AvatarImage>[0]['p'];
/** A rectangle in viewport pixels, e.g. the cabinet cell the draw landed on (getBoundingClientRect of that cell). */
export type DrawShowRect={x:number;y:number;width:number;height:number};
/** 灵环以外的奖品（灵符、羽币、空空如也）：画面、标题和说明由机缘匣给出，配色跟档位走（data-tier）。 */
export type DrawShowPrize={tier:Exclude<FramePrizeTier,'gold'>;art:ReactNode;title:string;note?:string;line:string;kicker?:string;take?:string};
export type FrameDrawShowProps={frame?:AvatarFrameId;prize?:DrawShowPrize;player?:Player;owned?:number;total?:number;onClose:()=>void;from?:DrawShowRect};

/** When the reveal starts; the CSS timeline in frame-draw-show.css uses the same moment (--fds-at). */
export const DRAW_SHOW_REVEAL_MS=2000;

const r1=(n:number)=>Math.round(n*10)/10;
const css=(vars:Record<string,string|number>)=>vars as CSSProperties;
/** Fixed, hand-tuned scatter (no randomness, so every render and test sees the same scene). */
const motes=Array.from({length:20},(_,i)=>css({'--a':(i*18+(i%2)*7)+'deg','--r':(120+(i*37)%80)+'px','--d':((i*53)%30)/100+'s'}));
const sparks=Array.from({length:36},(_,i)=>css({'--a':r1((i*137.508)%360)+'deg','--r':(120+(i*47)%170)+'px','--t':(.75+((i*29)%50)/100)+'s','--d':((i*17)%10)/100+'s','--s':(4+(i%4)*1.5)+'px'}));
const feathers=Array.from({length:14},(_,i)=>{const a=(i*360/14+(i%2)*11)*Math.PI/180,r=130+(i*61)%120;return css({'--x':r1(Math.cos(a)*r)+'px','--y':r1(Math.sin(a)*r*.85-24)+'px','--r':((i%2?1:-1)*(160+(i*53)%240))+'deg','--t':(1.25+((i*31)%40)/100)+'s','--d':((i*13)%10)/100+'s'})});
const stars=Array.from({length:10},(_,i)=>{const a=(i*36+14)*Math.PI/180,r=112+(i*29)%46;return css({'--x':r1(Math.cos(a)*r)+'px','--y':r1(Math.sin(a)*r)+'px','--s':(8+(i*7)%9)+'px','--t':(1.5+(i%4)*.3)+'s','--d':((i*37)%100)/100+'s'})});
const sigilNodes=[0,45,90,135,180,225,270,315];

function prefersStill(){return typeof window!=='undefined'&&typeof window.matchMedia==='function'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches}
/** 锁住页面滚动，Esc 关闭，Tab 只停在唯一的按钮上；关闭后恢复滚动和原来的焦点。两种揭晓共用。 */
function useShowShell(onClose:()=>void,takeRef:{current:HTMLButtonElement|null}){
 const closeRef=useRef(onClose);
 useEffect(()=>{closeRef.current=onClose},[onClose]);
 useEffect(()=>{
  const html=document.documentElement,body=document.body,before=[html.style.overflow,body.style.overflow],back=document.activeElement as HTMLElement|null;
  html.style.overflow='hidden';body.style.overflow='hidden';
  const onKey=(e:KeyboardEvent)=>{
   if(e.key==='Escape'){e.preventDefault();closeRef.current();return}
   if(e.key==='Tab'){e.preventDefault();takeRef.current?.focus({preventScroll:true})}
  };
  document.addEventListener('keydown',onKey);
  return()=>{document.removeEventListener('keydown',onKey);html.style.overflow=before[0];body.style.overflow=before[1];if(back&&back.isConnected&&typeof back.focus==='function')back.focus({preventScroll:true})};
 // eslint-disable-next-line react-hooks/exhaustive-deps -- takeRef is a stable ref object.
 },[]);
}

/** 机缘匣的全屏开奖演出，约 2.8 秒：
 * 1. 出格（0–0.75s）：幕布压暗，抽中那一格（from）的灵环亮起，拖着光尾飞到屏幕中央并放大；没有 from 时从中央的一点光里长出来。
 * 2. 蓄力（0.75–1.6s）：灵环被光茧包住并震颤，背后放射光束旋转，聚能光环收缩，光粒向中心汇聚，横向光芒拉开。
 * 3. 爆开（1.6–2.0s）：白金闪光、三道冲击波，36 颗金色光点和 14 片羽片四散。
 * 4. 揭晓（2.0s 起）：灵环以 150px 定格，背后旋转放射光、柔光和法阵，标题逐字浮现，再出现介绍、进度和「收下」。
 * 开出灵符、羽币或空空如也时（prize）走同一套演出，换成奖品插画和档位配色：紫、蓝、绿、白各有光色，空空如也是灰色，不爆开。
 * 点击任意处跳过前三段直接揭晓；Esc 或「收下」关闭。系统要求减少动态效果时直接显示揭晓画面。只用 CSS 动画（transform、opacity）。 */
export function FrameDrawShow({frame,prize,player,owned=0,total=0,onClose,from}:FrameDrawShowProps){
 const [skipped,setSkipped]=useState(prefersStill),[revealed,setRevealed]=useState(prefersStill);
 const rootRef=useRef<HTMLDivElement>(null),stageRef=useRef<HTMLDivElement>(null),heroRef=useRef<HTMLDivElement>(null),takeRef=useRef<HTMLButtonElement>(null);
 const info=prize?undefined:avatarFrames.find(f=>f.id===frame),title=prize?prize.title:`道友喜得「${info?.name??'灵环'}」`;
 const fx=from?.x,fy=from?.y,fw=from?.width,fh=from?.height;
 // 锁住页面滚动，焦点放到唯一可聚焦的「收下」上；关闭后恢复滚动和原来的焦点。
 useShowShell(onClose,takeRef);
 useEffect(()=>{takeRef.current?.focus({preventScroll:true})},[revealed]);
 useEffect(()=>{if(revealed)return;const timer=setTimeout(()=>setRevealed(true),DRAW_SHOW_REVEAL_MS);return()=>clearTimeout(timer)},[revealed]);
 // 起飞点：把那一格的中心换算成相对舞台中心的位移，并按格子大小缩小灵环（含 20% 外框），写进 CSS 变量。
 useLayoutEffect(()=>{
  const root=rootRef.current,stage=stageRef.current;
  if(!root||!stage||fx===undefined||fy===undefined||!fw||!fh||typeof stage.getBoundingClientRect!=='function')return;
  const measure=()=>{
   const box=stage.getBoundingClientRect(),face=heroRef.current?.offsetWidth||150;
   const dx=fx+fw/2-(box.left+box.width/2),dy=fy+fh/2-(box.top+box.height/2);
   root.style.setProperty('--fds-fx',r1(dx)+'px');root.style.setProperty('--fds-fy',r1(dy)+'px');
   // 飞行路线向上拱一点，像被托起来，而不是直线平移。
   root.style.setProperty('--fds-arc',r1(-Math.min(60,Math.hypot(dx,dy)*.18))+'px');
   root.style.setProperty('--fds-fs',String(Math.max(.12,Math.min(1,Math.round(Math.min(fw,fh)*.9/(face*1.4)*1000)/1000))));
  };
  measure();
  // 演出中途转屏或改窗口大小时舞台会挪位，跟着重算，起飞点仍对准那一格。
  if(typeof window==='undefined'||typeof window.addEventListener!=='function')return;
  window.addEventListener('resize',measure);return()=>window.removeEventListener('resize',measure);
 },[fx,fy,fw,fh]);
 const skip=()=>{if(revealed)return;setSkipped(true);setRevealed(true)};
 if(typeof document==='undefined')return null;
 return createPortal(<div ref={rootRef} className="fds" role="dialog" aria-modal="true" aria-label={title} data-phase={revealed?'reveal':'intro'} data-tier={prize?.tier??'gold'} data-skip={skipped?'':undefined} onClick={()=>{if(revealed)takeRef.current?.focus({preventScroll:true});else skip()}}>
  <div className="fds-veil" aria-hidden="true"/>
  {!skipped&&fw&&fh?<div className="fds-cell fds-intro" aria-hidden="true" style={{left:fx,top:fy,width:fw,height:fh}}/>:null}
  {!skipped&&<div className="fds-flash fds-intro" aria-hidden="true"/>}
  <div className="fds-body" key={skipped?'skip':'play'}>
   <div ref={stageRef} className="fds-stage" aria-hidden="true">
    <div className="fds-glory"><i/><i/></div>
    <div className="fds-halo"/>
    <svg className="fds-sigil" viewBox="-150 -150 300 300" focusable="false">
     <g className="fds-sigil-out"><circle r="143" className="fds-sg-dots"/><circle r="136" className="fds-sg-line"/>{sigilNodes.map(a=><path key={a} className="fds-sg-node" transform={`rotate(${a}) translate(0 -139.5)`} d="M0 -6 L3.6 0 L0 6 L-3.6 0Z"/>)}</g>
     <g className="fds-sigil-in"><circle r="124" className="fds-sg-dash"/><circle r="118" className="fds-sg-line"/></g>
    </svg>
    <div className="fds-pillar"/>
    {!skipped&&<>
     <div className="fds-charge fds-intro"><div className="fds-rays"/><i className="fds-ring"/><i className="fds-ring"/><i className="fds-ring"/></div>
     <div className="fds-motes fds-intro">{motes.map((s,i)=><i key={i} style={s}/>)}</div>
     <div className="fds-trail fds-intro"><i/><i/><i/></div>
    </>}
    <div ref={heroRef} className="fds-hero">{prize?<div className="fds-prize">{prize.art}</div>:<FramedAvatar frame={frame!} size="fds-face"><AvatarImage p={player} size="yf-avatar" eager/></FramedAvatar>}</div>
    {!skipped&&<>
     <div className="fds-orb fds-intro"/>
     <div className="fds-streak fds-intro"/>
     <div className="fds-shocks fds-intro"><i/><i/><i/></div>
     <div className="fds-burst fds-intro">{sparks.map((s,i)=><i key={i} className={i%3?'fds-spark':'fds-spark fds-spark-long'} style={s}/>)}{feathers.map((s,i)=><b key={i} className="fds-feather" style={s}/>)}</div>
    </>}
    <div className="fds-stars">{stars.map((s,i)=><i key={i} style={s}/>)}</div>
    <div className="fds-glint"/>
   </div>
   <div className="fds-copy">
    <p className="fds-kicker">{prize?.kicker??'羽林宝阁 · 机缘降临'}</p>
    <h2 className="fds-title">{[...title].map((c,i)=><span key={i} style={css({'--i':i})}>{c===' '?' ':c}</span>)}</h2>
    {prize?<>{prize.note&&<p className="fds-note">{prize.note}</p>}<p className="fds-count">{prize.line}</p></>:<>{info&&<p className="fds-note">{info.note}</p>}<p className="fds-count">已收集 <strong>{owned}</strong> / {total} · 已为你戴上</p></>}
    <button ref={takeRef} type="button" className="fds-take" onClick={e=>{e.stopPropagation();if(revealed)onClose();else skip()}}>{prize?.take??'收下'}</button>
   </div>
  </div>
 </div>,document.body);
}

/** One result in the 十连 summary: a new frame (shown as a still image on the member's avatar) or another prize's art. */
export type DrawTenItem={key:string;tier:FramePrizeTier;name:string;frame?:AvatarFrameId;worn?:boolean;art?:ReactNode};
/** When the 十连 summary has finished laying out its ten results; the CSS (.fds-ten, --fds-at) uses the same moment. */
export const DRAW_TEN_REVEAL_MS=1300;
/** 十连启匣的总揭晓（2026-12-10 群主要求）：机缘匣的跑灯走一圈后，一次揭晓这一批的全部结果，不逐个播放全屏演出。
 * 十格依次浮现（约 1.3 秒），新灵环排在最前、金色描边，正戴着的那款标「佩戴中」；其余奖品按稀有度排，紫、蓝、绿、白、灰各有描边。
 * 灵环用静止的图片（FramedAvatar still），奖品插画也不动，手机上同屏十格不卡。下方列出合计和天道酬勤还差几抽。
 * 点击任意处跳过浮现，Esc 或「尽数收下」关闭；减少动态效果时直接显示结果。 */
export function FrameDrawTenShow({items,lines,title,player,onClose}:{items:DrawTenItem[];lines:string[];title:string;player?:Player;onClose:()=>void}){
 const [skipped,setSkipped]=useState(prefersStill),[revealed,setRevealed]=useState(prefersStill),takeRef=useRef<HTMLButtonElement>(null);
 useShowShell(onClose,takeRef);
 useEffect(()=>{takeRef.current?.focus({preventScroll:true})},[revealed]);
 useEffect(()=>{if(revealed)return;const timer=setTimeout(()=>setRevealed(true),DRAW_TEN_REVEAL_MS);return()=>clearTimeout(timer)},[revealed]);
 const skip=()=>{if(revealed)return;setSkipped(true);setRevealed(true)};
 if(typeof document==='undefined')return null;
 const best=items.reduce<FramePrizeTier>((t,i)=>tenOrder.indexOf(i.tier)<tenOrder.indexOf(t)?i.tier:t,'none');
 return createPortal(<div className="fds fds-ten" role="dialog" aria-modal="true" aria-label={title} data-phase={revealed?'reveal':'intro'} data-tier={best} data-skip={skipped?'':undefined} onClick={()=>{if(revealed)takeRef.current?.focus({preventScroll:true});else skip()}}>
  <div className="fds-veil" aria-hidden="true"/>
  <div className="fds-ten-body">
   <div className="fds-ten-inner">
    <p className="fds-kicker">羽林宝阁 · 十连启匣</p>
    <h2 className="fds-title">{[...title].map((c,i)=><span key={i} style={css({'--i':i})}>{c===' '?' ':c}</span>)}</h2>
    <ul className="fds-ten-grid" aria-label={`十连结果 · ${items.length} 样`}>{items.map((it,i)=><li key={it.key} className={'fds-ten-cell fds-ten-'+it.tier+(it.worn?' fds-ten-worn':'')} style={css({'--i':i})}>
     <span className="fds-ten-art" aria-hidden="true">{it.frame?<FramedAvatar frame={it.frame} size="fds-ten-face" still><AvatarImage p={player} size="yf-avatar"/></FramedAvatar>:it.art}</span>
     <span className="fds-ten-name">{it.name}</span>
     {it.frame&&<span className="fds-ten-tag">{it.worn?'佩戴中':'新得'}</span>}
    </li>)}</ul>
    <ul className="fds-ten-sum">{lines.map(l=><li key={l}>{l}</li>)}</ul>
    <button ref={takeRef} type="button" className="fds-take" onClick={e=>{e.stopPropagation();if(revealed)onClose();else skip()}}>尽数收下</button>
   </div>
  </div>
 </div>,document.body);
}
const tenOrder:FramePrizeTier[]=['gold','purple','blue','green','white','none'];
export default FrameDrawShow;
