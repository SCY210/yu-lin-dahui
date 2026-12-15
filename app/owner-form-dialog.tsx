'use client';
import {useRef,useState,type FormEventHandler,type ReactNode} from 'react';
import {ArrowUpCircle,BookOpen,CalendarClock,ChevronDown,Coins,Crown,Egg,Gift,HeartPulse,Map,Megaphone,Package,RotateCcw,ShieldBan,SlidersHorizontal,Store,Swords,Trophy,WandSparkles,Waves,type LucideIcon} from 'lucide-react';
import {DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import type {Field,Form} from './form-fields';
import {revealRecord} from './owner-record';
import {watchViewport} from './gift-pack-dialog';
import './gift-pack-dialog.css';
import './owner-form-dialog.css';

/** 宗主工具里打开的表单（宗主 2026-12-15：都改成「发放宗门赏赐」的样式）。只换外观，字段、校验和提交内容不变。 */
const icons:Record<string,LucideIcon>={
 petReviveAll:HeartPulse,petRevivePlayer:HeartPulse,petHealGrant:HeartPulse,petBattleReset:RotateCcw,petOwnerBoost:ArrowUpCircle,
 petPotionPrice:Coins,petBattleBan:ShieldBan,petBattleLimits:SlidersHorizontal,petFields:Map,petDungeonHours:CalendarClock,
 petBattleRewards:Trophy,petBotRewards:Trophy,petWeeklyReward:Trophy,petTarnRewards:Waves,petTarnExchange:Waves,petGift:Egg,petGiftRevoke:Egg,
 petSkillDesign:WandSparkles,petRaidStart:Swords,petRaidEdit:Swords,petCupStart:Crown,petCupEdit:Crown,petCupStop:Crown,
 treasureGrant:Coins,treasureStreakReward:Trophy,treasureRedPacket:Gift,treasureLottery:Gift,treasureScheduleControl:CalendarClock,
 treasureProduct:Store,treasureOrder:Package,treasureHornRemove:Megaphone,
};
export const isOwnerForm=(action:string|undefined)=>!!action&&Object.hasOwn(icons,action);
// 会马上改动别人资产或资格的操作，说明默认展开，不让宗主漏看后果。
const warnings=new Set(['petReviveAll','petBattleReset','petGiftRevoke','petBattleBan','petRaidStart','petCupStart','petCupStop','treasureOrder','treasureHornRemove','treasureScheduleControl']);

type Props={
 form:Form;fields:Field[];busy:boolean;submit:FormEventHandler<HTMLFormElement>;
 render:(field:Field)=>ReactNode;change:(values:Record<string,unknown>)=>void;
};
const same=(a:unknown,b:unknown)=>JSON.stringify(a??'')===JSON.stringify(b??'');

export default function OwnerFormDialog({form,fields,busy,submit,render,change}:Props){
 const origin=useRef<HTMLElement|null>(null);
 const [initial]=useState(()=>JSON.parse(JSON.stringify(form.values??{})) as Record<string,unknown>);
 const Icon=icons[form.action]??Crown,v=form.values as Record<string,unknown>;
 // 两三个短选项的下拉改成和「发放方式」一样的分段按钮，其余控件沿用通用表单。
 const field=(f:Field)=>{
  const options=f.options??[];
  if(f.type==='select'&&!f.optionView&&options.length>=2&&options.length<=3&&options.every(([value,name])=>value!==''&&name.length<=6)){
   return <fieldset className="gp-timing" key={f.key} data-count={options.length}><legend>{f.label}</legend>
    <div>{options.map(([value,name])=><label key={value}>
     <input type="radio" className="sr-only" name={'of-'+f.key} value={value} checked={String(v[f.key]??'')===value} onChange={()=>change({[f.key]:value})}/><span>{name}</span>
    </label>)}</div>
   </fieldset>;
  }
  return render(f);
 };
 const main=fields.filter(f=>!f.optional),extra=fields.filter(f=>f.optional);
 const invalid=fields.some(f=>f.invalid?.(v[f.key])||(f.type==='venue'&&!v[f.key]));
 const changed=fields.filter(f=>!same(v[f.key],initial[f.key])).length;
 const prompt=invalid?'请检查填写':changed?`已改 ${changed} 项`:fields.length?'':'确认后马上生效';
 const note=form.description?.trim();
 return <DialogContent className="app-dialog om-dialog gp-dialog of-dialog" onOpenAutoFocus={event=>{
  origin.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
  event.preventDefault();if(event.currentTarget instanceof HTMLElement)event.currentTarget.focus({preventScroll:true});
 }} onCloseAutoFocus={event=>{
  if(origin.current?.isConnected){event.preventDefault();origin.current.focus({preventScroll:true})}
 }}>
  <DialogHeader>
   <DialogTitle><Icon aria-hidden size={21}/>{form.title}</DialogTitle>
   <DialogDescription className="sr-only">{note||form.title}</DialogDescription>
  </DialogHeader>
  <form ref={watchViewport} onSubmit={submit} aria-busy={busy}>
   <div className="gp-body om-scroll" inert={busy}>
    {!fields.length&&note&&<p className="of-lead">{note}</p>}
    {main.length>0&&<div className="gp-main">{main.map(field)}</div>}
    {(extra.length>0||(fields.length>0&&note))&&<div className="gp-extras">
     {extra.length>0&&<details className="gp-extra" onToggle={revealRecord}>
      <summary><SlidersHorizontal size={17} aria-hidden/>更多选项<small>可选</small><ChevronDown size={17} aria-hidden/></summary>
      <div className="gp-main">{extra.map(field)}</div>
     </details>}
     {fields.length>0&&note&&<details className="gp-extra" open={warnings.has(form.action)} onToggle={revealRecord}>
      <summary><BookOpen size={17} aria-hidden/>说明<ChevronDown size={17} aria-hidden/></summary>
      <p className="of-note">{note}</p>
     </details>}
    </div>}
   </div>
   <div className="gp-foot">
    <div role="status" aria-atomic="true">{prompt}</div>
    <button type="submit" className="primary" disabled={busy||invalid}>{busy?'正在保存…':'确认保存'}</button>
   </div>
  </form>
 </DialogContent>;
}
