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
export default function ClubOverview({view,onClose,onReplay}:{view:Overview;onClose:()=>void;onReplay?:(log:Overview['battles'][number]['replay'])=>void}){
 const [tab,setTab]=useState<'members'|'battles'|'visits'>('members');
 const when=(t:number)=>new Intl.DateTimeFormat('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(t);
 const pet=(x:Overview['battles'][number]['attacker'])=>`${x.name}的${x.petName||label(x.kind)}`;
 const members=view.members??[];
 const rope={caught:'缚灵索捆走了败方',broke:'缚灵索被挣断',ward:'缚灵索被护主符挡下',taken:'夺灵索把败方的灵宠夺为己有'};
 return <Dialog open onOpenChange={o=>{if(!o)onClose()}}><DialogContent className="app-dialog">
  <DialogHeader className="text-left"><DialogTitle>全宗斗法与光顾</DialogTitle><DialogDescription>只有宗主能看。「球友」是每人的出征和被挑战次数；斗法和光顾各列最近 60 条，每位球友的斗法只保留最近 10 场，光顾每人每天对同一家只记一次。</DialogDescription></DialogHeader>
  <div className="ts-ring-tabs pb-overview-tabs" role="group" aria-label="记录种类"><button type="button" aria-pressed={tab==='members'} onClick={()=>setTab('members')}>球友 {members.length}</button><button type="button" aria-pressed={tab==='battles'} onClick={()=>setTab('battles')}>斗法 {view.battles.length}</button><button type="button" aria-pressed={tab==='visits'} onClick={()=>setTab('visits')}>光顾 {view.visits.length}</button></div>
  {tab==='members'&&<Members list={members} limits={view.limits} when={when}/>}
  {tab==='members'?null:tab==='battles'?(view.battles.length?<ul className="pb-logs">{view.battles.map(b=><li key={b.id}><div><b className={b.winner===0?'win':'lose'}>{b.winner===0?'攻胜':'守胜'}</b>{pet(b.attacker)}{b.rescue?'来营救，':''}{b.team?`带队团体挑战（${b.team} 对 ${b.team}）`:'挑战'}{pet(b.defender)}{b.knockout?' · 击倒':''}{b.rope?' · '+rope[b.rope]:''}<small>{when(b.at)}</small></div>{onReplay&&<button type="button" className="ghost" onClick={()=>onReplay(b.replay)}>回放</button>}</li>)}</ul>:<p className="pet-note">还没有人斗过法。</p>)
   :(view.visits.length?<ul className="pb-logs">{view.visits.map((v,i)=><li key={v.at+':'+i}><div>{v.by} 光顾了 {v.to} 的灵宠园<small>{when(v.at)}</small></div></li>)}</ul>:<p className="pet-note">还没有人光顾过别人的灵宠园。</p>)}
 </DialogContent></Dialog>;
}
/** 球友: each member's 出征 and 被挑战 today and this week (as the limits count them, so a 宗主重置 starts them again), and
 * the 累计 kept since 2026-12-11, which no reset clears. */
function Members({list,limits,when}:{list:Overview['members'];limits:Overview['limits'];when:(t:number)=>string}){
 if(!list.length)return <p className="pet-note">还没有正式球友。</p>;
 const day=(t:number)=>when(t).split(' ')[0];
 return <><p className="pet-note">出征次数最多攒 {limits.sortieCap} 次，用掉的每 {limits.sortieEvery} 分钟回来 1 次；每只灵宠每天最多被挑战 {limits.challengedPerDay} 次。今天和本周的次数宗主重置后从 0 算（重置也让出征次数马上攒满）；累计不受重置影响。被挑战多的排在前面。</p>
  <ul className="pb-logs pb-members">{list.map(m=><li key={m.playerId}><div><b className="pb-member-name">{m.name}</b>
   出征 今天 {m.sortiesToday} · 本周 {m.sortiesWeek}　被挑战 今天 {m.challengedToday} · 本周 {m.challengedWeek}
   <small>{m.tally?`累计（${day(m.tally.since)} 起）：出征 ${m.tally.sorties} 次，被挑战 ${m.tally.challenged} 次，其中守家输 ${m.tally.beaten} 次`:'累计：还没有记录'} · 灵宠总战绩 {m.wins} 胜 {m.losses} 负</small></div></li>)}</ul></>;
}
