import {madridDate} from './festive';

/** 圣诞季 (docs/CHRISTMAS.md): every day of December in Madrid time the app wears its Christmas decorations. The club
 * owner asked for this on 2026-11-28. Shared by the server and the app; decoration only, nothing is stored. */
export type ChristmasPhase='advent'|'eve'|'day'|'after';
/** phase: before Christmas Eve, Christmas Eve, Christmas Day, or after; the snow is heavier on the two days. */
export type Christmas={phase:ChristmasPhase;day:number};

/** The Christmas season at `now`, or null outside December. */
export function christmasAt(now:number):Christmas|null{
 const {month,day}=madridDate(now);
 if(month!==12)return null;
 return {phase:day<24?'advent':day===24?'eve':day===25?'day':'after',day};
}
