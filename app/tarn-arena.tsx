import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {PetMark} from './pet-mark';
import {monsters,type Run} from '../lib/domain/tarn';
import type {Shot} from './use-tarn';

/** 只把画面参数发给同源的舞台。不传账号、余额、未使用的招式、掉落或存档。 */
export function TarnArena({r,shot,aura,light,fast}:{r:Run;shot:Shot|null;aura:string;light:boolean;fast:boolean}){
 const frame=useRef<HTMLIFrameElement>(null),[live,setLive]=useState(false),[failed,setFailed]=useState(false);
 const {lead,ally}=r.team,foe=monsters[r.mob];
 const source='/lingchong/tarn.html?v=2';
 const view={type:'tarn:view',lead:lead.kind,stage:lead.stage,enemy:foe.id,ally:ally?.kind||'',allyStage:ally?.stage,armor:r.armor,aura,tempo:fast?3:2};
 const state=useRef(view);
 useLayoutEffect(()=>{state.current=view});
 const initialized=useRef(false),last=useRef<Shot|null>(null);
 useLayoutEffect(()=>{
  if(light||failed)return;
  initialized.current=false;
  const win=frame.current?.contentWindow;
  const receive=(event:MessageEvent)=>{
   if(!win||event.source!==win||event.origin!==location.origin)return;
   if(event.data?.type==='tarn:init'){initialized.current=true;setLive(false);win.postMessage(state.current,location.origin)}
   if(event.data?.type==='tarn:ready')setLive(true);
   if(event.data?.type==='tarn:error')setFailed(true);
  };
  window.addEventListener('message',receive);
  return ()=>window.removeEventListener('message',receive);
 },[light,failed]);
 useEffect(()=>{
  if(!initialized.current||light||failed||!live)return;
  const pack=shot&&shot!==last.current?shot:undefined;last.current=shot;
  frame.current?.contentWindow?.postMessage({...state.current,pack},location.origin);
 },[shot,light,failed,live,r.mob]);
 return <div className="ty-arena" aria-label={lead.name+' 对阵 '+foe.name}>
  {!light&&!failed&&<iframe className={live?'live':''} tabIndex={-1} ref={frame} src={source} title="灵宠与潭兽" aria-hidden="true"/>}
  {(light||failed||!live)&&<div className={'ty-sprites '+aura}><PetMark kind={lead.kind} stage={lead.stage} size="entry"/>
   <svg viewBox="0 0 120 108" aria-hidden="true" className={'ty-foe '+foe.id}>
    <ellipse cx="60" cy="99" rx="39" ry="5" fill="#61f7da" opacity=".3"/>
    {r.mob===0?<g stroke="#ffdf91" strokeWidth="2"><path d="M60 14Q80 25 86 55Q94 76 62 86Q24 77 34 48Q40 36 42 21L53 30Z" fill="#e09945"/><path d="M60 30L80 59L60 79L41 58Z" fill="#ffc76c"/><path d="M47 48L55 52M73 48L65 52" stroke="#483756" strokeWidth="4"/><path d="M36 72Q7 60 17 42M84 72Q113 60 103 42M60 86V95" fill="none"/></g>:
     r.mob===1?<g stroke="#92e2dc" strokeWidth="3" fill="#3c7287"><path d="M32 71L15 79L9 92M40 77L29 90V97M88 71L105 79L111 92M80 77L91 90V97" fill="none"/><path d="M33 59Q2 54 12 21L24 36L35 25L40 53M87 59Q118 54 108 21L96 36L85 25L80 53"/><path d="M60 22L94 48L85 82L58 89L28 80L25 52Z"/><path d="M34 59L53 63M85 59L68 63" stroke="#ffcf67" strokeWidth="6"/></g>:
     <g stroke="currentColor" strokeLinejoin="round" fill="none"><path d="M50 52C94 20 112 102 58 86S12 73 29 92" strokeWidth="20"/><path d="M51 52C91 21 110 99 59 84" stroke="#ffe0a6" strokeWidth="4"/><path d="M56 45L33 13L35 37L16 32L21 48L9 63L47 67L71 53L85 24L61 38L59 11L43 31" fill="currentColor" strokeWidth="4"/><path d="M26 48L43 52M43 40L55 31" stroke="#ffe0a6" strokeWidth="5"/></g>}
   </svg>
  </div>}
 </div>;
}
