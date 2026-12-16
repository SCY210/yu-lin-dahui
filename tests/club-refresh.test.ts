import {test} from 'node:test';
import assert from 'node:assert/strict';
import {enterWorldView,worldRefreshFloor,createClubRefresh,createPendingRead,createRefreshDelay,jitterDelay,syncFailureVisible} from '../lib/client/club-refresh';
import {clubRefreshVersion,homeRefreshVersion} from '../lib/client/club-scope';

const tick=async()=>{await Promise.resolve();await Promise.resolve();await Promise.resolve()};

test('adaptive browsing backs off after unchanged replies, then wakes immediately and resets its delay',async()=>{
 let visible=true,revision=1,calls=0,delay=0,scheduled:(()=>void)|null=null;
 const poll=createClubRefresh({refresh:async()=>{calls++;return {revision,me:{id:'viewer'}}},available:()=>visible,schedule:(callback,ms)=>{scheduled=callback;delay=ms;return 1},cancel:()=>{scheduled=null}}, {base:15000,maximum:60000,version:clubRefreshVersion},{random:()=>0.5});
 await tick();assert.equal(delay,15000);
 for(let i=0;i<4;i++){const run=scheduled!;scheduled=null;run();await tick()}
 assert.equal(delay,60000);visible=false;poll.wake();assert.equal(scheduled,null);
 const before=calls;visible=true;revision++;poll.wake();assert.equal(calls,before+1);await tick();assert.equal(delay,15000);
 poll.stop();assert.equal(scheduled,null);
});
test('空闲首页一小时只需 63 次读取，临近活动、截止或版本变化时恢复短间隔',()=>{
 let now=1000000;
 const data={revision:1,me:{id:'p1'},events:[] as {status:string;start:number;end:number;signupDeadline:number;cancelDeadline:number}[]};
 const policy=createRefreshDelay({base:15000,maximum:60000,version:x=>homeRefreshVersion(x,now)});
 let calls=0;
 for(let t=0;t<3600000;t+=policy.next(data))calls++;
 assert.equal(calls,63);
 assert.equal(policy.next({...data,revision:2}),15000);
 assert.equal(policy.next({...data,me:{id:'p2'}}),15000);
 const event={status:'open',start:now+300000,end:now+3600000,signupDeadline:now+150000,cancelDeadline:now+270000};
 data.events=[event];
 assert.ok(homeRefreshVersion(data,now));
 now+=30000;
 for(let i=0;i<6;i++)assert.equal(policy.next(data),15000);
 assert.equal(homeRefreshVersion(data,event.cancelDeadline),null);
 assert.equal(homeRefreshVersion(data,event.start-120000),null);
 assert.equal(homeRefreshVersion(data,event.end),null);
 assert.ok(homeRefreshVersion(data,event.end+1));
 event.status='live';assert.equal(homeRefreshVersion(data,event.end+1),null);
 event.status='cancelled';assert.ok(homeRefreshVersion(data,event.start));
 const live=createRefreshDelay({base:3000,maximum:3000,version:clubRefreshVersion});
 for(let i=0;i<10;i++)assert.equal(live.next(data),3000);
});

test('只合并相同范围正在进行的轮询，主动刷新、写入后、切换账号和视图必须重新读取',async()=>{
 const reads=createPendingRead<number>(),finish:((n:number)=>void)[]=[];
 const load=()=>new Promise<number>(resolve=>finish.push(resolve));
 const first=reads.run('a',true,load);
 for(let i=0;i<20;i++)assert.equal(reads.run('a',true,load),first);
 const newer=reads.run('a',false,load);
 assert.notEqual(newer,first);assert.equal(finish.length,2);
 finish[0](1);await first;
 assert.equal(reads.run('a',true,load),newer,'旧响应不能清掉较新的读取');
 const other=reads.run('b',true,load);assert.notEqual(other,newer);
 reads.reset();
 const back=reads.run('b',true,load);assert.notEqual(back,other);
 finish.slice(1).forEach((fn,i)=>fn(i+2));
 assert.deepEqual(await Promise.all([newer,other,back]),[2,3,4]);
 await assert.rejects(reads.run('b',true,async()=>{throw Error('offline')}));
 assert.equal(await reads.run('b',true,async()=>5),5);
});

test('轮询期间收到强制刷新，完成后只补一次且不复用原请求',async()=>{
 const flags:boolean[]=[];
 let release=()=>{};
 const poll=createClubRefresh({refresh:urgent=>{flags.push(urgent);return new Promise<void>(resolve=>{release=resolve})},
  available:()=>true,schedule:()=>0,cancel:()=>{}});
 poll.wake();poll.wake();release();await tick();
 assert.deepEqual(flags,[false,true]);
 release();await tick();poll.wake();assert.deepEqual(flags,[false,true,true]);
 poll.stop();release();
});

function fixture(available=true){
 let calls=0;const state={available};const waits:{resolve:()=>void;reject:()=>void}[]=[],timers=new Map<number,()=>void>();let sequence=0;
 const poll=createClubRefresh({refresh:()=>{calls++;return new Promise<void>((resolve,reject)=>waits.push({resolve,reject:()=>reject(new Error('offline'))}))},available:()=>state.available,schedule:callback=>{const id=++sequence;timers.set(id,callback);return id},cancel:id=>timers.delete(id as number)});
 return {poll,state,timers,resolve:()=>waits.shift()!.resolve(),reject:()=>waits.shift()!.reject(),fire(){const [id,fn]=timers.entries().next().value!;timers.delete(id);fn()},get calls(){return calls}};
}
test('慢请求期间不重叠轮询，完成后才安排下一次刷新',async()=>{
 const e=fixture();assert.equal(e.calls,1);assert.equal(e.timers.size,0);await tick();assert.equal(e.calls,1);e.resolve();await tick();assert.equal(e.timers.size,1);e.fire();assert.equal(e.calls,2);assert.equal(e.timers.size,0);e.poll.stop();e.resolve();await tick();assert.equal(e.timers.size,0);
});
test('切到后台或断网后暂停轮询，重新回到前台只刷新一次',async()=>{
 const e=fixture();e.resolve();await tick();e.state.available=false;e.poll.wake();assert.equal(e.timers.size,0);assert.equal(e.calls,1);e.poll.wake();assert.equal(e.calls,1);e.state.available=true;e.poll.wake();assert.equal(e.calls,2);e.resolve();await tick();assert.equal(e.timers.size,1);e.poll.stop();
});
test('多个回前台事件合并为一次补充刷新，不堆积并发请求',async()=>{
 const e=fixture();for(let i=0;i<10;i++)e.poll.wake();assert.equal(e.calls,1);e.resolve();await tick();assert.equal(e.calls,2);e.resolve();await tick();assert.equal(e.timers.size,1);e.poll.stop();
});
test('网络失败仍能自动重试，停止后未完成请求不能恢复轮询',async()=>{
 const e=fixture();e.reject();await tick();assert.equal(e.timers.size,1);e.fire();assert.equal(e.calls,2);e.poll.stop();e.resolve();await tick();assert.equal(e.timers.size,0);e.poll.wake();assert.equal(e.calls,2);
});
test('后台首次打开仍加载一次，保持后台时不继续刷新',async()=>{
 const e=fixture(false);assert.equal(e.calls,1);e.resolve();await tick();assert.equal(e.timers.size,0);e.state.available=true;e.poll.wake();assert.equal(e.calls,2);e.poll.stop();e.resolve();await tick();
});

function rig(){
 let calls=0,delay=0,fail=false;const timers:{ms:number;fn:()=>void}[]=[];
 const poll=createClubRefresh({refresh:async()=>{calls++;if(fail)throw new Error('offline');return {revision:calls}},available:()=>true,schedule:(fn,ms)=>{timers.push({ms,fn});delay=ms;return timers.length},cancel:()=>{timers.length=0}},{base:15000,maximum:60000,version:()=>null},{random:()=>0.5});
 return {poll,timers,get calls(){return calls},get delay(){return delay},setFail(v:boolean){fail=v}};
}
test('随机抖动：普通轮询约 ±20%，3 秒直播轮询最多 ±500 毫秒',()=>{
 assert.equal(jitterDelay(15000,()=>0),12000);assert.equal(jitterDelay(15000,()=>1),18000);assert.equal(jitterDelay(15000,()=>0.5),15000);
 assert.equal(jitterDelay(60000,()=>0),48000);assert.equal(jitterDelay(60000,()=>1),72000);
 assert.equal(jitterDelay(3000,()=>0),2500);assert.equal(jitterDelay(3000,()=>1),3500);assert.equal(jitterDelay(3000,()=>0.5),3000);
 for(const r of [0,0.1,0.5,0.9,1])assert.ok(Math.abs(jitterDelay(3000,()=>r)-3000)<=500);
});
test('回到前台唤醒先随机等待 0 到 1.5 秒，首次加载与立即唤醒不延迟',async()=>{
 const seen:number[]=[];let calls=0;
 const make=(r:number)=>createClubRefresh({refresh:async()=>{calls++;return {revision:1}},available:()=>true,schedule:(fn,ms)=>{seen.push(ms);return setTimeout(()=>{},0)},cancel:()=>{}},15000,{random:()=>r});
 const early=make(0.2);assert.equal(calls,1,'第一次加载立即发出');await tick();
 const before=calls;early.wakeSoon();assert.equal(calls,before,'延迟唤醒不立即请求');assert.equal(seen.at(-1),300);
 early.wake();assert.equal(calls,before+1,'用户操作后的刷新立即发出');
 const late=make(1);await tick();late.wakeSoon();assert.equal(seen.at(-1),1500);
 early.stop();late.stop();
});
test('延迟唤醒期间已在请求或页面不可用时不重复发请求',async()=>{
 let calls=0,ok=true;const timers:(()=>void)[]=[];let release:(()=>void)|null=null;
 const poll=createClubRefresh({refresh:()=>{calls++;return new Promise<void>(resolve=>{release=resolve})},available:()=>ok,schedule:fn=>{timers.push(fn);return timers.length},cancel:()=>{timers.length=0}},15000,{random:()=>0.5});
 poll.wakeSoon();assert.equal(calls,1,'请求进行中不再安排新的');assert.equal(timers.length,0);
 release!();await tick();assert.equal(timers.length,1);
 ok=false;poll.wakeSoon();assert.equal(timers.length,0,'不可用时取消计划');poll.stop();
});
test('失败重试间隔同样带抖动，并保持上限',async()=>{
 const e=rig();await tick();e.setFail(true);e.timers.pop()!.fn();await tick();assert.equal(e.delay,30000);
 e.timers.pop()!.fn();await tick();assert.equal(e.delay,60000);
});
test('「暂时无法同步」提示：连续 2 次失败，或数据超过 30 秒且失败时才出现；手动刷新与无数据立即提示',()=>{
 const now=1_000_000;
 assert.equal(syncFailureVisible({failures:1,lastSyncedAt:now-5000,now}),false);
 assert.equal(syncFailureVisible({failures:2,lastSyncedAt:now-5000,now}),true);
 assert.equal(syncFailureVisible({failures:1,lastSyncedAt:now-31000,now}),true);
 assert.equal(syncFailureVisible({failures:1,lastSyncedAt:now-30000,now}),false);
 assert.equal(syncFailureVisible({failures:1,lastSyncedAt:now-1000,now,manual:true}),true);
 assert.equal(syncFailureVisible({failures:1,lastSyncedAt:now-1000,now,hasData:false}),true);
});

test('进入灵兽世界后降低普通刷新频率，主动唤醒不延后，退出后恢复',async()=>{
 const waits:number[]=[],calls:boolean[]=[];
 const done=enterWorldView(),again=enterWorldView();
 const poll=createClubRefresh({refresh:async urgent=>{calls.push(urgent)},available:()=>true,automaticFloor:worldRefreshFloor,
  schedule:(_f,ms)=>{waits.push(ms);return 1},cancel:()=>{}},15000,{random:()=>.5});
 await Promise.resolve();
 assert.equal(waits.at(-1),60000);done();done();assert.equal(worldRefreshFloor(),60000);
 poll.wake();await Promise.resolve();assert.deepEqual(calls,[false,true]);
 again();assert.equal(worldRefreshFloor(),0);
 poll.wake();await Promise.resolve();assert.equal(waits.at(-1),15000);poll.stop();
});
