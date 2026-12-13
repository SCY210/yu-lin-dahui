/** A scoped response replaces the current workspace; it must never masquerade as a full club on another route. */
export function requestedActivity(page:string,eventId?:string){return page==='events'&&eventId?eventId:''}
/** The view on hand is another activity's, or the full view without this older activity's rounds and matches
 * (historyDeferred, lib/domain/deferred-history.ts): wait for the activity's own read. */
export function scopePending(data:{activityScope?:string;historyDeferred?:string[]}|null,activityId:string){
 if(data?.activityScope)return data.activityScope!==activityId;
 return !!activityId&&!!data?.historyDeferred?.includes(activityId);
}
export function validResponseScope(data:{activityScope?:string},activityId:string){return !data.activityScope||data.activityScope===activityId}
export function clubRefreshVersion(value:unknown){
 if(!value||typeof value!=='object')return null;
 const data=value as {revision?:number;activityScope?:string;me?:{id?:string}};
 return Number.isSafeInteger(data.revision)&&data.me?.id?JSON.stringify([data.me.id,data.activityScope??'',data.revision]):null;
}

/** 仅在首页没有临近或进行中的活动时允许放慢轮询。每次收到响应（包括 304）重新看时间。 */
export function homeRefreshVersion(value:unknown,now=Date.now()){
 const version=clubRefreshVersion(value);
 if(!version)return null;
 const {events} = value as {events?:{status:string;start:number;end:number;signupDeadline:number;cancelDeadline:number}[]};
 const soon=(time:number)=>time>=now&&time<=now+120000;
 if(!events||events.some(e=>e.status==='live'||((e.status==='open'||e.status==='locked')&&
  ((e.start<=now+120000&&now<=e.end)||soon(e.signupDeadline)||soon(e.cancelDeadline)))))return null;
 return version;
}
