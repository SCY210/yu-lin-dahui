'use client';
import {useEffect,useState} from 'react';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {reportSeason,reportYear} from '../lib/year-season';
import {markYearPopped,yearPopped,yearSeen} from '../lib/client/year-report';
import {useOtherInteractiveDialog} from './automatic-modal';
import './year-report-entry.css';

/** 1 月 1 日到 3 日打开网站弹一次年度总结（docs/YEAR_REPORT.md）。排在别的弹窗后面；已经看过的不弹 */
export default function YearReportAlert({accountId,now,blocked,onOpen}:{accountId:string;now:number;blocked:boolean;onOpen:()=>void}){
 const year=reportYear(now),[due,setDue]=useState(()=>reportSeason(now)&&!yearSeen(accountId,year)&&!yearPopped(accountId,year)),[ready,setReady]=useState(false),[showing,setShowing]=useState(false),other=useOtherInteractiveDialog();
 // 等别的弹窗先出来，免得两个叠在一起
 useEffect(()=>{const timer=setTimeout(()=>setReady(true),1200);return()=>clearTimeout(timer)},[]);
 // 弹出来以后，它自己也算一个对话框，不能把自己挡掉
 if(due&&ready&&!blocked&&!other&&!showing)setShowing(true);
 if(!due||!showing)return null;
 const close=()=>{setDue(false);markYearPopped(accountId,year)};
 return <Dialog open onOpenChange={open=>{if(!open)close()}}><DialogContent className="app-dialog yre-alert">
  <div className="yre-alert-art" aria-hidden="true"/>
  <DialogHeader><DialogTitle>{year} 年度总结</DialogTitle><DialogDescription>{year} 年度总结现已发布，收录你全年的出勤、对局、搭档与交手记录，仅本人可见。</DialogDescription></DialogHeader>
  <div className="yre-alert-actions"><button type="button" className="primary full" onClick={()=>{close();onOpen()}}>查看</button><button type="button" className="ghost full" onClick={close}>稍后查看</button></div>
 </DialogContent></Dialog>;
}
