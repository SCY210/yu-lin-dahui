'use client';
import {useEffect,useRef} from 'react';
import {month} from '../domain/types';
import {nextMonthStart} from '../ranking-quarter';

/** 浏览器的定时最长约 24 天，隔一段重新算一次，手机改过时间也能跟上。 */
const longestWait=6*3600000;
/** 马德里进入新的月份时告诉页面一次。手机锁屏后定时会停，回到页面时再核对。 */
export function useMonthChange(changed:(from:string,to:string)=>void){
 const latest=useRef(changed);
 useEffect(()=>{latest.current=changed});
 useEffect(()=>{
  let seen=month(Date.now()),timer:ReturnType<typeof setTimeout>|undefined;
  const check=()=>{
   clearTimeout(timer);
   const now=Date.now(),current=month(now);
   if(current!==seen){const from=seen;seen=current;latest.current(from,current)}
   timer=setTimeout(check,Math.min(longestWait,Math.max(1,nextMonthStart(current)-now)));
  };
  check();document.addEventListener('visibilitychange',check);window.addEventListener('focus',check);window.addEventListener('pageshow',check);
  return()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',check);window.removeEventListener('focus',check);window.removeEventListener('pageshow',check)};
 },[]);
}
