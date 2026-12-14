import {randomPacketMaxPerDay,randomPacketRules,randomPacketWeekdays} from '../lib/domain/reward-random-window';
import {choice,dt,epoch,type Field} from './form-fields';

export const scheduleDefaults=()=>({sendWhen:'now',scheduleFirst:dt(Math.ceil((Date.now()+15*60_000)/60_000)*60_000),scheduleInterval:1,scheduleUnit:'days',scheduleCount:4});
export const scheduleFields:Field[]=[
 choice('sendWhen','发放方式',[['now','立即发放'],['once','定时一次'],['repeat','按间隔重复']]),
 {key:'scheduleFirst',label:'首次发放时间（马德里）',type:'datetime-local',whenNot:{key:'sendWhen',value:['now','random']}},
 {...choice('scheduleUnit','重复间隔的单位',[['hours','小时'],['days','天（每 24 小时）']]),when:{key:'sendWhen',value:'repeat'}},
 {key:'scheduleInterval',label:'每隔多少小时或天（最多 30 天）',type:'number',min:1,max:720,step:1,when:{key:'sendWhen',value:'repeat'}},
 {key:'scheduleCount',label:'总次数（含第一次，2 至 24 次）',type:'number',min:2,max:24,step:1,when:{key:'sendWhen',value:'repeat'}},
];
export const randomPacketDefaults=()=>({randomStart:'18:00',randomEnd:'22:00',randomPerDay:1,randomDays:['1','2','3','4','5','6','7']});
const whenRandom={key:'sendWhen',value:'random'};
export const redPacketScheduleFields:Field[]=[
 {...scheduleFields[0],options:[...scheduleFields[0].options!,['random','每日随机时间']]},
 ...scheduleFields.slice(1),
 {key:'randomDays',label:'哪些星期几发红包',type:'checklist',options:randomPacketWeekdays.map((day,i)=>[String(i+1),day]),when:whenRandom},
 {key:'randomStart',label:'最早发放时间（马德里）',type:'time',step:60,when:whenRandom},
 {key:'randomEnd',label:'最晚时限（马德里；到点就停止）',type:'time',step:60,when:whenRandom},
 {key:'randomPerDay',label:'当天发几个红包（1 至 6 个；每个按上方金额和份数）',type:'number',min:1,max:randomPacketMaxPerDay,step:1,when:whenRandom},
];
export const randomPacketHelp='「每日随机时间」从明天起逢所选星期运行，直到取消。每天在马德里同日时段内提前抽不重复的 10 分钟时点；错过该时点或过了最晚时限就不补发。夏令时缺失的时点不安排，重复出现的同一钟点也只会发一次。最多保留 2 个每日随机计划（包括暂停）；修改请先取消旧计划，再新建。';
export const scheduleHelp='可立即发出，也可以定时一次或重复。时间按马德里显示，系统每 10 分钟检查一次，计划列表会显示下次检查时间；定时一次或按间隔重复超过 30 分钟未发出的不补发。重复按实际经过的时间计算，每天等于 24 小时，遇夏令时切换时钟显示可能变化；定时一次或按间隔重复须在未来 180 天内。保存定时计划不会现在发放或预扣库存。';
export function scheduleFromForm(v:Record<string,unknown>,fail:(message:string)=>never,packet=false){
 if(packet&&v.sendWhen==='random'){
  const clock=(input:unknown)=>{
   const m=String(input??'').match(/^([01]\d|2[0-3]):([0-5]\d)$/);
   return m?Number(m[1])*60+Number(m[2]):NaN;
  };
  if(!Array.isArray(v.randomDays)||!v.randomDays.length)return fail('至少选择一个重复日');
  const start=clock(v.randomStart),end=clock(v.randomEnd);
  if(!Number.isFinite(start)||!Number.isFinite(end))return fail('请选择有效的马德里开始和结束时间');
  const result=randomPacketRules.safeParse({days:v.randomDays.map(Number),perDay:Number(v.randomPerDay),start,end});
  if(!result.success)return fail(result.error.issues[0]?.message||'请检查每天次数和时段');
  return {schedule:{random:result.data}};
 }
 if(v.sendWhen!=='once'&&v.sendWhen!=='repeat')return {};
 let firstAt:number;
 const wall=String(v.scheduleFirst??'');
 try{firstAt=epoch(wall)}catch{return fail('请选择有效的马德里发放时间')}
 if(dt(firstAt-3_600_000)===wall||dt(firstAt+3_600_000)===wall)return fail('这个马德里时间在夏令时切换时重复出现，请另选一个明确的时间');
 if(firstAt<=Date.now())return fail('请选择未来的首次发放时间');
 if(v.sendWhen==='once')return {schedule:{firstAt}};
 const hours=Number(v.scheduleInterval)*(v.scheduleUnit==='days'?24:1),count=Number(v.scheduleCount);
 if(!Number.isInteger(hours)||hours<1||hours>720)return fail('重复间隔须为 1 小时至 30 天');
 if(!Number.isInteger(count)||count<2||count>24)return fail('重复计划须设置 2 至 24 次（含第一次）');
 if(firstAt+hours*3_600_000*(count-1)>Date.now()+180*86_400_000)return fail('最后一次发放不能超过未来 180 天');
 return {schedule:{firstAt,repeat:{hours,count}}};
}
