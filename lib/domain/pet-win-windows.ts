/** 每周同一马德里当地时刻开放。周一为 1，周日为 7，结束时刻不含；24:00 仅能作为结束。 */
export type PetWinWindow={days:number[];start:string;end:string};
export const maxWinWindows=28;
/** 与斗法共用星期和区间校验，不共用配置。仅没有自定义表时使用；空表代表暂停入场。 */
export const defaultDungeonWindows:PetWinWindow[]=[
 {days:[1,2,3,4,5,6,7],start:'12:00',end:'14:00'},
 {days:[1,2,3,4,5,6,7],start:'20:00',end:'22:00'}
];
const minute=60000,day=1440,week=7*day;
const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Madrid',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const weekdays=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const hhmm=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
const minutes=(value:string)=>Number(value.slice(0,2))*60+Number(value.slice(3));

/** 仅表单显示与保存时验证。不接受重叠或反向区间，相邻区间合法。 */
export function winWindowProblem(rows:readonly PetWinWindow[]){
 if(rows.length>maxWinWindows)return '最多设置 '+maxWinWindows+' 个时段';
 const byDay=Array.from({length:7},()=>[] as PetWinWindow[]);
 for(const [i,row] of rows.entries()){
  const label='时段 '+(i+1)+'：';
  if(!row.days.length||row.days.some(d=>!Number.isInteger(d)||d<1||d>7)||new Set(row.days).size!==row.days.length)return label+'请选择有效且不重复的星期';
  if(!hhmm.test(row.start)||!(hhmm.test(row.end)||row.end==='24:00'))return label+'请填写开始和结束时间';
  if(row.start>=row.end)return label+'结束应晚于开始，跨夜请分两段';
  for(const d of row.days){
   const list=byDay[d-1];
   if(list.some(x=>x.start<row.end&&row.start<x.end))return label+'周'+'一二三四五六日'[d-1]+'与已有时段重叠';
   list.push(row);
  }
 }
 return null;
}
function madridMinute(at:number){
 let weekday=-1,hour=0,min=0;
 for(const part of clock.formatToParts(at)){
  if(part.type==='weekday')weekday=weekdays.indexOf(part.value);
  if(part.type==='hour')hour=Number(part.value);
  if(part.type==='minute')min=Number(part.value);
 }
 return weekday*day+hour*60+min;
}
function includes(rows:readonly PetWinWindow[],local:number){
 const weekday=Math.floor(local/day)+1,time=local%day;
 return rows.some(row=>row.days.includes(weekday)&&minutes(row.start)<=time&&time<minutes(row.end));
}
/** 服务端只按实际开场这一刻判断，不读战报、账本、次数或浏览器时区。 */
export const winWindowOpen=(rows:readonly PetWinWindow[],at:number)=>rows.length>0&&includes(rows,madridMinute(at));

/** 查找下次开闭，不逐分钟轮询。相接的区间在共同端点不改变开闭。
 * 一周内马德里至多换一次时区偏移。若下一端点前有切换，二分定位真实切换分钟，
 * 先判断跳时/回拨本身是否改变状态，再从新的当地时刻继续；春季被整个跳过可等至下周。 */
export function winWindowStatus(rows:readonly PetWinWindow[],at:number):{open:boolean;next:number|null}{
 if(!rows.length)return {open:false,next:null};
 const edges=new Set<number>();
 for(const row of rows)for(const d of row.days)for(const time of [row.start,row.end]){
  const edge=((d-1)*day+minutes(time))%week;
  if(edges.has(edge))edges.delete(edge);else edges.add(edge);
 }
 let cursor=Math.floor(at/minute)*minute,local=madridMinute(cursor);
 const open=includes(rows,local);
 if(!edges.size)return {open,next:null};
 while(cursor<at+minute*week*2){
  let offset=week;
  for(const edge of edges)offset=Math.min(offset,(edge-local+week)%week||week);
  const shifted=(n:number)=>madridMinute(cursor+n*minute)!==(local+n)%week;
  if(shifted(offset)){
   let lo=1;
   while(lo<offset){const mid=Math.floor((lo+offset)/2);if(shifted(mid))offset=mid;else lo=mid+1}
  }
  cursor+=offset*minute;local=madridMinute(cursor);
  if(includes(rows,local)!==open)return {open,next:cursor};
 }
 return {open,next:null};
}
