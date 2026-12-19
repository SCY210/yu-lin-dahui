'use client';
import {PetPlaybook} from './pet-playbook';
import {useEffect,useState} from 'react';
import {PetMark} from './pet-mark';
import {TarnLandscape} from './tarn-landscape';
import {TarnFight} from './tarn-fight';
import {Roster,Rewards,Stamps,Store} from './tarn-panels';
import {localGet,localSet,useTarn} from './use-tarn';
import * as T from '../lib/domain/tarn';
import {deepZone,mirrorZone} from '../lib/domain/tarn-depths';
import type {TarnExchange} from '../lib/domain/tarn-exchange';
import {rewardPreview,type TarnRewards} from '../lib/domain/tarn-rewards';
import './pet-tarn.css';

type Props={actor:string;balance:number;selected?:string;exit:()=>void;legacy?:()=>void;/** 现在有首领战开着：入口不再写「旧」 */raidOn?:boolean;rewards?:TarnRewards;exchange?:TarnExchange};
type Scene='home'|'prepare'|'team'|'prizes'|'stamps'|'shop'|'confirm'|'guide'|'log';
const titles:Record<Scene,string>={home:'落羽潭',prepare:'整装入潭',team:'出战阵容',prizes:'奖励一览',stamps:'羽印与光环',shop:'月羽小筑',confirm:'确认入潭',guide:'引路灵灯',log:'最近战果'};
function remaining(left:number){
 const n=Math.ceil(Math.max(0,left)/1000);
 return Math.floor(n/60)+'分'+String(n%60).padStart(2,'0')+'秒';
}
function Guide({done,lead}:{done:()=>void;lead?:T.Companion}){
 const [step,setStep]=useState(0);
 const move=lead?.moves.find(m=>m.power>0)?.name??'灵光一击';
 const text=[
  ['出一招，蓄羽势','出招就能积攒 1 格羽势。没带普攻也能打，治疗和防御同样算出招。',move+' · 出招'],
  ['红光亮起，接住重击','敌人即将重击。点回羽免伤反击，再积攒 2 格羽势。回羽独立于灵宠配招。','回羽 · 挡住重击'],
  ['三格满，下招落羽','现在点任意自身招式，落羽会自动追加伤害，还能挡住重击。','落羽 · '+move],
  ['灯已点亮，潭门已开','正式入潭一次扣 10 灵兽币，三波共用。结算冷却 15 分钟。拿不准时，先用自己的灵宠免费试炼。','前往潭边']
 ];
 return <div className="ty-guide">
  <div className="ty-lantern"><span>✧</span></div>
  <div className="ty-sheet" key={step}>
   <small>{step<3?'初入落羽潭 · '+(step+1)+' / 3':'引路完成'}　免费 · 无奖励</small>
   <h2>{text[step][0]}</h2><p>{text[step][1]}</p>
   <div className="ty-energy"><small>羽势</small>{[1,2,3].map(i=><i key={i} className={i<=[0,1,3,1][step]?'on':''}/>)}</div>
   <button className={'ty-main '+(step===1?'ty-parry':'')} onClick={()=>step<3?setStep(step+1):done()}>{text[step][2]}</button>
  </div>
  {step<3&&<button className="ty-link" onClick={done}>跳过教程</button>}
 </div>;
}
export default function TarnPage({actor,balance,exit,legacy,raidOn,selected,rewards,exchange}:Props){
 const g=useTarn(actor,rewards,exchange),p=g.progress;
 const key='tarn-guide:1:'+actor;
 const [scene,setScene]=useState<Scene>(()=>localGet(key)?'home':'guide');
 const [leadId,leadSet]=useState<string>(),[allyId,allySet]=useState<string>(),[zoneId,setZone]=useState<number>();
 const zone=zoneId??p.zone;
 const [now,tick]=useState(()=>Date.now());
 const lead=g.pets.find(m=>m.id===(leadId??p.lead))??g.pets.find(m=>m.id===selected)??g.pets[0];
 const ally=g.pets.find(m=>m.id===(allyId??p.ally)&&m.id!==lead?.id);
 const r=g.run,result=g.result;
 const current=now+g.offset,cal=T.calendar(current),left=Math.max(0,p.readyAt-current);
 const visibleProfile=T.refresh({...p},current);
 const prize=rewardPreview(g.rewards,zone,visibleProfile.bonus>0);
 const z=T.zones[zone],open=T.unlocked(p,zone),depth=deepZone(zone);
 const resonance=p.equipped.reduce((v,i)=>v+T.moonResonance[T.rank(p.counts[i])],0);
 const scoutingMirror=zone===mirrorZone&&!p.wins[zone];
 const young=zone===2&&!p.equipped.some(i=>T.rank(p.counts[i])>=2)||!!depth&&resonance<144;
 const canPay=!!lead&&open&&!left&&balance>=T.cost&&!g.busy;
 const away=!!r||!g.visible,interval=left>0?1000:60000;
 useEffect(()=>{
  if(away)return;
  const reset=setTimeout(()=>tick(Date.now()),0);
  const id=setInterval(()=>tick(Date.now()),interval);
  return ()=>{clearTimeout(reset);clearInterval(id)};
 },[away,interval,g.offset]);
 function home(){g.clear();setScene('home')}
 function back(){
  if(result){home();return}
  if(scene==='home'){exit();return}
  if(scene==='team'||scene==='confirm')setScene('prepare');else home();
 }
 function guideDone(){localSet(key,'done');home()}
 function enter(free:boolean){
  if(!lead||g.busy)return;
  g.enter(zone,lead,ally,free,cal.tide);
 }
 const go=(s:Scene)=>()=>setScene(s);
 const heading=result?(g.trial?'试炼结果':'本局战果'):titles[scene];
 const hint=!open?'通关'+T.zones[zone-1]?.name+'后开放':!lead?'灵蛋尚未破壳':left?'冷却 '+remaining(left):balance<T.cost?'灵兽币不足':null;
 const nav=<header className="ty-bar"><button onClick={back} disabled={g.busy}>‹ {!result&&scene==='home'?'返回副本':'返回'}</button>
  <strong>{scene==='home'&&!result?'':heading}</strong><span>{p.coins} 月羽</span></header>;
 const intro=scene==='guide'&&!result&&!r;
 const camp=scene==='home'&&!result&&!r;
 const victory=result?.win;
 return <div className={'ty-root '+(camp||intro?'ty-clear':'')+(r?' ty-inbattle':'')}>
  <TarnLandscape/>
  {g.error?<div className="ty-content"><header className="ty-bar"><button onClick={exit}>‹ 返回副本</button><b>灵讯中断</b></header>
   <div className="ty-buy"><h2>同步副本进度</h2><p role="alert">{g.error}</p>
   <button disabled={g.busy} className="ty-main" onClick={()=>void g.retry()}>重试上次操作</button>
   <button disabled={g.busy} onClick={()=>void g.sync(true)}>放弃未提交操作，读取存档</button></div></div>:
   !g.loaded?<div className="ty-content">{nav}<div className="ty-buy"><p role="status">正在读取灵宠和入潭记录…</p></div></div>:
   r?<TarnFight g={g} r={r} exit={exit}/>:
   <div className="ty-content">
    {nav}
    {result?<div className="ty-pane">
      <div className="ty-scroll"><div className="ty-sheet ty-result"><small>{T.zones[result.zone].name} · 第 {result.wave+1} 波 · {result.turns} 回合</small>
      <h2>{victory?'三波已破':result.quit?'归岸休整':'惜败归岸'}</h2>
      {g.trial?<p>免费试炼 · 无消耗、无奖励、不计冷却。</p>:victory?<><h3>+{result.gain} 月羽</h3>
       <p>基础 {result.base}　加赠 {result.bonus}　引潮 {result.risk}　转化 {result.extra}</p>
       <div className="ty-drops">{result.drops.map((id,i)=><span key={i}>{T.seals[id].name} ×1</span>)}</div>
       {result.luna&&<h3>月羽天轮 · 永久光环</h3>}{result.first&&T.zones[result.zone+1]&&<p>已解锁{T.zones[result.zone+1].name}。</p>}</>:
       <p>本次没有掉落，保留每日加赠与保底进度。入场费不退。</p>}
      {!victory&&!result.quit&&<p>{result.wave===2&&result.zone>=2?(deepZone(result.zone)?.hint??'先强化羽印，在 9 回合内多次触发落羽。'):'看到重击先回羽，气血不足时优先选择灵泉或甘露。'}</p>}
      </div></div>
      {!g.trial&&<p className="ty-note">本局已扣 10 灵兽币 · {left?'剩余冷却 '+remaining(left):'冷却结束'}</p>}
      <button className="ty-main" onClick={home}>回到潭边</button>
     </div>:intro?<Guide done={guideDone} lead={lead}/>:camp?
     <section className="ty-camp">
      <div className="ty-title"><small>灵 宠 试 炼</small><h1>落羽潭</h1><p>一灯引路　潮起三重</p></div>
      <div className="ty-dock">
       <div className="ty-daily"><span>{T.tides[cal.tide][0]} · {T.tides[cal.tide][1]}</span><b>加赠 {visibleProfile.bonus} 次</b></div>
       <button className="ty-main" onClick={go('prepare')}>整装入潭　›</button>
       <small>{left?'冷却 '+remaining(left)+' · 可免费试炼':'确认才扣 10 灵兽币 · 三波共用 · 冷却 15 分钟'}</small>
       <div className="ty-menu">
        <button onClick={go('prizes')}><i>✧</i>奖励一览</button>
        <button onClick={go('stamps')}><i>❖</i>羽印</button>
        <button onClick={go('shop')}><i>⌂</i>月羽小筑</button>
       </div>
       <div className="ty-links"><button onClick={go('guide')}>重温教程</button><button onClick={go('log')}>战果</button>{legacy&&<button onClick={legacy}>{raidOn?'首领战（开着）':'旧首领战'}</button>}</div>
      </div>
     </section>:
     <section className="ty-pane" key={scene}>
      {scene==='prizes'?<Rewards g={{...g,progress:visibleProfile}} back={home}/>:scene==='team'?
       <Roster g={g} back={back} lead={lead} ally={ally} change={(a,b)=>{leadSet(a);allySet(b)}}/>:
       scene==='shop'?<Store g={{...g,progress:visibleProfile}} back={home}/>:scene==='stamps'?<Stamps g={g} back={home}/>:
       scene==='log'?<><div className="ty-scroll">{!p.log.length&&<p className="ty-sheet">尚无战果。正式入潭后记录最近 12 局。</p>}
        {p.log.map(item=><div className="ty-row" key={item.at}><span>{T.zones[item.zone].name} · {item.win?'通关':item.quit?'放弃':'落败'}<small>{new Date(item.at).toLocaleString('zh-CN',{timeZone:'Europe/Madrid'})}</small></span><b>+{item.gain} 月羽</b></div>)}</div><button onClick={home}>回到潭边</button></>:
       scene==='confirm'?<div className="ty-buy"><small>正式入潭 · {z.name}</small><h2>花费 10 灵兽币</h2>
        <p>{lead?.name}{ally?' 与 '+ally.name:' · 单宠'}　余额 {balance} 灵兽币</p>
        <p>通关可得 {prize.moons} 月羽、至少 {prize.marks} 枚羽印{prize.bonus?'（含加赠）':''}。</p>
        <p>一局三波，成功、失败或放弃后冷却 15 分钟。失败或放弃不退费，没有掉落。</p>
        {young&&<p className="ty-danger">{depth?'建议佩戴两枚三阶羽印，可先免费试炼。':'当前羽印还不足以在九回合内击破月渊首领，建议先免费试炼。'}</p>}
        {!g.persistent&&<p>本机无法保存草稿，离开后只能恢复到最近一波。</p>}
        <button className="ty-main" disabled={!canPay} onClick={()=>enter(false)}>{g.busy?'正在确认…':'确认入潭 · 10 灵兽币'}</button>
        <button disabled={g.busy} onClick={back}>再想想</button></div>:
       <><div className="ty-switch ty-zones" role="group" aria-label="选择潭境">
         {T.zones.map((x,i)=><button key={x.name} aria-pressed={zone===i} onClick={()=>setZone(i)}>
          {x.name}<small>{!T.unlocked(p,i)?'未开':p.wins[i]?'已过':'可战'}</small>
         </button>)}</div>
        <div className="ty-scroll">
         <PetPlaybook name="落羽潭" tips={[
          ['入潭','带自己已破壳的灵宠，可先免费试炼任一境，不领奖、不解锁。正式通关前一境才解锁下一境。'],
          ['阵容','主战一只，可再带一只协战一次。深层建议佩戴两枚高阶羽印。'],
          ['读招',depth?'看高亮节拍，重击时留意回羽是否可用。羽势满三格，下一次主动招式触发落羽，协战不触发。':'看敌方下一招，重击时留意回羽是否可用；攒满三格羽势后，用主动招式触发落羽。'],
          ['结算',`正式一局三波，入场 ${T.cost} 灵兽币。胜得月羽和羽印，失败或放弃不退费、无掉落。结局后冷却 ${T.rest/60000} 分钟，不扣正式气血。`]
         ]}/>
         <div className={'ty-sheet'+(depth?' ty-depth'+(zone===mirrorZone?' mirror':''):'')}>
          <small>第 {zone+1} 境　·　{p.wins[zone]??0} 胜</small>
          <h2>{z.name}{depth?' · '+depth.title:''}</h2>
          {depth&&<small>{depth.foe} · {depth.boss[0]} 气血 · 限 {T.moonTurns} 回合</small>}
          <p>{scoutingMirror?'首领开场就重击。合镜时直伤减半，留意镜面变化和下一招预告。':z.hint}</p>
          {depth&&!scoutingMirror&&<div className="ty-sequence">{depth.beats.map(x=><span key={x}>{x}</span>)}</div>}
          <p><b>通关 {prize.moons} 月羽</b> · 至少 {prize.marks} 枚羽印</p>
          {zone===2&&<small>首领气血 800 · 每次落羽破月 +{resonance}</small>}
          {depth&&<small>落羽破月 +{resonance} · {scoutingMirror?'抓准破绽':depth.beats[depth.release]}再加 {depth.bonus}</small>}
         </div>
         <button className="ty-row" onClick={go('team')}>{lead&&<PetMark kind={lead.kind} stage={lead.stage} size="entry"/>}
          <span><b>{lead?lead.name+' · Lv.'+lead.level:'还没有可出战的灵宠'}</b><small>{ally?'协战 · '+ally.name:lead?'单宠出战 · 可选一只协战':'灵蛋破壳后放入背包'}</small></span><i>换阵 ›</i></button>
         <p className="ty-note">{lead?.moves.map(m=>m.name).join(' · ')}</p>
         <p className="ty-note">九卷新秘术仅在斗法、约战和演武生效。入潭自动用本命招式补位，不改变原配招。</p>
         {young&&<p className="ty-warn">{depth?'建议带两枚三阶羽印和一只协战宠。':'建议先强化两枚羽印。'}低阶羽印可先免费试打。</p>}
         {p.equipped.length>0&&<p className="ty-note">已佩戴 {p.equipped.map(i=>T.seals[i].name+T.rank(p.counts[i])+'阶').join(' · ')}</p>}
        </div>
        <div className="ty-enter">
         <button disabled={!lead||g.busy} onClick={()=>enter(true)}>免费试炼</button>
         <button className="ty-main" disabled={!canPay} onClick={go('confirm')}>{hint||'入潭 · 10 灵兽币'}</button>
        </div>
        <small className="ty-note">试炼不消耗灵兽币，无掉落，不计冷却。</small></>}
     </section>}
   </div>}
 </div>;
}
