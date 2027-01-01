'use client';
import {useEffect,useState} from 'react';
import type {YearReport} from '../domain/year-report';
import {fetchReadWithRetry} from './wake-recovery';

/** 年度总结（docs/YEAR_REPORT.md）：打开时读一次，不轮询 */
export function useYearReport(accountId:string){
 const [held,setHeld]=useState<{key:string;report?:YearReport;error?:string}>(),[again,setAgain]=useState(0),key=accountId+'|'+again;
 useEffect(()=>{
  let live=true;
  void fetchReadWithRetry('/api/year-report',{cache:'no-store'}).then(async response=>{
   const body=await response.json().catch(()=>null) as (YearReport&{error?:string})|null;
   if(!response.ok||body?.accountId!==accountId)throw new Error(body?.error||'年度总结暂时读不到，请稍后重试');
   if(live){markYearPopped(accountId,body.year);setHeld({key,report:body})}
  }).catch(error=>{if(live)setHeld({key,error:error instanceof Error?error.message:'年度总结暂时读不到，请稍后重试'})});
  return()=>{live=false};
 },[key,accountId]);
 return {report:held?.key===key?held.report:undefined,error:held?.key===key?held.error:undefined,retry:()=>setAgain(n=>n+1)};
}

/** 内容有大改、想让所有人再看一次时加一：横幅和弹窗都会重新出现 */
const edition=2;
/** 看到最后一屏以后，首页的入口就收起来；「我的」里一直能再看 */
const seenKey=(accountId:string,year:number)=>'yulin-year-'+year+'-'+edition+'-'+accountId,event='yulin:year-seen';
export function yearSeen(accountId:string,year:number){try{return localStorage.getItem(seenKey(accountId,year))==='1'}catch{return false}}
/** 弹窗每人每台设备只弹一次；打开过总结就不用再弹 */
const popKey=(accountId:string,year:number)=>'yulin-year-pop-'+year+'-'+edition+'-'+accountId;
export function yearPopped(accountId:string,year:number){try{return localStorage.getItem(popKey(accountId,year))==='1'}catch{return true}}
export function markYearPopped(accountId:string,year:number){try{localStorage.setItem(popKey(accountId,year),'1')}catch{/* 存不下就不弹 */}}
export function markYearSeen(accountId:string,year:number){try{localStorage.setItem(seenKey(accountId,year),'1')}catch{/* 存不下就继续显示入口 */}window.dispatchEvent(new Event(event))}
export function watchYearSeen(change:()=>void){window.addEventListener(event,change);window.addEventListener('storage',change);return()=>{window.removeEventListener(event,change);window.removeEventListener('storage',change)}}
