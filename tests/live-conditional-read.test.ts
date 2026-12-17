import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSimulation} from './helpers/scheduling-fixture';
import {apply} from '../lib/domain/commands';
import {projectClubState} from '../lib/club-view';
import {createClubReadCache,clubViewValidUntil,liveMaxAge} from '../lib/club-read-cache';
import {startDuePointsSessions} from '../lib/domain/points-auto-start';
import {activateAutomaticCoins,reconcileAutomaticCoins} from '../lib/domain/automatic-coins';
import {mergeStrengthRating} from '../lib/domain/ranking';
import {enableDefaultAttendance} from '../lib/domain/attendance';
import {redPacketHiddenAt,redPacketRules} from '../lib/domain/red-packet-clock';
import {sortieState} from '../lib/domain/pet-battle';
import {petPlayCutoff} from '../lib/domain/pet-activity-shared';
import {hourShare,hpNow} from '../lib/domain/pet-battle-rules';
import {redPacketView} from '../lib/domain/red-packets';
import {month,type State} from '../lib/domain/types';

// During a running activity, phones poll every 3 seconds. An unchanged poll is answered with 304 without loading or
// projecting the club, so until clubViewValidUntil nothing a viewer sees may change on the clock, and none of the
// clock-driven maintenance that only runs on a full read (auto-started rounds, refilled live courts, coin
// settlement) may become due. These scenarios walk whole fictional activities and check every window.
const minute=60000,base=Date.parse('2026-10-14T16:00:00Z');

/** The clock-driven part of loadClubState. Returns whether anything changed. */
async function maintain(s:State,now:number){
 let changed=enableDefaultAttendance(s,now);mergeStrengthRating(s,now);
 changed=(await startDuePointsSessions(s,now,apply))||changed;
 changed=activateAutomaticCoins(s,s.events[0].start-86400000)||changed;
 return reconcileAutomaticCoins(s,now)||changed;
}

const scenarios:{name:string;setup:(s:State,start:number)=>Promise<void>}[]=[
 {name:'live rotation with a late arrival, an early departure and a court added later',setup:async(s,start)=>{
  const r=s.registrations;r[3].arrival=start+40*minute+12345;r[5].departure=start+4*60*minute-777;r[7].arrival=start+95*minute;r[7].registeredAt=start+20*minute+999;
  s.bookings.push({id:'sim-court-3',eventId:'sim-event',name:'模拟 3 号场',start:start+60*minute,end:start+3*60*minute,pricing:'hourly',cents:690,signupCapacity:12});
 }},
 {name:'published planned rounds that start on the clock',setup:async(s,start)=>{
  const e=s.events[0],a=s.accounts[0],at=start-30*minute;e.schedulingMode='round';s.registrations[2].arrival=start+50*minute+4321;
  await apply(s,a,'planPoints',{eventId:e.id,at:start,pointsMinutes:180,roundMinutes:15,seed:1,pairing:'rotate'},at);await apply(s,a,'publishPoints',{eventId:e.id},at);
 }},
 {name:'the default planned schedule, planned on the clock once enough players have arrived',setup:async(s,start)=>{
  delete s.events[0].schedulingMode;s.registrations.forEach((r,i)=>{if(i>=2)r.arrival=start+(25+i*3)*minute+i*777});
 }},
 {name:'per-court signups with staggered arrivals and a promoted waitlist',setup:async(s,start)=>{
  s.bookings[1].start=start+90*minute;
  s.registrations.forEach((r,i)=>{
   r.bookingSignups=[{bookingId:'sim-court-1',status:'confirmed',sequence:i+1,arrival:start+(i%3)*17*minute+i*1111,departure:start+6*60*minute-(i%4)*23*minute,note:'',cancelRequested:false,registeredAt:start-86400000,joinedAsWaitlist:false}];
   if(i%2)r.bookingSignups.push({bookingId:'sim-court-2',status:i===11?'waitlist':'confirmed',sequence:i,arrival:start+90*minute,departure:start+6*60*minute,note:'',cancelRequested:false,registeredAt:start-86400000,joinedAsWaitlist:i===9,...(i===9?{promotedAt:start+130*minute+4567}:{})});
  });
 }},
];

for(const scenario of scenarios)test('a reused live view never hides a clock change: '+scenario.name,async()=>{
 const s=createSimulation(base).state,e=s.events[0],admin=s.accounts[0],member=s.accounts[1];
 await scenario.setup(s,e.start);
 let liveWindows=0,reused=0;
 for(let t0=e.start-5*minute,step=0;t0<e.end+5*minute;t0+=151000+(step++%7)*4321){
  // A full read runs the maintenance (and saves when it changed something).
  if(await maintain(s,t0))s.revision++;
  // Members score games after about 11 minutes; a write changes the revision, so the next read is a full one.
  let wrote=false;
  for(const m of s.matches)if(m.status==='playing'&&m.start!==null&&t0-m.start>11*minute){await apply(s,admin,'score',{matchId:m.id,a:21,b:17},t0);wrote=true}
  if(wrote&&(s.revision++,await maintain(s,t0)))s.revision++;
  const viewer=step%2?admin:member,until=clubViewValidUntil(s,viewer,t0),live=e.start<=t0&&t0<e.end;
  if(live){liveWindows++;assert.ok(until-t0<=liveMaxAge,'a live view is reused for '+liveMaxAge+'ms at most')}
  if(until<=t0)continue;
  if(live)reused++;
  const period=month(t0),view=JSON.stringify(projectClubState(s,viewer,period,Number(period.slice(0,4)),t0));
  const activity=JSON.stringify(projectClubState(s,viewer,period,Number(period.slice(0,4)),t0,{revision:s.revision,activityId:e.id}));
  for(const t of [Math.floor((t0+until)/2),until-1]){
   const at=new Date(t).toISOString(),window=new Date(t0).toISOString()+' until '+new Date(until).toISOString();
   assert.equal(await maintain(structuredClone(s),t),false,'clock-driven maintenance became due at '+at+' inside '+window);
   assert.equal(JSON.stringify(projectClubState(s,viewer,month(t),Number(month(t).slice(0,4)),t)),view,viewer.role+' view changed at '+at+' inside '+window);
   assert.equal(JSON.stringify(projectClubState(s,viewer,month(t),Number(month(t).slice(0,4)),t,{revision:s.revision,activityId:e.id})),activity,'activity response changed inside '+window);
  }
 }
 assert.ok(liveWindows>100&&reused>liveWindows*.9,`most live polls can be answered without a full read (${reused} of ${liveWindows})`);
});

test('legacy check-in attendance keeps a running activity on full refresh',()=>{
 const s=createSimulation(base).state,e=s.events[0];e.attendanceMode='manual';
 assert.equal(clubViewValidUntil(s,s.accounts[1],e.start+30*minute),e.start+30*minute);
});

test('a cached planned view expires exactly when the two-hour attendance phase switches',async()=>{
 const s=createSimulation(base).state,e=s.events[0],a=s.accounts[0],cut=e.start+120*minute+1234;
 e.schedulingMode='planned';e.end=e.start+240*minute;s.bookings.forEach(b=>b.end=e.end);
 s.registrations.forEach((r,i)=>{r.departure=i<4?cut:e.end;if(i>=8)r.arrival=cut});
 await apply(s,a,'planPoints',{eventId:e.id,at:e.start,pointsMinutes:240,roundMinutes:15,seed:1,pairing:'rotate'},e.start-1);
 await apply(s,a,'publishPoints',{eventId:e.id},e.start-1);
 await apply(s,a,'pointsPlay',{eventId:e.id},e.start);
 await startDuePointsSessions(s,cut-1,apply);
 assert.equal(clubViewValidUntil(s,a,cut-1),cut);
 assert.equal(await startDuePointsSessions(structuredClone(s),cut-1,apply),false);
 const ongoing=structuredClone(s.matches.filter(m=>m.status==='playing'));
 assert.equal(await startDuePointsSessions(s,cut,apply),true);
 assert.equal(s.audits.filter(a=>a.action==='pointsPhaseAdvance').length,1);
 for(const m of ongoing)assert.deepEqual(s.matches.find(row=>row.id===m.id),m,'clock expiry does not end an actual game');
 assert.ok(s.matches.some(m=>m.status==='cancelled'),'untouched earlier-phase lineups were retired');
 assert.equal(await startDuePointsSessions(s,cut+1,apply),false);
});

test('the five-whole-minute cutoff for automatic gap games is a registered clock boundary',()=>{
 const s=createSimulation(base).state,e=s.events[0],cut=e.start+120*minute+1234;
 e.schedulingMode='planned';e.pointsPlan={start:e.start,end:cut,roundMinutes:15};
 assert.equal(clubViewValidUntil(s,s.accounts[0],cut-5*minute),cut-5*minute+1);
});

test('a sortie coming back and 重伤 ending by time are registered clock boundaries (灵宠斗法)',()=>{
 const s=createSimulation(base).state,a=s.accounts.find(x=>x.playerId)!,p=s.players.find(x=>x.id===a.playerId)!,now=base-6*60*minute;
 assert.ok(clubViewValidUntil(s,a,now)>now+4*minute,'nothing pet-related: the usual window');
 p.pets={items:[],sorties:[now-8*minute]};
 assert.equal(clubViewValidUntil(s,a,now),now+2*minute,'the used sortie comes back 10 minutes after it was used');
 p.pets={items:[{id:'x',kind:'fire',at:0,source:'draw',affinity:0,hatchedAt:0,wounds:[{at:now-minute,heals:now+minute}]}]};
 assert.equal(clubViewValidUntil(s,a,now),now+minute,'重伤 is over then');
});

test('结束的自动到场不再推算，跨过结束时间的预约仍使校验码过期',()=>{
 const s=createSimulation(base).state,e=s.events[0],a=s.accounts[0],now=e.end+2*minute;
 e.attendanceMode='automatic';
 s.bookings[0].end=now+21*minute;
 Object.defineProperty(s,'registrations',{get(){throw new Error('重新读取过期接龙')}});
 assert.equal(clubViewValidUntil(s,a,now),now+minute+1);
});

test('没有写入时红包的可抢截止和记录消失都使旧校验码失效',()=>{
 const s=createSimulation(base).state,a=s.accounts[1],now=base-6*60*minute;
 const packet={id:'p',from:s.accounts[0].playerId,title:'测试',total:3,count:2,shares:[1,2],grabs:[],
  at:now-24*60*minute+2000,until:now+2000};
 s.settings.redPackets=[packet];
 const cache=createClubReadCache('fixture'),version={account:a,settings:s.settings,revision:s.revision};
 const identity={userId:a.id,method:'password',username:a.id};
 for(const end of [packet.until,redPacketHiddenAt(packet)]){
  const before=end-2000;
  const expires=clubViewValidUntil(s,a,before);
  assert.equal(expires,end);
  const token=cache.remember(version,identity,month(before),2026,expires,before);
  assert.ok(cache.matches(token,version,identity,month(before),2026,end-1));
  assert.equal(cache.matches(token,version,identity,month(before),2026,end),false);
 }
 assert.equal(redPacketView(s,a,packet.until-1)[0].canGrab,true);
 assert.equal(redPacketView(s,a,packet.until)[0].canGrab,false);
 assert.equal(redPacketView(s,a,packet.at+redPacketRules.showDays*86400000).length,0);
});

test('出征恢复到点必须更新视图，20 分钟恢复和 5 分钟出征按独立时钟计算',()=>{
 const s=createSimulation(base).state,a=s.accounts[1],now=base-6*60*minute;
 const limits={sortieCap:5,sortieEvery:5,fullMinutes:20,challengedPerDay:20,restMinutes:1};
 s.settings.petBattleLimits=limits;
 const p=s.players.find(x=>x.id===a.playerId)!;
 const sorties=Array(5).fill(now);
 p.pets={items:[],sorties};
 const at=now+5*minute;
 assert.equal(sortieState(limits,sorties,at-1).left,0);
 assert.equal(clubViewValidUntil(s,a,at-1000),at);
 assert.equal(sortieState(limits,sorties,at).left,1);
 assert.equal(sortieState(limits,sorties,at).next,at+5*minute);
 for(const [minutes,expected] of [[5,25],[10,50],[20,100],[25,100]])
  assert.equal(hpNow({hp:0,at:now},100,now+minutes*minute,0,hourShare(limits)),expected);
});

test('扶持按马德里当地日期计算，跨周与冬夏令时变更均要刷新',()=>{
 for(const iso of ['2026-03-29T22:00:00Z','2026-10-25T23:00:00Z','2026-12-13T23:00:00Z']){
  const at=Date.parse(iso),s=createSimulation(base).state,a=s.accounts[1];
  const p=s.players.find(x=>x.id===a.playerId)!;
  s.settings.petSupportStartedAt=at-7*86400000;
  p.pets={items:[],support:{care:{week:1,days:['2026-01-01']}}};
  assert.equal(clubViewValidUntil(s,a,at-3000),at);
  assert.ok(clubViewValidUntil(s,a,at)>at);
 }
});

test('练习次数逐一恢复时，自己的条件读取要及时失效',()=>{
 const s=createSimulation(base).state,a=s.accounts[1],now=base-6*60*minute;
 const p=s.players.find(x=>x.id===a.playerId)!;
 p.pets={items:[],practiceFullAt:now+30*minute};
 for(const n of [10,20,30]){
  const at=now+n*minute;
  assert.equal(clubViewValidUntil(s,a,at-1000),at);
  assert.notEqual(clubViewValidUntil(s,s.accounts[2],at-1000),at);
 }
});

test('守阵归队：别人在出战锁结束时刷新，本人还在自己喘口气结束时刷新（2026-12-13 守家不用喘口气）',()=>{
 const s=createSimulation(base).state,a=s.accounts[1],b=s.accounts[2],p=s.players.find(x=>x.id===b.playerId)!,now=base-6*60*minute;
 const pet={kind:'fire',source:'draw',affinity:0,at:now-minute,hatchedAt:now-minute} as const;
 s.settings.petBattleLimits={restMinutes:3};
 p.pets={items:[{...pet,id:'lead',fought:now-2*minute},{...pet,id:'second',battleUntil:now+2*minute},{...pet,id:'last',raidUntil:now+3*minute}]};
 Object.freeze(s);
 assert.equal(clubViewValidUntil(s,b,now),now+minute,'its own 出征 panel: lead\'s rest ends');
 assert.equal(clubViewValidUntil(s,b,now+minute-1),now+minute);
 assert.equal(clubViewValidUntil(s,a,now),now+2*minute,'others: lead defends while resting, so only the fight lock matters');
 assert.equal(clubViewValidUntil(s,a,now+minute),now+2*minute);
 assert.equal(clubViewValidUntil(s,a,now+2*minute),now+3*minute);
 assert.equal(clubViewValidUntil(s,a,now+3*minute),now+8*minute);
});

test('隐藏和仓库灵宠的冷却不会使别人的阵容提前刷新',()=>{
 const s=createSimulation(base).state,owner=s.accounts[0],now=base-6*60*minute;
 const items=Array.from({length:6},(_,i)=>({id:String(i),kind:'fire',source:'draw',affinity:0,at:now-minute,hatchedAt:now-minute} as const));
 s.players[0].pets={items:[{...items[0],hidden:true,fought:now-30000},...items.slice(1),{...items[0],id:'stored',storage:'stored',fought:now-40000}]};
 assert.equal(clubViewValidUntil(s,s.accounts[1],now),now+5*minute);
 assert.equal(clubViewValidUntil(s,owner,now),now+30000);
});

test('山海试炼在马德里周一零点使无宠与已有灵宠的缓存一并过期',()=>{
 for(const at of ['2026-03-29T22:00Z','2026-10-25T23:00Z','2026-12-13T23:00Z']){
  const cut=Date.parse(at),s=createSimulation(base).state,a=s.accounts[1];
  const p=s.players.find(x=>x.id===a.playerId)!;
  delete p.pets;
  assert.equal(clubViewValidUntil(s,a,cut-12345),cut);
  p.pets={items:[],weeklyTrial:{week:2971,clearedAt:cut-60000}};
  assert.equal(clubViewValidUntil(s,a,cut-12345),cut);
  assert.ok(clubViewValidUntil(s,a,cut)>cut);
 }
});

test('打球与灵宠分开（2026-12-18）：分开的那一刻、在巢和携带满一天的时刻都是登记过的时钟边界',()=>{
 const s=createSimulation(base).state,a=s.accounts.find(x=>x.playerId)!,p=s.players.find(x=>x.id===a.playerId)!,day=1440*minute;
 delete p.pets;
 assert.equal(clubViewValidUntil(s,a,petPlayCutoff-minute),petPlayCutoff,'等着的战意标记在这一刻消失');
 const now=petPlayCutoff+5*day-2*minute;
 p.pets={items:[{id:'egg',kind:'fire',at:0,source:'draw',affinity:0,nestAt:petPlayCutoff-day,storage:'stored'}],nest:'egg'};
 assert.equal(clubViewValidUntil(s,a,now),now+2*minute,'孵化进度在蛋满一天时加 1');
 p.pets={items:[{id:'x',kind:'fire',at:0,source:'draw',affinity:0,hatchedAt:0}],carry:[{petId:'x',at:petPlayCutoff+minute}]};
 assert.equal(clubViewValidUntil(s,a,now),now+3*minute,'陪伴进度在携带满一天时加 2');
});
