'use client';
import {Plus,X} from 'lucide-react';
import AppSelect from './app-select';
import HalfHourDateTime from './half-hour-date-time';
import CourtParts from './court-parts';
import {fitParts,fromParts,rowParts,type CourtRow} from './court-parts-model';
import './court-bookings-field.css';
export type {CourtRow};

/** Courts of a new activity. A court booked by members in turn stays one court with several parts; two courts at the
 * same time are separate courts. A part without a booker is 待认领 until the member who booked it claims it. */
export default function CourtBookingsField({rows,members,onChange}:{rows:CourtRow[];members:string[][];onChange:(rows:CourtRow[])=>void}){
 const set=(index:number,patch:Partial<CourtRow>)=>onChange(rows.map((row,i)=>{
  if(i!==index)return row;const next={...row,...patch};
  // 预先接龙: whoever is chosen as the booker of the whole court is signed up for it too; they can be taken off again.
  if(next.presign&&patch.advancedBy&&patch.advancedBy!==row.advancedBy&&!next.handovers?.length&&!next.presign.includes(patch.advancedBy))next.presign=[...next.presign,patch.advancedBy];
  // Moving the court's start or end keeps only the parts that still fit.
  return {...next,...fromParts(fitParts(next.start,next.end,rowParts(next)))};
 }));
 // Another court at the same time as the first one, numbered after the courts already listed.
 const add=()=>{const first=rows[0],numbers=rows.map(r=>Number(/^(\d+)号场$/.exec(r.name.trim())?.[1]??0));onChange([...rows,{name:(Math.max(0,...numbers)+1)+'号场',start:first.start,end:first.end,advancedBy:'',handovers:[],...(first.presign?{presign:[]}:{})}])};
 return <div className="court-bookings">
  {rows.map((row,i)=><fieldset className="court-booking" key={i}>
   <legend>场地 {i+1}</legend>
   <label><span>场地名称</span><input value={row.name} required maxLength={150} onChange={ev=>set(i,{name:ev.target.value})}/></label>
   <div className="court-booking-times">
    <div><span>开始</span><HalfHourDateTime value={row.start} label={'场地 '+(i+1)+' 开始'} onChange={start=>set(i,{start})}/></div>
    <div><span>结束</span><HalfHourDateTime value={row.end} label={'场地 '+(i+1)+' 结束'} onChange={end=>set(i,{end})}/></div>
   </div>
   <CourtParts start={row.start} end={row.end} parts={rowParts(row)} members={members} label={'场地 '+(i+1)} onChange={parts=>set(i,fromParts(parts))}/>
   {row.presign&&<Presign label={'场地 '+(i+1)} chosen={row.presign} members={members} onChange={presign=>set(i,{presign})}/>}
   {rows.length>1&&<div className="actions"><button type="button" className="ghost danger" onClick={()=>onChange(rows.filter((_,j)=>j!==i))}>删除这片场地</button></div>}
  </fieldset>)}
  <button type="button" className="secondary" onClick={add}><Plus size={16} aria-hidden="true"/> 添加另一片场地</button>
  <small className="hint">约场人默认是“待认领”：创建后，实际约场的球友在活动页认领自己约的时间。已经知道是谁约的，也可以直接选。知道一片场地由几个人分时段约的，可以先分段（默认每段 2 小时），再在时间条上拖动或轻点调整分界（按整点，每段至少 1 小时）。同时约了几片场地，用“添加另一片场地”。活动结束后，每段的场费从大家的分摊里还给约那一段的人；还有待认领的时段时不能确认分摊。{rows.some(r=>r.presign)&&'「预先接龙」里的人在活动创建时就接上这片场地的时间，超出人数上限的进入候补；选了约场人会自动加进去，不打可以移除。'}</small>
 </div>;
}

/** 预先接龙 (docs/court-signup.md): players the organiser signs up for this court's time as the activity is created,
 * in this order; past the court's limit they wait on its list as usual. */
function Presign({label,chosen,members,onChange}:{label:string;chosen:string[];members:string[][];onChange:(ids:string[])=>void}){
 const name=(id:string)=>members.find(m=>m[0]===id)?.[1]??id,left=members.filter(m=>m[0]&&!chosen.includes(m[0]));
 return <div className="court-presign"><span>预先接龙（可选）</span>
  {chosen.length>0&&<div className="court-presign-list">{chosen.map((id,i)=><span className="court-presign-chip" key={id}><b>{i+1}</b>{name(id)}<button type="button" aria-label={'从'+label+'预先接龙移除'+name(id)} onClick={()=>onChange(chosen.filter(x=>x!==id))}><X size={13} aria-hidden="true"/></button></span>)}</div>}
  {left.length>0&&<AppSelect aria-label={label+'预先接龙加人'} value="" searchable onChange={event=>{const id=event.target.value;if(id)onChange([...chosen,id])}}><option value="">＋ 帮谁先接上</option>{left.map(([id,n])=><option key={id} value={id}>{n}</option>)}</AppSelect>}
 </div>;
}
