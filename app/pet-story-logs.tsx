'use client';
import {useEffect,useState} from 'react';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import type {StoryFilter,StoryLogPage,StoryLogRow,StoryPayment,StoryProgress} from '../lib/pet-story-logs';
import {RecordTag,RecordTime,revealRecord} from './owner-record';
import './pet-story-logs.css';

const tabs=[['all','全部'],['namefall-1','失名夜'],['legacy','经典旧篇']] as const;
function Progress({label,state}:{label:string;state:StoryProgress}){
 return <div className="psl-progress">
  <div><b>{label}</b><span data-complete={state.completed}>{state.completed?'已通关':'进行中'}</span></div>
  {state.startedAt?<p>开始　<RecordTime at={state.startedAt} full/></p>:<p>{state.finishedAt?'开始时间未记录':'旧档未记录时间'}</p>}
  {state.finishedAt?<p>通关　<RecordTime at={state.finishedAt} full/></p>:state.completed&&state.startedAt?<p>通关时间未记录</p>:null}
 </div>;
}
function receipt(p:StoryPayment){
 if(p.kind==='old')return '旧篇原奖';
 const via=p.source==='legacy'?'旧篇':p.source==='namefall-1'?'失名夜':'卷一';
 return via+(p.kind==='topUp'?'补领':'结卷');
}
function Participant({row}:{row:StoryLogRow}){
 const amount=row.payments.reduce((sum,p)=>sum+p.coins,0);
 const receiptText=row.check?'回执待核对':amount?'已领 '+amount+' 灵兽币':row.volume?.completed||row.legacy?.completed?'暂无到账记录':'未领取';
 const progress=[{label:'失名夜',state:row.volume},{label:'经典旧篇',state:row.legacy}];
 return <li>
  <details className="om-expand" onToggle={revealRecord}>
   <summary>
    <span className="om-row psl-person"><strong>{row.name}</strong>
     <RecordTag tone={row.check?'warn':amount?'ok':'pending'}>{receiptText}</RecordTag>
    </span>
    {progress.map(({label,state})=>state&&<span key={label} className="om-row psl-line">
     <span>{label} · {state.completed?'已通关':'进行中'}</span>
     {state.completed&&!state.finishedAt?<span className="om-time">{state.startedAt?'通关时间未记录':'旧档未记录时间'}</span>:
      <RecordTime at={state.completed?state.finishedAt:state.startedAt}/>}
    </span>)}
   </summary>
   <div className="om-detail">
    {row.volume&&<Progress label="第一卷 · 失名夜" state={row.volume}/>}
    {row.legacy&&<Progress label="旧篇 · 没写完的第一场" state={row.legacy}/>}
    {row.payments.length>0&&<div className="psl-paid">{row.payments.map(p=>
     <p className="om-row" key={p.kind}><b>{receipt(p)} +{p.coins}</b><RecordTime at={p.at} full/></p>
    )}</div>}
   </div>
  </details>
 </li>;
}

type Location={volume:StoryFilter;cursors:string[]};
export default function StoryLogs({accountId,close}:{accountId:string;close:()=>void}){
 const [where,setWhere]=useState<Location>({volume:'all',cursors:[]});
 const [page,setPage]=useState<StoryLogPage|null>(null),[error,setError]=useState('');
 const {volume,cursors}=where,current=page?.accountId===accountId&&page.volume===volume?page:null;
 function visit(volume:StoryFilter,cursors:string[]=[]){
  setPage(null);setError('');setWhere({volume,cursors:[...cursors]});
 }
 useEffect(()=>{
  const controller=new AbortController(),params=new URLSearchParams({volume});
  const cursor=cursors.at(-1);if(cursor)params.set('cursor',cursor);
  async function load(){
   try{
    const res=await fetch('/api/pet-story-logs?'+params,{cache:'no-store',signal:controller.signal});
    if(res.status===401||res.status===403)throw Error('当前账号无权查看，请重新登录并核对宗主身份。');
    if(!res.ok)throw Error('读取剧情参与记录失败，请重试。');
    const data:StoryLogPage=await res.json();
    if(data?.accountId!==accountId||data.volume!==volume)throw Error('账号或记录已变化，请刷新重试。');
    if(!Array.isArray(data.rows))throw Error('记录格式已变化，请刷新重试。');
    if(!controller.signal.aborted)setPage(data);
   }catch(e){
    if(!controller.signal.aborted)setError(e instanceof Error&&e.name==='Error'?e.message:'暂时无法读取剧情参与记录，请重试。');
   }
  }
  void load();return ()=>controller.abort();
 },[accountId,volume,cursors]);
 return <Dialog open onOpenChange={open=>{if(!open)close()}}>
  <DialogContent className="app-dialog om-dialog psl-dialog">
   <DialogHeader className="text-left"><DialogTitle>剧情参与记录</DialogTitle>
    <DialogDescription>只看正式参与，不含试阅和选项。两篇共用第一卷奖励，每人合并显示。时间为马德里当地时间。</DialogDescription>
   </DialogHeader>
   <div className="psl-tabs om-tabs" role="group" aria-label="按卷筛选">
    {tabs.map(([id,text])=><button type="button" key={id} aria-pressed={id===volume} onClick={()=>visit(id)}>{text}</button>)}
   </div>
   {error?<div className="psl-empty om-empty om-scroll" role="alert">{error}<button type="button" onClick={()=>visit(volume,cursors)}>重试</button></div>:
    !current?<p className="psl-empty om-empty om-scroll" role="status">正在读取参与记录…</p>:
    current.rows.length?<ul className="psl-list om-list om-scroll" tabIndex={0} aria-label="参与球友">{current.rows.map((row,i)=><Participant key={i} row={row}/>)}</ul>:
     <p className="psl-empty om-empty om-scroll" role="status">{cursors.length?'本页已无记录，请刷新。':'暂无正式参与记录。'}</p>}
   <div className="psl-pages">
    <button type="button" disabled={!cursors.length} onClick={()=>visit(volume,cursors.slice(0,-1))}>上一页</button>
    <span aria-live="polite">第 {cursors.length+1} 页</span>
    <button type="button" disabled={!current?.nextCursor} onClick={()=>current?.nextCursor&&visit(volume,[...cursors,current.nextCursor])}>下一页</button>
    <button type="button" onClick={()=>visit(volume)}>刷新</button>
   </div>
  </DialogContent>
 </Dialog>;
}
