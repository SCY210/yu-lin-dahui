import {freeMost} from '../domain/free-days';
import {feeMembers} from '../domain/fee-transfers';
import type {Event,Player,Registration} from '../domain/types';
import {madridDateTime,madridEpoch} from '../time-planning';

/** 总结里算的人：已启用、不是来宾的道友 */
export function freeMembers(players:readonly (Pick<Player,'id'|'name'|'enabled'|'guestEventId'|'profile'|'avatarId'>&{guest?:boolean})[]){
 const known=new Map(players.map(p=>[p.id,p]));
 return feeMembers([...players]).map(([id,name])=>({id,name,gender:known.get(id)?.profile?.gender,avatarId:known.get(id)?.avatarId}));
}
/** 日历上的活动标记：那天的日期、时间，和本人接龙了没有 */
export function freeEventMarks(events:readonly Pick<Event,'id'|'start'|'end'|'status'|'deletedAt'>[],registrations:readonly Pick<Registration,'eventId'|'playerId'|'status'>[],playerId:string){
 const mine=new Set(registrations.filter(r=>r.playerId===playerId&&r.status!=='cancelled').map(r=>r.eventId));
 return events.filter(e=>e.deletedAt===undefined&&e.status!=='cancelled'&&e.status!=='draft').map(e=>{const [day,from]=madridDateTime(e.start).split('T');return {id:e.id,day,time:`${from}–${madridDateTime(e.end).split('T')[1]}`,joined:mine.has(e.id)}});
}
/** 「用这个时间创建活动」先填好的起止时间，最多 freeMost 小时，表单里还能改 */
export function freeEventTime(day:string,from:number,to:number){
 const at=(hour:number)=>madridEpoch(`${day}T${String(hour).padStart(2,'0')}:00`);
 return {start:at(from),end:at(Math.min(to,from+freeMost))};
}
