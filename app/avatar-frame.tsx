'use client';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {useVisibleAvatarMotion} from '../lib/client/visible-avatar-motion';
import type {AvatarFrameId} from '../lib/domain/avatar-frame-catalog';
import './avatar-frame.css';

/** Each 头像框 is a heavy piece of SVG art, so it loads only when a worn or previewed frame first appears. */
type FrameArt={css:string;defs:string;back:string;front:string};
const loaders:Record<AvatarFrameId,()=>Promise<FrameArt>>={
 'ink-feather':()=>import('./avatar-frames/ink-feather'),
 'bamboo-wind':()=>import('./avatar-frames/bamboo-wind'),
 'vermilion-phoenix':()=>import('./avatar-frames/vermilion-phoenix'),
 'cinnabar-seal':()=>import('./avatar-frames/cinnabar-seal'),
 'moon-mountain':()=>import('./avatar-frames/moon-mountain'),
 'sea-trident':()=>import('./avatar-frames/sea-trident'),
};
const pending=new Map<AvatarFrameId,Promise<FrameArt>>(),ready=new Map<AvatarFrameId,FrameArt>();

/** Every avatar wearing a frame shares one copy of its gradients and filters. They live in a zero-size SVG that is
 * never display:none, because browsers drop gradients and filters defined inside hidden SVG. */
function install(id:AvatarFrameId,art:FrameArt){
 if(!document.querySelector(`style[data-yf="${id}"]`)){const style=document.createElement('style');style.dataset.yf=id;style.textContent=art.css;document.head.appendChild(style)}
 let host:Element|null=document.getElementById('yf-defs-host');
 if(!host){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.id='yf-defs-host';svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
  svg.setAttribute('style','position:absolute;width:0;height:0;overflow:hidden;pointer-events:none');svg.appendChild(document.createElementNS('http://www.w3.org/2000/svg','defs'));document.body.appendChild(svg);host=svg;
 }
 if(!host.querySelector(`[data-yf="${id}"]`))host.firstElementChild!.insertAdjacentHTML('beforeend',`<g data-yf="${id}">${art.defs}</g>`);
}
export function loadFrame(id:AvatarFrameId){
 let promise=pending.get(id);
 if(!promise){promise=loaders[id]().then(art=>{install(id,art);ready.set(id,art);return art});promise.catch(()=>pending.delete(id));pending.set(id,promise)}
 return promise;
}
function useFrameArt(id:AvatarFrameId){
 const [loaded,setLoaded]=useState<{id:AvatarFrameId;art:FrameArt}|null>(null);
 useEffect(()=>{
  if(ready.has(id))return;let live=true;
  loadFrame(id).then(art=>{if(live)setLoaded({id,art})},()=>{});
  return()=>{live=false};
 },[id]);
 return ready.get(id)??(loaded?.id===id?loaded.art:undefined);
}

/** The avatar inside an animated frame. The art overhangs the avatar by 20% on every side; animation runs only while
 * the avatar is on screen and the page is visible, and stops entirely for reduced motion. */
export function FramedAvatar({frame,size='',title,children}:{frame:AvatarFrameId;size?:string;title?:string;children:ReactNode}){
 const art=useFrameArt(frame),ref=useRef<HTMLSpanElement>(null),moving=useVisibleAvatarMotion(ref,!!art);
 return <span ref={ref} className={'avatar yf-frame yf-'+frame+(size?' '+size:'')} title={title} data-moving={moving?'true':'false'}>
  {art&&<span className="yf-layer" aria-hidden="true" dangerouslySetInnerHTML={{__html:art.back}}/>}
  {children}
  {art&&<span className="yf-layer" aria-hidden="true" dangerouslySetInnerHTML={{__html:art.front}}/>}
 </span>;
}
