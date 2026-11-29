import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bookingOpenings} from '../lib/domain/booking-signups';

// docs/court-signup.md：每片场按参加区间算同时在场人数，还能接的时段和空位照此列出。
const h=(hour:number)=>Date.UTC(2026,11,5,hour),half=(hour:number)=>h(hour)+1800000;
const row=(arrival:number,departure:number,status='confirmed')=>({status,arrival,departure});

test('还能接的时段按同时在场人数切开，相同空位的相邻时段合并，满员时段不列',()=>{
 // 17:00–21:00，上限 6 人：6 人报 17–19，2 人报 19–21。
 const rows=[...Array.from({length:6},()=>row(h(17),h(19))),row(h(19),h(21)),row(h(19),h(21))];
 assert.deepEqual(bookingOpenings(rows,h(17),h(21),6),[{start:h(19),end:h(21),free:4}]);
 // 离开和到达在同一时刻时，名额立即释放，不会出现假的满员。
 assert.deepEqual(bookingOpenings([row(h(17),h(19)),row(h(19),h(21))],h(17),h(21),2),[{start:h(17),end:h(21),free:1}]);
 // 错开的参加时间切成几段，各段空位不同。
 assert.deepEqual(bookingOpenings([row(h(17),half(18)),row(h(18),h(20))],h(17),h(21),4),[
  {start:h(17),end:h(18),free:3},{start:h(18),end:half(18),free:2},{start:half(18),end:h(20),free:3},{start:h(20),end:h(21),free:4},
 ]);
});

test('候补和已取消的接龙不占名额；没人接龙时整场都能接；全满时返回空列表',()=>{
 assert.deepEqual(bookingOpenings([row(h(17),h(21),'waitlist'),row(h(17),h(21),'cancelled')],h(17),h(21),2),[{start:h(17),end:h(21),free:2}]);
 assert.deepEqual(bookingOpenings([],h(17),h(21),6),[{start:h(17),end:h(21),free:6}]);
 assert.deepEqual(bookingOpenings([row(h(17),h(21)),row(h(17),h(21))],h(17),h(21),2),[]);
 // 场地时间以外的接龙时间不会多切出时段。
 assert.deepEqual(bookingOpenings([row(h(16),h(18))],h(17),h(21),2),[{start:h(17),end:h(18),free:1},{start:h(18),end:h(21),free:2}]);
});
