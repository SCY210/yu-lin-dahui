'use client';
import {useCallback,useEffect,useLayoutEffect,useRef,useState,useMemo,type ReactNode} from 'react';
import {GameStage} from './pet-world-games';
import {batchLimit,feedLimit,goals,goalTitle,roomFor,worldGuide,type Goal,type Guide} from '../lib/domain/world-guide';
import {enterWorldView} from '../lib/client/club-refresh';
import {applyWorldPatch,type WorldPatch,bagCap,cropIds,crops,decoIds,decos,digLevelIds,digLevels,explorerTitle,favourite,foragePerDay,fruitAffinity,gameIds,games,gainsText,itemName,mapSize,marks,materialIds,materials,pillIds,pills,plotSpots,plotsMax,plotsStart,rareCaps,rareKeys,seedKey,sellSeeds,sites,tierOf,waterCut,ways,zoneIds,zones,
 type BagKey,type CropId,type DecoId,type DigLevel,type GameId,type PillId,type SiteId,type WorldEvent,type WorldRules,type WorldStatus,type ZoneId} from '../lib/domain/pet-world';
import {rememberWorldHint,worldHintSeen} from '../lib/client/feature-tour';
import './pet-world.css';

/** 灵兽世界 (docs/PET_WORLD.md)：横屏的全屏一层。3D 山谷在 public/lingchong/world.html（iframe，postMessage），这里是外壳：
 * 右上的背包、规则、离开，右下的「互动」，以及背包、杂货铺、炼丹房、告示板、喂灵宠、地图、宗主设置和四个小游戏的面板。
 * 进入和跨日补读一次（GET /api/pet-world），平时只有有结果的动作才发请求；走路、迷雾、小游戏都在手机上算，不轮询。 */
const url='/api/pet-world';
/** 现在几点（手机的钟） */
const clock=()=>Date.now();
const count=(n:number)=>new Intl.NumberFormat('zh-CN').format(n);
const dur=(ms:number)=>{const m=Math.max(1,Math.ceil(ms/60000));return m>=60?`${Math.floor(m/60)} 小时${m%60?` ${m%60} 分`:''}`:`${m} 分`};
type Near={kind:'site'|'plot'|'mark'|'forage'|'gate'|'pet'|'npc';id:string|number}|null;
type Go=NonNullable<(typeof sites)[SiteId]['to']>;
/** 2026-12 扩大山谷那次更新的一句话 */
const worldNews='山谷又往南长了一排：丹枫林、镜湖、雪岭，从灵树林和古战场往南走就到。多了两个小游戏：镜湖渡口的「踏波」、雪岭观星台的「观星」。稀有的东西现在每周有上限，点「规则」能看。';
/** 小游戏第一次说明的记号：挖宝改过规矩，重新说一次 */
const hintOf=(g:GameId)=>'game-'+g+(g==='dig'?'-2':'');
type Panel={k:'guide'|'bag'|'shop'|'alchemy'|'board'|'feed'|'rules'|'edit'}|{k:'map';at:{x:number;y:number}|null}|{k:'plant';plot:number}|{k:'plot';plot:number}|{k:'mark';id:string;ev?:WorldEvent}|{k:'gate';id:'cave'|'mist'}
 |{k:'game';game:GameId;stage:'start'|'play'|'result';practice?:boolean;ev?:WorldEvent;score?:number;ms?:number;level?:DigLevel}|{k:'confirm';text:string;body:Record<string,unknown>};
type Props={actor?:string;onExit:()=>void;/** 走进村里的房子：离开世界，回到竖屏灵宠园的对应页面 */onGo?:(to:Go)=>void};

const settingKey=(actor:string,key:string)=>'yulin-valley-'+key+'-1:'+actor;
function readSetting(actor:string,key:string){try{return actor?localStorage.getItem(settingKey(actor,key)):null}catch{return null}}
function remember(actor:string,key:string,value:string){try{if(actor)localStorage.setItem(settingKey(actor,key),value)}catch{/* 不支持本地存储时仍可在本次使用 */}}
function readGoal(actor:string){const saved=readSetting(actor,'goal');return goals.find(g=>g===saved)??null}

class WorldError extends Error{constructor(message:string,readonly status:number){super(message)}}
async function call(body?:Record<string,unknown>,base?:WorldStatus):Promise<WorldStatus>{
 const headers:Record<string,string>={'Content-Type':'application/json'};
 if(base?.basis&&body?.actor)headers['X-Pet-World-Base']=base.basis;
 const r=await fetch(url,body?{method:'POST',headers,body:JSON.stringify(body)}:{cache:'no-store'});
 const out=await r.json() as Partial<WorldStatus>&{error?:unknown;patch?:boolean};
 if(!r.ok)throw new WorldError(typeof out.error==='string'?out.error.replace(/^\d{3}: /,''):'灵兽世界暂时进不去，请稍后再试',r.status);
 if(out.patch&&base&&Array.isArray(out.plots)&&out.last)return applyWorldPatch(base,out as WorldPatch);
 if(!Array.isArray(out.plots)||typeof out.balance!=='number')throw Error('没有收到完整的世界，请重试');
 return out as WorldStatus;
}
const sceneMap={w:mapSize.w,h:mapSize.h,zones,ways,sites,plots:plotSpots,marks:marks.map(m=>({id:m.id,name:m.name,zone:m.zone,x:m.x,y:m.y,shape:m.shape})),decos};
const media=(q:string)=>typeof window!=='undefined'&&typeof window.matchMedia==='function'?window.matchMedia(q):null;
/** 真正的全屏（藏起手机的时间、电量和底部按键），再尽量锁成横屏；答应锁成横屏才回 true。浏览器只在手指刚点过之后才答应，
 * 所以进来时试一次，之后在世界里点一下还会再试。iPhone 的 Safari 不让网页全屏，回 false。
 * 全屏的是整页：Chrome 不让 <dialog> 自己全屏（会报 "Dialog elements are invalid"）。整页全屏后也进了最上层，
 * 会压在先打开的世界这层上面，所以把这层关了马上再打开，放回最上面（同一刻做完，画面不闪，iframe 不重载）。 */
export function goFullscreen(world:HTMLDialogElement|null):Promise<boolean>{
 if(!world||typeof document==='undefined'||typeof window==='undefined')return Promise.resolve(false);
 const root=document.documentElement;
 const lock=()=>{const o=window.screen?.orientation as (ScreenOrientation&{lock?:(d:string)=>Promise<void>})|undefined;return typeof o?.lock==='function'?o.lock('landscape').then(()=>true,()=>false):Promise.resolve(false)};
 if(document.fullscreenElement)return lock();
 if(typeof root?.requestFullscreen!=='function')return Promise.resolve(false);
 try{return root.requestFullscreen({navigationUI:'hide'}).then(()=>{if(world.open&&typeof world.showModal==='function'){world.close();world.showModal()}return lock()},()=>false)}catch{return Promise.resolve(false)}
}

export default function PetWorld({actor,onExit,onGo}:Props){
 const who=actor??'';
 const [st,setSt]=useState<WorldStatus|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[panel,setPanel]=useState<Panel|null>(null);
 const [near,setNear]=useState<Near>(null),[zone,setZone]=useState<ZoneId|null>(null),[toast,setToast]=useState<{text:string;id:number}|null>(null),[hint,setHint]=useState<string|null>(null);
 const [intro,setIntro]=useState(()=>!!who&&!worldHintSeen(who,'intro')),[ready,setReady]=useState(false),[flat,setFlat]=useState(false),[tick,setClock]=useState(clock);
 const [portrait,setPortrait]=useState(()=>!!media('(orientation: portrait) and (pointer: coarse)')?.matches),[forced,setForced]=useState(false);
 const [skew,setSkew]=useState(0);
 const frame=useRef<HTMLIFrameElement>(null),screen=useRef<HTMLDialogElement>(null),pos=useRef<{x:number;y:number}|null>(null),dirty=useRef(false),toastId=useRef(0),sending=useRef(false),reading=useRef(false),mounted=useRef(true);
 const [goal,setGoal]=useState<Goal|null>(()=>readGoal(who));
 const [butterflies,setButterflies]=useState(()=>readSetting(who,'butterfly')==='on');
 const uncertain=useRef<{intent:string;body:Record<string,unknown>}|null>(null);
 // 服务器的钟：手机的钟加上进来时量到的差
 const now=()=>clock()+skew;
 const guide=useMemo(()=>st&&goal?worldGuide(st,goal,Math.max(st.now,tick+skew)):null,[st,goal,skew,tick]);
 const track=(g:Goal|null)=>{setGoal(g);remember(who,'goal',g??'');setPanel(null);setHint(null);setError('');setClock(clock())};
 const dye=()=>{setButterflies(!butterflies);remember(who,'butterfly',butterflies?'off':'on')};
 const post=useCallback((m:object)=>frame.current?.contentWindow?.postMessage(m,location.origin),[]);
 const take=useCallback((next:WorldStatus)=>{setSkew(next.now-clock());setClock(clock());setSt(next)},[]);
 const say=useCallback((text:string)=>{setToast({text,id:++toastId.current})},[]);

 // 进来读一次，不轮询
 const refresh=useCallback(async()=>{
  if(reading.current||sending.current)return;
  reading.current=true;setBusy(true);
  try{const state=await call();if(mounted.current){take(state);setError('')}}
  catch(e){if(mounted.current){setError((e as Error).message);say((e as Error).message)}}
  finally{reading.current=false;if(mounted.current)setBusy(false)}
 },[take,say]);
 useEffect(()=>{const t=setTimeout(()=>void refresh(),0);return()=>clearTimeout(t)},[refresh]);
 // 全屏的一层：尽量全屏并锁成横屏，不支持就跳过；离开时放开，并让灵宠园重新读一次灵兽币和丹药
 useLayoutEffect(()=>{
  mounted.current=true;
  const leaveWorldView=enterWorldView();
  const el=screen.current;el?.showModal?.();
  void goFullscreen(el ?? null);
  return()=>{
   mounted.current=false;leaveWorldView();
   try{window.screen?.orientation?.unlock?.()}catch{/* 没锁过 */}
   if(typeof document!=='undefined'&&document.fullscreenElement&&document.fullscreenElement===document.documentElement)void document.exitFullscreen().catch(()=>{});
   el?.close?.();
   if(dirty.current&&typeof window!=='undefined')window.dispatchEvent(new Event('yulin:club-stale'));
  };
 },[]);
 // 进来那一下浏览器常不给全屏（页面还在加载，不算手指点的）；按手机返回退出全屏后也一样：之后在世界里点一下就再试。
 // 3D 场景在同源的 iframe 里，摇杆和点地面的手指落在那里，所以那边也听
 useEffect(()=>{
  const el=screen.current,f=frame.current;if(!el||typeof document==='undefined'||typeof document.documentElement?.requestFullscreen!=='function')return;
  const again=()=>{if(!document.fullscreenElement)void goFullscreen(el)};
  let inner:Document|null=null;
  const hook=()=>{inner?.removeEventListener('pointerup',again,true);try{inner=f?.contentDocument??null}catch{inner=null}inner?.addEventListener('pointerup',again,true)};
  el.addEventListener('pointerup',again,true);hook();f?.addEventListener('load',hook);
  return()=>{el.removeEventListener('pointerup',again,true);f?.removeEventListener('load',hook);inner?.removeEventListener('pointerup',again,true)};
 },[flat]);
 useEffect(()=>{
  const q=media('(orientation: portrait) and (pointer: coarse)');if(!q)return;
  const on=()=>setPortrait(q.matches);q.addEventListener('change',on);return()=>q.removeEventListener('change',on);
 },[]);
 // 作物熟了、可浇水这些字按时间变：一会儿重画一次，不发请求
 useEffect(()=>{const t=setInterval(()=>setClock(clock),20000);return()=>clearInterval(t)},[]);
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
 // 仅跨过服务器给出的马德里零点时读一次。后台不唤醒，回到前台才补读；游戏中等结算。
 const playing=panel?.k==='game'&&panel.stage==='play';
 const nextDay=st?.resetAt;
 useEffect(()=>{
  if(!nextDay||playing||busy)return;
  const check=()=>{if(!document.hidden&&clock()+skew>=nextDay)void refresh()};
  const wait=nextDay-clock()-skew;
  const timer=setTimeout(check,Math.min(86400000*2,wait>0?wait+120:error?60000:50));
  document.addEventListener('visibilitychange',check);
  window.addEventListener('pageshow',check);
  window.addEventListener('online',check);
  return()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',check);window.removeEventListener('pageshow',check);window.removeEventListener('online',check)};
 },[nextDay,playing,busy,refresh,skew,error]);
 const covered=!!panel||intro||portrait&&!forced||!st;
 const glow=!!(butterflies&&st?.bag.rainbow);
 useEffect(()=>{if(ready)post({type:'pw:guide',target:guide?.stop??null,glow})},[ready,guide,glow,post]);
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
  if(busy||sending.current||reading.current)return null;
  sending.current=true;setBusy(true);setError('');
  const intent=JSON.stringify(body),repeatable=body.action!=='pet'&&body.action!=='rules';
  const cmd=uncertain.current?.intent===intent?uncertain.current.body:{...body,actor:who||undefined,...(repeatable?{requestId:crypto.randomUUID()}:{})};
  const shared=['buy','expand','deco','feed','brew','use','rules'].includes(String(body.action));
  const unknown=(e:unknown)=>!(e instanceof WorldError)||e.status>=500;
  try{
   // 网络中断、响应丢失时沿用同一编号；价格过期、限流、库存不足都不自动重发。
   let next:WorldStatus;
   try{next=await call(cmd,st??undefined)}
   catch(e){
    if(!repeatable||!unknown(e)||!mounted.current)throw e;
    next=await call(cmd,st??undefined);
   }
   uncertain.current=null;
   if(shared){
    if(!mounted.current){window.dispatchEvent(new Event('yulin:club-stale'));return null}
    dirty.current=true;
   }
   if(!mounted.current)return null;
   take(next);
   if((body.action==='feed'&&goal==='feed')||(body.action==='brew'&&goal===body.pill)){
    setGoal(null);remember(who,'goal','');
   }
   if(next.last&&!quiet){
    say(next.last.text);
    const line=next.last.affinity?`亲密 +${next.last.affinity}`:gainsText(next.last.gains);
    if(line)post({type:'pw:say',text:line,hop:true});
   }
   return next;
  }catch(e){
   uncertain.current=repeatable&&unknown(e)?{intent,body:cmd}:null;
   const message=unknown(e)?'网络中断，尚未确认结果。请重新点一次原操作核对。':(e as Error).message;
   if(mounted.current){setError(message);say(message)}
   return null;
  }finally{sending.current=false;if(mounted.current)setBusy(false)}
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
  if(t.kind==='npc')return '说话';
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
  // 山谷里的人：说什么都在场景里，不发请求
  else if(t.kind==='npc')post({type:'pw:talk',id:String(t.id)});
 };
 // 第一次走到每个地方有一句提示
 const enter=(z:ZoneId)=>{setZone(z);if(who&&!worldHintSeen(who,'zone-'+z)){rememberWorldHint(who,'zone-'+z);setHint(zones[z].hint)}};
 // 来过的人第一次看到扩大的山谷，说一声（新来的人看三页引导就够了）
 const news=()=>{if(who&&worldHintSeen(who,'intro')&&!worldHintSeen(who,'news-3')){rememberWorldHint(who,'news-3');setHint(worldNews)}};
 useEffect(()=>{acts.current={act,zone:enter,news}});
 useEffect(()=>{if(!hint)return;const t=setTimeout(()=>setHint(null),hint.length>40?16000:7000);return()=>clearTimeout(t)},[hint]);

 const settle=useRef<(score:number,ms:number,level?:DigLevel)=>void>(()=>{});
 useEffect(()=>{settle.current=(score,ms,level)=>{
  if(panel?.k!=='game'||!st)return;
  const {game,practice}=panel;
  if(practice){
   const tier=tierOf(game,score,level);
   setPanel({k:'game',game,stage:'result',practice,score,level,ev:{id:'practice',kind:'game',at:now(),score,game,tier,rewarded:false,
    text:'本局是练习，没有消耗奖励次数，成绩只在本机显示。'}});
   return;
  }
  if(panel.stage==='result'&&panel.ev)return;
  setPanel({k:'game',game,stage:'result',score,ms,level});
  void send({action:'game',game,score,ms,...(level?{level}:{})},true).then(next=>{
   if(next?.last)setPanel(current=>current?.k==='game'&&current.game===game&&current.stage==='result'?{...current,ev:next.last}:current);
  });
 }});
 const onDone=useCallback((score:number,ms:number,level?:DigLevel)=>settle.current(score,ms,level),[]);
 const close=()=>{setPanel(null);setError('')};
 if(!st)return <dialog ref={screen} className="pw" aria-label="灵兽世界" onCancel={e=>{e.preventDefault();onExit()}}>
  <div className="pw-wait">{error?<div role="alert"><p>{error}</p><button type="button" className="primary" onClick={()=>void refresh()}>重试</button></div>:<p role="status">正在走进灵兽世界…</p>}
   <button type="button" className="ghost" onClick={onExit}>返回灵宠园</button></div>
 </dialog>;

 const ask=(text:string,body:Record<string,unknown>)=>setPanel({k:'confirm',text,body});
 const aiming=guide?.stop;
 const onGoal=!!(aiming&&near&&near.kind===aiming.kind&&near.id===aiming.id);
 const label=labelOf(near);
 const ripe=st.plots.filter(p=>p&&p.ready<=now()).length;
 return <dialog ref={screen} className={'pw'+(portrait&&forced?' pw-forced':'')} aria-label="灵兽世界" onCancel={e=>{e.preventDefault();if(panel)close();else onExit()}}>
  {!flat&&<iframe ref={frame} className="pw-scene" src="/lingchong/world.html?v=20261219world5" title="灵兽世界 3D 场景"/>}
  {flat&&<FlatWorld st={st} now={now()} act={act} labelOf={labelOf}/>}

  <header className="pw-top">
   <div className="pw-where"><b>{zone?zones[zone].name:'灵兽世界'}</b><span title="囊中灵兽币">{count(st.balance)} 灵兽币</span>{ripe>0&&<em>{ripe} 块熟了</em>}{st.title&&<i>{st.title}</i>}</div>
   <nav className="pw-tools" aria-label="灵兽世界">
    {!flat&&<button type="button" className={'pw-nav-goal'+(goal?' tracked':'')} onClick={()=>setPanel({k:'guide'})}>引路</button>}
    <button type="button" onClick={()=>setPanel({k:'map',at:pos.current})}>地图</button>
    <button type="button" onClick={()=>setPanel({k:'bag'})}>背包</button>
    <button type="button" onClick={()=>setPanel({k:'rules'})}>规则</button>
    {st.canEdit&&<button type="button" onClick={()=>setPanel({k:'edit'})}>宗主</button>}
    <button type="button" className="pw-leave" onClick={onExit}>离开</button>
   </nav>
  </header>
  {!flat&&goal&&guide&&!covered&&!hint&&<aside className="pw-tracking" aria-label="当前引路目标">
   <button type="button" onClick={()=>{if(guide.ready)setPanel({k:guide.ready});else if(onGoal)act(near);else if(!guide.stop)setPanel({k:'guide'});else setPanel({k:'map',at:pos.current})}}>
    <b>{goalTitle(goal)} · {guide.label}</b><small>{onGoal?'到了，点这里互动':guide.detail}</small>
   </button>
   <button className="pw-end-route" type="button" aria-label="停止引路" onClick={()=>track(null)}>×</button>
  </aside>}
  {toast&&<p className="pw-toast" role="status" key={toast.id}>{toast.text}</p>}
  {hint&&<button type="button" className="pw-hint" onClick={()=>setHint(null)}><b>提示</b>{hint}<small>点一下收起</small></button>}
  {!flat&&<button type="button" className={'pw-act'+(near?' on':'')} disabled={!near||busy} onClick={()=>act(near)} aria-label={near?`互动：${label}`:'互动（走到东西旁边再按）'}>
   <b>{near?label:'互动'}</b><small>{near?'互动':'走近再按'}</small></button>}

  {panel&&<div className={'pw-back'+(panel.k==='game'?' pw-full':'')} role="dialog" aria-modal="true" aria-label={panelTitle(panel)}>
   <div className={'pw-card'+(panel.k==='game'&&panel.stage==='play'?' pw-wide':'')} data-panel={panel.k}>
    {panel.k!=='game'&&panel.k!=='confirm'&&<header className="pw-card-head"><h2>{panelTitle(panel)}</h2><button type="button" className="ghost" onClick={close}>关闭</button></header>}
    {error&&panel.k!=='game'&&<p className="pw-error" role="alert">{error}</p>}
    {panel.k==='bag'&&<Bag st={st} busy={busy} send={send} ask={ask} dye={dye} glow={glow} now={now()}/>}
    {panel.k==='guide'&&<GuidePicker st={st} active={goal} choose={track} now={now()}/>}
    {panel.k==='shop'&&<Shop st={st} busy={busy} send={send} ask={ask}/>}
    {panel.k==='alchemy'&&<Alchemy st={st} busy={busy} send={send} ask={ask} track={flat?undefined:track} now={now()}/>}
    {panel.k==='board'&&<Board st={st} now={now()} start={flat?undefined:()=>setPanel({k:'guide'})}/>}
    {panel.k==='feed'&&<Feed st={st} busy={busy} send={send}/>}
    {panel.k==='rules'&&<Rules rules={st.rules} rare={st.rare}/>}
    {panel.k==='edit'&&<EditRules rules={st.rules} busy={busy} onSave={async rules=>{if(await send({action:'rules',rules}))close()}}/>}
    {panel.k==='map'&&<WorldMap st={st} actor={who} at={panel.at} guide={guide} openGuide={flat?undefined:()=>setPanel({k:'guide'})}/>}
    {panel.k==='plant'&&<Plant st={st} plot={panel.plot} busy={busy} onPlant={async(crop,plots)=>{if(await send({action:'plant',plots,crop}))close()}}/>}
    {panel.k==='plot'&&<PlotInfo st={st} plot={panel.plot} now={now()}/>}
    {panel.k==='mark'&&<MarkCard st={st} id={panel.id} ev={panel.ev}/>}
    {panel.k==='gate'&&<p>{panel.id==='cave'?'洞口被大石头堵着。竹林深处的石壁上还有一个「幽洞洞口」，找到它就能进古洞。':'雾太浓，走不进去。要先拿到一张「雾谷路引」：古洞里的上古矿车里压着一张，灵泉垂钓和古洞挖宝的最高档也有小机会。'}</p>}
    {panel.k==='confirm'&&<><p className="pw-ask">{panel.text}</p>{['buy','expand','deco'].includes(String(panel.body.action))&&<p className="pw-note">囊中 {count(st.balance)} 灵兽币。</p>}
     <div className="pw-actions"><button type="button" className="primary" disabled={busy} onClick={async()=>{if(await send(panel.body))close()}}>确认</button><button type="button" className="ghost" onClick={close}>取消</button></div></>}
    {panel.k==='game'&&<GameStage game={panel.game} stage={panel.stage} first={!!who&&!worldHintSeen(who,hintOf(panel.game))} left={Math.max(0,st.rules.gamesPerDay-(st.games[panel.game]??0))} perDay={st.rules.gamesPerDay}
     score={panel.score} ev={panel.ev} practice={!!panel.practice} pending={!!st.parcels?.[panel.game]} error={error} busy={busy} onDone={onDone} onQuit={close} onBag={()=>setPanel({k:'bag'})}
     onRetry={panel.stage==='result'&&panel.ms!==undefined?()=>onDone(panel.score??0,panel.ms??0,panel.level):undefined}
     onAgain={()=>{setError('');setPanel({k:'game',game:panel.game,stage:'start'})}}
     onStart={practice=>{if(who)rememberWorldHint(who,hintOf(panel.game));setPanel({k:'game',game:panel.game,stage:'play',practice})}}/>}
   </div>
  </div>}
  {intro&&<Intro onClose={()=>{if(who){rememberWorldHint(who,'intro');rememberWorldHint(who,'news-3')}setIntro(false)}}/>}
  {portrait&&!forced&&<div className="pw-rotate" role="alertdialog" aria-modal="true" aria-label="把手机横过来">
   <span className="pw-phone" aria-hidden="true"/>
   <h2>把手机横过来</h2>
   <p>灵兽世界是横屏的。横过来就自动继续；没反应的话，先打开手机的「自动旋转」。</p>
   <div className="pw-actions"><button type="button" className="primary" onClick={()=>void goFullscreen(screen.current).then(locked=>{if(!locked)setForced(true)})}>全屏横着显示</button><button type="button" className="ghost" onClick={onExit}>返回灵宠园</button></div>
  </div>}
 </dialog>;
}

function panelTitle(p:Panel){
 return p.k==='guide'?'灵宠引路':p.k==='bag'?'背包':p.k==='shop'?'杂货铺':p.k==='alchemy'?'炼丹房':p.k==='board'?'告示板':p.k==='feed'?'喂灵宠':p.k==='rules'?'灵兽世界规则':p.k==='edit'?'宗主：灵兽世界设置':p.k==='map'?'地图':
  p.k==='plant'?'种什么':p.k==='plot'?'这块灵田':p.k==='mark'?(marks.find(m=>m.id===p.id)?.name??'地标'):p.k==='gate'?(p.id==='cave'?'古洞':'雾谷'):p.k==='game'?games[p.game].name:'确认';
}
type Send=(body:Record<string,unknown>,quiet?:boolean)=>Promise<WorldStatus|null>;
const bagOf=(st:WorldStatus,k:BagKey)=>st.bag[k]??0;
const Item=({name,n,rare}:{name:string;n:number;rare?:boolean})=><span className={'pw-item'+(rare?' rare':'')+(n?'':' none')}><b>{name}</b><i>×{n}</i></span>;

type Ask=(text:string,body:Record<string,unknown>)=>void;
type Track=(g:Goal|null)=>void;
function GuidePicker({st,active,choose,now}:{st:WorldStatus;active:Goal|null;choose:Track;now:number}){
 return <>
  <p className="pw-note">选一个目标，让灵宠带路。材料够了会自动指回炼丹房，路上随时可以改主意。</p>
  <div className="pw-goals">{goals.map(id=>{
   const g=worldGuide(st,id,now);
   return <button type="button" key={id} aria-pressed={id===active} onClick={()=>choose(id)}>
    <b>{goalTitle(id)}</b><span>{g.label}</span><small>{g.detail}</small>
   </button>;
  })}</div>
  {active&&<button type="button" className="ghost" onClick={()=>choose(null)}>停止引路</button>}
 </>;
}
function TimedPills({st,now,ask,busy}:{st:WorldStatus;now:number;ask:Ask;busy:boolean}){
 return <div className="pw-stored"><h3>储物戒 · 时效丹</h3>
  {(['regen','raid'] as const).map(k=>{
   const held=st.potions[k]??0,until=k==='regen'?st.potions.regenUntil:st.potions.raidUntil;
   const left=until-now,full=left>23*3600000;
   return <div key={k}><span><b>{pills[k].name} {held}/{st.potions.healMax}</b>
    <small>{k==='regen'?'自然回血':'首领战伤害'} ×2 · {left>0?'剩余 '+dur(left):'未生效'}</small></span>
    <button type="button" className="secondary" disabled={busy||!held||full} onClick={()=>ask(`从储物戒服用一颗${pills[k].name}？不花灵兽币，${k==='regen'?'背包灵宠自然回血':'首领战伤害'} ×2，${left>0?'往后再接 1 小时':'生效 1 小时'}。`,{action:'use',pill:k})}>{full?'时长已满':held?'服用一颗':'暂无库存'}</button>
   </div>;
  })}
 </div>;
}
function Parcels({st,busy,ask,send}:{st:WorldStatus;busy:boolean;ask:Ask;send:Send}){
 return <>{gameIds.map(game=>{
  const parcel=st.parcels?.[game];if(!parcel)return null;
  const items=Object.entries(parcel.items) as [BagKey,number][];
  const remaining=Object.fromEntries(items.filter(([k,n])=>n+bagOf(st,k)>bagCap).map(([k,n])=>[k,n+bagOf(st,k)-bagCap]));
  const body={action:'claim',game,parcel:parcel.id};
  return <section className="pw-parcel" key={game}>
   <b>{games[game].name} · 暂存</b><span>{gainsText(parcel.items)}</span>
   <div className="pw-actions"><button type="button" className="primary" disabled={busy||items.every(([k])=>bagOf(st,k)>=bagCap)} onClick={()=>void send(body)}>领取能放下的</button>
    {!!Object.keys(remaining).length&&<button type="button" className="ghost" disabled={busy} onClick={()=>ask(`放得下的会收进背包。确认放弃剩余的 ${gainsText(remaining)}？放弃后无法取回。`,{...body,release:true})}>处理满出的部分</button>}</div>
  </section>;
 })}</>;
}

/** 背包里可以处理暂存、服用储物戒里的丹药。七彩蝶粉只解锁本机外观。 */
function Bag({st,busy,ask,send,glow,dye,now}:{st:WorldStatus;busy:boolean;ask:Ask;send:Send;glow:boolean;dye:()=>void;now:number}){
 const [tab,setTab]=useState<'bag'|'marks'|'log'>('bag');
 return <>
  <div className="pw-tabs" role="tablist">{([['bag','背包'],['marks',`探索图录 ${st.marks.length}/${marks.length}`],['log','记录']] as const).map(([k,name])=><button type="button" role="tab" key={k} aria-selected={tab===k} onClick={()=>setTab(k)}>{name}</button>)}</div>
  {tab==='bag'&&<>
   <Parcels st={st} busy={busy} ask={ask} send={send}/>
   <TimedPills st={st} busy={busy} now={now} ask={ask}/>
   {!!st.bag.rainbow&&<button type="button" className="secondary pw-glow" aria-pressed={glow} onClick={dye}>{glow?'收起':'开启'}蝶光伴行 · 不消耗七彩蝶粉</button>}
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

/** 在已有的余量中批量炼制。一次确认扣一批材料，五种都先入储物戒。 */
function Alchemy({st,busy,send,ask,track,now}:{st:WorldStatus;busy:boolean;send:Send;ask:Ask;track?:Track;now:number}){
 const [amounts,setAmounts]=useState<Partial<Record<PillId,number>>>({});
 const p=st.potions;
 return <>
  <p className="pw-note">五种丹都能批炼入戒。回元丹、伏魔丹要服用后才生效。周一零点重置次数，剩余 {dur(st.weekResetAt-now)}。</p>
  <ul className="pw-pills">{pillIds.map(k=>{
   const info=pills[k],left=Math.max(0,st.rules.brew[k]-st.brewed[k]),room=roomFor(st,k),limit=batchLimit(st,k);
   const stock=p[k]??0,max=stock+room;
   const n=Math.max(1,Math.min(limit,amounts[k]??1)),ingredients=Object.entries(info.recipe) as [BagKey,number][];
   const change=(value:number)=>setAmounts(old=>({...old,[k]:Math.max(1,Math.min(limit,value))}));
   const brew=()=>{
    if(n===1){void send({action:'brew',pill:k,count:1});return}
    const cost=ingredients.map(([i,num])=>itemName(i)+' ×'+num*n).join('、');
    ask(`消耗${cost}，炼 ${n} 颗${info.name}存入储物戒？这周还可炼 ${left-n} 颗。`,{action:'brew',pill:k,count:n});
   };
   return <li key={k}><div><b>{info.name}</b><small>{info.use}</small>
    <p className="pw-recipe">{ingredients.map(([i,num])=><span key={i} className={bagOf(st,i)<num*n?'lack':''}>{itemName(i)} {bagOf(st,i)}/{num*n}</span>)}</p>
    <small>本周剩 {left} 颗 · 储物戒 {stock}/{max}</small></div>
    <div className="pw-brew-controls">
     {limit>1&&<div className="pw-stepper"><button type="button" aria-label={'少炼一颗'+info.name} disabled={busy||n===1} onClick={()=>change(n-1)}>−</button>
      <b>{n}</b><button type="button" aria-label={'多炼一颗'+info.name} disabled={busy||n>=limit} onClick={()=>change(n+1)}>＋</button>
      <button type="button" aria-label={'炼制上限'+info.name} disabled={busy||n===limit} onClick={()=>change(limit)}>最多</button></div>}
     {track&&room>0&&left>0&&!limit?<button type="button" className="secondary" disabled={busy} onClick={()=>track(k)}>去找材料</button>:
      <button type="button" className="primary" disabled={busy||!limit} onClick={brew}>{!left?'这周炼完了':!room?'储物戒已满':!limit?'材料不够':n===1?`炼一颗${info.name}`:`炼 ${n} 颗入戒`}</button>}
    </div>
   </li>;
  })}</ul>
  <TimedPills st={st} now={now} ask={ask} busy={busy}/>
 </>;
}

/** 告示板：今天的采集点有几个、小游戏还剩几次有奖励 */
function Board({st,now,start}:{st:WorldStatus;now:number;start?:()=>void}){
 const left=st.forage.filter(f=>!f.taken),byZone=zoneIds.map(z=>[z,left.filter(f=>f.zone===z).length] as const).filter(([,n])=>n>0);
 return <>
  <h3>今天的采集点</h3>
  <p>{left.length?<>还有 <b>{left.length}</b> 个没采：{byZone.map(([z,n])=>`${zones[z].name} ${n} 个`).join('、')}。</>:'今天的采集点都采完了。'}{!st.zones.includes('mist')&&' 雾谷里每天还有 2 个更好的，要先拿到雾谷路引。'}</p>
  <h3>小游戏</h3>
  <ul className="pw-board">{gameIds.map(g=><li key={g}><b>{games[g].name}</b><span>{zones[games[g].zone].name}</span><i>{st.parcels?.[g]?'背包有暂存，先去领':g==='dig'&&!st.zones.includes('cave')?'还没找到洞口':`今天还有 ${Math.max(0,st.rules.gamesPerDay-(st.games[g]??0))} 次有奖励`}</i></li>)}</ul>
  {start&&<button type="button" className="secondary" onClick={start}>选个目标，让灵宠带路</button>}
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
  <p className="pw-note">{pet.name}今天吃了 {pet.fed}/{limit} 个灵田果。自己五行的果子亲密 ×{favourite}，达到上限后保留多余的果子。{pet.capped&&' 它已到普通培养上限 Lv.25，再喂不加亲密。'}</p>
  <ul className="pw-feed">{fruits.map(c=>{const have=bagOf(st,c),each=fruitAffinity(c,pet.elements),fav=each>crops[c].affinity!,useful=feedLimit(st,c);
   return <li key={c} className={fav?'fav':''}><b>{crops[c].name}</b><small>{crops[c].element?crops[c].element+'系':'不分五行'} · 亲密 +{each}{fav&&' · 爱吃'}</small><i>有 {have}</i>
    <button type="button" className="primary" disabled={busy||!have||left<1||pet.capped} onClick={()=>void send({action:'feed',petId:pet.id,crop:c,count:1})}>喂 1 个</button>
    {/* 一次喂够：一个请求顶好几次，宗门主数据只写一回 */}
    {useful>1&&!pet.capped&&<button type="button" className="secondary" disabled={busy} onClick={()=>void send({action:'feed',petId:pet.id,crop:c,count:useful})}>喂 {useful} 个</button>}</li>})}</ul>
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
function WorldMap({st,actor,at,guide,openGuide}:{st:WorldStatus;actor:string;at:{x:number;y:number}|null;guide:Guide|null;openGuide?:()=>void}){
 const [fog]=useState(()=>{try{const raw=atob(localStorage.getItem('yulin-world-fog-3:'+actor)??'');return raw.length===mapSize.w*mapSize.h/8?raw:''}catch{return ''}});
 const seenAt=(x:number,y:number)=>{const i=y*mapSize.w+x;return !!fog&&(fog.charCodeAt(i>>3)>>(i&7)&1)===1};
 const grey:ReactNode[]=[];
 for(let y=0;y<mapSize.h;y++)for(let x=0;x<mapSize.w;){if(seenAt(x,y)){x++;continue}let e=x;while(e<mapSize.w&&!seenAt(e,y))e++;grey.push(<rect key={x+'-'+y} x={x} y={y} width={e-x} height={1.02}/>);x=e}
 const tint:Record<ZoneId,string>={village:'#d3c5a0',farm:'#a9c07c',spring:'#8fcfc0',bamboo:'#7fae76',flower:'#e6c3d8',cave:'#8f8c86',mist:'#aebcc2',creek:'#9fd0b8',peak:'#d6d3c2',ruins:'#c2b894',grove:'#6fb08c',maple:'#e0a37c',lake:'#9fd6dc',frost:'#e6eef4'};
 return <>
  <svg className="pw-map" viewBox={`0 0 ${mapSize.w} ${mapSize.h}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label="灵兽世界地图">
   <rect width={mapSize.w} height={mapSize.h} fill="#6b9764"/>
   {ways.map((w,i)=>(!w.need||st.zones.includes(w.need))&&<rect key={'w'+i} x={w.x0} y={w.y0} width={w.x1-w.x0} height={w.y1-w.y0} fill="#cdbf98"/>)}
   {zoneIds.map(z=><rect key={z} x={zones[z].x0} y={zones[z].y0} width={zones[z].x1-zones[z].x0} height={zones[z].y1-zones[z].y0} rx={1} fill={tint[z]}/>)}
   <path d="M71 7 L75.6 10 L81.5 12.5 L87.5 12.8 L93 14.8" stroke="#7fd0e0" strokeWidth={1.1} fill="none" strokeLinecap="round"/><circle cx={71} cy={7} r={2.2} fill="#7fd0e0"/><circle cx={32} cy={5.6} r={2.6} fill="#7fd0e0"/><ellipse cx={49} cy={70.8} rx={8.4} ry={4.4} fill="#7fd0e0"/>
   {plotSpots.slice(0,st.plots.length).map((p,i)=><rect key={i} x={p.x-.8} y={p.y-.9} width={1.6} height={1.8} fill={st.plots[i]?'#4f8f55':'#6e5236'}/>)}
   {marks.filter(m=>st.marks.includes(m.id)).map(m=><circle key={m.id} cx={m.x} cy={m.y} r={.6} fill="#d9a63c"/>)}
   {st.forage.filter(f=>!f.taken).map(f=><circle key={f.id} cx={f.x} cy={f.y} r={.55} fill="#2fd0a0" stroke="#fff" strokeWidth={.15}/>)}
   <g className="pw-map-fog">{grey}</g>
   {zoneIds.map(z=>{
    const a=zones[z],x=(a.x0+a.x1)/2,y=(a.y0+a.y1)/2;
    const overlap=[at,guide?.stop].some(p=>p&&Math.abs(p.x-x)<5.5&&Math.abs(p.y-y)<2.36);
    return <text key={z} x={x} y={overlap?a.y0+2:y+.7} textAnchor="middle">{a.locked&&!st.zones.includes(z as 'cave'|'mist')?'？':a.name}</text>;
   })}
   {guide?.stop&&<g className="pw-spot"><circle cx={guide.stop.x} cy={guide.stop.y} r={1.44} stroke="#813e16" strokeWidth={.24} fill="#ffda68"/><circle cx={guide.stop.x} cy={guide.stop.y} r={.49} fill="#803019"/></g>}
   {at&&<circle cx={at.x} cy={at.y} r={.9} fill="#e2553a" stroke="#fff" strokeWidth={.25}/>}
  </svg>
  {openGuide&&<div className="pw-map-guide"><span>{guide?<><b>{guide.label}</b> · {guide.detail}</>:'选一个目标，让灵宠带路。'}</span><button type="button" className="secondary" onClick={openGuide}>{guide?'换个目标':'灵宠引路'}</button></div>}
  <p className="pw-note">红点是你，金环是目标，绿点是今天还没采的采集点，金点是找到的地标。灰的是还没去过的地方，只记在这台设备上。</p>
 </>;
}

function Rules({rules,rare}:{rules:WorldRules;rare?:WorldStatus['rare']}){
 return <div className="pw-rules">
  <h3>灵宠引路</h3>
  <p>在地图上选目标，跟随金色指引走，找到目标后按互动。七彩蝶粉可在背包开启蝶光伴行，只改变外观。</p>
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
  <ul><li>走到跟着你的灵宠身边按「互动」。自己五行的果子亲密 ×{favourite}（双系看任一系，雪按水算，圣灵和全系都算），同心果不分五行。</li>
   <li>每只灵宠每天最多吃 {rules.fedPerDay} 个灵田果（同心果也算），和摸摸、喂灵果、蟠桃分开计；照样受 Lv.25 的普通培养上限。</li></ul>
  <h3>炼丹房</h3>
  <ul>{pillIds.map(k=><li key={k}><b>{pills[k].name}</b>：{(Object.entries(pills[k].recipe) as [string,number][]).map(([i,n])=>`${itemName(i)} ×${n}`).join(' + ')}；每周最多 {rules.brew[k]} 颗。{pills[k].use}。</li>)}
   <li>每周按马德里时间周一零点重置。五种丹都可批炼，放入储物戒后按需服用，存满了不能炼。</li></ul>
  <h3>小游戏</h3>
  <ul>{gameIds.map(g=><li key={g}><b>{games[g].name}</b>（{zones[games[g].zone].name}）：{games[g].how}</li>)}
   <li>古洞挖宝有三种洞：{digLevelIds.map(id=>`${digLevels[id].name} ${digLevels[id].cols}×${digLevels[id].rows}、${digLevels[id].traps} 处塌方`).join('；')}。洞越深奖励越好，最高档要在深洞或秘洞里才拿得到。</li>
   <li>每个小游戏每天前 {rules.gamesPerDay} 次有奖励，正式局未达第一档也会扣一次。练习不扣次数，不上传成绩。满出的奖品会暂存到背包，每种游戏可暂存一份，领取后再打正式局。</li>
   <li>稀有的东西每周从小游戏和采集点最多拿这么多（马德里时间周一零点重置）：{rareKeys.map(k=>`${itemName(k)} ${rare?.[k]??0}/${rareCaps[k].cap}`).join('、')}。到了上限，再抽到的会换成普通的{rareKeys.map(k=>itemName(rareCaps[k].instead)).filter((v,i,a)=>a.indexOf(v)===i).join('、')}。地标的一次性奖励不算在里面。</li></ul>
  <h3>探索</h3>
  <ul><li>一共 {marks.length} 处地标，第一次找到有一次性奖励，记进背包里的「探索图录」；全部找到得称号「{explorerTitle}」（只是名字）。</li>
   <li>古洞要先在竹林深处找到洞口；雾谷要一张雾谷路引（古洞里能找到，灵泉垂钓和古洞挖宝的最高档也有小机会）。</li>
   <li>每天马德里时间零点换一批采集点，全世界 {foragePerDay} 个，雾谷那 2 个最好；每个点每天采一次。背包放不下的采集物会留在原处，到当天结束前都能取回。</li></ul>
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
  {title:'小游戏和探索',text:'灵泉垂钓、竹林采药、花海捕灵蝶、古洞挖宝、镜湖踏波、雪岭观星，每个每天前几次有奖励，也可以先练一局。没去过的地方是灰的，走过就亮；每个地方都藏着地标，每天还有一批采集点。'},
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
