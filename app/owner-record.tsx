import type {ReactNode,SyntheticEvent} from 'react';
import {fmt} from './form-fields';
import './owner-record.css';

type Tone='plain'|'ok'|'pending'|'warn';

export function RecordTag({tone='plain',children}:{tone?:Tone;children:ReactNode}){
 return <span className="om-tag" data-tone={tone}>{children}</span>;
}

// 原生 details 在矮屏底部展开时不会自动露出正文，只移动记录区域，不带动背景页面。
export function revealRecord(event:SyntheticEvent<HTMLDetailsElement>){
 const row=event.currentTarget;
 if(!row.open)return;
 const list=row.closest<HTMLElement>('.om-scroll');
 if(!list||list.scrollHeight<=list.clientHeight)return;
 const outer=list.getBoundingClientRect(),inner=row.getBoundingClientRect();
 if(inner.bottom>outer.bottom)list.scrollTop+=Math.min(inner.bottom-outer.bottom+8,Math.max(0,inner.top-outer.top-4));
}

/** 时间来自已授权的行。旧档无时间时不以当前时间替代。 */
export function RecordTime({at,full=false}:{at:number|null;full?:boolean}){
 if(at===null||!Number.isFinite(at)||Math.abs(at)>8.64e15)return <span className="om-time">时间未记录</span>;
 return <time className="om-time" dateTime={new Date(at).toISOString()}>
  {full?fmt(at,{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}):fmt(at)}
 </time>;
}
