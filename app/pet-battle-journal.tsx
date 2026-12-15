'use client';
import {useEffect,useId,useRef} from 'react';
import {useDialogHistory} from '../lib/client/club-navigation-react';
import {ropeLine} from '../lib/client/rope-result';
import type {ClubData} from '../lib/contracts/club';
import {petInfo} from '../lib/domain/pet-catalog';
import {botTierInfo} from '../lib/domain/pet-bot-tiers';
import {PetMark} from './pet-mark';
import './pet-battle-journal.css';

type Log=ClubData['treasureShop']['pets']['battle']['battles'][number];
type Props={
 battles:readonly Log[];expanded:boolean;toggle:()=>void;
 selected:string|null;open:(id:string)=>void;close:()=>void;
};
const shown=3;
const stamp=new Intl.DateTimeFormat('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
const species=(kind:string)=>petInfo(kind)?.label??'灵宠';

/** 个人战报取本人那一侧的视角；只展示服务器记下的结果，不按今天的规则重算。 */
function BattleLine({b,play,active}:{b:Log;play:()=>void;active:boolean}){
 const {side,team}=b,won=b.winner===side;
 const [mine,other,opponent]=side===0?[b.attacker,b.defender,b.defenderName]:[b.defender,b.attacker,b.attackerName];
 const own=mine.name||species(mine.kind),foe=species(other.kind),who=opponent||'对手';
 // 自己出招的单挑也有 team（甚至会有空的 moves）；只有多只上阵才是团体。
 const n=team?.attackers.length??1,group=n>1;
 const mode=b.bot?'人机·'+botTierInfo[b.bot].name:group?'团体 '+n+'v'+n:'单挑';
 const direction=side===0?'我方出征':'我方守家';
 // coins 是胜方入账（已含全胜加奖），fine 是败方实扣。不能把别人的奖励算成自己的。
 const delta=won?b.coins:-(b.fine??0);
 const when=stamp.format(b.at);
 const note=won&&b.outsideWinWindow?'开场不在奖励时段，未发胜利灵兽币':won&&b.coinsLimited?'已按每日胜利灵兽币上限结算':'';
 const rescued=b.rescue?(side===0?(won?'救回来了':'没能救回'):(won?'守住了':'被对方救走了')):'';
 return <li className={won?'win':'lose'}>
  <div className="pj-score">
   <strong>{won?'胜':'负'}</strong>
   <span>{mode}</span>
   <time dateTime={new Date(b.at).toISOString()}>{when}</time>
   <span className="pj-coins" data-delta={delta>0?'gain':delta<0?'cost':'none'}>{delta>0?'+':''}{delta} <span>灵兽币</span></span>
  </div>
  <div className="pj-pair">
   <div className="pj-side">
    <PetMark kind={mine.kind} stage={mine.stage} size="ring"/>
    <div><strong dir="auto">{own}</strong><span>{direction}</span></div>
   </div>
   <span className="pj-vs" aria-hidden="true">VS</span>
   <div className="pj-side pj-other">
    <PetMark kind={other.kind} stage={other.stage} size="ring"/>
    <div><strong>{foe}</strong><span dir="auto">{who}</span></div>
   </div>
  </div>
  <div className="pj-bottom">
   <div className="pj-facts">
    {team?<><span>击倒 {team.ends[1-side].filter(hp=>hp<=0).length} 只</span><span>倒下 {team.ends[side].filter(hp=>hp<=0).length} 只</span>
     {won&&(team.sweep||team.cleanWin)?<span className="pj-sweep">全胜</span>:null}
     {team.moves&&<span>{side===0?'自己出招':'对手出招'}</span>}</>:b.knockout?<span>{won?'击倒对方':'被击倒'}</span>:<span>未击倒</span>}
    {rescued&&<><span>{side===0?'营救':'对手营救'}</span><span>{rescued}</span></>}
   </div>
   <button type="button" className="pb-replay-go" aria-expanded={active} aria-haspopup="dialog"
    aria-label={`回放：${when}，${mode}，${direction}，${own}对阵${who}的${foe}，${won?'胜':'负'}`} onClick={play}>回放</button>
  </div>
  {note&&<p className="pj-note">{note}</p>}
  {b.rope&&<p className="pj-note">{ropeLine(b.rope,side)}</p>}
 </li>;
}

/** 只接管从本列表手动打开的回放；新战报自动播放、提醒和全宗记录各自原样处理。 */
export default function BattleJournal({battles,expanded,toggle,selected,open,close}:Props){
 const list=useRef<HTMLUListElement>(null),id=useId();
 const visible=expanded?battles:battles.slice(0,shown),wins=battles.filter(b=>b.winner===b.side).length;
 useDialogHistory(!!selected,active=>{if(!active)close()});
 useEffect(()=>{
  if(!selected||!list.current)return;
  const trigger=list.current.querySelector<HTMLButtonElement>('.pb-replay-go[aria-expanded=true]');
  const dialog=list.current.closest('.pb-section')?.querySelector<HTMLElement>(':scope > .pb-replay[role=dialog]');
  if(!dialog||!trigger)return;
  dialog.tabIndex=-1;dialog.focus({preventScroll:true});
  // 旧回放用 role=dialog 并非原生 dialog。只在从列表打开时把首尾键盘焦点留在弹层内。
  const cycle=(event:KeyboardEvent)=>{
   if(event.key!=='Tab')return;
   const controls=dialog.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
   const first=controls[0],last=controls[controls.length-1];
   if(!first||!last)return;
   if(event.shiftKey&&(document.activeElement===first||document.activeElement===dialog)){event.preventDefault();last.focus()}
   else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
  };
  dialog.addEventListener('keydown',cycle);
  return ()=>{dialog.removeEventListener('keydown',cycle);if(trigger.isConnected)trigger.focus({preventScroll:true})};
 },[selected]);
 return <>
  <h3 className="pb-sub pj-heading">斗法记录 <small>最近 {battles.length} 场</small><span>{wins} 胜 · {battles.length-wins} 负</span></h3>
  <ul className="pb-journal" aria-label="个人斗法记录" id={id} ref={list}>
   {visible.map(b=><BattleLine key={b.id} b={b} play={()=>open(b.id)} active={selected===b.id}/>)}
  </ul>
  {battles.length>shown&&<button type="button" className="pj-more" aria-expanded={expanded} aria-controls={id} onClick={toggle}>
   {expanded?`只看最近 ${shown} 场`:`看全部 ${battles.length} 场`}
  </button>}
 </>;
}
