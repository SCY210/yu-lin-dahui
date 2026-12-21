'use client';
import {useEffect,useSyncExternalStore,type ReactNode} from 'react';
import AppLoading from './app-loading';
import {redeemHandoff} from '../lib/client/site-handoff';
import {notifySessionChange} from '../lib/client/session-sync';
import {ticketFromHash} from '../lib/site-handoff';

// 页面一打开就要知道网址里有没有票，好先显示「读取中」而不是登录框；服务器渲染时一律没有。
let pending:boolean|null=null;
const listeners=new Set<()=>void>();
const snapshot=()=>pending??(pending=!!ticketFromHash(location.hash));
const subscribe=(listener:()=>void)=>{listeners.add(listener);return ()=>{listeners.delete(listener)}};

/** 从另一个站带着登录过来时（网址 # 后有一次性票），先换好本站登录再显示页面（docs/GARDEN_SITE.md）。 */
export default function SiteHandoffGate({children,title,garden=false}:{children:ReactNode;title?:string;garden?:boolean}){
 const waiting=useSyncExternalStore(subscribe,snapshot,()=>false);
 // 页面框架（layout）是私有发布保护的文件，灵宠园站的标签页名字在这里改。
 useEffect(()=>{if(title)document.title=title},[title]);
 useEffect(()=>{
  if(!snapshot())return;
  void redeemHandoff().then(done=>{
   if(done){notifySessionChange();location.reload();return}
   pending=false;for(const listener of listeners)listener();
  });
 },[]);
 return waiting?<AppLoading garden={garden}/>:<>{children}</>;
}
