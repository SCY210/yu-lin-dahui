'use client';
import {useEffect,useRef,useState,type CSSProperties,type PointerEvent as ReactPointerEvent} from 'react';
import {digLevelIds,digLevels,games,itemName,tierNames,type DigLevel,type GameId,type WorldEvent} from '../lib/domain/pet-world';
import {digChord,digCount,digDeal,digFlag,digOpen,digScore,type DigCell} from '../lib/domain/pet-world-dig';
import {scenes,type Api,type Hud,type Scene,type Sfx} from './pet-world-game-scenes';

/** 灵兽世界的六个小游戏 (docs/PET_WORLD.md 第 6 节)：铺满整个屏幕的游戏框，背景是 canvas 现画的场景
 * （app/pet-world-game-scenes.ts），顶上一条自己的栏：名字、时间、分数、规则、退出。全在手机上算，玩完只报一次
 * 分数和用时（onDone；挖宝多报一个洞的深浅），奖励由服务器按分数档定。没玩完就退出不结算。 */
type Done=(score:number,ms:number,level?:DigLevel)=>void;
const clock=()=>Date.now();
const mmss=(ms:number)=>{const s=Math.max(0,Math.floor(ms/1000));return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`};
const store=(key:string,value?:string)=>{try{if(value===undefined)return localStorage.getItem(key);localStorage.setItem(key,value)}catch{}return null};

/* ---------- 音效：默认关，开了也只是几声短的 ---------- */
let audio:AudioContext|null=null;
const notes:Record<Sfx,[number,number][]>={good:[[880,.08]],bad:[[196,.16]],tick:[[660,.06]],win:[[660,.09],[880,.09],[1175,.16]]};
function play(kind:Sfx){
 try{
  audio??=new AudioContext();const ctx=audio;let at=ctx.currentTime;
  for(const [hz,len] of notes[kind]){const o=ctx.createOscillator(),g=ctx.createGain();o.type=kind==='bad'?'triangle':'sine';o.frequency.value=hz;
   g.gain.setValueAtTime(.07,at);g.gain.exponentialRampToValueAtTime(.0001,at+len);o.connect(g);g.connect(ctx.destination);o.start(at);o.stop(at+len);at+=len}
 }catch{}
}

/** 每个游戏一个小徽记：开始和结算的卡片上用 */
function Emblem({game,tier=3}:{game:GameId;tier?:number}){
 return <svg className={'pg-emblem'+(tier===0?' dim':'')} viewBox="0 0 96 96" aria-hidden="true">
  <circle cx="48" cy="48" r="45" fill={game==='fish'?'#bfe8e4':game==='herb'?'#cfe8b8':game==='bug'?'#fbe3ee':game==='hop'?'#a9dde0':game==='star'?'#1b2c52':'#4a3c34'} stroke="#c9b47a" strokeWidth="3"/>
  {game==='fish'&&<><path d="M10 62 Q30 54 48 62 T86 62 V78 Q48 96 10 78Z" fill="#5fbac2"/><path d="M22 46 L8 34 L12 46 L8 58Z" fill="#f08a4a"/><ellipse cx="46" cy="46" rx="27" ry="13" fill={tier>=3?'#ffc94a':'#ffd9a0'}/><path d="M40 34 L54 26 L58 35Z" fill="#f08a4a"/><path d="M34 46 Q46 56 62 50" stroke="#f0a53a" strokeWidth="2" fill="none"/><circle cx="62" cy="43" r="3.6" fill="#fff"/><circle cx="63" cy="43" r="1.8" fill="#1c2422"/></>}
  {game==='herb'&&<><ellipse cx="48" cy="76" rx="24" ry="7" fill="#7a5a3a"/><path d="M48 76 V40" stroke="#2f8f4c" strokeWidth="4"/><ellipse cx="34" cy="54" rx="7" ry="17" transform="rotate(-38 34 54)" fill="#3fbf6a"/><ellipse cx="62" cy="54" rx="7" ry="17" transform="rotate(38 62 54)" fill="#7fe08a"/><ellipse cx="40" cy="42" rx="6" ry="14" transform="rotate(-18 40 42)" fill="#7fe08a"/><ellipse cx="56" cy="42" rx="6" ry="14" transform="rotate(18 56 42)" fill="#3fbf6a"/><circle cx="48" cy="28" r="8" fill="#fff6c8"/><circle cx="48" cy="28" r="3.6" fill="#ffc94a"/></>}
  {game==='bug'&&<><path d="M48 46 C40 18 14 20 20 44 C22 52 40 52 48 46Z" fill="#ff8fc8"/><path d="M48 46 C56 18 82 20 76 44 C74 52 56 52 48 46Z" fill="#7ac8ff"/><path d="M48 48 C40 50 26 58 32 70 C38 76 46 62 48 48Z" fill="#ffd95a"/><path d="M48 48 C56 50 70 58 64 70 C58 76 50 62 48 48Z" fill="#b98aff"/><ellipse cx="48" cy="50" rx="3" ry="14" fill="#3a3030"/></>}
  {game==='hop'&&<><path d="M8 60 Q48 50 88 60 V70 Q48 92 8 70Z" fill="#5fb8c0"/><ellipse cx="48" cy="64" rx="30" ry="11" fill="#2f8f5a"/><path d="M48 64 L78 60 A30 11 0 0 0 20 58 Z" fill="#4fb872"/><path d="M36 62 L48 26 L60 62Z" fill="#2c8a76"/><rect x="40" y="44" width="16" height="3.5" fill="#f4ecd6"/><circle cx="48" cy="22" r="9" fill="#f3d9c0"/><path d="M39 21 A9 8 0 0 1 57 21Z" fill="#2a2a30"/><circle cx="48" cy="11" r="4" fill="#2a2a30"/></>}
  {game==='star'&&<><path d="M22 62 L40 34 L62 48 L74 24" stroke="#bfe0ff" strokeWidth="2" fill="none"/>{[[22,62,5],[40,34,7],[62,48,5],[74,24,8]].map(([x,y,r])=><path key={x} d={`M${x} ${y-r} L${x+r*.3} ${y-r*.3} L${x+r} ${y} L${x+r*.3} ${y+r*.3} L${x} ${y+r} L${x-r*.3} ${y+r*.3} L${x-r} ${y} L${x-r*.3} ${y-r*.3}Z`} fill={tier>=3?'#ffe08a':'#e6f4ff'}/>)}<path d="M10 80 L30 66 L44 78 L60 64 L86 80Z" fill="#dfeef6"/></>}
  {game==='dig'&&<><path d="M48 20 L72 42 L48 78 L24 42Z" fill="#ffd95a"/><path d="M48 20 L60 42 L48 78 L36 42Z" fill="#fff3b0"/><path d="M24 42 H72" stroke="#c98a12" strokeWidth="2"/><circle cx="66" cy="26" r="3" fill="#fff"/></>}
 </svg>;
}

/* ---------- 古洞挖宝：扫雷。格子是按钮；长按或右键插旗，手机上也可以切到「插旗」再点 ---------- */
function DigPlay({level,sure,onDone,onQuit,onRules,sfx}:{level:DigLevel;sure:boolean;onDone:Done;onQuit:()=>void;onRules:()=>void;sfx:(k:Sfx)=>void}){
 const info=digLevels[level];
 const [cells,setCells]=useState<DigCell[]|null>(null),[mode,setMode]=useState<'dig'|'flag'>('dig'),[over,setOver]=useState<{how:'trap'|'win'|'stop';at:number}|null>(null),[secs,setSecs]=useState(0);
 const live=useRef({start:0,press:null as ReturnType<typeof setTimeout>|null,held:false,end:null as ReturnType<typeof setTimeout>|null,done:false});
 useEffect(()=>{const s=live.current;return()=>{if(s.press)clearTimeout(s.press);if(s.end)clearTimeout(s.end)}},[]);
 // 表：从第一下开始走，结束就停
 const going=!!cells&&!over;
 useEffect(()=>{if(!going)return;const t=setInterval(()=>setSecs(Math.floor((clock()-live.current.start)/1000)),500);return()=>clearInterval(t)},[going]);
 const n=cells?digCount(cells):{gems:0,flags:0,left:info.cols*info.rows-info.traps};
 /** 清点一下再结算：一局至少这么久；全部清完的还要够 winMs */
 const finish=(board:DigCell[],how:'trap'|'win'|'stop',at=-1)=>{
  const s=live.current;if(s.done)return;s.done=true;
  setOver({how,at});setSecs(Math.floor((clock()-s.start)/1000));sfx(how==='trap'?'bad':'win');
  const score=digScore(level,board),need=how==='win'?info.winMs:info.minMs,wait=Math.max(how==='trap'?1500:900,need-(clock()-s.start));
  s.end=setTimeout(()=>onDone(score,clock()-s.start,level),wait);
 };
 const settle=(r:{cells:DigCell[];hit:number})=>{
  setCells(r.cells);
  if(r.hit>=0)finish(r.cells,'trap',r.hit);
  else if(digCount(r.cells).left===0)finish(r.cells,'win');
  else sfx('tick');
 };
 const flag=(i:number)=>{if(cells&&!over&&!cells[i].open){setCells(now=>now&&digFlag(now,i));sfx('tick')}};
 const tap=(i:number)=>{
  const s=live.current;
  if(s.held){s.held=false;return}           // 这一下是长按插旗，不算挖
  if(over)return;
  if(!cells){s.start=clock();settle(digOpen(digDeal(level,i,Math.random),[i],info));return}
  const c=cells[i];
  if(c.open){const r=digChord(cells,i,info);if(r)settle(r)}
  else if(mode==='flag')flag(i);
  else if(!c.flag)settle(digOpen(cells,[i],info));
 };
 const hold=(i:number)=>{const s=live.current;if(s.press)clearTimeout(s.press);s.held=false;s.press=setTimeout(()=>{s.press=null;if(cells&&!cells[i].open){s.held=true;flag(i)}},380)};
 const letGo=()=>{const s=live.current;if(s.press){clearTimeout(s.press);s.press=null}};
 const menu=(i:number,e:{preventDefault:()=>void})=>{e.preventDefault();const s=live.current;if(s.held)return;letGo();flag(i)};
 const note=over?(over.how==='trap'?'塌方了！正在清点…':over.how==='win'?`全部清完，加 ${info.bonus} 分！正在清点…`:'收工，正在清点…'):!cells?'随便挖一格：第一下一定安全，会挖开一片。':'';
 return <>
  <div className="pg-hud">
   <b className="pg-chip pg-title">{info.name}</b>
   <span className="pg-chip" role="timer" aria-label="用时">{mmss(secs*1000)}</span>
   <span className="pg-chip" aria-label="还没插旗的塌方"><i className="pg-flag" aria-hidden="true"/>{info.traps-n.flags}</span>
   <span className="pg-chip" aria-label="挖到的宝物"><i className="pg-gem" aria-hidden="true"/>{n.gems}/{info.gems}</span>
   <span className="pg-gap"/>
   <button type="button" className={'pg-btn pg-mode'+(mode==='flag'?' on':'')} aria-pressed={mode==='flag'} disabled={!!over} onClick={()=>setMode(m=>m==='dig'?'flag':'dig')}>{mode==='flag'?'插旗':'挖开'}</button>
   <button type="button" className="pg-btn" disabled={!cells||!!over} onClick={()=>{if(cells)finish(cells,'stop')}}>收工结算</button>
   <button type="button" className="pg-btn" onClick={onRules}>规则</button>
   <button type="button" className="pg-btn" onClick={onQuit}>{sure?'再点一下退出':'退出'}</button>
  </div>
  <div className="pg-dig-wrap">
   <div className={'pw-dig-grid'+(over?.how==='trap'?' shake':'')} role="grid" aria-label={`${info.name}的格子`} style={{'--cols':info.cols,'--rows':info.rows} as CSSProperties}>
    {Array.from({length:info.cols*info.rows},(_,i)=>{
     const c=cells?.[i],shown=!!c&&(c.open||(!!over&&c.trap)),wrong=!!over&&!!c&&c.flag&&!c.trap;
     const cls='pw-dig-cell'+(shown?' open'+(c.trap?' trap':c.near?' n'+c.near:''):'')+(c?.open&&c.gem?' gem':'')+(c?.flag&&!shown?' flag':'')+(over?.at===i?' boom':'')+(wrong?' wrong':'');
     const what=!c?'':c.open?(c.trap?'：塌方':`：周围 ${c.near} 处塌方${c.gem?'，有宝物':''}`):c.flag?'：插了旗':'';
     return <button type="button" key={i} role="gridcell" className={cls} disabled={!!over} aria-label={`第 ${Math.floor(i/info.cols)+1} 行第 ${i%info.cols+1} 格${what}`}
      onClick={()=>tap(i)} onPointerDown={()=>hold(i)} onPointerUp={letGo} onPointerLeave={letGo} onPointerCancel={letGo} onContextMenu={e=>menu(i,e)}>
      {shown&&!c.trap&&c.near?c.near:''}{c?.open&&c.gem&&<i className="pg-gem" aria-hidden="true"/>}{c?.flag&&!shown&&<i className="pg-flag" aria-hidden="true"/>}</button>})}
   </div>
  </div>
  {note&&<p className="pg-note" role="status">{note}</p>}
 </>;
}

const unit:Record<GameId,[string,string]>={fish:['稳住 ','%'],herb:['',' 分'],bug:['',' 分'],dig:['',' 分'],hop:['',' 分'],star:['',' 颗']};
const hud0:Hud={score:0,left:-1,total:0,note:''};
type Run={ms:number;level?:DigLevel};

/** 一个小游戏从头到尾：开始的说明 → 倒数 → 玩 → 结算。stage 由外面管（app/pet-world.tsx 的面板） */
export function GameStage({game,stage,first,left,perDay,score,ev,practice,pending,error,busy,onStart,onDone,onQuit,onAgain,onBag,onRetry}:{game:GameId;stage:'start'|'play'|'result';first:boolean;left:number;perDay:number;
 score?:number;ev?:WorldEvent;/** 这局是练习：不上传、不发奖 */practice:boolean;/** 上局有东西暂存在背包没领 */pending:boolean;error?:string;busy:boolean;
 onStart:(practice:boolean)=>void;onDone:Done;onQuit:()=>void;onAgain:()=>void;onBag:()=>void;/** 结算没成功时再报一次 */onRetry?:()=>void}){
 const g=games[game],canvas=useRef<HTMLCanvasElement>(null),scene=useRef<Scene|null>(null);
 const [hud,setHud]=useState<Hud>(hud0),[count,setCount]=useState(0),[tips,setTips]=useState(false),[sure,setSure]=useState(false),[run,setRun]=useState<Run|null>(null);
 const [sound,setSound]=useState(()=>store('yulin-world-sfx')==='1'),[level,setLevel]=useState<DigLevel>(()=>{const v=store('yulin-world-dig-level') as DigLevel|null;return v&&digLevelIds.includes(v)?v:'shallow'});
 const live=useRef({done:(()=>{}) as Done,sound:false,timers:[] as ReturnType<typeof setTimeout>[]});
 const done:Done=(sc,ms,lv)=>{setRun({ms,level:lv});onDone(sc,ms,lv)};
 useEffect(()=>{live.current.done=done;live.current.sound=sound});
 useEffect(()=>{const s=live.current;return()=>s.timers.forEach(clearTimeout)},[]);
 const sfx=(k:Sfx)=>{if(live.current.sound)play(k)};

 // 场景一直在画：没开局时是会动的背景。手机上最多 1.5 倍像素
 useEffect(()=>{
  const api:Api={hud:h=>setHud(o=>({...o,...h})),done:(sc,ms)=>live.current.done(sc,ms),sfx:k=>{if(live.current.sound)play(k)},
   calm:typeof window!=='undefined'&&typeof window.matchMedia==='function'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches};
  const sc=scenes[game](api);scene.current=sc;
  const el=canvas.current,c=el&&typeof el.getContext==='function'?el.getContext('2d'):null;
  if(!el||!c||typeof requestAnimationFrame!=='function')return()=>{scene.current=null};
  let raf=0,last=clock();
  const frame=()=>{
   raf=requestAnimationFrame(frame);
   const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;
   const r=Math.min(1.5,window.devicePixelRatio||1),pw=Math.round(w*r),ph=Math.round(h*r);
   if(el.width!==pw||el.height!==ph){el.width=pw;el.height=ph}
   const now=clock(),dt=Math.min(.1,(now-last)/1000);last=now;
   c.setTransform(r,0,0,r,0,0);sc.draw(c,w,h,now,dt);
  };
  raf=requestAnimationFrame(frame);
  return()=>{cancelAnimationFrame(raf);scene.current=null};
 },[game]);

 const start=(trial:boolean)=>{
  setHud(hud0);setTips(false);setSure(false);setRun(null);onStart(trial);
  if(game==='dig'){store('yulin-world-dig-level',level);return}
  // 三二一再开始
  const s=live.current;s.timers.forEach(clearTimeout);setCount(3);
  s.timers=[1,2,3].map(i=>setTimeout(()=>{setCount(3-i);if(i===3)scene.current?.begin(clock())},i*650));
 };
 /** 玩到一半退出要点两下：不结算 */
 const quit=()=>{if(sure)onQuit();else{setSure(true);live.current.timers.push(setTimeout(()=>setSure(false),2600))}};
 const at=(e:ReactPointerEvent<HTMLCanvasElement>)=>[e.nativeEvent.offsetX,e.nativeEvent.offsetY,e.currentTarget.clientWidth,e.currentTarget.clientHeight,clock()] as const;
 const playing=stage==='play',tier=ev?.tier??0,lv=run?.level?digLevels[run.level]:null;
 return <div className="pg" data-game={game} data-stage={stage}>
  <canvas ref={canvas} className="pg-canvas" tabIndex={playing&&game!=='dig'?0:-1} aria-label={g.name+'的画面'}
   onPointerDown={e=>{if(playing){e.currentTarget.setPointerCapture?.(e.pointerId);scene.current?.down?.(...at(e))}}}
   onPointerMove={e=>{if(playing)scene.current?.move?.(...at(e))}}
   onPointerUp={()=>scene.current?.up?.()} onPointerCancel={()=>scene.current?.up?.()}
   onKeyDown={e=>{if(playing&&(e.key===' '||e.key==='Enter')&&!e.repeat)scene.current?.down?.(0,0,1,1,clock())}} onKeyUp={()=>scene.current?.up?.()}/>

  {playing&&game==='dig'&&<DigPlay level={level} sure={sure} onDone={done} onQuit={quit} onRules={()=>setTips(true)} sfx={sfx}/>}
  {playing&&game!=='dig'&&<>
   <div className="pg-hud">
    <b className="pg-chip pg-title">{g.name}</b>
    {hud.left>=0&&<span className="pg-time" role="timer" aria-label="剩下的时间"><i style={{width:Math.max(0,Math.min(100,hud.left/hud.total*100))+'%'}}/><em>{Math.ceil(hud.left/1000)} 秒</em></span>}
    <span className="pg-chip pg-score">{unit[game][0]}<b>{hud.score}</b>{unit[game][1]}</span>
    <span className="pg-gap"/>
    <button type="button" className="pg-btn" onClick={()=>setTips(true)}>规则</button>
    <button type="button" className="pg-btn" onClick={quit}>{sure?'再点一下退出':'退出'}</button>
   </div>
   {count>0?<div className="pg-count" key={count} aria-live="assertive">{count}</div>:hud.note&&<p className="pg-note" role="status">{hud.note}</p>}
  </>}
  {playing&&sure&&<p className="pg-warn" role="alert">现在退出不结算，也不算次数。</p>}
  {playing&&tips&&<div className="pg-tips" role="dialog" aria-label="规则"><b>{g.name}</b><p>{g.how}</p><p>{g.hint}</p><button type="button" className="primary" onClick={()=>setTips(false)}>知道了</button></div>}

  {stage==='start'&&<div className="pg-veil"><div className="pg-card">
   <Emblem game={game}/>
   <div className="pg-body">
    <h3>{g.name}</h3>
    <p>{g.how}</p>
    {first&&<p className="pw-first"><b>第一次玩：</b>{g.hint}</p>}
    {game==='dig'&&<div className="pg-levels" role="radiogroup" aria-label="选一个洞">{digLevelIds.map(id=>{const d=digLevels[id];
     return <button type="button" key={id} role="radio" aria-checked={level===id} className={level===id?'on':''} onClick={()=>setLevel(id)}><b>{d.name}</b><small>{d.cols}×{d.rows} · {d.traps} 处塌方</small><small>{id==='shallow'?'奖励普通':id==='deep'?'奖励更好':'奖励最好'}</small></button>})}</div>}
    <p className="pw-note">{left>0?`今天还有 ${left} 次有奖励（每天 ${perDay} 次）。`:`今天有奖励的 ${perDay} 次用完了，再玩只算练手。`}分数线：{(game==='dig'?digLevels[level].tiers:g.tiers).filter(t=>t<90).join(' / ')} 分。练习不扣次数、不发奖、不上传；正式局没到第一档也会用掉一次。</p>
    {pending&&<p className="pw-first">上局还有物品暂存，请先到背包领取。也可以先练习。</p>}
    <div className="pw-actions">{pending?<button type="button" className="primary" onClick={onBag}>去领暂存</button>:left>0&&<button type="button" className="primary pg-go" onClick={()=>start(false)}>开始</button>}
     <button type="button" className={left>0||pending?'secondary':'primary pg-go'} onClick={()=>start(true)}>先练一局</button><button type="button" className="ghost" onClick={onQuit}>不玩了</button>
     <button type="button" className="ghost pg-sound" aria-pressed={sound} onClick={()=>{const on=!sound;setSound(on);store('yulin-world-sfx',on?'1':'0');if(on)play('good')}}>音效：{sound?'开':'关'}</button></div>
   </div>
  </div></div>}

  {stage==='result'&&<div className="pg-veil"><div className="pg-card pg-result">
   <Emblem game={game} tier={ev?tier:3}/>
   <div className="pg-body">
    <h3>{g.name}{lv?` · ${lv.name}`:''}{practice?' · 练习':''}</h3>
    <p className="pg-big"><b>{score??0}</b> 分{run&&game==='dig'&&<small>用时 {mmss(run.ms)}{lv&&(score??0)>lv.gems?' · 全部清完':''}</small>}</p>
    {ev?<><p className="pw-tier" data-tier={tier}><span className="pg-stars" aria-hidden="true">{[1,2,3].map(i=><i key={i} className={i<=tier?'on':''}/>)}</span>{tierNames[tier]}</p>
     {practice&&<p>{ev.text}</p>}
     {ev.unlocked==='mist'&&<p className="pw-first">还得到一张雾谷路引，雾谷可以进了。</p>}
     {ev.rewarded!==false&&tier>0&&!ev.gains&&<p>背包放不下了。</p>}
     {pending&&<p className="pw-first">放不下的东西暂存着，可到背包领取。</p>}
     {tier===0&&ev.rewarded!==false&&<p>这次没到第一档，没有奖励。</p>}
     {ev.gains&&<p className="pw-gains">{Object.entries(ev.gains).map(([k,n])=><span key={k}>{itemName(k)} ×{n}</span>)}</p>}
     <p className="pw-note">{left>0?`今天还剩 ${left} 次有奖励。`:`今天有奖励的 ${perDay} 次用完了，再玩只算练手。`}</p></>
     :error?<p className="pw-error" role="alert">{error}</p>:<p role="status">正在结算…</p>}
    <div className="pw-actions">{error&&!ev&&onRetry&&<button type="button" className="secondary" disabled={busy} onClick={onRetry}>重试结算</button>}
     {pending&&<button type="button" className="secondary" onClick={onBag}>查看暂存</button>}
     <button type="button" className="primary" disabled={busy} onClick={onAgain}>再来一局</button><button type="button" className="ghost" disabled={busy} onClick={onQuit}>回到世界</button></div>
   </div>
  </div></div>}
 </div>;
}
