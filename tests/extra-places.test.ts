import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,type Event} from '../lib/domain/types';
import {apply} from '../lib/domain/commands';
import {bookingRows} from '../lib/domain/booking-signups';
import {pointsPhases} from '../lib/domain/points-phases';
import {calculateSettlement} from '../lib/domain/money';
import {eventCourtCount} from '../lib/domain/scheduling';
import {remindersForChange} from '../lib/reminder-contract';
import {bookingClaimVersion} from '../lib/domain/booking-claims';

// docs/EXTRA_PLACES.md：仿 12 月 5 日 Hortaleza 活动，2号场 15–21 点一直开，1号场 16–18 点，4号场 19–21 点，
// 中间 18–19 点用加位让 1号场、4号场的人在 2号场轮换。
const hour=3600000,t=(h:number)=>Date.parse('2027-04-10T00:00:00Z')+h*hour,early=t(15)-72*hour;
function fixture(){
 const s=emptyState();s.settings.initialized=true;
 const e:Event={id:'event',creatorId:'host',title:'虚构加位活动',start:t(15),end:t(21),venue:'模拟球馆',address:'',capacity:6,signupDeadline:t(21),cancelDeadline:t(15)-24*hour,status:'open',attendanceMode:'automatic',note:'',courtMode:'interval',ballMode:'interval'};s.events.push(e);
 for(let i=0;i<10;i++){const id=String(i);s.accounts.push({id:i===0?'host':'user'+id,playerId:id,role:'member',email:''});s.players.push({id,name:'虚构球友'+id,ownerId:s.accounts[i].id,enabled:true,initialRating:1000,rating:1000,ratedGames:0,ratingReason:''})}
 s.bookings.push(
  {id:'two',eventId:e.id,name:'2号场',start:t(15),end:t(21),signupCapacity:4,pricing:'total',cents:6000},
  {id:'one',eventId:e.id,name:'1号场',start:t(16),end:t(18),signupCapacity:4,pricing:'total',cents:2000},
  {id:'four',eventId:e.id,name:'4号场',start:t(19),end:t(21),signupCapacity:4,pricing:'total',cents:2000});
 return {s,e};
}
const account=(s:ReturnType<typeof emptyState>,id:string)=>s.accounts.find(a=>a.playerId===id)!;
async function join(s:ReturnType<typeof emptyState>,id:string,court:string,arrival?:number,departure?:number){const b=s.bookings.find(b=>b.id===court)!;return apply(s,account(s,id),'courtRegister',{noticeAccepted:true,bookingId:court,playerId:id,arrival:arrival??b.start,departure:departure??b.end,note:''},early)}
async function openExtra(s:ReturnType<typeof emptyState>,capacity=2){await apply(s,s.accounts[0],'extraSlot',{eventId:'event',start:t(18),end:t(19),signupCapacity:capacity,reason:''},early);return s.bookings.find(b=>b.extra)!}

test('只有宗主、副宗主或活动创建者能开启加位；时段要在活动内，且这段时间球馆要有场地',async()=>{
 const {s}=fixture();
 await assert.rejects(()=>apply(s,account(s,'1'),'extraSlot',{eventId:'event',start:t(18),end:t(19),signupCapacity:2,reason:''},early),/403/);
 await assert.rejects(()=>apply(s,s.accounts[0],'extraSlot',{eventId:'event',start:t(21),end:t(22),signupCapacity:2,reason:''},early),/活动时间内/);
 await assert.rejects(()=>apply(s,s.accounts[0],'extraSlot',{eventId:'event',start:t(18),end:t(19),signupCapacity:2,venue:'另一个球馆',reason:''},early),/没有地方打/);
 const b=await openExtra(s);
 assert.deepEqual({name:b.name,start:b.start,end:b.end,cap:b.signupCapacity,cents:b.cents,extra:b.extra},{name:'加位',start:t(18),end:t(19),cap:2,cents:0,extra:true});
 assert.equal(eventCourtCount(s,s.events[0]),3,'加位不算一块场');
 await assert.rejects(()=>apply(s,s.accounts[0],'bookingEdit',{bookingId:b.id,name:'加位',start:t(18),end:t(19),pricing:'total',cents:500,reason:''},early),/加位请用加位设置修改/);
 await assert.rejects(()=>apply(s,account(s,'1'),'bookingClaim',{bookingId:b.id,start:b.start,end:b.end,expected:bookingClaimVersion(b),reason:''},early),/场地不存在/);
 // 调整：人数不能少于已正式加位的人，时段不能裁掉已有加位时间。
 await join(s,'1','one');await join(s,'1',b.id);await join(s,'2','four');await join(s,'2',b.id);
 await assert.rejects(()=>apply(s,s.accounts[0],'extraSlot',{eventId:'event',bookingId:b.id,start:t(18),end:t(19),signupCapacity:1,reason:''},early),/人数不能少于/);
 await apply(s,s.accounts[0],'extraSlot',{eventId:'event',bookingId:b.id,start:t(18),end:t(19),signupCapacity:3,reason:''},early);
 assert.equal(s.bookings.find(x=>x.id===b.id)!.signupCapacity,3);
});

test('道友自己接龙加位，组织者可直接添加名单；超出人数按接龙顺序候补，已接这段时间其他场地的人加不进来',async()=>{
 const {s}=fixture();await join(s,'1','one');await join(s,'5','two');
 const b=await openExtra(s);
 await join(s,'1',b.id);
 const before=structuredClone(s);
 await apply(s,s.accounts[0],'extraAdd',{playerIds:['2','3'],bookingId:b.id,reason:''},early);
 assert.deepEqual(bookingRows(s,b.id).sort((x,y)=>x.sequence-y.sequence).map(r=>[r.playerId,r.status]),[['1','confirmed'],['2','confirmed'],['3','waitlist']]);
 // 组织者加的人会收到「道友代你接龙」，开启加位本身不发「活动安排有变更」。
 const notices=remindersForChange(s,before,'host','extra-add',early).filter(n=>n.kind==='registration');
 assert.deepEqual(notices.map(n=>n.accountIds[0]).sort(),['user2','user3']);assert.ok(notices.every(n=>n.title==='传音符：道友代你接龙'&&n.body.includes('加位')));
 const opened=fixture();await join(opened.s,'1','one');const quiet=structuredClone(opened.s);await openExtra(opened.s);
 assert.deepEqual(remindersForChange(opened.s,quiet,'host','open-extra',early).filter(n=>n.kind==='changes'),[]);
 await assert.rejects(()=>apply(s,s.accounts[0],'extraAdd',{playerIds:['5'],bookingId:b.id,reason:''},early),/虚构球友5：你已报名其他场地的重叠时段/);
 await assert.rejects(()=>apply(s,account(s,'4'),'extraAdd',{playerIds:['4'],bookingId:b.id,reason:''},early),/403/);
 await assert.rejects(()=>apply(s,s.accounts[0],'extraAdd',{playerIds:['4'],bookingId:'two',reason:''},early),/只能往加位里直接加人/);
});

test('加位的人在那段时间进入本球馆真实场地的排场，加位本身从不当场地',async()=>{
 const {s,e}=fixture();
 for(const id of ['5','6','7'])await join(s,id,'two');
 await join(s,'1','one');await join(s,'2','four');
 const b=await openExtra(s);await join(s,'1',b.id);await join(s,'2',b.id);
 const phase=pointsPhases(s,e,t(18),t(19))[0];
 assert.deepEqual(phase.courts.map(c=>c.id),['two'],'18–19 点只有 2号场一块场');
 assert.deepEqual(phase.players.slice().sort(),['1','2','5','6','7'],'加位的人和 2号场的人一起轮换');
 assert.ok(pointsPhases(s,e,t(15),t(21)).every(p=>p.courts.every(c=>c.id!==b.id)));
});

test('加位的人分摊那段时间的场费，加位自己不收费也不出现在费用明细里',async()=>{
 const {s,e}=fixture();
 for(const id of ['5','6'])await join(s,id,'two');
 const without=calculateSettlement(s,e,e.end);
 await join(s,'1','one',t(16),t(18));
 const b=await openExtra(s);await join(s,'1',b.id);
 const result=calculateSettlement(s,e,e.end);
 assert.ok(result.detail.every(d=>d.item!==b.id),'加位不出现在费用明细');
 assert.equal(result.total,without.total,'总场费不变：加位是 0 元');
 const hourOfTwo=result.detail.filter(d=>d.item==='two'&&d.start>=t(18)&&d.end<=t(19));
 assert.ok(hourOfTwo.length&&hourOfTwo.every(d=>Object.keys(d.shares).sort().join()==='1,5,6'),'18–19 点 2号场的场费由加位的人和 2号场的人一起分摊');
 assert.equal(result.bills.reduce((n,x)=>n+x.total,0)+result.subsidy+result.unallocated,result.total);
});
