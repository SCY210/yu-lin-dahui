import type {Event} from '../lib/domain/types';
import type {ClubData} from '../lib/contracts/club';
import {bookingCapacity,bookingOpenings,bookingRows} from '../lib/domain/booking-signups';
import {bookingParts} from '../lib/domain/booking-advancers';
import {fitParts,partEpoch,partsFit,type CourtPart} from './court-parts-model';
import {feeMembers} from '../lib/domain/fee-transfers';
import {plannedEpoch,plannedInterval} from '../lib/time-planning';
import {guestNote} from '../lib/client/guests';
import {dt,hm,text,halfTimed,choice,money,number,why} from './form-fields';

type Court=ClubData['bookings'][number];
import type {SchedulingContext} from './event-scheduling';
export type CourtFormContext=Pick<SchedulingContext,'data'|'open'|'setDanger'|'name'>;

/** The organiser's court and 加位 forms of one activity, opened from its 管理 dialog (app/event-manage.tsx) and from the
 * competition's court card (app/tournament-signup.tsx). */
export function courtForms(e:Event&{mapUrl?:string},ctx:CourtFormContext,now:number){
 const {data,open}=ctx;
 const courts:Court[]=data.bookings.filter(b=>b.eventId===e.id).slice().sort((a,b)=>a.start-b.start||a.name.localeCompare(b.name));
 const realCourts=courts.filter(b=>!b.extra);
 const name=(id:string)=>{const note=guestNote(data.players as never,id);return ctx.name(id)+(note?' · '+note:'')};
 const cancelCourt=(b:Court)=>ctx.setDanger({action:'bookingCancel',payload:{bookingId:b.id},title:(b.extra?'取消加位 · ':'取消场地 · ')+b.name,description:b.extra?'将取消这个加位时段的正式和候补名单，其他场地和接龙保留。已有确认分摊时，请重新确认费用。':'将取消这个场地的正式和候补接龙、对应场地费及尚未开打的相关对局。其他场地保留。已有确认分摊时，请重新确认费用。已有比赛或参加记录的场地需先核对历史。',reason:'取消场地'});
 const bookingForm=(b?:Court)=>{
  const plan=plannedInterval(b?.start??e.start,b?.end??e.end);
  open(b?'修改场地与时段':'添加场地与时段',b?'bookingEdit':'booking',{...(b?{bookingId:b.id}:{eventId:e.id}),name:b?.name??`${realCourts.length+1}号场`,venue:b?.venue??e.venue,address:b?.address??e.address,navigationUrl:b?.mapUrl??e.mapUrl,navigationVenue:b?.venue??e.venue,start:dt(plan.start),end:dt(plan.end),pricing:b?.pricing??'hourly',cents:b?.cents??690,signupCapacity:b?bookingCapacity(b as never,e):Math.min(e.capacity,8),parts:b?bookingParts(b as never).map(p=>({start:dt(p.start),advancedBy:p.advancedBy??''})):[{start:dt(plan.start),advancedBy:''}],reason:b?'调整场地时段':'新增场地时段'},[text('name','场地名称'),{key:'venue',label:'球馆',type:'venue'},halfTimed('start','开始'),halfTimed('end','结束'),number('signupCapacity','本场接龙人数上限'),choice('pricing','计价方式',[['hourly','每小时'],['total','时段总价']]),money('cents','价格 · 欧元'),{key:'parts',label:'每一段的时间和约场人',type:'court-parts',options:feeMembers(data.players as never)},why],(v:Record<string,unknown>)=>{
   // Each part's time and booker as they fit the slot; the first booker is the slot's, the others are handovers.
   const {parts:raw,...rest}=v as Record<string,unknown>&{parts:CourtPart[]},parts=fitParts(String(v.start),String(v.end),raw);
   if(!partsFit(String(v.start),String(v.end),parts))throw new Error('每一段至少 1 小时，请拖动分界点调整');
   return {...rest,start:plannedEpoch(String(v.start),plan.start),end:plannedEpoch(String(v.end),plan.end),...(parts[0].advancedBy?{advancedBy:parts[0].advancedBy}:{}),handovers:parts.slice(1).map(p=>({at:partEpoch(p.start),...(p.advancedBy?{advancedBy:p.advancedBy}:{})}))};
  },'每个场地时段独立接龙与候补。新增时段超出活动时间时，会自动扩展活动起止时间。');
 };
 // 加位 (docs/EXTRA_PLACES.md): extra places for a time window, by default from the first time a court ends to the next
 // court starting after it (the hour between two courts).
 const extraForm=(b?:Court)=>{
  const ends=[...new Set(realCourts.map(x=>x.end))].filter(t=>t<e.end).sort((x,y)=>x-y),later=(t:number):number|undefined=>realCourts.map(x=>x.start).filter(x=>x>t).sort((x,y)=>x-y)[0];
  const gap=ends.find(t=>later(t)!==undefined),start=b?.start??gap??e.start,end=b?.end??(gap!==undefined?later(gap):undefined)??Math.min(e.end,start+3600000);
  const plan=plannedInterval(start,end),venues=[...new Set(realCourts.map(x=>x.venue??e.venue))] as string[];
  open(b?'调整加位':'开启加位','extraSlot',{eventId:e.id,...(b?{bookingId:b.id}:{}),start:dt(plan.start),end:dt(plan.end),signupCapacity:b?bookingCapacity(b as never,e):4,venue:b?.venue??e.venue,reason:b?'调整加位':'开启加位'},[halfTimed('start','开始'),halfTimed('end','结束'),number('signupCapacity','加几个人'),...(venues.length>1?[choice('venue','球馆',venues.map(v=>[v,v]))]:[]),why],(v:Record<string,unknown>)=>({...v,start:plannedEpoch(String(v.start),plan.start),end:plannedEpoch(String(v.end),plan.end),signupCapacity:Number(v.signupCapacity)}),'加位不是一块场：这段时间加位的人和当时在场的道友一起在本球馆的场地上轮换，一起分摊这段时间的场费。宗主、副宗主和活动创建者可以直接添加名单，道友也可以自己接龙；满了按接龙顺序候补。');
 };
 // Where each court still has room, from now on (docs/court-signup.md).
 const openings=(b:Court)=>bookingOpenings(bookingRows(data as never,b.id),b.start,b.end,bookingCapacity(b as never,e)).filter(o=>o.end>now);
 const openingsText=(b:Court)=>{const list=openings(b);return list.length?'还能接：'+list.map(o=>`${hm(o.start)}–${hm(o.end)} 余 ${o.free} 位`).join('，'):'本场已满，再接龙会进入候补；同球馆别的场地有空位会直接接过去'};
 // Who the organiser can add to a 加位: anyone enabled with no other signup of this activity overlapping its window,
 // this activity's players first in signup order, each with the slots they already have.
 const extraAddForm=(b:Court)=>{
  type Slot={bookingId:string;status:string;arrival:number;departure:number};type Reg={eventId:string;playerId:string;status:string;sequence:number;bookingSignups?:Slot[]};type Person={id:string;name:string;enabled:boolean;guestEventId?:string};
  const regs=(data.registrations as unknown as Reg[]).filter(r=>r.eventId===e.id),slots=(id:string)=>regs.find(r=>r.playerId===id)?.bookingSignups?.filter(x=>x.status!=='cancelled')??[];
  const free=(p:Person)=>p.enabled&&(!p.guestEventId||p.guestEventId===e.id)&&!slots(p.id).some(x=>x.bookingId===b.id||x.arrival<b.end&&x.departure>b.start);
  const seq=(id:string)=>regs.find(r=>r.playerId===id&&r.status!=='cancelled')?.sequence??Infinity;
  const label=(id:string)=>{const list=slots(id).map(x=>(courts.find(c=>c.id===x.bookingId)?.name??'')+' '+hm(x.arrival)+'–'+hm(x.departure));return name(id)+(list.length?' · '+list.join('、'):'')};
  const options=(data.players as unknown as Person[]).filter(free).sort((x,y)=>seq(x.id)-seq(y.id)||x.name.localeCompare(y.name,'zh-CN')).map(p=>[p.id,label(p.id)]);
  open('添加加位名单 · '+hm(b.start)+'–'+hm(b.end),'extraAdd',{bookingId:b.id,playerIds:[],reason:'添加加位名单'},[{key:'playerIds',label:'选择球友',type:'checklist',options},why],v=>{if(!(v.playerIds as string[]|undefined)?.length)throw new Error('请至少选一位球友');return v},`${b.venue??e.venue} · ${hm(b.start)}–${hm(b.end)}。${openingsText(b)}。已接这段时间其他场地的球友不会列出；超出人数的会进入候补。`);
 };
 return {courts,realCourts,bookingForm,extraForm,extraAddForm,cancelCourt,openings,openingsText};
}
