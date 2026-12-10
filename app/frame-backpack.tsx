'use client';
import {useState} from 'react';
import {Check,ChevronRight,Sparkles} from 'lucide-react';
import {RingIcon} from './club-icons';
import type {ClubData} from '../lib/contracts/club';
import type {CardContext} from './match-card';
import {AvatarImage} from './avatar';
import {FramedAvatar} from './avatar-frame';
import {fmt} from './form-fields';
import {frameActions} from './frame-actions';
import {avatarFrames,frameName,frameSellPrice,frameUpgradeFor,isAvatarFrame,wornFrame,type AvatarFrameId} from '../lib/domain/avatar-frame-catalog';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {TalismanBag} from './talismans';
import StorageRing,{hornUse,ringUnused} from './storage-ring';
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

export function ownedFrameCount(data:ClubData){return ownedFrames(data).list.length}

/** 储物戒 · 灵环: every frame the member owns wears their own avatar, with wear / take off and a quieter sell. */
export default function FrameBackpack({data,open,busy=false,onOpenShop}:Props){
 const {me,list,worn}=ownedFrames(data),{wear,takeOff,sell,upgrade}=frameActions(data,open),balance=data.treasureShop.balance;
 if(!list.length)return <div className="fbp-empty">
  <Sparkles size={30} strokeWidth={1.25} aria-hidden="true"/>
  <strong>储物戒里还没有灵环</strong>
  <p>在羽林宝阁的机缘匣启匣一次，抽到的动态灵环都会收进储物戒，随时佩戴或卖出。</p>
  {onOpenShop&&<button type="button" className="primary fbp-shop" disabled={busy} onClick={onOpenShop}>去宝阁启匣一次</button>}
 </div>;
 return <ul className="fbp-grid" aria-label={'已拥有的灵环 · '+list.length+' 款'}>{list.map(f=>{const on=worn===f.id,name=frameName(f.id),up=frameUpgradeFor(f.id),canUp=up&&!list.some(o=>o.id===up.to);return <li key={f.id} className={'fbp-cell'+(on?' fbp-worn':'')} aria-current={on?'true':undefined}>
  {on&&<span className="fbp-badge"><Check size={12} aria-hidden="true"/>佩戴中</span>}
  {/* Only the worn frame moves; a ring full of animated frames made the page stutter (see app/frame-box.tsx). */}
  <div className="fbp-stage"><FramedAvatar frame={f.id} size="fbp-face" still={!on}><AvatarImage p={me} size="yf-avatar"/></FramedAvatar></div>
  <strong>{name}</strong>
  <small>{fmt(f.at,day)} 获得</small>
  <div className="fbp-actions">
   <button type="button" className={on?'ghost fbp-wear':'secondary fbp-wear'} disabled={busy} aria-label={(on?'卸下':'佩戴')+name} onClick={()=>on?takeOff():wear(f.id)}>{on?'卸下':'佩戴'}</button>
   <button type="button" className="ghost fbp-sell" disabled={busy} aria-label={`卖出${name} · ${count(frameSellPrice)} 羽币`} onClick={()=>sell(f.id)}>卖出 · {count(frameSellPrice)}</button>
  </div>
  {canUp&&<button type="button" className="primary fbp-upgrade" disabled={busy||balance<up.price} aria-label={`升级为${up.name} · ${count(up.price)} 羽币`} onClick={()=>upgrade(f.id)}>{balance<up.price?`升级需 ${count(up.price)} 羽币`:`升级为「${up.name}」· ${count(up.price)}`}</button>}
 </li>})}</ul>;
}

/** 我的页 entry: a small 储物戒 card with what the member holds; it opens the same 储物戒 as the 宝阁 (灵环, 灵符,
 * 法宝) in a dialog. Any action closes the dialog first so its confirmation (or the shop) takes over, as the shop's
 * product details do. */
export function FrameBackpackEntry({data,open,busy=false,onOpenShop}:Props&{onOpenShop:()=>void}){
 const [show,setShow]=useState(false),{list,worn}=ownedFrames(data),charms=data.treasureShop.talismans?.items??[];
 const held=charms.reduce((n,t)=>n+t.held,0),live=charms.filter(t=>t.active).map(t=>t.name);
 const items=data.treasureShop.ring??[],waiting=items.filter(ringUnused).length;
 const onAir=new Set((data.hornBroadcasts??[]).map(h=>h.id)),name=(id:string)=>data.players.find(p=>p.id===id)?.name??'已移除球友';
 const act:CardContext['open']=(...args)=>{setShow(false);open(...args)},toShop=()=>{setShow(false);onOpenShop()};
 return <>
  <button type="button" className="fbp-entry" aria-haspopup="dialog" onClick={()=>setShow(true)}>
   <span className="fbp-entry-icon" aria-hidden="true"><RingIcon size={21}/></span>
   <span className="fbp-entry-text"><strong>储物戒</strong><small>灵环 {list.length} 款 · 灵符 {held} 张 · 法宝 {items.length} 件</small><small>{[worn?'佩戴中 · '+frameName(worn):'未佩戴',...live.map(name=>name+'生效中'),...(waiting?[waiting+' 件法宝待使用']:[])].join(' · ')}</small></span>
   <ChevronRight size={18} aria-hidden="true"/>
  </button>
  {show&&<Dialog open onOpenChange={next=>{if(!next)setShow(false)}}><DialogContent className="app-dialog fbp-dialog">
   <DialogHeader><DialogTitle>储物戒</DialogTitle><DialogDescription>灵环 {list.length} / {avatarFrames.length} 款，卖出每款得 {count(frameSellPrice)} 羽币，以后还能再抽到；灵符和法宝在这里直接使用。</DialogDescription></DialogHeader>
   <StorageRing heading={false} items={items} busy={busy} name={name} onAir={onAir} onUseHorn={hornUse(act)} shelves={{frames:<FrameBackpack data={data} open={act} busy={busy} onOpenShop={toShop}/>,frameCount:list.length,talismans:data.treasureShop.talismans&&<TalismanBag data={data} open={act} busy={busy} onOpenShop={toShop}/>,talismanCount:held}}/>
  </DialogContent></Dialog>}
 </>;
}
