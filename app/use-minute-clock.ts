'use client';
import {useEffect,useState} from 'react';

/** Now, moving on every half minute: for 「还剩多久」 texts (伏魔丹、回元丹). */
export function useMinuteClock(){
 const [now,setNow]=useState(()=>Date.now());
 useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),30000);return()=>clearInterval(t)},[]);
 return now;
}
