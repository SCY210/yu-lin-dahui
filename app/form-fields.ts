import type {ReactNode} from 'react';
import {madridDateTime,madridEpoch} from '../lib/time-planning';
const dateFormats=new Map<string,Intl.DateTimeFormat>();
const defaultDateOptions: Intl.DateTimeFormatOptions={month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'};
const currencyFormat=new Intl.NumberFormat('zh-CN',{style:'currency',currency:'EUR'});
/** Reuse ICU formatters across rows and refreshes; keep uncommon option combinations bounded. */
export function fmt(t:number,opts:Intl.DateTimeFormatOptions=defaultDateOptions){
 const options={timeZone:'Europe/Madrid',...opts};
 const key=JSON.stringify(Object.entries(options).filter(([,value])=>value!==undefined).sort(([a],[b])=>a.localeCompare(b)));
 let format=dateFormats.get(key);
 if(!format){
  format=new Intl.DateTimeFormat('zh-CN',options);
  if(dateFormats.size>=32)dateFormats.delete(dateFormats.keys().next().value!);
  dateFormats.set(key,format);
 }
 return format.format(t);
}
export const hm=(t:number)=>fmt(t,{hour:'2-digit',minute:'2-digit'});
export const euro=(c:number)=>currencyFormat.format(c/100);
export const dt=madridDateTime;
export const epoch=madridEpoch;
export const labels:any={draft:'草稿',open:'报名中',locked:'报名锁定',live:'进行中',ended:'已结束',cancelled:'已取消',waitlist:'候补',confirmed:'正式',ready:'可上场',paused:'暂时休息',left:'已离场',published:'已发布',playing:'比赛中',complete:'已完成',forfeit:'弃权'};
export const modes=[['interval','按时段分摊'],['duration','按全程参加时长'],['equal','等额分摊']];
/** A time slider (type `signup-range`): `start`–`end` in `step`s; `full` stretches are drawn as full. */
export type RangeSpec={start:number;end:number;step:number;full?:{start:number;end:number}[]};
export type Field={key:string;label:string;type?:string;
 /** 复合表单控件只接收当前字段值和本字段的更新函数，主界面不必加载具体功能。 */
 control?:(value:unknown,change:(value:unknown)=>void)=>ReactNode;invalid?:(value:unknown)=>boolean;/** signup-range: the slider for these values; `key` holds the start and `endKey` the end, both epochs. */range?(values:Record<string,unknown>):RangeSpec|undefined;endKey?:string;/** Draws attention to a field that still needs an answer. */highlight?:boolean;options?:string[][];optional?:boolean;required?:boolean;when?:{key:string;value:string};/** Hidden while that field has this value (or any of these values). */whenNot?:{key:string;value:string|string[]};requiredWhen?:{key:string;value:string};/** checklist: offers 全选 and 清空 and counts the chosen. */selectAll?:boolean;/** checklist: the value keeps the order the choices were ticked in, each ticked one numbered (团体斗法的出场顺序). */ordered?:boolean;/** checklist or select: each choice drawn as a card with this inside (e.g. a 灵宠's picture); a select becomes a list of them, one picked. */optionView?:(value:string)=>ReactNode;step?:number|'any';min?:number;max?:number};
export type Form={activityStart?:string;title:string;description?:string;action:string;values:any;fields:Field[];convert?:(v:any)=>any};
export const text=(key:string,label:string):Field=>({key,label});
export const timed=(key:string,label:string,optional=false):Field=>({key,label,type:'datetime-local',optional});
export const halfTimed=(key:string,label:string,optional=false):Field=>({key,label,type:'half-hour',optional});
export const number=(key:string,label:string):Field=>({key,label,type:'number'});
export const money=(key:string,label:string):Field=>({key,label,type:'money'});
export const choice=(key:string,label:string,options:string[][]):Field=>({key,label,type:'select',options});
export const why:Field={key:'reason',label:'原因 / 备注'};

/** Resolve visibility and conditional required fields without changing other forms. */
export function visibleFormFields(fields:Field[],values:Record<string,unknown>):Field[]{
 return fields.filter(f=>f.key!=='reason'&&(!f.when||values[f.when.key]===f.when.value)&&(!f.whenNot||!([] as unknown[]).concat(f.whenNot.value).includes(values[f.whenNot.key]))).map(f=>f.requiredWhen&&values[f.requiredWhen.key]===f.requiredWhen.value?{...f,optional:false,required:true}:f);
}
