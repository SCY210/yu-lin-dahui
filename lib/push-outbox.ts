import {raw,load} from './store';
import {bountyOffer,drawnBounty,bountyUpsetGap} from './domain/bounties';
import {upsetOfferEligible} from './domain/bounty-opportunities';
import {realmLedger} from './domain/realm-rating';
import {removePushSubscription} from './push-subscriptions';
import {newlyOpenedSignups,signupPushMessage,pushSubscriptionInput} from './push-contract';
import {pushConfiguration,sendWebPush,type PushEnvironment} from './push-crypto';
/** The section the notice's link brings into view (public/sw.js builds the link), with a registration's slot. */
const pushFocus=(notice:Reminder)=>{const focus=reminderFocus(notice);return focus?.section?{section:focus.section,...(focus.bookingId?{bookingId:focus.bookingId}:{})}:{}};
import {reminderPreferences,defaultReminderPreferences,reminderFocus,reminderKinds,type Reminder} from './reminder-contract';
import {emptyState} from './domain/types';
import {dinnerNoticeStands} from './domain/dinner';
import {unpaidFeeReminders} from './reminder-contract';
import type {State,Event,Account,Player} from './domain/types';

export function signupPushStatements(next:State,previous:State,actorId:string,requestKey:string,action:string,now=Date.now()){
 if(!['event','eventStatus'].includes(action))return [];
 const db=raw(),statements:D1PreparedStatement[]=[];
 for(const event of newlyOpenedSignups(next,previous,now)){
  statements.push(db.prepare('INSERT INTO push_jobs(id,event_id,request_key,created_at) VALUES(?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(event.id,event.id,requestKey,now));
  // Recipient snapshot shares the club transaction. Later subscribers never
  // receive old activity notices; reopening a known job cannot add recipients.
  statements.push(db.prepare(`INSERT INTO push_deliveries(id,job_id,subscription_id,next_at)
   SELECT ?||':'||s.id,?,s.id,? FROM push_subscriptions s JOIN push_jobs j ON j.id=? AND j.request_key=?
   WHERE s.account_id<>? AND s.created_at<=? ON CONFLICT(id) DO NOTHING`).bind(event.id,event.id,now,event.id,requestKey,actorId,now));
 }
 return statements;
}
type Delivery={id:string;subscriptionId:string;subscription:string;event:string;account:string;player:string;createdAt:number;attempts:number;message:string|null;preferences:string|null;registration:string|null};
/** The Worker keeps this durable outbox alive after the response. Bounded
 * batches drain on subsequent club requests too; one failed device cannot fail
 * an activity save or prevent another device's delivery. */
export async function flushPushOutbox(source:PushEnvironment,send:typeof fetch=fetch){
 const config=pushConfiguration(source);if(!config)return;
 const db=raw(),deadline=Date.now()+24000;
 await db.prepare('DELETE FROM push_jobs WHERE created_at<?').bind(Date.now()-7*86400000).run();
 while(Date.now()<deadline-4500){
  const now=Date.now();const rows=(await db.prepare(`SELECT d.id,d.subscription_id AS subscriptionId,s.payload AS subscription,e.payload AS event,a.payload AS account,p.payload AS player,j.created_at AS createdAt,d.attempts,j.message,rs.payload AS preferences,r.payload AS registration
   FROM push_deliveries d JOIN push_jobs j ON j.id=d.job_id JOIN push_subscriptions s ON s.id=d.subscription_id JOIN events e ON e.id=j.event_id JOIN accounts a ON a.id=s.account_id JOIN players p ON p.id=a.player_id LEFT JOIN reminder_settings rs ON rs.account_id=a.id LEFT JOIN registrations r ON r.event_id=e.id AND r.player_id=p.id
   WHERE d.next_at<=? AND d.attempts<3 AND (d.state IN ('pending','retry') OR (d.state='sending' AND d.lease_until<=?)) ORDER BY d.next_at,d.id LIMIT 12`).bind(now,now).all<Delivery>()).results;
  if(!rows.length)break;
  let upsetState:Promise<{state:State;ledger:ReturnType<typeof realmLedger>}>|undefined;
  await Promise.allSettled(rows.map(async row=>{
   const claimed=await db.prepare("UPDATE push_deliveries SET state='sending',attempts=attempts+1,lease_until=? WHERE id=? AND attempts=? AND (state IN ('pending','retry') OR (state='sending' AND lease_until<=?))").bind(now+60000,row.id,row.attempts,now).run();
   if(!claimed.meta.changes)return;
   let state='retry';
   try{
    const event:Event=JSON.parse(row.event),account:Account=JSON.parse(row.account),player:Player=JSON.parse(row.player);
    const notice:Reminder|null=row.message?JSON.parse(row.message):null;
    const preference=reminderPreferences.safeParse(row.preferences?JSON.parse(row.preferences):defaultReminderPreferences),kind=notice?.kind??'signup';
    let relevant=event.deletedAt===undefined&&(!notice?(event.status==='open'&&event.end>Date.now()):reminderKinds.includes(notice.kind)&&notice.accountIds.includes(account.id)&&notice.eventId===event.id&&notice.expires>Date.now()&&(notice.kind==='changes'||!['draft','cancelled'].includes(event.status)));
    if(notice?.kind==='registration'){const r=row.registration?JSON.parse(row.registration):null;const slot=notice.bookingId?r?.bookingSignups?.find((x:{bookingId:string})=>x.bookingId===notice.bookingId):r;relevant=relevant&&slot?.status===notice.status}
    if(notice?.kind==='matches'&&notice.roundId){const round=await db.prepare('SELECT payload FROM rounds WHERE id=?').bind(notice.roundId).first<{payload:string}>();const match=(await db.prepare('SELECT payload FROM matches WHERE round_id=?').bind(notice.roundId).all<{payload:string}>()).results.map(r=>JSON.parse(r.payload));relevant=relevant&&!!round&&['published','playing'].includes(JSON.parse(round.payload).status)&&match.some(m=>['published','playing'].includes(m.status)&&[...m.a,...m.b].includes(player.id))}
    if(notice?.kind==='awards')relevant=relevant&&(event.status==='ended'||event.end<=Date.now());
    // Dinner may have moved on while the push waited: another place or time, a deleted bill, an amount already entered.
    if(notice?.kind==='dinner')relevant=relevant&&dinnerNoticeStands(event.dinner,notice,player.id,Date.now());
    // A bounty notice lapses once the member has answered or is no longer confirmed (docs/BOUNTIES.md).
    if(notice?.kind==='bounty'){const r=row.registration?JSON.parse(row.registration):null;relevant=relevant&&r?.status==='confirmed'&&!event.bounties?.some(b=>b.playerId===player.id)}
    if(relevant&&notice?.kind==='bounty'&&drawnBounty(event.id,player.id)==='upset'){
     const {state:current,ledger}=await(upsetState??=load().then(state=>({state,ledger:realmLedger(state,now)})));
     const latest=current.events.find(e=>e.id===event.id);
     relevant=!!latest&&!!bountyOffer(current,latest,player.id,now,()=>upsetOfferEligible(current,latest,player.id,now,ledger.snapshot,bountyUpsetGap));
    }
    if(notice?.kind==='fees'){
     const latest=(await db.prepare('SELECT payload FROM settlements WHERE event_id=? ORDER BY version DESC').bind(event.id).all<{payload:string}>()).results.map(r=>JSON.parse(r.payload)).find(b=>b.confirmed);
     // The overdue notice goes to the owner and administrators, who need not have a bill of their own.
     if(notice.overdue)relevant=relevant&&!!latest&&latest.id===notice.settlementId&&account.role==='admin';
     else relevant=relevant&&!!latest&&(notice.settlementId?latest.id===notice.settlementId:notice.id.endsWith(':fees:'+latest.id))&&latest.bills.some((b:{playerId:string})=>b.playerId===player.id||(notice.proxyPlayerIds??[]).includes(b.playerId));
     // Recheck paid status and proxy ownership when a delayed/retried reminder is actually sent.
     if(relevant&&notice.due){
      const ids=[...new Set([player.id,...(notice.proxyPlayerIds??[])])],slots=ids.map(()=>'?').join(',');
      const parts=await Promise.all([
       db.prepare('SELECT payload FROM payments WHERE event_id=?').bind(event.id).all<{payload:string}>(),
       db.prepare(`SELECT payload FROM players WHERE id IN (${slots})`).bind(...ids).all<{payload:string}>(),
       db.prepare(`SELECT payload FROM accounts WHERE player_id IN (${slots}) OR id=?`).bind(...ids,account.id).all<{payload:string}>(),
      ]);
      const current=emptyState();current.events=[event];current.settlements=[latest];
      current.payments=parts[0].results.map(r=>JSON.parse(String(r.payload)));
      current.players=parts[1].results.map(r=>JSON.parse(String(r.payload)));
      current.accounts=parts[2].results.map(r=>JSON.parse(String(r.payload)));
      const refreshed=unpaidFeeReminders(current,latest,'delivery',Date.now()).find(n=>n.accountIds.includes(account.id));
      relevant=!!refreshed;if(refreshed)notice.body=refreshed.body;
     }
    }
    if(!player.enabled||account.playerId!==player.id||!relevant||(preference.success&&!preference.data[kind])||row.createdAt<Date.now()-86400000){state='cancelled'}
    else{
     const subscription=pushSubscriptionInput.parse(JSON.parse(row.subscription));
     const status=await sendWebPush(subscription,notice?{title:notice.title,body:notice.body,eventId:notice.eventId,kind:notice.kind,tab:notice.tab,...(notice.roundId?{roundId:notice.roundId}:{}),...pushFocus(notice),tag:'yulin-reminder-'+notice.id}:signupPushMessage(event),config,send,notice?Math.floor((notice.expires-Date.now())/1000):86400);
     if(status===404||status===410){await removePushSubscription(account.id,subscription.endpoint);return}
     if(status>=200&&status<300)state='sent';else if(status>=400&&status<500&&status!==429)state='failed';
    }
   }catch{ /* Network or encryption failure: retry without logging private endpoints. */ }
   if(state==='retry'&&row.attempts>=2)state='failed';
   await db.prepare('UPDATE push_deliveries SET state=?,next_at=?,lease_until=0 WHERE id=?').bind(state,Date.now()+30000*(row.attempts+1),row.id).run();
  }));
 }
}
