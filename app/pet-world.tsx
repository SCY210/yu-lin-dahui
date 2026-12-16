'use client';
import {useCallback,useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {GameStage} from './pet-world-games';
import {bagCap,cropIds,crops,decoIds,decos,digLevelIds,digLevels,explorerTitle,favourite,foragePerDay,fruitAffinity,gameIds,games,gainsText,itemName,mapSize,marks,materialIds,materials,pillIds,pills,plotSpots,plotsMax,plotsStart,seedKey,sellSeeds,sites,waterCut,ways,zoneIds,zones,
 type BagKey,type CropId,type DecoId,type DigLevel,type GameId,type PillId,type SiteId,type WorldEvent,type WorldRules,type WorldStatus,type ZoneId} from '../lib/domain/pet-world';
import {rememberWorldHint,worldHintSeen} from '../lib/client/feature-tour';
import './pet-world.css';

/** 灵兽世界 (docs/PET_WORLD.md)：横屏的全屏一层。3D 山谷在 public/lingchong/world.html（iframe，postMessage），这里是外壳：
 * 右上的背包、规则、离开，右下的「互动」，以及背包、杂货铺、炼丹房、告示板、喂灵宠、地图、宗主设置和四个小游戏的面板。
 * 进来读一次（GET /api/pet-world），之后只有有结果的动作才发请求；走路、迷雾、小游戏都在手机上算，不轮询。 */
const url='/api/pet-world';
/** 现在几点（手机的钟） */
const clock=()=>Date.now();
const count=(n:number)=>new Intl.NumberFormat('zh-CN').format(n);
const dur=(ms:number)=>{const m=Math.max(1,Math.ceil(ms/60000));return m>=60?`${Math.floor(m/60)} 小时${m%60?` ${m%60} 分`:''}`:`${m} 分`};
type Near={kind:'site'|'plot'|'mark'|'forage'|'gate'|'pet';id:string|number}|null;
type Go=NonNullable<(typeof sites)[SiteId]['to']>;
/** 2026-12 扩大山谷那次更新的一句话 */
const worldNews='山谷变大了：东边多了溪谷和观云台，南边多了古战场和灵树林，地图上灰的地方都可以走过去。小游戏现在全屏玩，古洞挖宝改成了扫雷的规矩。';
/** 小游戏第一次说明的记号：挖宝改过规矩，重新说一次 */
const hintOf=(g:GameId)=>'game-'+g+(g==='dig'?'-2':'');
type Panel={k:'bag'|'shop'|'alchemy'|'board'|'feed'|'rules'|'edit'}|{k:'map';at:{x:number;y:number}|null}|{k:'plant';plot:number}|{k:'plot';plot:number}|{k:'mark';id:string;ev?:WorldEvent}|{k:'gate';id:'cave'|'mist'}
 |{k:'game';game:GameId;stage:'start'|'play'|'result';ev?:WorldEvent;score?:number}|{k:'confirm';text:string;body:Record<string,unknown>};
type Props={actor?:string;onExit:()=>void;/** 走进村里的房子：离开世界，回到竖屏灵宠园的对应页面 */onGo?:(to:Go)=>void};

async function call(body?:object):Promise<WorldStatus>{
 const r=await fetch(url,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});
 const out=await r.json() as Partial<WorldStatus>&{error?:unknown};
 if(!r.ok)throw Error(typeof out.error==='string'?out.error.replace(/^\d{3}: /,''):'灵兽世界暂时进不去，请稍后再试');
 if(!Array.isArray(out.plots)||typeof out.balance!=='number')throw Error('没有收到完整的世界，请重试');
 return out as WorldStatus;
}
const sceneMap={w:mapSize.w,h:mapSize.h,zones,ways,sites,plots:plotSpots,marks:marks.map(m=>({id:m.id,name:m.name,zone:m.zone,x:m.x,y:m.y,shape:m.shape})),decos};
const media=(q:string)=>typeof window!=='undefined'&&typeof window.matchMedia==='function'?window.matchMedia(q):null;

export default function PetWorld({actor,onExit,onGo}:Props){
 const who=actor??'';
 const [st,setSt]=useState<WorldStatus|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[panel,setPanel]=useState<Panel|null>(null);
 const [near,setNear]=useState<Near>(null),[zone,setZone]=useState<ZoneId|null>(null),[toast,setToast]=useState<{text:string;id:number}|null>(null),[hint,setHint]=useState<string|null>(null);
 const [intro,setIntro]=useState(()=>!!who&&!worldHintSeen(who,'intro')),[ready,setReady]=useState(false),[flat,setFlat]=useState(false),[,setClock]=useState(0);
 const [portrait,setPortrait]=useState(()=>!!media('(orientation: portrait) and (pointer: coarse)')?.matches),[forced,setForced]=useState(false);
 const [skew,setSkew]=useState(0);
 const frame=useRef<HTMLIFrameElement>(null),screen=useRef<HTMLDialogElement>(null),pos=useRef<{x:number;y:number}|null>(null),dirty=useRef(false),toastId=useRef(0),sending=useRef(false);
 // 服务器的钟：手机的钟加上进来时量到的差
 const now=()=>clock()+skew;
 const post=useCallback((m:object)=>frame.current?.contentWindow?.postMessage(m,location.origin),[]);
 const take=useCallback((next:WorldStatus)=>{setSkew(next.now-clock());setSt(next)},[]);
 const say=useCallback((text:string)=>{setToast({text,id:++toastId.current})},[]);

 // 进来读一次，不轮询
 const refresh=useCallback(async()=>{try{take(await call());setError('')}catch(e){setError((e as Error).message)}},[take]);
 useEffect(()=>{const t=setTimeout(()=>void refresh(),0);return()=>clearTimeout(t)},[refresh]);
 // 全屏的一层：尽量全屏并锁成横屏，不支持就跳过；离开时放开，并让灵宠园重新读一次灵兽币和丹药
 useLayoutEffect(()=>{
  const el=screen.current;el?.showModal?.();
  let full=false;
  try{void el?.requestFullscreen?.().then(()=>{full=true;const o=window.screen?.orientation as (ScreenOrientation&{lock?:(d:string)=>Promise<void>})|undefined;void o?.lock?.('landscape').catch(()=>{})},()=>{})}catch{/* 不支持全屏 */}
  return()=>{
   try{window.screen?.orientation?.unlock?.()}catch{/* 没锁过 */}
   if(full&&typeof document!=='undefined'&&document.fullscreenElement===el)void document.exitFullscreen().catch(()=>{});
   el?.close?.();
   if(dirty.current&&typeof window!=='undefined')window.dispatchEvent(new Event('yulin:club-stale'));
  };
 },[]);
 useEffect(()=>{
  const q=media('(orientation: portrait) and (pointer: coarse)');if(!q)return;
  const on=()=>setPortrait(q.matches);q.addEventListener('change',on);return()=>q.removeEventListener('change',on);
 },[]);
 // 作物熟了、可浇水这些字按时间变：一会儿重画一次，不发请求
 useEffect(()=>{const t=setInterval(()=>setClock(c=>c+1),20000);return()=>clearInterval(t)},[]);
 useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(null),3200);return()=>clearTimeout(t)},[toast]);

 // 场景传来的：准备好了、走到了什么旁边、点了什么、进了哪个地方
 const acts=useRef<{act:(t:Near)=>void;zone:(z:ZoneId)=>void;news:()=>void}>({act:()=>{},zone:()=>{},news:()=>{}});
 useEffect(()=>{
  const listen=(e:MessageEvent)=>{
   if(e.origin!==location.origin||e.source!==frame.current?.contentWindow||!e.data||typeof e.data.type!=='string')return;
   const d=e.data as {type:string;target?:Near;zone?:string;x?:number;y?:number};
   if(d.type==='pw:ready'){setReady(true);acts.current.news()}
   else if(d.type==='pw:nowebgl')setFlat(true);
   else if(d.type==='pw:near')setNear(d.target&&typeof d.target==='object'?d.target:null);
   else if(d.type==='pw:act'&&d.target)acts.current.act(d.target);
   else if(d.type==='pw:zone'&&d.zone&&d.zone in zones)acts.current.zone(d.zone as ZoneId);
   else if(d.type==='pw:pos'&&typeof d.x==='number'&&typeof d.y==='number')pos.current={x:d.x,y:d.y};
  };
  addEventListener('message',listen);return()=>removeEventListener('message',listen);
 },[]);
 const sentInit=useRef(false);
 useEffect(()=>{
  if(!ready||!st)return;
  if(!sentInit.current){sentInit.current=true;post({type:'pw:init',map:sceneMap,actor:who,theme:typeof document!=='undefined'?document.documentElement.getAttribute('data-theme'):null})}
  const follow=st.pets.find(p=>p.id===st.petId);
  post({type:'pw:state',now:st.now,plots:st.plots.map(p=>p&&{...p,name:crops[p.crop].name,color:crops[p.crop].color,herb:crops[p.crop].kind==='herb'}),zones:st.zones,marks:st.marks,deco:st.deco.placed,
   forage:st.forage,pet:follow?{id:follow.id,kind:follow.kind,stage:follow.stage,name:follow.name}:null});
 },[ready,st,post,who]);
 const covered=!!panel||intro||portrait&&!forced||!st;
 useEffect(()=>{if(ready)post({type:'pw:pause',paused:covered})},[ready,covered,post]);
 // 小游戏铺满屏幕的时候 3D 场景整个停下，省电
 const gaming=panel?.k==='game';
 useEffect(()=>{if(ready)post({type:'pw:hidden',hidden:gaming})},[ready,gaming,post]);
 // 键盘：焦点在外壳上时把方向键和空格转给场景
 useEffect(()=>{
  if(covered)return;
  const key=(down:boolean)=>(e:KeyboardEvent)=>{
   const t=e.target as HTMLElement|null,tag=t?.tagName??'';
   if(!/^(Arrow(Up|Down|Left|Right)|Key[WASD]|Space)$/.test(e.code)||e.repeat||/^(INPUT|SELECT|TEXTAREA)$/.test(tag)||e.code==='Space'&&tag==='BUTTON')return;
   e.preventDefault();post({type:'pw:key',code:e.code,down});
  };
  const d=key(true),u=key(false);addEventListener('keydown',d);addEventListener('keyup',u);
  return()=>{removeEventListener('keydown',d);removeEventListener('keyup',u)};
 },[covered,post]);

 /** 发一个动作：一次只发一个，回来的就是最新的世界 */
 const send=async(body:Record<string,unknown>,quiet=false)=>{
  // 连点两下只发一次：busy 要等下一次渲染才变，先用 ref 拦住
  if(busy||sending.current)return null;
  sending.current=true;setBusy(true);setError('');
  try{
   const next=await call({...body,actor:who||undefined,...(body.action==='pet'||body.action==='rules'?{}:{requestId:crypto.randomUUID()})});
   take(next);
   if(['buy','expand','deco','feed','brew'].includes(String(body.action)))dirty.current=true;
   if(next.last&&!quiet){say(next.last.text);const g=gainsText(next.last.gains);post({type:'pw:say',text:next.last.affinity?`亲密 +${next.last.affinity}`:g||next.last.text.slice(0,18),hop:true})}
   return next;
  }catch(e){setError((e as Error).message);say((e as Error).message);return null}finally{sending.current=false;setBusy(false)}
 };
 const go=(to:Go)=>{if(onGo)onGo(to);else onExit()};

 /** 「互动」：走到什么旁边就干什么 */
 const labelOf=(t:Near):string=>{
  if(!t||!st)return '互动';
  if(t.kind==='site'){const s=sites[t.id as SiteId];return s?s.act:'互动'}
  if(t.kind==='plot'){const i=Number(t.id);if(i>=st.plots.length)return '开垦';const p=st.plots[i];return !p?'种下':p.ready<=now()?'收获':p.watered?'看看':'浇水'}
  if(t.kind==='mark')return st.marks.includes(String(t.id))?'看看':'查看地标';
  if(t.kind==='forage')return '采集';
  if(t.kind==='pet')return '喂灵宠';
  return '看看';
 };
 const act=(t:Near)=>{
  if(!t||!st||busy||covered)return;
  if(t.kind==='site'){
   const id=t.id as SiteId,s=sites[id];if(!s)return;
   if(s.to)go(s.to);
   else if(s.game)setPanel({k:'game',game:s.game,stage:'start'});
   else if(id==='well'){const list=st.plots.map((p,i)=>p&&!p.watered&&p.ready>now()?i:-1).filter(i=>i>=0);if(list.length)void send({action:'water',plots:list});else say('没有要浇水的灵田：每块地每次种下只能浇一次。')}
   else if(id==='basket'){const list=st.plots.map((p,i)=>p&&p.ready<=now()?i:-1).filter(i=>i>=0);if(list.length)void send({action:'harvest',plots:list});else say('还没有熟的。')}
   else setPanel({k:id==='alchemy'?'alchemy':id==='shop'?'shop':'board'});
  }else if(t.kind==='plot'){
   const i=Number(t.id);
   if(i>=st.plots.length){const price=st.rules.plots[st.plots.length-plotsStart];if(price!==undefined)setPanel({k:'confirm',text:`花 ${count(price)} 灵兽币开垦第 ${st.plots.length+1} 块灵田？`,body:{action:'expand',price}})}
   else{const p=st.plots[i];if(!p)setPanel({k:'plant',plot:i});else if(p.ready<=now())void send({action:'harvest',plots:[i]});else if(!p.watered)void send({action:'water',plots:[i]});else setPanel({k:'plot',plot:i})}
  }else if(t.kind==='mark'){
   const id=String(t.id);
   if(st.marks.includes(id))setPanel({k:'mark',id});
   else void send({action:'mark',mark:id},true).then(next=>{if(next?.last)setPanel({k:'mark',id,ev:next.last})});
  }else if(t.kind==='forage')void send({action:'forage',spot:String(t.id)});
  else if(t.kind==='gate')setPanel({k:'gate',id:t.id==='mist'?'mist':'cave'});
  else if(t.kind==='pet')setPanel({k:'feed'});
 };
 // 第一次走到每个地方有一句提示
 const enter=(z:ZoneId)=>{setZone(z);if(who&&!worldHintSeen(who,'zone-'+z)){rememberWorldHint(who,'zone-'+z);setHint(zones[z].hint)}};
 // 来过的人第一次看到扩大的山谷，说一声（新来的人看三页引导就够了）
 const news=()=>{if(who&&worldHintSeen(who,'intro')&&!worldHintSeen(who,'news-2')){rememberWorldHint(who,'news-2');setHint(worldNews)}};
 useEffect(()=>{acts.current={act,zone:enter,news}});
 useEffect(()=>{if(!hint)return;const t=setTimeout(()=>setHint(null),hint.length>40?16000:7000);return()=>clearTimeout(t)},[hint]);

 const settle=useRef<(score:number,ms:number,level?:DigLevel)=>void>(()=>{});
 useEffect(()=>{settle.current=(score,ms,level)=>{
  if(panel?.k!=='game')return;const game=panel.game;
  setPanel({k:'game',game,stage:'result',score});
  void send({action:'game',game,score,ms,...(level?{level}:{})},true).then(next=>{if(next?.last)setPanel({k:'game',game,stage:'result',score,ev:next.last})});
 }});
 const onDone=useCallback((score:number,ms:number,level?:DigLevel)=>settle.current(score,ms,level),[]);

 const close=()=>setPanel(null);
 if(!st)return <dialog ref={screen} className="pw" aria-label="灵兽世界" onCancel={e=>{e.preventDefault();onExit()}}>
  <div className="pw-wait">{error?<div role="alert"><p>{error}</p><button type="button" className="primary" onClick={()=>void refresh()}>重试</button></div>:<p role="status">正在走进灵兽世界…</p>}
   <button type="button" className="ghost" onClick={onExit}>返回灵宠园</button></div>
 </dialog>;

 const label=labelOf(near);
 const ripe=st.plots.filter(p=>p&&p.ready<=now()).length;
 return <dialog ref={screen} className={'pw'+(portrait&&forced?' pw-forced':'')} aria-label="灵兽世界" onCancel={e=>{e.preventDefault();if(panel)close();else onExit()}}>
  {!flat&&<iframe ref={frame} className="pw-scene" src="/lingchong/world.html?v=20261216world2" title="灵兽世界 3D 场景"/>}
  {flat&&<FlatWorld st={st} now={now()} act={act} labelOf={labelOf}/>}

  <header className="pw-top">
   <div className="pw-where"><b>{zone?zones[zone].name:'灵兽世界'}</b><span title="囊中灵兽币">{count(st.balance)} 灵兽币</span>{ripe>0&&<em>{ripe} 块熟了</em>}{st.title&&<i>{st.title}</i>}</div>
   <nav className="pw-tools" aria-label="灵兽世界">
    <button type="button" onClick={()=>setPanel({k:'map',at:pos.current})}>地图</button>
    <button type="button" onClick={()=>setPanel({k:'bag'})}>背包</button>
    <button type="button" onClick={()=>setPanel({k:'rules'})}>规则</button>
    {st.canEdit&&<button type="button" onClick={()=>setPanel({k:'edit'})}>宗主</button>}
    <button type="button" className="pw-leave" onClick={onExit}>离开</button>
   </nav>
  </header>
  {toast&&<p className="pw-toast" role="status" key={toast.id}>{toast.text}</p>}
  {hint&&<button type="button" className="pw-hint" onClick={()=>setHint(null)}><b>提示</b>{hint}<small>点一下收起</small></button>}
  {!flat&&<button type="button" className={'pw-act'+(near?' on':'')} disabled={!near||busy} onClick={()=>act(near)} aria-label={near?`互动：${label}`:'互动（走到东西旁边再按）'}>
   <b>{near?label:'互动'}</b><small>{near?'互动':'走近再按'}</small></button>}

  {panel&&<div className={'pw-back'+(panel.k==='game'?' pw-full':'')} role="dialog" aria-modal="true" aria-label={panelTitle(panel)}>
   <div className={'pw-card'+(panel.k==='game'&&panel.stage==='play'?' pw-wide':'')} data-panel={panel.k}>
    {panel.k!=='game'&&panel.k!=='confirm'&&<header className="pw-card-head"><h2>{panelTitle(panel)}</h2><button type="button" className="ghost" onClick={close}>关闭</button></header>}
    {error&&panel.k!=='game'&&<p className="pw-error" role="alert">{error}</p>}
    {panel.k==='bag'&&<Bag st={st}/>}
    {panel.k==='shop'&&<Shop st={st} busy={busy} send={send} ask={(text,body)=>setPanel({k:'confirm',text,body})}/>}
    {panel.k==='alchemy'&&<Alchemy st={st} busy={busy} send={send}/>}
    {panel.k==='board'&&<Board st={st} now={now()}/>}
    {panel.k==='feed'&&<Feed st={st} busy={busy} send={send}/>}
    {panel.k==='rules'&&<Rules rules={st.rules}/>}
    {panel.k==='edit'&&<EditRules rules={st.rules} busy={busy} onSave={async rules=>{if(await send({action:'rules',rules}))close()}}/>}
    {panel.k==='map'&&<WorldMap st={st} actor={who} at={panel.at}/>}
    {panel.k==='plant'&&<Plant st={st} plot={panel.plot} busy={busy} onPlant={async(crop,plots)=>{if(await send({action:'plant',plots,crop}))close()}}/>}
    {panel.k==='plot'&&<PlotInfo st={st} plot={panel.plot} now={now()}/>}
    {panel.k==='mark'&&<MarkCard st={st} id={panel.id} ev={panel.ev}/>}
    {panel.k==='gate'&&<p>{panel.id==='cave'?'洞口被大石头堵着。竹林深处的石壁上还有一个「幽洞洞口」，找到它就能进古洞。':'雾太浓，走不进去。要先拿到一张「雾谷路引」：古洞里的上古矿车里压着一张，灵泉垂钓和古洞挖宝的最高档也有小机会。'}</p>}
    {panel.k==='confirm'&&<><p className="pw-ask">{panel.text}</p><p className="pw-note">囊中 {count(st.balance)} 灵兽币。</p>
     <div className="pw-actions"><button type="button" className="primary" disabled={busy} onClick={async()=>{if(await send(panel.body))close()}}>确认</button><button type="button" className="ghost" onClick={close}>取消</button></div></>}
    {panel.k==='game'&&<GameStage game={panel.game} stage={panel.stage} first={!!who&&!worldHintSeen(who,hintOf(panel.game))} left={Math.max(0,st.rules.gamesPerDay-st.games[panel.game])} perDay={st.rules.gamesPerDay}
     score={panel.score} ev={panel.ev} error={error} busy={busy} onDone={onDone} onQuit={close} onAgain={()=>setPanel({k:'game',game:panel.game,stage:'start'})}
     onStart={()=>{if(who)rememberWorldHint(who,hintOf(panel.game));setPanel({k:'game',game:panel.game,stage:'play'})}}/>}
   </div>
  </div>}
  {intro&&<Intro onClose={()=>{if(who){rememberWorldHint(who,'intro');rememberWorldHint(who,'news-2')}setIntro(false)}}/>}
  {portrait&&!forced&&<div className="pw-rotate" role="alertdialog" aria-modal="true" aria-label="把手机横过来">
   <span className="pw-phone" aria-hidden="true"/>
   <h2>把手机横过来</h2>
   <p>灵兽世界是横屏的。横过来就自动继续；没反应的话，先打开手机的「自动旋转」。</p>
   <div className="pw-actions"><button type="button" className="primary" onClick={()=>setForced(true)}>转不过来，直接横着显示</button><button type="button" className="ghost" onClick={onExit}>返回灵宠园</button></div>
  </div>}
 </dialog>;
}

function panelTitle(p:Panel){
 return p.k==='bag'?'背包':p.k==='shop'?'杂货铺':p.k==='alchemy'?'炼丹房':p.k==='board'?'告示板':p.k==='feed'?'喂灵宠':p.k==='rules'?'灵兽世界规则':p.k==='edit'?'宗主：灵兽世界设置':p.k==='map'?'地图':
  p.k==='plant'?'种什么':p.k==='plot'?'这块灵田':p.k==='mark'?(marks.find(m=>m.id===p.id)?.name??'地标'):p.k==='gate'?(p.id==='cave'?'古洞':'雾谷'):p.k==='game'?games[p.game].name:'确认';
}
type Send=(body:Record<string,unknown>,quiet?:boolean)=>Promise<WorldStatus|null>;
const bagOf=(st:WorldStatus,k:BagKey)=>st.bag[k]??0;
const Item=({name,n,rare}:{name:string;n:number;rare?:boolean})=><span className={'pw-item'+(rare?' rare':'')+(n?'':' none')}><b>{name}</b><i>×{n}</i></span>;

/** 背包：世界里的东西只在世界里用，不能卖、不能送；另有探索图录和最近的记录 */
function Bag({st}:{st:WorldStatus}){
 const [tab,setTab]=useState<'bag'|'marks'|'log'>('bag');
 return <>
  <div className="pw-tabs" role="tablist">{([['bag','背包'],['marks',`探索图录 ${st.marks.length}/${marks.length}`],['log','记录']] as const).map(([k,name])=><button type="button" role="tab" key={k} aria-selected={tab===k} onClick={()=>setTab(k)}>{name}</button>)}</div>
  {tab==='bag'&&<>
   <h3>种子</h3><div className="pw-items">{cropIds.map(c=><Item key={c} name={crops[c].name+'种子'} n={bagOf(st,seedKey(c))} rare={crops[c].rare}/>)}</div>
   <h3>灵田果（喂灵宠）</h3><div className="pw-items">{cropIds.filter(c=>crops[c].kind==='fruit').map(c=><Item key={c} name={crops[c].name} n={bagOf(st,c)} rare={crops[c].rare}/>)}</div>
   <h3>药草和材料（炼丹）</h3><div className="pw-items">{cropIds.filter(c=>crops[c].kind==='herb').map(c=><Item key={c} name={crops[c].name} n={bagOf(st,c)} rare={crops[c].rare}/>)}{materialIds.map(m=><Item key={m} name={materials[m].name} n={bagOf(st,m)} rare={materials[m].rare}/>)}</div>
   <p className="pw-note">每种最多存 {bagCap} 个。世界里的东西不能卖成灵兽币，也不能送人。</p>
  </>}
  {tab==='marks'&&<>
   <p className="pw-note">{st.title?`${marks.length} 处地标全部找到，称号「${st.title}」。`:`每个地方藏着两三处地标，第一次找到有一次性奖励。全部找到得称号「${explorerTitle}」（只是名字）。`}</p>
   <ul className="pw-marks">{zoneIds.map(z=><li key={z}><b>{zones[z].name}</b>{marks.filter(m=>m.zone===z).map(m=><span key={m.id} className={st.marks.includes(m.id)?'got':''}>{st.marks.includes(m.id)?m.name:'？？？'}</span>)}</li>)}</ul>
  </>}
  {tab==='log'&&(st.log.length?<ol className="pw-log">{st.log.map(e=><li key={e.id}>{e.text}</li>)}</ol>:<p className="pw-note">还没有记录。去灵田种点东西吧。</p>)}
 </>;
}

/** 杂货铺：灵兽币只能买普通种子、扩灵田和摆件 */
function Shop({st,busy,send,ask}:{st:WorldStatus;busy:boolean;send:Send;ask:(text:string,body:Record<string,unknown>)=>void}){
 const [tab,setTab]=useState<'seed'|'deco'>('seed'),[crop,setCrop]=useState<CropId>(sellSeeds[0]),[n,setN]=useState(1);
 const price=st.rules.seeds[crop]??0,room=bagCap-bagOf(st,seedKey(crop)),max=Math.max(1,Math.min(room,price?Math.floor(st.balance/price):1)),next=st.rules.plots[st.plots.length-plotsStart];
 const qty=Math.min(n,max);
 return <>
  <div className="pw-tabs" role="tablist">{([['seed','种子和灵田'],['deco','摆件']] as const).map(([k,name])=><button type="button" role="tab" key={k} aria-selected={tab===k} onClick={()=>setTab(k)}>{name}</button>)}</div>
  <p className="pw-note">囊中 <b>{count(st.balance)}</b> 灵兽币。稀有种子（同心果、月华草）不卖，只能靠探索和小游戏得。</p>
  {tab==='seed'&&<>
   <div className="pw-pick" role="group" aria-label="买哪种种子">{sellSeeds.map(c=><button type="button" key={c} aria-pressed={crop===c} onClick={()=>{setCrop(c);setN(1)}}>
    <b>{crops[c].name}</b><small>{crops[c].element?crops[c].element+'系 · ':''}{dur(crops[c].grow)} · {st.rules.seeds[c]} 灵兽币</small><i>有 {bagOf(st,seedKey(c))}</i></button>)}</div>
   <div className="pw-buy" role="group" aria-label="买几颗">
    <button type="button" className="ghost" aria-label="少买一颗" disabled={qty<=1} onClick={()=>setN(qty-1)}>−</button><b>{qty}</b>
    <button type="button" className="ghost" aria-label="多买一颗" disabled={qty>=max} onClick={()=>setN(qty+1)}>＋</button>
    <button type="button" className="ghost" disabled={qty>=max} onClick={()=>setN(Math.min(max,qty+5))}>+5</button>
    <button type="button" className="primary" disabled={busy||room<1||st.balance<price*qty} onClick={()=>void send({action:'buy',crop,count:qty,price})}>花 {count(price*qty)} 灵兽币买 {qty} 颗{crops[crop].name}种子</button>
   </div>
   <h3>扩灵田</h3>
   {next!==undefined?<p>现在 {st.plots.length} 块，最多 {plotsMax} 块。<button type="button" className="secondary" disabled={busy||st.balance<next} onClick={()=>ask(`花 ${count(next)} 灵兽币开垦第 ${st.plots.length+1} 块灵田？`,{action:'expand',price:next})}>花 {count(next)} 灵兽币开垦第 {st.plots.length+1} 块</button></p>
    :<p className="pw-note">{plotsMax} 块灵田已经全部开垦。</p>}
  </>}
  {tab==='deco'&&<>
   <p className="pw-note">摆件摆在自家灵田边，只好看，不加任何数值。每种只能买一个，可以收起来再摆。</p>
   <ul className="pw-decos">{decoIds.map(d=>{const own=st.deco.owned.includes(d),on=st.deco.placed.includes(d),cost=st.rules.deco[d];
    return <li key={d}><b>{decos[d].name}</b>{own?<><small>{on?'摆着':'收起来了'}</small><button type="button" className="secondary" disabled={busy} onClick={()=>void send({action:'place',deco:d,on:!on})}>{on?'收起来':'摆出来'}</button></>
     :<><small>{count(cost)} 灵兽币</small><button type="button" className="secondary" disabled={busy||st.balance<cost} onClick={()=>ask(`花 ${count(cost)} 灵兽币买摆件「${decos[d].name}」？只好看，不加数值。`,{action:'deco',deco:d as DecoId,price:cost})}>买</button></>}</li>})}</ul>
  </>}
 </>;
}

/** 炼丹房：配方写在墙上，炼一次马上出一颗，放进灵宠园原来的位置 */
function Alchemy({st,busy,send}:{st:WorldStatus;busy:boolean;send:Send}){
 const p=st.potions,stock=(k:PillId)=>k==='heal'?`储物戒里 ${p.heal}/${p.healMax}`:k==='revive'?`储物戒里 ${p.revive}/${p.healMax}`:k==='wisdom'?`储物戒里 ${p.wisdom}/${p.wisdomMax}`:(k==='regen'?p.regenUntil:p.raidUntil)>st.now?`生效中，还有 ${dur((k==='regen'?p.regenUntil:p.raidUntil)-st.now)}`:'现在没在生效';
 return <>
  <p className="pw-note">每种每周有上限，马德里时间周一零点重置（还有 {dur(st.weekResetAt-st.now)}）。灵宠园里存满了就不能炼。</p>
  <ul className="pw-pills">{pillIds.map(k=>{const info=pills[k],left=Math.max(0,st.rules.brew[k]-st.brewed[k]),lack=(Object.entries(info.recipe) as [BagKey,number][]).some(([i,n])=>bagOf(st,i)<n);
   return <li key={k}><div><b>{info.name}</b><small>{info.use}</small>
    <p className="pw-recipe">{(Object.entries(info.recipe) as [BagKey,number][]).map(([i,n])=><span key={i} className={bagOf(st,i)<n?'lack':''}>{itemName(i)} {bagOf(st,i)}/{n}</span>)}</p>
    <small>这周还能炼 {left} 颗 · {stock(k)}</small></div>
    <button type="button" className="primary" disabled={busy||lack||left<1} onClick={()=>void send({action:'brew',pill:k})}>{left<1?'这周炼完了':lack?'材料不够':`炼一颗${info.name}`}</button></li>})}</ul>
 </>;
}

/** 告示板：今天的采集点有几个、小游戏还剩几次有奖励 */
function Board({st,now}:{st:WorldStatus;now:number}){
 const left=st.forage.filter(f=>!f.taken),byZone=zoneIds.map(z=>[z,left.filter(f=>f.zone===z).length] as const).filter(([,n])=>n>0);
 return <>
  <h3>今天的采集点</h3>
  <p>{left.length?<>还有 <b>{left.length}</b> 个没采：{byZone.map(([z,n])=>`${zones[z].name} ${n} 个`).join('、')}。</>:'今天的采集点都采完了。'}{!st.zones.includes('mist')&&' 雾谷里每天还有 2 个更好的，要先拿到雾谷路引。'}</p>
  <h3>小游戏</h3>
  <ul className="pw-board">{gameIds.map(g=><li key={g}><b>{games[g].name}</b><span>{zones[games[g].zone].name}</span><i>{g==='dig'&&!st.zones.includes('cave')?'还没找到洞口':`今天还有 ${Math.max(0,st.rules.gamesPerDay-st.games[g])} 次有奖励`}</i></li>)}</ul>
  <p className="pw-note">采集点和小游戏次数每天马德里时间零点换新（还有 {dur(st.resetAt-now)}）。</p>
 </>;
}

/** 喂灵田果：只能在世界里喂跟着你的这只；可以换一只跟着 */
function Feed({st,busy,send}:{st:WorldStatus;busy:boolean;send:Send}){
 const pet=st.pets.find(p=>p.id===st.petId),limit=st.rules.fedPerDay;
 if(!pet)return <p>还没有破壳的灵宠跟着你。先回灵宠园孵一只。</p>;
 const left=Math.max(0,limit-pet.fed),fruits=cropIds.filter(c=>crops[c].kind==='fruit');
 return <>
  <label className="pw-follow">跟着你的灵宠
   <select aria-label="换一只灵宠跟着" value={pet.id} disabled={busy||st.pets.length<2} onChange={e=>void send({action:'pet',petId:e.target.value})}>
    {st.pets.map(x=><option key={x.id} value={x.id}>{x.name} · {x.elements.join('')}系 · Lv.{x.level}</option>)}</select></label>
  <p className="pw-note">{pet.name}今天吃了 {pet.fed}/{limit} 个灵田果。自己五行的果子亲密 ×{favourite}，同心果不分五行。{pet.capped&&' 它已到普通培养上限 Lv.25，再喂不加亲密。'}</p>
  <ul className="pw-feed">{fruits.map(c=>{const have=bagOf(st,c),each=fruitAffinity(c,pet.elements),fav=each>crops[c].affinity!;
   return <li key={c} className={fav?'fav':''}><b>{crops[c].name}</b><small>{crops[c].element?crops[c].element+'系':'不分五行'} · 亲密 +{each}{fav&&' · 爱吃'}</small><i>有 {have}</i>
    <button type="button" className="primary" disabled={busy||!have||left<1||pet.capped} onClick={()=>void send({action:'feed',petId:pet.id,crop:c,count:1})}>喂 1 个</button>
    {/* 一次喂够：一个请求顶好几次，宗门主数据只写一回 */}
    {Math.min(have,left)>1&&!pet.capped&&<button type="button" className="secondary" disabled={busy} onClick={()=>void send({action:'feed',petId:pet.id,crop:c,count:Math.min(have,left)})}>喂 {Math.min(have,left)} 个</button>}</li>})}</ul>
  {left<1&&<p className="pw-note">今天喂满了，明天再来。</p>}
 </>;
}

function Plant({st,plot,busy,onPlant}:{st:WorldStatus;plot:number;busy:boolean;onPlant:(crop:CropId,plots:number[])=>void}){
 const seeds=cropIds.filter(c=>bagOf(st,seedKey(c))>0),empty=st.plots.map((p,i)=>p?-1:i).filter(i=>i>=0),[all,setAll]=useState(false);
 if(!seeds.length)return <p>背包里没有种子。去灵宠村的杂货铺买，稀有种子靠探索和小游戏得。</p>;
 return <>
  <p className="pw-note">种下以后按真实时间长，熟了放着不会坏。每块地每次种下可以浇一次水，剩下的时间少 {waterCut*100}%。</p>
  {empty.length>1&&<label className="pw-check"><input type="checkbox" checked={all} onChange={e=>setAll(e.target.checked)}/>把 {empty.length} 块空地都种上（种子够几块种几块）</label>}
  <div className="pw-pick" role="group" aria-label="种哪种">{seeds.map(c=>{const have=bagOf(st,seedKey(c)),list=all?[plot,...empty.filter(i=>i!==plot)].slice(0,have):[plot];
   return <button type="button" key={c} disabled={busy} onClick={()=>onPlant(c,list)}><b>种{crops[c].name}{list.length>1?` ×${list.length}`:''}</b><small>{dur(crops[c].grow)}后熟 · 一块收 {crops[c].yield} 个</small><i>种子 {have}</i></button>})}</div>
 </>;
}
function PlotInfo({st,plot,now}:{st:WorldStatus;plot:number;now:number}){
 const p=st.plots[plot];if(!p)return <p>这块地空着。</p>;
 return <p>{crops[p.crop].name}：{p.ready<=now?'熟了，可以收。':`还有 ${dur(p.ready-now)} 熟。`}{p.watered?'已经浇过水了。':'还没浇水。'}</p>;
}
function MarkCard({st,id,ev}:{st:WorldStatus;id:string;ev?:WorldEvent}){
 const m=marks.find(x=>x.id===id);if(!m)return null;
 return <>
  {ev&&<p className="pw-first"><b>新发现！</b>已记进探索图录（{st.marks.length}/{marks.length}）。</p>}
  <p>{m.text}</p>
  {ev?.gains&&<p className="pw-gains">{Object.entries(ev.gains).map(([k,n])=><span key={k}>{itemName(k)} ×{n}</span>)}</p>}
  {ev?.unlocked&&<p className="pw-first">{ev.unlocked==='cave'?'古洞可以进了：洞口就在旁边。':'拿到雾谷路引：灵田北边的雾散开了。'}</p>}
  {st.title&&ev&&<p className="pw-first">{marks.length} 处地标全部找到，得到称号「{st.title}」。</p>}
 </>;
}

/** 地图：没去过的地方是灰的，只记在这台设备上（场景写进 localStorage，这里读出来画） */
function WorldMap({st,actor,at}:{st:WorldStatus;actor:string;at:{x:number;y:number}|null}){
 const [fog]=useState(()=>{try{const raw=atob(localStorage.getItem('yulin-world-fog-2:'+actor)??'');return raw.length===mapSize.w*mapSize.h/8?raw:''}catch{return ''}});
 const seenAt=(x:number,y:number)=>{const i=y*mapSize.w+x;return !!fog&&(fog.charCodeAt(i>>3)>>(i&7)&1)===1};
 const grey:ReactNode[]=[];
 for(let y=0;y<mapSize.h;y++)for(let x=0;x<mapSize.w;){if(seenAt(x,y)){x++;continue}let e=x;while(e<mapSize.w&&!seenAt(e,y))e++;grey.push(<rect key={x+'-'+y} x={x} y={y} width={e-x} height={1.02}/>);x=e}
 const tint:Record<ZoneId,string>={village:'#d3c5a0',farm:'#a9c07c',spring:'#8fcfc0',bamboo:'#7fae76',flower:'#e6c3d8',cave:'#8f8c86',mist:'#aebcc2',creek:'#9fd0b8',peak:'#d6d3c2',ruins:'#c2b894',grove:'#6fb08c'};
 return <>
  <svg className="pw-map" viewBox={`0 0 ${mapSize.w} ${mapSize.h}`} role="img" aria-label="灵兽世界地图">
   <rect width={mapSize.w} height={mapSize.h} fill="#6b9764"/>
   {ways.map((w,i)=>(!w.need||st.zones.includes(w.need))&&<rect key={'w'+i} x={w.x0} y={w.y0} width={w.x1-w.x0} height={w.y1-w.y0} fill="#cdbf98"/>)}
   {zoneIds.map(z=><rect key={z} x={zones[z].x0} y={zones[z].y0} width={zones[z].x1-zones[z].x0} height={zones[z].y1-zones[z].y0} rx={1} fill={tint[z]}/>)}
   <path d="M71 7 L75.6 10 L81.5 12.5 L87.5 12.8 L93 14.8" stroke="#7fd0e0" strokeWidth={1.1} fill="none" strokeLinecap="round"/><circle cx={71} cy={7} r={2.2} fill="#7fd0e0"/><circle cx={32} cy={5.6} r={2.6} fill="#7fd0e0"/>
   {plotSpots.slice(0,st.plots.length).map((p,i)=><rect key={i} x={p.x-.8} y={p.y-.9} width={1.6} height={1.8} fill={st.plots[i]?'#4f8f55':'#6e5236'}/>)}
   {marks.filter(m=>st.marks.includes(m.id)).map(m=><circle key={m.id} cx={m.x} cy={m.y} r={.6} fill="#d9a63c"/>)}
   {st.forage.filter(f=>!f.taken).map(f=><circle key={f.id} cx={f.x} cy={f.y} r={.55} fill="#2fd0a0" stroke="#fff" strokeWidth={.15}/>)}
   <g className="pw-map-fog">{grey}</g>
   {zoneIds.map(z=><text key={z} x={(zones[z].x0+zones[z].x1)/2} y={(zones[z].y0+zones[z].y1)/2+.7} textAnchor="middle">{zones[z].locked&&!st.zones.includes(z as 'cave'|'mist')?'？':zones[z].name}</text>)}
   {at&&<circle cx={at.x} cy={at.y} r={.9} fill="#e2553a" stroke="#fff" strokeWidth={.25}/>}
  </svg>
  <p className="pw-note">红点是你，绿点是今天还没采的采集点，金点是找到的地标。灰的是还没去过的地方，只记在这台设备上。</p>
 </>;
}

function Rules({rules}:{rules:WorldRules}){
 return <div className="pw-rules">
  <h3>三条底线</h3>
  <ul>
   <li>世界里不产灵兽币：种田、采集、探索、小游戏都只出物品，这些物品不能卖，也不能送人。</li>
   <li>灵兽币只能买普通种子、扩灵田和摆件。稀有种子只能靠探索和小游戏拿到；摆件只好看，不加任何数值。</li>
   <li>喂灵田果、炼丹都有每天或每周上限，钱再多也不能一天刷满。</li>
  </ul>
  <h3>怎么走</h3>
  <ul><li>左下摇杆走路，也可以点地面走过去；走到东西旁边，右下「互动」会亮起来并写着能干什么。电脑上用 WASD 或方向键，空格互动。</li>
   <li>没去过的地方是灰的，走过就亮（只记在这台设备上）。</li></ul>
  <h3>灵田</h3>
  <ul><li>开始 {plotsStart} 块，最多 {plotsMax} 块；扩第 {plotsStart+1}–{plotsMax} 块分别要 {rules.plots.join('、')} 灵兽币。</li>
   <li>种子在灵宠村的杂货铺买。种下以后按真实时间长，熟了放着不会坏。每块地每次种下可以浇一次水，剩下的时间少 {waterCut*100}%；到水井可以一次浇完，到收获筐可以一次收完。</li>
   <li>普通作物一块收 2 个，同心果和月华草一块收 1 个。背包每种最多存 {bagCap} 个。</li></ul>
  <table><thead><tr><th>作物</th><th>种子</th><th>成熟</th><th>用处</th></tr></thead><tbody>
   {cropIds.map(c=><tr key={c}><td>{crops[c].name}{crops[c].element?`（${crops[c].element}）`:''}</td><td>{rules.seeds[c]!==undefined?`${rules.seeds[c]} 灵兽币`:'不卖'}</td><td>{dur(crops[c].grow)}</td><td>{crops[c].affinity?`喂灵宠 亲密 +${crops[c].affinity}`:'炼丹'}</td></tr>)}</tbody></table>
  <h3>喂灵宠</h3>
  <ul><li>走到跟着你的灵宠身边按「互动」。自己五行的果子亲密 ×{favourite}（双系看任一系，圣灵和全系都算），同心果不分五行。</li>
   <li>每只灵宠每天最多吃 {rules.fedPerDay} 个灵田果（同心果也算），和摸摸、喂灵果、蟠桃分开计；照样受 Lv.25 的普通培养上限。</li></ul>
  <h3>炼丹房</h3>
  <ul>{pillIds.map(k=><li key={k}><b>{pills[k].name}</b>：{(Object.entries(pills[k].recipe) as [string,number][]).map(([i,n])=>`${itemName(i)} ×${n}`).join(' + ')}；每周最多 {rules.brew[k]} 颗。{pills[k].use}。</li>)}
   <li>每周按马德里时间周一零点重置。灵宠园里存满了不能炼。</li></ul>
  <h3>小游戏</h3>
  <ul>{gameIds.map(g=><li key={g}><b>{games[g].name}</b>（{zones[games[g].zone].name}）：{games[g].how}</li>)}
   <li>古洞挖宝有三种洞：{digLevelIds.map(id=>`${digLevels[id].name} ${digLevels[id].cols}×${digLevels[id].rows}、${digLevels[id].traps} 处塌方`).join('；')}。洞越深奖励越好，最高档要在深洞或秘洞里才拿得到。</li>
   <li>每个小游戏每天前 {rules.gamesPerDay} 次有奖励，之后还能玩但不给东西。玩完才结算，奖励由服务器按分数档随机。</li></ul>
  <h3>探索</h3>
  <ul><li>一共 {marks.length} 处地标，第一次找到有一次性奖励，记进背包里的「探索图录」；全部找到得称号「{explorerTitle}」（只是名字）。</li>
   <li>古洞要先在竹林深处找到洞口；雾谷要一张雾谷路引（古洞里能找到，灵泉垂钓和古洞挖宝的最高档也有小机会）。</li>
   <li>每天马德里时间零点换一批采集点，全世界 {foragePerDay} 个，雾谷那 2 个最好；每个点每天采一次。</li></ul>
  <h3>摆件</h3>
  <ul><li>{decoIds.map(d=>`${decos[d].name} ${rules.deco[d]}`).join('、')} 灵兽币。每种只能买一个，摆在自家灵田边，可以收起来再摆。</li></ul>
 </div>;
}

/** 宗主设置：只有宗主有这个按钮（副宗主没有） */
function EditRules({rules,busy,onSave}:{rules:WorldRules;busy:boolean;onSave:(r:WorldRules)=>void}){
 const [v,setV]=useState(rules);
 const num=(label:string,value:number,set:(n:number)=>void,min=1)=><label key={label}>{label}<input type="number" min={min} step={1} value={value} onChange={e=>set(Math.max(min,Math.round(Number(e.target.value)||0)))}/></label>;
 return <div className="pw-edit">
  <h3>次数和上限</h3>
  <div>{num('小游戏每天有奖励几次',v.gamesPerDay,n=>setV({...v,gamesPerDay:n}),0)}{num('每只灵宠每天吃几个灵田果',v.fedPerDay,n=>setV({...v,fedPerDay:n}),0)}</div>
  <h3>每周炼丹上限</h3>
  <div>{pillIds.map(k=>num(pills[k].name,v.brew[k],n=>setV({...v,brew:{...v.brew,[k]:n}}),0))}</div>
  <h3>种子价格（灵兽币）</h3>
  <div>{sellSeeds.map(c=>num(crops[c].name+'种子',v.seeds[c],n=>setV({...v,seeds:{...v.seeds,[c]:n}})))}</div>
  <h3>扩田价格（灵兽币）</h3>
  <div>{v.plots.map((p,i)=>num(`第 ${plotsStart+i+1} 块`,p,n=>setV({...v,plots:v.plots.map((x,k)=>k===i?n:x)})))}</div>
  <h3>摆件价格（灵兽币）</h3>
  <div>{decoIds.map(d=>num(decos[d].name,v.deco[d],n=>setV({...v,deco:{...v.deco,[d]:n}})))}</div>
  <p className="pw-note">保存后马上生效，记进宗门事务记录；已经买到的东西不变。</p>
  <button type="button" className="primary" disabled={busy} onClick={()=>onSave(v)}>保存</button>
 </div>;
}

function Intro({onClose}:{onClose:()=>void}){
 const pages=[
  {title:'灵兽世界',text:'一片横屏的小山谷。左下摇杆走路，也可以点地面走过去；走到东西旁边，右下「互动」会亮起来。你带着的灵宠一路跟着你。'},
  {title:'灵田和炼丹',text:'东边是自家灵田：在灵宠村的杂货铺买种子，种下按真实时间长，熟了来收。灵田果喂给灵宠加亲密，药草拿去炼丹房炼成丹药。世界里的东西不能卖成灵兽币。'},
  {title:'小游戏和探索',text:'灵泉垂钓、竹林采药、花海捕灵蝶、古洞挖宝，每天前几次有奖励。没去过的地方是灰的，走过就亮；每个地方都藏着地标，每天还有一批采集点。'},
 ],[at,setAt]=useState(0),p=pages[at],last=at===pages.length-1;
 return <div className="pw-back pw-intro" role="dialog" aria-modal="true" aria-label="灵兽世界引导">
  <div className="pw-card">
   <small className="pw-step">新玩法 · {at+1}/{pages.length}</small>
   <h2>{p.title}</h2><p>{p.text}</p>
   <div className="pw-actions">
    {at>0&&<button type="button" className="ghost" onClick={()=>setAt(at-1)}>上一步</button>}
    {last?<button type="button" className="primary" onClick={onClose}>进入世界</button>:<button type="button" className="primary" onClick={()=>setAt(at+1)}>下一步</button>}
    {!last&&<button type="button" className="ghost" onClick={onClose}>跳过</button>}
   </div>
  </div>
 </div>;
}

/** 没有 3D 的设备：不能走路探索，但灵田、杂货铺、炼丹房、喂灵宠和小游戏照样能用 */
function FlatWorld({st,now,act,labelOf}:{st:WorldStatus;now:number;act:(t:Near)=>void;labelOf:(t:Near)=>string}){
 const use:SiteId[]=['shop','alchemy','board','well','basket','fish','herb','bug',...(st.zones.includes('cave')?['dig' as const]:[])];
 return <div className="pw-flat">
  <p className="pw-note">这台设备显示不了 3D 山谷，先用这张清单：灵田、杂货铺、炼丹房、喂灵宠和小游戏都能用；探索地标和采集点要在能显示 3D 的设备上走过去。</p>
  <h3>自家灵田</h3>
  <div className="pw-flat-grid">{st.plots.map((p,i)=><button type="button" key={i} onClick={()=>act({kind:'plot',id:i})}><b>第 {i+1} 块</b><small>{p?`${crops[p.crop].name} · ${p.ready<=now?'熟了':dur(p.ready-now)}`:'空地'}</small><i>{labelOf({kind:'plot',id:i})}</i></button>)}
   {st.plots.length<plotsMax&&<button type="button" onClick={()=>act({kind:'plot',id:st.plots.length})}><b>第 {st.plots.length+1} 块</b><small>还没开垦</small><i>开垦</i></button>}</div>
  <h3>去哪儿</h3>
  <div className="pw-flat-grid">{use.map(id=><button type="button" key={id} onClick={()=>act({kind:'site',id})}><b>{sites[id].name}</b><i>{sites[id].act}</i></button>)}
   <button type="button" onClick={()=>act({kind:'pet',id:''})}><b>灵宠</b><i>喂灵宠</i></button></div>
 </div>;
}
