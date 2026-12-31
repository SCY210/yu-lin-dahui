'use client';
import {useState} from 'react';
import {ArrowLeft,CalendarCheck} from 'lucide-react';
import {toast} from 'sonner';
import {freeNow,lastDay,nudgedToday} from '../lib/domain/free-days';
import {readFreeDays,useFreeDays,writeFreeDays} from '../lib/client/free-days';
import {FreeDaysSummary,MyFreeDays,type FreeEvent,type FreeMember} from './free-days';
import {md} from './free-days-text';

/** 意向时间表整页（docs/FREE_DAYS.md）。all 是给宗主和副宗主看的总结，否则是填自己的 */
export default function FreeDaysPage({accountId,all,manager,members,events,now,onBack,onMine,onCreate}:{accountId:string;all:boolean;manager:boolean;members:FreeMember[];events:FreeEvent[];now:number;onBack:()=>void;onMine:()=>void;onCreate:(day:string,from:number,to:number)=>void}){
 const {view,failed}=useFreeDays(accountId,30000),[busy,setBusy]=useState(false),{today,hour}=freeNow(now);
 const write=async(command:Parameters<typeof writeFreeDays>[1],done:string)=>{setBusy(true);try{await writeFreeDays(accountId,command);toast.success(done)}catch(error){toast.error(error instanceof Error?error.message:'没存上，请再试一次')}finally{setBusy(false)}};
 return <div className="fd-page"><div className="fd-top"><button type="button" className="ghost" onClick={onBack}><ArrowLeft size={17} aria-hidden="true"/>{!all&&manager?'返回总结':'返回活动'}</button>{all&&<button type="button" className="ghost" onClick={onMine}><CalendarCheck size={17} aria-hidden="true"/>填我的时间</button>}</div>
  <h1>意向时间表</h1>
  {!view?failed?<div className="fd-failed"><p className="hint">暂时没读到。</p><button type="button" className="secondary" onClick={()=>void readFreeDays(accountId)}>重新加载</button></div>:<p className="hint" role="status">正在加载…</p>
  :all?view.rows&&<FreeDaysSummary rows={view.rows} members={members} today={today} hour={hour} events={events} busy={busy} nudged={nudgedToday(view,today)} onCreate={onCreate} onNudge={()=>void write({type:'nudge'},'他们下次打开网站会看到提醒')}/>
  :<><p className="hint">只有宗主和副宗主看得到你填的。</p><MyFreeDays mine={view.mine} today={today} events={events} busy={busy} onSave={days=>void write({type:'save',days},`存好了，填到 ${md(lastDay(today))}`)}/></>}
 </div>;
}
