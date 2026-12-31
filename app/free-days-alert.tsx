'use client';
import {useState} from 'react';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {nudgeStands} from '../lib/domain/free-days';
import {useFreeDays} from '../lib/client/free-days';
import {useOtherInteractiveDialog} from './automatic-modal';

const seenKey=(accountId:string)=>'yulin:free-nudge:'+accountId;
const seenAt=(accountId:string)=>{try{return Number(localStorage.getItem(seenKey(accountId)))||0}catch{return 0}};
/** 宗主或副宗主点了「提醒他们填」：还没填的人打开网站时弹一次（docs/FREE_DAYS.md）。排在别的弹窗后面。 */
export default function FreeDaysAlert({accountId,blocked,now,onFill}:{accountId:string;blocked:boolean;now:number;onFill:()=>void}){
 const {view}=useFreeDays(accountId,600000),[closed,setClosed]=useState(0),[showing,setShowing]=useState(false),other=useOtherInteractiveDialog();
 const at=view?.nudge?.at??0,due=!!view&&nudgeStands(view,Math.max(closed,seenAt(accountId)),now);
 // 弹出来以后，它自己也算一个对话框，不能把自己挡掉
 if(due&&!blocked&&!other&&!showing)setShowing(true);
 if(!due||!showing)return null;
 const close=()=>{setClosed(at);setShowing(false);try{localStorage.setItem(seenKey(accountId),String(at))}catch{/* 存不下就这次不再弹 */}};
 return <Dialog open onOpenChange={open=>{if(!open)close()}}><DialogContent className="app-dialog">
  <DialogHeader><DialogTitle>道友近来可有闲暇？</DialogTitle><DialogDescription>正在凑人打球，点一点往后 30 天哪天、几点有空。</DialogDescription></DialogHeader>
  <div className="fd-ask"><button type="button" className="primary full" onClick={()=>{close();onFill()}}>这就去填</button><button type="button" className="ghost full" onClick={close}>改日再说</button></div>
 </DialogContent></Dialog>;
}
