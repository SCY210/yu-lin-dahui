import {z} from 'zod';
import {madridDateTime,madridEpoch} from '../time-planning';

export const randomPacketWeekdays=['周一','周二','周三','周四','周五','周六','周日'] as const;
export const randomPacketMaxPerDay=6;
export const randomPacketSlot=600_000;
const dayMs=86_400_000;
const clocks=(start:number,end:number)=>Array.from({length:Math.max(0,Math.ceil(end/10)-Math.ceil(start/10))},(_,i)=>(Math.ceil(start/10)+i)*10);
export const randomPacketClock=(minute:number)=>String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0');
export const randomPacketRules=z.object({
 days:z.array(z.number().int().min(1).max(7)).min(1,'至少选择一个重复日').max(7),
 perDay:z.number().int().min(1).max(randomPacketMaxPerDay),
 start:z.number().int().min(0).max(1439),
 end:z.number().int().min(1).max(1439),
}).strict().superRefine((rule,ctx)=>{
 if(new Set(rule.days).size!==rule.days.length)ctx.addIssue({code:'custom',path:['days'],message:'重复日不能重复选择'});
 if(rule.end<=rule.start||clocks(rule.start,rule.end).length<rule.perDay)ctx.addIssue({code:'custom',path:['end'],message:'结束须晚于开始，且当日时段要容得下每天次数（每个时点间隔 10 分钟）'});
});
export type RandomPacketRules=z.output<typeof randomPacketRules>;
export type RandomPacketWindow=RandomPacketRules&{seed:string;day:string;slots:number[];sent:number};
const localDay=(t:number)=>madridDateTime(t).slice(0,10);
function calendarDay(day:string,plus:number){
 const t=Date.parse(day+'T00:00:00Z')+dayMs*plus;
 return {day:new Date(t).toISOString().slice(0,10),weekday:new Date(t).getUTCDay()||7};
}

// Per-plan server-only seed plus calendar date: replaying a failed write cannot redraw or shift slots.
function dayRandom(seed:string,day:string){
 let x=2166136261;
 for(const c of seed+day)x=Math.imul(x^c.charCodeAt(0),16777619);
 return ()=>{x=(x+0x6d2b79f5)|0;let t=Math.imul(x^(x>>>15),1|x);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296};
}
export function randomPacketWindow(rule:RandomPacketRules,seed:string,day:string,sent=0):RandomPacketWindow{
 const clock=clocks(rule.start,rule.end);
 // At most one eligible calendar day is lost during a Madrid clock change.
 for(let i=0;i<15;i++){
  const date=calendarDay(day,i);
  if(!rule.days.includes(date.weekday))continue;
  const rand=dayRandom(seed,date.day),pool=clock.slice(),slots:number[]=[];
  while(pool.length&&slots.length<rule.perDay){
   const [chosen]=pool.splice(Math.floor(rand()*pool.length),1);
   // One wall-clock minute maps to at most one absolute slot. Spring gaps simply have no candidate.
   try{slots.push(madridEpoch(date.day+'T'+randomPacketClock(chosen)))}catch{/* Spring clock skips this time. */}
  }
  if(slots.length)return {...rule,seed,day:date.day,sent,slots:slots.sort((a,b)=>a-b)};
 }
 throw new Error('未找到下一次红包时段');
}
export function firstRandomPacketWindow(rule:RandomPacketRules,now:number){
 return randomPacketWindow(rule,crypto.randomUUID(),calendarDay(localDay(now),1).day);
}
export function followingRandomPacketWindow(window:RandomPacketWindow,now:number){
 // Do not iterate over all dates missed during downtime. No catch-up from earlier dates.
 const day=calendarDay(window.day,1).day;
 const today=localDay(now);
 return randomPacketWindow(window,window.seed,day<today?today:day,window.sent);
}
export function randomPacketStillValid(window:RandomPacketWindow,now:number,due:number){
 const wall=madridDateTime(now),at=Number(wall.slice(11,13))*60+Number(wall.slice(14,16));
 return now-due<randomPacketSlot&&wall.slice(0,10)===window.day&&at>=window.start&&at<window.end;
}
