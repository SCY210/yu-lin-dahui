'use client';
import {useLayoutEffect,useRef,useState} from 'react';

type Mode='normal'|'rotate'|'wide';
type Orientation=ScreenOrientation&{lock?:(direction:'landscape')=>Promise<void>};

/** 只由灵宠园挂载。旋转仅改布局，只有点按钮才向浏览器申请全屏；不接管别的页面已有的全屏。 */
export function usePetLandscape(section:string){
 const [mode,setMode]=useState<Mode>('normal'),[canExpand,setCanExpand]=useState(false);
 const actions=useRef<{toggle:()=>void;expand:()=>void}|null>(null);
 const button=useRef<HTMLButtonElement>(null),body=useRef<HTMLDivElement>(null);
 const restore=useRef<{top:number;focus:'tab'|'button'|null}|null>(null);
 const wide=mode==='wide';

 useLayoutEffect(()=>{
  if(typeof window==='undefined'||!window.matchMedia)return;
  const root=document.documentElement,orientation=window.screen?.orientation as Orientation|undefined;
  const horizontal=window.matchMedia('(orientation: landscape) and (min-width: 500px)');
  const mobile=window.matchMedia('(pointer: coarse) and (max-height: 600px)');
  let current:Mode='normal',manual=false,dismissed=false,generation=0;
  let ownsFull=false,locked=false,disposed=false;
  // 旋转时浏览器先按横屏宽度重新排版，可能在媒体查询通知前改写 scrollY。
  // 仅记住竖屏最后一个位置，不触发 React 更新或另开绘制循环。
  let lastTop=window.scrollY;
  const rememberScroll=()=>{if(current!=='wide'&&!horizontal.matches)lastTop=window.scrollY};
  const change=(next:Mode)=>{
   if(current===next)return;
   if(next==='wide')restore.current={top:lastTop,focus:document.activeElement?.closest('.pet-tabs')?'tab':null};
   current=next;setMode(next);
  };
  const release=()=>{
   if(locked){
    locked=false;
    try{orientation?.unlock()}catch{/* 已由浏览器退出。 */}
   }
   if(ownsFull&&document.fullscreenElement===root)void document.exitFullscreen().catch(()=>{});
   ownsFull=false;
  };
  const leave=(explicit:boolean)=>{
   generation++;manual=false;dismissed=explicit&&horizontal.matches;
   if(restore.current)restore.current.focus=explicit?'button':document.activeElement?.matches('.pet-section-picker')?'tab':null;
   change('normal');setCanExpand(false);release();
  };
  const sync=()=>{
   if(!horizontal.matches)dismissed=false;
   if(horizontal.matches&&(manual||(!dismissed&&mobile.matches))){
    change('wide');
    setCanExpand(!!document.fullscreenEnabled&&!document.fullscreenElement);
   }else if(current==='wide')leave(false);
  };
  const expand=async()=>{
   const request=++generation;
   manual=true;setCanExpand(false);
   if(!document.fullscreenElement&&document.fullscreenEnabled&&root.requestFullscreen){
    try{
     await root.requestFullscreen();
     ownsFull=document.fullscreenElement===root;
     if(disposed||request!==generation){release();return}
    }catch{/* 嵌入浏览器可能拒绝：仍可旋转进入站内横屏。 */}
   }
   if(disposed||request!==generation||horizontal.matches||!orientation?.lock)return;
   try{
    await orientation.lock('landscape');
    if(disposed||request!==generation){orientation.unlock();return}
    locked=true;
   }catch{/* 不支持锁定方向时用旋转提示，不旋转页面或坐标系。 */}
  };
  const onFull=()=>{if(ownsFull&&document.fullscreenElement!==root)leave(true)};
  actions.current={toggle:()=>{
   if(current!=='normal'){leave(true);return}
   dismissed=false;lastTop=window.scrollY;
   change(horizontal.matches?'wide':'rotate');void expand();
  },expand};
  const watch=(m:MediaQueryList)=>{
   if(m.addEventListener){m.addEventListener('change',sync);return ()=>m.removeEventListener('change',sync)}
   m.addListener(sync);return ()=>m.removeListener(sync);
  };
  const unwatchRotation=watch(horizontal),unwatchSize=watch(mobile);
  window.addEventListener('scroll',rememberScroll,{passive:true});
  document.addEventListener('fullscreenchange',onFull);sync();
  return ()=>{
   disposed=true;generation++;actions.current=null;
   unwatchRotation();unwatchSize();
   window.removeEventListener('scroll',rememberScroll);
   document.removeEventListener('fullscreenchange',onFull);release();
  };
 },[]);

 useLayoutEffect(()=>{
  if(wide){
   const root=document.documentElement;
   root.setAttribute('data-pet-landscape','');
   if(restore.current?.focus==='tab')body.current?.parentElement?.querySelector<HTMLElement>('.pet-section-picker')?.focus({preventScroll:true});
   return ()=>{root.removeAttribute('data-pet-landscape')};
  }
  if(restore.current){
   const {top,focus}=restore.current;restore.current=null;
   if(body.current)body.current.scrollTop=0;
   window.scrollTo({top,behavior:'instant'});
   if(focus&&!document.querySelector('dialog[open],[role="dialog"][aria-modal="true"]')){
    const target=focus==='button'?button.current:body.current?.querySelector<HTMLElement>('[role=tab][aria-selected=true]');
    target?.focus({preventScroll:true});
   }
  }
 },[wide]);
 useLayoutEffect(()=>{if(wide&&body.current)body.current.scrollTop=0},[section,wide]);
 return {mode,wide,canExpand,button,body,toggle:()=>actions.current?.toggle(),expand:()=>actions.current?.expand()};
}
