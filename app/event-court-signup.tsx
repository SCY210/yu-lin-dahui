'use client';
import {MapPin,Clock,UserPlus} from 'lucide-react';
import {canManageEvent} from '../lib/domain/permissions';
import {signupClosesAt} from '../lib/domain/event-lifecycle';
import {guestNote} from '../lib/client/guests';
import {bookingCapacity,bookingOccupancy,bookingRows} from '../lib/domain/booking-signups';
import {bookingCents} from '../lib/domain/money';
import {bookingParts} from '../lib/domain/booking-advancers';
import {findVenue,googleMapsUrl} from '../lib/venues';
import {courtForms} from './event-court-forms';
import {signupRangeSpec,snappedTimes} from './signup-range-model';
import {fmt,hm,euro,text,choice,why} from './ui';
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
type SignupForm={bookingId:string;playerId:string;arrival:number;departure:number;note:string};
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
 const {bookingForm,extraAddForm,cancelCourt,openings}=courtForms(e,ctx,now);
 // A registration reminder or home to-do brings the viewer's court card into view: the slot it names, else the first
 // slot the viewer signed up for (docs/JUMP_TO_MATCH.md).
 useSectionFocus(e.id,'mine',focus=>{
  const court=courts.find((b:CourtView)=>b.id===focus.bookingId)??courts.find((b:CourtView)=>bookingRows(data,b.id).some(x=>x.playerId===data.me.playerId));
  return court?'court-'+court.id:undefined;
 });
 // A competition has one signup for the whole event; its courts are only managed here (app/tournament-signup.tsx).
 if(e.tournament)return <TournamentSignup e={e} ctx={ctx} rules={rules} courts={courts} editCourt={bookingForm} cancelCourt={cancelCourt} bookers={bookers}/>;
 // 接龙时间条 (app/signup-range.tsx): two hours a stop from the court's start (one for 宗主 and 副宗主); a signup saved at other times shows at
 // the nearest stops and is saved there.
 const register=(b:CourtView,playerId=data.me.playerId)=>{
  type Slot={bookingId:string;status:string;arrival:number;departure:number;note?:string};
  const r=(data.registrations as {eventId:string;playerId:string;bookingSignups?:Slot[]}[]).find(r=>r.eventId===e.id&&r.playerId===playerId),row=r?.bookingSignups?.find(x=>x.bookingId===b.id&&x.status!=='cancelled');
  const times=snappedTimes(signupRangeSpec(e,data,b,playerId),row?.arrival,row?.departure);
  open(row?'修改本场接龙':'接龙 · '+b.name,'courtRegister',{bookingId:b.id,playerId,...times,note:row?.note??''},[choice('playerId','球友 / 代报名',owned.map((p:{id:string;name:string})=>[p.id,p.name])),{key:'arrival',endKey:'departure',label:'参加时间',type:'signup-range',range:(v:SignupForm)=>signupRangeSpec(e,data,b,v.playerId)},text('note','备注')],undefined,`${b.venue??e.venue} · ${b.name} · ${fmt(b.start,{month:'numeric',day:'numeric'})} ${hm(b.start)}–${hm(b.end)}。可报名多个不重叠时段，满员自动候补。`);
 };
 const proxyRegister=(b:CourtView)=>addFriend(b,true);
 const member=(r:ReturnType<typeof bookingRows>[number],i:number,b:CourtView)=>{const player=data.players.find((p:{id:string;guestEventId?:string})=>p.id===r.playerId);return <div className="signup-line signup-member-line" key={r.playerId}><button type="button" disabled={!!player?.guestEventId} className="signup-identity signup-avatar-link" aria-label={'查看'+name(r.playerId)+'的球员档案'} onClick={()=>openProfile(r.playerId)}><Avatar p={player??{name:name(r.playerId)}} size="signup-avatar"/><span className="signup-position">{i+1}</span></button><div className="grow"><strong><button type="button" disabled={!!player?.guestEventId} className="signup-name-link" onClick={()=>openProfile(r.playerId)}>{name(r.playerId)}</button>{player?.guestEventId&&<small className="badge">临时来宾</small>}</strong><p>{hm(r.arrival)}–{hm(r.departure)}{r.note?' · '+r.note:''}</p>{r.cancelRequested&&<small className="warning">已申请取消，等待处理</small>}</div>{own(r.playerId)&&<div className="actions compact"><button className="ghost" onClick={()=>register(b,r.playerId)}>修改</button><CancelRegistration e={b?{...e,start:b.start}:e} registration={r} bookingId={b?.id} ctx={ctx}/></div>}</div>};
 return <div className="ev-court-signup"><div className="ev-court-list">{courts.map((b:CourtView)=>{
  const rows=bookingRows(data,b.id).sort((a:any,b:any)=>a.sequence-b.sequence),formal=rows.filter((x:any)=>x.status==='confirmed'),waiting=rows.filter((x:any)=>x.status==='waitlist'),me=rows.find((x:any)=>x.playerId===data.me.playerId),address=findVenue(b.venue??e.venue)?.address||b.address||e.address;
  return <section className={'ev-court-card'+(b.extra?' is-extra':'')} key={b.id} id={'court-'+b.id}><header><div><h3>{b.name}</h3><p><Clock size={14}/>{fmt(b.start,{month:'numeric',day:'numeric'})} · {hm(b.start)}–{hm(b.end)}</p>{b.extra?<p className="ev-extra-note">和当时在场的道友在本球馆各场轮换，一起分摊这段时间的场费</p>:(ctx.readOnly||e.status==='cancelled'||e.deletedAt!==undefined)&&<p className="ev-court-bookers">约场 {bookers(b)}</p>}<a href={b.mapUrl??googleMapsUrl(b.venue??e.venue,address)} target="_blank" rel="noopener noreferrer"><MapPin size={14}/>{b.venue??e.venue}</a></div><span className="ev-court-count"><small>高峰 </small>{bookingOccupancy(rows,b.start,b.end).peak}<small> / {bookingCapacity(b,e)} 人</small></span></header><div className="ev-court-controls"><span>{me?(me.status==='confirmed'?'我已报名':'我在候补'):'尚未报名'}{b.extra?' · 不另收场费':' · 场费 '+euro(bookingCents(b))}</span><div className="actions"><button className="primary" disabled={ctx.busy||['ended','cancelled'].includes(e.status)||(closed&&!manager&&!joined)} onClick={()=>register(b)}>{me?'修改我的接龙':closed&&!manager&&!joined?'报名已截止':'在此接龙'}</button><button type="button" className="secondary" disabled={ctx.busy||(closed&&!manager)||!friendSignupForm(e,data,now,b,true)} onClick={()=>proxyRegister(b)}><UserPlus size={15}/>代朋友接龙</button>{manager&&<>{b.extra&&<button type="button" className="ghost" disabled={ctx.busy||['ended','cancelled'].includes(e.status)} onClick={()=>extraAddForm(b)}>添加名单</button>}</>}</div></div>{!ctx.readOnly&&!['ended','cancelled'].includes(e.status)&&e.deletedAt===undefined&&b.end>now&&<Openings list={openings(b)}/>}{!b.extra&&<BookingClaims b={b} e={e} ctx={ctx}/>}<div className="ev-roster-preview" aria-label={b.name+'已接龙球友头像'}>{[...formal,...waiting].slice(0,6).map(r=><button type="button" className="ev-roster-profile" disabled={!!data.players.find((p:{id:string;guestEventId?:string})=>p.id===r.playerId)?.guestEventId} key={r.playerId} aria-label={'查看'+name(r.playerId)+'的球员档案 · '+(r.status==='confirmed'?'正式':'候补')} onClick={()=>openProfile(r.playerId)}><Avatar p={data.players.find((p:{id:string})=>p.id===r.playerId)??{name:name(r.playerId)}} size="ev-roster-avatar"/></button>)}{formal.length+waiting.length>6&&<span className="ev-roster-more">+{formal.length+waiting.length-6}</span>}</div><Disclosure className="ev-roster-panel" label={'查看名单 · '+formal.length+'人正式'+(waiting.length?' · '+waiting.length+'人候补':'')+(rows.some(r=>r.cancelRequested)?' · 有取消申请':'')} defaultOpen={rows.some(r=>r.cancelRequested)}><div className="ev-court-roster"><h4>正式名单 <span>{formal.length} 人</span></h4>{formal.map((r,i)=>member(r,i,b))}{!formal.length&&<p className="ev-court-empty">还没有人接龙</p>}{waiting.length>0&&<><h4>候补 <span>{waiting.length} 人</span></h4>{waiting.map((r,i)=><div key={r.playerId}>{member(r,i,b)}{manager&&i>0&&<button className="ghost ev-queue-move" onClick={()=>open('调整本场候补顺序','courtMoveQueue',{bookingId:b.id,playerId:r.playerId,beforePlayerId:waiting[0].playerId,reason:''},[why])}>移到本场候补首位</button>}</div>)}</>}</div></Disclosure></section>;
 })}</div></div>;
}

/** The stretches of a court where a signup is still confirmed straight away, with the free places in each; when there
 * are none, a signup goes on the waiting list (docs/court-signup.md). */
function Openings({list}:{list:{start:number;end:number;free:number}[]}){
 if(!list.length)return <p className="ev-court-openings is-full">本场已满，再接龙会进入候补；同球馆别的场地有空位会直接接过去</p>;
 return <p className="ev-court-openings"><b>还能接</b>{list.map(o=><span key={o.start}>{hm(o.start)}–{hm(o.end)} · 余 {o.free} 位</span>)}</p>;
}
