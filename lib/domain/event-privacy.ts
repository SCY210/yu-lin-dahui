import {isClubOwner} from './ownership';
import type {Account,Event,State} from './types';

export function canRecoverEvent(s:State,a:Pick<Account,'id'>,e:Pick<Event,'creatorId'>){
 return isClubOwner(s,a)||e.creatorId===a.id;
}

/** Keep deleted workspaces out of administrative exports and audit views too.
 * Persisted records and the historical scoring ledger are never changed. */
export function privateEventState(s:State,a:Account):State{
 return filterEventState(s,a,false);
}

/** 读取日志只取过滤后的审计列表，不需要深拷贝整个宗门。导出仍保留原来的独立副本。 */
export function visibleAudits(s:State,a:Account):readonly State['audits'][number][]{
 // 没有需要隐藏的活动时，只按原有条件过滤宝阁日志，无需解码无关表。
 if(!s.events.some(e=>e.deletedAt!==undefined&&!canRecoverEvent(s,a,e)))
  return isClubOwner(s,a)?s.audits:memberAudits(s,a);
 return filterEventState(s,a,true).audits;
}

function memberAudits(s:State,a:Account){
 return s.audits.filter(row=>{
  if(row.action.startsWith('rewardSchedule')||row.action==='petHealGrant')return false;
  if(!row.action.startsWith('treasure'))return true;
  const changes=row.changes;return !!changes&&typeof changes==='object'&&'playerId' in changes&&changes.playerId===a.playerId;
 });
}

function filterEventState(s:State,a:Account,auditOnly:boolean):State{
 if(!isClubOwner(s,a)){
  if(!auditOnly&&(s.settings.rewardSchedules||s.settings.rewardScheduleNext!==undefined||s.settings.petHealGrants)){
   const settings={...s.settings};delete settings.rewardSchedules;delete settings.rewardScheduleNext;delete settings.petHealGrants;s={...s,settings};
  }
  const policy=s.settings.automaticCoins;
  if(policy)s={...s,settings:{...s.settings,automaticCoins:{...policy,excludedEventIds:[]}}};
  const receipts=s.accountNoticeReceipts??[],ownReceipts=receipts.filter(r=>r.accountId===a.id);
  if(ownReceipts.length!==receipts.length)s={...s,accountNoticeReceipts:ownReceipts};
  const treasureRewardClaims=(s.treasureRewardClaims??[]).filter(r=>r.playerId===a.playerId);
  const treasureLedger=s.treasureLedger.filter(r=>r.playerId===a.playerId),treasureOrders=s.treasureOrders.filter(o=>o.playerId===a.playerId),treasureProducts=s.treasureProducts.filter(p=>p.active),audits=memberAudits(s,a);
  if(!s.treasureRewardClaims||treasureRewardClaims.length!==s.treasureRewardClaims.length||treasureLedger.length!==s.treasureLedger.length||treasureOrders.length!==s.treasureOrders.length||treasureProducts.length!==s.treasureProducts.length||audits.length!==s.audits.length)
   s={...s,treasureRewardClaims,treasureLedger,treasureOrders,treasureProducts,audits};
 }
 const hidden=s.events.filter(e=>e.deletedAt!==undefined&&!canRecoverEvent(s,a,e));
 if(!hidden.length)return s;
 const copy=auditOnly?{...s}:structuredClone(s),eventIds=new Set(hidden.map(e=>e.id)),references=new Set(eventIds);
 for(const key of ['bookings','registrations','attendance','rounds','matches','costs','settlements','payments','awardVotes','treasureRewardClaims'] as const){
  for(const row of copy[key])if(eventIds.has(row.eventId))references.add(row.id);
  if(!auditOnly)(copy[key] as unknown[])=copy[key].filter(row=>!eventIds.has(row.eventId));
 }
 if(!auditOnly){
  copy.events=copy.events.filter(e=>!eventIds.has(e.id));
  copy.photos=copy.photos.filter(p=>!p.eventId||!eventIds.has(p.eventId));
  copy.challenges=copy.challenges.filter(c=>!references.has(c.sourceMatchId)&&(!c.matchId||!references.has(c.matchId)));
  copy.ratingChanges=copy.ratingChanges.filter(r=>!references.has(r.matchId));
 }
 const titles=hidden.map(e=>e.title).filter(Boolean);
 function containsPrivate(value:unknown):boolean{
  if(typeof value==='string')return references.has(value)||titles.some(title=>value.includes(title));
  if(Array.isArray(value))return value.some(containsPrivate);
  return !!value&&typeof value==='object'&&Object.values(value).some(containsPrivate);
 }
 copy.audits=copy.audits.filter(a=>!containsPrivate(a));
 return copy;
}
