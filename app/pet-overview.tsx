'use client';
import {useState} from 'react';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import type {petBattleView} from '../lib/domain/pet-battle';
import {petInfo} from '../lib/domain/pet-catalog';
import './pet-battle.css';

type BattleView=ReturnType<typeof petBattleView>;
const label=(kind:string)=>petInfo(kind)?.label??'灵宠';

/** 宗主：全宗斗法与光顾 — every battle and visit in the club, newest first (lib/domain/pet-battle.ts clubOverview). */
type Overview=NonNullable<BattleView['overview']>;
export default function ClubOverview({view,onClose}:{view:Overview;onClose:()=>void}){
 const [tab,setTab]=useState<'battles'|'visits'>('battles');
 const when=(t:number)=>new Intl.DateTimeFormat('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(t);
 const pet=(x:Overview['battles'][number]['attacker'])=>`${x.name}的${x.petName||label(x.kind)}`;
 const rope={caught:'缚灵索捆走了败方',broke:'缚灵索被挣断',ward:'缚灵索被护主符挡下',taken:'夺灵索把败方的灵宠夺为己有'};
 return <Dialog open onOpenChange={o=>{if(!o)onClose()}}><DialogContent className="app-dialog">
  <DialogHeader className="text-left"><DialogTitle>全宗斗法与光顾</DialogTitle><DialogDescription>只有宗主能看。各列最近 60 条；每位球友的斗法只保留最近 10 场，光顾每人每天对同一家只记一次。</DialogDescription></DialogHeader>
  <div className="ts-ring-tabs pb-overview-tabs" role="group" aria-label="记录种类"><button type="button" aria-pressed={tab==='battles'} onClick={()=>setTab('battles')}>斗法 {view.battles.length}</button><button type="button" aria-pressed={tab==='visits'} onClick={()=>setTab('visits')}>光顾 {view.visits.length}</button></div>
  {tab==='battles'?(view.battles.length?<ul className="pb-logs">{view.battles.map(b=><li key={b.id}><div><b className={b.winner===0?'win':'lose'}>{b.winner===0?'攻胜':'守胜'}</b>{pet(b.attacker)}{b.rescue?'来营救，':''}挑战{pet(b.defender)}{b.knockout?' · 击倒':''}{b.rope?' · '+rope[b.rope]:''}<small>{when(b.at)}</small></div></li>)}</ul>:<p className="pet-note">还没有人斗过法。</p>)
   :(view.visits.length?<ul className="pb-logs">{view.visits.map((v,i)=><li key={v.at+':'+i}><div>{v.by} 光顾了 {v.to} 的灵宠园<small>{when(v.at)}</small></div></li>)}</ul>:<p className="pet-note">还没有人光顾过别人的灵宠园。</p>)}
 </DialogContent></Dialog>;
}
