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
