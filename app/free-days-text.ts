import {addDays,hoursText,weekdayNames,weekdayOf,type FreeHabit} from '../lib/domain/free-days';

export const md=(day:string)=>`${Number(day.slice(5,7))}月${Number(day.slice(8))}日`;
export const dayName=(day:string)=>`周${weekdayNames[weekdayOf(day)]} ${md(day)}`;
export const span=(w:{from:number;to:number})=>`${w.from}–${w.to}`;
/** 12月31日–1月3日；同一个月的只写一次月份 */
export const between=(a:string,b:string)=>a===b?md(a):`${md(a)}–${a.slice(0,7)===b.slice(0,7)?Number(b.slice(8))+'日':md(b)}`;
/** 1月2日、9日、12日–15日：连着三天以上的合起来 */
export function dates(days:readonly string[]){
 const runs:[string,string][]=[];
 for(const day of days){const last=runs[runs.length-1];if(last&&addDays(last[1],1)===day)last[1]=day;else runs.push([day,day])}
 const parts=runs.flatMap(([a,b])=>a===b?[[a]]:addDays(a,1)===b?[[a],[b]]:[[a,b]]);let month='';
 const one=(day:string)=>{const text=day.slice(0,7)===month?`${Number(day.slice(8))}日`:md(day);month=day.slice(0,7);return text};
 return parts.map(part=>part.map(one).join('–')).join('、');
}
/** 每周四、五 19–22 点 */
export const habit=(h:FreeHabit)=>`${h.weekdays.length?'每周'+h.weekdays.map(i=>weekdayNames[i]).join('、'):dates(h.days)} ${hoursText(h.hours)} 点`;
