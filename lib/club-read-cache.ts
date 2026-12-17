import {cupClockAt} from './domain/pet-cup';
import type {Account,Event,Settings,State} from './domain/types';
import {awardVotingClosesAt} from './domain/activity-voting';
import {bountyHonorUntil,bountyOfferAt} from './domain/bounties';
import {nextHornEnd} from './domain/horn';
import {redPacketHiddenAt} from './domain/red-packet-clock';
import {nextAliasEnd} from './domain/alias';
import {practiceState} from './domain/pet-practice-clock';
import {madridWeek} from './domain/pet-buffs';
import {madridDateTime,madridEpoch} from './time-planning';
import {limitsOf,sortieState} from './domain/pet-battle';
import {buffUntil,defendBusyUntil,guardRecoveryLine,restingUntil,woundLine} from './domain/pet-battle-rules';
import {raidClockAt} from './domain/pet-raid-events';
import {bagPets} from './domain/pet-storage';
import {countedGames,isHiddenPet,nextPetDayAt} from './domain/pets';
import {petPlayCutoff} from './domain/pet-activity-shared';
import {petHp,petHpReachAt} from './domain/pet-health';
import {sharedRealmLedger} from './club-view-shared';
import {attendanceForEvent,usesAutomaticAttendance} from './domain/attendance';
import {registrationSpans} from './domain/booking-signups';
import {pointsWindow,roundMinutes} from './domain/points-window';
import {inactivityDeadline,isRatedMatch} from './domain/realm-rating';
import {month} from './domain/types';
import {nextQuarterStart} from './ranking-quarter';
import {createHash} from 'node:crypto';

const minute=60000,roundDuration=20*minute;
const maxAge=5*60000;
/** While an activity runs, a view is reused for at most this long even if no clock boundary below applies. */
export const liveMaxAge=15000;
export type ClubReadVersion={revision:number;settings:Pick<Settings,'initialized'|'ownerAccountId'>;account:Account|null;profileRestrictions?:State['profileRestrictions'];noticeScope?:{version:string;contentHash:string}};
export type ClubReadIdentity={userId:string;method:string;username:string|null;activityId?:string};
const scope=(version:ClubReadVersion,identity:ClubReadIdentity,period:string,year:number)=>JSON.stringify([
 version.noticeScope??null,version.profileRestrictions??null,version.revision,version.settings.initialized,version.settings.ownerAccountId??null,version.account,
 identity.userId,identity.method,identity.username,period,year,identity.activityId??null,
]);

// 过期和无效标记必定需要完整读取。预检不授予访问权，也不直接返回 304。
function* validatorCandidates(header:string,now:number){
  // GET validators use weak comparison. Proxies may weaken ETags after compression.
  for(const candidate of header.split(',')){
   const value=candidate.trim(),parts=/^(?:W\/)?"club-([0-9a-z]{1,12})-([0-9a-f]{40})"$/.exec(value);
   if(!parts)continue;
   const expires=parseInt(parts[1],36);
   if(!Number.isSafeInteger(expires)||now>=expires||expires>now+maxAge)continue;
   yield {value,expires,hash:parts[2]};
  }
}
export function hasLiveValidator(header:string|null,now:number){
 return !!header&&header.length<=8192&&!validatorCandidates(header,now).next().done;
}

/** Stateless validators: the ETag carries its expiry and a digest of everything the view depends on (deployed build,
 * notice text, revision, settings, the account's permissions, identity and query), so any Worker isolate can answer
 * 304 without having served the original response. Nothing is stored and no response or state is shared.
 * A forged or edited token can at most make its own sender keep a view they already have: a 304 carries no body,
 * and a digest from another identity, revision or build never matches. */
export function createClubReadCache(build:string|(()=>string)=''){
 const digest=(scopeText:string,expires:number)=>createHash('sha256').update((typeof build==='function'?build():build)+'|'+expires+'|'+scopeText).digest('hex').slice(0,40);
 const match=(header:string|null,version:ClubReadVersion,identity:ClubReadIdentity,period:string,year:number,now:number):string|null=>{
  if(!header||header.length>8192||!version.settings.initialized||!version.account)return null;
  const expected=scope(version,identity,period,year);
  for(const {value,expires,hash} of validatorCandidates(header,now)){
   if(digest(expected,expires)===hash)return value.startsWith('W/')?value.slice(2):value;
  }
  return null;
 };
 return {
  match,
  matches(...args:Parameters<typeof match>){return match(...args)!==null},
  remember(version:ClubReadVersion,identity:ClubReadIdentity,period:string,year:number,expires:number,now:number){
   if(expires<=now)return null;
   const until=Math.min(expires,now+maxAge);
   return '"club-'+until.toString(36)+'-'+digest(scope(version,identity,period,year),until)+'"';
  },
 };
}

/** Clock moments inside a running activity at which a member's view, or the clock-driven maintenance that only runs
 * on a full read (auto-started rounds, refilled live courts), can change without a write. */
function liveBoundaries(s:State,e:Event,boundary:(at:number)=>void,now:number){
 const round=roundMinutes(e)*minute,window=pointsWindow(e),cuts=[e.start,e.end];
 boundary(window.start);boundary(window.end);
 // Automatic gap games need five whole minutes before the phase/window ends.
 boundary(window.end-5*minute+1);
 for(const r of s.rounds)if(r.eventId===e.id){boundary(r.start);boundary(r.start+r.duration*minute)}
 // Courts and players count for a round only while they remain for its whole length.
 // These same arrival/departure/booking cuts switch confirmed planned phases:
 // expire the validator at the cut even when an earlier court is still playing.
 for(const b of s.bookings)if(b.eventId===e.id){cuts.push(b.start,b.end);boundary(b.end-round+1)}
 for(const r of s.registrations)if(r.eventId===e.id)for(const span of registrationSpans(s,e,r)){cuts.push(span.start,span.end??e.end);boundary((span.end??e.end)-round+1)}
 for(const at of cuts){
  boundary(at);
  boundary(at-5*minute+1);
  // The remaining rounds of the current attendance/court phase (pointsRoundWindows) drop by one each time fewer than
  // five minutes are left beyond a whole number of rounds before the phase ends.
  for(let k=0;k<=48&&at-(k*round+5*minute)>now;k++)boundary(at-(k*round+5*minute));
 }
}

// 别人的出征灵宠归队时，单挑守家和团战阵容都会变，但没有写入。只对完整读取找下一次归队，
// 同一份只读快照的所有查看者共用，不能按战绩版本复用（仅灵宠变化时战绩版本可能不变）。
const guardReturns=new WeakMap<State,{from:number;at:number}>();
function guardThreshold(s:State,p:State['players'][number],pet:NonNullable<State['players'][number]['pets']>['items'][number],now:number,rate:number,line:(max:number)=>number){
 if(!pet.guardRecovery)return Infinity;
 const timeOnly=petHp(pet,p.pets,[],now,rate);
 if(timeOnly.hp>=line(timeOnly.max))return Infinity;
 return petHpReachAt(pet,p.pets,countedGames(s,sharedRealmLedger(s,now).byPlayer.get(p.id)),now,rate,line);
}
function nextGuardReturn(s:State,now:number,rate:number){
 const hit=guardReturns.get(s);
 if(hit&&hit.from<=now&&now<hit.at)return hit.at;
 let at=Infinity;
 const members=new Set(s.accounts.map(a=>a.playerId));
 for(const p of s.players)if(p.enabled&&p.pets?.items.length&&members.has(p.id)){
  for(const pet of bagPets(p.pets)){
   if(!pet.guardRecovery&&defendBusyUntil(pet)<=now)continue;
   if(isHiddenPet(s,p.id,pet))continue;
   const until=defendBusyUntil(pet);
   if(until>now&&until<at)at=until;
   at=Math.min(at,guardThreshold(s,p,pet,now,rate,guardRecoveryLine));
  }
 }
 if(Object.isFrozen(s))guardReturns.set(s,{from:now,at});
 return at;
}

/** An unchanged revision is not enough: availability / personality / remaining rounds change at clock boundaries.
 * During a running activity the view is reused only until its next live boundary, and for liveMaxAge at most;
 * other views expire before their next boundary. Fee estimates of a running activity use its planned end. */
export function clubViewValidUntil(s:State,a:Account,now:number){
 let expires=now+maxAge;
 const boundary=(at:number)=>{if(at>now)expires=Math.min(expires,at)};
 boundary(nextQuarterStart(month(now)));
 const events=s.events.filter(e=>e.deletedAt===undefined&&(a.role==='admin'||e.status!=='draft'||e.creatorId===a.id));
 for(const e of events){
  if(e.start<=now&&now<e.end){
   // Legacy check-in attendance bills elapsed minutes continuously: keep those activities on full refresh.
   if(!usesAutomaticAttendance(e))return now;
   expires=Math.min(expires,now+liveMaxAge);liveBoundaries(s,e,boundary,now);
  }
  // The same end boundary also switches live actions to their final signup
  // phase for manual overtime; expired activities are never auto-restarted.
  boundary(bountyOfferAt(e));boundary(e.start);boundary(e.end);
  // 自动到场时段已裁到活动结束，过期后不再有未来边界。手动记录仍逐条检查。
  if(usesAutomaticAttendance(e)&&e.end<=now)continue;
  for(const attendance of attendanceForEvent(s,e)){
   boundary(attendance.start);
   if(attendance.end!==null){boundary(attendance.end);boundary(attendance.end-roundDuration+1)}
  }
 }
 // 预约可跨过活动结束时间，仍对每条可见预约检查一次。
 const workspaceIds=new Set(events.map(e=>e.id));
 for(const booking of s.bookings)if(workspaceIds.has(booking.eventId)){
  boundary(booking.start);boundary(booking.end-roundDuration+1);
 }
 // A historical score can be entered with a future end time. Achievements only
 // unlock when that completed fact has actually happened.
 // Realms settle when an activity with results ends, even one this account cannot see.
 const scored=new Set(s.matches.filter(m=>m.status==='complete').map(m=>m.eventId));
 for(const e of s.events)if(scored.has(e.id))boundary(e.end);
 const visibleIds=new Set(s.events.filter(e=>a.role==='admin'||e.status!=='draft'||e.creatorId===a.id).map(e=>e.id));
 for(const m of s.matches)if(['complete','forfeit'].includes(m.status)&&visibleIds.has(m.eventId)&&m.end!==null)boundary(m.end);
 // The member's first start closes their offer; a published opportunity may also pass without a write.
 for(const m of s.matches)if(visibleIds.has(m.eventId)&&m.start!==null)boundary(m.start);
 const upcomingRounds=new Set(s.matches.filter(m=>m.status==='published'&&visibleIds.has(m.eventId)).map(m=>m.roundId));
 for(const r of s.rounds)if(upcomingRounds.has(r.id))boundary(r.start);
 // Derived realm/placement and grouping strength can restart without a write.
 for(const m of s.matches)if(m.end!==null&&Number.isFinite(m.end)){
  const deadline=inactivityDeadline(m.end);
  if(deadline>now&&deadline<expires&&isRatedMatch(m,now))boundary(deadline);
 }
 // MVP voting closes on the clock: the result, its points and the winner's notice appear without a write.
 const voted=new Set(s.awardVotes.map(v=>v.eventId));
 for(const e of s.events)if(voted.has(e.id))boundary(awardVotingClosesAt(e));
 // A completed bounty leaves the club-wide banner a day after its activity ends.
 for(const e of s.events)if(e.bounties?.some(b=>b.status==='accepted'))boundary(bountyHonorUntil(e));
 // A 传音玉简 leaves the top banner when its bought duration ends.
 boundary(nextHornEnd(s,now));
 // A 化名符 name changes back when its bought duration ends.
 boundary(nextAliasEnd(s,now));
 // 领完的红包只剩移出记录的边界。无写入时也必须让客户端及时收到过期状态。
 for(const packet of s.settings?.redPackets??[]){
  if(packet.grabs.length<packet.shares.length)boundary(packet.until);
  boundary(redPacketHiddenAt(packet));
 }
 // 凶水 · 九婴（2026-12-15）：潮汐每小时换属性、羿弓窗口结束、凿齿换姿态、九婴长头、到点结算，都不靠写入
 const raid=s.settings?.petRaid;if(raid)for(const at of raidClockAt(raid,now))boundary(at);
 // 灵宠大赛（2026-12-15）：报名截止、秘境崩塌、每轮时段、每局禁场排阵截止，都不靠写入
 for(const at of cupClockAt(s.settings?.petCup,now))boundary(at);
 // 出征次数每隔几分钟回来 1 次，重伤只靠时间到点就好（灵宠斗法，2026-12-11）：自己的斗法面板到点就变。
 const L=limitsOf(s),p=a.playerId?s.players.find(p=>p.id===a.playerId):undefined,pets=p?.pets,rate=60/L.fullMinutes;
 if(a.playerId)boundary(nextGuardReturn(s,now,rate));
 // 山海试炼也向无宠道友开放，周一当地零点要换关。马德里周一零点在 UTC 周日，仅该日需比较周次。
 if(p?.enabled&&new Date(expires).getUTCDay()===0&&madridWeek(now)!==madridWeek(expires)){
  boundary(madridEpoch(madridDateTime(expires).slice(0,10)+'T00:00'));
 }
 // 打球和灵宠分开的那一刻（2026-12-18）：等着的战意标记到点消失。
 boundary(petPlayCutoff);
 if(pets){
  // 孵化进度、陪伴进度从那以后按「满一天」涨（lib/domain/pets.ts nextPetDayAt），到点能破壳、长大或化形，都不靠写入。
  boundary(nextPetDayAt(pets,now));
  // 扶持的今日照顾和周一重置都按马德里当地零点变化。只在五分钟窗口跨日时换算时区。
  if(pets.support?.care&&madridDateTime(now).slice(0,10)!==madridDateTime(expires).slice(0,10)){
   boundary(madridEpoch(madridDateTime(expires).slice(0,10)+'T00:00'));
  }
  boundary(sortieState(L,pets.sorties,now).next??0);
  if(pets.practiceFullAt)boundary(practiceState(pets.practiceFullAt,now).next??0);
  const bag=new Set(bagPets(pets));
  for(const pet of pets.items){
   if(bag.has(pet)){
    boundary(restingUntil(pet,L)); // 喘口气只管本人背包里的出征面板，到点刷新
    if(pet.guardRecovery&&p){
     boundary(guardThreshold(s,p,pet,now,rate,woundLine));
     boundary(guardThreshold(s,p,pet,now,rate,guardRecoveryLine));
    }
   }
   for(const w of pet.wounds??[])if(w.cured===undefined&&w.heals!==undefined)boundary(w.heals);
  }
  // 伏魔丹、回元丹到点失效
  boundary(buffUntil(pets.buffs?.raid,now));boundary(buffUntil(pets.buffs?.regen,now));
 }
 return expires;
}
