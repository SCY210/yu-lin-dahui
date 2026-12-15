'use client';
import {useState} from 'react';
import type {ClubData} from '../lib/contracts/club';
import type {CardContext} from './match-card';
import {petInfo,petStageNames} from '../lib/domain/pet-catalog';
import {battleElementLabel,petMaxHp,type FightStage} from '../lib/domain/pet-battle-rules';
import {botLevel,botLook,botRefreshMs,botTierInfo,botTiers} from '../lib/domain/pet-bots';
import {botHintSeen,rememberBotHint} from '../lib/client/feature-tour';
import {PetMark} from './pet-mark';
import {useMinuteClock} from './use-minute-clock';
import './pet-bots.css';

type BattleView=ClubData['treasureShop']['pets']['battle'];
type Mine={id:string;kind:string;stage:FightStage;level:number;name?:string};
type Run=(action:string,payload:Record<string,unknown>)=>Promise<unknown>;
const label=(kind:string)=>petInfo(kind)?.label??'灵宠';
const minutes=(ms:number)=>Math.max(1,Math.ceil(ms/60000));

/** 斗法人机（docs/PET_BOTS.md）：本人的三档傀儡。傀儡跟着「换出征的灵宠」变品阶和等级，种类和性格由服务器给的种子定，
 * 和服务器结算时生成的是同一只。打完照常回放，战报里对手写傀儡的名字。 */
export function BotBlock({battle,mine,why,open,run,busy,accountId}:{battle:BattleView;mine:Mine|undefined;why:string;open:CardContext['open'];run:Run;busy:boolean;accountId?:string}){
 const now=useMinuteClock(),bots=battle.bots,[hint,setHint]=useState(()=>!accountId||!botHintSeen(accountId)),[refreshing,setRefreshing]=useState(false);
 if(!bots)return null;
 const wait=bots.refreshAt&&bots.refreshAt>now?bots.refreshAt-now:0;
 const closeHint=()=>{setHint(false);if(accountId)rememberBotHint(accountId)};
 const foes=mine?botTiers.map((tier,i)=>{const look=botLook(bots.seeds[i],tier),level=botLevel(tier,mine.level);
  return {tier,i,...look,level,max:petMaxHp(look.kind,mine.stage,level),win:bots.rewards.win[i],fine:bots.rewards.fine[i]}}):[];
 const ask=(f:typeof foes[number])=>{if(!mine)return;
  open(`挑战人机 · ${botTierInfo[f.tier].name}`,'petBotBattle',{tier:f.tier,petId:mine.id},[],x=>({tier:x.tier,petId:x.petId}),
   `派「${mine.name||label(mine.kind)}」（${petStageNames[mine.stage]} Lv.${mine.level}）去和「${f.name}」（${petStageNames[mine.stage]} Lv.${f.level}，气血 ${f.max}/${f.max}）过招。`+
   `赢了得 ${f.win} 灵兽币，这一档换一只新傀儡；输了扣 ${f.fine} 灵兽币（不够就扣到 0）。算 1 次出征，气血照常消耗。`)};
 const refresh=async()=>{setRefreshing(true);try{await run('petBotRefresh',{})}catch{/* the page shows the server's message */}finally{setRefreshing(false)}};
 return <section className="pbot" aria-label="人机傀儡">
  <div className="pb-sub-row"><h3 className="pb-sub">人机傀儡 <small>不看等级差，赢了就有灵兽币</small></h3>
   <button type="button" className="ghost pbot-refresh" disabled={busy||refreshing||wait>0} onClick={()=>void refresh()}>{wait>0?`${minutes(wait)} 分钟后可换`:'换一批'}</button></div>
  {hint&&<div className="pbot-hint" role="note"><p>新玩法：遇上同级打不过、低级打了没奖励时，来和傀儡过招。三档难度得失不同，打赢的那一档马上换一只新的。</p>
   <button type="button" className="ghost" onClick={closeHint}>知道了</button></div>}
  {mine?<ul className="pbot-list">{foes.map(f=><li key={f.tier} className={'pbot-'+f.tier}>
   <em className="pbot-tier">{botTierInfo[f.tier].name}</em>
   <PetMark kind={f.kind} stage={mine.stage} size="entry"/>
   <b title={f.name}>{label(f.kind)}</b><small>{battleElementLabel(f.kind as never)} · {petStageNames[mine.stage]} Lv.{f.level}</small>
   <small>气血 {f.max}</small>
   <div className="pbot-stake"><span className="up">赢 +{f.win}</span><span className="down">输 −{f.fine}</span></div>
   <button type="button" className="secondary pb-foe-go" disabled={busy||!!why} onClick={()=>ask(f)}>挑战</button>
  </li>)}</ul>:<p className="pet-note">先孵出一只灵宠才能和傀儡过招。</p>}
  <details className="pbot-rules"><summary>人机说明</summary>
   <ul>
    <li>每位道友有自己的三只傀儡：简单比出征的灵宠低 {-botTierInfo.easy.levelGap} 级，普通低 {-botTierInfo.normal.levelGap} 级，困难高 {botTierInfo.hard.levelGap} 级，品阶相同；困难的种类多是稀有和山海灵宠。</li>
    <li>赢了按难度得灵兽币（{bots.rewards.win.join(' / ')}），输了按难度扣（{bots.rewards.fine.join(' / ')}），余额不够就扣到 0。不看胜利灵兽币时段，也不按以大欺小打折。</li>
    <li>和出征一样用掉 1 次出征次数、打完喘口气；气血照扣，被打空会重伤。赢了加亲密，但不算进灵宠的胜负。</li>
    <li>打赢的那一档马上换一只新傀儡；输了它还在，可以再来。「换一批」三档一起换，之后要等 {minutes(botRefreshMs)} 分钟。</li>
    <li>人机战报只在自己的战报里，不会通知别人，也不能套索羁押。</li>
   </ul></details>
 </section>;
}
