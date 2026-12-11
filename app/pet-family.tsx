'use client';
import {useEffect,useRef,useState} from 'react';
import {petHatchGames,petInfo} from '../lib/domain/pet-catalog';
import {PetMark,eggColor} from './pet-mark';

/** 全家福 (docs/PETS.md, 2026-12-11): every pet of one member together on one 3D platform, public/lingchong/garden.html
 * in an iframe. Tapping one picks it (the page around shows its details); playing with it, feeding and warming stay on
 * the single stage. Used in one's own 灵宠园 (app/pet-home.tsx) and when visiting (app/pet-garden.tsx). Pets away in
 * 羁押 are not at home, so they are left out. Without 3D the pets are a row of buttons instead. */
export type FamilyPet={id:string;kind:string;stage:string;name?:string;hatch:number;wounded?:boolean;away?:unknown};
type Mode='all'|'one';
const modeKey=(where:string)=>'lc-stage-mode:'+where;

/** 全家福 or one pet at a time, remembered on this device; with fewer than two pets at home there is only one. */
export function useStageMode(where:'home'|'visit',count:number):[Mode,(m:Mode)=>void]{
 const [mode,setMode]=useState<Mode>(()=>{try{const v=localStorage.getItem(modeKey(where));if(v==='all'||v==='one')return v}catch{/* private mode */}return 'all'});
 const set=(m:Mode)=>{setMode(m);try{localStorage.setItem(modeKey(where),m)}catch{/* private mode */}};
 return [count>=2?mode:'one',set];
}

export function StageModeSwitch({mode,set,count}:{mode:Mode;set:(m:Mode)=>void;count:number}){
 if(count<2)return null;
 return <div className="pet-mode" role="group" aria-label="舞台显示">
  <button type="button" aria-pressed={mode==='all'} onClick={()=>set('all')}>全家福 · {count}</button>
  <button type="button" aria-pressed={mode==='one'} onClick={()=>set('one')}>单只互动</button>
 </div>;
}

const label=(p:FamilyPet)=>p.stage==='egg'?(petInfo(p.kind)?.label??'灵宠')+'灵蛋':p.name||petInfo(p.kind)?.label||'灵宠';
export const atHome=<T extends FamilyPet>(pets:readonly T[])=>pets.filter(p=>!p.away);

export function FamilyStage({pets,focus,onPick,title}:{pets:readonly FamilyPet[];focus?:string;onPick:(id:string)=>void;title:string}){
 const frame=useRef<HTMLIFrameElement>(null),box=useRef<HTMLDivElement>(null),[ready,setReady]=useState(false),[flat,setFlat]=useState(false);
 const pick=useRef(onPick),focusNow=useRef(focus);
 useEffect(()=>{pick.current=onPick;focusNow.current=focus});
 useEffect(()=>{
  const listen=(e:MessageEvent)=>{
   if(e.origin!==location.origin||e.source!==frame.current?.contentWindow||!e.data||typeof e.data.type!=='string')return;
   if(e.data.type==='gd:ready')setReady(true);
   else if(e.data.type==='gd:nowebgl')setFlat(true);
   else if(e.data.type==='gd:pick'&&typeof e.data.petId==='string')pick.current(e.data.petId);
  };
  addEventListener('message',listen);return()=>removeEventListener('message',listen);
 },[]);
 const list=pets.map(p=>({id:p.id,kind:p.kind,stage:p.stage,name:p.stage==='egg'?'':p.name??'',wounded:!!p.wounded,hatch:p.stage==='egg'?p.hatch/petHatchGames:1}));
 const key=JSON.stringify(list);
 useEffect(()=>{if(ready)frame.current?.contentWindow?.postMessage({type:'gd:state',pets:JSON.parse(key),focus:focusNow.current},location.origin)},[ready,key]);
 useEffect(()=>{if(ready)frame.current?.contentWindow?.postMessage({type:'gd:focus',focus},location.origin)},[ready,focus]);
 // out of sight (scrolled away, another tab of the app) the frame stops drawing
 useEffect(()=>{
  const el=box.current;if(!ready||!el||typeof IntersectionObserver==='undefined')return;
  const io=new IntersectionObserver(([e])=>frame.current?.contentWindow?.postMessage({type:'gd:hidden',hidden:!e.isIntersecting},location.origin));
  io.observe(el);return()=>io.disconnect();
 },[ready]);
 if(flat)return <div className="pet-family-flat" role="group" aria-label={title}>{pets.map(p=><button type="button" key={p.id} aria-pressed={p.id===focus} onClick={()=>onPick(p.id)}>
  {p.stage==='egg'?<span className="pet-dot" style={{background:eggColor[p.kind]}} aria-hidden="true"/>:<PetMark kind={p.kind} stage={p.stage} size="ring"/>}<span>{label(p)}</span></button>)}</div>;
 return <div className="pet-stage pet-family" ref={box}><iframe ref={frame} src="/lingchong/garden.html" title={title} loading="lazy"/></div>;
}
