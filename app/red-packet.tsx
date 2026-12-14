'use client';
import {useEffect,useRef,useState} from 'react';
import {Dialog,DialogContent,DialogDescription,DialogTitle} from '@/components/ui/dialog';
import {redPacketHiddenAt} from '../lib/domain/red-packet-clock';
import type {ClubData} from '../lib/contracts/club';
import './red-packet.css';

type Packet=ClubData['redPackets'][number];
/** 灵兽币红包（2026-12-15）抢到的进灵兽币，其他是羽币。 */
export const packetUnit=(p:{currency?:'pet'})=>p.currency==='pet'?'灵兽币':'羽币';
const count=(n:number)=>new Intl.NumberFormat('zh-CN').format(n);

// 只在下一个过期或移出记录的时刻唤醒。回到前台也刷新本地显示，不新增网络轮询。
export function useCurrentPackets(packets:readonly Packet[]|undefined){
 const [now,setNow]=useState(()=>Date.now());
 useEffect(()=>{
  if(!packets?.length)return;
  let next=Infinity;
  for(const p of packets){
   const hide=redPacketHiddenAt(p);
   if(hide>now)next=Math.min(next,hide);
   if(p.open&&p.until>now)next=Math.min(next,p.until);
  }
  if(!Number.isFinite(next))return;
  const sync=()=>setNow(Date.now());
  const wake=()=>{if(!document.hidden)sync()};
  const timer=setTimeout(sync,Math.max(0,next-Date.now()));
  document.addEventListener('visibilitychange',wake);
  window.addEventListener('pageshow',sync);
  return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',wake);window.removeEventListener('pageshow',sync)};
 },[packets,now]);
 return (packets??[]).filter(p=>now<redPacketHiddenAt(p)).map(p=>now>=p.until?{...p,open:false,canGrab:false}:p);
}

/** Who opened a packet and how much, with 手气最佳 once it is all taken. */
export function RedPacketGrabs({packet,name}:{packet:Packet;name:(id:string)=>string}){
 const best=packet.left===0&&packet.grabs.length>1?Math.max(...packet.grabs.map(g=>g.coins)):null;
 return <ul className="rp-grabs">{[...packet.grabs].reverse().map(g=><li key={g.playerId}><span>{name(g.playerId)}</span><strong>{count(g.coins)} {packetUnit(packet)}</strong>{best===g.coins&&<em>手气最佳</em>}</li>)}</ul>;
}

/** 宗主红包 (lib/domain/red-packets.ts): a packet the member has not opened pops up over the page; "开" opens it on the
 * server and then shows the share drawn and who else got what. "稍后再抢" leaves a small packet at the corner. */
export function useRedPacketPopup(source:Packet[]|undefined,blocked:boolean){
 const [later,setLater]=useState<string[]>([]),[opening,setOpening]=useState<string|null>(null),[shown,setShown]=useState<string|null>(null);
 const packets=useCurrentPackets(source);
 const waiting=packets.filter(p=>p.canGrab);
 // the packet being opened stays on screen while the page refreshes underneath
 const next=(opening?packets.find(p=>p.id===opening):undefined)??waiting.find(p=>!later.includes(p.id));
 const result=shown?packets.find(p=>p.id===shown):undefined;
 const modal=!!(result||opening||(!blocked&&next));
 return {waiting,next,result,opening,modal,blocked,setOpening,setShown,setLater};
}
type Popup=ReturnType<typeof useRedPacketPopup>;
export default function RedPacketPopup({popup,name,busy,grab}:{popup:Popup;name:(id:string)=>string;busy:boolean;grab:(id:string)=>Promise<unknown>}){
 const {waiting,next,result,opening,modal,blocked,setOpening,setShown,setLater}=popup;
 const inFlight=useRef(false);
 const close=()=>{if(opening)return;if(result)setShown(null);else if(next)setLater(l=>[...l,next.id])};
 const frame=(title:string,body:React.ReactNode)=><Dialog open historyCloseBlocked={!!opening} onOpenChange={open=>{if(!open)close()}}>
  <DialogContent className="rp-modal" showCloseButton={false}>
   <DialogTitle className="sr-only">{title}</DialogTitle><DialogDescription className="sr-only">宗主红包 · {result?'领取结果':'打开或稍后再抢'}</DialogDescription>
   {body}
  </DialogContent>
 </Dialog>;
 const open=(p:Packet)=>{
  if(busy||inFlight.current||Date.now()>=p.until)return;inFlight.current=true;setOpening(p.id);
  void grab(p.id).then(()=>setShown(p.id)).catch(()=>setLater(l=>[...l,p.id])).finally(()=>{inFlight.current=false;setOpening(null)});
 };
 if(result)return frame('红包结果',<div className="rp-card rp-card-open">
   <div className="rp-top"><small>宗主的红包</small><h2>{result.title}</h2>{result.message&&<q>{result.message}</q>}</div>
   {result.mine!==undefined?<p className="rp-amount"><strong>{count(result.mine)}</strong>{packetUnit(result)}<small>{result.currency==='pet'?'已存入灵兽币，在灵宠园使用，可在羽林宝阁的灵兽币明细里查看':'已存入囊中，可在羽林宝阁的羽币明细里查看'}</small></p>:<p className="rp-amount rp-missed">手慢了，红包派完了</p>}
   <p className="rp-summary">{count(result.total)} {packetUnit(result)} · {result.count} 份{result.left>0?` · 还剩 ${result.left} 份`:' · 已抢完'}</p>
   <RedPacketGrabs packet={result} name={name}/>
   <button type="button" className="rp-close" onClick={()=>setShown(null)}>收下</button>
  </div>);
 if(blocked&&!opening)return null;
 if(modal&&next)return frame('宗主红包',<div className={'rp-card'+(opening===next.id?' rp-opening':'')}>
   <div className="rp-flap"/>
   <div className="rp-top"><small>宗主发了一个红包</small><h2>{next.title}</h2>{next.message&&<q>{next.message}</q>}<span className="rp-meta">{next.count} 份 · 还剩 {next.left} 份</span></div>
   <button type="button" className="rp-open" disabled={busy||!!opening} aria-label="开红包" onClick={()=>open(next)}>開</button>
   <button type="button" className="rp-later" disabled={!!opening} onClick={()=>setLater(l=>[...l,next.id])}>稍后再抢</button>
  </div>);
 // 稍后再抢: a little packet at the corner brings it back
 if(waiting.length)return <button type="button" className="rp-corner" aria-label={'还有 '+waiting.length+' 个红包没抢'} onClick={()=>setLater(l=>l.filter(id=>!waiting.some(p=>p.id===id)))}><span>红包</span>{waiting.length>1&&<b>{waiting.length}</b>}</button>;
 return null;
}
