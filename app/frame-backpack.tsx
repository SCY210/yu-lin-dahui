'use client';
import {useState} from 'react';
import {Backpack,Check,ChevronRight,Sparkles} from 'lucide-react';
import type {ClubData} from '../lib/contracts/club';
import type {CardContext} from './match-card';
import {AvatarImage} from './avatar';
import {FramedAvatar} from './avatar-frame';
import {fmt} from './form-fields';
import {frameActions} from './frame-actions';
import {avatarFrames,frameName,frameSellPrice,isAvatarFrame,wornFrame,type AvatarFrameId} from '../lib/domain/avatar-frame-catalog';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {TalismanBag} from './talismans';
import './frame-backpack.css';

type Props={data:ClubData;open:CardContext['open'];busy?:boolean;onOpenShop?:()=>void};
const count=(n:number)=>new Intl.NumberFormat('zh-CN').format(n);
const day={year:'numeric',month:'numeric',day:'numeric'} as const;

/** The member's own frames, newest first; an unknown id from an older catalog is skipped. */
function ownedFrames(data:ClubData){
 const me=data.players.find(p=>p.id===data.me.playerId);
 const list=(me?.avatarFrames??[]).filter((f):f is typeof f&{id:AvatarFrameId}=>isAvatarFrame(f.id)).sort((a,b)=>b.at-a.at);
 return {me,list,worn:wornFrame(me)};
}

/** 背包 · 头像框: every frame the member owns wears their own avatar, with wear / take off and a quieter sell. */
export default function FrameBackpack({data,open,busy=false,onOpenShop}:Props){
 const {me,list,worn}=ownedFrames(data),{wear,takeOff,sell}=frameActions(data,open);
 if(!list.length)return <div className="fbp-empty">
  <Sparkles size={30} strokeWidth={1.25} aria-hidden="true"/>
  <strong>背包里还没有头像框</strong>
  <p>在羽林宝阁的头像框盲盒抽一次，抽到的动态头像框都会收进背包，随时佩戴或卖出。</p>
  {onOpenShop&&<button type="button" className="primary fbp-shop" disabled={busy} onClick={onOpenShop}>去宝阁抽一次</button>}
 </div>;
 return <ul className="fbp-grid" aria-label={'已拥有的头像框 · '+list.length+' 款'}>{list.map(f=>{const on=worn===f.id,name=frameName(f.id);return <li key={f.id} className={'fbp-cell'+(on?' fbp-worn':'')} aria-current={on?'true':undefined}>
  {on&&<span className="fbp-badge"><Check size={12} aria-hidden="true"/>佩戴中</span>}
  <div className="fbp-stage"><FramedAvatar frame={f.id} size="fbp-face"><AvatarImage p={me} size="yf-avatar"/></FramedAvatar></div>
  <strong>{name}</strong>
  <small>{fmt(f.at,day)} 获得</small>
  <div className="fbp-actions">
   <button type="button" className={on?'ghost fbp-wear':'secondary fbp-wear'} disabled={busy} aria-label={(on?'卸下':'佩戴')+name} onClick={()=>on?takeOff():wear(f.id)}>{on?'卸下':'佩戴'}</button>
   <button type="button" className="ghost fbp-sell" disabled={busy} aria-label={`卖出${name} · ${count(frameSellPrice)} 羽币`} onClick={()=>sell(f.id)}>卖出 · {count(frameSellPrice)}</button>
  </div>
 </li>})}</ul>;
}

/** 我的页 entry: a small card with the frame count and the worn frame; it opens the 背包 in a dialog. Any action closes
 * the dialog first so its confirmation (or the shop) takes over, as the shop's product details do. */
export function FrameBackpackEntry({data,open,busy=false,onOpenShop}:Props&{onOpenShop:()=>void}){
 const [show,setShow]=useState(false),{list,worn}=ownedFrames(data),charms=data.treasureShop.talismans?.items??[];
 const held=charms.reduce((n,t)=>n+t.held,0),live=charms.filter(t=>t.active).map(t=>t.name);
 const act:CardContext['open']=(...args)=>{setShow(false);open(...args)};
 return <>
  <button type="button" className="fbp-entry" aria-haspopup="dialog" onClick={()=>setShow(true)}>
   <span className="fbp-entry-icon" aria-hidden="true"><Backpack size={20}/></span>
   <span className="fbp-entry-text"><strong>背包 · 头像框 {list.length} 款 · 灵符 {held} 张</strong><small>{[worn?'佩戴中 · '+frameName(worn):'未佩戴',...live.map(name=>name+'生效中')].join(' · ')}</small></span>
   <ChevronRight size={18} aria-hidden="true"/>
  </button>
  {show&&<Dialog open onOpenChange={next=>{if(!next)setShow(false)}}><DialogContent className="app-dialog fbp-dialog">
   <DialogHeader><DialogTitle>背包</DialogTitle><DialogDescription>头像框 {list.length} / {avatarFrames.length} 款 · 卖出每款得 {count(frameSellPrice)} 羽币，以后还能再抽到。</DialogDescription></DialogHeader>
   {data.treasureShop.talismans&&<><h3 className="fbp-subhead">灵符</h3><TalismanBag data={data} open={act} busy={busy} onOpenShop={()=>{setShow(false);onOpenShop()}}/><h3 className="fbp-subhead">头像框</h3></>}
   <FrameBackpack data={data} open={act} busy={busy} onOpenShop={()=>{setShow(false);onOpenShop()}}/>
  </DialogContent></Dialog>}
 </>;
}
