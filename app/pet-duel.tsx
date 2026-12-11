'use client';
import {useEffect,useRef,useState} from 'react';
import type {ClubData} from '../lib/contracts/club';
import {petInfo} from '../lib/domain/pet-catalog';
import {duelEndText,duelStepText,openDuelRoom} from '../lib/client/pet-duel';

/** 灵宠约战 (docs/PET_DUEL.md) in the 斗法 section: ask someone, see where the duel stands, go into its room, and the
 * past duels with their moves. The room itself is app/pet-duel-room.tsx; an invitation to this member pops up on any
 * page (app/pet-duel-invite.tsx). */
type BattleView=ClubData['treasureShop']['pets']['battle'];
type Run=(action:string,payload:Record<string,unknown>)=>Promise<unknown>;
const label=(kind:string)=>petInfo(kind)?.label??'灵宠';
const reasonText=duelEndText;

export function DuelBlock({battle,run,busy}:{battle:BattleView;run:Run;busy:boolean}){
 // older club data (before 约战) has no `duel`: nothing to show
 return battle.duel?<Duel battle={battle} duel={battle.duel} run={run} busy={busy}/>:null;
}
function Duel({battle,duel:d,run,busy}:{battle:BattleView;duel:BattleView['duel'];run:Run;busy:boolean}){
 const [target,setTarget]=useState(''),[size,setSize]=useState(1),want=useRef(false),[shown,setShown]=useState<string|null>(null);
 const current=d.current;
 // the one who just asked goes into the room to wait, as soon as the invitation shows up
 useEffect(()=>{if(want.current&&current?.mine&&current.status==='invited'){want.current=false;openDuelRoom(current.id)}},[current]);
 const block=battle.block??(battle.busy?'活动进行中不能约战':'');
 const sizes=d.sizes.filter(n=>n<=Math.max(1,d.roster));
 const invite=()=>{if(target)void run('petDuelInvite',{targetId:target,size}).then(()=>{want.current=true}).catch(()=>undefined)};
 return <section className="pd-invite" aria-label="约战">
  <b>约战 <small>两人都在房间里，轮流亲自出招</small></b>
  {current?current.mine&&current.status==='invited'?<div className="pd-invite-row"><span>已邀请{current.toName}约战（各 {current.size} 只），等对方回应</span>
    <button type="button" className="secondary" onClick={()=>openDuelRoom(current.id)}>进房间等</button>
    <button type="button" className="ghost" disabled={busy} onClick={()=>void run('petDuelCancel',{duelId:current.id}).catch(()=>undefined)}>取消</button></div>
   :current.status==='accepted'?<div className="pd-invite-row"><span>和{current.mine?current.toName:current.fromName}的约战开始了</span><button type="button" className="primary" onClick={()=>openDuelRoom(current.id)}>进入房间</button></div>
   :<div className="pd-invite-row"><span>{current.fromName}邀你约战（各 {current.size} 只）</span>
    <button type="button" className="primary" disabled={busy} onClick={()=>void run('petDuelAnswer',{duelId:current.id,accept:true}).then(()=>openDuelRoom(current.id)).catch(()=>undefined)}>接受</button>
    <button type="button" className="ghost" disabled={busy} onClick={()=>void run('petDuelAnswer',{duelId:current.id,accept:false}).catch(()=>undefined)}>拒绝</button></div>
  :<div className="pd-invite-row">
    <select aria-label="约谁" value={target} onChange={e=>setTarget(e.target.value)}><option value="">选一位球友</option>{battle.opponents.map(o=><option key={o.playerId} value={o.playerId}>{o.name}</option>)}</select>
    <select aria-label="比几只" value={size} onChange={e=>setSize(Number(e.target.value))}>{sizes.map(n=><option key={n} value={n}>{n} 只对 {n} 只</option>)}</select>
    <button type="button" className="secondary" disabled={busy||!target||!!block||d.roster<size} onClick={invite}>约战</button>
   </div>}
  {!current&&(block||d.roster<1)&&<small className="pet-note">{block||'还没有能出战的灵宠'}</small>}
  <small className="pet-note">算一次出征。每招 20 秒，超时自动普通攻击；离开房间超过 20 秒算认输。约战里五行克制 ×1.3，可以换宠。</small>
  {d.logs.length>0&&<ul className="pb-logs">{d.logs.map(l=>{const you=l.side,won=l.winner===you,them=(1-you) as 0|1;
   return <li key={l.id}><span><b className={won?'win':'lose'}>{won?'胜':'负'}</b> 约战{l.names[them]} · {l.size} 只 · {reasonText[l.reason]}{won&&l.coins?` · +${l.coins} 羽币`:''}</span>
    <div className="pet-actions"><button type="button" className="ghost" aria-expanded={shown===l.id} onClick={()=>setShown(x=>x===l.id?null:l.id)}>{shown===l.id?'收起':'看过程'}</button></div>
    {shown===l.id&&<ol className="pd-log">{l.steps.map(x=><li key={x.n}>{duelStepText(x,you,l.names,[l.pets[0].map(p=>({name:p.name,kind:p.kind})),l.pets[1].map(p=>({name:p.name,kind:p.kind}))])}</li>)}</ol>}
    <small className="pet-note">{l.pets[you].map(p=>`${p.name||label(p.kind)} ${p.end}/${p.max}`).join('、')}</small></li>})}</ul>}
 </section>;
}
