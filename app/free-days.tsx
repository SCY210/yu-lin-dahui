'use client';
import {useMemo,useState,type CSSProperties} from 'react';
import {BellRing,CalendarCheck,CalendarPlus,ChevronRight} from 'lucide-react';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {freeCount,freeDays,freeFrom,freeGame,freeParts,freeSummary,freeWeeks,hasHours,hourRanges,hoursOf,hoursText,lastDay,putHours,renewedDays,usualHours,weekdayNames,weekdayOf,type FreeDraft,type FreeRow} from '../lib/domain/free-days';
import {dayName,md,span} from './free-days-text';
import './free-days.css';

export type FreeMember={id:string;name:string;gender?:string};
/** 这 30 天里已经有的活动，只用来在日历上打标记 */
export type FreeEvent={id:string;day:string;time:string;joined:boolean};

/** 道友自己填：先选几点，再点日子；点「六」填到每个周六 */
export function MyFreeDays({mine,today,events,busy,onSave}:{mine?:FreeRow;today:string;events:FreeEvent[];busy:boolean;onSave:(days:FreeDraft)=>void}){
 // 没动过就是「照这样续」：新出来的日子已经照上一周填好
 const start=renewedDays(mine,today),[draft,setDraft]=useState<FreeDraft|null>(null),days=draft??start,setDays=(next:FreeDraft)=>setDraft(next),[hours,setHours]=useState(()=>usualHours(start)??hoursOf(19,22));
 const all=freeDays(today),changed=all.some(day=>(days[day]??0)!==(start[day]??0)),renew=!!mine&&mine.until<lastDay(today),count=freeCount(days,today);
 const flip=(part:number)=>setHours(hasHours(hours,part)?hours&~part:hours|part);
 return <>
  <h2>先选几点<small>{hours?hoursText(hours)+' 点':'还没选'}</small></h2>
  <div className="fd-hours">{freeParts.map(p=>{const whole=hoursOf(p.from,p.to);return <div key={p.name} role="group" aria-label={p.name}><button type="button" className="fd-part" aria-pressed={hasHours(hours,whole)} aria-label={'整个'+p.name} onClick={()=>flip(whole)}>{p.name}</button>{Array.from({length:p.to-p.from},(_,i)=>{const h=p.from+i,one=hoursOf(h,h+1);return <button type="button" key={h} aria-pressed={hasHours(hours,one)} aria-label={`${h} 点到 ${h+1} 点`} onClick={()=>flip(one)}>{h}–{h+1}</button>})}</div>})}</div>
  <h2>再点日子<small>点「六」填到每个周六</small></h2>
  <div className="fd-calendar" role="group" aria-label="有空的日子">
   {weekdayNames.map((name,i)=>{const list=all.filter(day=>weekdayOf(day)===i);return <button type="button" key={name} className="fd-week" aria-label={'每个周'+name} disabled={!hours} onClick={()=>setDays(putHours(days,list,hours))}>{name}</button>})}
   {freeWeeks(today).flat().map((day,i)=>{if(!day)return <span key={'off'+i} className="fd-day is-off"/>;const value=days[day]??0,parts=hourRanges(value);return <button type="button" key={day} className="fd-day" aria-pressed={!!value} aria-label={dayName(day)+(value?`，${hoursText(value)} 点有空`:'')} disabled={!hours&&!value} onClick={()=>setDays(putHours(days,[day],hours))}>
    <b>{Number(day.slice(8))}</b>
    {value?parts.length>2?<small>{parts.length} 段</small>:parts.map(([a,b])=><small key={a}>{a}–{b}</small>):day===today?<small>今天</small>:day.endsWith('-01')?<small>{Number(day.slice(5,7))}月</small>:null}
    {events.some(e=>e.joined&&e.day===day)&&<i className="fd-event" title="已接龙"/>}
   </button>})}
  </div>
  <p className="fd-legend"><span>再点一下取消</span>{events.some(e=>e.joined)&&<span><i className="fd-event" aria-hidden="true"/>已接龙</span>}</p>
  <div className="fd-save"><p>{count?<><b>{count} 天</b>有空</>:'还没选'}{changed||!mine&&count>0?'，还没存':renew?`，已存到 ${md(mine.until)}`:''}</p>{count>0&&<button type="button" className="ghost" disabled={busy} onClick={()=>setDays({})}>清空</button>}<button type="button" className="primary" disabled={busy||!changed&&!renew&&!!mine} onClick={()=>onSave(days)}>{!mine&&!count?'都没空':changed||!mine?'存好':renew?'照这样续':'已存好'}</button></div>
 </>;
}

/** 宗主和副宗主看的总结，只有一页 */
export function FreeDaysSummary({rows,members,today,hour,events,busy,nudged,onCreate,onNudge}:{rows:FreeRow[];members:FreeMember[];today:string;hour:number;events:FreeEvent[];busy:boolean;nudged:boolean;onCreate:(day:string,from:number,to:number)=>void;onNudge:()=>void}){
 const sum=useMemo(()=>freeSummary(rows,members.map(m=>m.id),today,hour),[rows,members,today,hour]),[openDay,setOpenDay]=useState<string|null>(null);
 const size=(d:{best?:{players:string[]}})=>d.best?.players.length??0,most=Math.max(freeGame,...sum.days.map(size)),member=(id:string)=>members.find(m=>m.id===id);
 // 颜色分档，跳过中间那段深浅字都看不清的颜色
 const shade=(n:number)=>{const x=n/most;return n<=0?0:x<.25?9:x<.45?20:x<.65?34:x<.82?50:x<.95?88:100};
 const eventOn=(day:string)=>events.find(e=>e.day===day),open=openDay?sum.days.find(d=>d.day===openDay):undefined,taken=openDay?eventOn(openDay):undefined;
 const sexes=(ids:string[])=>`男 ${ids.filter(id=>member(id)?.gender==='male').length} · 女 ${ids.filter(id=>member(id)?.gender==='female').length}`;
 const some=open?open.people.filter(p=>!open.best?.players.includes(p.id)):[],peak=open?Math.max(1,...open.counts):1;
 return <>
  <h2>人最多的时间</h2>
  {sum.top.length?<ol className="fd-best">{sum.top.map(d=><li key={d.day}><button type="button" onClick={()=>setOpenDay(d.day)}><span><strong>{dayName(d.day)} {span(d.best!)} 点</strong><small>{sexes(d.best!.players)}{eventOn(d.day)&&' · 已有活动'}</small></span><b>{size(d)}<small> 人</small></b><ChevronRight size={18} aria-hidden="true"/></button></li>)}</ol>:<p className="hint">还没有哪天凑够 4 个人。</p>}

  <h2>往后 30 天<small>点一天看是谁</small></h2>
  <div className="fd-calendar fd-heat">
   {weekdayNames.map(name=><span key={name} className="fd-week">{name}</span>)}
   {freeWeeks(today).flat().map((day,i)=>{const d=day&&sum.days.find(x=>x.day===day);if(!d)return <span key={'off'+i} className="fd-day is-off"/>;const n=size(d);return <button type="button" key={d.day} className={'fd-day'+(shade(n)>70?' is-deep':'')} style={{'--heat':shade(n)+'%'} as CSSProperties} aria-label={`${dayName(d.day)}，${d.best?`${span(d.best)} 点 ${n} 人有空`:'没人有空'}`} onClick={()=>setOpenDay(d.day)}><small>{d.day===today?'今天':d.day.endsWith('-01')?md(d.day):Number(d.day.slice(8))}</small><b className={n<freeGame?'is-few':''}>{n}</b><small>{d.best?span(d.best):' '}</small>{eventOn(d.day)&&<i className="fd-event"/>}</button>})}
  </div>
  <p className="fd-legend"><span>大字是人数，下面是几点</span>{events.length>0&&<span><i className="fd-event" aria-hidden="true"/>已有活动</span>}</p>

  <h2>还没填<small>{sum.missing.length} 人</small></h2>
  {sum.missing.length?<><p className="fd-missing">{sum.missing.map(id=>member(id)?.name).join('、')}</p><button type="button" className="secondary full fd-nudge" disabled={busy||nudged} onClick={onNudge}><BellRing size={17} aria-hidden="true"/>{nudged?'今天提醒过了':'提醒他们填'}</button></>:<p className="hint">都填了。</p>}

  <Dialog open={!!open} onOpenChange={value=>{if(!value)setOpenDay(null)}}><DialogContent>{open&&<div className="fd-sheet">
   <DialogHeader><DialogTitle>{dayName(open.day)}</DialogTitle><DialogDescription>{open.best?`${span(open.best)} 点，${size(open)} 人有空 · ${sexes(open.best.players)}`:'没人有空'}</DialogDescription></DialogHeader>
   {taken&&<p className="fd-taken"><CalendarCheck size={18} aria-hidden="true"/>已有活动，{taken.time}</p>}
   {open.best&&<>
    <div className="fd-bars" role="img" aria-label={'每小时有空的人数：'+open.counts.map((n,i)=>`${freeFrom+i} 点 ${n} 人`).join('，')}>{open.counts.map((n,i)=>{const h=freeFrom+i;return <span key={h} className={h>=open.best!.from&&h<open.best!.to?'is-best':''}><em>{n||''}</em><i style={{height:Math.round(n/peak*44)+2}}/><small>{h}</small></span>})}</div>
    <div className="fd-who"><ul className="fd-names">{open.best.players.map(id=><li key={id}>{member(id)?.name}</li>)}</ul>
    {some.length>0&&<><p>其他时间有空</p><ul className="fd-names">{some.map(p=><li key={p.id}>{member(p.id)?.name}<small> {hoursText(p.hours)}</small></li>)}</ul></>}</div>
    <button type="button" className={taken?'secondary full':'primary full'} disabled={busy} onClick={()=>{onCreate(open.day,open.best!.from,open.best!.to);setOpenDay(null)}}><CalendarPlus size={18} aria-hidden="true"/>{taken?'再开一场':'用这个时间创建活动'}</button>
   </>}
  </div>}</DialogContent></Dialog>
 </>;
}
