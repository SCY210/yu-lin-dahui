import {canCastAwardVote} from './domain/activity-voting';
import {z} from 'zod';
import type {State,Event,Registration,Settlement,Bill} from './domain/types';
import {feeContact,unpaidBills} from './domain/fee-payments';
import {newlyOpenedSignups} from './push-contract';
import {duelGameOf} from './domain/duels';
import {dinnerOver,settledPlace,type DinnerSubject} from './domain/dinner';
import {blockedWordMasker} from './domain/blocked-words';
export const reminderKinds=['signup','registration','changes','matches','fees','awards','upcoming','bounty','dinner'] as const;
export type ReminderKind=typeof reminderKinds[number];
export const reminderLabels:Record<ReminderKind,string>={signup:'新活动开放',registration:'我的报名与候补',changes:'活动变更与取消',matches:'比赛上场',fees:'费用确认',awards:'赛后评选',upcoming:'临近开场',bounty:'悬赏令',dinner:'赛后聚餐'};
export const reminderPreferences=z.object({signup:z.boolean(),registration:z.boolean(),changes:z.boolean(),matches:z.boolean(),fees:z.boolean(),awards:z.boolean(),upcoming:z.boolean(),/** Added later: preferences saved before it count as on. */bounty:z.boolean().default(true),dinner:z.boolean().default(true)}).strict();
export type ReminderPreferences=z.infer<typeof reminderPreferences>;
export const defaultReminderPreferences:ReminderPreferences={signup:true,registration:true,changes:true,matches:true,fees:true,awards:true,upcoming:true,bounty:true,dinner:true};
export type Reminder={id:string;kind:ReminderKind;eventId:string;title:string;body:string;tab:'overview'|'rounds'|'fees'|'social';accountIds:string[];expires:number;playerId?:string;bookingId?:string;status?:string;roundId?:string;settlementId?:string;settlementVersion?:number;/** Proxied friends whose bills this notice covers. */proxyPlayerIds?:string[];/** An unpaid reminder: repeatable, never deduplicated against the confirmation notice. */due?:boolean;/** The owner and administrators are told that bills are still unpaid after the automatic reminders. */overdue?:boolean;createdAt:number;readAt?:number|null}&DinnerSubject;
export const inboxAge=30*86400000;
export const petAttackPrefix='pet-attack:';
/** 只进站内收件箱，不是活动或设备订阅偏好。守方保留自己的称呼，对面只留品种。 */
export type PetAttackSummary={battleId:string;attackerId:string;attackers:string[];defenders:string[];won:boolean};
export type PetAttackNotice=PetAttackSummary & Pick<Reminder,'id'|'createdAt'|'readAt'|'title'|'body'> & {kind:'petAttack'};
export type InboxItem=Pick<Reminder,'id'|'createdAt'|'readAt'|'title'|'body'|'eventId'|'tab'|'kind'|'roundId'|'bookingId'>|PetAttackNotice;
/** What a reminder's link brings into view on its tab (docs/JUMP_TO_MATCH.md): a game notice's round (the member's
 * match), the viewer's open transfer for a fee notice, the MVP vote for the awards notice, their court card (the slot
 * it names) for a registration notice, the dinner for a dinner notice. */
export function reminderFocus(r:Pick<Reminder,'kind'|'tab'|'roundId'|'bookingId'>):{roundId?:string;section?:'pay'|'mine'|'awards'|'dinner';bookingId?:string}|undefined{
 if(r.tab==='rounds')return r.roundId?{roundId:r.roundId}:undefined;
 if(r.kind==='fees'&&r.tab==='fees')return {section:'pay'};
 if(r.kind==='awards'&&r.tab==='social')return {section:'awards'};
 if(r.kind==='dinner'&&r.tab==='overview')return {section:'dinner'};
 if(r.kind==='registration'&&r.tab==='overview')return {section:'mine',...(r.bookingId?{bookingId:r.bookingId}:{})};
}
const time=new Intl.DateTimeFormat('zh-CN',{timeZone:'Europe/Madrid',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
const slots=(r:Registration)=>r.bookingSignups??[{bookingId:'',status:r.status,arrival:r.arrival,departure:r.departure}];
export function participantIds(s:State,e:Event){const players=new Set(s.registrations.filter(r=>r.eventId===e.id&&slots(r).some(x=>x.status!=='cancelled')).map(r=>r.playerId));return s.accounts.filter(a=>players.has(a.playerId)||a.id===e.creatorId).map(a=>a.id)}
/** Groups a settlement's bills by the account that receives them: a player's own account, or for a proxied friend
 * without an account, the account that registered the friend (see feeContact). */
function billsByContact(s:State,bill:Settlement,bills=bill.bills){
 const groups=new Map<string,{own?:Bill;friends:Bill[]}>();
 for(const b of bills){const c=feeContact(s,b.playerId);if(!c)continue;const g=groups.get(c.accountId)??{friends:[]};if(c.proxy)g.friends.push(b);else g.own=b;groups.set(c.accountId,g)}
 return groups;
}
// Notices never show amounts (they can appear on a lock screen); the fees page shows them.
const friendList=(s:State,friends:Bill[])=>friends.map(b=>s.players.find(p=>p.id===b.playerId)?.name??'代报名朋友').join('、');
/** Confirmation notices: one shared notice for players paying only for themselves, and a personal notice for each
 * account that also registered friends, naming those friends. */
export function feeReminders(s:State,bill:Settlement,now=Date.now()):Reminder[]{
 const e=s.events.find(e=>e.id===bill.eventId&&e.deletedAt===undefined);
 if(!e||!bill.confirmed||['draft','cancelled'].includes(e.status))return [];
 const title=bill.version>1?'费用分摊已更新':'费用分摊已确认',base={kind:'fees' as const,eventId:e.id,title,tab:'fees' as const,expires:now+86400000,createdAt:now,settlementId:bill.id,settlementVersion:bill.version};
 const groups=billsByContact(s,bill),plain=[...groups].filter(([,g])=>!g.friends.length).map(([id])=>id),result:Reminder[]=[];
 if(plain.length)result.push({...base,id:`fees:${e.id}:${bill.id}`,body:e.title.slice(0,250),accountIds:plain});
 for(const [accountId,g] of groups)if(g.friends.length)result.push({...base,id:`fees:${e.id}:${bill.id}:${accountId}`,accountIds:[accountId],proxyPlayerIds:g.friends.map(b=>b.playerId),
  body:`${e.title} · 含${friendList(s,g.friends)}`.slice(0,250)});
 return result;
}
/** "Remind unpaid": one personal notice per account that still has an unpaid bill of its own or of a proxied friend.
 * Each reminder request gets its own id, so a later reminder reaches people again. */
export function unpaidFeeReminders(s:State,bill:Settlement,key:string,now=Date.now()):Reminder[]{
 const e=s.events.find(e=>e.id===bill.eventId&&e.deletedAt===undefined);
 if(!e||!bill.confirmed||['draft','cancelled'].includes(e.status))return [];
 return [...billsByContact(s,bill,unpaidBills(s,bill))].map(([accountId,g])=>({kind:'fees' as const,eventId:e.id,tab:'fees' as const,expires:now+86400000,createdAt:now,accountIds:[accountId],settlementId:bill.id,settlementVersion:bill.version,due:true,proxyPlayerIds:g.friends.map(b=>b.playerId),
  id:`fees-due:${e.id}:${bill.id}:${key}:${accountId}`,title:'费用还未付款',
  body:`${e.title}${g.friends.length?' · 含'+friendList(s,g.friends):''}`.slice(0,250)}));
}
export function remindersForChange(next:State,previous:State,actor:string,key:string,now=Date.now()):Reminder[]{
 const result:Reminder[]=[],before=new Map(previous.events.map(e=>[e.id,e]));
 function add(e:Event,kind:ReminderKind,unique:string,title:string,body:string,accountIds:string[],tab:Reminder['tab']='overview',detail:Partial<Reminder>={}){if(!accountIds.length)return;result.push({id:kind==='signup'?e.id:`${e.id}:${key}:${kind}:${unique}`,kind,eventId:e.id,title,body:body.slice(0,250),tab,accountIds:[...new Set(accountIds)],expires:kind==='registration'||kind==='matches'?Math.max(now+3600000,e.end):now+86400000,createdAt:now,...detail})}
 for(const e of newlyOpenedSignups(next,previous,now))add(e,'signup','open','新活动开放报名',`${e.title} · ${time.format(e.start)} · ${e.venue}`,next.accounts.filter(a=>a.id!==actor).map(a=>a.id));
 // 加位 (docs/EXTRA_PLACES.md) is not part of the schedule: opening or adjusting it notifies nobody here.
 for(const e of next.events){const old=before.get(e.id);if(!old||e.deletedAt!==undefined||old.deletedAt!==undefined||old.status==='draft')continue;
  const cancelled=e.status==='cancelled'||e.deletedAt!==undefined;
  const changed=(cancelled&&old.status!=='cancelled')||(e.start!==old.start||e.end!==old.end||e.venue!==old.venue||e.address!==old.address)||JSON.stringify(next.bookings.filter(b=>b.eventId===e.id&&!b.extra).map(({id,name,start,end,venue,address})=>({id,name,start,end,venue,address})))!==JSON.stringify(previous.bookings.filter(b=>b.eventId===e.id&&!b.extra).map(({id,name,start,end,venue,address})=>({id,name,start,end,venue,address})));
  if(changed)add(e,'changes','changed',e.mergedInto?'活动已合并':cancelled?'活动已取消':'活动安排有变更',e.title,[...participantIds(previous,old),...participantIds(next,e)].filter(id=>id!==actor));
  if(!cancelled&&e.status==='ended'&&old.status!=='ended')add(e,'awards','ended','MVP 投票已开放',e.title,next.accounts.filter(a=>a.id!==actor&&canCastAwardVote(next,e,a,now)).map(a=>a.id),'social');
 }
 // 代接龙：this request's own signup commands (docs/ACTIVITY_REMINDERS.md) name who signed whom up. Built only when a
 // new signup appears, so merges, court edits and the clock — which also create slots — never read as someone signing you up.
 let proxied:Map<string,string>|undefined;
 const proxySigner=(playerId:string,accountId:string)=>{
  if(!proxied){proxied=new Map();const seen=new Set(previous.audits.map(a=>a.id));
   for(const a of next.audits){if(seen.has(a.id)||!['courtRegister','register'].includes(a.action))continue;const c=a.changes as {playerId?:unknown;input?:{playerId?:unknown}}|undefined,pid=c?.playerId??c?.input?.playerId;if(typeof pid==='string')proxied.set(pid,a.actor)}}
  const by=proxied.get(playerId);if(!by||by===accountId)return;
  const who=next.accounts.find(a=>a.id===by);return next.players.find(p=>p.id===who?.playerId)?.name??'道友';
 };
 // A draft activity is not shown to members yet, so signups made in it (预先接龙 included) notify nobody.
 // indexed once (2026-12-12): a find per signup over every activity, account and old signup cost 13–25 ms a write; the
 // first match wins, as find did
 const firstBy=<T,>(rows:readonly T[],key:(row:T)=>string)=>{const m=new Map<string,T>();for(const row of rows){const k=key(row);if(!m.has(k))m.set(k,row)}return m};
 const eventById=firstBy(next.events,e=>e.id),accountByPlayer=firstBy(next.accounts,a=>a.playerId),oldRegistration=firstBy(previous.registrations,x=>x.id);
 for(const r of next.registrations){const e=eventById.get(r.eventId);if(!e||e.deletedAt!==undefined||e.status==='cancelled'||e.status==='draft')continue;const account=accountByPlayer.get(r.playerId);if(!account)continue;const old=oldRegistration.get(r.id);
  for(const slot of slots(r)){const prior=old?slots(old).find(x=>x.bookingId===slot.bookingId):undefined;if(prior?.status===slot.status&&prior.arrival===slot.arrival&&prior.departure===slot.departure)continue;if(!prior&&slot.status==='cancelled')continue;const court=next.bookings.find(b=>b.id===slot.bookingId)?.name??e.venue;const promoted=prior?.status==='waitlist'&&slot.status==='confirmed';
   // 候补跨场地递补 (lib/domain/booking-signups.ts): a signup moved off a full court shows up as new on the court with room.
   const movedFrom=(slot as {movedFrom?:string}).movedFrom,moved=movedFrom&&(!prior||prior.status==='cancelled')&&slot.status==='confirmed'?movedFrom:undefined,fromCourt=moved?next.bookings.find(b=>b.id===moved)?.name??previous.bookings.find(b=>b.id===moved)?.name??'原场地':'';
   if(moved&&old&&slots(old).find(x=>x.bookingId===moved)?.status==='waitlist'){add(e,'registration',r.playerId+slot.bookingId,'候补转正，轮到你了',`${e.title} · ${court}（原候补 ${fromCourt}） · ${time.format(slot.arrival)}`,[account.id],'overview',{playerId:r.playerId,bookingId:slot.bookingId,status:slot.status});continue}
   const fresh=(!prior||prior.status==='cancelled')&&slot.status!=='cancelled',signer=fresh?proxySigner(r.playerId,account.id):undefined;
   if(signer){add(e,'registration',r.playerId+slot.bookingId,'传音符：道友代你接龙',`${signer} 代你接龙 · ${e.title} · ${court} · ${time.format(slot.arrival)}${slot.status==='waitlist'?' · 候补中，有空位会通知你':''}`,[account.id],'overview',{playerId:r.playerId,bookingId:slot.bookingId,status:slot.status});continue}
   if(moved){add(e,'registration',r.playerId+slot.bookingId,'已改接有空位的场地',`${e.title} · ${fromCourt} 已满，已为你接上 ${court} · ${time.format(slot.arrival)}`,[account.id],'overview',{playerId:r.playerId,bookingId:slot.bookingId,status:slot.status});continue}
   if(slot.status==='confirmed'&&!promoted&&prior?.status!==slot.status)continue;const title=prior?.status===slot.status?'报名时间已调整':promoted?'候补转正，轮到你了':slot.status==='confirmed'?'报名成功':slot.status==='waitlist'?'已加入候补':'报名已取消';add(e,'registration',r.playerId+slot.bookingId,title,`${e.title} · ${court} · ${time.format(slot.arrival)}${slot.status==='waitlist'?' · 有空位会通知你':''}`,[account.id],'overview',{playerId:r.playerId,bookingId:slot.bookingId,status:slot.status});}
 }
 // A competition puts matches straight on a court (often the system, after a result): tell the players where to go.
 for(const m of next.matches){if(m.status!=='playing'||previous.matches.some(x=>x.id===m.id))continue;const e=next.events.find(e=>e.id===m.eventId);if(!e?.tournament||e.deletedAt!==undefined||e.status==='cancelled')continue;const court=next.bookings.find(b=>b.id===m.courtId)?.name??'场地',names=(ids:string[])=>ids.map(id=>next.players.find(p=>p.id===id)?.name??'球友').join(' / ');add(e,'matches',m.id,'轮到你上场了 · '+court,`${names(m.a)} 对 ${names(m.b)}`,next.accounts.filter(a=>[...m.a,...m.b].includes(a.playerId)&&a.id!==actor).map(a=>a.id),'rounds',{roundId:m.roundId});}
 // 天机战帖 (lib/domain/duels.ts): the three named in a new challenge are asked; once all four accept, all four hear it holds.
 for(const e of next.events)for(const d of e.duels??[]){
  const old=before.get(e.id)?.duels?.find(x=>x.id===d.id),four=[...d.a,...d.b],name=(id:string)=>next.players.find(p=>p.id===id)?.name??'道友';
  const to=(ids:string[])=>next.accounts.filter(a=>ids.includes(a.playerId)).map(a=>a.id);
  if(!old)add(e,'matches','duel:'+d.id,'天机战帖',`${name(d.a[0])} / ${name(d.a[1])} 约战 ${name(d.b[0])} / ${name(d.b[1])}，每人以 ${d.stake} 积分为注，道友敢应战否？`,to(four.filter(id=>id!==d.by)),'social');
  else if(!d.withdrawn&&!d.declinedBy&&four.every(id=>d.accepted.includes(id))&&!four.every(id=>old.accepted.includes(id)))add(e,'matches','duel-on:'+d.id,'天机战帖已成',`${name(d.a[0])} / ${name(d.a[1])} 对 ${name(d.b[0])} / ${name(d.b[1])}，四位已应战，开赛后排场会安排这一局。`,to(four),'social');
  // Its game has started: the four are called to the court, like the in-app popup (app/duel-alert.tsx).
  const game=duelGameOf(d,e,next.matches),was=game&&previous.matches.find(m=>m.id===game.id);
  if(game?.status==='playing'&&was?.status!=='playing'&&four.every(id=>d.accepted.includes(id))){const court=next.bookings.find(b=>b.id===game.courtId)?.name??'场地';add(e,'matches','duel-start:'+d.id,'天机战帖开战',`${name(d.a[0])} / ${name(d.a[1])} 对 ${name(d.b[0])} / ${name(d.b[1])} 在${court}斗法开场，道友速速登场！`,to(four),'rounds',{roundId:game.roundId});}
 }
 // 赛后聚餐 (docs/DINNER_RELAY.md): a settled place, a change to it or to its time, and each new AA bill. Places and bills are
 // looked up across every activity before, so a merge or a restored activity repeats nothing.
 for(const e of next.events){const relay=e.dinner;if(!relay||e.deletedAt!==undefined||['draft','cancelled'].includes(e.status))continue;
  const listed=relay.entries.map(entry=>entry.playerId),eaters=next.accounts.filter(a=>listed.includes(a.playerId)).map(a=>a.id);
  const place=settledPlace(relay),old=before.get(e.id)?.dinner,was=old&&settledPlace(old);
  if(place&&relay.time+dinnerOver>now&&!previous.events.some(x=>x.dinner&&settledPlace(x.dinner)?.id===place.id&&x.dinner.time===relay.time)){
   const where=blockedWordMasker(next.settings.blockedWords)(place.name),same=was?.id===place.id;
   // While the list is open, those signed up for the activity hear it too, so they can still join.
   add(e,'dinner','place:'+place.id,(same?'聚餐改时间了':(was?'聚餐改到 ':'聚餐定在 ')+where).slice(0,80),(same?where+' · ':'')+time.format(relay.time)+' · '+e.title,[...(relay.open?participantIds(next,e):[]),...eaters].filter(id=>id!==actor),'overview',{placeId:place.id,dinnerTime:relay.time,expires:Math.min(now+86400000,relay.time+dinnerOver)});
  }
  for(const bill of relay.bills??[])if(!previous.events.some(x=>x.dinner?.bills?.some(b=>b.id===bill.id)))
   add(e,'dinner','bill:'+bill.id,(next.players.find(p=>p.id===bill.playerId)?.name??'道友')+' 发了聚餐账单',e.title+' · 点开填你那份',next.accounts.filter(a=>eaters.includes(a.id)&&a.playerId!==bill.playerId&&a.id!==actor).map(a=>a.id),'overview',{billId:bill.id});
 }
 for(const bill of next.settlements){if(!bill.confirmed||previous.settlements.some(b=>b.id===bill.id&&b.confirmed))continue;result.push(...feeReminders(next,bill,now));}
 return result;
}
