import {activityNoticeVersion} from '../lib/activity-notice';
const acceptedActivityNotice={noticeAccepted:true,noticeVersion:activityNoticeVersion};
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,type Event} from '../lib/domain/types';
import {apply} from '../lib/domain/commands';
import {attendanceForEvent} from '../lib/domain/attendance';
import {calculateSettlement} from '../lib/domain/money';
import {bookingRows} from '../lib/domain/booking-signups';
import {propose,validateRound,readyIds} from '../lib/domain/grouping';
import {fixedPartnerTeams,proposeFixed} from '../lib/domain/fixed-partners';
import {projectClubState} from '../lib/club-view';
import {remindersForChange} from '../lib/reminder-contract';
const hour=3600000,start=Date.parse('2027-04-10T12:00:00Z'),end=start+4*hour,early=start-48*hour;
function fixture(cap=4){
 const s=emptyState();s.settings.initialized=true;
 const e:Event={id:'event',creatorId:'host',title:'虚构场地接龙',start,end,venue:'模拟球馆',address:'',capacity:4,signupDeadline:end,cancelDeadline:start-24*hour,status:'open',attendanceMode:'automatic',note:'',courtMode:'interval',ballMode:'interval'};s.events.push(e);
 for(let i=0;i<10;i++){const id=String(i);s.accounts.push({id:i===0?'host':'user'+id,playerId:id,role:'member',email:''});s.players.push({id,name:'虚构球友'+id,ownerId:s.accounts[i].id,enabled:true,initialRating:1000+i*10,rating:1000+i*10,ratedGames:0,ratingReason:''})}
 s.bookings.push({id:'A',eventId:e.id,name:'一号场',start,end:start+hour,signupCapacity:cap,pricing:'total',cents:1200},{id:'B',eventId:e.id,name:'二号场',start,end:start+hour,signupCapacity:cap,pricing:'total',cents:2400},{id:'C',eventId:e.id,name:'一号场',start:start+2*hour,end:start+3*hour,signupCapacity:cap,pricing:'total',cents:1200});return {s,e};
}
async function join(s:ReturnType<typeof emptyState>,id:string,court='A',now=early,overrides={}){const b=s.bookings.find(b=>b.id===court)!;return apply(s,s.accounts.find(a=>a.playerId===id)!,'courtRegister',{...acceptedActivityNotice,bookingId:court,playerId:id,arrival:b.start,departure:b.end,note:'',...overrides},now)}

/** Court B runs at the same time and venue as A; with no room there, A's waiting list cannot move across (候补跨场地递补). */function closeB(s:ReturnType<typeof emptyState>){s.bookings.find(b=>b.id==='B')!.signupCapacity=0}
test('新报名在活动开始前 2 小时截止，已报名可调整，创建者仍可代加，时段结束后拒绝',async()=>{
 const {s,e}=fixture();
 await join(s,'1');assert.equal(bookingRows(s,'A')[0].status,'confirmed');
 await apply(s,s.accounts[2],'register',{...acceptedActivityNotice,eventId:e.id,playerId:'2',arrival:start,departure:end,note:''},early);
 assert.equal(s.registrations.find(r=>r.playerId==='2')!.status,'confirmed');
 const closed=structuredClone(s);
 await assert.rejects(()=>join(s,'4','A',start-2*hour),/报名已截止/);
 await assert.rejects(()=>apply(s,s.accounts[4],'register',{...acceptedActivityNotice,eventId:e.id,playerId:'4',arrival:start,departure:end,note:''},start-hour),/报名已截止/);
 assert.deepEqual(s,closed);
 await join(s,'4','A',start-2*hour-1);assert.ok(bookingRows(s,'A').some(r=>r.playerId==='4'),'just before the deadline still works');
 await apply(s,s.accounts[2],'register',{...acceptedActivityNotice,eventId:e.id,playerId:'2',arrival:start,departure:start+2*hour,note:''},start-hour);
 assert.equal(s.registrations.find(r=>r.playerId==='2')!.departure,start+2*hour,'an existing sign-up can still be adjusted');
 await apply(s,s.accounts[0],'register',{...acceptedActivityNotice,eventId:e.id,playerId:'5',arrival:start,departure:end,note:''},start-hour);
 assert.ok(s.registrations.some(r=>r.playerId==='5'&&r.status!=='cancelled'),'the organiser can still add players');
 const before=structuredClone(s);
 await assert.rejects(()=>join(s,'3','A',start+hour),/时段已结束/);
 await assert.rejects(()=>apply(s,s.accounts[3],'register',{...acceptedActivityNotice,eventId:e.id,playerId:'3',arrival:start,departure:end,note:''},end),/时段已结束/);
 assert.deepEqual(s,before);
});

test('取消截止后、报名截止前仍可报名，未开放或已结束的活动继续阻止报名',async()=>{
 const {s,e}=fixture();
 await join(s,'1','A',start-3*hour);assert.equal(bookingRows(s,'A')[0].status,'confirmed');
 for(const status of ['draft','locked','ended','cancelled'] as const){
  e.status=status;const before=structuredClone(s);
  await assert.rejects(()=>join(s,'2'),/未开放报名|活动已结束/);assert.deepEqual(s,before);
 }
});

test('创建及编辑活动不再需要填写报名截止时间',async()=>{
 const {s,e}=fixture();
 await apply(s,s.accounts[0],'event',{title:'无报名截止活动',start,end,venue:'模拟球馆',address:'',capacity:4,cancelDeadline:start-24*hour,note:'',status:'open',bookings:[{advancedBy:s.accounts[0].playerId,name:'测试场地',start,end,pricing:'total',cents:0}]},early);
 const created=s.events.at(-1)!;assert.equal(created.title,'无报名截止活动');
 await apply(s,s.accounts[0],'eventEdit',{eventId:created.id,title:'编辑无截止活动',venue:e.venue,address:'',capacity:4,cancelDeadline:start-24*hour,note:'',reason:'修改标题'},early);
 assert.equal(created.title,'编辑无截止活动');assert.equal(created.cancelDeadline,start-24*hour);
});
test('每场独立上限、候补；同一人多时段总名单只计一次',async()=>{const {s}=fixture(1);closeB(s);await join(s,'1');await join(s,'2');await join(s,'1','C');assert.equal(bookingRows(s,'A').find(r=>r.playerId==='2')!.status,'waitlist');assert.equal(bookingRows(s,'C')[0].status,'confirmed');assert.equal(s.registrations.filter(r=>r.playerId==='1').length,1);assert.equal(s.registrations[0].status,'confirmed');await join(s,'2','C');assert.equal(s.registrations.find(r=>r.playerId==='2')!.status,'waitlist')});
test('重复保存保留名额和接龙顺序，不新增参加记录',async()=>{const {s}=fixture();await join(s,'1');const original=structuredClone(s.registrations[0]);await join(s,'1','A',early+1000);assert.equal(s.registrations[0].noticeAcknowledgements,undefined,'报名不再制造新的同意记录');assert.deepEqual(s.registrations[0],original);assert.equal(s.attendance.length,0)});
test('重叠场地拒绝、相接时段允许；非法参加范围不留数据',async()=>{const {s}=fixture();await join(s,'1');const prior=structuredClone(s.registrations);await assert.rejects(()=>join(s,'1','B'),/重叠/);assert.deepEqual(s.registrations,prior);await assert.rejects(()=>join(s,'2','A',early,{arrival:start-hour}),/所选场地/);assert.deepEqual(s.registrations,prior);s.bookings[2].start=start+hour;s.bookings[2].end=start+2*hour;await join(s,'1','C');assert.equal(s.registrations[0].bookingSignups!.length,2)});
test('取消仅释放本场名额并递补，其他时段和候补顺序保持',async()=>{const {s}=fixture(1);closeB(s);await join(s,'1');await join(s,'2');await join(s,'1','C');await join(s,'3','C');await apply(s,s.accounts[1],'courtCancel',{bookingId:'A',playerId:'1',reason:'虚构取消'},early);assert.equal(bookingRows(s,'A')[0].playerId,'2');assert.equal(bookingRows(s,'A')[0].status,'confirmed');assert.equal(bookingRows(s,'C').find(r=>r.playerId==='1')!.status,'confirmed');assert.equal(bookingRows(s,'C').find(r=>r.playerId==='3')!.status,'waitlist')});
test('取消已参加时段归档本场费用，递补不会追溯参加',async()=>{const {s,e}=fixture(1);closeB(s);await join(s,'1');await join(s,'2');await join(s,'1','C');await apply(s,s.accounts[0],'courtCancel',{bookingId:'A',playerId:'1',reason:'提前离开'},start+hour/2);const result=calculateSettlement(s,e,end);assert.equal(result.bills.find(b=>b.playerId==='1')!.court,3000);assert.equal(result.bills.find(b=>b.playerId==='2')!.court,1800);assert.equal(result.unallocated,0,'an empty court is shared by everyone present at that time');assert.equal(s.attendance[0].bookingId,'A');assert.equal(bookingRows(s,'A')[0].promotedAt,start+hour/2)});
test('晚取消只申请不释放名额，副宗主批准后本场递补',async()=>{const {s}=fixture(1);closeB(s);await join(s,'1');await join(s,'2');await apply(s,s.accounts[1],'courtCancel',{bookingId:'A',playerId:'1',reason:'无法来'},start-hour);assert.equal(bookingRows(s,'A')[0].cancelRequested,true);assert.equal(bookingRows(s,'A')[1].status,'waitlist');await apply(s,s.accounts[0],'courtCancel',{bookingId:'A',playerId:'1',reason:'批准'},start-hour);assert.equal(bookingRows(s,'A')[0].playerId,'2')});
test('非连续时段空档不进入出勤、分组或费用；同一时段各场费由所有在场球友平分',async()=>{const {s,e}=fixture();await join(s,'1');await join(s,'1','C');await join(s,'2','B');const spans=attendanceForEvent(s,e).filter(a=>a.playerId==='1');assert.equal(spans.length,2);assert.ok(!readyIds(s,e.id,start+1.5*hour).includes('1'));const result=calculateSettlement(s,e,end);assert.equal(result.bills.find(b=>b.playerId==='1')!.minutes,120);assert.equal(result.bills.find(b=>b.playerId==='1')!.court,3000);assert.equal(result.bills.find(b=>b.playerId==='2')!.court,1800);assert.equal(result.unallocated,0);assert.equal(result.bills.reduce((n,b)=>n+b.total,0),result.total)});
test('场费所有模式由同一时段所有在场球友分摊，不分报的是哪块场，球费使用活动时段',async()=>{for(const mode of ['equal','duration','interval'] as const){const {s,e}=fixture();e.courtMode=mode;await join(s,'1');await join(s,'2','B');await join(s,'1','C');s.costs.push({id:'balls',eventId:e.id,type:'ball',name:'测试用球',pricing:'total',cents:600,tubeCount:12,used:0,start,end:start+hour,bearer:'members'});const bills=calculateSettlement(s,e,end).bills;assert.equal(bills.find(b=>b.playerId==='1')!.court,3000);assert.equal(bills.find(b=>b.playerId==='2')!.court,1800);assert.equal(bills.find(b=>b.playerId==='1')!.ball,300);assert.equal(bills.find(b=>b.playerId==='2')!.ball,300)}});
test('上限12人两块场同时段只报11人时，所有人场费完全相同',async()=>{for(const mode of ['equal','duration','interval'] as const){const {s,e}=fixture(6);e.courtMode=mode;e.capacity=12;for(const b of s.bookings.slice(0,2)){b.cents=2000;b.end=start+2*hour}s.bookings.splice(2);for(let i=0;i<11;i++){if(i===10){const id='10';s.accounts.push({id:'user10',playerId:id,role:'member',email:''});s.players.push({id,name:'虚构球友10',ownerId:'user10',enabled:true,initialRating:1000,rating:1000,ratedGames:0,ratingReason:''})}await join(s,String(i),i<6?'A':'B')}const result=calculateSettlement(s,e,end);assert.equal(result.bills.length,11);assert.equal(new Set(result.bills.map(b=>b.court)).size,1,mode+': '+JSON.stringify(result.bills.map(b=>b.court)));assert.equal(result.bills[0].court,364);assert.equal(result.unallocated,0);assert.equal(result.bills.reduce((n,b)=>n+b.total,0)+result.subsidy+result.unallocated,result.total)}});
test('分组、固定搭档、发布验证不能跨到其他球馆',async()=>{const {s,e}=fixture();s.bookings.find(b=>b.id==='B')!.venue='另一测试球馆';for(let i=0;i<8;i++)await join(s,String(i),i<4?'A':'B');const proposal=propose(s,e,start,20,7);assert.equal(proposal.courts.length,2);for(const m of proposal.courts)assert.ok([...m.a,...m.b].every(id=>Number(id)<4?m.courtId==='A':m.courtId==='B'));const fixed=proposeFixed(s,e,start,20,7,fixedPartnerTeams(s,e));for(const m of fixed.courts)assert.ok([...m.a,...m.b].every(id=>Number(id)<4?m.courtId==='A':m.courtId==='B'));const invalid=structuredClone(proposal.courts);[invalid[0].a[0],invalid[1].a[0]]=[invalid[1].a[0],invalid[0].a[0]];assert.throws(()=>validateRound(s,e.id,start,20,invalid as any),/该球馆参加时段/)});
test('同球馆每场只有三人时共同排一场，报名组不锁定比赛场地',async()=>{const {s,e}=fixture();for(let i=0;i<6;i++)await join(s,String(i),i<3?'A':'B');const p=propose(s,e,start,20,3);assert.equal(p.courts.length,1);assert.equal(p.rest.length,2);assert.equal(new Set(p.courts.flatMap(m=>[...m.a,...m.b])).size,4)});
test('本人、代报、活动创建者权限；其他人不能修改他人或场地',async()=>{const {s,e}=fixture();await join(s,'1');const before=structuredClone(s);await assert.rejects(()=>apply(s,s.accounts[2],'courtCancel',{bookingId:'A',playerId:'1',reason:'伪造'},early),/403/);await assert.rejects(()=>apply(s,s.accounts[2],'bookingEdit',{bookingId:'A',name:'一号场',start,end:start+hour,pricing:'total',cents:1,reason:'伪造'},early),/403/);assert.deepEqual(s,before);await apply(s,s.accounts[0],'courtRegister',{...acceptedActivityNotice,bookingId:'A',playerId:'2',arrival:start,departure:start+hour,note:''},early);assert.equal(bookingRows(s,'A').length,2);e.deletedAt=early;await assert.rejects(()=>join(s,'3'),/已删除/)});
test('场地上限不得压过正式人数；扩大名额自动递补；缩短已有报名时段拒绝',async()=>{const {s}=fixture(1);closeB(s);await join(s,'1');await join(s,'2');const input={bookingId:'A',name:'一号场',start,end:start+hour,pricing:'total',cents:1200,reason:'改上限',signupCapacity:2};await apply(s,s.accounts[0],'bookingEdit',input,early);assert.equal(bookingRows(s,'A').filter(r=>r.status==='confirmed').length,2);await assert.rejects(()=>apply(s,s.accounts[0],'bookingEdit',{...input,signupCapacity:1},early),/上限/);await assert.rejects(()=>apply(s,s.accounts[0],'bookingEdit',{...input,end:start+hour/2},early),/已有报名/)});
test('同活动可添加新时段并扩展起止；不同球馆同名场地不冲突',async()=>{const {s,e}=fixture();await apply(s,s.accounts[0],'booking',{eventId:e.id,name:'一号场',venue:'其他测试球馆',address:'测试地址',start,end:start+hour,pricing:'total',cents:0,signupCapacity:8,reason:'另一个球馆'},early);await apply(s,s.accounts[0],'booking',{eventId:e.id,name:'三号场',start:end,end:end+hour,pricing:'hourly',cents:500,signupCapacity:8,reason:'追加时段'},early);assert.equal(e.end,end+hour);assert.equal(s.bookings.at(-2)!.venue,'其他测试球馆')});
test('旧接龙保留原名单与费用规则；选场转换不丢失已发生费用',async()=>{const {s,e}=fixture();await apply(s,s.accounts[1],'register',{...acceptedActivityNotice,eventId:e.id,playerId:'1',arrival:start,departure:end,note:''},early);assert.equal(calculateSettlement(s,e,end).bills[0].court,4800);await apply(s,s.accounts[0],'courtRegister',{...acceptedActivityNotice,bookingId:'C',playerId:'1',arrival:start+2*hour,departure:start+3*hour,note:''},start+hour);assert.equal(s.registrations.length,1);assert.ok(s.registrations[0].bookingSignups);const bills=calculateSettlement(s,e,end).bills;assert.equal(bills[0].court,4800);assert.equal(bills[0].minutes,120)});
test('持久化 JSON 重读和道友视图保留独立场地状态，不泄漏账号权限',async()=>{const {s}=fixture(1);await join(s,'1');await join(s,'2');await join(s,'1','C');const saved=JSON.parse(JSON.stringify(s));const view=projectClubState(saved,s.accounts[1],'2027-04',2027,early);assert.equal(view.registrations.find(r=>r.playerId==='1')!.bookingSignups!.length,2);assert.equal(view.bookings[0].signupCapacity,1);assert.deepEqual(view.accounts,[])});
test('一场候补、另一场正式的混合状态分别显示，空档不会当作已正式参加',async()=>{const {s,e}=fixture(1);closeB(s);await join(s,'1');await join(s,'2');await join(s,'2','C');const r=s.registrations.find(r=>r.playerId==='2')!;assert.equal(r.status,'confirmed');assert.equal(r.bookingSignups!.find(x=>x.bookingId==='A')!.status,'waitlist');assert.equal(r.bookingSignups!.find(x=>x.bookingId==='C')!.status,'confirmed');assert.ok(!readyIds(s,e.id,start).includes('2'));assert.ok(readyIds(s,e.id,start+2*hour).includes('2'))});
test('原接龙转入场地释放旧名额、递补旧候补；逾期道友不能绕过取消规则',async()=>{const {s,e}=fixture(1);e.capacity=1;for(const id of ['1','2'])await apply(s,s.accounts.find(a=>a.playerId===id)!,'register',{...acceptedActivityNotice,eventId:e.id,playerId:id,arrival:start,departure:end,note:''},early);await join(s,'1','A');assert.equal(s.registrations.find(r=>r.playerId==='2')!.status,'confirmed');const before=structuredClone(s);await assert.rejects(()=>join(s,'2','C',start-hour),/自由取消/);assert.deepEqual(s,before)});
test('新接龙拒绝无效时间和无效场地；不接受伪造的正式状态',async()=>{const {s}=fixture(1);closeB(s);await join(s,'1');await join(s,'2','A',early,{status:'confirmed',sequence:0,promotedAt:0});assert.equal(bookingRows(s,'A').find(x=>x.playerId==='2')!.status,'waitlist');const before=structuredClone(s);await assert.rejects(()=>join(s,'3','A',early,{arrival:Number.MAX_SAFE_INTEGER}));await assert.rejects(()=>apply(s,s.accounts[3],'courtRegister',{...acceptedActivityNotice,bookingId:'outside',playerId:'3',arrival:start,departure:end,note:''},early),/不存在/);assert.deepEqual(s,before)});
test('界面费用预览与持久化结算逐人逐分一致，包括取消归档和相接换场',async()=>{for(const cancel of [false,true]){const {s,e}=fixture(2);await join(s,'1');await join(s,'2','B');s.bookings[2].start=start+hour;s.bookings[2].end=start+2*hour;await join(s,'1','C');if(cancel)await apply(s,s.accounts[0],'courtCancel',{bookingId:'A',playerId:'1',reason:'离开一号场'},start+hour/2);const raw=calculateSettlement(s,e,end),view=projectClubState(s,s.accounts[0],'2027-04',2027,end);assert.deepEqual(view.drafts.find(d=>d.eventId===e.id),raw)}});

test('候补跨场地递补：本场先递补本场候补，别的同馆场地有空位时整段改接过去',async()=>{
 const {s}=fixture(1),at=early+hour;
 // 二号场有空位时，一号场已满的新接龙直接改接到二号场。
 await join(s,'1');await join(s,'2');
 const moved=bookingRows(s,'B').find(r=>r.playerId==='2')!;
 assert.equal(moved.status,'confirmed');assert.equal(moved.movedFrom,'A');assert.ok(!bookingRows(s,'A').some(r=>r.playerId==='2'));
 assert.equal(s.registrations.find(r=>r.playerId==='2')!.bookingSignups!.length,1,'one row per court, nothing left behind on 一号场');
 // 两片场都满：新来的在一号场候补；二号场腾出位置时整段改接，二号场自己的候补优先。
 await join(s,'3');await join(s,'4','B');
 assert.equal(bookingRows(s,'A').find(r=>r.playerId==='3')!.status,'waitlist');assert.equal(bookingRows(s,'B').find(r=>r.playerId==='4')!.status,'waitlist');
 await apply(s,s.accounts[2],'courtCancel',{bookingId:'B',playerId:'2',reason:'虚构取消'},at);
 assert.equal(bookingRows(s,'B').find(r=>r.playerId==='4')!.status,'confirmed','二号场自己的候补先补');
 assert.equal(bookingRows(s,'A').find(r=>r.playerId==='3')!.status,'waitlist');
 await apply(s,s.accounts[4],'courtCancel',{bookingId:'B',playerId:'4',reason:'虚构取消'},at);
 const three=bookingRows(s,'B').find(r=>r.playerId==='3')!;
 assert.equal(three.status,'confirmed');assert.equal(three.movedFrom,'A');assert.equal(three.promotedAt,at);
 assert.equal(s.registrations.find(r=>r.playerId==='3')!.status,'confirmed');
});

test('候补跨场地递补只改接同一球馆、整段时间放得下的场地，加位和申请取消的候补不动',async()=>{
 // 不同球馆不改接。
 {const {s}=fixture(1);s.bookings.find(b=>b.id==='B')!.venue='另一测试球馆';await join(s,'1');await join(s,'2');
  assert.equal(bookingRows(s,'A').find(r=>r.playerId==='2')!.status,'waitlist');assert.equal(bookingRows(s,'B').length,0)}
 // 二号场只开前半段，放不下整段参加时间就不改接。
 {const {s}=fixture(1);s.bookings.find(b=>b.id==='B')!.end=start+hour/2;await join(s,'1');await join(s,'2');
  assert.equal(bookingRows(s,'A').find(r=>r.playerId==='2')!.status,'waitlist')}
 // 加位不是改接目标。
 {const {s}=fixture(1);Object.assign(s.bookings.find(b=>b.id==='B')!,{extra:true,name:'加位',cents:0});await join(s,'1');await join(s,'2');
  assert.equal(bookingRows(s,'A').find(r=>r.playerId==='2')!.status,'waitlist')}
 // 已经申请取消的候补留在原处；新加一片同时段的场地时，其余候补改接过去。
 {const {s,e}=fixture(1);closeB(s);await join(s,'1');await join(s,'2');await join(s,'3');
  s.registrations.find(r=>r.playerId==='2')!.bookingSignups![0].cancelRequested=true;
  await apply(s,s.accounts[0],'booking',{eventId:e.id,name:'三号场',start,end:start+hour,pricing:'total',cents:1200,signupCapacity:1,reason:'加一片场'},early);
  const added=s.bookings.at(-1)!.id;
  assert.equal(bookingRows(s,'A').find(r=>r.playerId==='2')!.status,'waitlist');
  assert.equal(bookingRows(s,added).find(r=>r.playerId==='3')!.status,'confirmed')}
});

test('候补改接场地后提醒本人：等过候补的写「候补转正」，新接龙写「已改接有空位的场地」',async()=>{
 const {s}=fixture(1);closeB(s);await join(s,'1');await join(s,'2');
 const before=structuredClone(s);
 await apply(s,s.accounts[0],'bookingEdit',{bookingId:'B',name:'二号场',start,end:start+hour,pricing:'total',cents:2400,reason:'开放二号场',signupCapacity:1},early);
 const promoted=remindersForChange(s,before,'host','promote',early).filter(n=>n.kind==='registration');
 assert.equal(promoted.length,1);assert.match(promoted[0].title,/候补转正/);assert.match(promoted[0].body,/二号场（原候补 一号场）/);assert.deepEqual(promoted[0].accountIds,['user2']);assert.equal(promoted[0].bookingId,'B');
 const {s:fresh}=fixture(1);await join(fresh,'1');const prior=structuredClone(fresh);await join(fresh,'2');
 const notices=remindersForChange(fresh,prior,'user2','join',early).filter(n=>n.kind==='registration');
 assert.equal(notices.length,1);assert.match(notices[0].title,/已改接有空位的场地/);assert.match(notices[0].body,/一号场 已满，已为你接上 二号场/);
});
