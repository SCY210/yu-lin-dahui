import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lunarYearName,springFestivalAt,springFestivalDays,springFireworks} from '../lib/spring-festival';

// docs/SPRING_FESTIVAL.md: from seven days before 春节 (around 小年) to 元宵节, Madrid time.
const noon=(y:number,m:number,d:number)=>Date.UTC(y,m-1,d,11);

test('the 2027 season runs from 30 January to 元宵 on 20 February, with 除夕, 初一 and 元宵 marked',()=>{
 assert.equal(springFestivalAt(noon(2027,1,29)),null,'eight days before 春节 is too early');
 assert.deepEqual(springFestivalAt(noon(2027,1,30)),{phase:'before',offset:-7,year:2027,ganzhi:'丁未',zodiac:'羊'});
 assert.equal(springFestivalAt(noon(2027,2,5))?.phase,'eve');
 assert.equal(springFestivalAt(noon(2027,2,6))?.phase,'new-year');
 assert.equal(springFestivalAt(noon(2027,2,10))?.phase,'days');
 assert.equal(springFestivalAt(noon(2027,2,20))?.phase,'lantern');
 assert.equal(springFestivalAt(noon(2027,2,21)),null,'the day after 元宵 it is over');
 assert.equal(springFestivalAt(Date.UTC(2027,1,20,22,30))?.phase,'lantern','23:30 in Madrid (22:30 UTC) is still 元宵');
 assert.equal(springFestivalAt(Date.UTC(2027,1,20,23,30)),null,'00:30 on 21 February in Madrid it is over');
 assert.equal(springFestivalAt(noon(2027,12,15)),null,'never in December, so it never meets Christmas');
});

test('fireworks fly only on 除夕, 初一 and 元宵',()=>{
 const days=Array.from({length:22},(_,i)=>springFestivalAt(noon(2027,1,30)+i*86400000));
 assert.deepEqual(days.map(d=>d?.offset),Array.from({length:22},(_,i)=>i-7));
 assert.deepEqual(days.filter(springFireworks).map(d=>d!.offset),[-1,0,14]);
 assert.equal(springFireworks(null),false);
});

test('the year names and the date table',()=>{
 assert.deepEqual(lunarYearName(2026),{ganzhi:'丙午',zodiac:'马'});
 assert.deepEqual(lunarYearName(2028),{ganzhi:'戊申',zodiac:'猴'});
 assert.deepEqual(lunarYearName(2036),{ganzhi:'丙辰',zodiac:'龙'});
 // Every listed 春节 falls between 21 January and 20 February, as the lunar calendar requires.
 for(const [year,[month,day]] of Object.entries(springFestivalDays))assert.ok(month===1&&day>=21||month===2&&day<=20,year);
 // Keep the table a year ahead: next year's 春节 must be listed.
 assert.ok(springFestivalDays[new Date().getUTCFullYear()+1],'add the next 春节 dates to lib/spring-festival.ts');
});
