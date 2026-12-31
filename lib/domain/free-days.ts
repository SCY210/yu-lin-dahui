/** 意向时间表（docs/FREE_DAYS.md）：道友填往后 30 天哪天、几点到几点有空，宗主和副宗主看总结来约球。
 * 这里只有纯计算，不碰存储。日期一律是马德里的 `YYYY-MM-DD`，钟点一律是整点。 */
import {madridDateTime} from '../time-planning';

export const freeFrom=10,freeTo=23;
/** 选钟点时分的三行，点行名选中一整行 */
export const freeParts=[{name:'上午',from:10,to:13},{name:'下午',from:13,to:18},{name:'晚上',from:18,to:23}] as const;
/** 从今天起一共填多少天 */
export const freeSpan=30;
/** 填到的日子只剩这么几天时，提醒续填 */
export const freeRenewDays=7;
/** 双打一局要几个人 */
export const freeGame=4;
/** 一场球最少连着几小时 */
export const freeLeast=2;

/** 一天里有空的钟点合成一个数：第 0 位是 10–11 点，第 1 位是 11–12 点…… */
export type FreeHours=number;
export type FreeDraft=Record<string,FreeHours>;
/** 一位道友填的；`until` 是填到哪天，之后算没填，不算没空 */
export type FreeRow={playerId:string;days:FreeDraft;until:string;at:number};

/** 接口回给本人的内容。rows 是全部人填的，只给宗主和副宗主 */
export type FreeDaysView={accountId:string;playerId:string;mine?:FreeRow;/** 宗主或副宗主最近一次提醒大家填 */nudge?:{at:number;by:string};rows?:FreeRow[]};

/** 马德里现在是哪天、几点 */
export function freeNow(at:number){const [today,time]=madridDateTime(at).split('T');return {today,hour:Number(time.slice(0,2))}}
const utc=(day:string)=>Date.parse(day+'T00:00:00Z');
export const addDays=(day:string,n:number)=>new Date(utc(day)+n*86400000).toISOString().slice(0,10);
/** 0 是周一 */
export const weekdayOf=(day:string)=>(new Date(utc(day)).getUTCDay()+6)%7;
export const weekdayNames=['一','二','三','四','五','六','日'] as const;
export const lastDay=(today:string)=>addDays(today,freeSpan-1);
export const freeDays=(today:string)=>Array.from({length:freeSpan},(_,i)=>addDays(today,i));
/** 日历的几行：周一到周日，不在这 30 天里的日子是 null */
export function freeWeeks(today:string):(string|null)[][]{
 const start=addDays(today,-weekdayOf(today)),end=lastDay(today),weeks:(string|null)[][]=[];
 for(let monday=start;monday<=end;monday=addDays(monday,7))weeks.push(weekdayNames.map((_,i)=>{const day=addDays(monday,i);return day<today||day>end?null:day}));
 return weeks;
}

/** 创建活动时先填好的时间最多几小时；以往一场多是 2 到 4 小时 */
export const freeMost=4;
/** 从几点到几点，例如 hoursOf(19,22) */
export const hoursOf=(from:number,to:number):FreeHours=>((1<<(to-from))-1)<<(from-freeFrom);
export const allHours:FreeHours=hoursOf(freeFrom,freeTo);
export const hasHours=(value:FreeHours,part:FreeHours)=>(value&part)===part;
/** 连着的钟点并成段：[[10,13],[19,22]] */
export function hourRanges(value:FreeHours):[number,number][]{
 const list:[number,number][]=[];
 for(let h=freeFrom;h<freeTo;h++)if(value&hoursOf(h,h+1)){const last=list[list.length-1];if(last?.[1]===h)last[1]=h+1;else list.push([h,h+1])}
 return list;
}
export const hoursText=(value:FreeHours)=>hourRanges(value).map(([a,b])=>`${a}–${b}`).join('、');

/** 把选好的钟点填到这些日子；本来就都是这段时间，就清掉 */
export function putHours(days:FreeDraft,list:readonly string[],value:FreeHours):FreeDraft{
 const next={...days},same=list.every(day=>(next[day]??0)===value);
 for(const day of list)if(same||!value)delete next[day];else next[day]=value;
 return next;
}
/** 存之前只留这 30 天里的；钟点不对的整份不收 */
export function keptDays(days:FreeDraft,today:string):FreeDraft|undefined{
 const span=new Set(freeDays(today)),next:FreeDraft={};
 for(const [day,value] of Object.entries(days)){if(!Number.isInteger(value)||value<1||value>allHours)return;if(span.has(day))next[day]=value}
 return next;
}
/** 续填：后面新出来的日子照上一周同一天先填好，球友看过再存 */
export function renewedDays(row:FreeRow|undefined,today:string):FreeDraft{
 if(!row)return {};
 const all={...row.days},end=lastDay(today);
 for(let day=addDays(row.until,1);day<=end;day=addDays(day,1)){const value=all[addDays(day,-7)];if(value)all[day]=value}
 return keptDays(all,today)??{};
}
/** 没填过，或者填到的日子快到了 */
export const freeDue=(row:FreeRow|undefined,today:string)=>!row||row.until<addDays(today,freeRenewDays);
/** 提醒过后多久内还弹 */
export const nudgeSpan=7*86400000;
/** 宗主提醒过，而这位还没填或快到期：打开网站时弹一次 */
export const nudgeStands=(view:FreeDaysView,seen:number,now:number)=>!!view.nudge&&view.nudge.by!==view.playerId&&view.nudge.at>seen&&view.nudge.at>now-nudgeSpan&&freeDue(view.mine,freeNow(now).today);
export const nudgedToday=(view:FreeDaysView,today:string)=>!!view.nudge&&freeNow(view.nudge.at).today===today;
export const freeCount=(days:FreeDraft,today:string)=>freeDays(today).filter(day=>days[day]).length;
/** 填得最多的那段时间，回来续填时先选好它 */
export function usualHours(days:FreeDraft):FreeHours|undefined{
 const seen=new Map<FreeHours,number>();for(const value of Object.values(days))if(value)seen.set(value,(seen.get(value)??0)+1);
 return [...seen].sort((a,b)=>b[1]-a[1])[0]?.[0];
}

export type FreeWindow={from:number;to:number;/** 整段都有空的人 */players:string[]};
export type FreeDay={day:string;/** 这天有空的人和各自的钟点 */people:{id:string;hours:FreeHours}[];/** 从 freeFrom 起每小时几个人 */counts:number[];/** 人最多的一段，至少连着 freeLeast 小时 */best?:FreeWindow};
export type FreeSummary={days:FreeDay[];/** 人最多的几天，至少够一局 */top:FreeDay[];filled:string[];missing:string[]};
/** 先比人数，再比长短，最后取早的 */
function bestWindow(people:FreeDay['people']):FreeWindow|undefined{
 let best:FreeWindow|undefined;
 for(let from=freeFrom;from<=freeTo-freeLeast;from++)for(let to=from+freeLeast;to<=freeTo;to++){
  const part=hoursOf(from,to),players=people.filter(p=>hasHours(p.hours,part)).map(p=>p.id);
  if(!players.length)break;
  if(!best||players.length>best.players.length||players.length===best.players.length&&to-from>best.to-best.from)best={from,to,players};
 }
 return best;
}
/** members 是能打球的道友；填过但已经过期的算没填。hour 是现在几点，今天已经过去的钟点不算 */
export function freeSummary(rows:readonly FreeRow[],members:readonly string[],today:string,hour=0,top=3):FreeSummary{
 const known=new Set(members),live=rows.filter(row=>known.has(row.playerId)&&row.until>=today);
 const left=hour<freeFrom?allHours:hour>=freeTo-1?0:hoursOf(hour+1,freeTo);
 const days=freeDays(today).map((day):FreeDay=>{
  const people=live.map(row=>({id:row.playerId,hours:day<=row.until?(row.days[day]??0)&(day===today?left:allHours):0})).filter(p=>p.hours);
  return {day,people,counts:Array.from({length:freeTo-freeFrom},(_,i)=>people.filter(p=>p.hours&1<<i).length),best:bestWindow(people)};
 });
 const size=(d:FreeDay)=>d.best?.players.length??0,filled=live.map(row=>row.playerId),done=new Set(filled);
 return {days,top:days.filter(d=>size(d)>=freeGame).sort((a,b)=>size(b)-size(a)||a.day.localeCompare(b.day)).slice(0,top),filled,missing:members.filter(id=>!done.has(id))};
}
