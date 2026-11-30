'use client';
import {Plus,MapPin,Clock,UserPlus} from 'lucide-react';
import {canManageEvent,canCancelEventCourt} from '../lib/domain/permissions';
import {signupClosesAt} from '../lib/domain/event-lifecycle';
import {guestNote} from '../lib/client/guests';
import {bookingCapacity,bookingOccupancy,bookingOpenings,bookingRows} from '../lib/domain/booking-signups';
import {bookingCents} from '../lib/domain/money';
import {bookingParts} from '../lib/domain/booking-advancers';
import {fitParts,partEpoch,partsFit,type CourtPart} from './court-parts-model';
import {feeMembers} from '../lib/domain/fee-transfers';
import {findVenue,googleMapsUrl} from '../lib/venues';
import {plannedEpoch,plannedInterval} from '../lib/time-planning';
import {dt,fmt,hm,euro,text,halfTimed,choice,money,number,why} from './ui';
import {Avatar} from './avatar';
import CancelRegistration from './cancel-registration';
import TournamentSignup from './tournament-signup';
import Disclosure from './disclosure';
import BookingClaims from './booking-claims';
import {friendSignupForm} from './friend-signup-form';
import {useActivityClock} from '../lib/client/use-activity-clock';
import {useSectionFocus} from './section-focus';
import type {ClubData} from '../lib/contracts/club';
type CourtView=ClubData['bookings'][number];
type SignupForm={bookingId:string;playerId:string;arrival:string;departure:string;note:string};
import './event-court-signup.css';

export default function EventCourtSignup({e,ctx,rules}:any){
 const joined=(ctx.data.registrations as {eventId:string;playerId:string;status:string}[]).some(r=>r.eventId===e.id&&r.playerId===ctx.data.me.playerId&&r.status!=='cancelled');
 const {data,open,openProfile}=ctx,manager=canManageEvent(data.me,e),name=(id:string)=>{const note=guestNote(data.players,id);return ctx.name(id)+(note?' · '+note:'')};
 const closes=signupClosesAt(e),now=useActivityClock({...e,start:closes}),closed=now>=closes;
 const courts=data.bookings.filter((b:any)=>b.eventId===e.id).slice().sort((a:any,b:any)=>a.start-b.start||a.name.localeCompare(b.name));
 // One court booked by members in turn is one slot; its card names each booker with their time.
 const bookers=(b:CourtView)=>{const parts=bookingParts(b);return parts.map(p=>(p.advancedBy?ctx.name(p.advancedBy):'待认领')+(parts.length>1?' '+hm(p.start)+'–'+hm(p.end):'')).join(' · ')};
 const own=(id:string)=>manager||data.players.find((p:any)=>p.id===id)?.ownerId===data.me.id;
 const owned=data.players.filter((p:{id:string;enabled:boolean;guestEventId?:string})=>own(p.id)&&p.enabled&&(!p.guestEventId||p.guestEventId===e.id));
 const addFriend=(b?:CourtView,preferExisting=false)=>{const form=friendSignupForm(e,data,now,b,preferExisting);if(form)open(form.title,'friendSignup',form.values,form.fields,form.convert,form.description)};
 const cancelCourt=(b:CourtView)=>ctx.setDanger({action:'bookingCancel',payload:{bookingId:b.id},title:(b.extra?'取消加位 · ':'取消场地 · ')+b.name,description:b.extra?'将取消这个加位时段的正式和候补名单，其他场地和接龙保留。已有确认分摊时，请重新确认费用。':'将取消这个场地的正式和候补接龙、对应场地费及尚未开打的相关对局。其他场地保留。已有确认分摊时，请重新确认费用。已有比赛或参加记录的场地需先核对历史。',reason:'取消场地'});
 const bookingForm=(b?:any)=>{
  const plan=plannedInterval(b?.start??e.start,b?.end??e.end);
  open(b?'修改场地与时段':'添加场地与时段',b?'bookingEdit':'booking',{...(b?{bookingId:b.id}:{eventId:e.id}),name:b?.name??`${courts.length+1}号场`,venue:b?.venue??e.venue,address:b?.address??e.address,navigationUrl:b?.mapUrl??e.mapUrl,navigationVenue:b?.venue??e.venue,start:dt(plan.start),end:dt(plan.end),pricing:b?.pricing??'hourly',cents:b?.cents??690,signupCapacity:b?bookingCapacity(b,e):Math.min(e.capacity,8),parts:b?bookingParts(b).map(p=>({start:dt(p.start),advancedBy:p.advancedBy??''})):[{start:dt(plan.start),advancedBy:''}],reason:b?'调整场地时段':'新增场地时段'},[text('name','场地名称'),{key:'venue',label:'球馆',type:'venue'},halfTimed('start','开始'),halfTimed('end','结束'),number('signupCapacity','本场接龙人数上限'),choice('pricing','计价方式',[['hourly','每小时'],['total','时段总价']]),money('cents','价格 · 欧元'),{key:'parts',label:'每一段的时间和约场人',type:'court-parts',options:feeMembers(data.players)},why],(v:Record<string,unknown>)=>{
   // Each part's time and booker as they fit the slot; the first booker is the slot's, the others are handovers.
   const {parts:raw,...rest}=v as Record<string,unknown>&{parts:CourtPart[]},parts=fitParts(String(v.start),String(v.end),raw);
   if(!partsFit(String(v.start),String(v.end),parts))throw new Error('每一段至少 1 小时，请拖动分界点调整');
   return {...rest,start:plannedEpoch(String(v.start),plan.start),end:plannedEpoch(String(v.end),plan.end),...(parts[0].advancedBy?{advancedBy:parts[0].advancedBy}:{}),handovers:parts.slice(1).map(p=>({at:partEpoch(p.start),...(p.advancedBy?{advancedBy:p.advancedBy}:{})}))};
  },'每个场地时段独立接龙与候补。新增时段超出活动时间时，会自动扩展活动起止时间。');
 };
 // 加位 (docs/EXTRA_PLACES.md): extra places for a time window, by default from the first time a court ends to the next
 // court starting after it (the hour between two courts).
 const realCourts:CourtView[]=courts.filter((b:CourtView)=>!b.extra);
 const extraForm=(b?:CourtView)=>{
  const ends=[...new Set(realCourts.map(x=>x.end))].filter(t=>t<e.end).sort((x,y)=>x-y),later=(t:number):number|undefined=>realCourts.map(x=>x.start).filter(x=>x>t).sort((x,y)=>x-y)[0];
  const gap=ends.find(t=>later(t)!==undefined),start=b?.start??gap??e.start,end=b?.end??(gap!==undefined?later(gap):undefined)??Math.min(e.end,start+3600000);
  const plan=plannedInterval(start,end),venues=[...new Set(realCourts.map((x:CourtView)=>x.venue??e.venue))] as string[];
  open(b?'调整加位':'开启加位','extraSlot',{eventId:e.id,...(b?{bookingId:b.id}:{}),start:dt(plan.start),end:dt(plan.end),signupCapacity:b?bookingCapacity(b,e):4,venue:b?.venue??e.venue,reason:b?'调整加位':'开启加位'},[halfTimed('start','开始'),halfTimed('end','结束'),number('signupCapacity','加几个人'),...(venues.length>1?[choice('venue','球馆',venues.map(v=>[v,v]))]:[]),why],(v:Record<string,unknown>)=>({...v,start:plannedEpoch(String(v.start),plan.start),end:plannedEpoch(String(v.end),plan.end),signupCapacity:Number(v.signupCapacity)}),'加位不是一块场：这段时间加位的人和当时在场的道友一起在本球馆的场地上轮换，一起分摊这段时间的场费。宗主、副宗主和活动创建者可以直接添加名单，道友也可以自己接龙；满了按接龙顺序候补。');
 };
 // Who the organiser can add to a 加位: anyone enabled with no other signup of this activity overlapping its window,
 // this activity's players first in signup order, each with the slots they already have.
 const extraAddForm=(b:CourtView)=>{
  type Slot={bookingId:string;status:string;arrival:number;departure:number};type Reg={eventId:string;playerId:string;status:string;sequence:number;bookingSignups?:Slot[]};type Person={id:string;name:string;enabled:boolean;guestEventId?:string};
  const regs=(data.registrations as Reg[]).filter(r=>r.eventId===e.id),slots=(id:string)=>regs.find(r=>r.playerId===id)?.bookingSignups?.filter(x=>x.status!=='cancelled')??[];
  const free=(p:Person)=>p.enabled&&(!p.guestEventId||p.guestEventId===e.id)&&!slots(p.id).some(x=>x.bookingId===b.id||x.arrival<b.end&&x.departure>b.start);
  const seq=(id:string)=>regs.find(r=>r.playerId===id&&r.status!=='cancelled')?.sequence??Infinity;
  const label=(id:string)=>{const list=slots(id).map(x=>(courts.find((c:CourtView)=>c.id===x.bookingId)?.name??'')+' '+hm(x.arrival)+'–'+hm(x.departure));return name(id)+(list.length?' · '+list.join('、'):'')};
  const options=(data.players as Person[]).filter(free).sort((x,y)=>seq(x.id)-seq(y.id)||x.name.localeCompare(y.name,'zh-CN')).map(p=>[p.id,label(p.id)]);
  open('添加加位名单 · '+hm(b.start)+'–'+hm(b.end),'extraAdd',{bookingId:b.id,playerIds:[],reason:'添加加位名单'},[{key:'playerIds',label:'选择球友',type:'checklist',options},why],(v:{playerIds:string[]})=>{if(!v.playerIds?.length)throw new Error('请至少选一位球友');return v},`${b.venue??e.venue} · ${hm(b.start)}–${hm(b.end)}。${openingsText(b)}。已接这段时间其他场地的球友不会列出；超出人数的会进入候补。`);
 };
 // A registration reminder or home to-do brings the viewer's court card into view: the slot it names, else the first
 // slot the viewer signed up for (docs/JUMP_TO_MATCH.md).
 useSectionFocus(e.id,'mine',focus=>{
  const court=courts.find((b:CourtView)=>b.id===focus.bookingId)??courts.find((b:CourtView)=>bookingRows(data,b.id).some(x=>x.playerId===data.me.playerId));
  return court?'court-'+court.id:undefined;
 });
 // A competition has one signup for the whole event; its courts are only managed here (app/tournament-signup.tsx).
 if(e.tournament)return <TournamentSignup e={e} ctx={ctx} rules={rules} courts={courts} editCourt={bookingForm} cancelCourt={cancelCourt} bookers={bookers}/>;
 // Where each court still has room, from now on (docs/court-signup.md): shown on its card and in the signup form.
 const openings=(b:CourtView)=>bookingOpenings(bookingRows(data,b.id),b.start,b.end,bookingCapacity(b,e)).filter(o=>o.end>now);
 const openingsText=(b:CourtView)=>{const list=openings(b);return list.length?'还能接：'+list.map(o=>`${hm(o.start)}–${hm(o.end)} 余 ${o.free} 位`).join('，'):'本场已满，再接龙会进入候补'};
 const register=(b:CourtView,playerId=data.me.playerId)=>{
  const r=data.registrations.find((r:any)=>r.eventId===e.id&&r.playerId===playerId),row=r?.bookingSignups?.find((x:any)=>x.bookingId===b.id&&x.status!=='cancelled'),plan=plannedInterval(b.start,b.end);
  const arrival=row?.arrival??plan.start,departure=row?.departure??plan.end;
  open(row?'修改本场接龙':'接龙 · '+b.name,'courtRegister',{bookingId:b.id,playerId,arrival:dt(arrival),departure:dt(departure),note:row?.note??''},[choice('playerId','球友 / 代报名',owned.map((p:{id:string;name:string})=>[p.id,p.name])),halfTimed('arrival','参加开始'),halfTimed('departure','参加结束'),text('note','备注')],(v:SignupForm)=>({...v,arrival:plannedEpoch(v.arrival,arrival),departure:plannedEpoch(v.departure,departure)}),`${b.venue??e.venue} · ${b.name} · ${hm(b.start)}–${hm(b.end)}。${openingsText(b)}。可报名多个不重叠时段，满员自动候补。`);
 };
 const proxyRegister=(b:CourtView)=>addFriend(b,true);
 const member=(r:ReturnType<typeof bookingRows>[number],i:number,b:CourtView)=>{const player=data.players.find((p:{id:string;guestEventId?:string})=>p.id===r.playerId);return <div className="signup-line signup-member-line" key={r.playerId}><button type="button" disabled={!!player?.guestEventId} className="signup-identity signup-avatar-link" aria-label={'查看'+name(r.playerId)+'的球员档案'} onClick={()=>openProfile(r.playerId)}><Avatar p={player??{name:name(r.playerId)}} size="signup-avatar"/><span className="signup-position">{i+1}</span></button><div className="grow"><strong><button type="button" disabled={!!player?.guestEventId} className="signup-name-link" onClick={()=>openProfile(r.playerId)}>{name(r.playerId)}</button>{player?.guestEventId&&<small className="badge">临时来宾</small>}</strong><p>{hm(r.arrival)}–{hm(r.departure)}{r.note?' · '+r.note:''}</p>{r.cancelRequested&&<small className="warning">已申请取消，等待处理</small>}</div>{own(r.playerId)&&<div className="actions compact"><button className="ghost" onClick={()=>register(b,r.playerId)}>修改</button><CancelRegistration e={b?{...e,start:b.start}:e} registration={r} bookingId={b?.id} ctx={ctx}/></div>}</div>};
 return <div className="ev-court-signup">{manager&&<div className="ev-add-row"><button type="button" className="ev-add-court" onClick={()=>bookingForm()}><Plus size={17}/>添加场地 / 时段</button>{realCourts.length>0&&!['ended','cancelled'].includes(e.status)&&<button type="button" className="ev-add-court ev-add-extra" onClick={()=>extraForm()}><UserPlus size={17}/>开启加位</button>}</div>}<div className="ev-court-list">{courts.map((b:CourtView)=>{
  const rows=bookingRows(data,b.id).sort((a:any,b:any)=>a.sequence-b.sequence),formal=rows.filter((x:any)=>x.status==='confirmed'),waiting=rows.filter((x:any)=>x.status==='waitlist'),me=rows.find((x:any)=>x.playerId===data.me.playerId),address=findVenue(b.venue??e.venue)?.address||b.address||e.address;
  return <section className={'ev-court-card'+(b.extra?' is-extra':'')} key={b.id} id={'court-'+b.id}><header><div><h3>{b.name}</h3><p><Clock size={14}/>{fmt(b.start,{month:'numeric',day:'numeric'})} · {hm(b.start)}–{hm(b.end)}</p>{b.extra?<p className="ev-extra-note">和当时在场的道友在本球馆各场轮换，一起分摊这段时间的场费</p>:(ctx.readOnly||e.status==='cancelled'||e.deletedAt!==undefined)&&<p className="ev-court-bookers">约场 {bookers(b)}</p>}<a href={b.mapUrl??googleMapsUrl(b.venue??e.venue,address)} target="_blank" rel="noopener noreferrer"><MapPin size={14}/>{b.venue??e.venue}</a></div><span className="ev-court-count"><small>高峰 </small>{bookingOccupancy(rows,b.start,b.end).peak}<small> / {bookingCapacity(b,e)} 人</small></span></header><div className="ev-court-controls"><span>{me?(me.status==='confirmed'?'我已报名':'我在候补'):'尚未报名'}{b.extra?' · 不另收场费':' · 场费 '+euro(bookingCents(b))}</span><div className="actions"><button className="primary" disabled={ctx.busy||['ended','cancelled'].includes(e.status)||(closed&&!manager&&!joined)} onClick={()=>register(b)}>{me?'修改我的接龙':closed&&!manager&&!joined?'报名已截止':'在此接龙'}</button><button type="button" className="secondary" disabled={ctx.busy||(closed&&!manager)||!friendSignupForm(e,data,now,b,true)} onClick={()=>proxyRegister(b)}><UserPlus size={15}/>代朋友接龙</button>{manager&&<>{b.extra&&<button type="button" className="ghost" disabled={ctx.busy||['ended','cancelled'].includes(e.status)} onClick={()=>extraAddForm(b)}>添加名单</button>}<button className="ghost" onClick={()=>b.extra?extraForm(b):bookingForm(b)}>设置</button>{canCancelEventCourt(data.me,e)&&<button type="button" className="ghost danger" disabled={ctx.busy} onClick={()=>cancelCourt(b)}>{b.extra?'取消加位':'取消场地'}</button>}</>}</div></div>{!ctx.readOnly&&!['ended','cancelled'].includes(e.status)&&e.deletedAt===undefined&&b.end>now&&<Openings list={openings(b)}/>}{!b.extra&&<BookingClaims b={b} e={e} ctx={ctx}/>}<div className="ev-roster-preview" aria-label={b.name+'已接龙球友头像'}>{[...formal,...waiting].slice(0,6).map(r=><button type="button" className="ev-roster-profile" disabled={!!data.players.find((p:{id:string;guestEventId?:string})=>p.id===r.playerId)?.guestEventId} key={r.playerId} aria-label={'查看'+name(r.playerId)+'的球员档案 · '+(r.status==='confirmed'?'正式':'候补')} onClick={()=>openProfile(r.playerId)}><Avatar p={data.players.find((p:{id:string})=>p.id===r.playerId)??{name:name(r.playerId)}} size="ev-roster-avatar"/></button>)}{formal.length+waiting.length>6&&<span className="ev-roster-more">+{formal.length+waiting.length-6}</span>}</div><Disclosure className="ev-roster-panel" label={'查看名单 · '+formal.length+'人正式'+(waiting.length?' · '+waiting.length+'人候补':'')+(rows.some(r=>r.cancelRequested)?' · 有取消申请':'')} defaultOpen={rows.some(r=>r.cancelRequested)}><div className="ev-court-roster"><h4>正式名单 <span>{formal.length} 人</span></h4>{formal.map((r,i)=>member(r,i,b))}{!formal.length&&<p className="ev-court-empty">还没有人接龙</p>}{waiting.length>0&&<><h4>候补 <span>{waiting.length} 人</span></h4>{waiting.map((r,i)=><div key={r.playerId}>{member(r,i,b)}{manager&&i>0&&<button className="ghost ev-queue-move" onClick={()=>open('调整本场候补顺序','courtMoveQueue',{bookingId:b.id,playerId:r.playerId,beforePlayerId:waiting[0].playerId,reason:''},[why])}>移到本场候补首位</button>}</div>)}</>}</div></Disclosure></section>;
 })}</div></div>;
}

/** The stretches of a court where a signup is still confirmed straight away, with the free places in each; when there
 * are none, a signup goes on the waiting list (docs/court-signup.md). */
function Openings({list}:{list:{start:number;end:number;free:number}[]}){
 if(!list.length)return <p className="ev-court-openings is-full">本场已满，再接龙会进入候补</p>;
 return <p className="ev-court-openings"><b>还能接</b>{list.map(o=><span key={o.start}>{hm(o.start)}–{hm(o.end)} · 余 {o.free} 位</span>)}</p>;
}
