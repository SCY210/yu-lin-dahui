import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,type Event,type Registration} from '../lib/domain/types';
import {reminderFocus,remindersForChange} from '../lib/reminder-contract';
const now=Date.parse('2026-10-06T12:00:00Z');
function fixture(){const s=emptyState();s.accounts=['owner','one','two','outside'].map(id=>({id,email:'',role:id==='owner'?'admin' as const:'member' as const,playerId:'p'+id}));s.players=s.accounts.map(a=>({id:a.playerId,name:a.id,ownerId:a.id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''}));const e:Event={id:'event',title:'周末球局',start:now+3600000,end:now+3*3600000,creatorId:'owner',venue:'球馆',address:'地址',capacity:12,signupDeadline:now+3*3600000,cancelDeadline:now,note:'',status:'open',courtMode:'interval',ballMode:'interval'};s.events=[e];s.bookings=[{id:'court1',eventId:e.id,name:'1号场',start:e.start,end:e.end,pricing:'hourly',cents:1200}];return s;}
const registration=(status:Registration['status']='confirmed'):Registration=>({id:'reg',eventId:'event',playerId:'pone',sequence:1,status,arrival:now+3600000,departure:now+7200000,note:'',cancelRequested:false,courtExempt:{mode:'none',reason:''},ballExempt:{mode:'none',reason:''},bookingSignups:[{bookingId:'court1',status,sequence:1,arrival:now+3600000,departure:now+7200000,note:'',cancelRequested:false,registeredAt:now,joinedAsWaitlist:status==='waitlist'}]});
test('court promotion targets only its player even when aggregate registration was already confirmed',()=>{const before=fixture();before.registrations=[registration('waitlist')];before.registrations[0].status='confirmed';const after=structuredClone(before);after.registrations[0].bookingSignups![0].status='confirmed';const notices=remindersForChange(after,before,'owner','request',now);assert.equal(notices.length,1);assert.match(notices[0].title,/候补转正/);assert.deepEqual(notices[0].accountIds,['one']);assert.equal(notices[0].bookingId,'court1');assert.equal(remindersForChange(after,after,'owner','no-op',now).length,0)});
test('important booking edits and cancellation notify affected players, never onlookers or broadcast every edit',()=>{const before=fixture();before.registrations=[registration()];const after=structuredClone(before);after.bookings[0].venue='新球馆';let notices=remindersForChange(after,before,'owner','edit',now);assert.deepEqual(notices[0].accountIds,['one']);after.events[0].status='cancelled';notices=remindersForChange(after,before,'owner','cancel',now);assert.equal(notices.filter(n=>n.kind==='changes').length,1);assert.equal(remindersForChange(after,after,'owner','later',now).length,0);after.events[0].status='open';after.bookings=structuredClone(before.bookings);after.events[0].note='普通文案编辑';assert.equal(remindersForChange(after,before,'owner','note',now).length,0)});
test('new confirmed settlement alerts only people with bills and never exposes the amount on the lock screen',()=>{const before=fixture(),after=structuredClone(before);after.settlements=[{id:'bill',eventId:'event',version:1,created:now,reason:'确认',confirmed:true,total:1000,subsidy:0,unallocated:0,bills:[{playerId:'pone',court:1000,ball:0,other:0,total:1000,minutes:60}],detail:[]}];const notice=remindersForChange(after,before,'owner','settle',now)[0];assert.equal(notice.kind,'fees');assert.deepEqual(notice.accountIds,['one']);assert.equal(notice.tab,'fees');assert.doesNotMatch(notice.body,/1000/);after.settlements[0].confirmed=false;assert.equal(remindersForChange(after,before,'owner','draft',now).length,0)});
test('a billed confirmer also receives a stable per-version reminder; revised versions notify again',()=>{
 const before=fixture(),after=structuredClone(before);after.settlements=[{id:'v1',eventId:'event',version:1,created:now,reason:'Confirmed',confirmed:true,total:1000,subsidy:0,unallocated:0,bills:[{playerId:'powner',court:500,ball:0,other:0,total:500,minutes:60},{playerId:'pone',court:500,ball:0,other:0,total:500,minutes:60}],detail:[]}];
 const first=remindersForChange(after,before,'owner','request-a',now)[0];assert.deepEqual(first.accountIds,['owner','one']);assert.equal(first.settlementId,'v1');assert.equal(first.settlementVersion,1);assert.equal(first.id,remindersForChange(after,before,'owner','request-b',now)[0].id);assert.equal(first.title,'费用分摊已确认');assert.equal(first.body,'周末球局','short: the activity name');assert.equal(remindersForChange(after,after,'owner','same',now).length,0);
 const revised=structuredClone(after);revised.settlements.push({...revised.settlements[0],id:'v2',version:2});const second=remindersForChange(revised,after,'owner','revision',now)[0];assert.notEqual(second.id,first.id);assert.match(second.title,/更新/);revised.players.find(p=>p.id==='pone')!.enabled=false;assert.deepEqual(remindersForChange(revised,after,'owner','revision',now)[0].accountIds,['owner']);
});
test('someone else signing you up (代接龙) notifies you with their name; your own signup or a slot without a signup command does not',()=>{
 const before=fixture(),audit=(actor:string,action='courtRegister',changes:Record<string,unknown>={bookingId:'court1',playerId:'pone'})=>({id:'audit-'+actor+action,at:now,actor,action,reason:'场地接龙',changes});
 const signed=structuredClone(before);signed.registrations=[registration()];signed.audits=[audit('two')];
 const notices=remindersForChange(signed,before,'two','proxy',now).filter(n=>n.kind==='registration');
 assert.equal(notices.length,1);assert.equal(notices[0].title,'传音符：道友代你接龙');assert.deepEqual(notices[0].accountIds,['one']);assert.match(notices[0].body,/^two 代你接龙 · 周末球局 · 1号场 · /);assert.equal(notices[0].bookingId,'court1');assert.equal(notices[0].status,'confirmed');
 const own=structuredClone(signed);own.audits=[audit('one')];assert.deepEqual(remindersForChange(own,before,'one','self',now).filter(n=>n.kind==='registration'),[],'own signup stays silent');
 const silent=structuredClone(signed);silent.audits=[];assert.deepEqual(remindersForChange(silent,before,'owner','merge',now).filter(n=>n.kind==='registration'),[],'merges and other slot changes are not 代接龙');
 const older=structuredClone(signed);const prior=structuredClone(before);prior.audits=structuredClone(signed.audits);assert.deepEqual(remindersForChange(older,prior,'owner','later',now).filter(n=>n.kind==='registration'),[],'an earlier request’s audit does not count again');
 const waiting=structuredClone(before);waiting.registrations=[registration('waitlist')];waiting.audits=[audit('owner','register',{before:null,input:{eventId:'event',playerId:'pone'}})];
 const w=remindersForChange(waiting,before,'owner','proxy-wait',now).filter(n=>n.kind==='registration');assert.equal(w.length,1);assert.match(w[0].body,/^owner 代你接龙 .*候补中，有空位会通知你$/);
 const rejoined=structuredClone(signed),cancelled=structuredClone(before);cancelled.registrations=[registration('cancelled')];assert.equal(remindersForChange(rejoined,cancelled,'two','again',now).filter(n=>n.kind==='registration').length,1,'a cancelled signup renewed by someone else notifies too');
});
test('a new confirmed signup and a published grouping send nothing',()=>{
 const before=fixture(),signed=structuredClone(before);signed.registrations=[registration()];
 assert.deepEqual(remindersForChange(signed,before,'one','signup',now).filter(n=>n.kind==='registration'),[],'no 报名成功');
 // A promotion from the waiting list still notifies (see the court promotion test above).
 const published=structuredClone(signed);published.rounds=[{id:'round',eventId:'event',start:now,duration:15,status:'published',eligible:['pone'],rest:[],seed:1}];published.matches=[{id:'m',eventId:'event',roundId:'round',courtId:'court',a:['pone','ptwo'],b:['powner','poutside'],status:'published',start:null,end:null,scoreA:null,scoreB:null,monthly:true,elo:true,locked:false,enteredBy:null,games:[]}];
 assert.deepEqual(remindersForChange(published,signed,'owner','publish',now).filter(n=>n.kind==='matches'),[],'no 分组发布');
});
test('a new signup and all inbox identities are stable for an identical request',()=>{const before=fixture(),after=structuredClone(before);before.events=[];const n=remindersForChange(after,before,'owner','same',now)[0];assert.equal(n.kind,'signup');assert.deepEqual(n.accountIds,['one','two','outside']);after.registrations=[registration()];assert.deepEqual(remindersForChange(after,before,'owner','same',now),remindersForChange(after,before,'owner','same',now))});
test('deleting an activity never creates a new reminder exposing its title',()=>{
 const before=fixture();before.registrations=[registration()];const after=structuredClone(before);after.events[0].deletedAt=0;
 assert.deepEqual(remindersForChange(after,before,'owner','delete',now),[]);
});
test('a reminder link brings its own section into view: the round, the open transfer, the MVP vote or the court card',()=>{
 assert.deepEqual(reminderFocus({kind:'matches',tab:'rounds',roundId:'R1'}),{roundId:'R1'});
 assert.equal(reminderFocus({kind:'matches',tab:'rounds'}),undefined);
 assert.deepEqual(reminderFocus({kind:'fees',tab:'fees'}),{section:'pay'});
 assert.deepEqual(reminderFocus({kind:'awards',tab:'social'}),{section:'awards'});
 assert.deepEqual(reminderFocus({kind:'registration',tab:'overview',bookingId:'B1'}),{section:'mine',bookingId:'B1'});
 assert.equal(reminderFocus({kind:'changes',tab:'overview'}),undefined,'a change notice opens the activity as before');
 assert.equal(reminderFocus({kind:'bounty',tab:'overview'}),undefined);
});
