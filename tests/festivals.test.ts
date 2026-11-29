import {test} from 'node:test';
import assert from 'node:assert/strict';
import {christmasAt} from '../lib/christmas';
import {dragonBoatAt,dragonBoatDays,midAutumnAt,midAutumnDays,newYearAt} from '../lib/festivals';
import {springFestivalAt,springFestivalDays} from '../lib/spring-festival';

// docs/FESTIVALS.md: dates from the Hong Kong Observatory's 公历与农历日期对照表, Madrid time.
const noon=(y:number,m:number,d:number)=>Date.UTC(y,m-1,d,11);

test('元旦 runs 1 to 3 January',()=>{
 assert.equal(newYearAt(noon(2026,12,31)),null,'31 December is still Christmas');
 assert.deepEqual(newYearAt(noon(2027,1,1)),{offset:0,year:2027});
 assert.deepEqual(newYearAt(noon(2027,1,3)),{offset:2,year:2027});
 assert.equal(newYearAt(noon(2027,1,4)),null);
});

test('端午 runs from three days before to the day after, 中秋 from five days before to two days after',()=>{
 assert.equal(dragonBoatAt(noon(2027,6,5)),null);
 assert.deepEqual(dragonBoatAt(noon(2027,6,6)),{offset:-3,year:2027});
 assert.deepEqual(dragonBoatAt(noon(2027,6,9)),{offset:0,year:2027});
 assert.deepEqual(dragonBoatAt(noon(2027,6,10)),{offset:1,year:2027});
 assert.equal(dragonBoatAt(noon(2027,6,11)),null);
 assert.deepEqual(dragonBoatAt(noon(2039,5,27)),{offset:0,year:2039},'2039 has a leap fifth month: 端午 is the first 五月初五');
 assert.equal(midAutumnAt(noon(2027,9,9)),null);
 assert.deepEqual(midAutumnAt(noon(2027,9,10)),{offset:-5,year:2027});
 assert.deepEqual(midAutumnAt(noon(2027,9,17)),{offset:2,year:2027});
 assert.equal(midAutumnAt(noon(2027,9,18)),null);
 assert.deepEqual(midAutumnAt(noon(2028,10,3)),{offset:0,year:2028});
});

test('every day from 2027 to 2040 has at most one festival, and every year is listed',()=>{
 for(let year=2027;year<=2040;year++){
  assert.ok(springFestivalDays[year]&&dragonBoatDays[year]&&midAutumnDays[year],String(year));
  for(let t=Date.UTC(year,0,1,11);t<Date.UTC(year+1,0,1);t+=86400000){
   const on=[christmasAt(t),springFestivalAt(t),newYearAt(t),dragonBoatAt(t),midAutumnAt(t)].filter(Boolean).length;
   assert.ok(on<=1,new Date(t).toISOString().slice(0,10));
  }
 }
});
