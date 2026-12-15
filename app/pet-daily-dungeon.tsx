'use client';
import {PetPlaybook} from './pet-playbook';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {dungeonChoices,dungeonReward,type DungeonId,type DungeonStatus} from '../lib/domain/pet-daily-dungeon';
import {manualFight,type ManualMove} from '../lib/domain/pet-manual-battle';
import {readySkills} from '../lib/domain/pet-duel-rules';
import './pet-daily-dungeon.css';

const url='/api/pet-daily-dungeon';
const madrid=new Intl.DateTimeFormat('zh-CN',{timeZone:'Europe/Madrid',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
const key=(id:string)=>'yl-daily-dungeon:'+id;
function restored(id:string){try{
 const s=JSON.parse(sessionStorage.getItem(key(id))??'[]');
 return Array.isArray(s)&&s.length<=55?s as ManualMove[]:[];
}catch{return []}}
const saveMoves=(id:string,moves:ManualMove[])=>{try{sessionStorage.setItem(key(id),JSON.stringify(moves))}catch{}};
const clearMoves=(id:string)=>{try{sessionStorage.removeItem(key(id))}catch{}};
async function call(body?:object,signal?:AbortSignal):Promise<DungeonStatus>{
 const r=await fetch(url,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal}:{cache:'no-store',signal});
 const result=await r.json() as Partial<DungeonStatus>&{error?:unknown};
 if(!r.ok)throw Error(typeof result.error==='string'?result.error:'副本暂时不可用');
 if(!result||typeof result.now!=='number'||typeof result.open!=='boolean'||typeof result.resetAt!=='number'||!Array.isArray(result.windows))throw Error('没有收到完整副本状态，请重试');
 return result as DungeonStatus;
}
export default function PetDailyDungeon({actor,revision}:{actor?:string;revision?:number}){
 const [status,setStatus]=useState<DungeonStatus|null>(null),[moves,setMoves]=useState<ManualMove[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [localNow,setLocalNow]=useState(()=>Date.now()),[offset,setOffset]=useState(0),accepted=useRef<string|null>(null);
 const reading=useRef(0),writing=useRef(false);
 const accept=useCallback((got:DungeonStatus)=>{
  const t=got.ticket?.id??null;
  if(accepted.current!==t){accepted.current=t;setMoves(t?restored(t):[])}
  setError('');setOffset(got.now-Date.now());setLocalNow(Date.now());setStatus(got);
 },[]);
 // 旧的状态请求不得覆盖刚签发的回执；按宗门设置修订号刷新，不追加轮询。
 const refresh=useCallback(async(signal?:AbortSignal)=>{
  if(writing.current)return;
  const n=++reading.current;
  try{const data=await call(undefined,signal);if(!signal?.aborted&&n===reading.current)accept(data)}
  catch(e){if(!signal?.aborted&&n===reading.current)setError((e as Error).message)}
 },[accept]);
 useEffect(()=>{
  const c=new AbortController(),timer=setTimeout(()=>void refresh(c.signal),0);
  const visible=()=>{if(!document.hidden)void refresh(c.signal)};
  document.addEventListener('visibilitychange',visible);
  return ()=>{clearTimeout(timer);c.abort();document.removeEventListener('visibilitychange',visible)};
 },[refresh,revision]);
 const nextBoundary=status?Math.min(status.close??status.next??Infinity,status.resetAt):null;
 useEffect(()=>{
  if(!nextBoundary)return;
  const timer=setTimeout(()=>void refresh(),Math.max(50,nextBoundary-Date.now()-offset+100));
  return ()=>clearTimeout(timer);
 },[nextBoundary,offset,refresh]);
 useEffect(()=>{
  if(!status?.ticket)return;
  const timer=setInterval(()=>setLocalNow(Date.now()),1000);
  return ()=>clearInterval(timer);
 },[status?.ticket]);
 const t=status?.ticket;
 const elapsed=localNow+offset,expired=!!t&&t.expires<=elapsed;
 const simulation=useMemo(()=>{
  if(!t)return null;
  try{return manualFight([t.ally],[t.enemy],t.seed,t.version,moves)}
  catch{return null}
 },[t,moves]);
 const act=async(body:object,settled?:string)=>{
  if(writing.current)return;writing.current=true;reading.current++;setBusy(true);setError('');
  try{accept(await call({...body,actor}));if(settled)clearMoves(settled)}
  catch(e){setError((e as Error).message)}
  finally{writing.current=false;setBusy(false)}
 };
 const enter=(scenario:DungeonId)=>void act({action:'enter',scenario});
 const add=(move:ManualMove)=>{
  if(!t||expired||busy)return;
  const next=[...moves,move];saveMoves(t.id,next);setMoves(next);
 };
 const clear=()=>{if(t){clearMoves(t.id);setMoves([])}};
 const finish=()=>{if(t&&!expired)void act({action:'finish',ticket:t.id,moves},t.id)};
 const cleared=status?.cleared??[];
 return <div className="pet-dungeon">
  <p>三处开放时均可重试，每处每天各有一次首通，各得 <strong>{dungeonReward} 灵兽币</strong>，三处全通共 {dungeonReward*dungeonChoices.length}。借宠免费，不耗自己的气血或出征次数。</p>
  {error&&<div role="alert"><p>{error}</p><button type="button" className="secondary" onClick={()=>{setError('');void refresh()}}>重新读取副本</button></div>}
  {status?<div className="pet-dungeon-state">
   <strong>{status.open?'开放中':status.windows.length?'未开放':'已暂停入场'}</strong>
   {status.close!==null&&<span>本档结束 {madrid.format(status.close)}</span>}
   {status.next!==null&&<span>下次开放 {madrid.format(status.next)}</span>}
   {status.open&&status.close===null&&<span>全天开放</span>}
   <span>马德里时间</span>
   <button type="button" className="ghost" disabled={busy} onClick={()=>void refresh()}>刷新时段</button>
   {status.windows.length>0&&<details className="pet-dungeon-hours" open={status.windows.length<=2}>
    <summary>每周入场时段 · 含开始，不含结束</summary>
    {status.windows.map((r,i)=><div key={i}>{r.days.length===7?'每天':'周'+r.days.map(d=>'一二三四五六日'[d-1]).join('、')} {r.start}–{r.end}</div>)}
   </details>}
  </div>:!error?<p role="status">正在读取开放时间…</p>:null}
  {!t&&<PetPlaybook name="暮羽异闻" tips={[
   ['借宠','按上方马德里时段入场，与斗法奖励时段无关。三处各借一只固定灵宠。'],
   ['续战','同一浏览器标签页可接着打；换设备沿用原回执，从头出招。改时段不影响已发回执。'],
   ['限时','一场最多 12 分钟，最晚在开场时约定的关门后 8 分钟内结算，且须在马德里当天午夜前完成。'],
   ['读招','先看守怪提示，再决定何时护体、何时出重招。留意剩余结算时间。'],
   ['重试','免费入场。失败、超时或放弃不扣正式气血或出征，开放时可重试。'],
   ['结算',`打完要点「结算挑战」才发奖。每处每天首通各得 ${dungeonReward} 灵兽币，三处全通共 ${dungeonReward*dungeonChoices.length}。`]
  ]}/>}
  {cleared.length>0&&<p role="status">今日已首通 {cleared.length}/{dungeonChoices.length}：{dungeonChoices.filter(x=>cleared.includes(x.id)).map(x=>x.name).join('、')}，已得 {cleared.length*dungeonReward} 灵兽币。{cleared.length<dungeonChoices.length?'其余地点首通仍各得 '+dungeonReward+' 灵兽币。':'三处首通都已领取，开放时仍可挑战。'}</p>}
  {status?.last&&!status.last.won&&!t&&<p>上一场未通过。开放时可重新选择地点。</p>}
  {status?.last?.won&&status.last.reward===0&&!t&&<p>上一场已通过。这处今天的首通奖励已领取，本场不再发放。</p>}
  {t&&<div className="pet-dungeon-combat">
   <h3>{dungeonChoices.find(x=>x.id===t.scenario)?.name}</h3>
   {expired?<p>本次挑战的结算时间已到。返回入口可检查开放时间。</p>:
    <p>结算剩余 {Math.max(0,Math.ceil((t.expires-elapsed)/1000))} 秒；本档结束不影响此回执的剩余时间。</p>}
   {expired?<button type="button" className="secondary" onClick={()=>void refresh()}>返回副本入口</button>:simulation?<>
    <div className="pet-dungeon-both">{simulation.sides.map((side,i)=>{const p=side.pets[side.active];return <div key={i}><strong>{p.name}</strong><span>气血 {p.hp} / {p.f.max}</span></div>})}</div>
    <ul className="pet-dungeon-log" aria-label="最近出招">{simulation.steps.slice(-4).map(s=><li key={s.n}>{s.by===0?'你方':'对方'} · {s.name??s.kind}{s.note?'：'+s.note:''}</li>)}</ul>
    {simulation.end?<div><strong>{simulation.end.winner===0?'挑战成功':'挑战未通过'}</strong> <button type="button" className="primary" disabled={busy} onClick={finish}>{busy?'正在结算…':'结算挑战'}</button></div>:
     <><div className="pet-dungeon-actions">{readySkills(simulation,0).map(skill=><button type="button" className="secondary" key={skill.id} disabled={busy} onClick={()=>add({type:'skill',skill:skill.id})}>{skill.name}</button>)}</div>
      <button type="button" className="ghost" disabled={busy} onClick={()=>add({type:'forfeit'})}>放弃本场</button></>}
   </>:<p>此设备保存的出招无法读取。<button type="button" className="secondary" disabled={busy} onClick={clear}>清除本机记录，重打本场</button></p>}
  </div>}
  {!t&&<div className="pet-dungeon-choices">{dungeonChoices.map(c=><article key={c.id}>
   <h3>{c.name}</h3><p>对手：{c.foe} · 借用：{c.loan}</p><p>{c.hint}</p>
   <p className="pet-dungeon-prize">{cleared.includes(c.id)?'今日首通已领':'今日首通 +'+dungeonReward+' 灵兽币'}</p>
   <button type="button" className="secondary" disabled={busy||!status?.open} onClick={()=>enter(c.id)}>挑战{c.name}</button>
  </article>)}</div>}
 </div>;
}
