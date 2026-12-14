// 在真实宝阁路由与内存 SQLite 中核对定时发放。只使用虚构账号与时钟，不连接线上。
import assert from 'node:assert/strict';
import {AsyncLocalStorage} from 'node:async_hooks';
import {build} from 'esbuild';
import {sqliteD1} from './helpers/sqlite-d1.mjs';
import {seedAccountNoticeFixture} from './helpers/account-notice.mjs';

const db=sqliteD1(),fixture=globalThis.__rewardSchedule={env:{DB:db.db},identity:new AsyncLocalStorage()};
await build({stdin:{contents:`export {madridDateTime,madridEpoch} from './lib/time-planning';export {GET,POST} from './app/api/club/route';export {ClubReader} from './lib/club-reader-object';export {load,save} from './lib/store';export {emptyState} from './lib/domain/types';export {coinEpoch,coinFixture} from './tests/helpers/automatic-coins-fixture';export {hasDueRewardSchedule,executeRewardSchedules,sweepViaClubReader} from './lib/reward-schedule-sweep';`,resolveDir:process.cwd(),loader:'ts'},outfile:'.test-output/reward-schedule-api.mjs',bundle:true,format:'esm',platform:'node',plugins:[{name:'fictional-reward-schedule',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'reward-schedule'}));
 b.onResolve({filter:/(?:^|\/)auth$/},()=>({path:'auth',namespace:'reward-schedule'}));
 b.onLoad({filter:/.*/,namespace:'reward-schedule'},a=>({loader:'js',contents:a.path==='env'?'export const env=globalThis.__rewardSchedule.env;export class DurableObject{constructor(ctx,env){this.ctx=ctx;this.env=env}}':'export const getAppUser=async()=>globalThis.__rewardSchedule.identity.getStore()??null;export const passwordEnabled=async()=>true;'}));
}}]});
const api=await import('../.test-output/reward-schedule-api.mjs');
const oldNow=Date.now,minute=60_000,hour=60*minute,origin='https://club.example';
let now=Math.ceil(api.coinEpoch/minute)*minute;
Date.now=()=>now;
const identity=id=>({userId:id,method:'password',displayName:'测试球友 '+id});
const get=(id,search='')=>fixture.identity.run(identity(id),()=>api.GET(new Request(origin+'/api/club'+search)));
const post=async(id,action,payload,requestId=crypto.randomUUID())=>{
 const revision=(await api.load()).revision;
 return fixture.identity.run(identity(id),()=>api.POST(new Request(origin+'/api/club',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({action,payload,requestId,revision,actor:id})})));
};
const ok=async(...args)=>{const r=await post(...args);assert.equal(r.status,200,await r.text())};
const planOf=(s,id)=>s.settings.rewardSchedules.find(p=>p.id===id);
const sweep=async()=>{if(await api.hasDueRewardSchedule(db.db,now))return api.executeRewardSchedules(now);return false};
const gift=(title,extra={})=>({title,playerIds:['p1','p2'],coins:8,...extra});
try{
 const seed=api.coinFixture();seed.accounts.find(a=>a.id==='member2').role='admin';await seedAccountNoticeFixture(seed);
 await api.save(seed,'fictional-seed',api.emptyState());assert.equal((await get('owner')).status,200);
 assert.equal(await api.hasDueRewardSchedule(db.db,now),false);
 const queryPlan=db.sql.prepare("EXPLAIN QUERY PLAN SELECT 1 FROM settings INDEXED BY settings_reward_schedule_due WHERE id='club' AND json_extract(payload,'$.rewardScheduleNext') IS NOT NULL AND json_extract(payload,'$.rewardScheduleNext')<=? LIMIT 1").all(now);
 assert.ok(queryPlan.some(row=>row.detail.includes('SEARCH settings USING INDEX settings_reward_schedule_due')),'空载时只查定时索引');
 const immediate=crypto.randomUUID();await ok('owner','treasureGiftPack',gift('即时赏赐'),immediate);
 assert.equal((await api.load()).treasureLedger.filter(r=>r.packId===immediate).length,2);
 const first=now+minute,once='00000000-0000-4000-8000-000000000001',repeat='00000000-0000-4000-8000-000000000002',packet='00000000-0000-4000-8000-000000000003';
 for(const role of ['member1','member2']){
  assert.equal((await post(role,'treasureGiftPack',gift('越权',{schedule:{firstAt:first}}))).status,403);
  assert.equal((await post(role,'treasureRedPacket',{total:10,count:2,schedule:{firstAt:first}})).status,403);
 }
 assert.equal((await post('owner','treasureGiftPack',gift('假宗主',{schedule:{firstAt:first,ownerId:'member1'}}))).status,400);
 assert.equal((await post('owner','treasureGiftPack',gift('时间已过',{schedule:{firstAt:now}}))).status,400);
 assert.equal((await post('owner','treasureGiftPack',gift('重复过密',{schedule:{firstAt:first,repeat:{hours:0,count:2}}}))).status,400);
 assert.equal((await post('owner','treasureGiftPack',gift('超出期限',{schedule:{firstAt:first,repeat:{hours:720,count:24}}}))).status,400);
 await ok('owner','treasureGiftPack',gift('定时赏赐',{schedule:{firstAt:first}}),once);
 await ok('owner','treasureGiftPack',gift('反复赏赐',{schedule:{firstAt:first,repeat:{hours:1,count:3}}}),repeat);
 await ok('owner','treasureRedPacket',{title:'定时红包',total:10,count:2,schedule:{firstAt:first}},packet);
 await ok('owner','treasureRedPacket',{title:'定时红包',total:10,count:2,schedule:{firstAt:first}},packet);
 let s=await api.load();assert.equal(s.settings.rewardSchedules.length,3);assert.equal(s.treasureLedger.length,2);assert.equal(s.settings.redPackets,undefined);
 assert.equal(await sweep(),false);
 const ownerView=await (await get('owner')).json(),adminView=await (await get('member2')).json();
 assert.equal(ownerView.treasureShop.rewardSchedules.length,3);
 assert.equal(adminView.treasureShop.rewardSchedules,undefined);
 const exported=await (await get('member2','?export=1')).json();
 assert.equal(exported.settings.rewardSchedules,undefined);assert.equal(exported.settings.rewardScheduleNext,undefined);
 assert.ok(!exported.audits.some(a=>a.action.startsWith('rewardSchedule')));
 assert.equal((await post('member2','treasureScheduleControl',{id:repeat,operation:'cancel'})).status,403);
 now=first;
 db.injectFailure(query=>/INSERT INTO treasureLedger\(/i.test(query));
 await assert.rejects(sweep,/Injected database failure/);
 db.injectFailure(null);s=await api.load();
 assert.equal(s.treasureLedger.length,2);assert.equal(planOf(s,once).cursor,0);assert.equal(s.settings.redPackets,undefined);
 await Promise.all([sweep(),sweep(),sweep()]);s=await api.load();
 assert.equal(s.treasureLedger.filter(r=>r.packTitle==='定时赏赐').length,2);
 assert.equal(s.treasureLedger.filter(r=>r.packTitle==='反复赏赐').length,2);
 assert.equal(planOf(s,once).status,'finished');
 assert.equal(planOf(s,repeat).cursor,1);
 assert.equal(s.settings.redPackets.length,1);
 assert.equal(s.settings.redPackets[0].shares.reduce((a,b)=>a+b),10);
 assert.equal(s.settings.redPackets[0].grabs.length,0);
 assert.equal(s.settings.rewardScheduleNext,first+hour);
 const o=(await (await get('owner')).json()).treasureShop.rewardSchedules.find(p=>p.id===packet);
 assert.equal(o.sent,1);assert.equal(o.history[0].status,'sent');
 const before=(await api.load()).revision;
 now=first+hour+31*minute;await sweep();s=await api.load();
 assert.equal(planOf(s,repeat).history[1].status,'skipped');assert.equal(s.treasureLedger.filter(r=>r.packTitle==='反复赏赐').length,2);
 assert.ok(s.revision>before);
 now=first+2*hour;await sweep();s=await api.load();
 assert.equal(s.treasureLedger.filter(r=>r.packTitle==='反复赏赐').length,4);
 assert.equal(planOf(s,repeat).status,'finished');
 assert.equal(await api.hasDueRewardSchedule(db.db,now),false);

 const productResp=await post('owner','treasureProduct',{name:'虚构奖品',description:'',price:5,stock:1,kind:'physical',active:true});
 assert.equal(productResp.status,200,await productResp.text());
 const product=(await api.load()).treasureProducts.find(p=>p.name==='虚构奖品');
 const lack=crypto.randomUUID(),future=now+minute;
 await ok('owner','treasureGiftPack',{title:'库存不足计划',playerIds:['p1','p2'],productId:product.id,quantity:1,schedule:{firstAt:future,repeat:{hours:2,count:2}}},lack);
 now=future;await sweep();s=await api.load();
 assert.equal(planOf(s,lack).status,'paused');assert.match(planOf(s,lack).history.at(-1).reason,/库存不足/);
 assert.equal(s.treasureProducts.find(p=>p.id===product.id).stock,1);
 assert.equal(s.treasureOrders.length,0);assert.equal(await sweep(),false);
 await ok('owner','treasureScheduleControl',{id:lack,operation:'resume'});
 s=await api.load();assert.equal(planOf(s,lack).status,'active');assert.equal(planOf(s,lack).cursor,1);
 assert.equal(s.settings.rewardScheduleNext,future+2*hour);
 await ok('owner','treasureScheduleControl',{id:lack,operation:'pause'});
 assert.equal((await api.load()).settings.rewardScheduleNext,undefined);
 await ok('owner','treasureScheduleControl',{id:lack,operation:'cancel'});
 now=future+2*hour;assert.equal(await sweep(),false);
 assert.equal(planOf(await api.load(),lack).status,'cancelled');

 // 模拟 Worker 的内部绑定，复用真实常驻读取器入口，不使用浏览器账号、时间或生产数据库。
 const reader=new api.ClubReader({},fixture.env);
 const runtime={idFromName:()=>1,get:()=>({fetch:(url,opts)=>reader.fetch(new Request(url,opts))})};
 const working=crypto.randomUUID();
 await ok('owner','treasureGiftPack',gift('常驻读取器派送',{schedule:{firstAt:now+minute}}),working);
 now+=minute;
 await Promise.all([api.sweepViaClubReader(runtime),api.sweepViaClubReader(runtime)]);
 s=await api.load();assert.equal(planOf(s,working).status,'finished');
 assert.equal(s.treasureLedger.filter(r=>r.packTitle==='常驻读取器派送').length,2);

 const disabled=crypto.randomUUID();await ok('owner','treasureGiftPack',gift('名单变动测试',{schedule:{firstAt:now+minute}}),disabled);
 const beforeDisable=await api.load(),afterDisable=structuredClone(beforeDisable);
 afterDisable.players.find(p=>p.id==='p2').enabled=false;
 await api.save(afterDisable,'fictional-disabled-recipient',beforeDisable);
 now+=minute;await sweep();s=await api.load();
 assert.equal(planOf(s,disabled).status,'paused');assert.match(planOf(s,disabled).history.at(-1).reason,/已停用/);
 assert.equal(s.treasureLedger.filter(r=>r.packTitle==='名单变动测试').length,0);
 // 旧版常驻读取器对新内部请求返回 400 时，不立即转发第二次。
 let calls=0;
 const oldReader={idFromName:()=>1,get:()=>({fetch:async()=>{calls++;return new Response(null,{status:400})}})};
 await assert.rejects(()=>api.sweepViaClubReader(oldReader),/下次检查/);
 assert.equal(calls,1);
 // Restore a second real member for fictional red packets; no production clocks or rewards.
 let beforeRandom=await api.load(),withTakers=structuredClone(beforeRandom);
 withTakers.players.find(p=>p.id==='p2').enabled=true;
 await api.save(withTakers,'fictional-random-takers',beforeRandom);
 const at=(d,time)=>api.madridEpoch(d+'T'+time),t=api.madridDateTime;
 const randomPacket=(random,title='虚构随机测试',count=2)=>({title,total:10,count,schedule:{random}});
 const weekly={days:[1,3],perDay:2,start:18*60,end:22*60};
 now=at('2027-01-08','18:00'); // Friday; skips weekend and Tuesday.
 const randomId=crypto.randomUUID();
 for(const role of ['member1','member2']){
  assert.equal((await post(role,'treasureRedPacket',randomPacket(weekly))).status,403);
 }
 for(const ruled of [{...weekly,days:[]},{...weekly,days:[1,1]},{...weekly,days:[8]},{...weekly,perDay:7},{...weekly,end:17*60},{...weekly,end:18*60+10},{...weekly,seed:'spoofed'}]){
  assert.equal((await post('owner','treasureRedPacket',randomPacket(ruled))).status,400);
 }
 assert.equal((await post('owner','treasureGiftPack',gift('仅红包允许',{schedule:{random:weekly}}))).status,400);
 await ok('owner','treasureRedPacket',randomPacket(weekly),randomId);
 const rPlan=async id=>planOf(await api.load(),id??randomId);
 const monday=(await rPlan()).random;
 assert.equal(monday.day,'2027-01-11');assert.equal(monday.slots.length,2);
 assert.ok(monday.slots.every(d=>/^2027-01-11T(18|19|20|21):[0-5]0$/.test(t(d))));
 assert.notEqual(monday.slots[0],monday.slots[1]);
 await ok('owner','treasureRedPacket',randomPacket(weekly),randomId);
 assert.deepEqual((await rPlan()).random,monday,'duplicate creation does not redraw');
 const view=(await (await get('owner')).json()).treasureShop.rewardSchedules.find(p=>p.id===randomId);
 assert.deepEqual(view.random,weekly);assert.equal(view.nextAt,monday.slots[0]);assert.equal(view.lastAt,null);
 assert.equal(JSON.stringify(view).includes(monday.seed),false);
 const beforePackets=(await api.load()).settings.redPackets.length;
 now=monday.slots[0]-1;assert.equal(await sweep(),false);
 now=monday.slots[0];db.injectFailure(query=>/INSERT INTO commits/i.test(query));await assert.rejects(sweep,/Injected database failure/);
 db.injectFailure(null);assert.deepEqual((await rPlan()).random,monday);
 await Promise.all([sweep(),sweep(),sweep()]);
 assert.equal((await api.load()).settings.redPackets.length,beforePackets+1);
 assert.equal((await rPlan()).random.sent,1);
 now=monday.slots[1]+9*minute;await sweep();
 assert.equal((await rPlan()).random.day,'2027-01-13');
 assert.equal((await rPlan()).random.sent,2);
 const wednesday=(await rPlan()).random;
 now=at('2027-01-13','22:00');await sweep();
 const nextMonday=(await rPlan()).random;
 assert.equal(nextMonday.day,'2027-01-18');assert.equal(nextMonday.sent,2);
 assert.equal((await rPlan()).history.at(-1).slots,wednesday.slots.length);
 await ok('owner','treasureScheduleControl',{id:randomId,operation:'pause'});
 now=nextMonday.slots[0];assert.equal(await sweep(),false);
 await ok('owner','treasureScheduleControl',{id:randomId,operation:'resume'});
 assert.deepEqual((await rPlan()).random.slots,nextMonday.slots.slice(1),'resume preserves future draws and skips current');
 await ok('owner','treasureScheduleControl',{id:randomId,operation:'cancel'});
 now=nextMonday.slots[1];assert.equal(await sweep(),false);

 // Last scheduled minute cannot spill into a later window, including just one minute after a short window.
 const shortId=crypto.randomUUID();now=at('2027-01-19','10:00');
 await ok('owner','treasureRedPacket',randomPacket({days:[3],perDay:1,start:21*60+50,end:21*60+51}),shortId);
 const shortDue=(await rPlan(shortId)).random.slots[0];now=shortDue+minute;
 await sweep();assert.equal((await rPlan(shortId)).random.sent,0);
 assert.equal((await rPlan(shortId)).history.at(-1).status,'skipped');
 await ok('owner','treasureScheduleControl',{id:shortId,operation:'cancel'});

 // Existing pause-on-send-failure remains in force when there are no longer enough eligible takers.
 const failedId=crypto.randomUUID();
 await ok('owner','treasureRedPacket',randomPacket(weekly),failedId);
 const canSend=await api.load(),cannotSend=structuredClone(canSend);
 for(const player of cannotSend.players)if(!['p0','p1'].includes(player.id))player.enabled=false;
 await api.save(cannotSend,'fictional-random-disabled',canSend);
 now=(await rPlan(failedId)).random.slots[0];await sweep();
 assert.equal((await rPlan(failedId)).status,'paused');assert.match((await rPlan(failedId)).history.at(-1).reason,/最多|没有/);
 const paused=await api.load(),restored=structuredClone(paused);for(const player of restored.players)player.enabled=true;
 await api.save(restored,'fictional-random-restored',paused);
 await ok('owner','treasureScheduleControl',{id:failedId,operation:'resume'});
 now=(await rPlan(failedId)).random.slots[0];await sweep();
 assert.equal((await rPlan(failedId)).random.sent,1);
 await ok('owner','treasureScheduleControl',{id:failedId,operation:'cancel'});

 // Madrid spring: the requested 02:xx clock doesn't exist that day. Autumn: each repeated local
 // clock is drawn once, regardless of which UTC offset maps to its selected occurrence.
 for(const [prev,chosen] of [['2027-03-27','2027-04-04'],['2027-10-30','2027-10-31']]){
  const dstId=crypto.randomUUID();now=at(prev,'20:00');
  assert.equal((await get('owner')).status,200,'refresh after clock travel triggers old packet pruning first');
  await ok('owner','treasureRedPacket',randomPacket({days:[7],perDay:6,start:120,end:180}),dstId);
  const local=(await rPlan(dstId)).random;
  assert.equal(local.day,chosen);assert.equal(local.slots.length,6);
  assert.deepEqual(local.slots.map(t),['00','10','20','30','40','50'].map(m=>chosen+'T02:'+m));
  if(prev.includes('10-')){
   const utc=Date.parse(chosen+'T00:00:00Z');
   assert.equal(t(utc),t(utc+hour),'each absolute hour has its own Madrid 02:xx clock');
   for(now=utc;now<utc+2*hour;now+=10*minute)await sweep();
  }else for(const slot of local.slots){now=slot;await sweep()}
  assert.equal((await rPlan(dstId)).random.sent,6,'autumn does not send an extra packet for the repeated hour');
  await ok('owner','treasureScheduleControl',{id:dstId,operation:'cancel'});
 }
 const immediatePacket=crypto.randomUUID();await ok('owner','treasureRedPacket',{title:'仍可即时发',total:3,count:2},immediatePacket);
 assert.ok((await api.load()).settings.redPackets.some(p=>p.id===immediatePacket));
 console.log('PASS 每日随机红包：每周日历、马德里 DST、时间段边界、唯一时点、回滚、并发、暂停恢复和红包旧模式');
 console.log('PASS 定时赏赐：真实宝阁写入，宗主权限、隐私、D1 索引和原子事务、并发幂等、重复与错过、红包、库存失败以及暂停恢复取消');
}finally{Date.now=oldNow;db.close()}
