'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {holdReplayOpen} from '../lib/client/pet-news';
import type {ClubData} from '../lib/contracts/club';
import {petInfo} from '../lib/domain/pet-catalog';
import {duelEndText,duelStepText,openDuelRoom} from '../lib/client/pet-duel';
import {PetMark} from './pet-mark';

/** 灵宠约战 (docs/PET_DUEL.md) in the 斗法 section: look for an opponent in the lobby (lib/pet-duel-lobby.ts), see where
 * the duel stands, go into its room, and the past duels with their moves. The room itself is app/pet-duel-room.tsx. */
type BattleView=ClubData['treasureShop']['pets']['battle'];
type Run=(action:string,payload:Record<string,unknown>)=>Promise<unknown>;
const label=(kind:string)=>petInfo(kind)?.label??'灵宠';
const reasonText=duelEndText;

export function DuelBlock({battle,run,busy,active=true}:{battle:BattleView;run:Run;busy:boolean;active?:boolean}){
 // older club data (before 约战) has no `duel`: nothing to show
 return battle.duel?<Duel active={active} battle={battle} duel={battle.duel} run={run} busy={busy}/>:null;
}
function Duel({battle,duel:d,run,busy,active}:{active:boolean;battle:BattleView;duel:BattleView['duel'];run:Run;busy:boolean}){
 const [size,setSize]=useState(1),[matching,setMatching]=useState<number|null>(null),[shown,setShown]=useState<string|null>(null),[rules,setRules]=useState(false);
 const current=d.current,{lobby,sizesRef}=useLobby(active&&!battle.banReason&&!current&&matching===null);
 const block=battle.block??'';
 if(battle.banReason&&matching!==null)setMatching(null);
 const sizes=d.sizes.filter(n=>n<=Math.max(1,d.roster));
 const matched=useCallback((duelId:string)=>{setMatching(null);openDuelRoom(duelId)},[]);
 // fetch the room's code now, while this page's version is still the one served: after a new version, a match found
 // later would otherwise have to reload the page to open the room
 useEffect(()=>{void import('./pet-duel-room').catch(()=>undefined)},[]);
 const others=Object.entries(lobby??{}).filter(([,n])=>n>0);
 return <section className="pd-invite" aria-label="约战">
  {/* 好看一点 (宗主 2026-12-11): a banner with the sizes as buttons and one big button; the past duels as cards */}
  <div className="pd-hero">
  <div className="pd-hero-head"><span className="pd-vs" aria-hidden="true">VS</span><div><b>约战</b><small>随机匹配一位同时在找对手的球友，两人轮流亲自出招</small></div></div>
  {current?current.status==='accepted'?<div className="pd-invite-row"><span>和{current.mine?current.toName:current.fromName}的约战开始了</span><button type="button" className="primary" onClick={()=>openDuelRoom(current.id)}>进入房间</button></div>
   :current.mine?<div className="pd-invite-row"><span>已邀请{current.toName}约战（各 {current.size} 只），等对方回应</span>
    <button type="button" className="ghost" disabled={busy} onClick={()=>void run('petDuelCancel',{duelId:current.id}).catch(()=>undefined)}>取消</button></div>
   :<div className="pd-invite-row"><span>{current.fromName}邀你约战（各 {current.size} 只）</span>
    <button type="button" className="primary" disabled={busy} onClick={()=>void run('petDuelAnswer',{duelId:current.id,accept:true}).then(()=>openDuelRoom(current.id)).catch(()=>undefined)}>接受</button>
    <button type="button" className="ghost" disabled={busy} onClick={()=>void run('petDuelAnswer',{duelId:current.id,accept:false}).catch(()=>undefined)}>拒绝</button></div>
  :<>
    <div ref={sizesRef} className="pd-sizes" role="group" aria-label="比几只">{sizes.map(n=><button key={n} type="button" aria-pressed={size===n} onClick={()=>setSize(n)}><b>{n} 对 {n}</b><small>{lobby?.[n]?`${lobby[n]} 人在等`:'各派 '+n+' 只'}</small></button>)}</div>
    <button type="button" className="primary pd-go" disabled={busy||!!block||d.roster<size} onClick={()=>setMatching(size)}>开始匹配</button>
   </>}
  {!current&&others.length>0&&<small className="pd-lobby">现在有人在找对手：{others.map(([n,k])=>`${n} 只对 ${n} 只 ${k} 人`).join('、')}，选一样的只数就能马上配上。</small>}
  {!current&&(block||d.roster<1)&&<small className="pd-block">{block||'还没有能出战的灵宠'}</small>}
  </div>
  <div className="pd-facts"><span>最多等 3 分钟</span><span>每招 20 秒</span><span>克制 ×1.3</span><span>可以换宠</span><span>算一次出征</span>
   <button type="button" className="pd-rules-toggle" aria-expanded={rules} onClick={()=>setRules(x=>!x)}>{rules?'收起':'完整规则'}</button></div>
  {rules&&<small className="pet-note">只和选了一样只数的人配对，最多等 3 分钟，匹配期间别人不能出征打你。算一次出征。每招 20 秒，超时自动普通攻击；离开房间超过 20 秒算认输。约战里五行克制 ×1.3，可以换宠。</small>}
  {d.logs.length>0&&<><h3 className="pb-sub">约战记录 <small>最近 {d.logs.length} 场</small></h3><ul className="pb-logs pb-records pd-records">{d.logs.map(l=>{const you=l.side,won=l.winner===you,them=(1-you) as 0|1;
   return <li key={l.id} className={won?'win':'lose'}><div className="pd-rec-teams" aria-hidden="true"><span>{l.pets[you].map(p=><PetMark key={p.petId} kind={p.kind} stage={p.stage} size="ring"/>)}</span><i>VS</i><span>{l.pets[them].map(p=><PetMark key={p.petId} kind={p.kind} stage={p.stage} size="ring"/>)}</span></div>
    <div><b className={won?'win':'lose'}>{won?'胜':'负'}</b> 约战{l.names[them]} · {l.size} 只 · {reasonText[l.reason]}{won&&l.coins?` · +${l.coins} 灵兽币`:''}
     <small>{l.pets[you].map(p=>`${p.name||label(p.kind)} ${p.end}/${p.max}`).join('、')}</small></div>
    <div className="pet-actions"><button type="button" className="ghost" aria-expanded={shown===l.id} onClick={()=>setShown(x=>x===l.id?null:l.id)}>{shown===l.id?'收起':'看过程'}</button></div>
    {shown===l.id&&<ol className="pd-log">{l.steps.map(x=><li key={x.n}>{duelStepText(x,you,l.names,[l.pets[0].map(p=>({name:p.name,kind:p.kind})),l.pets[1].map(p=>({name:p.name,kind:p.kind}))])}</li>)}</ol>}
    </li>})}</ul></>}
 {matching!==null&&!battle.banReason&&<Matching size={matching} onMatched={matched} onClose={()=>setMatching(null)}/>}
 </section>;
}

/** 只在人数栏可见时请求。有人等候时约 15 秒刷新，持续无人时逐步放慢。 */
function useLobby(on:boolean){
 const sizesRef=useRef<HTMLDivElement>(null);
 const [lobby,setLobby]=useState<Record<string,number>|null>(null);
 useEffect(()=>{
  if(!on)return;
  const element=sizesRef.current;
  let visible=!element||typeof IntersectionObserver==='undefined',stopped=false;
  let timer:ReturnType<typeof setTimeout>|undefined,request:AbortController|undefined,empty=0;
  const load=async()=>{
   if(stopped||request||!visible||document.visibilityState!=='visible')return;
   timer=undefined;
   const controller=new AbortController();request=controller;
   const timeout=setTimeout(()=>controller.abort(),10000);
   try{
    const r=await fetch('/api/pet-duel/match',{credentials:'same-origin',signal:controller.signal});
    const body=r.ok?await r.json() as {waiting?:Record<string,number>}:null;
    if(!controller.signal.aborted&&request===controller&&body?.waiting){
     setLobby(body.waiting);
     empty=[1,2,3].every(size=>body.waiting?.[size]===0)?Math.min(3,empty+1):0;
    }
   }catch{/* 下次轮询再试 */}
   finally{
    clearTimeout(timeout);
    if(request===controller){
     request=undefined;
     if(!stopped&&visible&&document.visibilityState==='visible')
      timer=setTimeout(load,empty>=3?60000:empty===2?30000:15000);
    }
   }
  };
  const pause=()=>{
   clearTimeout(timer);timer=undefined;empty=0;
   request?.abort();request=undefined;
  };
  const sync=()=>{
   if(stopped||!visible||document.visibilityState!=='visible'){pause();return}
   if(timer===undefined&&!request)void load();
  };
  const observer=visible?null:new IntersectionObserver(entries=>{
   visible=entries.at(-1)?.isIntersecting??false;sync();
  });
  if(element)observer?.observe(element);
  document.addEventListener('visibilitychange',sync);sync();
  return ()=>{stopped=true;pause();observer?.disconnect();document.removeEventListener('visibilitychange',sync)};
 },[on]);
 return {lobby,sizesRef};
}

/** 匹配中: wait in the lobby until someone looking for the same size turns up, then go to the duel's room. */
function Matching({size,onMatched,onClose}:{size:number;onMatched:(duelId:string)=>void;onClose:()=>void}){
 const [state,setState]=useState<{since:number;others:number;skew:number}|null>(null),[error,setError]=useState(''),[now,setNow]=useState(()=>Date.now());
 useEffect(()=>holdReplayOpen(),[]);
 useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),1000);return ()=>clearInterval(id)},[]);
 useEffect(()=>{
  let stop=false,done=false,ws:WebSocket|undefined,ping:ReturnType<typeof setInterval>|undefined;
  void (async()=>{try{
   const r=await fetch('/api/pet-duel/match',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({size}),credentials:'same-origin'});
   const body=await r.json().catch(()=>({})) as {url?:string;error?:string};
   if(!r.ok||!body.url)throw new Error(body.error||'进不了匹配大厅');
   if(stop)return;
   const socket=new WebSocket(location.origin.replace(/^http/,'ws')+body.url);ws=socket;
   socket.onopen=()=>{ping=setInterval(()=>{try{socket.send('ping')}catch{/* closing */}},10000)};
   socket.onmessage=e=>{if(e.data==='pong')return;let m:{t:string;since?:number;waiting?:Record<string,number>;now?:number;duelId?:string;message?:string};try{m=JSON.parse(e.data)}catch{return}
    if(m.t==='waiting'){const t=Date.now();setNow(t);setState({since:m.since!,others:Math.max(0,(m.waiting?.[size]??1)-1),skew:m.now!-t})}
    else if(m.t==='matched'){done=true;onMatched(m.duelId!)}
    else setError(m.t==='timeout'?'3 分钟内没有匹配到对手，稍后再试试。':m.t==='replaced'?'你在别的页面开始了匹配。':m.message??'匹配中断了')};
   socket.onclose=()=>{clearInterval(ping);if(!stop&&!done)setError(x=>x||'和匹配大厅断开了，请重新匹配。')};
  }catch(e){if(!stop)setError(e instanceof Error?e.message:'进不了匹配大厅')}})();
  return ()=>{stop=true;clearInterval(ping);if(ws&&!done){try{ws.send('cancel')}catch{/* closed */}ws.close()}};
 },[size,onMatched]);
 const waited=state?Math.max(0,Math.floor((now+state.skew-state.since)/1000)):0;
 return <div className="pb-replay pd-room" role="dialog" aria-modal="true" aria-label="约战匹配">
  <div className="pb-replay-box pd-box pd-match">
   <b>约战匹配 · {size} 只对 {size} 只</b>
   {error?<p className="pet-note pb-why" role="alert">{error}</p>
    :<><p className="pd-wait">{state?`正在找对手…… 已等 ${waited} 秒`:'正在进入匹配大厅……'}</p>
     <p className="pet-note">{state?.others?`还有 ${state.others} 人也在等，马上就配上。`:'有人选了一样的只数就会自动配对，最多等 3 分钟。可以叫球友也点一下「开始匹配」。'}</p></>}
   <button type="button" className={error?'primary':'ghost'} onClick={onClose}>{error?'知道了':'不等了'}</button>
  </div>
 </div>;
}
