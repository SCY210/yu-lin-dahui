import {month} from './domain/types';

/** 年度总结看哪一年（docs/YEAR_REPORT.md）：已经过完的那一年，按马德里时间 */
export const reportYear=(now:number)=>Number(month(now).slice(0,4))-1;
/** 首页的横幅只在一月放，「我的」里一直有 */
export const reportSeason=(now:number)=>month(now).endsWith('-01');
