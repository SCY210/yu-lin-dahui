'use client';
import {useEffect,useSyncExternalStore} from 'react';
import {Eye} from 'lucide-react';
import {toast} from 'sonner';
import './eye-care.css';

/** 护眼模式（2026-12-16 用户：出一个护眼模式可以随时切换）：顶栏一个眼睛按钮，点一下整个页面（连 3D 画面）蒙上一层暖色，
 * 少一些蓝光、不那么刺眼；再点一下关掉。只记在这台设备上（和主题一样），不发给服务器。
 * 放在共用的 club-app.tsx 顶栏里，不改 layout / visual-theme（线上用私有版本，docs/PRIVATE_RELEASES.md）。 */
const key='yulin-eye-care',changed='yulin-eye-care-change';
export const eyeCareClass='eye-care';
export function eyeCareOn(){try{return localStorage.getItem(key)==='on'}catch{return false}}
/** 别的分页改了也跟着变（storage），这一页自己改的走 changed 事件 */
function subscribe(on:()=>void){window.addEventListener('storage',on);window.addEventListener(changed,on);return()=>{window.removeEventListener('storage',on);window.removeEventListener(changed,on)}}
const serverOff=()=>false;

/** 整页的暖色层跟着这台设备的选择：挂在宗门页面最外层，顶栏（只在首页和灵宠园）不在的页面也照样生效 */
export function EyeCareSync(){
 const on=useSyncExternalStore(subscribe,eyeCareOn,serverOff);
 useEffect(()=>{document.documentElement.classList.toggle(eyeCareClass,on)},[on]);
 return null;
}

export function EyeCareToggle(){
 const on=useSyncExternalStore(subscribe,eyeCareOn,serverOff);
 const flip=()=>{const next=!on;
  try{localStorage.setItem(key,next?'on':'off')}catch{/* 无痕模式存不下：这次照样切换 */document.documentElement.classList.toggle(eyeCareClass,next)}
  window.dispatchEvent(new Event(changed));
  toast(next?'护眼模式已开启':'护眼模式已关闭',{description:next?'屏幕偏暖，蓝光少一些，晚上看不刺眼。只记在这台设备上，再点一下眼睛就关掉。':'恢复原来的颜色。',duration:3500})};
 return <button type="button" className={'visual-theme-picker is-compact eye-care-toggle'+(on?' is-on':'')}
  aria-pressed={on} aria-label={on?'关闭护眼模式':'开启护眼模式'} title={on?'护眼模式开着：点一下关闭':'护眼模式：屏幕偏暖、少些蓝光，点一下开启'} onClick={flip}>
  <Eye size={18} aria-hidden="true"/>
 </button>;
}
