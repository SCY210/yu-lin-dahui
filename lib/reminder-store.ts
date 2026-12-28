import {raw} from './store';
import {RequestError} from './request-body';
import {defaultReminderPreferences,reminderPreferences,remindersForChange,unpaidFeeReminders,inboxAge,petAttackPrefix,type InboxItem,type PetAttackSummary,type Reminder,type ReminderPreferences} from './reminder-contract';
import {signupPushStatements} from './push-outbox';
import type {State,Account} from './domain/types';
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
type Recipient=Pick<Account,'id'|'playerId'>;
const activityFilter=`account_id=? AND kind<>'upcoming' AND created_at>? AND ${visible}`;
// 只按收件者当前的斗法资格过滤，不删除旧消息、也不改变普通活动通知。
// 子查询与提醒行无关，每条语句只核对一次设置；在混排截断、计数和已读之前执行。
const petAllowed="NOT EXISTS (SELECT 1 FROM settings s, json_each(s.payload,'$.petBattleBans') b WHERE s.id='club' AND b.value=?)";
const petRecipient=`account_id=? AND player_id=? AND ${petAllowed}`;
const petArgs=(account:Recipient)=>[account.id,account.playerId,account.playerId] as const;
const petFilter=`${petRecipient} AND created_at>?`;
function unreadQuery(account:Recipient,now:number){
 const since=now-inboxAge;
 return raw().prepare(`SELECT SUM(count) AS count FROM (
  SELECT COUNT(*) AS count FROM reminder_inbox WHERE ${activityFilter} AND read_at IS NULL
  UNION ALL SELECT COUNT(*) AS count FROM pet_attack_inbox WHERE ${petFilter} AND read_at IS NULL
 )`).bind(account.id,since,...petArgs(account),since);
}
export async function reminderUnread(account:Recipient){
 const row=await unreadQuery(account,Date.now()).first<{count:number}>();
 return Number(row?.count??0);
}
export async function markRemindersRead(account:Recipient,id?:string){
 const now=Date.now(),db=raw();
 if(id){
  if(id.startsWith(petAttackPrefix)){
   // 旧页面可能仍有卡片。资格和写入使用同一快照，拒绝后客户端不从通知打开本地回放。
   const [access]=await db.batch([
    db.prepare(`SELECT ${petAllowed} AS allowed`).bind(account.playerId),
    db.prepare(`UPDATE pet_attack_inbox SET read_at=? WHERE ${petRecipient} AND id=? AND read_at IS NULL`).bind(now,...petArgs(account),id)
   ]);
   if(!(access.results[0] as {allowed:number})?.allowed)throw new RequestError('暂停斗法期间不显示灵宠遇袭提醒',403);
  }
  else await db.prepare('UPDATE reminder_inbox SET read_at=? WHERE account_id=? AND id=? AND read_at IS NULL').bind(now,account.id,id).run();
 }else await db.batch([
  db.prepare('UPDATE reminder_inbox SET read_at=? WHERE account_id=? AND read_at IS NULL').bind(now,account.id),
  db.prepare(`UPDATE pet_attack_inbox SET read_at=? WHERE ${petRecipient} AND read_at IS NULL`).bind(now,...petArgs(account))
 ]);
}
type InboxRow={id:string;kind:string;payload:string;readAt:number|null;createdAt:number};
function inboxItem(row:InboxRow):InboxItem{
 const base={id:row.id,createdAt:Number(row.createdAt),readAt:row.readAt===null?null:Number(row.readAt)};
 if(row.kind==='petAttack'){
  const {battleId,attackerId,attackers,defenders,won}=JSON.parse(row.payload) as PetAttackSummary;
  return {...base,kind:'petAttack',battleId,attackerId,attackers,defenders,won,
   title:'灵宠遇袭 · '+(won?'守家成功':'守家失利'),body:defenders.join('、')+' 迎战 '+attackers.join('、')};
 }
 const n=JSON.parse(row.payload) as Reminder;
 return {...base,kind:n.kind,eventId:n.eventId,title:n.title,body:n.body,tab:n.tab};
}
/** The unread 赛后聚餐 notices of the last week, for the popup (app/dinner-alert.tsx). */
export async function unreadDinnerNotices(account:Recipient){
 const rows=(await raw().prepare(`SELECT id,payload,created_at AS createdAt FROM reminder_inbox WHERE account_id=? AND kind='dinner' AND read_at IS NULL AND created_at>? AND ${visible} ORDER BY created_at DESC,id DESC LIMIT 20`).bind(account.id,Date.now()-7*86400000).all<{id:string;payload:string;createdAt:number}>()).results;
 return rows.map(row=>{const {eventId,title,placeId,dinnerTime,billId}=JSON.parse(row.payload) as Reminder;return {id:row.id,eventId,title,createdAt:Number(row.createdAt),placeId,dinnerTime,billId}});
}
export async function reminderCenter(account:Recipient){
 const now=Date.now(),since=now-inboxAge;
 // Upcoming-start notices were removed at the club's request; any stored ones are cleared.
 await raw().prepare("DELETE FROM reminder_inbox WHERE account_id=? AND kind='upcoming'").bind(account.id).run();
 // 两类提醒统一排序后只截一次。未读总数不受列表上限影响。
 const results=await raw().batch([raw().prepare(`SELECT id,kind,payload,read_at AS readAt,created_at AS createdAt
  FROM reminder_inbox WHERE ${activityFilter}
  UNION ALL SELECT id,'petAttack' AS kind,payload,read_at AS readAt,created_at AS createdAt
  FROM pet_attack_inbox WHERE ${petFilter}
  ORDER BY createdAt DESC,id DESC LIMIT 40`).bind(account.id,since,...petArgs(account),since),unreadQuery(account,now)]);
 const items=(results[0].results as unknown as InboxRow[]).map(inboxItem);
 return {items,unread:Number((results[1].results[0] as {count:number}|undefined)?.count??0),preferences:await preferencesFor(account.id)};
}
