'use client';
import {lazy,Suspense,useCallback,useEffect,useRef,useState} from 'react';
import {PetMark} from './pet-mark';
import {battleElementLabel} from '../lib/domain/pet-battle-rules';
import {GameIcon} from './game-icons';
import {camera,useWidth} from './board-camera';
import {lingxuEnd,lingxuRegions,offerName,regionOf,tileInfo,type LingxuEvent,type LingxuRules,type LingxuStatus,type TileKind} from '../lib/domain/lingxu';
import './pet-lingxu.css';
/** 遇到妖兽的战斗画面用斗法的 3D 擂台，代码大，用到时才下载（打开页面时先在后台取） */
const loadBattle=()=>import('./lingxu-battle');
const LingxuBattle=lazy(loadBattle);

/** 灵墟寻宝 (docs/LINGXU.md)：棋盘、骰子、翻格子的动画和每格的结果卡。点数和收获都由服务器定（app/api/pet-lingxu），
 * 这里只按回来的结果一格一格播。第一次进来有三页引导，第一次碰到每种格子在结果卡里多一句提示，随时能看「规则」。 */
const url='/api/pet-lingxu';
const count=(n:number)=>new Intl.NumberFormat('zh-CN').format(n);
const cols=6,zoom=1.5;
/** 蛇形：第一行从左到右，第二行从右到左…… */
const cell=(i:number)=>{const row=Math.floor(i/cols),col=i%cols;return {gridRow:row+1,gridColumn:(row%2?cols-col:col+1)}};
const introKey=(a:string)=>'yulin-hint:lingxu-intro-1:'+a,kindKey=(a:string,k:string)=>'yulin-hint:lingxu-'+k+'-1:'+a;
const seen=(k:string)=>{try{return localStorage.getItem(k)==='1'}catch{return true}};
const remember=(k:string)=>{try{localStorage.setItem(k,'1')}catch{/* private mode */}};
const pips:Record<number,number[]>={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};

/** 网络卡住时不能让骰子一直转（2026-12-16）：15 秒没回音就放弃，页面重新读一次棋盘，服务器那边掷没掷成都以它为准 */
const patience=15000;
async function call(body?:object):Promise<LingxuStatus>{
 const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),patience);
 try{
  const r=await fetch(url,{...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store' as const}),signal:stop.signal});
  const out=await r.json() as Partial<LingxuStatus>&{error?:unknown};
  if(!r.ok)throw Error(typeof out.error==='string'?out.error:'灵墟暂时进不去，请稍后再试');
  if(!Array.isArray(out.tiles)||typeof out.dice!=='number')throw Error('没有收到完整的棋盘，请重试');
  return out as LingxuStatus;
 }catch(e){
  if(stop.signal.aborted)throw Error('网络有点慢，这次没等到结果；已重新读取棋盘，骰子没少就再掷一次');
  throw e;
 }finally{clearTimeout(timer)}
}

/** 骰子自己转：只有这一小块每 90 毫秒换点数，棋盘不跟着重画（之前整页一起重画，手机上会卡） */
function Die({face,rolling}:{face:number;rolling:boolean}){
 const [spin,setSpin]=useState(face);
 useEffect(()=>{
  if(!rolling)return;
  const t=setInterval(()=>setSpin(1+Math.floor(Math.random()*6)),90);
  return ()=>clearInterval(t);
 },[rolling]);
 const shown=rolling?spin:face;
 return <span className={'lx-die'+(rolling?' rolling':'')} aria-hidden="true"><span className="lx-die-face">{Array.from({length:9},(_,i)=><i key={i} className={pips[shown]?.includes(i)?'on':''}/>)}</span></span>;
}
/** 棋子在棋盘上的位置（像素）：和 CSS 里棋盘的内边距 0.12 格、格间距 0.1 格一致，棋子占格子的 62%，压在右下角 */
function tokenAt(i:number,t:number){
 const {gridRow,gridColumn}=cell(i),pad=t*.12,gap=t*.1,size=(t*cols-pad*2-gap*(cols-1))/cols;
 return {x:pad+(gridColumn-1)*(size+gap)+size*.38+t*.1,y:pad+(gridRow-1)*(size+gap)+size*.38+t*.14,w:size*.62};
}

export default function PetLingxu({actor}:{actor?:string}){
 const [st,setSt]=useState<LingxuStatus|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 // 动画：正在播的这一掷，棋子走到 path 的第几格；播完弹出结果卡
 const [play,setPlay]=useState<{ev:LingxuEvent;at:number;tiles:LingxuStatus['tiles']}|null>(null),[card,setCard]=useState<LingxuEvent|null>(null);
 const [face,setFace]=useState(1),[rolling,setRolling]=useState(false),[buying,setBuying]=useState(0),[panel,setPanel]=useState<'rules'|'log'|'edit'|null>(null);
 const [intro,setIntro]=useState(()=>!!actor&&!seen(introKey(actor)));
 const [whole,setWhole]=useState(false),[viewRef,w]=useWidth(),[battle,setBattle]=useState<LingxuEvent|null>(null);
 useEffect(()=>{void loadBattle().catch(()=>{/* 没网时到真遇到妖兽再试 */})},[]);
 const timers=useRef<ReturnType<typeof setTimeout>[]>([]),rollingNow=useRef(false);
 useEffect(()=>()=>timers.current.forEach(clearTimeout),[]);
 const refresh=useCallback(async()=>{try{setSt(await call());setError('')}catch(e){setError((e as Error).message)}},[]);
 useEffect(()=>{
  const timer=setTimeout(()=>void refresh(),0),visible=()=>{if(!document.hidden)void refresh()};
  document.addEventListener('visibilitychange',visible);
  return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',visible)};
 },[refresh]);
 const later=(f:()=>void,ms:number)=>{const t=setTimeout(()=>{timers.current=timers.current.filter(x=>x!==t);f()},ms);timers.current.push(t)};
 const send=async(body:object)=>{
  setBusy(true);setError('');
  try{return await call({...body,actor})}catch(e){setError((e as Error).message);return null}finally{setBusy(false)}
 };
 /** 掷骰子：骰子先滚一会儿，再一格格走；走到了才翻开那格 */
 // 从按下到走完一直锁着：之前结果回来到开始走之间有 0.65 秒按钮又能按，连点会连掷两次、动画叠在一起
 const roll=async()=>{
  if(!st||busy||play||rollingNow.current)return;
  rollingNow.current=true;setRolling(true);
  const before=st,started=Date.now(),next=await send({action:'roll',requestId:crypto.randomUUID()});
  const ev=next?.last;
  // 骰子至少转 0.65 秒；服务器慢的话回来就停，不再额外等
  later(()=>{
   setRolling(false);
   if(!next||!ev){rollingNow.current=false;void refresh();return}
   setFace(ev.roll??1);
   // 走动时还没到的格子照旧盖着，用掷之前的棋盘
   setPlay({ev,at:-1,tiles:before.tiles});
   ev.path.forEach((_,k)=>later(()=>setPlay(p=>p&&{...p,at:k}),260+k*(ev.jump!==undefined&&k>=ev.jump?110:230)));
   const done=260+ev.path.length*230+(ev.jump!==undefined?300:0);
   // 落在妖兽格：先播战斗画面，播完再弹结果卡（旧记录没有回放数据就直接弹卡）
   later(()=>{rollingNow.current=false;setPlay(null);setSt(next);if(ev.fight?.replay)setBattle(ev);else setCard(ev)},done);
  },Math.max(0,650-(Date.now()-started)));
 };
 const buy=async(n:number)=>{const next=await send({action:'buy',count:n,requestId:crypto.randomUUID()});if(next){setSt(next);setBuying(0)}};
 const deal=async(accept:boolean)=>{const next=await send({action:'offer',accept,requestId:crypto.randomUUID()});if(next){setSt(next);setCard(accept&&next.last?next.last:null)}};
 const choose=async(petId:string)=>{const next=await send({action:'pet',petId});if(next)setSt(next)};
 if(!st)return <div className="lx">{error?<div role="alert">{error} <button type="button" className="secondary" onClick={()=>void refresh()}>重试</button></div>:<p role="status">正在推开灵墟的门…</p>}</div>;

 const tiles=play?play.tiles:st.tiles,pos=play?(play.at<0?play.ev.from:play.ev.path[play.at]):st.pos;
 // 走到哪格翻开哪格（落点和传送后的落点）
 const shown=(i:number)=>{
  if(!play)return tiles[i];
  const reached=play.at>=0&&play.ev.path.slice(0,play.at+1).includes(i);
  const opens=i===play.ev.to||(play.ev.jump!==undefined&&i===play.ev.path[play.ev.jump-1]);
  return reached&&opens?(st.tiles[i]??(i===play.ev.to?play.ev.kind:null)):tiles[i];
 };
 const pet=st.pets.find(x=>x.id===st.petId),region=regionOf(pos),left=Math.max(0,st.rules.buyPerDay-st.bought);
 const canRoll=!busy&&!play&&!rolling&&!battle&&st.dice>0;
 // 战斗画面播完之前不提前写出输赢
 const recent=play||battle?null:st.log[0]??null;
 const h=Math.round(w*.9),at=cell(pos),cam=camera({row:at.gridRow,col:at.gridColumn},cols,w,h,zoom,whole),tk=tokenAt(pos,cam.size/cols);
 return <div className="lx" data-region={lingxuRegions.indexOf(region)}>
  <header className="lx-head">
   <div className="lx-stat dice"><GameIcon name="dice"/><span><b>{st.dice}</b><small>寻灵骰</small></span></div>
   <div className="lx-stat coin"><GameIcon name="coin"/><span><b>{count(st.balance)}</b><small>灵兽币</small></span></div>
   <div className="lx-stat"><GameIcon name="start"/><span><b>第 {st.round} 轮</b><small>{region.name}</small></span></div>
   <div className="lx-tools">
    <button type="button" className="ghost" onClick={()=>setPanel(panel==='rules'?null:'rules')} aria-expanded={panel==='rules'}>规则</button>
    <button type="button" className="ghost" onClick={()=>setPanel(panel==='log'?null:'log')} aria-expanded={panel==='log'}>收获</button>
    {st.canEdit&&<button type="button" className="ghost" onClick={()=>setPanel(panel==='edit'?null:'edit')} aria-expanded={panel==='edit'}>宗主</button>}
   </div>
  </header>
  {panel==='rules'&&<Rules rules={st.rules}/>}
  {panel==='log'&&<Log status={st}/>}
  {panel==='edit'&&<EditRules rules={st.rules} busy={busy} onSave={async rules=>{const next=await send({action:'rules',rules});if(next){setSt(next);setPanel(null)}}}/>}
  {error&&<p className="lx-error" role="alert">{error}</p>}

  {recent&&<p className="lx-ticker" data-kind={recent.kind} key={recent.id}><span className="lx-seal"><GameIcon name={recent.kind}/></span><span>{recent.roll?`掷出 ${recent.roll}：`:''}{recent.text}</span></p>}
  <div className="lx-view" ref={viewRef} style={{height:h}}>
   <div className="lx-tilt">
    <div className="lx-board" role="list" aria-label={`灵墟棋盘，你在第 ${pos+1} 格`} style={{width:cam.size,height:cam.size,'--t':`${cam.size/cols}px`,transform:`translate(${cam.x}px,${cam.y}px) scale(${cam.s})`} as React.CSSProperties}>
     {lingxuRegions.map((r,k)=><div key={r.name} className="lx-band" data-region={k} style={{gridRow:`${k*2+1} / span 2`}} aria-hidden="true"/>)}
     {tiles.map((_,i)=>{const t=shown(i),here=i===pos,reg=lingxuRegions.indexOf(regionOf(i));
      return <div role="listitem" key={i} className={'lx-tile'+(t?' open':'')+(here?' here':'')+(i===lingxuEnd?' vault':'')} data-kind={t??undefined} data-region={reg} style={cell(i)}
       aria-label={`第 ${i+1} 格：${t?tileInfo[t].name:'还没翻开'}${here?'，棋子在这里':''}`}>
       {t||i===lingxuEnd?<><GameIcon name={t??'end'}/><span className="lx-name">{tileInfo[t??'end'].name.slice(0,2)}</span></>:<span className="lx-num">{i+1}</span>}
      </div>})}
     {/* 棋子只有一个，平移过去；不再每走一格就在新格子里重新挂一张头像（会闪、会卡） */}
     <span className={'lx-token'+(play?' moving':'')} aria-hidden="true" style={{width:tk.w,transform:`translate(${tk.x}px,${tk.y}px)`}}>{pet?<PetMark kind={pet.kind} stage={pet.stage} size="ring"/>:<i>你</i>}</span>
    </div>
   </div>
   <span className="lx-region">{region.name}{region.mult>1?` · 奖励×${region.mult}`:''}</span>
   <button type="button" className="lx-whole" onClick={()=>setWhole(!whole)}>{whole?'跟随棋子':'看全图'}</button>
  </div>

  <div className="lx-dock">
   <Die face={face} rolling={rolling}/>
   <button type="button" className="primary lx-roll" disabled={!canRoll} onClick={()=>void roll()}>
    {st.dice?['掷寻灵骰',<small key="n"><i> · </i>还有 {st.dice} 个</small>]:'寻灵骰用完了'}
   </button>
   {left>0?<button type="button" className="secondary lx-buy-open" disabled={busy||!!play} onClick={()=>setBuying(buying?0:1)}>买骰子</button>:<small className="lx-note lx-sold">今天的 {st.rules.buyPerDay} 个已买完</small>}
  </div>
  {st.pets.length>0?<label className={'lx-pet'+(busy||play?' off':'')}>
   <span className="lx-pet-face">{pet?<PetMark kind={pet.kind} stage={pet.stage} size="ring"/>:<i>?</i>}</span>
   <span className="lx-pet-who"><small>带着出发 · 遇到妖兽替你出战</small><b>{pet?<>{pet.name}<i className="lx-el">{battleElementLabel(pet.kind as never)}</i><em>Lv.{pet.level}</em></>:'选一只灵宠'}</b></span>
   {st.pets.length>1&&<span className="lx-pet-swap" aria-hidden="true">换一只</span>}
   <select aria-label="带哪只灵宠" value={st.petId??''} disabled={busy||!!play} onChange={e=>void choose(e.target.value)}>
    {st.pets.map(x=><option key={x.id} value={x.id}>{x.name} · {battleElementLabel(x.kind as never)} · Lv.{x.level}</option>)}</select></label>
   :<small className="lx-note">没有破壳的灵宠：遇到妖兽会绕开，打不到它的奖励。</small>}
  {buying>0&&<div className="lx-buy" role="group" aria-label="买寻灵骰">
   <button type="button" className="ghost" aria-label="少买一个" disabled={buying<=1} onClick={()=>setBuying(buying-1)}>−</button>
   <b>{buying}</b>
   <button type="button" className="ghost" aria-label="多买一个" disabled={buying>=left} onClick={()=>setBuying(buying+1)}>＋</button>
   <button type="button" className="primary" disabled={busy||st.balance<buying*st.rules.price} onClick={()=>void buy(buying)}>花 {count(buying*st.rules.price)} 灵兽币买 {buying} 个</button>
   <small>{st.rules.price} 灵兽币一个，今天还能买 {left} 个{st.balance<buying*st.rules.price?' · 灵兽币不够':''}</small>
  </div>}
  {st.offer&&!card&&!play&&<div className="lx-offer"><span><b>游方商人</b>还在等你：半价「{offerName[st.offer.kind]}」{st.offer.price} 灵兽币</span>
   <button type="button" className="primary" disabled={busy||st.balance<st.offer.price} onClick={()=>void deal(true)}>买</button>
   <button type="button" className="ghost" disabled={busy} onClick={()=>void deal(false)}>不买</button></div>}
  <p className="lx-foot">每天送 {st.rules.freePerDay} 个寻灵骰（最多攒 {st.rules.hold} 个），马德里时间零点送。走到第 36 格的灵墟宝库开大宝箱，再换新棋盘。</p>

  {battle?.fight&&<Suspense fallback={<div className="lx-card-back" role="status">妖兽现身…</div>}><LingxuBattle fight={battle.fight} onDone={()=>{setCard(battle);setBattle(null)}}/></Suspense>}
  {card&&<EventCard ev={card} actor={actor} offer={card.offer&&st.offer?.tile===card.offer.tile?st.offer:undefined} balance={st.balance} busy={busy}
   onDeal={deal} onClose={()=>setCard(null)}/>}
  {intro&&<Intro rules={st.rules} onClose={()=>{if(actor)remember(introKey(actor));setIntro(false)}}/>}
 </div>;
}

function EventCard({ev,actor,offer,balance,busy,onDeal,onClose}:{ev:LingxuEvent;actor?:string;offer?:LingxuEvent['offer'];balance:number;busy:boolean;onDeal:(accept:boolean)=>void;onClose:()=>void}){
 const kind:TileKind=ev.to===lingxuEnd&&!ev.bought?'end':ev.kind,info=tileInfo[kind];
 const [first]=useState(()=>!!actor&&!ev.bought&&!seen(kindKey(actor,kind)));
 useEffect(()=>{if(first&&actor)remember(kindKey(actor,kind))},[first,actor,kind]);
 const f=ev.fight;
 return <div className="lx-card-back" role="dialog" aria-modal="true" aria-label={info.name}>
  <div className={'lx-card'+(ev.coins?' gain':'')} data-kind={kind}>
   <span className="lx-card-seal" aria-hidden="true"><GameIcon name={kind}/></span>
   <h3>{ev.bought?'成交':info.name}</h3>
   {ev.roll&&<small className="lx-card-roll">掷出 {ev.roll} 点</small>}
   {f&&<div className={'lx-fight'+(f.won?' won':' lost')}>
    <span><PetMark kind={f.mine.kind} stage={f.mine.stage} size="ring"/><b>{f.mine.name}</b><small>{battleElementLabel(f.mine.kind as never)} · Lv.{f.mine.level}</small></span>
    <em>{f.won?'胜':'负'}</em>
    {(f.foes?.length??1)>1?<span className="lx-pack"><span className="lx-pack-faces">{f.foes!.map((x,k)=><PetMark key={k} kind={x.kind} stage={x.stage} size="ring"/>)}</span><b>{f.foes!.length} 只妖兽</b><small>{f.foes!.map(x=>x.name).join('、')}</small></span>
     :<span><PetMark kind={f.foe.kind} stage={f.foe.stage} size="ring"/><b>{f.foe.name}</b><small>{battleElementLabel(f.foe.kind as never)} · Lv.{f.foe.level}</small></span>}
   </div>}
   <p>{ev.text}</p>
   <div className="lx-gains">
    {!!ev.coins&&<span className="coin">+{count(ev.coins)} 灵兽币</span>}
    {ev.item&&<span>{ev.item} ×1</span>}
    {ev.dice&&!ev.bought&&<span>寻灵骰 +{ev.dice}</span>}
    {ev.egg&&<span className="egg">{ev.egg}灵蛋</span>}
   </div>
   {first&&<p className="lx-first"><b>第一次遇到{info.name}：</b>{info.hint}</p>}
   {offer?<div className="lx-card-actions">
    <button type="button" className="primary" disabled={busy||balance<offer.price} onClick={()=>onDeal(true)}>花 {offer.price} 灵兽币买「{offerName[offer.kind]}」</button>
    <button type="button" className="ghost" disabled={busy} onClick={()=>onDeal(false)}>不买</button>
    <button type="button" className="ghost" onClick={onClose}>想想再说</button>
   </div>:<div className="lx-card-actions"><button type="button" className="primary" onClick={onClose}>继续</button></div>}
  </div>
 </div>;
}

function Rules({rules}:{rules:LingxuRules}){
 return <section className="lx-panel" aria-label="规则">
  <h3>灵墟寻宝怎么玩</h3>
  <ul>
   <li>每掷一次寻灵骰走 1–6 步，落在哪格才翻开那格；路过的不算。</li>
   <li>每天马德里时间零点送 {rules.freePerDay} 个寻灵骰，最多攒 {rules.hold} 个；不够还能花 {rules.price} 灵兽币买 1 个，每天最多买 {rules.buyPerDay} 个。</li>
   <li>棋盘分三段：{lingxuRegions.map(r=>`${r.name}（第 ${r.from+1} 格起，奖励 ×${r.mult}）`).join('、')}。越往深处宝箱越大、妖兽越强。</li>
   <li>走到第 36 格灵墟宝库开大宝箱：60–120 灵兽币，还可能有破境丹、化形丹，运气好有灵蛋（仓库满了改发 80 灵兽币）。之后换一张新棋盘从山门再走。</li>
  </ul>
  <dl>{(Object.keys(tileInfo) as TileKind[]).filter(k=>k!=='start').map(k=><div key={k}><dt><span className="lx-seal" data-kind={k}><GameIcon name={k}/></span>{tileInfo[k].name}</dt><dd>{tileInfo[k].hint}</dd></div>)}</dl>
  <p className="lx-note">骰子点数和每格的事件都由服务器决定，换设备、刷新页面都接着走。</p>
 </section>;
}
function Log({status:st}:{status:LingxuStatus}){
 return <section className="lx-panel" aria-label="收获">
  <h3>收获</h3>
  <p>一共掷了 {st.total.rolls} 次，走完 {st.total.rounds} 轮，得到 {count(st.total.coins)} 灵兽币。</p>
  {st.log.length?<ol className="lx-log">{st.log.map(e=><li key={e.id}><span className="lx-seal" data-kind={e.kind}><GameIcon name={e.kind}/></span><span>{e.roll?`掷出 ${e.roll}：`:''}{e.text}</span></li>)}</ol>:<p className="lx-note">还没有收获，掷一次骰子试试。</p>}
 </section>;
}
function EditRules({rules,busy,onSave}:{rules:LingxuRules;busy:boolean;onSave:(r:LingxuRules)=>void}){
 const [v,setV]=useState(rules);
 const field=(k:keyof LingxuRules,label:string,max:number)=><label>{label}<input type="number" min={k==='hold'||k==='price'?1:0} max={max} step={1} value={v[k]} onChange={e=>setV({...v,[k]:Math.round(Number(e.target.value))})}/></label>;
 return <section className="lx-panel lx-edit" aria-label="宗主：改骰子规则">
  <h3>宗主：寻灵骰规则</h3>
  <div>{field('freePerDay','每天送几个',20)}{field('hold','最多攒几个',60)}{field('price','一个多少灵兽币',1000)}{field('buyPerDay','每天最多买几个',50)}</div>
  <p className="lx-note">保存后马上生效；已经送出、买到的骰子不变。</p>
  <button type="button" className="primary" disabled={busy} onClick={()=>onSave(v)}>保存</button>
 </section>;
}
function Intro({rules,onClose}:{rules:LingxuRules;onClose:()=>void}){
 const pages=[
  {seal:'end',title:'灵墟寻宝',text:`一张 36 格的棋盘，从山门一路走进灵墟深处。每掷一次寻灵骰走 1–6 步，格子翻开前谁也不知道是什么。`},
  {seal:'dice',title:'寻灵骰',text:`每天送 ${rules.freePerDay} 个，最多攒 ${rules.hold} 个；用完了可以花 ${rules.price} 灵兽币买，每天最多 ${rules.buyPerDay} 个。`},
  {seal:'chest',title:'格子里有什么',text:'宝箱、灵草仙果、机缘、游方商人，也有妖兽和陷阱。妖兽由你带去的灵宠按斗法规则对付，满血上阵、不扣真实气血。走到宝库开大宝箱。'},
 ],[at,setAt]=useState(0),p=pages[at],last=at===pages.length-1;
 return <div className="lx-card-back" role="dialog" aria-modal="true" aria-label="灵墟寻宝引导">
  <div className="lx-card lx-intro">
   <small className="lx-card-roll">新玩法 · {at+1}/{pages.length}</small>
   <span className="lx-card-seal" aria-hidden="true"><GameIcon name={p.seal}/></span>
   <h3>{p.title}</h3><p>{p.text}</p>
   <div className="lx-card-actions">
    {at>0&&<button type="button" className="ghost" onClick={()=>setAt(at-1)}>上一步</button>}
    {last?<button type="button" className="primary" onClick={onClose}>开始寻宝</button>:<button type="button" className="primary" onClick={()=>setAt(at+1)}>下一步</button>}
    {!last&&<button type="button" className="ghost" onClick={onClose}>跳过</button>}
   </div>
  </div>
 </div>;
}
