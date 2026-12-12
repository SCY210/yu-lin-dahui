import {raw} from './store';
import {defaultReminderPreferences,reminderPreferences,remindersForChange,unpaidFeeReminders,type Reminder,type ReminderPreferences} from './reminder-contract';
import {signupPushStatements} from './push-outbox';
import type {State} from './domain/types';
export async function preferencesFor(accountId:string):Promise<ReminderPreferences>{const r=await raw().prepare('SELECT payload FROM reminder_settings WHERE account_id=?').bind(accountId).first<{payload:string}>();if(!r)return {...defaultReminderPreferences};const parsed=reminderPreferences.safeParse(JSON.parse(r.payload));return parsed.success?parsed.data:{...defaultReminderPreferences}}
export function inboxStatements(notice:Reminder){return notice.accountIds.map(accountId=>{
 const base=[notice.id+':'+accountId,accountId,notice.eventId,notice.kind,JSON.stringify(notice),notice.createdAt,accountId];
 if(notice.kind==='fees'&&notice.settlementId&&!notice.due&&!notice.overdue){const suffix=':fees:'+notice.settlementId;return raw().prepare(`INSERT INTO reminder_inbox(id,account_id,event_id,kind,payload,created_at) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM accounts a JOIN players p ON p.id=a.player_id WHERE a.id=? AND json_extract(p.payload,'$.enabled')=1) AND NOT EXISTS(SELECT 1 FROM reminder_inbox WHERE account_id=? AND event_id=? AND kind='fees' AND (json_extract(payload,'$.settlementId')=? OR substr(json_extract(payload,'$.id'),-length(?))=?)) ON CONFLICT(id) DO NOTHING`).bind(...base,accountId,notice.eventId,notice.settlementId,suffix,suffix)}
 return raw().prepare(`INSERT INTO reminder_inbox(id,account_id,event_id,kind,payload,created_at) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM accounts a JOIN players p ON p.id=a.player_id WHERE a.id=? AND json_extract(p.payload,'$.enabled')=1) ON CONFLICT(id) DO NOTHING`).bind(...base);
 })}
export function clubReminderStatements(next:State,previous:State,actorId:string,key:string,action:string,now=Date.now()){
 const statements=signupPushStatements(next,previous,actorId,key,action,now);
 const notices=remindersForChange(next,previous,actorId,key,now);
 if(action==='notifyFees'){const audit=next.audits.at(-1);if(audit?.action==='notifyFees'){const id=(audit.changes as {settlementId?:string})?.settlementId,bill=next.settlements.find(b=>b.id===id);if(bill)notices.push(...unpaidFeeReminders(next,bill,key,now))}}
 for(const notice of notices){if(notice.kind==='signup'){statements.push(...inboxStatements(notice));continue}statements.push(...noticeStatements(notice,key,now))}
 return statements;
}
/** The inbox rows of one notice plus its push job and one delivery per current device of each recipient. */
export function noticeStatements(notice:Reminder,key:string,now:number){
 const db=raw();
 return [...inboxStatements(notice),
  db.prepare('INSERT INTO push_jobs(id,event_id,request_key,created_at,message) VALUES(?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(notice.id,notice.eventId,key,now,JSON.stringify(notice)),
  db.prepare(`INSERT INTO push_deliveries(id,job_id,subscription_id,next_at) SELECT ?||':'||s.id,?,s.id,? FROM push_subscriptions s JOIN push_jobs j ON j.id=? AND j.request_key=? WHERE EXISTS(SELECT 1 FROM reminder_inbox i WHERE i.account_id=s.account_id AND json_extract(i.payload,'$.id')=?) AND s.created_at<=? ON CONFLICT(id) DO NOTHING`).bind(notice.id,notice.id,now,notice.id,key,notice.id,now)];
}
// 列表与铃铛共用可见性、30 天期限和未读查询。铃铛不写库，直接排除已停用的开场通知。
const visible="EXISTS(SELECT 1 FROM events e WHERE e.id=reminder_inbox.event_id AND json_extract(e.payload,'$.deletedAt') IS NULL)";
const inboxAge=30*86400000;
function unreadQuery(accountId:string,now:number){
 return raw().prepare(`SELECT COUNT(*) AS count FROM reminder_inbox WHERE account_id=? AND read_at IS NULL
  AND kind<>'upcoming' AND created_at>? AND ${visible}`).bind(accountId,now-inboxAge);
}
export async function reminderUnread(accountId:string){
 const row=await unreadQuery(accountId,Date.now()).first<{count:number}>();
 return Number(row?.count??0);
}
export async function reminderCenter(accountId:string){
 const now=Date.now();
 // Upcoming-start notices were removed at the club's request; any stored ones are cleared.
 await raw().prepare("DELETE FROM reminder_inbox WHERE account_id=? AND kind='upcoming'").bind(accountId).run();
 // Filter before LIMIT and COUNT so deleted activities neither leak their
 // details nor displace visible notices or leave a phantom unread badge.
 const results=await raw().batch([raw().prepare(`SELECT id,payload,read_at AS readAt,created_at AS createdAt FROM reminder_inbox WHERE account_id=? AND created_at>? AND ${visible} ORDER BY created_at DESC,id DESC LIMIT 40`).bind(accountId,now-inboxAge),unreadQuery(accountId,now)]);
 const items=(results[0].results as unknown as {id:string;payload:string;readAt:number|null;createdAt:number}[]).map(row=>{const n=JSON.parse(String(row.payload)) as Reminder;return {id:String(row.id),kind:n.kind,eventId:n.eventId,title:n.title,body:n.body,tab:n.tab,createdAt:Number(row.createdAt),readAt:row.readAt===null?null:Number(row.readAt)}});
 return {items,unread:Number((results[1].results[0] as {count:number}|undefined)?.count??0),preferences:await preferencesFor(accountId)};
}
