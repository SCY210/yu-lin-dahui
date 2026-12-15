'use client';
import {useState} from 'react';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {artEffect,artIds,petArts,skillMaxLevel} from '../lib/domain/pet-battle-rules';
import {rememberTour,tourSeen} from '../lib/client/feature-tour';
import './new-feature-tour.css';

/** 新玩法教程 (docs/PET_SKILLS.md, docs/PET_DUEL.md): four short pages on 约战 by matching and on 悟道丹, 技能等级 and 秘术.
 * Each account sees it once on this device when entering the game (TourPopup); the 灵宠园 has a button to read it again
 * (TourButton). Whether it was seen is kept in lib/client/feature-tour.ts; nothing is sent to the server. */

export type TourWisdom={name:string;price:number;limit:number};
type Page={seal:string;title:string;lead:string;items:string[];arts?:boolean};
const pages=(w:TourWisdom):Page[]=>[
 {seal:'战',title:'约战：随机匹配，亲自出招',lead:'不用找人下战帖，系统帮你配一位同时在找对手的球友。',items:[
  '灵宠园 →「斗法」→ 约战：选比几只（1、2 或 3 只），点「开始匹配」。',
  '只和选了一样只数的人配对，最多等 3 分钟，等不及可以点「不等了」。',
  '配上后两人进同一个对战房间：先用 20 秒选阵、定好谁先上场，再一人一招轮流出手。']},
 {seal:'克',title:'出招、换宠和五行克制',lead:'每招 20 秒，三选一：放技能、换宠，或者等超时自动普通攻击。',items:[
  '换宠会用掉这一招，对方下一招打到新上场的灵宠。灵宠倒下后可以免费换一只。',
  '约战里五行克制加重：克制 ×1.3，被克 ×0.77。水克火、火克风、风克土、土克雷、雷克水。',
  '一方灵宠全部倒下就输；离开房间超过 20 秒算认输。',
  '算一次出征。赢了按击倒只数减自己倒下的只数得灵兽币，上场的灵宠得战意和亲密。']},
 {seal:'丹',title:`${w.name}：把技能修到 Lv.${skillMaxLevel}`,lead:`灵宠的每招技能现在有等级，用${w.name}一级一级修上去。`,items:[
  `在灵宠园「商店」里买，${w.price} 灵兽币一颗，最多存 ${w.limit} 颗。斗法和约战都不掉。`,
  '选一只灵宠，点「技能」，每招旁边有「修炼到 Lv.x」：Lv.1→2 要 1 颗，2→3 要 2 颗，以此类推，修满一招共 10 颗。',
  '每升一级伤害和回复都提高，约 +2.5%～+5.5%（每种灵宠按平衡调过）；只防守的招式每级另回复一点气血。']},
 {seal:'秘',title:'秘术：成年以后学的大招',lead:'每只灵宠能学自己五行的秘术，也能学破军、定山击、揽岳、叠浪印和晚钟印。',items:[
  `成年后在「技能」里点「学习」，要 3 颗${w.name}；之后升级依次要 2、3、4、5 颗。`,
  '成年最多带 1 个秘术，化形最多带 2 个。在「换技能」里配招。不动明王、揽岳、流沙阵、漱玉、反震甲、镜花水月只能选一本。秘术分刚、巧、守三势，刚克巧、巧克守、守克刚。',
  '技能等级和秘术在出征、守家和约战里都生效；以前的战报回放不变。'],arts:true},
];

function Tour({wisdom,onClose,onOpen,notice}:{wisdom:TourWisdom;notice?:boolean;onClose:()=>void;onOpen?:()=>void}){
 const list=pages(wisdom),[at,setAt]=useState(0),page=list[at],last=at===list.length-1;
 return <Dialog open onOpenChange={open=>{if(!open)onClose()}}><DialogContent className="nf-tour" data-notice={notice||undefined}>
  <DialogHeader>
   <p className="nf-kicker">灵宠新玩法 · {at+1}/{list.length}</p>
   <div className="nf-head"><span className="nf-seal" aria-hidden="true">{page.seal}</span><DialogTitle>{page.title}</DialogTitle></div>
   <DialogDescription>{page.lead}</DialogDescription>
  </DialogHeader>
  <ol className="nf-items">{page.items.map(x=><li key={x}>{x}</li>)}</ol>
  {page.arts&&<table className="nf-arts"><caption>{artIds.length} 种系统秘术（Lv.1 → Lv.{skillMaxLevel}，实际倍率以灵宠面板为准）</caption><tbody>{artIds.map(id=><tr key={id}>
   <th scope="row">{petArts[id].name}<small>{petArts[id].element}</small></th><td>{artEffect(id,1)}<span aria-hidden="true"> → </span><span className="nf-sr">，满级 </span>{artEffect(id,skillMaxLevel)}</td></tr>)}</tbody></table>}
  <div className="nf-dots" aria-hidden="true">{list.map((_,i)=><i key={i} className={i===at?'on':''}/>)}</div>
  <div className="nf-actions">
   {at>0&&<button type="button" className="ghost" onClick={()=>setAt(at-1)}>上一步</button>}
   {!last&&<button type="button" className="primary" onClick={()=>setAt(at+1)}>下一步</button>}
   {last&&onOpen&&<button type="button" className="primary" onClick={()=>{onClose();onOpen()}}>去灵宠园</button>}
   {last&&<button type="button" className={onOpen?'ghost':'primary'} onClick={onClose}>知道了</button>}
   {!last&&<button type="button" className="nf-skip" onClick={onClose}>跳过</button>}
  </div>
 </DialogContent></Dialog>;
}

/** Shown once per account on this device when the member visits the game (waits while another popup is open). */
export default function TourPopup({accountId,wisdom,blocked,onOpen}:{accountId:string;wisdom:TourWisdom;blocked:boolean;onOpen?:()=>void}){
 const [closed,setClosed]=useState(()=>tourSeen(accountId));
 if(closed||blocked)return null;
 return <Tour notice wisdom={wisdom} onOpen={onOpen} onClose={()=>{rememberTour(accountId);setClosed(true)}}/>;
}

/** 「新玩法教程」 in the 灵宠园: read the tutorial again any time. */
export function TourButton({wisdom}:{wisdom:TourWisdom}){
 const [open,setOpen]=useState(false);
 return <>
  <button type="button" className="ghost nf-again" onClick={()=>setOpen(true)}>新玩法教程</button>
  {open&&<Tour wisdom={wisdom} onClose={()=>setOpen(false)}/>}
 </>;
}
