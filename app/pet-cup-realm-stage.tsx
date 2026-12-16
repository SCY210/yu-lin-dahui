'use client';
import {useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import type {RealmStep} from '../lib/client/pet-cup-realm-events';

/** 上古秘境的 3D 场景 (public/lingchong/realm.html)，放在灵宠大赛页的秘境卡片里，也能铺满整个屏幕「进入秘境」。
 * 场景只负责看：服务器给这位道友看得到的东西（petCupView），这里转发过去；点地点、点道友回传上来。
 * 自己做了一件事以后该播哪段动画，由 lib/client/pet-cup-realm-events.ts 决定。 */

export type StagePet={id:string;kind:string;stage:string;name:string;down:boolean};
export type StageNode={name:string;ring:number;links:number[];spring?:boolean};
export type StageState={map:StageNode[];collapsed:number;warn:number|null;
 me:{node:number;out:boolean;hidden:boolean;ambush:boolean;focus:boolean;decoy:boolean}|null;
 team:StagePet[];here:{id:string;name:string;lives:number}[];near:Record<number,number>;vision:Record<number,{name:string}[]>|null;
 picked:number|null;target:string|null};
export type StageEvent=RealmStep&{id:number};

const theme=()=>{const t=typeof document!=='undefined'?document.documentElement.getAttribute('data-theme'):null;return t==='dark'||t==='light'?t:null};

/** 3D 场景本身。没有 3D 的设备回报 onFlat，外面换回平面地图。children 是全屏时叠在场景上的操作面板。 */
export function RealmStage({state,event,immersive,overview,onPick,onTarget,onOverview,onFlat,children}:{state:StageState;event:StageEvent|null;immersive:boolean;overview:boolean;
 onPick:(n:number|null)=>void;onTarget:(id:string|null)=>void;onOverview:(v:boolean)=>void;onFlat:()=>void;children?:ReactNode}){
 const frame=useRef<HTMLIFrameElement>(null),box=useRef<HTMLDivElement>(null),[portal,setPortal]=useState(false);
 // 铺满屏幕靠 position:fixed；外层要是有 transform 之类（主题可能加），它就铺不满。这时把场景挪到 <body> 下（会重新加载一次）。
 const place=immersive&&portal?'portal':'inline',placeNow=useRef(place),[readyAt,setReadyAt]=useState<string|null>(null),ready=readyAt===place;
 useEffect(()=>{placeNow.current=place});
 useLayoutEffect(()=>{
  if(!immersive)return;
  const id=requestAnimationFrame(()=>{const r=box.current?.getBoundingClientRect();if(r&&(Math.abs(r.top)>1||Math.abs(r.left)>1||Math.abs(r.width-innerWidth)>2))setPortal(true)});
  return()=>cancelAnimationFrame(id);
 },[immersive]);
 const calls=useRef({onPick,onTarget,onOverview,onFlat});
 useEffect(()=>{calls.current={onPick,onTarget,onOverview,onFlat}});
 useEffect(()=>{
  const listen=(e:MessageEvent)=>{
   if(e.origin!==location.origin||e.source!==frame.current?.contentWindow||!e.data||typeof e.data.type!=='string')return;
   const d=e.data;
   if(d.type==='rm:ready')setReadyAt(placeNow.current);
   else if(d.type==='rm:nowebgl')calls.current.onFlat();
   else if(d.type==='rm:pick')calls.current.onPick(Number.isInteger(d.node)?d.node:null);
   else if(d.type==='rm:target')calls.current.onTarget(typeof d.id==='string'?d.id:null);
   else if(d.type==='rm:view')calls.current.onOverview(d.overview===true);
  };
  addEventListener('message',listen);return()=>removeEventListener('message',listen);
 },[]);
 const key=JSON.stringify(state),sent=useRef<number|null>(null);
 useEffect(()=>{
  if(!ready)return;
  const ev=event&&event.id!==sent.current?event:null;if(ev)sent.current=ev.id;
  frame.current?.contentWindow?.postMessage({type:'rm:state',...JSON.parse(key),theme:theme(),hint:!immersive,event:ev},location.origin);
 },[ready,key,event,immersive]);
 useEffect(()=>{if(ready)frame.current?.contentWindow?.postMessage({type:'rm:view',overview},location.origin)},[ready,overview]);
 // 铺满屏幕时告诉场景下面的面板有多高，镜头把灵宠放在面板上面
 useEffect(()=>{
  const post=(bottom:number,top=0)=>frame.current?.contentWindow?.postMessage({type:'rm:inset',bottom,top},location.origin);
  const panel=immersive?box.current?.querySelector<HTMLElement>('.pc-hud-panel'):null;
  if(!ready||!panel){if(ready)post(0);return}
  const bar=box.current!.querySelector<HTMLElement>('.pc-hud-top'),r=()=>box.current!.getBoundingClientRect();
  const measure=()=>post(Math.round(r().bottom-panel.getBoundingClientRect().top),bar?Math.round(bar.getBoundingClientRect().bottom-r().top-14):0);
  const ro=new ResizeObserver(measure);ro.observe(panel);measure();
  return()=>ro.disconnect();
 },[ready,immersive]);
 useEffect(()=>{
  const el=box.current;if(!ready||!el||typeof IntersectionObserver==='undefined')return;
  const io=new IntersectionObserver(([e])=>frame.current?.contentWindow?.postMessage({type:'rm:hidden',hidden:!e.isIntersecting},location.origin));
  io.observe(el);return()=>io.disconnect();
 },[ready]);
 const stage=<div ref={box} className={'pc-realm3d'+(immersive?' pc-immersive':'')}>
  <iframe ref={frame} src="/lingchong/realm.html?v=20261215realm2&pearlcat=20261215pearl4&regalia=20261216sun1" title="上古秘境 3D 场景"/>
  {children}
 </div>;
 return place==='portal'?createPortal(stage,document.body):stage;
}
