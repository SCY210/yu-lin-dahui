'use client';
import {useState,type ReactNode} from 'react';
import {Clock,MapPin,Pencil,Plus,Settings2,Trash2,UserPlus,Users} from 'lucide-react';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import EventRankingToggle from './event-ranking';
import {eventFormat,formatLabel} from '../lib/domain/match-format';
import {eventGamePoints,gamePointsOptions} from '../lib/domain/game-points';
import {canCancelEventCourt} from '../lib/domain/permissions';
import {bookingCapacity,bookingRows} from '../lib/domain/booking-signups';
import {bookingCents} from '../lib/domain/money';
import {plannedEpoch} from '../lib/time-planning';
import {useActivityClock} from '../lib/client/use-activity-clock';
import {courtForms} from './event-court-forms';
import {Pick,choice,dt,euro,fmt,hm,labels,number,text,why} from './ui';
import type {Event} from '../lib/domain/types';
import type {SchedulingContext} from './event-scheduling';
import './event-manage.css';

type EditForm={eventId:string;title:string;gamePoints?:string;matchFormat:'singles'|'doubles'|'practice';practiceShuttleCents?:number;venue:string;address:string;capacity:number;cancelDeadline:string;note:string};
const statuses=['draft','open','locked','live','ended','cancelled'];

/** 活动管理 (docs/EVENT_MANAGE.md): the organiser's one place for an activity, a dialog opened from the 管理 button in
 * the activity's header. It shows everything about the activity and opens the form that changes each part: the
 * activity's details, its state and points-match switch, its courts and 加位, and deleting it. Opening a form closes
 * the dialog. Shown to the owner, the admins and the activity's creator (canManageEvent). */
export default function EventManage({e,ctx}:{e:Event&{mapUrl?:string};ctx:SchedulingContext}){
 const [shown,setShown]=useState(false);
 const now=useActivityClock(e),{data}=ctx;
 // Forms and confirmations open in their own dialog, on top of the page.
 const handOff:SchedulingContext={...ctx,open:(...args)=>{setShown(false);ctx.open(...args)},setDanger:danger=>{setShown(false);ctx.setDanger(danger)}};
 const {courts,bookingForm,extraForm,extraAddForm,cancelCourt}=courtForms(e,handOff,now);
 const real=courts.filter(b=>!b.extra),extras=courts.filter(b=>b.extra);
 const over=['ended','cancelled'].includes(e.status),practice=eventFormat(e)==='practice',canCancel=canCancelEventCourt(data.me,e);
 const people=(id:string)=>bookingRows(data,id).filter(r=>r.status==='confirmed').length;
 const editEvent=()=>handOff.open('编辑活动信息','eventEdit',{eventId:e.id,title:e.automaticTitle?'':e.title,...(e.tournament?{}:{gamePoints:String(eventGamePoints(e))}),matchFormat:eventFormat(e),venue:e.venue,address:e.address,navigationUrl:e.mapUrl,navigationVenue:e.venue,capacity:e.capacity,practiceShuttleCents:e.practiceShuttleCents??200,cancelDeadline:dt(e.cancelDeadline),note:e.note,reason:''},[text('title','活动名称（留空按日期和类型自动命名）'),choice('matchFormat','活动类型',e.tournament?[['doubles','双打'],['singles','单打']]:[['doubles','双打'],['singles','单打'],['practice','练球']]),...(e.tournament?[]:[{...choice('gamePoints','每局分制',gamePointsOptions),whenNot:{key:'matchFormat',value:'practice'}}]),{key:'venue',label:'球馆',type:'venue'},number('capacity','未单独设置的场地默认上限'),{...text('note','活动说明 / 具体练习内容'),type:'textarea',requiredWhen:{key:'matchFormat',value:'practice'}},{key:'practiceShuttleCents',label:'单颗球价 · 欧元',type:'money',min:0,when:{key:'matchFormat',value:'practice'}},why],raw=>{const v=raw as EditForm;
  // A blank name goes back to the automatic one; an unchanged name stays as it is.
  const {title,...rest}=v,name=title.trim();
  return {...rest,...(!name?{autoTitle:true}:name!==e.title?{title:name}:{}),gamePoints:v.gamePoints===undefined||v.matchFormat==='practice'?undefined:Number(v.gamePoints),cancelDeadline:plannedEpoch(v.cancelDeadline,e.cancelDeadline)};
 },'活动时间跟着场地时段自动调整，请在下面的「场地与时段」里改。');
 const deleteEvent=()=>handOff.setDanger({action:'deleteEvent',payload:{eventId:e.id},title:'删除活动「'+e.title+'」',description:'活动及其接龙、分组、费用将从列表移除。已完成比赛的历史战绩与积分保留，可从活动页的“已删除活动”恢复。',reason:'删除活动'});
 const when=fmt(e.start,{month:'numeric',day:'numeric',weekday:'short'})+' '+hm(e.start)+'–'+hm(e.end);
 return <>
  <button type="button" className="event-manage-trigger" aria-haspopup="dialog" onClick={()=>setShown(true)}><Settings2 size={16}/>管理</button>
  <Dialog open={shown} onOpenChange={setShown}><DialogContent className="app-dialog event-manage-dialog" showCloseButton>
   <DialogHeader><DialogTitle>活动管理</DialogTitle><DialogDescription>{e.title} · {when}</DialogDescription></DialogHeader>
   <div className="em-body">
    <Section title="活动信息" action={<button type="button" className="em-edit" disabled={ctx.busy} onClick={editEvent}><Pencil size={14}/>编辑</button>}>
     <dl className="em-facts">
      <Fact label="名称">{e.title}{e.automaticTitle&&<small>自动命名</small>}</Fact>
      <Fact label="类型">{formatLabel(eventFormat(e))}{!practice&&!e.tournament&&' · '+eventGamePoints(e)+' 分制'}{practice&&' · 单颗球 '+euro(e.practiceShuttleCents??200)}</Fact>
      <Fact label="时间">{when}<small>随场地时段</small></Fact>
      <Fact label="球馆">{e.venue}</Fact>
      <Fact label="人数">默认每场 {e.capacity} 人</Fact>
      {e.note&&<Fact label="说明"><span className="em-note">{e.note}</span></Fact>}
     </dl>
    </Section>
    <Section title="状态与积分">
     <div className="em-status">
      <label><span>活动状态</span><Pick label="活动状态" value={e.status} options={Object.entries(labels).filter(([k])=>statuses.includes(k)).map(([key,label])=>[key,String(label)])} onChange={(status:string)=>ctx.send('eventStatus',{eventId:e.id,status})}/></label>
      <EventRankingToggle e={e} ctx={handOff}/>
     </div>
    </Section>
    <Section title={e.tournament?'比赛场地':'场地与时段'} count={real.length}>
     <ul className="em-list">{real.map(b=><li key={b.id}>
      <div className="em-item"><strong>{b.name}</strong><span><Clock size={12}/>{fmt(b.start,{month:'numeric',day:'numeric'})} {hm(b.start)}–{hm(b.end)}</span><span><MapPin size={12}/>{b.venue??e.venue}</span><span><Users size={12}/>{people(b.id)} / {bookingCapacity(b as never,e)} 人 · 场费 {euro(bookingCents(b))}</span></div>
      <div className="em-item-actions"><button type="button" className="ghost" disabled={ctx.busy} onClick={()=>bookingForm(b)}>设置</button>{canCancel&&<button type="button" className="ghost danger" disabled={ctx.busy} onClick={()=>cancelCourt(b)}>取消</button>}</div>
     </li>)}</ul>
     <button type="button" className="ev-add-court em-add" disabled={ctx.busy} onClick={()=>bookingForm()}><Plus size={16}/>添加场地 / 时段</button>
    </Section>
    {!e.tournament&&(real.length>0||extras.length>0)&&<Section title="加位" count={extras.length} hint="两块场之间的空档，让额外的人和在场道友一起轮换，分摊这段场费。">
     {extras.length>0&&<ul className="em-list">{extras.map(b=><li key={b.id}>
      <div className="em-item"><strong>{b.name}</strong><span><Clock size={12}/>{hm(b.start)}–{hm(b.end)}</span><span><Users size={12}/>{people(b.id)} / {bookingCapacity(b as never,e)} 人</span></div>
      <div className="em-item-actions"><button type="button" className="ghost" disabled={ctx.busy||over} onClick={()=>extraAddForm(b)}>添加名单</button><button type="button" className="ghost" disabled={ctx.busy} onClick={()=>extraForm(b)}>设置</button>{canCancel&&<button type="button" className="ghost danger" disabled={ctx.busy} onClick={()=>cancelCourt(b)}>取消</button>}</div>
     </li>)}</ul>}
     {real.length>0&&!over&&<button type="button" className="ev-add-court em-add" disabled={ctx.busy} onClick={()=>extraForm()}><UserPlus size={16}/>开启加位</button>}
    </Section>}
    <div className="em-danger"><div><strong>删除活动</strong><small>历史战绩与积分保留，可以恢复。</small></div><button type="button" className="ghost danger" disabled={ctx.busy} onClick={deleteEvent}><Trash2 size={15}/>删除</button></div>
   </div>
  </DialogContent></Dialog>
 </>;
}

function Section({title,count,hint,action,children}:{title:string;count?:number;hint?:string;action?:ReactNode;children:ReactNode}){
 return <section className="em-section"><header><h3>{title}{count!==undefined&&<b>{count}</b>}</h3>{action}</header>{hint&&<p className="em-hint">{hint}</p>}{children}</section>;
}
function Fact({label,children}:{label:string;children:ReactNode}){
 return <div><dt>{label}</dt><dd>{children}</dd></div>;
}
