import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dungeonClock,createDungeonTicket,dungeonCleared,dungeonReward,settleDungeon,type DungeonRecord} from '../lib/domain/pet-daily-dungeon';

const daily=[1,2,3,4,5,6,7];
const at=(s:string)=>Date.parse(s+'Z');
test('暮羽默认午间从马德里 12 点到 14 点，晚间 20 至 22 点；空表不使用默认值',()=>{
 for(const [stamp,open] of [['11:59',false],['12:00',true],['13:59',true],['14:00',false],['19:59',false],['20:00',true],['21:59',true],['22:00',false]] as const){
  const time=Date.parse('2026-12-14T'+stamp+':00+01:00');
  assert.equal(dungeonClock(time).open,open);
  assert.equal(dungeonClock(time,[]).open,false);assert.equal(dungeonClock(time,[]).next,null);
 }
});
test('暮羽星期区间跟随真实的马德里跳时和回拨；整段跳过和重复的一小时不误判',()=>{
 const rows=[{days:[7],start:'02:10',end:'02:20'}];
 assert.equal(dungeonClock(at('2026-03-29T00:55'),rows).next,at('2026-04-05T00:10'));
 const first=dungeonClock(at('2026-10-25T00:10'),rows);
 assert.equal(first.open,true);assert.equal(first.close,at('2026-10-25T00:20'));assert.equal(first.next,at('2026-10-25T01:10'));
 assert.equal(dungeonClock(at('2026-10-25T01:10'),rows).open,true);
 assert.equal(dungeonClock(at('2026-10-25T01:20'),rows).open,false);
});
test('相邻时段无假关门；整周开放的回执最多十二分钟且不能跨马德里日界',()=>{
 const rows=[{days:daily,start:'00:00',end:'12:00'},{days:daily,start:'12:00',end:'24:00'}];
 for(const [stamp,midnight] of [['2026-03-29T09:59','2026-03-29T22:00'],['2026-10-25T10:59','2026-10-25T23:00']]){
  const clock=dungeonClock(at(stamp),rows);
  assert.equal(clock.resetAt,at(midnight));assert.equal(clock.open,true);assert.equal(clock.close,null);assert.equal(clock.next,null);
  assert.equal(createDungeonTicket('mist',clock).expires,at(stamp)+720000);
  assert.equal(createDungeonTicket('mist',dungeonClock(clock.resetAt-1000,rows)).expires,clock.resetAt);
 }
});

test('暮羽每处地点每天各一次首通；旧记录只有 won 时按它的地点算已领',()=>{
 const clock=dungeonClock(Date.parse('2026-12-14T12:30:00+01:00'));
 const mist=createDungeonTicket('mist',clock),tower=createDungeonTicket('tower',clock),tower2=createDungeonTicket('tower',clock);
 const legacy:DungeonRecord={day:clock.day,won:{id:'old',scenario:'mist',won:true,reward:30}};
 assert.deepEqual(dungeonCleared(legacy),['mist']);
 assert.equal(settleDungeon(legacy,mist,true).last?.reward,0);
 const a=settleDungeon(legacy,tower,true);
 assert.equal(a.last?.reward,dungeonReward);assert.equal(a.won?.id,'old');assert.deepEqual(a.cleared,['mist','tower']);
 assert.equal(settleDungeon(a,tower2,true).last?.reward,0);
 const lost=settleDungeon({day:clock.day},mist,false);
 assert.equal(lost.last?.reward,0);assert.equal(lost.won,undefined);assert.equal(lost.cleared,undefined);
 const first=settleDungeon(lost,mist,true);
 assert.equal(first.last?.reward,dungeonReward);assert.equal(first.won?.id,mist.id);assert.deepEqual(first.cleared,['mist']);
});
