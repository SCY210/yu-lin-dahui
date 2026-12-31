'use client';
import {Fragment,useMemo,useState} from 'react';
import {BellRing,CalendarCheck,CalendarPlus,ChevronRight} from 'lucide-react';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {freeCount,freeDays,freeDue,freeGame,freeHabits,freeMonths,freeParts,freeSummary,freeWeeks,hasHours,hourRanges,hoursOf,hoursText,lastDay,putHours,renewedDays,usualHours,weekdayNames,weekdayOf,type FreeDay,type FreeDraft,type FreeRow} from '../lib/domain/free-days';
import {AvatarImage} from './avatar';
import {between,dayName,habit,md,span} from './free-days-text';
import './free-days.css';

export type FreeMember={id:string;name:string;gender?:string;avatarId?:string};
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
   {freeMonths(today).map(({month,days:list})=><Fragment key={month}><h3 className="fd-month">{month}月</h3>{list.map((day,i)=>{if(!day)return <span key={'off'+i} className="fd-day is-off"/>;const value=days[day]??0,parts=hourRanges(value);return <button type="button" key={day} className="fd-day" aria-pressed={!!value} aria-label={dayName(day)+(value?`，${hoursText(value)} 点有空`:'')} disabled={!hours&&!value} onClick={()=>setDays(putHours(days,[day],hours))}>
    <b>{Number(day.slice(8))}</b>
    {value?parts.length>2?<small>{parts.length} 段</small>:parts.map(([a,b])=><small key={a}>{a}–{b}</small>):day===today?<small>今天</small>:null}
    {events.some(e=>e.joined&&e.day===day)&&<i className="fd-event" title="已接龙"/>}
   </button>})}</Fragment>)}
  </div>
  <p className="fd-legend"><span>再点一下取消</span>{events.some(e=>e.joined)&&<span><i className="fd-event" aria-hidden="true"/>已接龙</span>}</p>
  <div className="fd-save"><p>{count?<><b>{count} 天</b>有空</>:'还没选'}{changed||!mine&&count>0?'，还没存':renew?`，已存到 ${md(mine.until)}`:''}</p>{count>0&&<button type="button" className="ghost" disabled={busy} onClick={()=>setDays({})}>清空</button>}<button type="button" className="primary" disabled={busy||!changed&&!renew&&!!mine} onClick={()=>onSave(days)}>{!mine&&!count?'都没空':changed||!mine?'存好':renew?'照这样续':'已存好'}</button></div>
 </>;
}

/** 宗主和副宗主看的总结：哪天有谁，或者谁哪天有空 */
export function FreeDaysSummary({rows,members,today,hour,events,busy,nudged,onCreate,onNudge}:{rows:FreeRow[];members:FreeMember[];today:string;hour:number;events:FreeEvent[];busy:boolean;nudged:boolean;onCreate:(day:string,from:number,to:number)=>void;onNudge:()=>void}){
 const sum=useMemo(()=>freeSummary(rows,members.map(m=>m.id),today,hour),[rows,members,today,hour]),[openDay,setOpenDay]=useState<string|null>(null),[by,setBy]=useState<'day'|'person'>('day');
 const known=useMemo(()=>new Map(members.map(m=>[m.id,m])),[members]),size=(d:FreeDay)=>d.best?.players.length??0;
 const eventOn=(day:string)=>events.find(e=>e.day===day),open=openDay?sum.days.find(d=>d.day===openDay):undefined,taken=openDay?eventOn(openDay):undefined;
 const sexes=(ids:string[])=>`男 ${ids.filter(id=>known.get(id)?.gender==='male').length} · 女 ${ids.filter(id=>known.get(id)?.gender==='female').length}`;
 const filled=members.filter(m=>sum.filled.includes(m.id)),best=new Set(sum.top.map(d=>d.day));
 return <>
  <div className="fd-state"><p><b>{sum.filled.length} 人</b>填了{sum.missing.length>0&&<>，<b>{sum.missing.length} 人</b>没填</>}</p>{sum.missing.length>0&&<button type="button" className="secondary" disabled={busy||nudged} onClick={onNudge}><BellRing size={17} aria-hidden="true"/>{nudged?'今天提醒过了':'提醒他们填'}</button>}</div>
  {sum.top.length>0&&<><h2>人最多的时间</h2><ol className="fd-best">{sum.top.map(d=><li key={d.day}><button type="button" onClick={()=>setOpenDay(d.day)}><span><strong>{dayName(d.day)} {span(d.best!)} 点</strong><small>{[size(d)<freeGame?d.best!.players.map(id=>known.get(id)?.name).join('、'):sexes(d.best!.players),eventOn(d.day)?'已有活动':''].filter(Boolean).join(' · ')}</small></span><b>{size(d)}<small> 人</small></b><ChevronRight size={18} aria-hidden="true"/></button></li>)}</ol></>}

  <div className="fd-switch" role="group" aria-label="怎么看"><button type="button" aria-pressed={by==='day'} onClick={()=>setBy('day')}>哪天有谁</button><button type="button" aria-pressed={by==='person'} onClick={()=>setBy('person')}>谁哪天有空</button></div>
  {by==='day'?freeWeeks(today).map((week,i)=>{const list=sum.days.filter(d=>week.includes(d.day)&&d.people.length),range=between(week[0],week[week.length-1]);return <section key={week[0]} className="fd-weekly"><h2>{i===0?'这周':i===1?'下周':range}{i<2&&<small>{range}</small>}</h2>
   {list.length?<ul className="fd-days">{list.map(d=><li key={d.day}><button type="button" onClick={()=>setOpenDay(d.day)}>
    <span className="fd-date"><strong>周{weekdayNames[weekdayOf(d.day)]}</strong><small>{d.day===today?'今天':md(d.day)}</small></span>
    <span className="fd-row"><span className="fd-when">{meets(d)?<><b>{when(d)} 点</b><b>{alone(d)?1:size(d)} 人</b></>:<b>{d.people.length} 人，时间对不上</b>}{best.has(d.day)&&<i>人最多</i>}{eventOn(d.day)&&<i className="is-event">已有活动</i>}</span><Faces day={d} known={known}/></span>
    <ChevronRight size={18} aria-hidden="true"/></button></li>)}</ul>:<p className="hint">没人有空</p>}</section>})
  :<ul className="fd-people">{filled.map(m=>{const row=rows.find(r=>r.playerId===m.id)!,habits=freeHabits(row,today);return <li key={m.id}><AvatarImage p={m} size="fd-face is-big"/><div><strong>{m.name}</strong>{habits.length?habits.map(h=><p key={habit(h)}>{habit(h)}</p>):<p className="is-none">都没空</p>}{freeDue(row,today)&&<small>只填到 {md(row.until)}</small>}</div></li>})}{!filled.length&&<li><p className="hint">还没有人填</p></li>}</ul>}

  {sum.missing.length>0&&<><h2>还没填<small>{sum.missing.length} 人</small></h2><p className="fd-missing">{sum.missing.map(id=>known.get(id)?.name).join('、')}</p></>}

  <Dialog open={!!open} onOpenChange={value=>{if(!value)setOpenDay(null)}}><DialogContent>{open&&<div className="fd-sheet">
   <DialogHeader><DialogTitle>{dayName(open.day)}</DialogTitle><DialogDescription>{meets(open)?`${when(open)} 点，${alone(open)?1:size(open)} 人有空${size(open)<freeGame?'':' · '+sexes(open.best!.players)}`:`${open.people.length} 人，时间对不上`}</DialogDescription></DialogHeader>
   {taken&&<p className="fd-taken"><CalendarCheck size={18} aria-hidden="true"/>已有活动，{taken.time}</p>}
   <Timeline day={open} known={known}/>
   {meets(open)&&open.best&&<button type="button" className={taken?'secondary full':'primary full'} disabled={busy} onClick={()=>{onCreate(open.day,open.best!.from,open.best!.to);setOpenDay(null)}}><CalendarPlus size={18} aria-hidden="true"/>{taken?'再开一场':'用这个时间创建活动'}</button>}
  </div>}</DialogContent></Dialog>
 </>;
}
/** 这天只有一个人有空 */
const alone=(day:FreeDay)=>day.people.length===1;
/** 至少两个人有同一段时间，或者本来就只有一个人 */
const meets=(day:FreeDay)=>alone(day)||(day.best?.players.length??0)>1;
const when=(day:FreeDay)=>alone(day)?hoursText(day.people[0].hours):span(day.best!);
const fits=(day:FreeDay,id:string)=>alone(day)||meets(day)&&day.best!.players.includes(id);
/** 先是整段都有空的人，再是只有其他时间有空的人 */
const ordered=(day:FreeDay)=>[...day.people].sort((a,b)=>Number(fits(day,b.id))-Number(fits(day,a.id)));
const facesShown=8;
/** 这天有谁：头像和名字；时间对不上的人写出自己的钟点 */
function Faces({day,known}:{day:FreeDay;known:Map<string,FreeMember>}){
 const list=ordered(day),shown=list.length>facesShown+1?list.slice(0,facesShown):list;
 return <span className="fd-faces">{shown.map(p=><span key={p.id}><AvatarImage p={known.get(p.id)} size="fd-face"/>{known.get(p.id)?.name}{!fits(day,p.id)&&<small>{hoursText(p.hours)}</small>}</span>)}{list.length>shown.length&&<span>还有 {list.length-shown.length} 人</span>}</span>;
}
/** 一人一行，横条是这个人有空的钟点；浅色竖带是人最多的那段。时间轴只画当天用得到的范围 */
function Timeline({day,known}:{day:FreeDay;known:Map<string,FreeMember>}){
 const ranges=day.people.flatMap(p=>hourRanges(p.hours)),first=Math.min(...ranges.map(r=>r[0])),last=Math.max(...ranges.map(r=>r[1])),step=last-first>7?2:1;
 const columns={gridTemplateColumns:`repeat(${last-first},minmax(0,1fr))`},at=(from:number,to:number)=>({gridColumn:`${from-first+1} / ${to-first+1}`});
 return <div className="fd-line"><div className="fd-ticks" aria-hidden="true"><span/><div style={columns}>{Array.from({length:last-first},(_,i)=><small key={i}>{i%step?'':first+i}</small>)}</div></div>
  <ul>{ordered(day).map(p=><li key={p.id}><span className="fd-who"><AvatarImage p={known.get(p.id)} size="fd-face"/><span><b>{known.get(p.id)?.name}</b><small>{hoursText(p.hours)}</small></span></span><div className="fd-track" style={columns} aria-hidden="true">{meets(day)&&!alone(day)&&day.best&&<i className="fd-band" style={at(day.best.from,day.best.to)}/>}{hourRanges(p.hours).map(([a,b])=><span key={a} className={fits(day,p.id)?'is-in':''} style={at(a,b)}/>)}</div></li>)}</ul></div>;
}
