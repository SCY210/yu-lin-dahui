import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState} from '../lib/domain/types';
import {appendTreasureLedger,treasureBalance} from '../lib/domain/treasure-ledger';
import {awardPetWinCoins} from '../lib/domain/pet-win-coins';
import {maxWinWindows,winWindowOpen,winWindowProblem,winWindowStatus,type PetWinWindow} from '../lib/domain/pet-win-windows';

const time=Date.parse,slot=(days:number[],start:string,end:string):PetWinWindow=>({days,start,end});
const all=[slot([1,2,3,4,5,6,7],'00:00','24:00')];
function check(rows:PetWinWindow[],when:string,open:boolean,next:string|null){
 const at=time(when);
 assert.equal(winWindowOpen(rows,at),open);
 assert.deepEqual(winWindowStatus(rows,at),{open,next:next?time(next):null});
}
test('每周奖励按马德里星期和分钟判断，含开始不含结束，周末跨夜可用相邻两段',()=>{
 const rows=[slot([1,3],'09:00','10:00'),slot([1],'10:30','11:00'),slot([7],'23:00','24:00'),slot([1],'00:00','00:30')];
 assert.equal(winWindowProblem(rows),null);
 check([],'2026-12-14T08:00:00Z',false,null);
 check(all,'2026-12-14T08:00:00Z',true,null);
 check(rows,'2026-12-14T07:59:59.999Z',false,'2026-12-14T08:00:00Z');
 check(rows,'2026-12-14T08:00:00Z',true,'2026-12-14T09:00:00Z');
 check(rows,'2026-12-14T09:00:00Z',false,'2026-12-14T09:30:00Z');
 check(rows,'2026-12-14T10:00:00Z',false,'2026-12-16T08:00:00Z');
 check(rows,'2026-12-13T22:02:09Z',true,'2026-12-13T23:30:00Z');
 check(rows,'2026-07-06T07:00:00Z',true,'2026-07-06T08:00:00Z');
});
test('春季不存在的 02:xx 不开；秋季两次 02:xx 各自按当地时钟判定，预告不漏时间回拨',()=>{
 const rows=[slot([7],'02:15','02:45')];
 check(rows,'2026-03-29T00:50:00Z',false,'2026-04-05T00:15:00Z');
 check([slot([7],'02:15','03:15')],'2026-03-29T00:59:00Z',false,'2026-03-29T01:00:00Z');
 check([slot([7],'01:15','02:15')],'2026-03-29T00:59:00Z',true,'2026-03-29T01:00:00Z');
 check(rows,'2026-10-25T00:20:00Z',true,'2026-10-25T00:45:00Z');
 check(rows,'2026-10-25T00:45:00Z',false,'2026-10-25T01:15:00Z');
 check(rows,'2026-10-25T01:20:00Z',true,'2026-10-25T01:45:00Z');
 check([slot([7],'02:30','03:30')],'2026-10-25T00:45:00Z',true,'2026-10-25T01:00:00Z');
 check([slot([7],'02:00','03:00')],'2026-10-25T00:45:00Z',true,'2026-10-25T02:00:00Z');
});
test('星期和时刻严格有效，拒绝重叠、反向、零时长；相接合法',()=>{
 const valid=slot([1,2],'12:00','13:00');
 for(const row of [slot([],'12:00','13:00'),slot([0],'12:00','13:00'),slot([1,1],'12:00','13:00'),slot([2],'12:59','14:00'),slot([3],'20:00','08:00'),slot([3],'00:00','00:00'),slot([3],'24:00','24:00'),slot([3],'24:00','25:00'),slot([3],'9:00','10:00'),slot([3],'09:60','10:00')])assert.ok(winWindowProblem([valid,row]));
 assert.ok(winWindowProblem(Array(maxWinWindows+1).fill(valid)));
 const adjacent=[valid,slot([1],'13:00','14:00'),slot([3],'12:00','13:00')];
 assert.equal(winWindowProblem(adjacent),null);
 check(adjacent,'2026-12-14T11:50:00Z',true,'2026-12-14T13:00:00Z');
});
test('空表不发，超过原额度仍按原额发，同一请求不重复入账；冻结开场资格但按结算时刻记账',()=>{
 const s=emptyState(),at=time('2026-12-14T08:00:00Z');
 const match=(id:string)=>({id,playerId:'p',actor:'a',at,coins:40});
 appendTreasureLedger(s,{playerId:'p',actor:'a',at,delta:2000,kind:'prize',reason:'斗法击倒对方',requestId:'pet-battle:old'});
 assert.equal(awardPetWinCoins(s,match('closed')),0);
 s.settings.petBattleRewards={knockout:40,affinity:5,fine:5,winWindows:all};
 for(let i=0;i<60;i++)assert.equal(awardPetWinCoins(s,match('n'+i)),40);
 assert.equal(awardPetWinCoins(s,{...match('n0'),coins:500}),40);
 assert.equal(awardPetWinCoins(s,{...match('frozen-off'),winOpenAtStart:false}),0);
 s.settings.petBattleRewards.winWindows=[];
 assert.equal(awardPetWinCoins(s,{...match('frozen-on'),at:at+60000,winOpenAtStart:true}),40);
 assert.equal(s.treasureLedger.at(-1)?.at,at+60000);
 assert.equal(s.treasureLedger.length,62);
 assert.equal(treasureBalance(s,'p'),4440);
});
