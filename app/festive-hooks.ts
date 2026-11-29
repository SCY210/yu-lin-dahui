'use client';
import {useEffect,useState,useSyncExternalStore} from 'react';
import {festivePreviewTime} from '../lib/festive';

/** Hooks shared by the festive seasons (docs/CHRISTMAS.md, docs/SPRING_FESTIVAL.md). */
const previewKey='yulin-festive-preview',fxKey='yulin-festive-fx',fxEvent='yulin:festive-fx';

/** The preview date for this tab: `?festive=2027-02-06` (or `?xmas=`) stores it, `=off` clears it. */
function previewValue(){
 try{
  const query=new URLSearchParams(location.search),asked=query.get('festive')??query.get('xmas');
  if(asked==='off')sessionStorage.removeItem(previewKey);else if(asked)sessionStorage.setItem(previewKey,asked);
  return sessionStorage.getItem(previewKey);
 }catch{return null}
}
/** The season `at` reports for now (or the preview date), checked again every ten minutes so the decorations come and
 * go at midnight. `at` must be a module-level function. */
export function useSeason<T>(at:(now:number)=>T|null){
 const [season,setSeason]=useState<T|null>(null);
 useEffect(()=>{
  const check=()=>{const now=Date.now();setSeason(at(festivePreviewTime(previewValue(),now)??now))};
  check();const timer=window.setInterval(check,600000);
  return ()=>window.clearInterval(timer);
 },[at]);
 return season;
}

function readFx(){try{return localStorage.getItem(fxKey)!=='off'}catch{return true}}
function watchFx(change:()=>void){window.addEventListener(fxEvent,change);window.addEventListener('storage',change);return ()=>{window.removeEventListener(fxEvent,change);window.removeEventListener('storage',change)}}
/** Whether this device wants the falling snow, petals and fireworks (the switch on the home hero); shared by every
 * component through one event. */
export function useFestiveFx():[boolean,(on:boolean)=>void]{
 const on=useSyncExternalStore(watchFx,readFx,()=>true);
 return [on,(next:boolean)=>{try{localStorage.setItem(fxKey,next?'on':'off')}catch{}window.dispatchEvent(new Event(fxEvent))}];
}
