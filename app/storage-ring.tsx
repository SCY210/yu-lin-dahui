'use client';
import {useState,type ReactNode} from 'react';
import {Megaphone,Package,VenetianMask} from 'lucide-react';
import {RingIcon} from './club-icons';
import type {ClubData} from '../lib/contracts/club';
import type {CardContext} from './match-card';
import GiftArt,{productArtKind} from './gift-art';
import {fmt} from './form-fields';
import {hornDuration,hornTextMax} from '../lib/domain/horn';
import {aliasNameMax,isTimedKind} from '../lib/domain/alias';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import './storage-ring.css';

type Item=ClubData['treasureShop']['ring'][number];
const page=12;

/** An unused gifted 传音玉简 or 化名符 can be used; everything else is kept as a record. */
export function ringUnused(item:Item){return isTimedKind(item.kind)&&item.hornText===undefined}
function ringStatus(item:Item,onAir:boolean){
 if(item.kind==='horn'){
  if(item.hornText===undefined)return '待使用';
  if(item.hornRemovedAt!==undefined)return '已被撤下';
  return onAir&&item.hornEnd!==undefined?'传音中，至 '+fmt(item.hornEnd):'已用完';
 }
 if(item.kind==='alias'){
  if(item.hornText===undefined)return '待使用';
  if(item.hornRemovedAt!==undefined)return '已被收回';
  return onAir&&item.hornEnd!==undefined?'化名中，至 '+fmt(item.hornEnd):'已到期';
 }
 if(item.kind==='gift')return '珍藏中';
 return item.status==='pending'?'待宗主发放':'已发放';
}

/** The 传音玉简 and 化名符 confirmation, shared by the 宝阁 and the 我的页 储物戒. */
export function hornUse(open:CardContext['open']){
 return (item:Item,text:string)=>item.kind==='alias'
  ?open('确认化名','treasureHornUse',{orderId:item.id,hornText:text},[],v=>({orderId:v.orderId,hornText:v.hornText}),`使用储物戒里的「${item.productName}」，确认后 ${hornDuration(item.hornHours??0)} 内大家看到你的名字都是「${text}」，名字旁小字标原名，到期自动恢复。`)
  :open('确认传音','treasureHornUse',{orderId:item.id,hornText:text},[],v=>({orderId:v.orderId,hornText:v.hornText}),`使用储物戒里的「${item.productName}」，确认后立刻在所有页面顶部滚动 ${hornDuration(item.hornHours??0)}：${text}`);
}

type Tab='frames'|'talismans'|'items';
/** What the member holds in 灵环 and 灵符; their panels come from the caller (app/frame-backpack.tsx, app/talismans.tsx). */
type Shelves={frames:ReactNode;frameCount:number;talismans?:ReactNode;talismanCount:number};

/** 储物戒 (docs/BONDS.md, docs/TREASURE_SHOP.md): everything a member holds, on three tabs. 灵环 and 灵符 come from
 * the 机缘匣 and the 符箓 counter; 法宝 are shop items received as gifts or redeemed for themselves. A gifted 传音玉简
 * waits here until its receiver writes their own text and puts it on air. It opens on 法宝 while a horn waits to be
 * used, otherwise on the first tab holding something. `heading={false}` drops the title inside a dialog that has one. */
export default function StorageRing({items,busy,name,onAir,onUseHorn,shelves,heading=true}:{items:Item[];busy:boolean;name:(id:string)=>string;onAir:Set<string>;onUseHorn:(item:Item,text:string)=>void;shelves?:Shelves;heading?:boolean}){
 const [limit,setLimit]=useState(page),[using,setUsing]=useState<Item|null>(null);
 const sorted=[...items].sort((a,b)=>Number(ringUnused(b))-Number(ringUnused(a))||b.at-a.at);
 const unused=sorted.filter(ringUnused).length;
 const tabs:[Tab,string,number][]=shelves?[['frames','灵环',shelves.frameCount],...(shelves.talismans?[['talismans','灵符',shelves.talismanCount] as [Tab,string,number]]:[]),['items','法宝',items.length]]:[];
 const [tab,setTab]=useState<Tab>(()=>!shelves||unused?'items':tabs.find(t=>t[2]>0)?.[0]??'frames');
 const summary=shelves?tabs.filter(t=>t[2]>0).map(([key,label,n])=>label+' '+n+(key==='frames'?' 款':key==='talismans'?' 张':' 件')).join(' · ')+(unused?' · '+unused+' 件待使用':''):items.length?items.length+' 件法宝'+(unused?' · '+unused+' 件待使用':''):'';
 return <section className={'ts-ring'+(heading?'':' ts-ring-bare')} aria-labelledby={heading?'ts-ring-title':undefined} aria-label={heading?undefined:'储物戒'}>
  {heading&&<div className="ts-ring-head"><h2 id="ts-ring-title"><RingIcon size={19}/>储物戒</h2><span>{summary||'空空如也'}</span></div>}
  {shelves&&<div className="ts-ring-tabs" role="group" aria-label="储物戒分类">{tabs.map(([key,label,n])=><button type="button" key={key} aria-pressed={tab===key} onClick={()=>setTab(key)}>{label}<span className="ts-ring-tab-count">{n}</span></button>)}</div>}
  {shelves&&tab==='frames'&&<div className="ts-ring-shelf">{shelves.frames}</div>}
  {shelves&&tab==='talismans'&&<div className="ts-ring-shelf">{shelves.talismans}</div>}
  {(!shelves||tab==='items')&&(!items.length?<p className="ts-ring-empty">戒中尚无法宝。兑换的宝物、道友相赠的礼物都会收进这里。</p>:<>
   <ul className="ts-ring-items">{sorted.slice(0,limit).map(item=>{const free=ringUnused(item);return <li key={item.id} className={'ts-ring-item'+(free?' ts-ring-ready':'')}>
    <span className="ts-ring-icon" aria-hidden="true">{item.kind==='gift'||isTimedKind(item.kind)?<GiftArt name={item.productName} kind={productArtKind(item.kind)}/>:<Package size={22}/>}</span>
    <div className="ts-ring-main">
     <strong>{item.productName}{isTimedKind(item.kind)?(item.hornHours?' · '+hornDuration(item.hornHours):''):' × '+item.quantity}</strong>
     <small>{item.packTitle?'宗门赏赐「'+item.packTitle+'」':item.fromPlayerId?name(item.fromPlayerId)+' 所赠':'自己兑换'} · {fmt(item.at)}</small>
     {item.message&&<q>{item.message}</q>}
     {item.kind==='horn'&&item.hornText!==undefined&&<small className="ts-ring-horn-text">“{item.hornText}”</small>}{item.kind==='alias'&&item.hornText!==undefined&&<small className="ts-ring-horn-text">化名「{item.hornText}」</small>}
    </div>
    {free?<button type="button" className="primary ts-ring-use" disabled={busy} onClick={()=>setUsing(item)}>使用</button>:<span className="ts-ring-status">{ringStatus(item,onAir.has(item.id))}</span>}
   </li>})}</ul>
   {sorted.length>limit&&<button type="button" className="ghost ts-ring-more" onClick={()=>setLimit(limit+page)}>再看 {Math.min(page,sorted.length-limit)} 件（共 {sorted.length} 件）</button>}
  </>)}
  {using&&<HornUse key={using.id} item={using} busy={busy} onClose={()=>setUsing(null)} onUse={text=>{setUsing(null);onUseHorn(using,text)}}/>}
 </section>;
}

function HornUse({item,busy,onClose,onUse}:{item:Item;busy:boolean;onClose:()=>void;onUse:(text:string)=>void}){
 const [text,setText]=useState(''),trimmed=text.trim(),length=[...trimmed].length,hours=item.hornHours??0;
 if(item.kind==='alias')return <Dialog open onOpenChange={next=>{if(!next)onClose()}}><DialogContent className="app-dialog ts-product-dialog">
  <DialogHeader><DialogTitle>使用{item.productName}</DialogTitle><DialogDescription className="ts-product-description">起一个化名，确认后 {hornDuration(hours)} 内排行、名单和名帖上都显示这个名字，名字旁小字标原名，到期自动恢复。</DialogDescription></DialogHeader>
  <label className="ts-gift-field">化名<input aria-label="化名" maxLength={aliasNameMax*2} value={text} disabled={busy} onChange={e=>setText(e.target.value)} placeholder={`最多 ${aliasNameMax} 个字，不能和道友重名`}/></label>
  <p className="ts-horn-count" aria-live="polite">{length}/{aliasNameMax} 字 · 不能含屏蔽词；宗主或副宗主可提前收回，收回不自动退还羽币。</p>
  {trimmed&&<p className="ts-horn-preview"><VenetianMask size={14} aria-hidden="true"/><span>预览：{trimmed}<small> 原名 我</small></span></p>}
  <button type="button" className="primary ts-redeem" disabled={busy||!length||length>aliasNameMax} onClick={()=>onUse(trimmed)}>{!length?'请填写化名':length>aliasNameMax?`最多 ${aliasNameMax} 个字`:'开始化名 '+hornDuration(hours)}</button>
 </DialogContent></Dialog>;
 return <Dialog open onOpenChange={next=>{if(!next)onClose()}}><DialogContent className="app-dialog ts-product-dialog">
  <DialogHeader><DialogTitle>使用{item.productName}</DialogTitle><DialogDescription className="ts-product-description">写下一句话，确认后立刻在所有道友页面顶部滚动传音 {hornDuration(hours)}，到期自动停止。</DialogDescription></DialogHeader>
  <label className="ts-gift-field">玉简内容<textarea aria-label="玉简内容" rows={2} maxLength={hornTextMax*2} value={text} disabled={busy} onChange={e=>setText(e.target.value.replace(/[\r\n]+/g,' '))} placeholder={`最多 ${hornTextMax} 个字，所有道友都会看到`}/></label>
  <p className="ts-horn-count" aria-live="polite">{length}/{hornTextMax} 字 · 屏蔽词会显示为 *；宗主或副宗主可提前撤下不当内容。</p>
  {trimmed&&<p className="ts-horn-preview"><Megaphone size={14} aria-hidden="true"/><span>预览：我 传音：{trimmed}</span></p>}
  <button type="button" className="primary ts-redeem" disabled={busy||!length||length>hornTextMax} onClick={()=>onUse(trimmed)}>{!length?'请填写玉简内容':length>hornTextMax?`最多 ${hornTextMax} 个字`:'开始传音 '+hornDuration(hours)}</button>
 </DialogContent></Dialog>;
}
