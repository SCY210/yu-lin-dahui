'use client';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {useVisibleAvatarMotion} from '../lib/client/visible-avatar-motion';
import {frameAlwaysClassic,type AvatarFrameId} from '../lib/domain/avatar-frame-catalog';
import './avatar-frame.css';

import {loaders,type FrameArt} from './avatar-frames/loaders';

/** Each 头像框 is a heavy piece of SVG art, so it loads only when a worn or previewed frame first appears
 * (one lazy chunk per frame, see app/avatar-frames/loaders.ts). */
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
/** A frame that always shows its 清雅原版 (catalog look:'classic'): its 水墨江湖 colour rules never match and its square
 * version is never shown, so the round original appears in every theme, as a still image too. */
export function classicOnly(art:FrameArt):FrameArt{
 const swap=(html:string)=>html.replace(/class="([^"]*)"/g,(_,names:string)=>`class="${names.split(/\s+/).map(n=>n==='yf-round'?'yf-round-always':n==='yf-square'?'yf-square-off':n).join(' ')}"`);
 return {...art,css:art.css.replace(/\.wuxia-theme\b/g,'.yf-wuxia-off'),back:swap(art.back),front:swap(art.front)};
}
export function loadFrame(id:AvatarFrameId){
 let promise=pending.get(id);
 if(!promise){promise=loaders[id]().then(raw=>{const art=frameAlwaysClassic(id)?classicOnly(raw):raw;install(id,art);ready.set(id,art);return art});promise.catch(()=>pending.delete(id));pending.set(id,promise)}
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

type Layer='back'|'front';
/** Shell rules the art relies on (app/avatar-frame.css), repeated inside a still image where that stylesheet is absent. */
const stillShell='.yf-art{overflow:visible}.yf-art *{transform-box:view-box}.yf-square,.yf-square-off{display:none}.wuxia-theme .yf-round{display:none}.wuxia-theme .yf-square{display:inline}*{animation-play-state:paused!important}';
/** How far past its 100×100 drawing a still image reaches on each side. An image clips at its own edge, and art such as
 * 沧溟神戟's wings reaches about 39 units past the drawing that the animated frame shows in full (2026-12-09). */
export const stillPad=40;
/** The still image's width as a share of the avatar's: the drawing is 140% of the avatar, plus the pad on both sides. */
const stillScale=1.4*(100+2*stillPad)/100;
/** A still frame is one standalone SVG image per frame, layer and theme, shared by every avatar wearing it: a page of 40
 * finished games used to put about 37,000 SVG nodes in the page for frames that never move. The drawing sits unchanged
 * in its own 100×100 viewport (so view-box transform origins stay put) inside a canvas padded by stillPad, and shows
 * past its edge. Inside an image the art's size rules (`@container`, measured on the avatar) become `@media` on the
 * image, which is stillScale times the avatar. */
export function stillFrameDocument(id:AvatarFrameId,art:FrameArt,layer:Layer,wuxia:boolean){
 const css=art.css.replace(/@container\s*\(\s*max-width\s*:\s*(\d+(?:\.\d+)?)px\s*\)/g,(_,width:string)=>`@media (max-width:${Math.round(Number(width)*stillScale*100)/100}px)`);
 const size=100+2*stillPad;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-stillPad} ${-stillPad} ${size} ${size}"${wuxia?' class="wuxia-theme"':''}><style><![CDATA[${stillShell}${css}]]></style><defs>${art.defs}</defs><svg width="100" height="100" viewBox="0 0 100 100" overflow="visible"><g class="yf-frame yf-${id}">${art[layer]}</g></svg></svg>`;
}
const stills=new Map<string,string>();
function stillFrameUrl(id:AvatarFrameId,art:FrameArt,layer:Layer,wuxia:boolean){
 const key=id+'/'+layer+(wuxia?'/w':'/c');let url=stills.get(key);
 if(!url){url=URL.createObjectURL(new Blob([stillFrameDocument(id,art,layer,wuxia)],{type:'image/svg+xml'}));stills.set(key,url)}
 return url;
}
/** Both theme versions are listed and the shell's .yf-round/.yf-square rules show the one for the current theme. */
function StillLayer({id,art,layer}:{id:AvatarFrameId;art:FrameArt;layer:Layer}){
 if(!art[layer])return null;
 const cls='yf-art yf-still'+(layer==='back'?' yf-back':'');
 // eslint-disable-next-line @next/next/no-img-element -- A blob: URL of SVG made in the browser; next/image cannot load or optimise it.
 if(frameAlwaysClassic(id))return <img className={cls} src={stillFrameUrl(id,art,layer,false)} alt="" aria-hidden="true" decoding="async" draggable={false}/>;
 return <>
  {/* eslint-disable-next-line @next/next/no-img-element -- A blob: URL of SVG made in the browser; next/image cannot load or optimise it. */}
  <img className={cls+' yf-round'} src={stillFrameUrl(id,art,layer,false)} alt="" aria-hidden="true" decoding="async" draggable={false}/>
  {/* eslint-disable-next-line @next/next/no-img-element -- A blob: URL of SVG made in the browser; next/image cannot load or optimise it. */}
  <img className={cls+' yf-square'} src={stillFrameUrl(id,art,layer,true)} alt="" aria-hidden="true" decoding="async" draggable={false}/></>;
}

/** The avatar inside an animated frame. The art overhangs the avatar by 20% on every side; animation runs only while
 * the avatar is on screen and the page is visible, and stops entirely for reduced motion. `still` keeps the frame
 * drawn but never animated, for avatars in long lists (rankings, match cards, rosters): it is drawn as a shared image
 * instead of inline SVG. */
export function FramedAvatar({frame,size='',title,still=false,children}:{frame:AvatarFrameId;size?:string;title?:string;still?:boolean;children:ReactNode}){
 const art=useFrameArt(frame),ref=useRef<HTMLSpanElement>(null),moving=useVisibleAvatarMotion(ref,!!art&&!still);
 return <span ref={ref} className={'avatar yf-frame yf-'+frame+(frameAlwaysClassic(frame)?' yf-classic':'')+(size?' '+size:'')} title={title} data-moving={moving?'true':'false'}>
  {art&&(still?<StillLayer id={frame} art={art} layer="back"/>:<span className="yf-layer" aria-hidden="true" dangerouslySetInnerHTML={{__html:art.back}}/>)}
  {children}
  {art&&(still?<StillLayer id={frame} art={art} layer="front"/>:<span className="yf-layer" aria-hidden="true" dangerouslySetInnerHTML={{__html:art.front}}/>)}
 </span>;
}
