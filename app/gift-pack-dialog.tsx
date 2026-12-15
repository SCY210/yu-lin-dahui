'use client';
import {useRef,type FormEventHandler,type ReactNode} from 'react';
import {BookOpen,ChevronDown,Gift,MessageSquare} from 'lucide-react';
import {DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import type {Field,Form} from './form-fields';
import {revealRecord} from './owner-record';
import './gift-pack-dialog.css';

type Props={
 form:Form;fields:Field[];busy:boolean;submit:FormEventHandler<HTMLFormElement>;
 render:(field:Field)=>ReactNode;change:(values:Record<string,unknown>)=>void;
};

function GiftRules(){
 return <details className="gp-extra" onToggle={revealRecord}>
  <summary><BookOpen size={17} aria-hidden/>发放规则<ChevronDown size={17} aria-hidden/></summary>
  <dl>
   <dt>谁能收到</dt><dd>每位勾选的正式球友收到相同的一份，最多 200 人。对方打开网站时会看到提醒。赏赐不增加道缘。</dd>
   <dt>钱币与道具</dt><dd>默认发羽币，也可选灵兽币。两种币分别入账，不能互换。催灵火、灵果、化形丹、破境丹、回春丹、还魂丹和灵符直接入储物戒，不占宝阁库存。</dd>
   <dt>宝阁宝物</dt><dd>球友免费领取。发放时按每人件数 × 人数扣库存，库存不足则整批不发。已下架的宝物也能选，传音玉简和化名符除外。</dd>
   <dd>实物和虚拟礼品由宗主在「待处理兑换」中发放，道缘礼物直接进储物戒。</dd>
   <dt>定时与重复</dt><dd>按马德里时间安排，所有发放都须在未来 180 天内。保存计划不会立即发放或预扣库存。系统每 10 分钟检查一次，计划列表显示下次检查时间。逾期超过 30 分钟不补发。</dd>
   <dd>重复间隔按实际经过的时间计算。每天为 24 小时，切换夏令时后当地钟点可能改变。</dd>
  </dl>
 </details>;
}

// 移动键盘只缩小 visualViewport 时，保持题签和确认栏在键盘上方，中间单独滚动。
export function watchViewport(form:HTMLFormElement|null){
  const node=form?.parentElement,view=typeof window!=='undefined'&&window.visualViewport;
  if(!node||!view)return;
  let frame=0;
  const fit=()=>{
   cancelAnimationFrame(frame);
   frame=requestAnimationFrame(()=>{
    if(view.scale!==1)return;
    node.style.setProperty('--gp-screen',view.height+'px');
    node.style.setProperty('--gp-center',view.offsetTop+view.height/2+'px');
    node.toggleAttribute('data-low',view.height<330);
    const active=document.activeElement;
    if(active instanceof HTMLElement&&node.contains(active)&&active.matches('input,textarea'))active.scrollIntoView({block:'nearest'});
   });
  };
  fit();view.addEventListener('resize',fit);view.addEventListener('scroll',fit);
  return ()=>{cancelAnimationFrame(frame);view.removeEventListener('resize',fit);view.removeEventListener('scroll',fit)};
}

export default function GiftPackDialog({form,fields,busy,submit,render,change}:Props){
 const origin=useRef<HTMLElement|null>(null);
 const v=form.values,scheduled=v.sendWhen!=='now',repeat=v.sendWhen==='repeat',product=v.form==='product',coins=v.form==='coins';
 const qtyKey=coins?'coins':product?'quantity':'quickens';
 const n=v.playerIds.length,qty=Number(v[qtyKey]),validQty=Number.isInteger(qty)&&qty>=1&&qty<=(coins?100000:99);
 const currency=v.currency==='pet'?'灵兽币':'羽币';
 const total=validQty?(n*qty).toLocaleString('zh-CN')+(coins?' '+currency:' 件'):'';
 const prompt=!n?'请选择球友':n>200?'最多选 200 人':!v.title.trim()?'请填写名称':!validQty?'请检查数量':'';
 // 保留原字段的可见条件、数值范围、名单顺序和全选行为；不在这里生成发放请求。
 const field=(key:string,label?:string)=>{
  const f=fields.find(item=>item.key===key);
  if(f&&key==='form')return render({...f,options:f.options?.map(([value,name])=>[value,value==='coins'?'钱币':name])});
  if(f&&key==='scheduleUnit')return render({...f,label:'单位',options:f.options?.map(([value,name])=>[value,value==='days'?'天':name])});
  return f&&render(label?{...f,label}:f);
 };
 return <DialogContent className="app-dialog om-dialog gp-dialog" onOpenAutoFocus={event=>{
  origin.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
  event.preventDefault();if(event.currentTarget instanceof HTMLElement)event.currentTarget.focus({preventScroll:true});
 }} onCloseAutoFocus={event=>{
  if(origin.current?.isConnected){event.preventDefault();origin.current.focus({preventScroll:true})}
 }}>
  <DialogHeader>
   <DialogTitle><Gift aria-hidden size={21}/>{form.title}</DialogTitle>
   <DialogDescription className="sr-only">{form.description}</DialogDescription>
  </DialogHeader>
  <form ref={watchViewport} onSubmit={submit} aria-busy={busy}>
   <div className="gp-body om-scroll" inert={busy}>
    <div className="gp-main">
     <label><span>赏赐名称<small aria-hidden>{v.title.length}/30</small></span>
      <input type="text" required maxLength={30} aria-label="赏赐名称" placeholder="例如：冬日签到礼" value={v.title} onChange={e=>change({title:e.target.value})}/>
     </label>
     <div className="gp-pair">{field('form')}{field(qtyKey,coins?'每人'+currency:'每人件数')}</div>
     {coins&&fields.some(f=>f.key==='currency')&&<fieldset className="gp-timing gp-currency"><legend className="sr-only">币种</legend>
      <div>{fields.find(f=>f.key==='currency')?.options?.map(([value,name])=>
       <label key={value}><input type="radio" className="sr-only" name="currency" value={value} checked={(v.currency??'coin')===value} onChange={()=>change({currency:value})}/><span>{value==='pet'?'灵兽币':name}</span></label>
      )}</div>
     </fieldset>}
     {field('productId')}
     <p className="gp-note">{coins?(v.currency==='pet'?'存入灵兽币余额，仅限灵兽园使用。':'存入羽币余额，不扣你的羽币。'):product?(scheduled?'发放时扣库存，保存计划不预扣。':'按件数 × 人数扣库存，球友免费领取。'):'直接进储物戒，不扣宝阁库存。'}</p>
    </div>
    {field('playerIds','发给球友')}
    <div className="gp-plan">
     <fieldset className="gp-timing"><legend>发放方式</legend>
      <div>{fields.find(f=>f.key==='sendWhen')?.options?.map(([value,name])=>
       <label key={value}><input type="radio" className="sr-only" name="sendWhen" value={value} checked={v.sendWhen===value} onChange={()=>change({sendWhen:value})}/><span>{name}</span></label>
      )}</div>
     </fieldset>
     {scheduled&&<>
      {field('scheduleFirst',repeat?'首次发放（马德里时间）':'发放时间（马德里）')}
      {repeat&&<div className="gp-repeat">
       {field('scheduleInterval','每隔')}{field('scheduleUnit')}{field('scheduleCount','总次数')}
      </div>}
      <p className="gp-note">{repeat&&'间隔 1 小时至 30 天，共 2–24 次（含首次）。'}180 天内发完，逾期超过 30 分钟不补发。</p>
     </>}
    </div>
    <div className="gp-extras">
      <details className="gp-extra" onToggle={revealRecord}>
       <summary><MessageSquare size={17} aria-hidden/>留言<small>{v.message.trim()?v.message.length+'/60':'可选'}</small><ChevronDown size={17} aria-hidden/></summary>
       <textarea aria-label="留言（可选，最多60字）" rows={2} maxLength={60} placeholder="写给收到赏赐的球友，最多 60 字" value={v.message} onChange={e=>change({message:e.target.value})}/>
      </details>
      <GiftRules/>
    </div>
   </div>
   <div className="gp-foot">
    <div role="status" aria-atomic="true">{prompt||<>{n} 人<span> · {repeat?'每次':'共'} </span><b>{total}</b></>}</div>
    <button type="submit" className="primary" disabled={busy||!!prompt}>{scheduled?(busy?'正在保存…':'保存计划'):(busy?'正在发放…':'确认发放')}</button>
   </div>
  </form>
 </DialogContent>;
}
