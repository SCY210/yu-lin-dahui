'use client';
import {useEffect,useRef,useState,type ComponentType} from 'react';
import {digBoard,games,type GameId} from '../lib/domain/pet-world';

/** 灵兽世界的四个小游戏 (docs/PET_WORLD.md 第 6 节)：叠在世界上的 2D 面板，全在手机上算，玩完只报一次分数和用时
 * （onDone），奖励由服务器按分数档定。没玩完就退出不结算。 */
type Done=(score:number,ms:number)=>void;
type Props={onDone:Done;onQuit:()=>void};

/** 开始前的说明：每次都写玩法，第一次多一句提示 */
/** 现在几点（手机的钟） */
const clock=()=>Date.now();
export function GameStart({game,first,left,perDay,pending,onStart,onQuit,onBag}:{game:GameId;first:boolean;left:number;perDay:number;pending:boolean;onStart:(practice:boolean)=>void;onQuit:()=>void;onBag:()=>void}){
 const g=games[game];
 return <div className="pw-game-start">
  <h3>{g.name}</h3>
  <p>{g.how}</p>
  {first&&<p className="pw-first"><b>第一次玩：</b>{g.hint}</p>}
  <p className="pw-note">{left>0?`今天还有 ${left} 次有奖励（每天 ${perDay} 次）。`:`今天有奖励的 ${perDay} 次用完了，再玩只算练手。`}分数线：{g.tiers.join(' / ')} 分。</p>
  {game==='dig'&&<p className="pw-note">第一格不会塌。点已翻开的数字可查看周围范围，数字只表示宝物数量。挖到 2 块才有奖励。</p>}
  {pending&&<p className="pw-first">上局还有物品暂存，请先到背包领取。也可以先练习。</p>}
  <p className="pw-note">练习不扣次数、不发奖、不上传。正式局没到第一档也会用掉一次机会。</p>
  <div className="pw-actions">
   {pending?<button type="button" className="primary" onClick={onBag}>去领暂存</button>:left>0&&<button type="button" className="primary" onClick={()=>onStart(false)}>开始</button>}
   <button type="button" className={left>0||pending?'secondary':'primary'} onClick={()=>onStart(true)}>先练一局</button>
   <button type="button" className="ghost" onClick={onQuit}>不玩了</button>
  </div>
 </div>;
}

/* ---------- 古洞挖宝：8×8 格子，数字是周围八格里有几块宝，挖到塌方就结束 ---------- */
type Cell={what:'gem'|'trap'|'none';open:boolean;near:number};
function digCells(safe:number):Cell[]{
 const n=digBoard.size*digBoard.size,cells:Cell[]=Array.from({length:n},()=>({what:'none' as const,open:false,near:0}));
 const free=cells.map((_,i)=>i).filter(i=>i!==safe);
 for(let i=free.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[free[i],free[j]]=[free[j],free[i]]}
 free.slice(0,digBoard.treasures).forEach(i=>{cells[i].what='gem'});
 free.slice(digBoard.treasures,digBoard.treasures+digBoard.traps).forEach(i=>{cells[i].what='trap'});
 cells.forEach((c,i)=>{const x=i%digBoard.size,y=Math.floor(i/digBoard.size);
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const nx=x+dx,ny=y+dy;if((dx||dy)&&nx>=0&&ny>=0&&nx<digBoard.size&&ny<digBoard.size&&cells[ny*digBoard.size+nx].what==='gem')c.near++}});
 return cells;
}
export function DigGame({onDone,onQuit}:Props){
 const [cells,setCells]=useState<Cell[]|null>(null),[over,setOver]=useState<'trap'|'stop'|null>(null),start=useRef(0),timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current)},[]);
 const [focus,setFocus]=useState<number|null>(null);
 const around=(i:number)=>focus!==null&&i!==focus&&Math.abs(Math.floor(i/digBoard.size)-Math.floor(focus/digBoard.size))<=1&&Math.abs(i%digBoard.size-focus%digBoard.size)<=1;
 const nearby=cells?.filter((_,i)=>around(i))??[];
 const missing=focus===null||!cells?0:cells[focus].near-nearby.filter(c=>c.open&&c.what==='gem').length;
 const found=cells?.filter(c=>c.open&&c.what==='gem').length??0;
 /** 清点一下再结算：一局至少这么久 */
 const finish=(score:number,how:'trap'|'stop')=>{
  setOver(how);
  timer.current=setTimeout(()=>onDone(score,clock()-start.current),Math.max(600,games.dig.minMs-(clock()-start.current)));
 };
 const dig=(i:number)=>{
  if(over)return;
  let next=cells;
  if(!next){next=digCells(i);start.current=clock()}
  if(next[i].open){if(next[i].what==='none')setFocus(focus===i?null:i);return}
  if(next[i].what==='none')setFocus(i);
  next=next.map((c,k)=>k===i?{...c,open:true}:c);setCells(next);
  const got=next.filter(c=>c.open&&c.what==='gem').length;
  if(next[i].what==='trap')finish(got,'trap');
  else if(got>=digBoard.treasures)finish(got,'stop');
 };
 return <div className="pw-game pw-dig">
  <div className="pw-game-side">
   <h3>古洞挖宝</h3>
   <p className="pw-score">挖到 <b>{found}</b> / {digBoard.treasures} 块</p>
   <p className="pw-note" role="status">{over==='trap'?'塌方了，正在清点…':over?'收工，正在清点…':focus===null?'数字表示周围八格里宝物的块数。挖到塌方就结束。':missing?`圈内还有 ${missing} 块宝，也可能有塌方。`:'圈内没有剩余宝物，换个位置挖。'}</p>
   <p className="pw-note">奖励线 2 / 4 / 7 块</p>
   <div className="pw-actions">
    <button type="button" className="primary" disabled={!cells||!!over} onClick={()=>finish(found,'stop')}>收工结算</button>
    {!cells&&<button type="button" className="ghost" onClick={onQuit}>不玩了</button>}
   </div>
  </div>
  <div className="pw-dig-grid" role="grid" aria-label="古洞的格子">
   {Array.from({length:digBoard.size*digBoard.size},(_,i)=>{const c=cells?.[i],shown=c?.open||(over&&c&&c.what!=='none');
    return <button type="button" key={i} role="gridcell" className={'pw-dig-cell'+(shown?' open '+c!.what:'')+(!over&&i===focus?' chosen':!over&&around(i)&&!shown?missing?' search':' spent':'')} disabled={!!over||!!c?.open&&c.what!=='none'} aria-label={`第 ${Math.floor(i/digBoard.size)+1} 行第 ${i%digBoard.size+1} 格${c?.open?c.what==='gem'?'：宝物':c.what==='trap'?'：塌方':`：周围 ${c.near} 块宝`:''}`} onClick={()=>dig(i)}>
     {shown?(c!.what==='gem'?'宝':c!.what==='trap'?'塌':c!.near):''}</button>})}
  </div>
 </div>;
}

/* ---------- 竹林采药：30 秒里点亮起的药草，别点到毒草 ---------- */
const roundMs=30000;
type Bush={kind:'herb'|'poison';until:number}|null;
export function HerbGame({onDone,onQuit}:Props){
 const [bushes,setBushes]=useState<Bush[]>(()=>Array.from({length:12},()=>null)),[score,setScore]=useState(0),[left,setLeft]=useState(roundMs),[flash,setFlash]=useState<{i:number;good:boolean}|null>(null);
 const live=useRef({score:0,start:0,next:0,done:false});
 useEffect(()=>{
  const s=live.current;s.start=clock();s.next=s.start+400;
  const tick=setInterval(()=>{
   const now=clock(),remain=roundMs-(now-s.start);
   if(remain<=0){if(!s.done){s.done=true;clearInterval(tick);onDone(Math.max(0,s.score),now-s.start)}return}
   setLeft(remain);
   setBushes(list=>{
    let next=list.map(b=>b&&b.until<=now?null:b);
    if(now>=s.next){
     s.next=now+450+Math.random()*220;
     const idle=next.map((b,i)=>b?-1:i).filter(i=>i>=0);
     if(idle.length){const i=idle[Math.floor(Math.random()*idle.length)];next=next.map((b,k)=>k===i?{kind:Math.random()<.22?'poison' as const:'herb' as const,until:now+1000}:b)}
    }
    return next;
   });
  },100);
  return()=>clearInterval(tick);
 },[onDone]);
 const tap=(i:number)=>{
  const b=bushes[i];if(!b||live.current.done)return;
  live.current.score=Math.max(0,live.current.score+(b.kind==='herb'?1:-2));setScore(live.current.score);
  setFlash({i,good:b.kind==='herb'});setBushes(list=>list.map((x,k)=>k===i?null:x));
 };
 return <div className="pw-game pw-herb">
  <div className="pw-game-side">
   <h3>竹林采药</h3>
   <p className="pw-score"><b>{score}</b> 分 · 还剩 {Math.ceil(left/1000)} 秒</p>
   <p className="pw-note">绿的是药草 +1，紫的是毒草 −2。</p>
   <div className="pw-actions"><button type="button" className="ghost" onClick={onQuit}>不玩了（不结算）</button></div>
  </div>
  <div className="pw-herb-grid">
   {bushes.map((b,i)=><button type="button" key={i} className={'pw-bush'+(b?' on '+b.kind:'')+(flash?.i===i?(flash.good?' hit':' miss'):'')} aria-label={b?(b.kind==='herb'?'药草':'毒草'):'草丛'} onPointerDown={()=>tap(i)}><i/></button>)}
  </div>
 </div>;
}

/* ---------- 捕灵蝶：30 秒里划过去兜住灵蝶，彩蝶分高 ---------- */
type Fly={id:number;x:number;y:number;vx:number;vy:number;rare:boolean;phase:number};
export function BugGame({onDone,onQuit}:Props){
 const [flies,setFlies]=useState<Fly[]>([]),[score,setScore]=useState(0),[left,setLeft]=useState(roundMs),[net,setNet]=useState<{x:number;y:number}|null>(null);
 const live=useRef({score:0,start:0,next:0,id:0,done:false,list:[] as Fly[],last:0}),field=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const s=live.current;s.start=s.last=clock();s.next=s.start+300;
  const tick=setInterval(()=>{
   const now=clock(),dt=Math.min(.1,(now-s.last)/1000),remain=roundMs-(now-s.start);s.last=now;
   if(remain<=0){if(!s.done){s.done=true;clearInterval(tick);onDone(s.score,now-s.start)}return}
   setLeft(remain);
   s.list=s.list.map(f=>({...f,x:f.x+f.vx*dt,y:f.y+f.vy*dt+Math.sin(now/260+f.phase)*.004})).filter(f=>f.x>-.1&&f.x<1.1);
   if(now>=s.next){
    s.next=now+420+Math.random()*180;
    const fromLeft=Math.random()<.5,speed=.22+Math.random()*.2;
    s.list=[...s.list,{id:++s.id,x:fromLeft?-.05:1.05,y:.12+Math.random()*.76,vx:fromLeft?speed:-speed,vy:(Math.random()-.5)*.08,rare:Math.random()<.12,phase:Math.random()*6}];
   }
   setFlies(s.list);
  },40);
  return()=>clearInterval(tick);
 },[onDone]);
 const sweep=(e:{clientX:number;clientY:number})=>{
  const s=live.current,box=field.current?.getBoundingClientRect();if(!box||s.done)return;
  const x=(e.clientX-box.left)/box.width,y=(e.clientY-box.top)/box.height,r=.075,ratio=box.width/box.height;
  setNet({x,y});
  const caught=s.list.filter(f=>Math.hypot(f.x-x,(f.y-y)/ratio)<r);
  if(!caught.length)return;
  s.list=s.list.filter(f=>!caught.includes(f));s.score+=caught.reduce((n,f)=>n+(f.rare?3:1),0);setScore(s.score);setFlies(s.list);
 };
 return <div className="pw-game pw-bug">
  <div className="pw-game-side">
   <h3>捕灵蝶</h3>
   <p className="pw-score"><b>{score}</b> 分 · 还剩 {Math.ceil(left/1000)} 秒</p>
   <p className="pw-note">手指划过去兜住：白蝶 +1，彩蝶 +3。</p>
   <div className="pw-actions"><button type="button" className="ghost" onClick={onQuit}>不玩了（不结算）</button></div>
  </div>
  <div className="pw-bug-field" ref={field} onPointerDown={sweep} onPointerMove={sweep} aria-label="花海">
   {flies.map(f=><span key={f.id} className={'pw-fly'+(f.rare?' rare':'')} style={{left:f.x*100+'%',top:f.y*100+'%'}} aria-hidden="true"/>)}
   {net&&<span className="pw-net" style={{left:net.x*100+'%',top:net.y*100+'%'}} aria-hidden="true"/>}
  </div>
 </div>;
}

/* ---------- 灵泉垂钓：等浮漂下沉点一下，再按住让鱼停在绿区 ---------- */
const reelMs=8000,biteMs=900;
export function FishGame({onDone,onQuit}:Props){
 const [phase,setPhase]=useState<'wait'|'bite'|'reel'|'lost'>('wait'),[note,setNote]=useState('等浮漂下沉…'),[bar,setBar]=useState({fish:.3,zone:.4,inside:false,left:reelMs,held:0});
 const live=useRef({start:0,biteAt:0,react:0,hold:false,fish:.3,zone:.4,dir:1,inZone:0,reelStart:0,last:0,done:false});
 const timers=useRef<ReturnType<typeof setTimeout>[]>([]),tick=useRef<ReturnType<typeof setInterval>|null>(null);
 const cast=()=>{
  timers.current.forEach(clearTimeout);timers.current=[];
  setPhase('wait');
  timers.current.push(setTimeout(()=>{
   live.current.biteAt=clock();setPhase('bite');setNote('咬钩了！快点！');
   timers.current.push(setTimeout(()=>{setPhase(p=>{if(p==='bite'){setNote('慢了一步，鱼跑了。');return 'lost'}return p})},biteMs));
  },1500+Math.random()*2500));
 };
 const first=useRef(cast);
 useEffect(()=>{live.current.start=clock();const t=setTimeout(()=>first.current(),0);return()=>{clearTimeout(t);timers.current.forEach(clearTimeout);if(tick.current)clearInterval(tick.current)}},[]);
 const reel=()=>{
  const s=live.current;s.reelStart=s.last=clock();s.fish=.3;s.zone=.4;s.inZone=0;
  setPhase('reel');setNote('按住往右拉，松开往左漂，让鱼留在绿区。');
  tick.current=setInterval(()=>{
   const now=clock(),dt=Math.min(.1,(now-s.last)/1000),t=now-s.reelStart;s.last=now;
   // 绿区自己左右漂；鱼按住往右、松开往左
   s.zone+=s.dir*dt*(.16+.1*Math.sin(now/700));if(s.zone>.74){s.zone=.74;s.dir=-1}if(s.zone<0){s.zone=0;s.dir=1}
   if(Math.random()<dt*.5)s.dir=-s.dir;
   s.fish=Math.max(0,Math.min(1,s.fish+(s.hold?.55:-.45)*dt));
   const inside=s.fish>=s.zone&&s.fish<=s.zone+.26;if(inside)s.inZone+=dt*1000;
   if(t>=reelMs){
    if(tick.current)clearInterval(tick.current);
    if(!s.done){s.done=true;onDone(Math.max(0,Math.min(100,Math.round(s.react+80*Math.min(1,s.inZone/reelMs)))),now-s.start)}
    return;
   }
   setBar({fish:s.fish,zone:s.zone,inside,left:reelMs-t,held:s.inZone});
  },40);
 };
 const press=()=>{
  const s=live.current;
  if(phase==='wait'){setNote('太早了，浮漂还没动。重新抛竿…');cast()}
  else if(phase==='bite'){s.react=Math.round(20*Math.max(0,1-(clock()-s.biteAt)/biteMs));timers.current.forEach(clearTimeout);reel()}
  else if(phase==='reel')s.hold=true;
 };
 return <div className="pw-game pw-fish">
  <div className="pw-game-side">
   <h3>灵泉垂钓</h3>
   <p className="pw-score">{phase==='reel'?<>稳住 <b>{Math.round(bar.held/reelMs*100)}</b>% · 还剩 {Math.ceil(bar.left/1000)} 秒</>:phase==='lost'?'鱼跑了':'等鱼咬钩'}</p>
   <p className="pw-note" role="status">{note}</p>
   <div className="pw-actions">
    {phase==='lost'&&<button type="button" className="primary" onClick={()=>{setNote('等浮漂下沉…');cast()}}>再抛一竿</button>}
    {phase!=='reel'&&<button type="button" className="ghost" onClick={onQuit}>不玩了（不结算）</button>}
   </div>
  </div>
  <button type="button" className={'pw-fish-pool '+phase} aria-label={phase==='reel'?'按住收线':'点一下提竿'} disabled={phase==='lost'}
   onPointerDown={press} onPointerUp={()=>{live.current.hold=false}} onPointerLeave={()=>{live.current.hold=false}} onPointerCancel={()=>{live.current.hold=false}}
   onKeyDown={e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat)press()}} onKeyUp={()=>{live.current.hold=false}}>
   {phase==='reel'?<span className="pw-reel"><i className="zone" style={{left:bar.zone*100+'%'}}/><i className={'fish'+(bar.inside?' in':'')} style={{left:bar.fish*100+'%'}}/></span>
    :<span className="pw-bobber" aria-hidden="true"/>}
   <small>{phase==='reel'?'按住这里':phase==='bite'?'点！':'浮漂一沉就点这里'}</small>
  </button>
 </div>;
}

export const gameViews:Record<GameId,ComponentType<Props>>={fish:FishGame,herb:HerbGame,bug:BugGame,dig:DigGame};
