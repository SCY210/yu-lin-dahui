import {z} from 'zod';
import {authorizeEventAction} from './permissions';
import {editReason} from './edit-reason';
import {businessTimestamp} from './timestamp';
import {applyCourtSignup} from './court-commands';
import {bookingOccupancy,bookingRows} from './booking-signups';
import {fail,type Account,type Booking,type State} from './types';

/** 加位 (docs/EXTRA_PLACES.md): the 宗主, a 副宗主 or the activity's creator lets a number of extra people play during a
 * time window, typically the hour between two courts. It is stored as a booking marked `extra` so it keeps its own
 * signup list, waiting list, promotions, reminders and cancellations; but it is no court: it costs nothing, holds no
 * matches, cannot be claimed and is not counted as a court. Its players are present at the venue then, so the usual
 * venue-wide rotation puts them on the real courts and the usual fee split has them share those courts' cost. */
export const isCourt=(b:Pick<Booking,'extra'>)=>!b.extra;
export const EXTRA_NAME='加位';
const id=z.string().min(1).max(100);
const schemas={
 extraSlot:z.object({eventId:id,bookingId:id.optional(),start:businessTimestamp,end:businessTimestamp,signupCapacity:z.number().int().min(1).max(50),venue:z.string().trim().min(1).max(120).optional(),reason:editReason}),
 extraAdd:z.object({bookingId:id,playerIds:z.array(id).min(1).max(30),reason:editReason}),
};

export async function applyExtraPlaces(s:State,a:Account,action:string,input:unknown,now:number){
 if(action==='extraSlot'){
  const p=schemas.extraSlot.parse(input);authorizeEventAction(s,a,action,p);
  const e=s.events.find(x=>x.id===p.eventId&&x.deletedAt===undefined)??fail('活动不存在或已删除');
  if(e.tournament)fail('比赛活动不能加位');
  if(['ended','cancelled'].includes(e.status))fail('活动已结束');
  if(p.end<=p.start)fail('结束必须晚于开始');
  if(p.start<e.start||p.end>e.end)fail('加位时段要在活动时间内');
  const venue=p.venue??e.venue;
  if(!s.bookings.some(b=>b.eventId===e.id&&isCourt(b)&&(b.venue??e.venue)===venue&&b.start<p.end&&b.end>p.start))fail('这段时间这个球馆没有场地，加位的人没有地方打');
  const b=p.bookingId?s.bookings.find(x=>x.id===p.bookingId&&x.eventId===e.id)??fail('加位不存在或已取消'):undefined;
  if(b){
   if(!b.extra)fail('这是场地，请用场地设置修改');
   const rows=bookingRows(s,b.id);
   if(p.signupCapacity<bookingOccupancy(rows,b.start,b.end).peak)fail('人数不能少于已正式加位的人数');
   if(rows.some(x=>x.arrival<p.start||x.departure>p.end))fail('已有加位时间超出新时段，请先调整');
   Object.assign(b,{start:p.start,end:p.end,signupCapacity:p.signupCapacity});
   if(venue===e.venue)delete b.venue;else b.venue=venue;
  }else{
   if(s.bookings.filter(x=>x.eventId===e.id).length>=100)fail('每次活动最多100个场地时段');
   s.bookings.push({id:crypto.randomUUID(),eventId:e.id,name:EXTRA_NAME,start:p.start,end:p.end,pricing:'total',cents:0,signupCapacity:p.signupCapacity,extra:true,...(venue!==e.venue?{venue}:{})});
  }
  s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action,reason:p.reason||(b?'调整加位':'开启加位'),changes:{eventId:e.id,bookingId:b?.id,start:p.start,end:p.end,signupCapacity:p.signupCapacity,venue}});
  return true;
 }
 if(action==='extraAdd'){
  const p=schemas.extraAdd.parse(input);authorizeEventAction(s,a,action,p);
  const b=s.bookings.find(x=>x.id===p.bookingId)??fail('加位不存在或已取消');
  if(!b.extra)fail('只能往加位里直接加人');
  // Each one is an ordinary signup for the whole window by the organiser, in the order chosen: places go first come
  // first served and the rest wait on the list, exactly as if they had signed up one by one.
  for(const playerId of [...new Set(p.playerIds)]){
   try{await applyCourtSignup(s,a,'courtRegister',{bookingId:b.id,playerId,arrival:b.start,departure:b.end,note:''},now)}
   catch(error){const name=s.players.find(x=>x.id===playerId)?.name??'道友';fail(name+'：'+(error instanceof Error?error.message.replace(/^\d{3}: /,''):'无法加位'))}
  }
  return true;
 }
 return false;
}
