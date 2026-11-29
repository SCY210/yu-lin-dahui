import {daysBetween,madridDate} from './festive';

/** 元旦、端午、中秋 (docs/FESTIVALS.md): the club owner asked on 2026-11-28 for the festivals after Christmas and the
 * Spring Festival too, opening and closing by themselves on dates we choose. Madrid time; decoration only. */

/** 端午 (五月初五) and 中秋 (八月十五) by Gregorian year, from the Hong Kong Observatory's 公历与农历日期对照表
 * (https://www.hko.gov.hk/tc/gts/time/conversion1_text.htm). 2039 has a leap fifth month: 端午 is the first 五月初五. */
export const dragonBoatDays:Record<number,[number,number]>={
 2026:[6,19],2027:[6,9],2028:[5,28],2029:[6,16],2030:[6,5],2031:[6,24],2032:[6,12],2033:[6,1],2034:[6,20],2035:[6,10],
 2036:[5,30],2037:[6,18],2038:[6,7],2039:[5,27],2040:[6,14],
};
export const midAutumnDays:Record<number,[number,number]>={
 2026:[9,25],2027:[9,15],2028:[10,3],2029:[9,22],2030:[9,12],2031:[10,1],2032:[9,19],2033:[9,8],2034:[9,27],2035:[9,16],
 2036:[10,4],2037:[9,24],2038:[9,13],2039:[10,2],2040:[9,20],
};
/** How many days before and after the festival day the decorations stay. */
export const dragonBoatSpan=[3,1] as const,midAutumnSpan=[5,2] as const,newYearDays=3;

/** offset: days from the festival day (0 is the day itself). */
export type FestivalDay={offset:number;year:number};
function around(now:number,table:Record<number,[number,number]>,[before,after]:readonly [number,number]):FestivalDay|null{
 const today=madridDate(now),date=table[today.year];
 if(!date)return null;
 const offset=daysBetween({year:today.year,month:date[0],day:date[1]},today);
 return offset<-before||offset>after?null:{offset,year:today.year};
}
/** 元旦: 1 to 3 January; fireworks on the 1st. */
export function newYearAt(now:number):FestivalDay|null{
 const {year,month,day}=madridDate(now);
 return month===1&&day<=newYearDays?{offset:day-1,year}:null;
}
/** 端午: three days before to the day after. */
export function dragonBoatAt(now:number){return around(now,dragonBoatDays,dragonBoatSpan)}
/** 中秋: five days before to two days after. */
export function midAutumnAt(now:number){return around(now,midAutumnDays,midAutumnSpan)}
