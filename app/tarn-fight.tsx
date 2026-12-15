import {useEffect,useEffectEvent,useRef,useState} from 'react';
import {lion} from '../lib/domain/pet-crystallion';
import {TarnArena} from './tarn-arena';
import {localGet,localSet,type useTarn} from './use-tarn';
import * as T from '../lib/domain/tarn';
import {beat,deepBoss,hiddenCounter,mirrorZone,shutMirror,strikeBonus} from '../lib/domain/tarn-depths';
import {initialTarnRewards} from '../lib/domain/tarn-rewards';

type Game=ReturnType<typeof useTarn>;
function bar(n:number,max:number,name:string){
 return <div className="ty-vital"><div><b>{name}</b><span>{n} / {max}</span></div><progress max={max} value={n}/></div>;
}
export function TarnFight({g,r,exit}:{g:Game;r:T.Run;exit:()=>void}){
 const [leave,setLeave]=useState(false),[fast,setFast]=useState(()=>localGet('tarn-fast')==='1');
 const [light,setLight]=useState(()=>localGet('tarn-light')==='1'||matchMedia('(prefers-reduced-motion: reduce)').matches);
 const [help,setHelp]=useState(false),[delay,setDelay]=useState(false);
 const auto=g.auto,choosing=r.phase==='choice',lead=r.team.lead,foe=T.foeOf(r),en=T.intent(r);
 const last=useRef(0);
 const wait=()=>{last.current=Date.now();setDelay(true)};
 useEffect(()=>{if(!delay)return;const id=setTimeout(()=>setDelay(false),light?155:fast?460:660);return ()=>clearTimeout(id)},[delay,fast,light]);
 function cast(id:string){
  if(g.busy||delay||Date.now()-last.current<140)return;
  wait();g.play(id);
 }
 const locked=g.busy||!g.visible||!!g.error||leave||help;
 const go=useEffectEvent(()=>{if(r.phase==='fight')cast(T.suggest(r));else if(choosing)g.pick(T.recommend(r))});
 useEffect(()=>{
  if(!auto||locked||delay||!['choice','fight'].includes(r.phase))return;
  const timer=setTimeout(()=>{if(!document.hidden)go()},choosing?1150:fast?210:460);
  return ()=>clearTimeout(timer);
 },[auto,locked,fast,delay,choosing,r]);
 const marks=T.available(r),rows=lead.moves.slice();
 if(marks[0]&&!rows.some(m=>m.id===marks[0].id))rows.push(marks[0]);
 const counter=T.action(r,'parry'),aid=T.action(r,'aid'),moon=r.zone===2&&r.wave===2;
 const prizes=r.rewards??initialTarnRewards,boss=deepBoss(r),bonus=strikeBonus(r);
 const cue=bonus&&r.energy===3?(r.zone===mirrorZone?'破镜':'截浪')+' +'+bonus:
  en.heavy?counter?r.zone===mirrorZone&&boss?'回羽开镜':'回羽可挡':r.energy===3?'落羽可挡':'回羽冷却':
  shutMirror(r)?'合镜 · 直伤减半':r.energy===3?'下招落羽':'羽势 '+r.energy+'/3';
 const close=()=>{g.setAuto(false);setLeave(true)};
 const autoButton=<button aria-pressed={auto} onClick={()=>g.setAuto(!auto)}>{auto?'接管':'托管本局'}</button>;
 return <div className="ty-content ty-battle">
  <header className="ty-bar"><button onClick={close}>‹ 离开</button>
   <b>{g.trial?'试炼 · ':''}{T.zones[r.zone].name}　{r.wave+1}/3</b>
   <button onClick={()=>{g.setAuto(false);setHelp(true)}}>战斗说明</button>
  </header>
  {leave||help?<div className="ty-pane">
   <div className="ty-scroll">{leave?<div className="ty-sheet"><h2>{g.trial?'离开试炼':'暂别落羽潭'}</h2>
    <p>{g.trial?'试炼不扣灵兽币，不发奖励，不会进入冷却。':'返回斗法会保留进度。主动放弃则结束本局，10 灵兽币不退，冷却 15 分钟。'}</p></div>:
    <><div className="ty-sheet"><h3>{foe.name} · {r.turn} 回合</h3><p>{foe.tip}</p>
     <p>出招蓄 1 格羽势，重击时回羽免伤并蓄 {r.mob===3?3:2} 格。满 3 格后下次自身出招自动触发落羽，能挡住重击。协战每局一次。</p>
     <p>{T.tides[r.tide].join(' · ')}。{r.risks?'已引潮 '+r.risks+' 次，成功回羽再回 '+T.undertow[r.zone]+' 气血。':''}</p>
     {moon&&<p>本波限 9 回合。落羽每次额外造成 {r.resonance} 点破月伤害。</p>}
     {boss&&<p>每三招一轮，限 {T.moonTurns} 回合。落羽破月 +{r.resonance}，{boss.beats[boss.release]}再加 {boss.bonus+(r.mob===3?hiddenCounter:0)}。协战不触发落羽。</p>}
     {r.zone===1&&<p>深潭招式治疗减半，普通减伤上限 15%。回羽和落羽不受影响。</p>}</div>
     <div className="ty-sheet"><h3>当前配招</h3>{lead.moves.map(m=><p key={m.id}>{m.name} · {m.lv} 级　{m.effect==='rebirth'?'被动，不占用出招':m.cd?'冷却 '+(m.cd-1)+' 回合':'随时可用'}</p>)}</div>
    </>}</div>
   {leave&&!g.trial&&<button onClick={exit} disabled={g.busy}>保留进度，返回斗法</button>}
   {leave&&<button disabled={g.busy} className="ty-danger" onClick={()=>g.quit()}>{g.trial?'结束试炼':'确认放弃本局'}</button>}
   <button className="ty-main" onClick={()=>{setLeave(false);setHelp(false)}}>继续战斗</button>
  </div>:<>
   <div className={'ty-stage '+(choosing?'ty-hidden':'')}>
    <TarnArena r={r} shot={g.shot} aura={g.progress.aura} light={light} fast={fast||auto}/>
    <div className="ty-vitals">{bar(r.hp,r.max,lead.name)}{bar(r.enemy,r.enemyMax,foe.name)}</div>
    {boss?<div className="ty-sequence ty-beats" aria-label={boss.title+'节拍'}>
     <b>{Math.min(T.moonTurns,r.turn)}/{T.moonTurns}</b>
     {boss.beats.map((text,i)=><span key={text} aria-current={i===beat(r)?'step':undefined}>
      {i!==beat(r)||i!==boss.release?text:!bonus?(r.zone===mirrorZone?'镜未开':'未截浪'):
       r.energy===3?text:r.zone===mirrorZone?'镜已开':'羽势不足'}
     </span>)}
    </div>:<div className="ty-round">{moon?'破月 '+Math.min(9,r.turn)+'/9':r.armor?'甲壳 · 减伤一半':'回合 '+r.turn}</div>}
   </div>
   {choosing?<div className="ty-pane ty-picks">
    <div className="ty-scroll"><h2>{r.wave===0?'越过灯火':'踏碎青岩'}</h2>
    <p>余血 {r.hp}/{r.max} · 选一项带入下一波</p>
    {!g.busy?r.picks.map(id=><button key={id} onClick={()=>{g.setAuto(false);g.pick(id)}} className={'ty-row '+(id==='tide'?'ty-risk':'')}>
     <span><b>{T.gifts[id][0]}{T.recommend(r)===id?' · 推荐':''}</b><small>{T.gifts[id][1]}{id==='tide'?' 回羽再回 '+T.undertow[r.zone]+' 气血。':''}
      {id==='tide'&&!g.trial&&`通关多得 ${prizes.risk} 月羽${r.risks?'、'+prizes.doubleMarks+' 枚羽印':''}。`}</small></span><i>›</i>
    </button>):<p>正在确认本波战果…</p>}</div>{autoButton}
   </div>:r.phase==='fight'?<div className="ty-controls">
    <p className="ty-last" aria-live="polite">{r.latest||foe.tip}</p>
    <div className={'ty-intent '+(en.heavy?'heavy':'')}><div><b>{en.heavy?'重击':'普招'} · {en.name}</b> {en.damage} 伤害</div>
     <span>{cue}</span>
    </div>
    <div className="ty-moves">
     {rows.map(m=>{
      const a=T.action(r,m.id);
      if(!a&&rows.length>4)return null;
      const desc=a?[a.damage+a.dot?'伤害 '+(a.damage+a.dot):'',a.heal?'回血 '+a.heal:'',a.guard?'护体':a.fx==='lionWing'&&!r.guard?'当次减伤 '+lion.wall*100+'%':a.weak?'减攻':a.mark?'幻印':a.fx==='ember'?'蓄力':''].filter(Boolean).join(' · '):'';
      return <button key={m.id} disabled={!a||g.busy||delay} className={a?.charged?'ty-charge':''} onClick={()=>{g.setAuto(false);cast(m.id)}}>
       <b>{a?.charged?'落羽 · ':''}{a?.name||m.name}</b>
       <small>{a?desc||'羽势 +1':m.effect==='rebirth'?'被动':'冷却 '+(r.cool[m.id]||1)+' 回合'}</small>
      </button>;
     })}
     <button className={counter?'ty-counter':''} disabled={!counter||g.busy||delay} onClick={()=>{g.setAuto(false);cast('parry')}}>
      <b>回羽</b><small>{counter?'免伤 · 反击 '+counter.damage:en.heavy?'冷却 1 回合':'重击时可用'}</small></button>
     {r.team.ally&&<button disabled={!aid||g.busy||delay} onClick={()=>{g.setAuto(false);cast('aid')}}><b>协战 · {r.team.ally.name}</b><small>{aid?aid.move?.name:'本局已用'}</small></button>}
    </div>
    <div className="ty-tools">
     <button aria-pressed={light} onClick={()=>{localSet('tarn-light',light?'0':'1');setLight(!light)}}>{light?'轻量模式':'三维模式'}</button>
     <button onClick={()=>{localSet('tarn-fast',fast?'0':'1');setFast(!fast)}}>{fast?'快放':'常速'}</button>
     {autoButton}
    </div>
   </div>:<p className="ty-wait">正在确认战果…</p>}
  </>}
 </div>;
}
