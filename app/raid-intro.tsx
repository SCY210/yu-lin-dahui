'use client';
import {useState} from 'react';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import type {RaidStoryRaid as Raid} from './raid-story';
import {RaidStory} from './raid-story';
import {raidIntroSeen,rememberRaidIntro} from '../lib/client/raid-intro-seen';

/** Shown to each member once per 首领战 on this device, while it is on (waits while another popup is open). */
export default function RaidIntroPopup({raid:r,accountId,blocked,onOpen}:{raid:Raid;accountId:string;blocked:boolean;onOpen:()=>void}){
 const [closed,setClosed]=useState(()=>raidIntroSeen(r.id,accountId));
 if(closed||blocked)return null;
 const close=()=>{rememberRaidIntro(r.id,accountId);setClosed(true)};
 const lead=r.bosses.find(b=>b.role==='首领')?.name??'白泽';
 // 凶水 · 九婴（2026-12-15 宗主）：另一套标题，介绍正文见 RaidStory
 const jy=!!r.jiuying;
 return <Dialog open onOpenChange={open=>{if(!open)close()}}><DialogContent className="raid-intro-popup">
  <DialogHeader><DialogTitle>{r.xmas?'霜鹿劫礼 · 圣诞首领战':jy?'凶水滔天 · 随羿除六害':`${lead}降临 · 昆仑首领战`}</DialogTitle><DialogDescription>{r.xmas?'礼物被偷了！全宗一起追，打首领得雪晶，换圣诞灵宠。':jy?'全宗门一起打，五害、九婴依次出场；排名看功勋，势弱的道友另有大羿加持。':'全宗门一起打，伤害排名领奖。'}</DialogDescription></DialogHeader>
  <RaidStory raid={r} compact/>
  <div className="raid-intro-actions">
   <button type="button" className="primary" onClick={()=>{close();onOpen()}}>{r.xmas?'雪夜追鹿':jy?'持弓出征':'前往参战'}</button>
   <button type="button" className="ghost" onClick={close}>知道了</button>
  </div>
 </DialogContent></Dialog>;
}
