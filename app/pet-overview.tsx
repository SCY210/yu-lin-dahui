'use client';
import {useState} from 'react';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import type {petBattleView} from '../lib/domain/pet-battle';
import {petInfo} from '../lib/domain/pet-catalog';
import {fmt} from './form-fields';
import {RecordTag,RecordTime,revealRecord} from './owner-record';
import './pet-overview.css';

type BattleView=ReturnType<typeof petBattleView>;
const label=(kind:string)=>petInfo(kind)?.label??'灵宠';
type Overview=NonNullable<BattleView['overview']>;
const pet=(x:Overview['battles'][number]['attacker'])=>x.name+'的'+(x.petName||label(x.kind));
const rope={caught:'缚灵索捆走了败方',broke:'缚灵索被挣断',ward:'缚灵索被护主符挡下',taken:'夺灵索把败方的灵宠夺为己有'};

/** 保留服务端顺序。球友按被挑战次数，斗法、光顾按时间从新到旧。 */
export default function ClubOverview({view,onClose,onReplay}:{view:Overview;onClose:()=>void;onReplay?:(log:Overview['battles'][number]['replay'])=>void}){
 const [tab,setTab]=useState<'members'|'battles'|'visits'>('members');
 const members=view.members??[];
 return <Dialog open onOpenChange={o=>{if(!o)onClose()}}>
  <DialogContent className="app-dialog om-dialog om-overview">
   <DialogHeader className="text-left"><DialogTitle>全宗斗法与光顾</DialogTitle>
    <DialogDescription>仅宗主可见。斗法、光顾各列最近 60 条；每人保留最近 10 场斗法，光顾同一家每天只记一次。时间为马德里当地时间。</DialogDescription>
   </DialogHeader>
   <div className="om-tabs pb-overview-tabs" role="group" aria-label="记录种类">
    <button type="button" aria-pressed={tab==='members'} onClick={()=>setTab('members')}>球友 {members.length}</button>
    <button type="button" aria-pressed={tab==='battles'} onClick={()=>setTab('battles')}>斗法 {view.battles.length}</button>
    <button type="button" aria-pressed={tab==='visits'} onClick={()=>setTab('visits')}>光顾 {view.visits.length}</button>
   </div>
   <div key={tab} className="om-scroll" tabIndex={0} role="region" aria-label={tab==='members'?'球友战绩':tab==='battles'?'斗法记录':'光顾记录'}>
    {tab==='members'&&<Members list={members} limits={view.limits}/>}
    {tab==='battles'&&(view.battles.length?<ul className="om-list">{view.battles.map(b=>
     <li className="om-fight" key={b.id}>
      <div>
       <div className="om-row"><RecordTag tone={b.winner===0?'ok':'plain'}>{b.winner===0?'攻胜':'守胜'}</RecordTag><RecordTime at={b.at}/></div>
       <div className="om-match"><strong>{pet(b.attacker)}</strong>{b.rescue?'来营救，':''}{b.team?'带队团体挑战（'+b.team+' 对 '+b.team+'）':'挑战'}<strong>{pet(b.defender)}</strong>{b.knockout?' · 击倒':''}{b.rope?' · '+rope[b.rope]:''}</div>
      </div>
      {onReplay&&<button type="button" className="om-replay" onClick={()=>onReplay(b.replay)}>回放</button>}
     </li>
    )}</ul>:<p className="om-empty">还没有人斗过法。</p>)}
    {tab==='visits'&&(view.visits.length?<ul className="om-list">{view.visits.map((v,i)=>
     <li key={v.at+':'+i}><div className="om-row"><span><strong>{v.by}</strong> 光顾了 <strong>{v.to}</strong> 的灵宠园</span><RecordTime at={v.at}/></div></li>
    )}</ul>:<p className="om-empty">还没有人光顾过别人的灵宠园。</p>)}
   </div>
  </DialogContent>
 </Dialog>;
}

function Members({list,limits}:{list:Overview['members'];limits:Overview['limits']}){
 if(!list.length)return <p className="om-empty">还没有正式球友。</p>;
 return <>
  <details className="om-expand om-counts"><summary>按被挑战次数排列 · 统计规则</summary>
   <p className="om-detail">出征次数最多攒 {limits.sortieCap} 次，用掉的每 {limits.sortieEvery} 分钟回来 1 次；不限每天被挑战次数，守家不用喘口气。今天和本周的次数宗主重置后从 0 算（重置也让出征次数马上攒满）；累计不受重置影响。被挑战多的排在前面。</p>
  </details>
  <ul className="om-list">{list.map(m=><li key={m.playerId}>
   <details className="om-expand" onToggle={revealRecord}>
    <summary>
     <span className="om-row"><strong>{m.name}</strong><RecordTag>{m.wins} 胜 {m.losses} 负</RecordTag></span>
     <span className="om-member"><span>出征 今天 <b>{m.sortiesToday}</b> · 本周 <b>{m.sortiesWeek}</b></span>　<span>被挑战 今天 <b>{m.challengedToday}</b> · 本周 <b>{m.challengedWeek}</b></span></span>
    </summary>
    <div className="om-detail">{m.tally?'累计（'+fmt(m.tally.since,{month:'numeric',day:'numeric'})+' 起）：出征 '+m.tally.sorties+' 次，被挑战 '+m.tally.challenged+' 次，其中守家输 '+m.tally.beaten+' 次':'累计：还没有记录'} · 灵宠总战绩 {m.wins} 胜 {m.losses} 负</div>
   </details>
  </li>)}</ul>
 </>;
}
