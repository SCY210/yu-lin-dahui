'use client';
import {useEffect,useState,type RefObject} from 'react';
import {Clock,ReceiptText,Utensils} from 'lucide-react';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {currentDinnerNotice,readDinnerNotices,sameDinnerSubject,type DinnerNotice} from '../lib/client/dinner-notices';
import {notificationRequest} from '../lib/client/push-notifications';
import type {Event} from '../lib/domain/types';
import {useOtherInteractiveDialog} from './automatic-modal';
import {euro,fmt} from './form-fields';
import './dinner-alert.css';

type Props={
 accountId:string;playerId:string;events:Event[];
 /** Changes with the dinners on the page (dinnerSignature): the notices are read again. */
 signature:string;
 /** When the viewer last followed a link to each activity's dinner: what came before it needs no popup. */
 visits:RefObject<Map<string,number>>;
 blocked:boolean;name:(id:string)=>string;onOpen:(eventId:string)=>void;
};
/** 赛后聚餐 notices as a popup (docs/DINNER_RELAY.md): the place is settled or moved, or someone posted an AA bill. Each
 * shows once per member, on whichever device comes first: closing it marks the notice read. Waits behind other popups. */
export default function DinnerAlert({accountId,playerId,events,signature,visits,blocked,name,onOpen}:Props){
 const [{notices,at},setRead]=useState<{notices:DinnerNotice[];at:number}>({notices:[],at:0}),[done,setDone]=useState<string[]>([]),[showing,setShowing]=useState<string|null>(null);
 const other=useOtherInteractiveDialog();
 useEffect(()=>{
  let current=true;
  const read=()=>{
   if(document.visibilityState!=='visible')return;
   readDinnerNotices(accountId).then(list=>{
    if(!current)return;
    const seen=list.filter(notice=>(visits.current.get(notice.eventId)??0)>=notice.createdAt);
    for(const notice of seen)void notificationRequest(accountId,'read',{id:notice.id}).catch(()=>{});
    setRead({notices:list.filter(notice=>!seen.includes(notice)),at:Date.now()});
   }).catch(()=>{});
  };
  read();document.addEventListener('visibilitychange',read);
  return()=>{current=false;document.removeEventListener('visibilitychange',read)};
 },[accountId,signature,visits]);
 const found=currentDinnerNotice(notices.filter(notice=>!done.includes(notice.id)),events,playerId,at),id=found?.notice.id;
 // Once open it stays, although its own dialog then counts as one.
 if(id&&!blocked&&!other&&showing!==id)setShowing(id);
 if(!found||showing!==id)return null;
 const {notice,event,relay}=found,bill=relay.bills?.find(bill=>bill.id===notice.billId),listed=relay.entries.some(entry=>entry.playerId===playerId);
 const close=()=>{
  const ids=notices.filter(other=>sameDinnerSubject(other,notice)).map(other=>other.id);
  setDone(list=>[...list,...ids]);setShowing(null);
  for(const id of ids)void notificationRequest(accountId,'read',{id}).catch(()=>{});
 };
 return <Dialog open onOpenChange={open=>{if(!open)close()}}><DialogContent className="app-dialog dinner-alert">
  <DialogHeader><span className="dinner-alert-icon" aria-hidden="true">{bill?<ReceiptText size={28}/>:<Utensils size={28}/>}</span>
   <DialogTitle>{notice.title}</DialogTitle><DialogDescription>{event.title}</DialogDescription></DialogHeader>
  {bill?<p className="dinner-alert-fact"><b>{euro(bill.cents)}</b><span>{bill.note||name(bill.playerId)+' 付的'}</span></p>
   :<p className="dinner-alert-fact"><b><Clock size={18} aria-hidden="true"/>{fmt(relay.time,{month:'numeric',day:'numeric',weekday:'short',hour:'2-digit',minute:'2-digit'})}</b><span>{listed?'你已经接龙了':'你还没接龙'}</span></p>}
  <div className="dinner-alert-actions"><button type="button" className="primary full" onClick={()=>{close();onOpen(event.id)}}>{bill?'填我那份':listed?'去看看':'去接龙'}</button><button type="button" className="ghost full" onClick={close}>{bill?'稍后再填':'知道了'}</button></div>
 </DialogContent></Dialog>;
}
