import {madridEpoch} from './time-planning';
export function rankingQuarter(period:string){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period))throw new Error('无效排名月份');
 return period.slice(0,4)+'-Q'+Math.ceil(Number(period.slice(5))/3);
}
export function quarterMonths(quarter:string){
 const match=/^(\d{4})-Q([1-4])$/.exec(quarter);if(!match)throw new Error('无效排名季度');
 const first=(Number(match[2])-1)*3+1;
 return Array.from({length:3},(_,i)=>match[1]+'-'+String(first+i).padStart(2,'0'));
}
export function quarterLabel(quarter:string){const months=quarterMonths(quarter);return quarter.slice(0,4)+'年第'+quarter.slice(-1)+'季度（'+Number(months[0].slice(5))+'–'+Number(months[2].slice(5))+'月）'}
/** Madrid midnight at the next month, including summer/winter UTC offsets. */
export function nextMonthStart(period:string){
 return madridEpoch(new Date(Date.UTC(Number(period.slice(0,4)),Number(period.slice(5)),1)).toISOString().slice(0,16));
}
/** Madrid midnight at the next quarter. */
export function nextQuarterStart(period:string){return nextMonthStart(quarterMonths(rankingQuarter(period)).at(-1)!)}
/** 月份从 from 走到 to 以后，正看着「当时这一季」的换到新一季，正在翻看的旧季度不动。 */
export function rollPeriod(period:string,from:string,to:string){return from!==to&&rankingQuarter(period)===rankingQuarter(from)?to:period}
/** 年度榜同理：看着当年的换到新一年，翻看往年的不动。 */
export function rollYear(year:number,from:string,to:string){return from!==to&&year===Number(from.slice(0,4))?Number(to.slice(0,4)):year}
