import {daysBetween,madridDate} from './festive';

/** 新春 (docs/SPRING_FESTIVAL.md): the Spring Festival decorations run from seven days before 春节, around 小年, to
 * 元宵节 on 正月十五, the traditional span of the festival, in Madrid time. The club owner asked for them on 2026-11-28
 * and left the dates to us. Shared by the server and the app; decoration only, nothing is stored. */

/** 春节 (正月初一) by Gregorian year. The lunar calendar has no simple rule, so the dates are listed; add the next ones
 * before 2040 runs out (tests/spring-festival.test.ts fails a year ahead). */
export const springFestivalDays:Record<number,[number,number]>={
 2026:[2,17],2027:[2,6],2028:[1,26],2029:[2,13],2030:[2,3],2031:[1,23],2032:[2,11],2033:[1,31],2034:[2,19],2035:[2,8],
 2036:[1,28],2037:[2,15],2038:[2,4],2039:[1,24],2040:[2,12],
};
/** How many days before 春节 the season opens and after it closes (元宵节 is 正月十五, fourteen days after 初一). */
export const springFestivalOpen=7,springFestivalClose=14;

export type SpringPhase='before'|'eve'|'new-year'|'days'|'lantern';
/** offset: days from 春节 (除夕 is -1, 初一 0, 元宵 14). Fireworks fly on 除夕, 初一 and 元宵. */
export type SpringFestival={phase:SpringPhase;offset:number;year:number;zodiac:string;ganzhi:string};

const stems='甲乙丙丁戊己庚辛壬癸',branches='子丑寅卯辰巳午未申酉戌亥',animals='鼠牛虎兔龙蛇马羊猴鸡狗猪';
/** The year's 干支 and animal, for the lunar year starting at 春节 of Gregorian `year`. */
export function lunarYearName(year:number){
 const i=year-4;
 return {ganzhi:stems[((i%10)+10)%10]+branches[((i%12)+12)%12],zodiac:animals[((i%12)+12)%12]};
}

/** The Spring Festival season at `now`, or null outside it. */
export function springFestivalAt(now:number):SpringFestival|null{
 const today=madridDate(now),date=springFestivalDays[today.year];
 if(!date)return null;
 const offset=daysBetween({year:today.year,month:date[0],day:date[1]},today);
 if(offset<-springFestivalOpen||offset>springFestivalClose)return null;
 const phase:SpringPhase=offset<-1?'before':offset===-1?'eve':offset===0?'new-year':offset<springFestivalClose?'days':'lantern';
 return {phase,offset,year:today.year,...lunarYearName(today.year)};
}
/** Whether fireworks fly today: 除夕, 初一 and 元宵. */
export function springFireworks(season:SpringFestival|null){return !!season&&(season.phase==='eve'||season.phase==='new-year'||season.phase==='lantern')}
