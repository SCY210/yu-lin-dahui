'use client';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {PetMark} from './pet-mark';
import {GameIcon} from './game-icons';
import {assetsOf,board,buildCostOf,fullGroup,growOptions,levelNames,rentOf,rules as gameRules,skills,type Act,type El,type Game} from '../lib/domain/lingyuan';
import type {LingyuanRules} from '../lib/domain/lingyuan-tickets';
import './pet-lingyuan.css';

/** 灵园争霸 (docs/LINGYUAN.md)：大厅（开桌、入座、灵园帖）、桌上（选灵宠、补傀儡、开局）和对局（棋盘、骰子、买地盖楼、
 * 神通、快捷喊话）。每一步都由房间算好发过来（lib/lingyuan-room.ts），这里只显示和发操作。 */
type Hall={me:string;tickets:number;freeUsed:boolean;boughtToday:number;rewardsLeft:number;rules:LingyuanRules;balance:number;canEdit?:true;roundChoices:number[];
 rooms:{id:string;host:string;names:string[];bots:number;phase:'lobby'|'playing';maxRounds:number;created:number;round?:number}[]};
type MemberView={playerId:string;name:string;pet:{kind:string;stage:string;name:string;el:El}|null;present:boolean;ticket:boolean|null};
type RoomView={id:string;me:string;host:string;phase:'lobby'|'playing'|'over';maxRounds:number;bots:number;members:MemberView[];pets:{id:string;kind:string;stage:string;name:string;el:El}[];pet:string|null;watch:boolean;
 game:Game|null;due:number|null;settled:boolean;rewards:Record<string,number>|null;note:string|null;now:number};
const api='/api/lingyuan';
const colors=['#c2453a','#2f6fb3','#2f8a52','#b07a17'];
const elColor:Record<El,string>={'风':'#3f9a8c','水':'#3a6fb8','土':'#9a6b2e','火':'#c4482f','雷':'#7b55b5'};
const kindIcon:Record<string,string>={start:'start',jail:'jail',spring:'spring',doom:'doom',chance:'fortune',tax:'tax',vein:'vein'};
const corners=new Set(['start','jail','spring','doom']);
const roundName:Record<number,string>={12:'快局',20:'标准',30:'长局'};
const emotes=['发财了','求放过','手下留情','哈哈哈','我的灵地！','天助我也'];
const introKey=(a:string)=>'yulin-hint:lingyuan-intro-1:'+a,roomKey=(a:string)=>'yulin-lingyuan-room:'+a;
const store={get:(k:string)=>{try{return localStorage.getItem(k)}catch{return null}},set:(k:string,v:string|null)=>{try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch{/* private mode */}}};
/** 9×9 的外圈：0 在右下角，沿底边往左、左边往上、顶边往右、右边往下 */
function cellOf(i:number){
 if(i<=8)return {row:9,col:9-i};
 if(i<=16)return {row:9-(i-8),col:1};
 if(i<=24)return {row:1,col:1+(i-16)};
 return {row:1+(i-24),col:9};
}
async function post<T>(body:object):Promise<T>{
 const r=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const out=await r.json().catch(()=>({})) as T&{error?:unknown};
 if(!r.ok)throw Error(typeof out.error==='string'?out.error:'灵园暂时进不去，请稍后再试');
 return out;
}

export default function PetLingyuan({actor}:{actor?:string}){
 const [hall,setHall]=useState<Hall|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [roomId,setRoomId]=useState<string|null>(()=>actor?store.get(roomKey(actor)):null);
 const [panel,setPanel]=useState<'rules'|'edit'|null>(null),[intro,setIntro]=useState(()=>!!actor&&store.get(introKey(actor))!=='1');
 const load=useCallback(async()=>{
  try{const r=await fetch(api,{cache:'no-store'}),out=await r.json() as Hall&{error?:string};if(!r.ok)throw Error(out.error??'灵园暂时进不去');setHall(out);setError('')}
  catch(e){setError((e as Error).message)}
 },[]);
 useEffect(()=>{
  if(roomId)return;
  const first=setTimeout(()=>void load(),0),t=setInterval(()=>{if(!document.hidden)void load()},8000);
  return ()=>{clearTimeout(first);clearInterval(t)};
 },[load,roomId]);
 const enter=(id:string|null)=>{if(actor)store.set(roomKey(actor),id);setRoomId(id)};
 const act=async<T,>(body:object,then:(x:T)=>void)=>{setBusy(true);setError('');try{then(await post<T>({...body,actor}))}catch(e){setError((e as Error).message)}finally{setBusy(false)}};
 const closeIntro=()=>{if(actor)store.set(introKey(actor),'1');setIntro(false)};
 if(roomId)return <Table key={roomId} roomId={roomId} actor={actor} onLeave={()=>{enter(null);void load()}}/>;
 if(!hall)return <div className="ly">{error?<div role="alert">{error} <button type="button" className="secondary" onClick={()=>void load()}>重试</button></div>:<p role="status">正在走进灵园…</p>}</div>;
 const rewardsLine=hall.rules.rewards.map((v,i)=>`第 ${i+1} 名 ${v}`).join('、');
 return <div className="ly">
  <header className="ly-hall-head">
   <div className="ly-stat"><GameIcon name="ticket"/><span><b>{hall.tickets}</b><small>灵园帖</small></span></div>
   <div className="ly-stat"><GameIcon name="chest"/><span><b>{hall.rewardsLeft}</b><small>今天还能领奖</small></span></div>
   <div className="ly-stat"><GameIcon name="coin"/><span><b>{hall.balance}</b><small>灵兽币</small></span></div>
   <div className="ly-tools">
    <button type="button" className="ghost" onClick={()=>setIntro(true)}>引导</button>
    <button type="button" className="ghost" aria-expanded={panel==='rules'} onClick={()=>setPanel(panel==='rules'?null:'rules')}>规则</button>
    {hall.canEdit&&<button type="button" className="ghost" aria-expanded={panel==='edit'} onClick={()=>setPanel(panel==='edit'?null:'edit')}>宗主</button>}
   </div>
  </header>
  {panel==='rules'&&<RulesPanel rules={hall.rules}/>}
  {panel==='edit'&&<EditRules rules={hall.rules} busy={busy} onSave={r=>void act<Hall>({action:'rules',rules:r},h=>{setHall(h);setPanel(null)})}/>}
  {error&&<p className="ly-error" role="alert">{error}</p>}
  <section className="ly-card ly-hero">
   <h3>开一桌</h3>
   <p className="ly-note">2–4 人，空位可以补灵宠傀儡。两位以上真人开局时每人用一张灵园帖，结束按名次领灵兽币（{rewardsLine}，每天前 {hall.rules.rewardGames} 局）；一个人带傀儡是练习局，不用帖子也没有奖励。</p>
   <div className="ly-row">{hall.roundChoices.map(n=><button key={n} type="button" className={n===20?'primary':'secondary'} disabled={busy}
    onClick={()=>void act<{room:string}>({action:'create',maxRounds:n},x=>enter(x.room))}>{roundName[n]??''}开桌 · {n} 轮</button>)}</div>
  </section>
  <section className="ly-card">
   <h3>灵园帖</h3>
   <p className="ly-note">每天送 1 张（{hall.freeUsed?'今天的已用':'今天的还在'}），不够可以花 {hall.rules.ticketPrice} 灵兽币买 1 张，每天最多买 {hall.rules.buyPerDay} 张，买的不过期。</p>
   <button type="button" className="secondary" disabled={busy||hall.boughtToday>=hall.rules.buyPerDay||hall.balance<hall.rules.ticketPrice}
    onClick={()=>void act<Hall>({action:'buy',count:1,requestId:crypto.randomUUID()},setHall)}>花 {hall.rules.ticketPrice} 灵兽币买 1 张</button>
  </section>
  <section className="ly-card">
   <h3>正在开的桌子</h3>
   {hall.rooms.length?<ul className="ly-rooms">{hall.rooms.map(r=><li key={r.id}>
    <span><b>{r.host}的一桌</b><small>{[...r.names,...Array(r.bots).fill('傀儡')].join('、')} · {roundName[r.maxRounds]??''}{r.maxRounds} 轮{r.phase==='playing'?` · 第 ${r.round??1} 轮`:''}</small></span>
    <button type="button" className={r.phase==='lobby'?'primary':'ghost'} disabled={busy}
     onClick={()=>void act<{room:string}>({action:'join',room:r.id},()=>enter(r.id))}>{r.phase==='lobby'?(r.names.length+r.bots>=4?'满了':'入座'):'观战'}</button>
   </li>)}</ul>:<p className="ly-note">还没有人开桌，开一桌等朋友来吧。</p>}
  </section>
  {intro&&<Intro rules={hall.rules} onClose={closeIntro}/>}
 </div>;
}

/** 一桌：连上房间，按房间发来的样子显示；断线自动重连 */
function Table({roomId,actor,onLeave}:{roomId:string;actor?:string;onLeave:()=>void}){
 const [view,setView]=useState<RoomView|null>(null),[error,setError]=useState(''),[lost,setLost]=useState(false),[skew,setSkew]=useState(0);
 const [bubbles,setBubbles]=useState<{id:number;playerId:string;text:string}[]>([]),socket=useRef<WebSocket|null>(null),ended=useRef(false);
 useEffect(()=>{
  let stop=false,tries=0,ping:ReturnType<typeof setInterval>|undefined,url='';
  const connect=async()=>{
   try{
    if(!url){const out=await post<{token:string}>({action:'join',room:roomId,actor});url=`/api/lingyuan/ws?room=${roomId}&t=${out.token}`}
    if(stop)return;
    const ws=new WebSocket(location.origin.replace(/^http/,'ws')+url);socket.current=ws;
    ws.onopen=()=>{tries=0;setLost(false);ping=setInterval(()=>{try{ws.send('ping')}catch{/* closing */}},10000)};
    ws.onmessage=e=>{if(e.data==='pong')return;try{const m=JSON.parse(e.data);
     if(m.t==='room'){setView(m);setSkew(m.now-Date.now());if(m.phase==='over'&&m.settled)ended.current=true}
     else if(m.t==='emote'){const id=Date.now()+Math.random();setBubbles(b=>[...b.slice(-5),{id,playerId:m.playerId,text:m.text}]);setTimeout(()=>setBubbles(b=>b.filter(x=>x.id!==id)),3200)}
     else if(m.t==='error')setError(m.message)}catch{/* ignore */}};
    ws.onclose=()=>{clearInterval(ping);if(stop||ended.current)return;setLost(true);if(tries++<8)setTimeout(()=>void connect(),1000*Math.min(tries,3))};
   }catch(e){if(!stop)setError((e as Error).message)}
  };
  void connect();
  return ()=>{stop=true;clearInterval(ping);socket.current?.close()};
 },[roomId,actor]);
 const send=(m:object)=>{setError('');try{socket.current?.send(JSON.stringify(m))}catch{setError('连接断了，正在重连')}};
 const leave=()=>{if(view?.phase==='lobby'&&!view.watch)send({t:'leave'});onLeave()};
 if(!view)return <div className="ly">{error?<div role="alert">{error} <button type="button" className="secondary" onClick={onLeave}>回大厅</button></div>:<p role="status">正在入座…</p>}</div>;
 return <div className="ly">
  {lost&&<p className="ly-error" role="status">连接断了，正在重连…（这段时间由你的灵宠替你走）</p>}
  {error&&<p className="ly-error" role="alert">{error}</p>}
  {view.phase==='lobby'?<Lobby view={view} send={send} leave={leave}/>:view.game&&<Match view={view} game={view.game} skew={skew} send={send} leave={leave} bubbles={bubbles}/>}
  {view.note&&<p className="ly-note" role="status">{view.note}</p>}
 </div>;
}

function Lobby({view,send,leave}:{view:RoomView;send:(m:object)=>void;leave:()=>void}){
 const host=view.host===view.me,seats=view.members.length+view.bots,humans=view.members.length;
 return <section className="ly-card ly-lobby">
  <h3>等人入座 · {roundName[view.maxRounds]??''}{view.maxRounds} 轮</h3>
  <ol className="ly-seats">
   {view.members.map((m,i)=><li key={m.playerId} style={{'--seat':colors[i]} as React.CSSProperties}>
    {m.pet?<PetMark kind={m.pet.kind} stage={m.pet.stage} size="ring"/>:<i className="ly-face">{m.name.slice(0,1)}</i>}
    <span><b>{m.name}{m.playerId===view.host?' · 房主':''}</b><small>{m.pet?`${m.pet.name} · ${m.pet.el}系 · 神通「${skills[m.pet.el].name}」`:'没带灵宠：开局随机一种五行'}{m.present?'':' · 不在'}</small></span>
   </li>)}
   {Array.from({length:view.bots},(_,i)=><li key={'bot'+i} className="bot" style={{'--seat':colors[humans+i]} as React.CSSProperties}><i className="ly-face">傀</i><span><b>灵宠傀儡</b><small>开局时随机一只灵宠</small></span></li>)}
   {Array.from({length:4-seats},(_,i)=><li key={'empty'+i} className="empty"><i className="ly-face">空</i><span><b>空位</b><small>等人入座</small></span></li>)}
  </ol>
  {!view.watch&&view.pets.length>0&&<label className="ly-pet">带哪只灵宠<select value={view.pet??''} onChange={e=>send({t:'pet',id:e.target.value})}>
   {view.pets.map(p=><option key={p.id} value={p.id}>{p.name} · {p.el}系 · {skills[p.el].name}</option>)}</select></label>}
  {!view.watch&&view.pet&&(()=>{const p=view.pets.find(x=>x.id===view.pet);return p&&<p className="ly-note">{p.el}系：买{p.el}系灵地打八折；神通「{skills[p.el].name}」：{skills[p.el].text}</p>})()}
  <p className="ly-note">{humans>=2?'两位以上真人：开局时每人用一张灵园帖，按名次领灵兽币。':'现在只有你一位真人：这是练习局，不用帖子，也没有奖励。'}</p>
  {host?<div className="ly-row">
   <button type="button" className="secondary" disabled={seats>=4} onClick={()=>send({t:'bot',add:true})}>加傀儡</button>
   <button type="button" className="ghost" disabled={!view.bots} onClick={()=>send({t:'bot',add:false})}>减傀儡</button>
   {[12,20,30].map(n=><button key={n} type="button" className={n===view.maxRounds?'primary':'ghost'} aria-pressed={n===view.maxRounds} onClick={()=>send({t:'rounds',n})}>{n} 轮</button>)}
  </div>:<p className="ly-note">等房主开局…</p>}
  <div className="ly-row">
   {host&&<button type="button" className="primary" disabled={seats<2} onClick={()=>send({t:'start'})}>{seats<2?'至少两位才能开局':'开局'}</button>}
   <button type="button" className="ghost" onClick={leave}>{view.watch?'回大厅':'离开这一桌'}</button>
  </div>
 </section>;
}

/** 走棋动画：房间发来新的一步时，走的人沿着 path 一格格跳，别的人直接到位 */
function useShownPositions(game:Game){
 const [shown,setShown]=useState<number[]>(()=>game.seats.map(s=>s.pos)),seq=useRef(game.seq);
 useEffect(()=>{
  const m=game.last,fresh=game.seq!==seq.current,timers:ReturnType<typeof setTimeout>[]=[],final=game.seats.map(s=>s.pos);
  seq.current=game.seq;
  if(fresh&&m?.path.length){
   // 别人先到位，走的人从原地一格格跳
   timers.push(setTimeout(()=>setShown(p=>final.map((x,i)=>i===m.seat?(p[i]??x):x)),0));
   m.path.forEach((tile,k)=>timers.push(setTimeout(()=>setShown(p=>p.map((x,i)=>i===m.seat?tile:x)),180*(k+1))));
  }
  timers.push(setTimeout(()=>setShown(final),fresh&&m?.path.length?180*(m.path.length+1):0));
  return ()=>timers.forEach(clearTimeout);
 },[game]);
 return shown;
}

/** 镜头：棋盘按视口宽度的 1.6 倍画，格子够大；跟着正在走的棋子平移，「看全图」时缩回一屏 */
const zoom=1.6;
function useWidth(){
 const ref=useRef<HTMLDivElement|null>(null),[w,setW]=useState(340);
 useEffect(()=>{
  const el=ref.current;if(!el||typeof ResizeObserver==='undefined')return;
  const ro=new ResizeObserver(([e])=>{const x=Math.round(e.contentRect.width);if(x>0)setW(x)});ro.observe(el);return ()=>ro.disconnect();
 },[]);
 return [ref,w] as const;
}
function camera(tile:number,w:number,h:number,whole:boolean){
 const size=Math.round(w*zoom);
 if(whole){const s=Math.min(w,h)/size;return {size,s,x:(w-size*s)/2,y:(h-size*s)/2}}
 // 四周留半格边，后仰之后靠边的格子也不会被切掉
 const {row,col}=cellOf(tile),cx=(col-.5)/9*size,cy=(row-.5)/9*size,pad=size/18,clamp=(v:number,min:number)=>Math.min(pad,Math.max(min-pad,v));
 return {size,s:1,x:clamp(w/2-cx,w-size),y:clamp(h/2-cy,h-size)};
}
const tileNote:Record<string,string>={start:`经过领 ${gameRules.pass} 灵石，还能给自己一块灵地加盖`,chance:'抽一张机缘',tax:`交 ${gameRules.tax} 灵石进灵泉`,vein:`得 ${gameRules.vein} 灵石`,
 jail:`被押进来要掷出对子、交 ${gameRules.bail} 保释或等三回合`,spring:'领走灵泉里所有灵石',doom:'直接押去羁押所'};

function Match({view,game:g,skew,send,leave,bubbles}:{view:RoomView;game:Game;skew:number;send:(m:object)=>void;leave:()=>void;bubbles:{id:number;playerId:string;text:string}[]}){
 const shown=useShownPositions(g),[now,setNow]=useState(()=>Date.now()),[pick,setPick]=useState<number|null>(null),[water,setWater]=useState(false);
 const [whole,setWhole]=useState(false),[feed,setFeed]=useState(false),[viewRef,w]=useWidth();
 useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),500);return ()=>clearInterval(t)},[]);
 const mine=g.seats.findIndex(s=>s.playerId===view.me),myTurn=mine>=0&&g.turn===mine&&g.phase!=='over',s=g.seats[g.turn];
 const left=view.due?Math.max(0,Math.ceil((view.due-skew-now)/1000)):null;
 const act=(a:Act)=>{setWater(false);send({t:'act',act:a})};
 const grow=myTurn&&g.phase==='grow'?growOptions(g,mine):[];
 const last=g.last,seatColor=(i:number)=>colors[i%colors.length];
 const latest=useMemo(()=>g.log.slice(-8).reverse(),[g.log]);
 // 镜头跟着正在跳的棋子，没人在跳就看轮到的人
 const moving=g.seats.findIndex((x,k)=>!x.out&&shown[k]!==undefined&&shown[k]!==x.pos);
 const focus=moving>=0?shown[moving]:(shown[g.turn]??s.pos);
 const h=Math.round(w*.96),cam=camera(focus,w,h,whole||grow.length>0||g.phase==='over');
 const seat=(i:number)=>{const p=g.seats[i];if(!p)return null;const b=bubbles.filter(x=>x.playerId===p.playerId).at(-1);
  return <li key={i} className={(i===g.turn&&g.phase!=='over'?'turn ':'')+(p.out?'out':'')} style={{'--seat':seatColor(i)} as React.CSSProperties}>
   <span className="ly-avatar">{p.pet?<PetMark kind={p.pet.kind} stage={p.pet.stage} size="ring"/>:<i className="ly-face">{p.name.slice(0,1)}</i>}
    <i className="ly-el" style={{background:elColor[p.el]}} aria-hidden="true">{p.el}</i></span>
   <span className="ly-who"><b>{p.name}{i===mine?'（你）':''}</b>
    <span className="ly-cash">{p.out?'出局':`${p.cash} 灵石`}</span>
    <small>{p.jail?'羁押中':p.shield?`免租×${p.shield}`:p.skillUsed?'神通已用':`神通 ${skills[p.el].name}`}</small></span>
   {b&&<em className="ly-bubble" key={b.id}>{b.text}</em>}
  </li>};
 const info=pick===null?null:board[pick];
 return <div className="ly-match">
  <ol className="ly-players top">{seat(0)}{seat(1)}</ol>
  {latest[0]&&<button type="button" className="ly-ticker" aria-expanded={feed} onClick={()=>setFeed(!feed)} style={{'--seat':seatColor(latest[0].seat)} as React.CSSProperties}>
   <span key={latest[0].seq+latest[0].text}>{latest[0].text}</span><small>{feed?'收起':'战况'}</small></button>}
  {feed&&<ol className="ly-feed" aria-label="战况">{latest.map(x=><li key={x.seq+x.text} style={{'--seat':seatColor(x.seat)} as React.CSSProperties}>{x.text}</li>)}</ol>}
  <div className="ly-view" ref={viewRef} style={{height:h}}>
   <div className="ly-tilt">
    <div className="ly-board" role="grid" aria-label="灵园棋盘" style={{width:cam.size,height:cam.size,'--t':`${cam.size/9}px`,transform:`translate(${cam.x}px,${cam.y}px) scale(${cam.s})`} as React.CSSProperties}>
     {board.map((t,i)=>{const {row,col}=cellOf(i),o=g.owner[i],here=g.seats.map((_,k)=>k).filter(k=>!g.seats[k].out&&shown[k]===i),canGrow=grow.includes(i);
      return <button type="button" key={i} role="gridcell" className={'ly-tile '+t.kind+(canGrow?' grow':'')+(last?.path.at(-1)===i?' landed':'')+(pick===i?' picked':'')} style={{gridRow:row,gridColumn:col,'--el':t.el?elColor[t.el]:undefined,'--owner':o===null?undefined:seatColor(o)} as React.CSSProperties}
       aria-label={`${t.name}${t.price?`，${t.el}系 ${t.price}`:''}${o!==null?`，${g.seats[o].name}的${levelNames[g.level[i]]}，租金 ${rentOf(g,i)}`:''}${here.length?'，'+here.map(k=>g.seats[k].name).join('、')+'在这里':''}`}
       onClick={()=>canGrow?act({t:'build',tile:i}):setPick(pick===i?null:i)}>
       {t.kind!=='plot'&&<GameIcon name={kindIcon[t.kind]}/>}
       <span className="ly-tile-name">{t.kind==='plot'||corners.has(t.kind)?t.name.slice(0,3):t.name}</span>
       {t.kind==='plot'&&o!==null&&g.level[i]>0&&<span className="ly-tile-lv">{Array.from({length:g.level[i]},(_,k)=><GameIcon key={k} name="hall"/>)}</span>}
       {t.kind==='plot'&&<span className="ly-tile-sub">{o===null?t.price:`租${rentOf(g,i)}`}</span>}
       {here.length>0&&<span className="ly-tokens">{here.map(k=><i key={k} style={{background:seatColor(k)}} className={(last?.seat===k?'hop ':'')+(k===g.turn?'now':'')}>
        {g.seats[k].pet?<PetMark kind={g.seats[k].pet!.kind} stage={g.seats[k].pet!.stage} size="ring"/>:g.seats[k].name.slice(0,1)}</i>)}</span>}
      </button>})}
     <div className="ly-center" aria-hidden="true"><span className="ly-crest">灵园</span><span className="ly-pot">灵泉 {g.pot} 灵石</span></div>
    </div>
   </div>
   <button type="button" className="ly-whole" onClick={()=>setWhole(!whole)}>{whole?'跟随棋子':'看全图'}</button>
   {last?.card&&<span className="ly-cardline" key={'c'+last.seq}>机缘「{last.card}」</span>}
  </div>
  <ol className="ly-players bottom">{seat(3)}{seat(2)}</ol>
  {info&&pick!==null&&<div className="ly-pop" role="status" style={{'--el':info.el?elColor[info.el]:'#b9860f'} as React.CSSProperties}>
   <b>{info.name}</b>
   {info.kind==='plot'?<small>{info.el}系 · 地价 {info.price} · {g.owner[pick]===null?'无主':`${g.seats[g.owner[pick]!].name}的${levelNames[g.level[pick]]}，租金 ${rentOf(g,pick)}${fullGroup(g,pick)?'（四块凑齐 ×2）':''}`}</small>:<small>{tileNote[info.kind]}</small>}
   <button type="button" className="ghost" aria-label="关上" onClick={()=>setPick(null)}>×</button>
  </div>}
  <div className="ly-dock">
   <p className="ly-turn" aria-live="polite">{g.phase==='over'?'对局结束':<>第 {g.round}/{g.maxRounds} 轮 · 轮到<b style={{color:seatColor(g.turn)}}>{s.name}</b>{left!==null&&<span className="ly-clock">{left}s</span>}</>}</p>
   {last?.dice&&<p className="ly-dice" key={last.seq} aria-label={`掷出 ${last.dice[0]} 和 ${last.dice[1]}`}><span>{last.dice[0]}</span><span>{last.dice[1]}</span></p>}
   {myTurn&&g.phase==='roll'&&<div className="ly-actions">
    {!g.seats[mine].skillUsed&&!g.seats[mine].jail&&(g.seats[mine].el==='水'
     ?<button type="button" className="secondary" onClick={()=>setWater(!water)}>神通「御水」</button>
     :<button type="button" className="secondary" onClick={()=>act({t:'skill'})}>神通「{skills[g.seats[mine].el].name}」</button>)}
    <button type="button" className="primary ly-roll" onClick={()=>act({t:'roll'})}>掷骰子</button>
    {g.seats[mine].jail>0&&<button type="button" className="secondary" disabled={g.seats[mine].cash<gameRules.bail} onClick={()=>act({t:'bail'})}>交 {gameRules.bail} 保释</button>}
   </div>}
   {myTurn&&water&&g.phase==='roll'&&<div className="ly-row ly-steps" role="group" aria-label="走几步">{[1,2,3,4,5,6].map(n=><button key={n} type="button" className="ghost" onClick={()=>act({t:'skill',steps:n})}>{n}</button>)}</div>}
   {myTurn&&g.phase==='grow'&&<div className="ly-actions"><small>点亮着的灵地加盖一层（{grow.map(i=>`${board[i].name} ${buildCostOf(g,mine,i)}`).join('、')}）</small><button type="button" className="ghost" onClick={()=>act({t:'pass'})}>不加盖</button></div>}
   {!myTurn&&g.phase!=='over'&&<p className="ly-wait">{view.watch?'观战中':`等 ${s.name} 走…`}</p>}
  </div>
  {myTurn&&(g.phase==='buy'||g.phase==='build')&&g.pending&&<Deed game={g} tile={g.pending.tile} cost={g.pending.cost} build={g.phase==='build'} onYes={()=>act({t:g.phase==='buy'?'buy':'build'})} onNo={()=>act({t:'pass'})}/>}
  {!view.watch&&g.phase!=='over'&&<div className="ly-emotes" role="group" aria-label="喊话">{emotes.map((e,i)=><button key={e} type="button" className="ghost" onClick={()=>send({t:'emote',i})}>{e}</button>)}</div>}
  {g.phase==='over'&&<Results view={view} game={g} leave={leave}/>}
  {g.phase!=='over'&&<button type="button" className="ghost ly-leave" onClick={leave}>{view.watch?'回大厅':'先回大厅（灵宠替你走，随时回来）'}</button>}
 </div>;
}

/** 买地、盖楼时弹出的地契：五行色抬头，各层租金一目了然 */
function Deed({game:g,tile,cost,build,onYes,onNo}:{game:Game;tile:number;cost:number;build:boolean;onYes:()=>void;onNo:()=>void}){
 const t=board[tile],level=g.level[tile],group=fullGroup(g,tile)?gameRules.groupMult:1,next=build?level+1:0;
 return <div className="ly-deed-back" role="dialog" aria-modal="true" aria-label={`${t.name}地契`}>
  <div className="ly-deed" style={{'--el':elColor[t.el!]} as React.CSSProperties}>
   <header><small>{t.el}系灵地</small><b>{t.name}</b></header>
   <ol>{levelNames.map((n,k)=><li key={n} className={k===next?'next':k<next?'done':''}><span>{n}</span><span>租金 {Math.round(t.price!*gameRules.rentRate[k]*group)}</span></li>)}</ol>
   <p className="ly-note">{build?`现在是${levelNames[level]}，加盖成${levelNames[next]}。`:`地价 ${t.price}${cost<t.price!?`，同系八折只要 ${cost}`:''}。`}同系四块都在自己手里，租金翻倍{group>1?'（已凑齐）':''}。</p>
   <div className="ly-row">
    <button type="button" className="primary" onClick={onYes}>{build?`花 ${cost} 盖${levelNames[next]}`:`花 ${cost} 买下${t.name}`}</button>
    <button type="button" className="ghost" onClick={onNo}>{build?'不盖':'不买'}</button>
   </div>
  </div>
 </div>;
}

function Results({view,game:g,leave}:{view:RoomView;game:Game;leave:()=>void}){
 return <div className="ly-card-back" role="dialog" aria-modal="true" aria-label="对局结束">
  <div className="ly-result">
   <h3>灵园争霸 · 结算</h3>
   <ol>{(g.ranking??[]).map((i,k)=>{const p=g.seats[i],reward=p.playerId?view.rewards?.[p.playerId]:undefined;
    return <li key={i} className={k===0?'first':''}><b>第 {k+1} 名</b>{p.pet?<PetMark kind={p.pet.kind} stage={p.pet.stage} size="ring"/>:null}
     <span>{p.name}<small>{p.out?'出局':`身家 ${assetsOf(g,i)} 灵石`}</small></span>
     <em>{reward?`+${reward} 灵兽币`:p.bot?'傀儡':view.members.find(m=>m.playerId===p.playerId)?.ticket===false?'没有灵园帖':view.settled?'':'发放中'}</em></li>})}</ol>
   {view.rewards&&Object.values(view.rewards).every(v=>!v)&&<p className="ly-note">这一局没有奖励（练习局、没有帖子或今天的奖励局数用完了）。</p>}
   <button type="button" className="primary" onClick={leave}>回大厅</button>
  </div>
 </div>;
}

function RulesPanel({rules}:{rules:LingyuanRules}){
 return <section className="ly-card ly-rules" aria-label="规则">
  <h3>灵园争霸怎么玩</h3>
  <ul>
   <li>每人 {gameRules.start} 灵石起家，轮流掷两颗骰子绕灵园走。对子再掷一次，连掷三次对子押去羁押所。</li>
   <li>停在无主灵地可以买；停在别人的灵地交租金；停回自己的灵地可以加盖（灵巢 → 灵殿 → 灵府），租金一层比一层高。</li>
   <li>经过山门领 {gameRules.pass} 灵石，还能给自己任意一块灵地加盖一层。</li>
   <li>同一五行的四块灵地都归你，租金翻倍。灵宠是哪一系，买那一系的灵地、盖楼都打八折。</li>
   <li>每只灵宠整局能放一次神通：{Object.entries(skills).map(([el,k])=>`${el}「${k.name}」${k.text}`).join(' ')}</li>
   <li>机缘、灵脉、灵税、灵泉、天劫各有说法；点棋盘上的格子能看。</li>
   <li>灵石不够付钱时会自动拆楼、卖地，还不够就出局。只剩一人，或打满约定轮数，按身家（灵石 + 灵地 + 建筑）排名。</li>
   <li>每次轮到你有 20 秒；超时、掉线或先回大厅，由你的灵宠按傀儡的想法替你走。</li>
   <li>两位以上真人开局时每人用一张灵园帖；结束后宗门按名次发灵兽币：{rules.rewards.map((v,i)=>`第 ${i+1} 名 ${v}`).join('、')}，每人每天前 {rules.rewardGames} 局有。灵石只在这一局里用，和灵兽币无关，球友之间不转钱。</li>
  </ul>
 </section>;
}
function EditRules({rules,busy,onSave}:{rules:LingyuanRules;busy:boolean;onSave:(r:LingyuanRules)=>void}){
 const [v,setV]=useState(rules);
 const num=(label:string,value:number,set:(n:number)=>void,max:number,min=0)=><label>{label}<input type="number" min={min} max={max} step={1} value={value} onChange={e=>set(Math.round(Number(e.target.value)))}/></label>;
 return <section className="ly-card ly-edit" aria-label="宗主：灵园争霸奖励">
  <h3>宗主：灵园帖和奖励</h3>
  <div>
   {num('灵园帖价钱',v.ticketPrice,n=>setV({...v,ticketPrice:n}),1000,1)}
   {num('每天最多买几张',v.buyPerDay,n=>setV({...v,buyPerDay:n}),20)}
   {num('每天前几局有奖励',v.rewardGames,n=>setV({...v,rewardGames:n}),10)}
   {v.rewards.map((r,i)=><span key={i}>{num(`第 ${i+1} 名`,r,n=>{const next=[...v.rewards] as LingyuanRules['rewards'];next[i]=n;setV({...v,rewards:next})},1000)}</span>)}
  </div>
  <p className="ly-note">保存后马上生效，已经开局的桌子结算时按新的奖励。</p>
  <button type="button" className="primary" disabled={busy} onClick={()=>onSave(v)}>保存</button>
 </section>;
}
function Intro({rules,onClose}:{rules:LingyuanRules;onClose:()=>void}){
 const pages=[
  {seal:'hall',title:'灵园争霸',text:'和球友一起绕灵园走、抢灵地、盖灵府、收租金。2–4 人一桌，人不够可以补灵宠傀儡。'},
  {seal:'fortune',title:'带上你的灵宠',text:'灵宠是哪一系，那一系的灵地打八折；整局还能放一次五行神通：御水定步、焚地烧楼、坚壁免租、乘风再掷、引雷收钱。'},
  {seal:'ticket',title:'灵园帖和奖励',text:`两位以上真人开局时每人用一张灵园帖（每天送 1 张）。结束后宗门按名次发灵兽币，第 1 名 ${rules.rewards[0]}；每天前 ${rules.rewardGames} 局有奖励。`},
 ],[at,setAt]=useState(0),p=pages[at],last=at===pages.length-1;
 return <div className="ly-card-back" role="dialog" aria-modal="true" aria-label="灵园争霸引导">
  <div className="ly-result ly-intro">
   <small>新玩法 · {at+1}/{pages.length}</small>
   <span className="ly-seal" aria-hidden="true"><GameIcon name={p.seal}/></span>
   <h3>{p.title}</h3><p>{p.text}</p>
   <div className="ly-row">
    {at>0&&<button type="button" className="ghost" onClick={()=>setAt(at-1)}>上一步</button>}
    {last?<button type="button" className="primary" onClick={onClose}>进灵园</button>:<button type="button" className="primary" onClick={()=>setAt(at+1)}>下一步</button>}
    {!last&&<button type="button" className="ghost" onClick={onClose}>跳过</button>}
   </div>
  </div>
 </div>;
}
