import {weekdayNames,weekdayOf} from '../lib/domain/free-days';

export const md=(day:string)=>`${Number(day.slice(5,7))}月${Number(day.slice(8))}日`;
export const dayName=(day:string)=>`周${weekdayNames[weekdayOf(day)]} ${md(day)}`;
export const span=(w:{from:number;to:number})=>`${w.from}–${w.to}`;
