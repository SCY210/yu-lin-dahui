'use client';
import {useEffect,useRef,useState} from 'react';
import {fieldAt,fieldIds,fields,fieldLean,type FieldId} from '../lib/domain/pet-fields';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {rememberFieldHint,fieldHintSeen} from '../lib/client/feature-tour';
import type {FieldView} from '../lib/domain/pet-field-settings';
import './pet-field.css';

/** 斗法场地（docs/PET_FIELDS.md）的显示：舞台角上的场地牌、开打时的揭晓，以及规则说明里的场地一览。 */
const tierName={plain:'',element:'五行场地',special:'特殊场地',rare:'稀有场地'} as const;

/** 舞台角上的小牌子，点开看效果。平地和旧战报不显示。 */
export function FieldBadge({field,v}:{field?:FieldId;v:number}){
 const id=fieldAt(field,v),[open,setOpen]=useState(false);
 if(id==='plain')return null;
 const f=fields[id];
 return <div className={`pf-badge pf-${id}`}>
  <button type="button" onClick={()=>setOpen(x=>!x)} aria-expanded={open}>场地 · {f.name}</button>
  {open&&<p>{f.note}</p>}
 </div>;
}

/** 开打时揭晓场地，约 2.4 秒后自己收起，点一下也收起。减少动态效果时只停一下。 */
export function FieldReveal({field,v,speed=1,onDone}:{field?:FieldId;v:number;speed?:number;onDone?:()=>void}){
 const id=fieldAt(field,v),[shown,setShown]=useState(id!=="plain"),done=useRef(onDone);
 useEffect(()=>{done.current=onDone},[onDone]);
 useEffect(()=>{
  if(!shown){done.current?.();return}
  const t=setTimeout(()=>setShown(false),2400/Math.max(1,speed));
  return()=>clearTimeout(t);
 },[shown,speed]);
 if(!shown)return null;
 const f=fields[id];
 return <div className={`pf-reveal pf-${id}`} role="status" onClick={()=>setShown(false)}>
  <small>{tierName[f.tier]}</small><b>{f.name}</b><span>{f.note}</span>
 </div>;
}

/** 换宠时每只灵宠旁的小标：在这块场地得利还是吃亏（只看灵宠自己的属性）。 */
export function FieldLean({field,v,elements}:{field?:FieldId;v:number;elements:readonly string[]}){
 const id=fieldAt(field,v),lean=id==='plain'?undefined:fieldLean(id,elements);
 if(!lean)return null;
 return <em className={`pf-lean ${lean}`}>{lean==='good'?'场地得利':'场地吃亏'}</em>;
}

/** 规则说明和教程里的场地一览。权重按宗主当前设置折成出现几率。 */
export function FieldList({weights,off}:{weights?:Partial<Record<FieldId,number>>;off?:boolean}){
 const w=(id:FieldId)=>weights?.[id]??fields[id].weight,total=fieldIds.reduce((n,id)=>n+w(id),0);
 return <div className="pf-list">
  {off&&<p className="pf-off">宗主暂时关掉了场地，现在每场都是平地。</p>}
  <ul>{fieldIds.map(id=>{const f=fields[id],p=total>0?Math.round(w(id)/total*1000)/10:0;
   return <li key={id} className={`pf-${id}`}><b>{f.name}</b>{f.tier!=='plain'&&<small>{tierName[f.tier]}</small>}<span>{f.note}</span><i>{off?'—':p+'%'}</i></li>})}</ul>
 </div>;
}

/** 斗法页顶上的一条：现在场地开没开、固定了哪块，「场地说明」打开一览。第一次看到时多一句提示，看过说明就不再出现。 */
export function FieldStrip({view,accountId}:{view?:FieldView;accountId?:string}){
 const [open,setOpen]=useState(false),[hint,setHint]=useState(()=>!!accountId&&!fieldHintSeen(accountId));
 if(!view)return null;
 const state=view.off?'已关闭，每场都是平地':view.fixed?`固定为「${fields[view.fixed.field].name}」`:'每场开打随机抽一块';
 const read=()=>{setOpen(true);if(accountId){rememberFieldHint(accountId);setHint(false)}};
 return <div className="pf-strip">
  <span><b>斗法场地</b> · {state}</span>
  <button type="button" className="ghost" onClick={read}>场地说明</button>
  {hint&&<small className="pf-hint" role="note">新玩法：每场斗法会随机抽一块场地，帮一些灵宠、坑一些灵宠。点「场地说明」看看。</small>}
  {open&&<Dialog open onOpenChange={x=>{if(!x)setOpen(false)}}><DialogContent className="pf-guide">
   <DialogHeader><DialogTitle>斗法场地说明</DialogTitle>
    <DialogDescription>出征、营救、团体、自己出招、约战和演武练习，每场开打时按下面的几率抽一块场地；约战开打才揭晓。首领战不受场地影响。</DialogDescription></DialogHeader>
   <FieldList weights={view.weights} off={view.off}/>
   {view.fixed&&!view.off&&<p className="pf-off">宗主把场地固定为「{fields[view.fixed.field].name}」，到 {new Date(view.fixed.until).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})} 为止。</p>}
   <ul className="pf-tips">
    <li>五行场地只看招式的属性，普通攻击不吃加成；带几种属性的招更稳。</li>
    <li>约战换宠时，灵宠旁标着「场地得利 / 场地吃亏」。</li>
    <li>战报左上角写着那场的场地，点一下看效果。以前的战报照原来回放。</li>
    <li>演武练习里可以自己选场地先试。</li>
   </ul>
   <div className="pet-actions"><button type="button" className="primary" onClick={()=>setOpen(false)}>知道了</button></div>
  </DialogContent></Dialog>}
 </div>;
}
