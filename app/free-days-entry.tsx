'use client';
import {CalendarCheck,ChevronRight} from 'lucide-react';
import {freeCount,freeDue,freeNow,freeSummary,type FreeDaysView} from '../lib/domain/free-days';
import {useFreeDays} from '../lib/client/free-days';
import {dayName,md,span} from './free-days-text';
import './free-days.css';

function line(view:FreeDaysView,members:string[],now:number){
 const {today,hour}=freeNow(now),mine=view.mine;
 if(view.rows){
  const sum=freeSummary(view.rows,members,today,hour,1),first=sum.top[0];
  return first?.best?`${dayName(first.day)} ${span(first.best)} 点人最多，${first.best.players.length} 人`:`${sum.filled.length} 人填了，${sum.missing.length} 人没填`;
 }
 return !mine||mine.until<today?'哪天有空？点几下，好约你打球':freeDue(mine,today)?`只填到 ${md(mine.until)}，该续了`:`${freeCount(mine.days,today)} 天有空 · 填到 ${md(mine.until)}`;
}
/** 活动页最上面的入口（docs/FREE_DAYS.md）：道友进去填，宗主和副宗主进去看总结 */
export default function FreeDaysEntry({accountId,members,now,onOpen}:{accountId:string;members:string[];now:number;onOpen:(all:boolean)=>void}){
 const {view}=useFreeDays(accountId,30000),due=!!view&&!view.rows&&freeDue(view.mine,freeNow(now).today);
 return <section className="card fd-entry" aria-label="意向时间表"><button type="button" className={due?'is-due':''} onClick={()=>onOpen(!!view?.rows)}>
  <CalendarCheck size={24} aria-hidden="true"/><div><strong>意向时间表</strong><small>{view?line(view,members,now):'哪天、几点有空打球'}</small></div><ChevronRight size={18} aria-hidden="true"/>
 </button></section>;
}
