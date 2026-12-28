import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,type DinnerRelay,type Event,type Registration,type State} from '../lib/domain/types';
import {dinnerNoticeStands,dinnerOver,settledPlace} from '../lib/domain/dinner';
import {reminderFocus,reminderPreferences,remindersForChange} from '../lib/reminder-contract';
import {currentDinnerNotice,dinnerSignature,type DinnerNotice} from '../lib/client/dinner-notices';

const now=Date.parse('2026-12-28T20:00:00Z'),later=now+3600000;
// owner organises; one and two are on the dinner list, three only signed up for the activity, four did neither.
function fixture(relay?:Partial<DinnerRelay>):State{
 const s=emptyState();
 s.accounts=['owner','one','two','three','four'].map(id=>({id,email:'',role:id==='owner'?'admin' as const:'member' as const,playerId:'p'+id}));
 s.players=s.accounts.map(a=>({id:a.playerId,name:'N-'+a.id,ownerId:a.id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''}));
 const e:Event={id:'event',title:'周日球局',start:now-4*3600000,end:now-1800000,creatorId:'owner',venue:'球馆',address:'',capacity:12,signupDeadline:now,cancelDeadline:now,note:'',status:'ended',courtMode:'interval',ballMode:'interval'};
 e.dinner={createdAt:now-3600000,open:true,places:[{id:'A',name:'面馆'},{id:'B',name:'烤肉'}],time:later,note:'',entries:['pone','ptwo'].map((playerId,i)=>({playerId,guests:0,at:i})),...relay};
 s.events=[e];
 s.registrations=['pone','ptwo','pthree'].map((playerId,i):Registration=>({id:'r'+i,eventId:'event',playerId,sequence:i,status:'confirmed',arrival:e.start,departure:e.end,note:'',cancelRequested:false,courtExempt:{mode:'none',reason:''},ballExempt:{mode:'none',reason:''}}));
 return s;
}
const change=(before:State,edit:(relay:DinnerRelay,e:Event)=>void)=>{const after=structuredClone(before);edit(after.events[0].dinner!,after.events[0]);return after};
const notices=(after:State,before:State,actor='owner',key='k')=>remindersForChange(after,before,actor,key,now).filter(n=>n.kind==='dinner');
const bill=(id:string,playerId:string)=>({id,playerId,cents:8450,note:'',at:now,shares:[]});

test('settling the place tells the dinner list and those signed up, never the one who settled it',()=>{
 const before=fixture(),after=change(before,relay=>{relay.selectedId='B'}),[notice,...rest]=notices(after,before);
 assert.equal(rest.length,0);assert.equal(notice.title,'聚餐定在 烤肉');assert.match(notice.body,/^12\/28 22:00 · 周日球局$/);
 assert.deepEqual([...notice.accountIds].sort(),['one','three','two']);assert.equal(notice.placeId,'B');assert.equal(notice.dinnerTime,later);assert.equal(notice.expires,later+dinnerOver);
 assert.deepEqual(notices(after,after),[],'an unrelated later save says nothing again');
 assert.deepEqual(notices(after,before,'one')[0].accountIds.includes('one'),false);
});
test('several places without a choice say nothing; the only place named counts as settled',()=>{
 const none=fixture();delete none.events[0].dinner;
 const open=(places:string[])=>{const after=structuredClone(none);after.events[0].dinner={...fixture().events[0].dinner!,entries:[],places:places.map(name=>({id:name,name}))};return notices(after,none)};
 assert.deepEqual(open(['面馆','烤肉']),[]);assert.deepEqual(open([]),[]);
 assert.deepEqual(open(['火锅']).map(n=>[n.title,[...n.accountIds].sort()]),[['聚餐定在 火锅',['one','three','two']]]);
 assert.equal(settledPlace({places:[{id:'A',name:'a'},{id:'B',name:'b'}]}),undefined);
});
test('a closed list tells only those on it',()=>{
 const before=fixture({open:false}),after=change(before,relay=>{relay.selectedId='A'});
 assert.deepEqual([...notices(after,before)[0].accountIds].sort(),['one','two']);
});
test('another place or another time is told once more; a dinner long over is not',()=>{
 const before=fixture({selectedId:'A'}),moved=change(before,relay=>{relay.selectedId='B'}),timed=change(before,relay=>{relay.time=later+1800000});
 assert.equal(notices(moved,before)[0].title,'聚餐改到 烤肉');
 assert.equal(notices(timed,before)[0].title,'聚餐改时间了');assert.match(notices(timed,before)[0].body,/^面馆 · 12\/28 22:30 · 周日球局$/);
 assert.equal(notices(before,moved)[0].title,'聚餐改到 面馆','moving back counts too');
 assert.deepEqual(notices(change(before,relay=>{delete relay.selectedId}),before),[],'taking the choice back says nothing');
 const past=fixture({time:now-dinnerOver});assert.deepEqual(notices(change(past,relay=>{relay.selectedId='A'}),past),[]);
});
test('a new bill tells the rest of the dinner list, without the amount; later changes to it stay silent',()=>{
 const before=fixture(),after=change(before,relay=>{relay.bills=[bill('bill','pone')]}),[notice,...rest]=notices(after,before,'one');
 assert.equal(rest.length,0);assert.equal(notice.title,'N-one 发了聚餐账单');assert.equal(notice.body,'周日球局 · 点开填你那份');assert.deepEqual(notice.accountIds,['two']);assert.equal(notice.billId,'bill');
 assert.doesNotMatch(notice.title+notice.body,/84|€/,'a lock screen never shows an amount');
 assert.deepEqual(notices(change(after,relay=>{relay.bills![0].cents=9000;relay.bills![0].shares=[{playerId:'ptwo',cents:100,at:now}]}),after,'two'),[]);
 const second=change(after,relay=>{relay.bills!.push(bill('second','ptwo'))});assert.deepEqual(notices(second,after,'two').map(n=>n.accountIds),[['one']]);
});
test('drafts, cancelled and deleted activities stay silent; a merge or a restored activity repeats nothing',()=>{
 const before=fixture(),settle=(relay:DinnerRelay)=>{relay.selectedId='A';relay.bills=[bill('bill','pone')]};
 for(const status of ['draft','cancelled'] as const)assert.deepEqual(notices(change(before,(relay,e)=>{settle(relay);e.status=status}),before),[]);
 assert.deepEqual(notices(change(before,(relay,e)=>{settle(relay);e.deletedAt=now}),before),[]);
 const done=change(before,settle),merged=structuredClone(done);merged.events.push({...structuredClone(done.events[0]),id:'target'});merged.events[0].deletedAt=now;
 const target=structuredClone(done);target.events.push({...structuredClone(done.events[0]),id:'target'});delete target.events[1].dinner;
 assert.deepEqual(notices(merged,target),[]);
 const deleted=structuredClone(done);deleted.events[0].deletedAt=now;assert.deepEqual(notices(done,deleted),[]);
});
test('a blocked word in the place name is masked',()=>{
 const before=fixture();before.settings.blockedWords=['面馆'];
 assert.equal(notices(change(before,relay=>{relay.selectedId='A'}),before)[0].title,'聚餐定在 **');
});
test('a notice stands while it still tells the member something',()=>{
 const relay=fixture({selectedId:'A',bills:[bill('bill','pone')]}).events[0].dinner!,place={placeId:'A',dinnerTime:later};
 assert.equal(dinnerNoticeStands(relay,place,'ptwo',now),true);assert.equal(dinnerNoticeStands(relay,place,'pthree',now),true);
 assert.equal(dinnerNoticeStands({...relay,open:false},place,'pthree',now),false,'too late to join');
 assert.equal(dinnerNoticeStands({...relay,selectedId:'B'},place,'ptwo',now),false);assert.equal(dinnerNoticeStands({...relay,time:later+1},place,'ptwo',now),false);
 assert.equal(dinnerNoticeStands(relay,place,'ptwo',later+dinnerOver),false);assert.equal(dinnerNoticeStands(undefined,place,'ptwo',now),false);
 assert.equal(dinnerNoticeStands(relay,{billId:'bill'},'ptwo',now),true);assert.equal(dinnerNoticeStands(relay,{billId:'gone'},'ptwo',now),false);assert.equal(dinnerNoticeStands(relay,{billId:'bill'},'pthree',now),false);
 assert.equal(dinnerNoticeStands({...relay,bills:[{...bill('bill','pone'),shares:[{playerId:'ptwo',cents:1,at:now}]}]},{billId:'bill'},'ptwo',now),false,'already entered');
 assert.equal(dinnerNoticeStands(relay,{},'ptwo',now),false);
});
test('the popup takes the oldest notice that still stands',()=>{
 const events=fixture({selectedId:'B',bills:[bill('bill','pone')]}).events,notice=(id:string,createdAt:number,about:object):DinnerNotice=>({id,eventId:'event',title:id,createdAt,...about});
 const list=[notice('bill',3,{billId:'bill'}),notice('now',2,{placeId:'B',dinnerTime:later}),notice('stale',1,{placeId:'A',dinnerTime:later}),notice('elsewhere',0,{billId:'x'})];
 assert.equal(currentDinnerNotice(list,events,'ptwo',now)?.notice.id,'now');assert.equal(currentDinnerNotice(list.slice(0,1),events,'ptwo',now)?.notice.id,'bill');
 assert.equal(currentDinnerNotice([list[2],list[3]],events,'ptwo',now),undefined);
 assert.equal(currentDinnerNotice(list,[{...events[0],status:'cancelled'}],'ptwo',now),undefined);
});
test('the notices are read again only when a recent dinner changes',()=>{
 const of=(relay:Partial<DinnerRelay>)=>dinnerSignature(fixture(relay).events,now);
 assert.equal(of({}),'','nothing settled, no bill');assert.equal(of({selectedId:'A',time:now-8*86400000}),'','an old dinner');
 const settled=of({selectedId:'A'});assert.ok(settled);assert.notEqual(of({selectedId:'B'}),settled);assert.notEqual(of({selectedId:'A',time:later+1}),settled);assert.notEqual(of({selectedId:'A',bills:[bill('b','pone')]}),settled);
 assert.equal(of({selectedId:'A',entries:[]}),settled,'signups alone do not');assert.ok(of({time:now-8*86400000,bills:[bill('b','pone')]}),'a bill posted late');
});
test('the notice opens the dinner, and preferences saved before it keep it on',()=>{
 assert.deepEqual(reminderFocus({kind:'dinner',tab:'overview'}),{section:'dinner'});
 const old={signup:false,registration:false,changes:false,matches:false,fees:false,awards:false,upcoming:false,bounty:false};
 assert.equal(reminderPreferences.parse(old).dinner,true);assert.equal(reminderPreferences.parse({...old,dinner:false}).dinner,false);
});
