import {month} from './domain/types';

/** 年度总结看哪一年（docs/YEAR_REPORT.md）：已经过完的那一年，按马德里时间 */
export const reportYear=(now:number)=>Number(month(now).slice(0,4))-1;
/** 首页的横幅和弹窗只放 1 月 1 日到 3 日（宗主 2027-01-01），4 日 0 点收起；「我的」里一直有 */
export const reportDays=3;
export const reportSeason=(now:number)=>month(now).endsWith('-01')&&month(now-reportDays*86400000)!==month(now);
