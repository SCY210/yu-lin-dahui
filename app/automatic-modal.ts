'use client';
import {useEffect,useState} from 'react';

// Native gameplay dialogs and manually opened Radix dialogs must not lose focus to an automatic notice.
const selector='dialog[open],[role="dialog"][data-state="open"],[role="alertdialog"][data-state="open"]';
export function useOtherInteractiveDialog(){
 const [active,setActive]=useState(false);
 useEffect(()=>{
  const sync=()=>setActive(Array.from(document.querySelectorAll(selector)).some(el=>!el.matches('.pet-news-popup,.rp-modal')));
  const observer=new MutationObserver(records=>{
   if(records.some(r=>r.type==='attributes'&&r.target instanceof Element&&r.target.matches('dialog,[role=dialog],[role=alertdialog]')||[...r.addedNodes,...r.removedNodes].some(n=>n instanceof Element&&(n.matches(selector)||n.querySelector(selector)))))sync();
  });
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open','data-state']});
  sync();return ()=>observer.disconnect();
 },[]);
 return active;
}
