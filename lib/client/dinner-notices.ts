import {dinnerNoticeStands,settledPlace,type DinnerSubject} from '../domain/dinner';
import type {DinnerRelay,Event} from '../domain/types';

/** An unread 赛后聚餐 notice of the viewer (unreadDinnerNotices, lib/reminder-store.ts). */
export type DinnerNotice={id:string;eventId:string;title:string;createdAt:number}&DinnerSubject;
type DinnerEvent=Pick<Event,'id'|'title'|'status'|'deletedAt'|'dinner'>;
const recent=7*86400000;

/** Changes when a dinner on this page gets a settled place, another time or a bill, which is when the notices are read
 * again. Empty without a recent dinner: the popup is then neither loaded nor asked for. */
export function dinnerSignature(events:readonly DinnerEvent[],now:number){
 return events.flatMap(e=>{
  const relay=e.dinner;
  if(!relay||e.deletedAt!==undefined||e.status==='cancelled'||Math.max(relay.time,...(relay.bills??[]).map(bill=>bill.at))<now-recent)return [];
  const place=settledPlace(relay),marks=[...(place?[place.id+'@'+relay.time]:[]),...(relay.bills??[]).map(bill=>bill.id)];
  return marks.length?[e.id+':'+marks.join(',')]:[];
 }).join('|');
}
/** The oldest notice that still tells this member something, with its dinner. */
export function currentDinnerNotice(notices:readonly DinnerNotice[],events:readonly DinnerEvent[],playerId:string,now:number):{notice:DinnerNotice;event:DinnerEvent;relay:DinnerRelay}|undefined{
 for(const notice of [...notices].sort((a,b)=>a.createdAt-b.createdAt)){
  const event=events.find(e=>e.id===notice.eventId);
  if(event?.dinner&&event.deletedAt===undefined&&event.status!=='cancelled'&&dinnerNoticeStands(event.dinner,notice,playerId,now))return {notice,event,relay:event.dinner};
 }
}
/** Notices answered together with this one: every place notice of the same dinner, or only that bill's. */
export const sameDinnerSubject=(a:DinnerNotice,b:DinnerNotice)=>a.eventId===b.eventId&&a.billId===b.billId;

export async function readDinnerNotices(accountId:string):Promise<DinnerNotice[]>{
 const response=await fetch('/api/notifications?dinner=1',{cache:'no-store',signal:AbortSignal.timeout(10000)});
 const data=await response.json() as {accountId?:unknown;notices?:unknown};
 if(!response.ok||data?.accountId!==accountId||!Array.isArray(data.notices))throw new Error('聚餐提醒暂时无法同步');
 return data.notices as DinnerNotice[];
}
