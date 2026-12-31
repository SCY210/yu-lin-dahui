'use client';
import {useEffect,useSyncExternalStore} from 'react';
import type {FreeDaysView,FreeDraft} from '../domain/free-days';
import {fetchReadWithRetry} from './wake-recovery';

// 意向时间表（docs/FREE_DAYS.md）不随宗门数据轮询：入口、填写页、总结和提醒共用这一份，打开页面或回到前台时才重读。
type Held={accountId:string;at:number;view?:FreeDaysView;failed?:boolean};
let held:Held|undefined,reading:{accountId:string;done:Promise<void>}|undefined,writes=0;
const listeners=new Set<()=>void>();
const put=(next:Held)=>{held=next;for(const listener of listeners)listener()};
async function answer(response:Response,accountId:string):Promise<FreeDaysView>{
 const body=await response.json().catch(()=>null) as (FreeDaysView&{error?:string})|null;
 if(!response.ok||body?.accountId!==accountId)throw new Error(body?.error||'意向时间表暂时连不上，请稍后重试');
 return body;
}
export function readFreeDays(accountId:string,maxAge=0):Promise<void>{
 if(held?.accountId===accountId&&held.view&&!held.failed&&Date.now()-held.at<maxAge)return Promise.resolve();
 if(reading?.accountId===accountId)return reading.done;
 const before=writes,done=fetchReadWithRetry('/api/free-days',{cache:'no-store'}).then(response=>answer(response,accountId)).then(view=>{
  // 读的途中存过，读到的可能是旧的，以存完返回的为准
  if(before===writes)put({accountId,at:Date.now(),view});
 }).catch(()=>{if(before===writes)put({accountId,at:Date.now(),view:held?.accountId===accountId?held.view:undefined,failed:true})}).finally(()=>{if(reading?.done===done)reading=undefined});
 reading={accountId,done};
 return done;
}
export async function writeFreeDays(accountId:string,command:{type:'save';days:FreeDraft}|{type:'nudge'}){
 const response=await fetch('/api/free-days',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command),signal:AbortSignal.timeout(20000)}).catch(()=>{throw new Error('网络不通，还没存上，请再试一次')});
 const view=await answer(response,accountId);writes++;put({accountId,at:Date.now(),view});
 return view;
}
const subscribe=(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener)}};
/** maxAge：手上这份多久以内算新，不重读 */
export function useFreeDays(accountId:string,maxAge:number):{view?:FreeDaysView;failed:boolean}{
 const now=useSyncExternalStore(subscribe,()=>held,()=>undefined);
 useEffect(()=>{
  const read=()=>{if(document.visibilityState==='visible')void readFreeDays(accountId,maxAge)};
  read();document.addEventListener('visibilitychange',read);
  return()=>document.removeEventListener('visibilitychange',read);
 },[accountId,maxAge]);
 return now?.accountId===accountId?{view:now.view,failed:!!now.failed}:{failed:false};
}
