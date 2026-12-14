'use client';
import {PetPlaybook} from './pet-playbook';
import {useEffect,useRef,useState} from 'react';
import type {ClubData} from '../lib/contracts/club';
import {petInfo,type PetKind} from '../lib/domain/pet-catalog';
import {replayTrial,trialChoice,trialForecast,trialSlots,trialTeamIssue,trialTrait,weeklyChallenge,weeklyDates,weeklyLoans,type Challenge,type TrialMove,type TrialRun,type TrialSlot,type TrialTeam} from '../lib/domain/pet-weekly';
import {PetMark} from './pet-mark';
import {weeklyPrizeLabel} from '../lib/domain/pet-weekly-reward';
import './pet-weekly.css';

type Pets=ClubData['treasureShop']['pets'];
type Props={pets:Pets;busy:boolean;run:(action:string,payload:Record<string,unknown>)=>Promise<unknown>;exit:()=>void};
type Roster=[string|null,string|null,string|null];
type Attempt={week:number;roster:Roster;team:TrialTeam;moves:TrialMove[]};
const label=(kind:PetKind)=>petInfo(kind)!.label;
const allyStat=(kind:PetKind,c:Challenge)=>{
 const t=trialTrait(kind);
 return c.id==='stone'?t.ward+' '+t.block:c.id==='break'?'破势 '+t.force:'清瘴 '+t.purge;
};

function RosterEditor({pets,roster,team,update,c}:{pets:Pets;roster:Roster;team:TrialTeam;update:(roster:Roster)=>void;c:Challenge}){
 const options=(list:Pets['items']|Pets['storage'],slot:TrialSlot)=>list.filter(p=>p.stage!=='egg'&&!p.away).map(p=>
  <option key={p.id} value={p.id} disabled={p.id!==roster[slot]&&roster.includes(p.id)}>{p.name} · {label(p.kind)}{roster[slot]!==p.id?' · '+allyStat(p.kind,c):''}</option>);
 return <section className="pwk-panel">
  <div className="pwk-row"><h2>试炼阵容</h2><button type="button" className="pwk-link" onClick={()=>update([null,null,null])} disabled={roster.every(id=>!id)}>恢复借宠</button></div>
  <p>默认借宠就能通关。可直接用仓库、背包里的灵宠影身，按试炼主系分工，不看等级和品级。</p>
  {trialSlots.map(slot=>{
   const kind=team[slot],id=roster[slot],stored=pets.storage?.some(p=>p.id===id);
   return <label className="pwk-picker" key={slot}>
    <PetMark kind={kind} stage="ascend" size="ring"/>
    <span><small>{!id?'借宠':stored?'仓库':'背包'} · {trialTrait(kind).element}系{kind==='arceus'?'专长（仅试炼）':''}</small>
     <select aria-label={'第'+(slot+1)+'位灵宠'} value={id??''} onChange={e=>{
      const next:Roster=[...roster];next[slot]=e.target.value||null;update(next);
     }}>
      <option value="">{label(weeklyLoans[slot])}{id?' · 借宠 · '+allyStat(weeklyLoans[slot],c):''}</option>
      <optgroup label="仓库影身">{options(pets.storage??[],slot)}</optgroup>
      <optgroup label="背包影身">{options(pets.items,slot)}</optgroup>
     </select>
    </span>
    <strong>{allyStat(kind,c)}</strong>
   </label>;
  })}
 </section>;
}
function Gauge({name,value,max}:{name:string;value:number;max:number}){
 return <div className="pwk-gauge"><div className="pwk-row"><span>{name}</span><b>{value}/{max}</b></div><progress aria-label={name} value={value} max={max}/></div>;
}
function Journal({state}:{state:TrialRun}){
 return state.logs.length>0?<details className="pwk-journal"><summary>逐轮记录 · {state.logs.length} 轮</summary>
  <ol>{state.logs.map((line,i)=><li key={i}>{line}</li>)}</ol>
 </details>:null;
}
function TrialBoard({state,c,team,act,slot,choose}:{state:TrialRun;c:Challenge;team:TrialTeam;act:(move:TrialMove)=>void;slot:TrialSlot;choose:(slot:TrialSlot)=>void}){
 const forecast=trialForecast(c,state)!;
 const extra=forecast.charge?'剩余韧性 '+forecast.charge:c.id==='road'?'瘴气 '+forecast.fog+' 层':state.boost?'蓄势 +2':'';
 return <>
  <section className="pwk-panel pwk-round" aria-live="polite">
   <div className="pwk-meters">
    <Gauge name={c.id==='stone'?'碑力':c.id==='road'?'幼兽气血':'阵心'} value={state.hp} max={c.hp}/>
    <Gauge name={c.progress} value={state.progress} max={c.need}/>
   </div>
   <div className="pwk-omen"><div><small>第 {state.turn+1} / {c.waves.length} 轮</small><b>{forecast.now}</b></div>
    <span>{extra}{state.boost&&forecast.charge?' · 蓄势 +2':''}</span></div>
   <p>下一轮：{forecast.next}</p>
   <div className="pwk-last">{state.logs.at(-1)??'选一只灵宠，再点招式。每轮只有一只出招，其他两只各回 1 点灵力。'}</div>
  </section>
  <div className="pwk-allies" role="group" aria-label="本轮出招灵宠">
   {trialSlots.map(i=><button type="button" key={i} aria-pressed={i===slot} aria-label={'第'+(i+1)+'位 '+label(team[i])+'，'+allyStat(team[i],c)+'，灵力 '+state.energy[i]+'/2'} onClick={()=>choose(i)}>
    <PetMark kind={team[i]} stage="ascend" size="entry"/>
    <b>{label(team[i])}</b><small>{allyStat(team[i],c)}</small><span>灵力 {state.energy[i]}/2</span>
   </button>)}
  </div>
  <div className={'pwk-skills pwk-grid-'+c.skills.length}>
   {c.skills.map(skill=>{
    const move={slot,skill},option=trialChoice(c,state,team,move);
    return <button type="button" key={skill} disabled={!!option.why} onClick={()=>act(move)}>
     <b>{option.name}</b><span>耗 {option.cost} 灵力</span><small>{option.why||option.detail}</small>
    </button>;
   })}
  </div>
  <details className="pwk-journal"><summary>过关提示与轮换规则</summary><p>{c.tip}</p><p>每轮可换一只出招，不消耗行动。未行动的两只各恢复 1 点灵力，上限 2 点。</p></details>
  <Journal state={state}/>
 </>;
}

/** 失败与重练只在本机演算。首次胜利提交行动，服务端重算并存档；领奖走另一笔幂等事务。 */
export default function WeeklyTrial({pets,run,busy,exit}:Props){
 const status=pets.weeklyTrial;
 const [roster,setRoster]=useState<Roster>([null,null,null]),[attempt,setAttempt]=useState<Attempt|null>(null);
 const [slot,choose]=useState<TrialSlot>(0),[saving,setSaving]=useState(false),[error,setError]=useState('');
 const [receipt,setReceipt]=useState<{week:number;claimed:boolean}|null>(null);
 const lock=useRef(false),body=useRef<HTMLDivElement>(null);
 const week=status?.week??0,c=weeklyChallenge(week),dates=weeklyDates(week);
 const expired=!!attempt&&attempt.week!==week;
 const state=attempt&&!expired?replayTrial(c,attempt.team,attempt.moves):null;
 const view=expired?'expired':state?.phase??'lobby';
 useEffect(()=>{body.current?.scrollTo?.(0,0)},[view,week]);
 if(!status)return <button type="button" onClick={exit}>试炼暂不可用，返回副本</button>;
 const cleared=status.cleared||receipt?.week===week,claimed=status.claimed||receipt?.week===week&&receipt.claimed;
 const rosterPets=[...pets.items,...(pets.storage??[])].filter(p=>p.stage!=='egg'&&!p.away);
 const ally=(i:TrialSlot)=>rosterPets.find(p=>p.id===roster[i])?.kind??weeklyLoans[i];
 const team:TrialTeam=[ally(0),ally(1),ally(2)];
 const issue=roster.some(id=>id&&!rosterPets.some(p=>p.id===id))?'阵容已变，请重新选宠或恢复借宠。':trialTeamIssue(c,team);
 const lobby=()=>{setAttempt(null);setError('');choose(0)};
 const start=()=>{if(!issue){setAttempt({week,roster,team,moves:[]});setError('');choose(0)}};
 const save=async(proof?:Attempt)=>{
  if(lock.current||busy||claimed||(proof&&cleared))return;
  lock.current=true;setSaving(true);setError('');
  try{
   const response=await run(proof?'petWeeklyClear':'petWeeklyClaim',proof?{week:proof.week,roster:proof.roster,moves:proof.moves}:{week}) as {ok?:boolean};
   if(!response?.ok)throw new Error('未收到试炼回执，请重试');
   setReceipt({week,claimed:!proof});
  }catch(e){setError(e instanceof Error?e.message:'试炼暂未存好，请重试')}
  finally{lock.current=false;setSaving(false)}
 };
 const act=(move:TrialMove)=>{
  if(!attempt||expired||state?.phase!=='play')return;
  const next={...attempt,moves:[...attempt.moves,move]},result=replayTrial(c,next.team,next.moves);
  if(result.invalid)return;
  setAttempt(next);
  if(result.phase==='win'&&!cleared)void save(next);
 };
 const reward=<div className="pwk-prize">
  <div><small>{claimed?'本周奖励已领取':cleared?'本周已通关':'每周首次通关'}</small><b>{weeklyPrizeLabel(status.rewardCoins)}</b></div>
  {claimed?<strong>已入储物戒</strong>:cleared?<button className="pwk-action" type="button" disabled={saving||busy} onClick={()=>void save()}>{saving?'领取中…':'领取奖励'}</button>:
   view==='win'&&attempt?<button className="pwk-action" type="button" disabled={saving||busy} onClick={()=>void save(attempt)}>{saving?'正在存档…':'重试存档'}</button>:<span>每周限领一次</span>}
 </div>;
 return <div className={'pwk pwk-'+c.id}>
  <header><button type="button" onClick={exit}>‹ 返回副本</button><b>每周山海试炼</b><span>{claimed?'已领取':cleared?'可领奖':'未通关'}</span></header>
  <div className="pwk-body" ref={body}>
   <div className="pwk-inner">
    <div className={'pwk-scene'+(view==='play'?' pwk-compact':'')}>
     <div><small>{dates.from} 至 {dates.to} · {label(c.enemy)}</small><h1>{c.name}</h1></div>
     <PetMark kind={c.enemy} stage="ascend" size="ring"/>
     <p>{c.goal}</p>
    </div>
    {view==='expired'?<section className="pwk-panel"><h2>山海卷已轮换</h2><p>上周的进度和未领取奖励已过期，新一周从头开始。</p>
     <button type="button" className="pwk-main" onClick={lobby}>查看本周试炼</button></section>:
     view==='play'&&state&&attempt?<><TrialBoard state={state} c={c} team={attempt.team} act={act} slot={slot} choose={choose}/>
      <button type="button" className="pwk-link" onClick={lobby}>放弃本局，重新布阵</button></>:
     view==='lobby'?<>
      {reward}
      <PetPlaybook name="山海试炼" tips={[
       ['布阵','三只都可借用，也可换成背包或仓库的灵宠影身。不看原宠等级或配招。'],
       ['轮换','每轮选一只出招，另外两只各回 1 点灵力，上限 2 点。先看目标和下轮预告。'],
       ['应对','护盾挡直接伤害，破势打断蓄力，清瘴再赶路。打断要清空韧性，不只看出招次数。'],
       ['领奖',`免费不限次，未通关退出不存档。首次通关联网存档，奖励在首次通关时锁定，马德里周一 00:00 前在此确认领取；旧存档仍按通关时的承诺。`]
      ]}/>
      <RosterEditor pets={pets} roster={roster} team={team} update={setRoster} c={c}/>
      <p className="pwk-hint">{c.tip}</p>
      {issue&&<p role="alert">{issue}</p>}
      <button type="button" className="pwk-main" disabled={!!issue||saving} onClick={start}>{cleared?'再练一次 · 无额外奖励':'开始试炼'}</button>
      <p className="pwk-sub">不限次，不消耗灵兽币、出征或练习次数，不改变灵宠气血及仓库位置。未通关时退出不保留本局。</p>
     </>:state?<><section className="pwk-panel pwk-result" role="status">
       <h2>{view==='win'?'试炼通关':'试炼未成'}</h2><b>{c.progress} {state.progress}/{c.need} · 用了 {state.turn} 轮</b>
       <p>{state.reason||(cleared?'可反复练习，不重复发奖。':'通关回执保存后可领取奖励。')}</p>
      </section>
      {view==='win'||cleared?reward:<p className="pwk-hint">{c.tip}</p>}
      <div className="pwk-row"><button type="button" className="pwk-link" disabled={saving} onClick={lobby}>重新布阵</button>
       <button type="button" className="pwk-main" disabled={saving||!!issue} onClick={start}>{view==='win'?'再练一次':'再试一次'}</button></div>
      <Journal state={state}/></>:null}
    {error&&!expired&&<p role="alert">{error}</p>}
    <footer>马德里时间 {dates.next}（周一）00:00 轮换<br/>通关存档、领奖都须在此之前完成，逾期不补发。</footer>
   </div>
  </div>
 </div>;
}
