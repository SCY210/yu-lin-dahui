'use client';
import type {FormEventHandler} from 'react';
import GiftPackDialog from './gift-pack-dialog';
import OwnerFormDialog,{isOwnerForm} from './owner-form-dialog';
import AppSelect from './app-select';
import VenueField from './venue-field';
import Disclosure from './disclosure';
import HalfHourDateTime from './half-hour-date-time';
import PriceStepper from './price-stepper';
import CourtBookingsField,{type CourtRow} from './court-bookings-field';
import CourtParts from './court-parts';
import SignupRange from './signup-range';
import {madridDateTime,madridEpoch,shiftActivityTimes} from '../lib/time-planning';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {Checkbox} from '@/components/ui/checkbox';
import {AlertDialog,AlertDialogContent,AlertDialogHeader,AlertDialogTitle,AlertDialogDescription,AlertDialogFooter,AlertDialogCancel,AlertDialogAction} from '@/components/ui/alert-dialog';
import {type Field,type Form,visibleFormFields} from './form-fields';
import './form-checklist.css';
export * from './form-fields';
export function Pick<T extends string>({value,onChange,options,label='选择项目'}:{value?:T|null;onChange:(value:T)=>void;options:readonly (readonly string[])[];label?:string}){return <AppSelect aria-label={label} className="pick" value={value==null?'':String(value)} onChange={event=>{const v=event.target.value;if(options.some(([id])=>String(id)===v))onChange(v as T)}}>{options.map(([v,l])=><option key={v} value={v}>{l}</option>)}</AppSelect>}
export function Forms({form,setForm,busy,action,danger,setDanger}:any){
 const fields:Field[]=visibleFormFields(form?.fields??[],form?.values??{});
 // Fields can emit multiple updates during one render (including native control
 // synchronization). Merge into the latest state instead of restoring old values.
 const updateValues=(values:Record<string,unknown>)=>setForm((current:Form|null)=>{
  if(!current)return current;
  if(current.action!=='event')return {...current,values:{...current.values,...values}};
  let activityStart=current.activityStart??current.values.start;
  const next=shiftActivityTimes(current.values,values,activityStart);
  // A single court slot follows the activity end it was created with.
  const rows=next.courts as CourtRow[]|undefined;
  if(typeof values.end==='string'&&!('courts' in values)&&rows?.length===1&&rows[0].end===current.values.end)next.courts=[{...rows[0],end:values.end}];
  try{if(typeof next.start==='string'){madridEpoch(next.start);activityStart=next.start}}catch{/* Keep the last valid start while the date is cleared. */}
  return {...current,values:next,activityStart};
 });
 // checklist: several choices at once, its value the chosen option values in the options' order (e.g. 加位 adds).
 // optionView: the choices drawn as cards (a 灵宠's picture and name), a select then picks one of them.
 const renderField=(f:Field)=>f.control?<div className="form-field-group" key={f.key}><span>{f.label}</span>{f.control(form.values[f.key],value=>updateValues({[f.key]:value}))}</div>
  :f.type==='select'&&f.optionView?<fieldset className="form-checklist form-picks" key={f.key}><legend>{f.label}</legend>{(f.options??[]).map(([value])=><label key={value}><input type="radio" name={'pick-'+f.key} checked={form.values[f.key]===value} onChange={()=>updateValues({[f.key]:value})}/>{f.optionView!(value)}</label>)}</fieldset>
  :f.type==='checklist'?<fieldset className={'form-checklist'+(f.optionView?' form-picks':'')} key={f.key}><legend>{f.label}</legend>{f.selectAll&&(f.options??[]).length>0&&(()=>{const chosen:string[]=Array.isArray(form.values[f.key])?form.values[f.key]:[];return <div className="form-checklist-tools"><span>已选 {chosen.length} / {(f.options??[]).length} 人</span><button type="button" className="ghost" onClick={()=>updateValues({[f.key]:(f.options??[]).map(o=>o[0])})}>全选</button><button type="button" className="ghost" disabled={!chosen.length} onClick={()=>updateValues({[f.key]:[]})}>清空</button></div>})()}{(f.options??[]).length?(f.options??[]).map(([value,label])=>{const chosen:string[]=Array.isArray(form.values[f.key])?form.values[f.key]:[];const at=f.ordered?chosen.indexOf(value):-1;return <label key={value}><input type="checkbox" checked={chosen.includes(value)} onChange={event=>{const next=event.target.checked?[...chosen.filter(x=>x!==value),value]:chosen.filter(x=>x!==value);updateValues({[f.key]:f.ordered?next:(f.options??[]).map(o=>o[0]).filter(v=>next.includes(v))})}}/>{f.optionView?f.optionView(value):<span>{label}</span>}{at>=0&&<b className="form-order" aria-label={`第 ${at+1} 个`}>{at+1}</b>}</label>}):<p className="muted">没有可选的球友</p>}</fieldset>:f.type==='court-bookings'?<div className="form-field-group" key={f.key}><span>{f.label}</span><CourtBookingsField rows={form.values[f.key]} members={f.options??[]} onChange={rows=>updateValues({[f.key]:rows})}/></div>:f.type==='signup-range'?(()=>{const spec=f.range?.(form.values);return spec?<div className="form-field-group" key={f.key}><span>{f.label}</span><SignupRange spec={spec} arrival={form.values[f.key]} departure={form.values[f.endKey??'']} label={f.label} onChange={(a,z)=>updateValues({[f.key]:a,[f.endKey??f.key+'End']:z})}/></div>:null})():f.type==='court-parts'?<div className="form-field-group" key={f.key}><span>{f.label}</span><CourtParts start={form.values.start} end={form.values.end} parts={form.values[f.key]} members={f.options??[]} label={f.label} onChange={parts=>updateValues({[f.key]:parts})}/></div>:<label key={f.key} className={f.highlight?'field-highlight':undefined}>
 {f.type==='checkbox'?<span className="check-label"><Checkbox checked={form.values[f.key]} onCheckedChange={v=>updateValues({[f.key]:v===true})}/>{f.label}</span>:<><span>{f.label}</span>
 {f.type==='textarea'?<textarea rows={4} maxLength={2000} required={f.required??false} value={form.values[f.key]??''} onChange={ev=>updateValues({[f.key]:ev.target.value})}/>:f.type==='price-stepper'?<PriceStepper value={form.values[f.key]} label={f.label} step={typeof f.step==='number'?f.step:undefined} min={f.min} max={f.max} onChange={value=>updateValues({[f.key]:value})}/>:f.type==='half-hour'?<HalfHourDateTime value={form.values[f.key]??''} label={f.label} optional={f.optional} onChange={value=>updateValues({[f.key]:value})}/>:f.type==='venue'?<VenueField value={form.values[f.key]??''} address={form.values.address??''} mapUrl={form.values[f.key]===form.values.navigationVenue?form.values.navigationUrl:undefined} onChange={(venue,address)=>updateValues({[f.key]:venue,address})}/>:f.type==='select'?<AppSelect aria-label={f.label} className="pick native-form-select" value={form.values[f.key]??''} required={!f.optional} onChange={ev=>updateValues({[f.key]:ev.target.value})}>{!form.values[f.key]&&<option value="" disabled>请选择{f.label}</option>}{f.options?.map(([value,label])=><option key={value} value={value}>{label}</option>)}</AppSelect>:<input type={f.type==='money'?'number':f.type??'text'} required={!f.optional&&!['note','address','title'].includes(f.key)} step={f.type==='money'?'0.01':f.type==='number'?(f.step??1):undefined} min={f.min} max={f.max} value={f.type==='money'?(form.values[f.key]===''||form.values[f.key]==null?'':form.values[f.key]/100):form.values[f.key]??''} onChange={ev=>{const v=ev.target.value;updateValues({[f.key]:f.type==='money'?(v===''?'':Math.round(Number(v)*100)):f.type==='number'?(v===''?'':Number(v)):v})}}/>}
 </>}</label>;
 const submit:FormEventHandler<HTMLFormElement>=async ev=>{ev.preventDefault();try{const values={...form.values,reason:form.values.reason?.trim()||form.title};await action(form.action,form.convert?form.convert(values):values)}catch{}};
 return <><Dialog open={!!form} historyCloseBlocked={busy} onOpenChange={v=>{if(!v&&!busy)setForm(null)}}>
 {form?.action==='treasureGiftPack'?<GiftPackDialog form={form} fields={fields} busy={busy} submit={submit} render={renderField} change={updateValues}/>:isOwnerForm(form?.action)?<OwnerFormDialog key={form.action+'|'+form.title} form={form} fields={fields} busy={busy} submit={submit} render={renderField} change={updateValues}/>:<DialogContent className="app-dialog"><DialogHeader><DialogTitle>{form?.title}</DialogTitle><DialogDescription>{form?.description??'保存到群组共享记录。时间统一为马德里时间。'}</DialogDescription></DialogHeader>
 {form&&<form onSubmit={submit}>
 <div className="form-fields">{fields.filter((f:Field)=>!f.optional).map(renderField)}</div>{fields.some((f:Field)=>f.optional)&&<Disclosure label="更多资料与选项（可选）"><div className="form-fields">{fields.filter((f:Field)=>f.optional).map(renderField)}</div></Disclosure>}<button className="primary full" type="submit" disabled={busy||fields.some((f:Field)=>f.invalid?.(form.values[f.key])||(f.type==='venue'&&!form.values[f.key]))}>{busy?'正在保存…':'确认保存'}</button></form>}
 </DialogContent>}</Dialog><AlertDialog open={!!danger} onOpenChange={v=>{if(!v)setDanger(null)}}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{danger?.title}</AlertDialogTitle><AlertDialogDescription>{danger?.description}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>返回</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={()=>{void action(danger.action,{...danger.payload,reason:danger.reason?.trim()||danger.title}).catch(()=>{});setDanger(null)}}>{danger?.action==='deleteEvent'?'确认删除':danger?.action==='restoreEvent'?'确认恢复':'确认'}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog></>;
}
