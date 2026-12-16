'use client';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {BattleSpeed,DuelStage} from './pet-duel-stage';
import {teamFight} from '../lib/domain/pet-team-battle';
import {startDuel} from '../lib/domain/pet-duel-rules';
import type {LingxuFight} from '../lib/domain/lingxu';
import './pet-battle.css';
import './pet-duel.css';

/** 灵墟寻宝遇到妖兽时的战斗画面（2026-12-16 宗主）：服务器存下双方阵容和种子（lib/domain/lingxu-play.ts beastFight），
 * 这里用同一个团体斗法函数再打一次，在斗法的 3D 擂台上一招一招播；三只小妖轮流上场，倒下一只换下一只。
 * 播完（或点「跳过」）交回寻宝页面弹出结果卡。单独一个文件，寻宝页面用到时才下载斗法的代码。 */
export default function LingxuBattle({fight,onDone}:{fight:LingxuFight;onDone:()=>void}){
 const r=fight.replay!,finish=useRef(onDone);
 useEffect(()=>{finish.current=onDone});
 const done=useCallback(()=>finish.current(),[]);
 const final=useMemo(()=>{try{return teamFight([r.mine],r.foes,r.seed,r.v)}catch{return null}},[r]);
 const opening=useMemo(()=>startDuel([{playerId:'attacker',pets:[r.mine]},{playerId:'defender',pets:[...r.foes]}],r.seed>>>0,r.v),[r]);
 const [phase,setPhase]=useState<'intro'|'playing'|'result'>('intro'),[speed,setSpeed]=useState(1),[take,setTake]=useState(0);
 // 3D 没加载出来时可以重试：从头再播
 const again=useCallback(()=>{setTake(x=>x+1);setPhase('intro')},[]);
 const pack=r.foes.length>1;
 // 先亮出开场阵容，稍等再交给擂台一招一招播；播完停一下再交回结果卡
 useEffect(()=>{
  if(!final){done();return}
  if(phase==='intro'){const t=setTimeout(()=>setPhase('playing'),900);return()=>clearTimeout(t)}
  if(phase==='result'){const t=setTimeout(done,1300);return()=>clearTimeout(t)}
 },[phase,final,done,take]);
 const progress=useCallback((active:boolean)=>{if(!active)setPhase(p=>p==='playing'?'result':p)},[]);
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==='Escape')done()};addEventListener('keydown',key);return()=>removeEventListener('keydown',key)},[done]);
 if(!final)return null;
 const st=phase==='intro'?opening:phase==='playing'?{...opening,steps:final.steps}:final;
 return <div className="pb-replay lx-battle" role="dialog" aria-modal="true" aria-label="妖兽拦路">
  <div className="pb-replay-box" data-playing="">
   <p className="lx-battle-title">{pack?<>一群妖兽拦路：<b>{r.foes.map(f=>f.name).join('、')}</b></>:<>妖兽<b>「{r.foes[0].name}」</b>拦路</>}</p>
   <DuelStage key={take} st={st} you={0} names={['你','灵墟']} onPlaying={progress} speed={speed} retryReplay={again}
    corner={<button type="button" className="pb-skip" onClick={done}>跳过</button>}/>
   {phase==='result'&&<p className="lx-battle-end" aria-live="polite">{fight.won?'打赢了！':'没打过……'}</p>}
   <div className="pet-actions"><BattleSpeed speed={speed} change={setSpeed}/></div>
  </div>
 </div>;
}
