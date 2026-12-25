import {sameFrozenRows} from './domain/shared-rows';
import {historyKeyOf} from './history-key';
import {googleMapsUrl} from './venues';
import {dinnerPayers} from './domain/dinner';
import {canUseSimulation} from './domain/simulation-access';
import {profileEditMode} from './domain/profile-permissions';
import {canRecoverEvent,visibleAudits} from './domain/event-privacy';
import {eventStatusAt} from './domain/event-lifecycle';
import {pointGrants} from './domain/point-grants';
import {clubContentMasker} from './domain/blocked-words';
import {canDeletePhoto} from './domain/photo-deletion';
import {achievementSnapshot} from './domain/achievements';
import {clubOwnerId,clubOwnerPlayerId,isClubOwner} from './domain/ownership';
import {canManageAccount,canManageMembers} from './domain/member-managers';
import {month,type State,type Account} from './domain/types';
import {activeAvatarStreaks} from './domain/season-points';
import {clubLeaderboards} from './domain/ranking';
import {realmLedger,visibleRealm,type RealmSnapshot} from './domain/realm-rating';
import {cancellationView} from './domain/cancellations';
import {visibleActivityAcknowledgements} from './domain/activity-acknowledgement';
import {treasureShopView} from './domain/treasure-shop';
import {activeTalismans,ledgerTalismanEffects,talismanShopView} from './domain/talismans';
import {bonusNotices} from './domain/bonus-notices';
import {giftPackNotices} from './domain/gift-packs';
import {bondHistory,bondView,giftNotices,matchBondView} from './domain/bonds';
import {pairingOddsView} from './domain/pairing-odds';
import {apartPairsView} from './domain/apart-pairs';
import {withScorer} from './domain/score-conflict';
import {deferHistory,historyCutoff} from './domain/deferred-history';
import {guestIds,guestHostName,guestHostPlayerId,guestLevelAt} from './domain/guests';
import {rankingQuarter} from './ranking-quarter';
import {calculateSettlementPreview} from './domain/money';
import {markIgnoredUpdate} from './domain/settlement-state';
import {socialHistoryParts,socialSnapshot} from './domain/social';
import {deepFreeze,isSharedValue,playerHistory,sharedClubValue,sharedStateValue,sharedHistoryValidUntil,sharedRealmLedger} from './club-view-shared';
import {rotationPlan} from './domain/play';
import {bountyHonors,bountyOutcome,bountySettings,bountyOffer,bountyUpsetGap} from './domain/bounties';
import {hornBroadcasts} from './domain/horn';
import {redPacketView} from './domain/red-packets';
import {applyAliases} from './domain/alias';
import {upsetOfferEligible} from './domain/bounty-opportunities';
import {canHidePets,carriedPetBadge,giftablePets,petView,revocablePets} from './domain/pets';
import {petBattleView} from './domain/pet-battle';
import {enableDefaultAttendance,applyDefaultAttendance} from './domain/attendance';

// Retired profile fields may remain in stored JSON for compatibility, but are never shown: grip/shoes and the self-assessed level.
const hiddenProfileKeys=['grip','shoes','level'];
/** 机缘匣天道酬勤计数和抽盒记录只给本人看（treasureShopView），不进公开的球友列表。 */
function withoutDrawRecords<T extends {frameLuck?:unknown;frameDraws?:unknown;frameEmpty?:unknown}>(p:T):Omit<T,'frameLuck'|'frameDraws'|'frameEmpty'>{const copy={...p};delete copy.frameLuck;delete copy.frameDraws;delete copy.frameEmpty;return copy}
/** Whose phone numbers a member may read besides their own: everyone they pay or who pays them in a visible fee
 * split, and the split's collector, so members can transfer directly (docs/PROFILE_PHONE.md). The owner and
 * administrators read every number. */
export function phonePeers(settlements:readonly {transfers?:{from:string;to:string}[];collector?:string}[],playerId:string){
 const peers=new Set<string>();
 for(const x of settlements){
  const mine=(x.transfers??[]).filter(t=>t.from===playerId||t.to===playerId);
  for(const t of mine)peers.add(t.from===playerId?t.to:t.from);
  if(x.collector&&mine.length)peers.add(x.collector);
 }
 return peers;
}
/** The viewer-independent start of every projection, applied to a state the caller owns: clock statuses, derived default
 * attendance and the 化名符 names in force (lib/domain/alias.ts), which replace real names before anything is built. */
function prepareView(s:State,now:number){
 for(const e of s.events){e.status=eventStatusAt(e,now);if(e.livePlay)e.livePlay={...e.livePlay,rest:e.livePlay.rest.filter(r=>r.reason===undefined)}}
 enableDefaultAttendance(s,now);const actualAttendance=s.attendance;applyDefaultAttendance(s);
 const aliased=applyAliases(s,now);
 return {state:s,actualAttendance,aliased};
}
/** Masked copies of shared parts, by top-level key and word list. */
const maskedParts=new WeakMap<object,Map<string,unknown>>();
/** maskClubContent of a whole view, entry by entry (clubContentMasker gives the same result). Masking is deterministic,
 * so a part shared between requests is masked once into a shared, deep-frozen copy rather than copied per request. */
function maskView<T extends object>(view:T,words:readonly string[]):T{
 if(!words.length)return view;
 const mask=clubContentMasker(words),list=JSON.stringify(words);
 return Object.fromEntries(Object.entries(view).map(([key,value])=>{
  if(!isSharedValue(value))return [key,mask(value,key)];
  let copies=maskedParts.get(value);if(!copies)maskedParts.set(value,copies=new Map());
  const id=key+'|'+list;if(!copies.has(id))copies.set(id,deepFreeze(mask(value,key)));
  return [key,copies.get(id)];
 })) as T;
}
/** `shared.revision`: the stored revision this state was loaded at. Only the read route passes it, so history-only
 * results can be reused across members' requests (lib/club-view-shared.ts); without it everything is computed.
 * A state shared between requests (deep-frozen, lib/club-maintenance.ts) is never modified: inside its window its
 * prepared copy is built once and every request works on a shallow copy of that. */
export function projectClubState(s:State,a:Account,period:string,year:number,now=Date.now(),shared?:{revision:number;consumeState?:boolean;activityId?:string}){
 if(!Object.isFrozen(s))return projectView(s,a,period,year,now,shared);
 try{return projectView(s,a,period,year,now,shared)}catch(error){
  // Something tried to change the shared state (strict mode throws on frozen objects). Nothing was changed; answer
  // from a private copy, as before sharing, and leave a trace so the path can be fixed.
  if(!(error instanceof TypeError))throw error;
  console.error('club view: shared state modified during projection',error);
  return projectView(structuredClone(s),a,period,year,now,shared&&{...shared,consumeState:true});
 }
}
// 只保留按活动分组的已结束预览，键为首条冻结预约。活动、账号归属、实际到场、费用或报名
// 有一项变化就重算。查看权限和“忽略本次变化”标记始终按这次请求与当前确认版本判断。
type PreviewInputs=Pick<State,'bookings'|'registrations'|'attendance'|'costs'>;
type PreviewRow={event:string;payers:string;inputs:PreviewInputs;draft:ReturnType<typeof calculateSettlementPreview>};
const finishedPreviews=new WeakMap<object,PreviewRow>();
function previewFor(s:State,e:State['events'][number],now:number,payers:string|undefined){
 const key=s.bookings[0];
 if(!payers||!key||!Object.isFrozen(key)||now<e.end)return calculateSettlementPreview(s,e,now);
 const event=JSON.stringify(e),hit=finishedPreviews.get(key);
 if(hit&&hit.event===event&&hit.payers===payers&&sameFrozenRows(hit.inputs.bookings,s.bookings)
  &&sameFrozenRows(hit.inputs.registrations,s.registrations)&&sameFrozenRows(hit.inputs.attendance,s.attendance)
  &&sameFrozenRows(hit.inputs.costs,s.costs))return hit.draft;
 const {bookings,registrations,attendance,costs}=s;
 const draft=deepFreeze(calculateSettlementPreview(s,e,now));
 finishedPreviews.set(key,{event,payers,inputs:{bookings,registrations,attendance,costs},draft});
 return draft;
}

function projectView(s:State,a:Account,period:string,year:number,now:number,shared?:{revision:number;consumeState?:boolean;activityId?:string}){
 const activityId=shared?.activityId;
 const base=s,prepared=sharedStateValue(base,'prepared-view',now,()=>prepareView({...base,events:base.events.map(e=>({...e}))},now))
  // The GET handler owns its parsed snapshot and discards it after projection. Other callers retain copy semantics.
  ??prepareView(!shared?.consumeState||Object.isFrozen(s)?structuredClone(s):s,now);
 s={...prepared.state};const {actualAttendance,aliased}=prepared;
 const admin=a.role==='admin',history={...s},ownerId=clubOwnerId(s),ownerPlayerId=clubOwnerPlayerId(s);
 if(!admin)s.events=s.events.filter(e=>e.status!=='draft'||e.creatorId===a.id);
 const historicalIds=new Set(s.events.map(e=>e.id));
 const eventCollections=['bookings','registrations','attendance','rounds','matches','costs','settlements','payments','awardVotes'] as const;
 for(const key of eventCollections)(s[key] as unknown[])=s[key].filter(row=>historicalIds.has(row.eventId));
 const phones=phonePeers(s.settlements.filter(x=>x.revokedAt===undefined),a.playerId),payers=new Set(dinnerPayers(s.events,a.playerId)),showPhone=(id:string)=>admin||id===a.playerId||phones.has(id)||payers.has(id);
 // Deletion hides an activity's workspace; completed results stay historical facts.
 // Realms, 修为 and strength labels settle per activity, while ranking points stay live.
 const guests=sharedStateValue(base,'guests',now,()=>guestIds(history))??guestIds(history);
 const quarter=rankingQuarter(period);
 // The history-only results key by the history version of the shared, unchanged state (lib/history-key.ts): a 首领战
 // save leaves them alone. Any other state keys by its revision, as before.
 // They stay until their next clock moment (sharedHistoryValidUntil), also while an activity runs: only a write changes them.
 const historyVersion=shared&&Object.isFrozen(base)?historyKeyOf(base)??shared.revision:shared?.revision;
 // 账本不读取化名或派生到场记录。使用原共享状态的历史版本，避免浅拷贝丢掉版本后再次回放。
 const reuse=shared&&Object.isFrozen(base)&&historyKeyOf(base)&&history.matches.length<=8192?playerHistory:undefined;
 const computeShared=()=>{
  const ledger=shared?sharedRealmLedger(Object.isFrozen(base)?base:history,now):realmLedger(history,now);
  const standings=activityId?{monthly:[],quarterly:[],annual:[],singlesQuarterly:[],singlesAnnual:[]}:clubLeaderboards(history,period,year,now,ledger);
  return {ledger,...standings,socialParts:activityId?{stats:[],funny:[],annual:[]}:socialHistoryParts(history,period,year,ledger.snapshot,reuse?.social)};
 };
 const {ledger,monthly,quarterly,annual,singlesQuarterly,singlesAnnual,socialParts}=shared?sharedClubValue((activityId?'activity|':'')+historyVersion+'|'+period+'|'+year,now,()=>sharedHistoryValidUntil(history,now),computeShared):computeShared();
 // Achievements and avatar streaks depend only on which drafts this viewer may see: members without drafts of their
 // own all share one result per revision.
 const visibility=admin?'admin':'drafts:'+history.events.filter(e=>e.status==='draft'&&e.creatorId===a.id).map(e=>e.id).sort().join(',');
 // 灵符 (lib/domain/talismans.ts): what each used talisman did, from the same ledger as the boards.
 const charms=(shared?sharedClubValue('charms|'+historyVersion,now,()=>sharedHistoryValidUntil(history,now),()=>ledgerTalismanEffects(history,ledger,now)):undefined)??ledgerTalismanEffects(history,ledger,now),ownerView=isClubOwner(s,a);
 const computeVisible=()=>{
  const historicalMatches=new Map(history.matches.map(m=>[m.id,m]));
  const knownEvents=new Set(history.events.map(e=>e.id));
  const streakGames=ledger.games.filter(g=>!knownEvents.has(g.eventId)||historicalIds.has(g.eventId));
  return {achievements:achievementSnapshot({...history,events:s.events,matches:s.matches},now,admin?reuse?.admin:visibility==='drafts:'?reuse?.member:undefined),avatarStreaks:activeAvatarStreaks(streakGames,historicalMatches,rankingQuarter(month(now)),charms.kept)};
 };
 const {achievements,avatarStreaks}=shared?sharedClubValue(historyVersion+'|'+visibility,now,()=>sharedHistoryValidUntil(history,now),computeVisible):computeVisible();
 // Bond facts depend on stored history, not the viewer. Selection and admin access stay in bondView per request.
 const bonds=shared?sharedClubValue('bonds|'+historyVersion,now,()=>sharedHistoryValidUntil(history,now),()=>bondHistory(history)):bondHistory(history);
 const noStreak={singles:0,doubles:0};
 const members=new Set(history.accounts.map(account=>account.playerId));
 // Normal screens never consume a per-game rating replay. The explicit history preview still returns it,
 // and authorized exports retain all stored history. Keep the field for older client contracts.
 const ratingHistory=[] as State['ratingChanges'];
 const mergedEventTargets=Object.fromEntries(s.events.filter(e=>e.deletedAt!==undefined&&e.mergedInto&&s.events.some(t=>t.id===e.mergedInto&&t.deletedAt===undefined)).map(e=>[e.id,e.mergedInto]));
 const deletedEvents=s.events.filter(e=>e.deletedAt!==undefined&&canRecoverEvent(s,a,e)).map(e=>({id:e.id,title:e.title,start:e.start,end:e.end,deletedAt:e.deletedAt,...(e.mergedInto?{mergedInto:e.mergedInto}:{})}));
 s.events=s.events.filter(e=>e.deletedAt===undefined);
 const ids=new Set(s.events.map(e=>e.id));
 for(const key of eventCollections)(s[key] as unknown[])=s[key].filter(row=>ids.has(row.eventId));
 if(activityId){
  s.events=s.events.filter(e=>e.id===activityId);
  // Keep visible, currently occupied courts outside this activity so live substitutions cannot select busy players.
  // No unrelated historical match, audit or fee collection enters the activity response.
  for(const key of eventCollections)if(key!=='matches')(s[key] as unknown[])=s[key].filter(row=>row.eventId===activityId);
  s.matches=s.matches.filter(m=>m.eventId===activityId||m.status==='playing');
 }
 const workspaceIds=new Set(s.events.map(e=>e.id));
 const matchIds=new Set(s.matches.map(m=>m.id));
 // Members never see a realm during placement: rows and stats carry only the settled count and 修为 then.
 const realmView=(realm:RealmSnapshot)=>realm.placement?null:realm.realm;
 const board=<T extends {rating:number;realm:string;realmScore:RealmSnapshot}>(rows:T[])=>rows.map(r=>({...r,rating:admin?r.rating:null,realm:realmView(r.realmScore),realmScore:visibleRealm(r.realmScore)}));
 // What the workspace holds is fixed by the drafts this viewer may see and the activity scope, so every viewer with
 // the same visibility shares these per-activity results (fee previews: administrators only, members see their own).
 const scope=visibility+'|'+(activityId??'');
 // 历史按需 (lib/domain/deferred-history.ts): a full view leaves out the rounds and matches of activities that ended over
 // 30 days ago; opening one reads its activity scope, which has them all. Everything above is computed from all of them.
 const deferred=activityId?null:sharedStateValue(base,'deferred|'+scope+'|'+historyCutoff(now),now,()=>deferHistory(s,now))??deferHistory(s,now);
 const sentMatches=deferred?.matches??s.matches,sentRounds=deferred?.rounds??s.rounds,historyKey=deferred?'|'+historyCutoff(now):'';
 // A part of the response that only the workspace decides, kept once per shared state and window. Kept parts are the
 // same objects for every request, so the read route serializes and hashes each of them once (lib/club-parts.ts).
 const workspacePart=<T,>(key:string,compute:()=>T):T=>sharedStateValue(base,key+'|'+scope,now,compute)??compute();
 // 仅复用完全由这些行决定的列表。仍以本次筛选出的可见行逐个对比，活动页和个人草稿不保留。
 const rowPart=<T,>(name:string,rows:object[],compute:()=>T):T=>workspacePart(name,()=>{
  if(!reuse||activityId||(!admin&&visibility!=='drafts:')||rows.length>8192)return compute();
  const key=name+'|'+visibility,hit=reuse.lists.get(key);
  if(hit&&sameFrozenRows(hit.rows,rows))return hit.value as T;
  const value=deepFreeze(compute());
  reuse.lists.set(key,{rows,value});return value;
 });
 const social=workspacePart('social|'+period+'|'+year,()=>{
  const fullSocial=socialSnapshot(s,period,year,now,history,ledger.snapshot,socialParts);
  const permanent=new Set(history.players.filter(p=>!guests.has(p.id)).map(p=>p.id));
  return {...fullSocial,funny:fullSocial.funny.filter(st=>permanent.has(st.playerId)),personality:fullSocial.personality.filter(st=>permanent.has(st.playerId)),annual:fullSocial.annual.filter(st=>permanent.has(st.playerId)),stats:fullSocial.stats.filter(st=>permanent.has(st.playerId)).map(st=>({...st,tier:realmView(st.realmScore),realmScore:visibleRealm(st.realmScore)}))};
 });
 // The boards differ only in what administrators see (修为 values).
 const computeBoards=()=>({leaderboard:board(monthly),quarterlyLeaderboard:board(quarterly),annualLeaderboard:board(annual),singlesQuarterlyLeaderboard:board(singlesQuarterly),singlesAnnualLeaderboard:board(singlesAnnual)});
 const boards=sharedStateValue(base,'boards|'+admin+'|'+(activityId??'')+'|'+period+'|'+year,now,computeBoards)??computeBoards();
 // Signup rows are the same for every viewer of a workspace, except signup acknowledgements: each viewer sees them
 // filtered (visibleActivityAcknowledgements), so only the rows that have some are rebuilt for each request.
 const registrationView=({cancelledAt:_at,cancelledBy:_by,cancelledAs:_as,cancelReason:_reason,noticeAcknowledgements:_notice,...r}:State['registrations'][number],viewer:Account|null)=>{const notice=viewer?visibleActivityAcknowledgements(history,viewer,{...r,noticeAcknowledgements:_notice}):undefined,cancellation=cancellationView(history,{...r,cancelledAt:_at,cancelledBy:_by,cancelledAs:_as,cancelReason:_reason});return {...r,...(notice?.length?{noticeAcknowledgements:notice}:{}),...(cancellation?{cancellation}:{})}};
 const computeSignups=()=>s.registrations.map(r=>registrationView(r,null));
 // 取消原因和操作人可能来自另一个表。含取消记录时保留按版本计算。
 const signups=s.registrations.some(r=>r.status==='cancelled')?workspacePart('registrations',computeSignups):rowPart('registrations',s.registrations,computeSignups);
 const registrations=s.registrations.some(r=>r.noticeAcknowledgements?.length)?s.registrations.map((r,i)=>r.noticeAcknowledgements?.length?registrationView(r,a):signups[i]):signups;
 // 每次只为本工作区分组一次。轮转预览仍看全部正在打的对局，不能漏掉跨活动占场。
 const registrationsByEvent=()=>Map.groupBy(s.registrations,r=>r.eventId);
 const bookingsByEvent=()=>Map.groupBy(s.bookings,b=>b.eventId);
 let bySignup:ReturnType<typeof registrationsByEvent>|undefined,byCourt:ReturnType<typeof bookingsByEvent>|undefined;
 const eventRows=(id:string)=>({
  registrations:(bySignup??=registrationsByEvent()).get(id)??[],
  bookings:(byCourt??=bookingsByEvent()).get(id)??[],
 });
 const computeDrafts=()=>{
  const managed=s.events.filter(e=>admin||e.creatorId===a.id);
  if(!managed.length)return [];
  const payers=reuse?JSON.stringify([ownerId,s.accounts.map(a=>[a.id,a.playerId]),s.players.map(p=>[p.id,p.ownerId,p.enabled])]):undefined;
  const attendance=Map.groupBy(actualAttendance,row=>row.eventId),costs=Map.groupBy(s.costs,row=>row.eventId);
  return managed.map(e=>{
   const local={...s,...eventRows(e.id),attendance:attendance.get(e.id)??[],costs:costs.get(e.id)??[]};
   return markIgnoredUpdate(previewFor(local,e,now,payers),e,s.settlements);
  });
 };
 const drafts=admin?workspacePart('drafts',computeDrafts):computeDrafts();
 const computePlans=()=>{
  const attendance=Map.groupBy(s.attendance,row=>row.eventId),matches=s.matches.filter(m=>m.status==='playing');
  return Object.fromEntries(s.events.map(e=>[e.id,rotationPlan({...s,...eventRows(e.id),matches,events:[e],attendance:attendance.get(e.id)??[]},e,now)]));
 };
 return maskView({
  ...(activityId?{activityScope:activityId}:{}),
  revision:s.revision,settings:{name:s.settings.name,rules:s.settings.rules,bounty:bountySettings(s),feePayees:(s.settings.feePayees??[]).map(({id,name,phone,createdBy,playerId})=>({id,name,phone,mine:createdBy===a.id,...(playerId?{playerId}:{}),...(playerId&&(playerId===ownerPlayerId||s.accounts.some(x=>x.playerId===playerId&&x.role==='admin'))?{leader:true}:{})})),...(admin?{blockedWords:s.settings.blockedWords??[]}:{}),...(pairingOddsView(history,a,now)?{pairingOdds:pairingOddsView(history,a,now)}:{}),...(apartPairsView(s,a)?{apartPairs:apartPairsView(s,a)}:{})},me:{...a,giftNotices:[...giftNotices(history,a,now),...giftPackNotices(history,a,now)].sort((x,y)=>x.at-y.at||x.id.localeCompare(y.id)),bonusNotices:bonusNotices(history,a,now),isOwner:isClubOwner(s,a)},permissions:{canManageRoles:admin&&isClubOwner(s,a),canManageBlockedWords:admin,canUseSimulation:canUseSimulation(a)},
  // Completed bounties are announced to the whole club for a day (the top banner, app/bounty-honor-banner.tsx).
  bountyHonors:bountyHonors(history,now,id=>ledger.byPlayer.get(id)??[]),
  // Bought 传音玉简 texts scroll at the top for everyone until they expire (app/horn-banner.tsx).
  hornBroadcasts:hornBroadcasts(history,now),
  // 宗主红包: the packets of the last few days; any member who has not opened one yet sees it pop up (app/red-packet.tsx).
  redPackets:redPacketView(s,a,now),
  players:s.players.filter(p=>!p.guestEventId||ids.has(p.guestEventId)).map(withoutDrawRecords).map(({talismans:_talismans,pets:_pets,...p})=>({...p,
   // 灵宠 records are private; everyone sees only the pet a member carries, and only the owner can see which eggs they can take back.
   ...(_pets?(badge=>badge?{carriedPet:badge}:{})(carriedPetBadge({pets:_pets},now,p.id!==a.playerId&&canHidePets(s,p.id))):{}),...(ownerView&&members.has(p.id)?{giftablePets:giftablePets(),revocablePets:revocablePets({pets:_pets})}:{}),...aliased.get(p.id),...(p.avatarFrames?{avatarFrames:p.avatarFrames.map(f=>({id:f.id,at:f.at}))}:{}),
   // Talismans in force are public (the seal by the name); what a member holds stays in their own shop view.
   ...(_talismans?.length?(list=>list.length?{activeTalismans:list}:{})(activeTalismans({talismans:_talismans},charms,now)):{}),winningStreak:p.enabled&&members.has(p.id)?avatarStreaks.get(p.id)?.winningStreak??noStreak:noStreak,losingStreak:p.enabled&&members.has(p.id)?avatarStreaks.get(p.id)?.losingStreak??noStreak:noStreak,...(guests.has(p.id)?{guest:true,guestHost:guestHostName(s,p.id)??'球友',guestHostId:guestHostPlayerId(s,p.id),guestLevel:guestLevelAt(p)}:{}),profileEditMode:profileEditMode(s,p.id,a),protectedOwner:p.id===ownerPlayerId,...(p.profile?{profile:Object.fromEntries(Object.entries(p.profile).filter(([key])=>!hiddenProfileKeys.includes(key)&&(key!=='phone'||showPhone(p.id))))}:{}),...(!admin?{rating:null,initialRating:null,ratingReason:''}:{}),ownerId:p.ownerId===a.id?a.id:''})),
  events:s.events.map(e=>({...e,canViewCourtOccupancy:a.id===ownerId||!!e.creatorId&&e.creatorId===a.id,mapUrl:googleMapsUrl(e.venue,e.address),
   ...(bountyOffer(s,e,a.playerId,now,()=>upsetOfferEligible(s,e,a.playerId,now,ledger.snapshot,bountyUpsetGap))?.kind==='upset'?{bountyUpsetEligible:true}:{}),
   // Bounty answers are private: each member sees their own (with its result once settled); administrators see all.
   // Who had an offer reissued is private like the answers: their own, or all for administrators.
   ...(e.bountyReissued?{bountyReissued:(list=>list.length?list:undefined)(e.bountyReissued.filter(r=>admin||r.playerId===a.playerId))}:{}),
   ...(e.bounties?{bounties:e.bounties.filter(b=>admin||b.playerId===a.playerId).map(b=>({...b,outcome:bountyOutcome(s,e,b,now,id=>ledger.byPlayer.get(id)??[])}))}:{}),...(e.pointsChoice?{pointsChoice:{...e.pointsChoice,votes:e.pointsChoice.votes.map(v=>({...v,voterId:v.voterId===a.id?a.id:''}))}}:{}),...(e.shuttlePlan?{shuttlePlan:{...e.shuttlePlan,votes:e.shuttlePlan.votes.map(v=>({...v,voterId:v.voterId===a.id?a.id:''}))}}:{})})),deletedEvents,mergedEventTargets,bookings:workspacePart('bookings',()=>s.bookings.map(b=>{const e=s.events.find(e=>e.id===b.eventId);return {...b,mapUrl:googleMapsUrl(b.venue??e?.venue??'',b.address??e?.address??'')}})),registrations,attendance:workspacePart('attendance',()=>s.attendance.slice()),rounds:workspacePart('rounds'+historyKey,()=>sentRounds.slice()),matches:workspacePart('matches'+historyKey,()=>sentMatches.map(m=>withScorer(s,m))),costs:rowPart('costs',s.costs,()=>s.costs.slice()),seasons:s.seasons,
  // Compatibility for tabs opened before deployment; no monthly board is shown.
  leaderboard:boards.leaderboard,quarterlyLeaderboard:boards.quarterlyLeaderboard,rankingQuarter:quarter,annualLeaderboard:boards.annualLeaderboard,rankingYear:year,period,
  singlesQuarterlyLeaderboard:boards.singlesQuarterlyLeaderboard,singlesAnnualLeaderboard:boards.singlesAnnualLeaderboard,
  social,
  pointGrants:!activityId&&isClubOwner(s,a)?pointGrants(s):[],
  treasureShop:{...treasureShopView(s,a),talismans:talismanShopView(history,a,charms,now),pets:{...petView(history,a,ledger.byPlayer.get(a.playerId),now),battle:petBattleView(history,a,ledger,now)}},
  bonds:bondView(history,a,undefined,bonds),
  matchBondTiers:workspacePart('matchBondTiers'+historyKey,()=>matchBondView({...history,matches:sentMatches.filter(m=>workspaceIds.has(m.eventId))},bonds)),
  ...(deferred?.eventIds.length?{historyDeferred:deferred.eventIds}:{}),
  achievements:activityId?Object.fromEntries(Object.entries(achievements).filter(([id])=>id===a.playerId)):workspacePart('achievements',()=>achievements),
  challenges:s.challenges.filter(c=>matchIds.has(c.sourceMatchId)&&(!c.matchId||matchIds.has(c.matchId))),
  tagVotes:[] as State['tagVotes'],awardVotes:s.awardVotes.filter(v=>v.category==='mvp').map((v,i)=>{const event=s.events.find(e=>e.id===v.eventId),voter=event&&(a.role==='admin'||isClubOwner(s,a))?s.accounts.find(x=>x.id===v.voterId):undefined;return {...v,id:v.voterId===a.id?v.id:'award:'+v.eventId+':mvp:'+i,voterId:v.voterId===a.id?a.id:'',...(voter?{voterPlayerId:voter.playerId}:{})}}),
  photos:s.photos.filter(p=>(p.kind==='avatar'||p.kind==='racket')||workspaceIds.has(p.eventId??'')).map(({key,...p})=>({...p,canDelete:canDeletePhoto(s,a,{key,...p})})),
  rotationPlans:sharedStateValue(base,'rotation|'+scope,now,computePlans)??computePlans(),settlements:rowPart('settlements',s.settlements,()=>s.settlements.map(x=>({...x,bills:x.bills,detail:x.detail}))),
  // Only what paid status needs: who, for which activity, how much.
  payments:rowPart('payments',s.payments,()=>s.payments.map(({eventId,playerId,cents,to})=>({eventId,playerId,cents,...(to?{to}:{})}))),
  audits:admin&&!activityId?visibleAudits(history,a).slice(-50):[],accounts:canManageMembers(a)?s.accounts.map(account=>({...account,...(admin?{}:{email:''}),isOwner:account.id===ownerId,canEditProfileName:profileEditMode(s,account.playerId,a)==='full',canModify:admin?account.id!==ownerId||isClubOwner(s,a):canManageAccount(s,a,account)})):[],drafts,ratingHistory,
 },s.settings.blockedWords??[]);
}
