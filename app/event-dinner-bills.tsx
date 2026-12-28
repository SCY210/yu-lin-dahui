'use client';
import {Check,Copy,Phone,Plus,ReceiptText} from 'lucide-react';
import {toast} from 'sonner';
import {dinnerBillState,maxDinnerBills} from '../lib/domain/dinner';
import type {DinnerBill,DinnerRelay,Event} from '../lib/domain/types';
import type {SchedulingContext} from './event-scheduling';
import {euro,money} from './form-fields';
import BillPhotos from './bill-photos';

/** 聚餐 AA (docs/DINNER_RELAY.md): whoever paid posts the total, and everyone on the dinner list enters what their own
 * order cost, since people eat different things. */
export default function EventDinnerBills({e,relay,ctx,manager}:{e:Event;relay:DinnerRelay;ctx:SchedulingContext;manager:boolean}){
 const {data,busy,readOnly,open,send,setDanger,name}=ctx,me=data.me.playerId,bills=relay.bills??[];
 const listed=!readOnly&&e.status!=='cancelled'&&relay.entries.some(entry=>entry.playerId===me);
 const amount=(label:string)=>({...money('cents',label),min:0.01,max:10000});
 const billForm=(bill?:DinnerBill)=>open(bill?'修改账单':'发 AA 账单','dinnerBill',{eventId:e.id,...(bill?{billId:bill.id}:{}),cents:bill?.cents??'',note:bill?.note??''},[amount('一共付了多少 · 欧元'),{key:'note',label:'说明（可不填，比如哪家店）'}],undefined,
  bill?'大家填好的金额不变。':'你是付钱的人。发出后会通知接龙的人各填自己那份，填了的人能看到你档案里的电话，方便转给你。小票照片发出后再加。');
 const shareForm=(bill:DinnerBill,cents?:number)=>open('填我那份','dinnerShare',{eventId:e.id,billId:bill.id,cents:cents??''},[amount('我那份多少钱 · 欧元（带的朋友一起算）')],undefined,`${name(bill.playerId)} 付了 ${euro(bill.cents)}。按自己点的填，填错可以再改。`);
 const remove=(bill:DinnerBill)=>setDanger({action:'dinnerBillRemove',payload:{eventId:e.id,billId:bill.id},title:'删除 AA 账单',description:`${name(bill.playerId)} 付的 ${euro(bill.cents)}，已有 ${bill.shares.length} 人填了金额。照片一起删，删除后不能恢复。`,reason:'删除 AA 账单'});
 const copyPhone=async(phone:string)=>{try{await navigator.clipboard.writeText(phone);toast.success('已复制电话号码')}catch{toast.error('复制失败')}};
 if(!bills.length&&!listed)return null;
 return <div className="dinner-bills">
  {bills.length>0&&<h4><ReceiptText size={16} aria-hidden="true"/>AA 账单</h4>}
  {bills.map(bill=>{
   const {left,waiting}=dinnerBillState(relay,bill),mine=bill.shares.find(share=>share.playerId===me),payer=bill.playerId===me;
   const phone=String(data.players.find(p=>p.id===bill.playerId)?.profile?.phone??'').trim();
   return <section className="dinner-bill" id={'dinner-bill-'+bill.id} key={bill.id} aria-label={`${name(bill.playerId)} 付的账单`}>
    <header><div><strong>{payer?'我付的':name(bill.playerId)+' 付的'}</strong>{bill.note&&<small>{bill.note}</small>}</div><b>{euro(bill.cents)}</b></header>
    <p className={'dinner-left'+(left===0?' is-even':left<0?' is-over':'')} role="status">{left===0?<><Check size={14} aria-hidden="true"/>金额对上了</>:left>0?<>还差 {euro(left)} 没人填</>:<>比账单多填了 {euro(-left)}</>}</p>
    <BillPhotos eventId={e.id} billId={bill.id} canAdd={listed} ctx={ctx}/>
    {bill.shares.length>0&&<ul>{bill.shares.map(share=>{const own=share.playerId===me,isPayer=share.playerId===bill.playerId,can=!readOnly&&!isPayer&&(own||payer);return <li key={share.playerId}>
     <strong>{own?'我':name(share.playerId)}</strong><b>{euro(share.cents)}</b>
     <span className={'dinner-paid'+(share.paid?' is-paid':'')}>{isPayer?'自己那份':share.paid?'已转':'待转'}</span>
     {can&&<button type="button" className="ghost" disabled={busy} onClick={()=>send('dinnerSharePaid',{eventId:e.id,billId:bill.id,playerId:share.playerId,paid:!share.paid})}>{share.paid?'撤销':payer?'已收到':'我转了'}</button>}
    </li>})}</ul>}
    {waiting.length>0&&<p className="hint">还没填：{waiting.map(id=>id===me?'我':name(id)).join('、')}</p>}
    {mine&&!payer&&!mine.paid&&<p className="dinner-phone">{phone?<><Phone size={14} aria-hidden="true"/><span>{name(bill.playerId)} 的电话 <b>{phone}</b></span><button type="button" className="ghost" onClick={()=>void copyPhone(phone)}><Copy size={14} aria-hidden="true"/>复制</button></>:<span className="hint">{name(bill.playerId)} 还没填电话</span>}</p>}
    {!readOnly&&(listed||payer||manager)&&<div className="dinner-bill-actions">
     {listed&&<button type="button" className={mine?'secondary':'primary'} disabled={busy} onClick={()=>shareForm(bill,mine?.cents)}>{mine?'改我那份':'填我那份'}</button>}
     {mine&&<button type="button" className="ghost" disabled={busy} onClick={()=>send('dinnerShare',{eventId:e.id,billId:bill.id,cents:null})}>清掉</button>}
     {payer&&<button type="button" className="ghost" disabled={busy} onClick={()=>billForm(bill)}>改账单</button>}
     {(payer||manager)&&<button type="button" className="ghost danger" disabled={busy} onClick={()=>remove(bill)}>删账单</button>}
    </div>}
   </section>;
  })}
  {listed&&bills.length<maxDinnerBills&&<button type="button" className="secondary full dinner-bill-add" disabled={busy} onClick={()=>billForm()}><Plus size={16} aria-hidden="true"/>{bills.length?'我也付了钱，再发一份':'我付的钱，发 AA 账单'}</button>}
 </div>;
}
