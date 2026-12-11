'use client';
import {useEffect,useState} from 'react';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {openDuelRoom} from '../lib/client/pet-duel';
import './pet-news-popup.css';

/** 约战邀请弹窗 (docs/PET_DUEL.md): someone asked this member to a duel; shown on any page while the invitation stands. */
type Invite={id:string;fromName:string;size:number;expires?:number};
export default function PetDuelInvite({invite,busy,run}:{invite:Invite;busy:boolean;run:(action:string,payload:Record<string,unknown>)=>Promise<unknown>}){
 const [closed,setClosed]=useState(false),[now,setNow]=useState(()=>Date.now());
 useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),1000);return ()=>clearInterval(id)},[]);
 const left=invite.expires?Math.max(0,Math.ceil((invite.expires-now)/1000)):0;
 if(closed||left<=0)return null;
 const answer=(accept:boolean)=>{setClosed(true);void run('petDuelAnswer',{duelId:invite.id,accept}).then(()=>{if(accept)openDuelRoom(invite.id)}).catch(()=>undefined)};
 return <Dialog open onOpenChange={open=>{if(!open)setClosed(true)}}><DialogContent className="pet-news-popup">
  <DialogHeader><DialogTitle>{invite.fromName}邀你约战</DialogTitle>
   <DialogDescription>各出 {invite.size} 只灵宠，进房间轮流出招。还有 {left} 秒可以回应。</DialogDescription></DialogHeader>
  <div className="pet-news-actions">
   <button type="button" className="primary" disabled={busy} onClick={()=>answer(true)}>接受，进房间</button>
   <button type="button" className="ghost" disabled={busy} onClick={()=>answer(false)}>拒绝</button>
  </div>
 </DialogContent></Dialog>;
}
