'use client';
import {useEffect,useMemo,useState} from 'react';
import {maxWinWindows,winWindowProblem,winWindowStatus,type PetWinWindow} from '../lib/domain/pet-win-windows';
import './pet-win-windows.css';

const days=[1,2,3,4,5,6,7];
const dayName=(d:number)=>'一二三四五六日'[d-1];
const madrid=new Intl.DateTimeFormat('zh-CN',{timeZone:'Europe/Madrid',month:'long',day:'numeric',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZoneName:'shortOffset'});
const empty:PetWinWindow[]=[];
const asRows=(value:unknown):PetWinWindow[]=>Array.isArray(value)?value:empty;
export const invalidWinWindows=(value:unknown)=>!!winWindowProblem(asRows(value));

function status(rows:PetWinWindow[],at:number){
 const {open,next}=winWindowStatus(rows,at);
 const title=!rows.length?'胜利羽币 · 尚未配置':open?'胜利羽币 · 开放中':'胜利羽币 · 未开放';
 const note=next?(open?'结束：':'下次开放：')+madrid.format(next)+'（马德里）':open?'全天开放（马德里时间）':'宗主设置时段后才发放。';
 return {title,note,open,next};
}
export function winPrompt(rows:PetWinWindow[]|undefined,fine=5){
 const current=status(rows??empty,Date.now());
 return current.title+'。'+current.note+' 按服务器开场时间判断；时段外不发胜利羽币，'+(fine?'出征输了仍按规则扣款。':'当前出征输了不扣款。');
}

/** 时段本身随宗门版本发送；客户端只在下一个边界或重新可见时重算，不让每次轮询多查一次。 */
export function WinWindowBadge({rows=empty,fine=5}:{rows?:PetWinWindow[];fine?:number}){
 const [now,setNow]=useState(()=>Date.now());
 const current=useMemo(()=>status(rows,now),[rows,now]);
 useEffect(()=>{
  if(!rows.length||typeof document==='undefined')return;
  const refresh=()=>setNow(Date.now());
  const timer=current.next===null?undefined:setTimeout(refresh,Math.max(1,current.next-Date.now()+5));
  document.addEventListener('visibilitychange',refresh);
  return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',refresh)};
 },[current.next,rows,now]);
 return <aside className={'pb-win-status'+(current.open?' is-open':'')} aria-label="胜利羽币时段">
  <div role="status"><strong>{current.title}</strong><small>{current.note}</small></div>
  <p>按开场时间。时段外仍可斗法，不发胜利羽币{fine?'，出征输了仍按规则扣款':''}。</p>
  {rows.length>0&&<details><summary>每周时段 · 马德里时间</summary>
   {rows.map((r,i)=><div key={i}>{r.days.length===7?'每天':'周'+r.days.map(dayName).join('、')} {r.start}–{r.end}</div>)}
   <small>含开始，不含结束。时段内照常结算，不设每日羽币上限。</small>
  </details>}
 </aside>;
}

export function WinWindowsEditor({value,onChange,onResetDungeon}:{value:unknown;onChange:(rows:PetWinWindow[])=>void;onResetDungeon?:()=>void}){
 const rows=asRows(value),error=winWindowProblem(rows);
 const change=(i:number,patch:Partial<PetWinWindow>)=>onChange(rows.map((r,j)=>i===j?{...r,...patch}:r));
 return <div className="pb-win-editor">
  <p>每周按马德里时间重复，含开始、不含结束。跨夜请分两段，例如周五到 24:00、周六从 00:00 开始。</p>
  {!rows.length&&<p className="pb-win-empty">{onResetDungeon?'保存空表将暂停暮羽异闻新入场。已发回执仍可按原期限结算。':'尚未配置。保存空表将停发正式斗法的胜利羽币。'}</p>}
  {rows.map((row,i)=><fieldset key={i} className="pb-win-row">
   <legend>时段 {i+1}</legend>
   <div className="pb-win-actions">
    <button type="button" aria-pressed={row.days.length===7} onClick={()=>change(i,{days:row.days.length===7?[]:[...days]})}>每天</button>
    <button type="button" aria-label={'移除时段 '+(i+1)} onClick={()=>onChange(rows.filter((_,j)=>j!==i))}>移除</button>
   </div>
   <div className="pb-win-days" role="group" aria-label={'时段 '+(i+1)+' 的星期'}>
    {days.map(d=><button type="button" key={d} aria-label={'周'+dayName(d)} aria-pressed={row.days.includes(d)}
     onClick={()=>change(i,{days:row.days.includes(d)?row.days.filter(x=>x!==d):[...row.days,d].sort((a,b)=>a-b)})}>{dayName(d)}</button>)}
   </div>
   <div className="pb-win-times">
    <label>开始<input type="time" required step={60} value={row.start} onChange={e=>change(i,{start:e.target.value})}/></label>
    <label>结束{row.end==='24:00'?<span className="pb-win-midnight">24:00</span>:<input type="time" required step={60} value={row.end} onChange={e=>change(i,{end:e.target.value})}/>}</label>
   </div>
   <label className="pb-win-last"><input type="checkbox" checked={row.end==='24:00'} onChange={e=>change(i,{end:e.target.checked?'24:00':''})}/>结束于当天 24:00</label>
  </fieldset>)}
  <div className="pb-win-actions">
   <button type="button" disabled={rows.length>=maxWinWindows} onClick={()=>onChange([...rows,{days:[],start:'',end:''}])}>＋ 添加时段</button>
   {rows.length>0&&<button type="button" onClick={()=>onChange([])}>清空时段</button>}
   {onResetDungeon&&<button type="button" onClick={onResetDungeon}>恢复默认时段</button>}
  </div>
  {error&&<p role="alert">{error}</p>}
 </div>;
}
