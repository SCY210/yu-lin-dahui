import {choice,dt,epoch,type Field} from './form-fields';

export const scheduleDefaults=()=>({sendWhen:'now',scheduleFirst:dt(Math.ceil((Date.now()+15*60_000)/60_000)*60_000),scheduleInterval:1,scheduleUnit:'days',scheduleCount:4});
export const scheduleFields:Field[]=[
 choice('sendWhen','发放方式',[['now','立即发放'],['once','定时一次'],['repeat','按间隔重复']]),
 {key:'scheduleFirst',label:'首次发放时间（马德里）',type:'datetime-local',whenNot:{key:'sendWhen',value:'now'}},
 {...choice('scheduleUnit','重复间隔的单位',[['hours','小时'],['days','天（每 24 小时）']]),when:{key:'sendWhen',value:'repeat'}},
 {key:'scheduleInterval',label:'每隔多少小时或天（最多 30 天）',type:'number',min:1,max:720,step:1,when:{key:'sendWhen',value:'repeat'}},
 {key:'scheduleCount',label:'总次数（含第一次，2 至 24 次）',type:'number',min:2,max:24,step:1,when:{key:'sendWhen',value:'repeat'}},
];
export const scheduleHelp='可立即发出，也可以定时一次或重复。时间按马德里显示，系统每 10 分钟检查一次，计划列表会显示下次检查时间；超过 30 分钟未发出的不补发。重复按实际经过的时间计算，每天等于 24 小时，遇夏令时切换时钟显示可能变化；全部发放须在未来 180 天内。保存定时计划不会现在发放或预扣库存。';
export function scheduleFromForm(v:Record<string,unknown>,fail:(message:string)=>never){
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
