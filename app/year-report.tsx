'use client';
import {useCallback,useEffect,useMemo,useRef,useState,type CSSProperties,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {ChevronUp,Download,Music2,RotateCcw,VolumeX,X} from 'lucide-react';
import type {YearGame,YearPair,YearReport as Report} from '../lib/domain/year-report';
import {markYearSeen,useYearReport} from '../lib/client/year-report';
import {AvatarImage} from './avatar';
import {YearSound} from './year-report-sound';
import {drawYearPoster} from './year-report-poster';
import {altitude,count,dateText,dayText,helpNames,hoursText,pairText,timeText,yearPages,type YearPage} from './year-report-text';
import './year-report.css';

export type YearPlayer={id:string;name:string;avatarId?:string};
type Props={accountId:string;players:YearPlayer[];onClose:()=>void};
const still=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const soundKey='yulin-year-sound';
const soundOn=()=>{try{return localStorage.getItem(soundKey)==='on'}catch{return false}};

/** 年度总结（docs/YEAR_REPORT.md）：一屏一件事，背景从球场慢慢升到夜空。宗主要求风格收着点，所以只有淡入和数字。上滑、点屏幕、方向键都能往下一屏 */
export default function YearReport({accountId,players,onClose}:Props){
 const {report,error,retry}=useYearReport(accountId);
 const box=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const before=document.activeElement as HTMLElement|null,overflow=document.body.style.overflow;document.body.style.overflow='hidden';box.current?.focus({preventScroll:true});
  return()=>{document.body.style.overflow=overflow;before?.focus?.({preventScroll:true})};
 },[]);
 return createPortal(<div ref={box} className="yr" role="dialog" aria-modal="true" aria-label="年度总结" data-state="open" tabIndex={-1} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();onClose()}}}>
  {report?<Show report={report} players={players} onClose={onClose}/>:<div className="yr-stage"><Sky at={0}/><div className="yr-wait">{error?<><p role="alert">{error}</p><button type="button" className="yr-btn" onClick={retry}>重试</button></>:<p role="status">正在加载…</p>}</div><div className="yr-bar"><button type="button" className="yr-icon" aria-label="关闭年度总结" onClick={onClose}><X size={22}/></button></div></div>}
 </div>,document.body);
}

function Sky({at}:{at:number}){
 // eslint-disable-next-line @next/next/no-img-element -- 四张拼成一条长背景，尺寸固定，不需要图片优化
 return <div className="yr-sky" style={{'--f':at} as CSSProperties} aria-hidden="true">{[4,3,2,1].map(i=><img key={i} src={`/year/sky${i}.webp`} width={900} height={2500} alt="" decoding="async" fetchPriority={i===1?'high':'auto'}/>)}</div>;
}

function Show({report:r,players,onClose}:{report:Report;players:YearPlayer[];onClose:()=>void}){
 const pages=useMemo(()=>yearPages(r),[r]),[at,setAt]=useState(0),[sound,setSound]=useState(soundOn);
 const player=useRef<YearSound|null>(null),locked=useRef(0),touch=useRef<{x:number;y:number}|null>(null),position=useRef(0);
 const byId=new Map(players.map(p=>[p.id,p])),me=byId.get(r.playerId),name=(id:string)=>byId.get(id)?.name??'球友';
 useEffect(()=>{
  const s=new YearSound();player.current=s;
  const hide=()=>{if(document.hidden)s.pause();else if(soundOn()&&s.playing)s.start()};document.addEventListener('visibilitychange',hide);
  return()=>{document.removeEventListener('visibilitychange',hide);s.stop()};
 },[]);
 const go=useCallback((step:number)=>{
  const now=performance.now(),from=position.current,next=Math.min(pages.length-1,Math.max(0,from+step));
  if(next===from||now<locked.current)return;
  locked.current=now+620;position.current=next;setAt(next);
  if(soundOn())player.current?.start();
  if(next===pages.length-1)markYearSeen(r.accountId,r.year);
 },[pages.length,r.accountId,r.year]);
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{
   const on=(e.target as HTMLElement|null)?.closest?.('button,a');
   if(['ArrowDown','ArrowRight','PageDown'].includes(e.key)||(e.key===' '||e.key==='Enter')&&!on){e.preventDefault();go(1)}
   else if(['ArrowUp','ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();go(-1)}
  };
  window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
 },[go]);
 const toggle=()=>{const next=!sound;setSound(next);try{localStorage.setItem(soundKey,next?'on':'off')}catch{/* 只管这一次 */}if(next)player.current?.start();else player.current?.pause()};
 const page=pages[at],last=at===pages.length-1,ctx:Ctx={r,me,name,byId};
 return <div className={'yr-stage is-'+page}
  onClick={e=>{if(!last&&at>0&&!(e.target as Element).closest('button,a'))go(1)}}
  onWheel={e=>{if(Math.abs(e.deltaY)>12)go(e.deltaY>0?1:-1)}}
  onTouchStart={e=>{const t=e.touches[0];touch.current=e.touches.length===1?{x:t.clientX,y:t.clientY}:null}}
  onTouchEnd={e=>{const s=touch.current,t=e.changedTouches[0];touch.current=null;if(!s||e.touches.length)return;const dy=t.clientY-s.y;if(Math.abs(dy)>44&&Math.abs(dy)>Math.abs(t.clientX-s.x)*1.2){e.preventDefault();go(dy<0?1:-1)}}}>
  <Sky at={altitude[page]}/><div className="yr-shade" aria-hidden="true"/>
  {pages.map((p,i)=><section key={p} className={'yr-page at-'+p} data-at={i===at?'on':i<at?'past':'next'} inert={i!==at} aria-label={titles[p]}>{Math.abs(i-at)<=1&&<Page page={p} on={i===at} ctx={ctx} onOpen={()=>go(1)} onAgain={()=>{position.current=0;setAt(0)}} onClose={onClose}/>}</section>)}
  <div className="yr-bar"><button type="button" className="yr-icon" aria-label="关闭年度总结" onClick={onClose}><X size={22}/></button><button type="button" className="yr-icon" aria-label={sound?'关掉音乐':'打开音乐'} aria-pressed={sound} onClick={toggle}>{sound?<Music2 size={20}/>:<VolumeX size={20}/>}</button></div>
  <div className="yr-climb" aria-hidden="true"><i style={{transform:`scaleY(${(at/(pages.length-1)).toFixed(3)})`}}/></div>
  {at>0&&!last&&<button type="button" className="yr-next" aria-label="下一屏" onClick={()=>go(1)}><ChevronUp size={26}/></button>}
 </div>;
}

type Ctx={r:Report;me?:YearPlayer;name:(id:string)=>string;byId:Map<string,YearPlayer>};
const titles:Record<YearPage,string>={cover:'封面',first:'第一局',days:'来了多少天',games:'打了多少局',best:'最佳搭档',worst:'最坑搭档',foes:'克星和手下败将',three:'比分最特别的几局',realm:'修为',help:'球场外',word:'年度字',poster:'分享图'};
const In=({i,children,className='',as:Tag='p'}:{i:number;children:ReactNode;className?:string;as?:'p'|'div'|'h2'})=><Tag className={'yr-in '+className} style={{'--i':i} as CSSProperties}>{children}</Tag>;

function Page({page,on,ctx,onOpen,onAgain,onClose}:{page:YearPage;on:boolean;ctx:Ctx;onOpen:()=>void;onAgain:()=>void;onClose:()=>void}){
 const {r,me,name,byId}=ctx;
 if(page==='cover')return <><div className="yr-top"><In i={0} className="yr-club">羽林大会</In><In i={1} as="h2" className="yr-year">{r.year}</In><In i={2} className="yr-sub">年度总结</In></div>
  {/* eslint-disable-next-line @next/next/no-img-element -- 固定尺寸的插图 */}
  <img className="yr-shuttle" src="/year/shuttle.webp" width={467} height={560} alt="" aria-hidden="true"/>
  <div className="yr-foot"><In i={4} as="div" className="yr-me"><AvatarImage p={me} eager/><strong>{name(r.playerId)}</strong></In><In i={5} as="div"><button type="button" className="yr-btn is-main" onClick={onOpen}>打开</button></In></div></>;
 if(page==='first'&&r.first){const g=r.first;return <div className="yr-mid"><In i={0} className="yr-lead">{dateText(g.at,true)}</In><In i={1} as="h2" className="yr-h">{r.year} 年的第一局</In><In i={2} as="div"><Board g={g} me={r.playerId} name={name}/></In>{g.venue&&<In i={3} className="yr-text">{g.venue}</In>}</div>}
 if(page==='days')return <><div className="yr-top"><In i={0} className="yr-lead">这一年你来了</In><In i={1} as="h2" className="yr-big"><Count n={r.days.length} on={on}/><small>天</small></In>
   {r.busy&&<In i={2} className="yr-text">打得最多的一天是 {dayText(r.busy.day)}，<br/>{timeText(r.busy.from)} 到 {timeText(r.busy.to)}，{r.busy.games} 局赢 {r.busy.wins} 局。</In>}{r.weeks>=3&&<In i={3} className="yr-text">连续 {r.weeks} 周都来了。</In>}</div><Blocks r={r} on={on}/></>;
 if(page==='games')return <><div className="yr-top"><In i={0} className="yr-lead">一共打了</In><In i={1} as="h2" className="yr-big"><Count n={r.games} on={on}/><small>局</small></In>
   <In i={2} className="yr-text">{r.wins>0&&<>赢了 <b>{count(r.wins)}</b> 局。<br/></>}上场{hoursText(r.minutes)}，得 {count(r.points)} 分。</In>
   {(r.streak&&r.streak.length>=3||r.mvps>0)&&<In i={3} className="yr-text">{r.streak&&r.streak.length>=3&&<>最长连赢 {r.streak.length} 局，{dateText(r.streak.to)}。</>}{r.mvps>0&&<><br/>当选 {r.mvps} 次全场 MVP。</>}</In>}
  </div><div className="yr-log"><Dots results={r.results} on={on}/><p>一个点是一局，实心的是赢的</p></div></>;
 if(page==='best'&&r.best)return <Mate kind="best" p={r.best} ctx={ctx} on={on} more={r.usual&&r.usual.playerId!==r.best.playerId?<>搭得最多的是 <b>{name(r.usual.playerId)}</b>，{r.usual.games} 局。</>:undefined}/>;
 if(page==='worst')return r.worst?<Mate kind="worst" p={r.worst} ctx={ctx} on={on}/>
  :<div className="yr-mid"><In i={0} className="yr-lead">最坑搭档</In><In i={1} as="h2" className="yr-h">没有</In><In i={2} className="yr-text">常搭的 {r.steady} 位，<br/>胜率都不低于一半。</In></div>;
 if(page==='foes')return <div className="yr-mid yr-versus">
  {r.nemesis&&<Foe i={0} title="你的克星" p={r.nemesis} ctx={ctx}/>}
  {/* eslint-disable-next-line @next/next/no-img-element -- 固定尺寸的插图 */}
  <In i={1} as="div" className="yr-duel"><img src="/year/duel.webp" width={560} height={568} alt=""/></In>
  {r.prey&&<Foe i={2} title="手下败将" p={r.prey} ctx={ctx}/>}
  {r.rival&&r.rival.playerId!==r.nemesis?.playerId&&r.rival.playerId!==r.prey?.playerId&&<In i={3} className="yr-text">碰面最多的是 <b>{name(r.rival.playerId)}</b>，<br/>{r.rival.games} 局，你赢 {r.rival.wins} 局。</In>}</div>;
 if(page==='three')return <div className="yr-mid yr-three"><In i={0} as="h2" className="yr-h">比分最特别的几局</In>
  {([['最胶着',r.tight],['赢得最轻松',r.sweet],['输得最惨',r.rough]] as const).map(([label,g],i)=>g&&<In key={label} i={i+1} as="div"><p className="yr-tag">{label}<span>{dateText(g.at)}</span></p><Board g={g} me={r.playerId} name={name} small/></In>)}</div>;
 if(page==='realm'&&r.realm)return <><div className="yr-top"><In i={0} className="yr-lead">修为最高</In><In i={1} as="h2" className="yr-big"><Count n={r.realm.high} on={on}/></In><In i={2} className="yr-text">{dateText(r.realm.highAt)}，{r.realm.name}。<br/>从 {r.realm.from} 开始，年底在 {r.realm.to}。</In></div><Ridge realm={r.realm}/></>;
 if(page==='help')return <div className="yr-mid"><In i={0} as="h2" className="yr-h">球场外</In><ul className="yr-help">{r.help.map((h,i)=><li key={h.kind} className="yr-in" style={{'--i':i+2} as CSSProperties}><span>{helpNames[h.kind][0]}</span><b>{count(h.times)}</b><span>{helpNames[h.kind][1]}</span></li>)}</ul></div>;
 if(page==='word')return <div className="yr-mid yr-wordbox"><In i={0} className="yr-lead">你的年度字</In><In i={1} as="div" className="yr-word">{r.word.char}</In><In i={2} className="yr-lead">{r.word.why}</In></div>;
 if(page==='poster')return <Poster ctx={{r,me,name,byId}} on={on} onAgain={onAgain} onClose={onClose}/>;
 return null;
}

/** 数字从零跳到位 */
function Count({n,on}:{n:number;on:boolean}){
 const [shown,setShown]=useState(n);
 useEffect(()=>{
  if(!on||still())return;
  let frame=0;const start=performance.now()+180,tick=(now:number)=>{const t=Math.min(1,Math.max(0,(now-start)/1000));setShown(Math.round(n*(1-(1-t)**3)));if(t<1)frame=requestAnimationFrame(tick)};
  frame=requestAnimationFrame(tick);return()=>{cancelAnimationFrame(frame);setShown(n)};
 },[n,on]);
 return <><span aria-hidden="true">{count(shown)}</span><span className="yr-sr">{count(n)}</span></>;
}

/** 换行只在两个名字之间，不把名字拆开 */
const Names=({all}:{all:string[]})=><span>{all.map((n,i)=><u key={i}>{n}{i<all.length-1&&' ·'}</u>)}</span>;
function Board({g,me,name,small=false}:{g:YearGame;me:string;name:(id:string)=>string;small?:boolean}){
 return <div className={'yr-board'+(small?' is-small':'')}><div className={g.won?'is-won':''}><Names all={[me,...g.mates].map(id=>id===me?'你':name(id))}/><b>{g.mine}</b></div><i aria-hidden="true"/><div className={g.won?'':'is-won'}><b>{g.theirs}</b><Names all={g.foes.map(name)}/></div></div>;
}

/** 一个点是一局，赢的是实心 */
const Pips=({p}:{p:YearPair})=><span className="yr-pips" aria-hidden="true">{Array.from({length:Math.min(60,p.games)},(_,i)=><i key={i} className={i<p.wins?'is-won':''}/>)}</span>;

function Mate({kind,p,ctx,more}:{kind:'best'|'worst';p:YearPair;ctx:Ctx;on:boolean;more?:ReactNode}){
 const who=ctx.byId.get(p.playerId);
 // eslint-disable-next-line @next/next/no-img-element -- 固定尺寸的插图
 return <div className="yr-mid yr-mate"><In i={0} as="div" className="yr-prop"><img src={kind==='best'?'/year/pair.webp':'/year/hole.webp'} width={kind==='best'?560:366} height={kind==='best'?322:520} alt=""/></In>
  <In i={1} className="yr-lead">{kind==='best'?'最佳搭档':'最坑搭档'}</In>
  <In i={2} as="div" className="yr-who"><AvatarImage p={who} eager/><h2>{ctx.name(p.playerId)}</h2></In>
  <In i={3} as="div" className="yr-score"><Pips p={p}/><strong>{pairText(p,'搭')}</strong></In>
  {more&&<In i={4} className="yr-text">{more}</In>}</div>;
}
function Foe({i,title,p,ctx}:{i:number;title:string;p:YearPair;ctx:Ctx}){
 return <In i={i} as="div" className="yr-foe"><AvatarImage p={ctx.byId.get(p.playerId)} eager/><div><span>{title}</span><h2>{ctx.name(p.playerId)}</h2><p>{pairText(p,'交手')}</p></div></In>;
}

/** 每个月一栋楼，一扇窗是一天，来打球的那天亮灯 */
function Blocks({r,on}:{r:Report;on:boolean}){
 const played=new Map(r.days.map(d=>[d.day,d.games])),first=Number(r.days[0]?.day.slice(5,7)??1),months=Array.from({length:13-first},(_,i)=>first+i),most=Math.max(1,...played.values());
 let lit=0;
 return <div className={'yr-blocks'+(months.length>4?' is-many':'')} role="img" aria-label={`亮灯的是来打球的日子，一共 ${r.days.length} 天`}>{months.map(m=>{
  const days=new Date(Date.UTC(r.year,m,0)).getUTCDate(),lead=(new Date(Date.UTC(r.year,m-1,1)).getUTCDay()+6)%7;
  return <div key={m} className="yr-block"><div>{Array.from({length:lead},(_,i)=><s key={'x'+i}/>)}{Array.from({length:days},(_,i)=>{const games=played.get(`${r.year}-${String(m).padStart(2,'0')}-${String(i+1).padStart(2,'0')}`);return <i key={i} className={games?'is-lit':''} style={games?{'--g':(.55+.45*games/most).toFixed(2),'--d':(on?300+lit++*45:0)+'ms'} as CSSProperties:undefined}/>})}</div><span>{m} 月</span></div>})}</div>;
}

/** 一局一个点，按先后排下来，赢的是实心的金色 */
function Dots({results,on}:{results:string;on:boolean}){
 const canvas=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const el=canvas.current,g=el?.getContext('2d');if(!el||!g||!on)return;
  el.style.height=el.style.flex='';const ratio=Math.min(3,window.devicePixelRatio||1),w=el.clientWidth,space=el.clientHeight,n=results.length;
  // 正好铺满这块地方的最大间距，局数少的也不放得太大
  let gap=Math.min(22,Math.sqrt(w*space/n));while(Math.ceil(n/Math.floor(w/gap))*gap>space)gap*=.985;
  const cols=Math.floor(w/gap),left=(w-cols*gap)/2,h=Math.ceil(Math.ceil(n/cols)*gap);el.style.height=h+'px';el.style.flex='none';el.width=w*ratio;el.height=h*ratio;let frame=0,start=0;
  const paint=(shown:number)=>{g.setTransform(ratio,0,0,ratio,0,0);g.clearRect(0,0,w,h);for(let i=0;i<shown;i++){g.beginPath();g.arc(left+(i%cols+.5)*gap,(Math.floor(i/cols)+.5)*gap,gap*.3,0,7);if(results[i]==='1'){g.fillStyle='#f0c98a';g.fill()}else{g.lineWidth=Math.max(.8,gap*.07);g.strokeStyle='rgba(253,243,223,.45)';g.stroke()}}};
  if(still()){paint(n);return}
  const tick=(now:number)=>{start||=now;const t=Math.min(1,Math.max(0,(now-start-350)/1100));paint(Math.round(n*t));if(t<1)frame=requestAnimationFrame(tick)};frame=requestAnimationFrame(tick);
  return()=>cancelAnimationFrame(frame);
 },[results,on]);
 return <canvas ref={canvas} className="yr-dots" role="img" aria-label="一个点是一局，实心的是赢的"/>;
}

/** 一年的修为画成一道山脊 */
function Ridge({realm}:{realm:NonNullable<Report['realm']>}){
 const {line,high}=realm,low=Math.min(...line),span=Math.max(60,high-low),x=(i:number)=>i/(line.length-1)*100,y=(v:number)=>16+(high-v)/span*44,top=line.indexOf(high),path=line.map((v,i)=>`${i?'L':'M'}${x(i).toFixed(2)} ${y(v).toFixed(2)}`).join('');
 const side=x(top)>70?'is-left':x(top)<30?'is-right':'';
 return <div className="yr-ridge" role="img" aria-label={`一年里修为从 ${realm.from} 到 ${realm.to}，最高 ${high}`}><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="yr-rock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7d8f9c"/><stop offset=".45" stopColor="#3c5468"/><stop offset="1" stopColor="#14263a"/></linearGradient></defs><path d={path+'L100 100L0 100Z'} fill="url(#yr-rock)"/><path d={path} fill="none" stroke="#f0c98a" strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round"/></svg>
  <span className={'yr-flag '+side} style={{left:x(top)+'%',top:y(high)+'%'}}><b>{high}</b></span><em style={{top:y(line[0])+'%'}}>{realm.from}</em><em className="is-end" style={{top:y(line.at(-1)!)+'%'}}>{realm.to}</em></div>;
}

function Poster({ctx,on,onAgain,onClose}:{ctx:Ctx;on:boolean;onAgain:()=>void;onClose:()=>void}){
 const {r,me,name}=ctx,nick=me?.name??'',avatarId=me?.avatarId,[image,setImage]=useState<{url:string;file:File}>(),[failed,setFailed]=useState(false),[tip,setTip]=useState(''),names=useRef(name);
 useEffect(()=>{names.current=name});
 useEffect(()=>{
  let live=true;
  void drawYearPoster(r,{name:nick,avatarId},id=>names.current(id)).then(made=>{if(live)setImage(made)}).catch(()=>{if(live)setFailed(true)});
  return()=>{live=false};
 // 网站每隔几秒会刷新名单，名字和头像没变就不重画
 },[r,nick,avatarId]);
 const save=async()=>{
  if(!image)return;
  try{if(navigator.canShare?.({files:[image.file]})&&window.matchMedia('(pointer: coarse)').matches){await navigator.share({files:[image.file]});return}}
  catch(e){if(e instanceof Error&&e.name==='AbortError')return}
  const a=document.createElement('a');a.href=image.url;a.download=image.file.name;a.click();setTip('没保存成功的话，长按图片保存');
 };
 return <div className="yr-mid yr-share" data-on={on}>
  {/* eslint-disable-next-line @next/next/no-img-element -- 刚画好的图，长按就能保存 */}
  <In i={0} as="div" className="yr-poster">{image?<img src={image.url} width={1080} height={1800} alt={`${name(r.playerId)}的 ${r.year} 年度总结`}/>:<p role="status">{failed?'图片生成失败，可以直接截屏':'正在生成图片…'}</p>}</In>
  <In i={1} as="div" className="yr-actions"><button type="button" className="yr-btn is-main" disabled={!image} onClick={()=>void save()}><Download size={18}/>保存图片</button><button type="button" className="yr-btn" onClick={onAgain}><RotateCcw size={17}/>再看一遍</button></In>
  <In i={2} className="yr-note">{tip||'长按图片也能保存'}</In><In i={2} as="div"><button type="button" className="yr-plain" onClick={onClose}>回羽林大会</button></In></div>;
}
