'use client';
import {useRef,useState,useSyncExternalStore} from 'react';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {petNews,replayOpenNow,subscribeReplayOpen,type NewsLog} from '../lib/client/pet-news';
import './pet-news-popup.css';

/** 灵宠战报弹窗 (docs/PET_BATTLE.md): shown on any page, 灵宠园 included, when someone challenged this member's pets since
 * they last looked; it waits while a 斗法回放 or 缚灵索结算 is open. Either button marks the news seen; 「去灵宠园看看」 (not offered on the 灵宠园 itself) also goes there. */
export default function PetNewsPopup({battle,blocked,busy,seen,onOpen}:{battle:{battles:readonly NewsLog[];seenAt?:number}|undefined;blocked:boolean;busy:boolean;seen:()=>Promise<unknown>;onOpen?:()=>void}){
 const [closed,setClosed]=useState(false);
 const sent=useRef(false);
 const news=petNews(battle),replaying=useSyncExternalStore(subscribeReplayOpen,replayOpenNow,()=>false);
 if(closed||blocked||replaying||!news.length)return null;
 const lost=news.filter(n=>!n.won).length;
 const when=(at:number)=>new Intl.DateTimeFormat('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(at);
 const acknowledge=()=>{if(busy||sent.current)return;sent.current=true;setClosed(true);void seen().catch(()=>{})};
 return <Dialog open onOpenChange={open=>{if(!open)acknowledge()}}><DialogContent className="pet-news-popup">
  <DialogHeader><DialogTitle>{lost?'你的灵宠挨揍了！':'有人来挑战你的灵宠'}</DialogTitle>
   <DialogDescription>你不在的时候，有 {news.length} 场斗法{lost?`，${lost} 场吃了亏`:'，都守住了'}。</DialogDescription></DialogHeader>
  <ul className="pet-news-list">{news.slice(0,10).map(n=><li key={n.id} className={n.won?'win':'lose'}><b>{n.won?'胜':'负'}</b><span>{n.text}</span><small>{when(n.at)}</small></li>)}</ul>
  {news.length>10&&<p className="pet-news-more">还有 {news.length-10} 场，去灵宠园的斗法区查看。</p>}
  <div className="pet-news-actions">
   {onOpen&&<button type="button" className="primary" disabled={busy} onClick={()=>{acknowledge();onOpen()}}>去灵宠园看看</button>}
   <button type="button" className={onOpen?'ghost':'primary'} disabled={busy} onClick={acknowledge}>知道了</button>
  </div>
 </DialogContent></Dialog>;
}
