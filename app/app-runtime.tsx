'use client';
import {useEffect} from 'react';
import {reloadIfNewVersion,sessionStore} from '../lib/client/wake-recovery';

export default function AppRuntime(){
 useEffect(()=>{
  // A code file from the previous version is gone after a deployment: reload into the new one.
  // 先核对文件是不是真的不在了；网络抖动造成的失败交给那一块自己的「点击刷新」，不整页重来。
  const preloadFailed=(event:Event)=>{void reloadIfNewVersion((event as Event&{payload?:unknown}).payload,sessionStore(),()=>location.reload())};
  window.addEventListener('vite:preloadError',preloadFailed);
  return()=>window.removeEventListener('vite:preloadError',preloadFailed);
 },[]);
 useEffect(()=>{
  if(process.env.NODE_ENV!=='production'||!window.isSecureContext||!('serviceWorker' in navigator))return;
  void navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'}).catch(()=>{
   // Installation and online club access still work if offline setup is unavailable.
  });
 },[]);
 return null;
}
