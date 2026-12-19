'use client';
import {petSpeedLabel} from '../lib/domain/pet-speed';
import {SpeedHelp} from './pet-speed';
import {Fragment,useEffect,useRef,useState,type ReactNode} from 'react';
import {empoweredMoon,moonHint,moonStatus} from '../lib/domain/pet-moon-phase';
import {snowHint,snowStatus} from '../lib/domain/pet-snowdeer';
import {worryHint,worryStatus} from '../lib/domain/pet-feifei';
import {xiongshuiHint,xiongshuiStatus} from '../lib/domain/pet-xiongshui';
import {wardStatus} from '../lib/domain/pet-shanhai-ward';
import {mythHint,mythStatus} from '../lib/domain/pet-myths';
import {isCrystalLion,petStageNames} from '../lib/domain/pet-catalog';
import {battleInfo as petInfo,lionDualSince} from '../lib/domain/pet-trial';
import {plateHint} from './pet-plates';
import {moveElementSince,strikeElements,plateName,baizeBook,atlasWard,breaksAtlas,bookFull,baizeIgnoresElementWeakness,battleElementLabel,movesOf,skillDamageFactor,skillLevelOf} from '../lib/domain/pet-battle-rules';
import {lion} from '../lib/domain/pet-crystallion';
import {pearlAt,pearlLow,canReply,pearlStatus} from '../lib/domain/pet-pearlcat';
import {darkHint,mirrorStatus} from '../lib/domain/pet-darkfox';
import {scrollStatus} from '../lib/domain/pet-practice-books';
import {duelBattleElement,readySkills,type DuelFighter,type DuelMove,type DuelState} from '../lib/domain/pet-duel-rules';
import {stanceBonus,stanceCounter,stanceName,stanceOf,stanceSince} from '../lib/domain/pet-stances';
import type {ScrollSide} from '../lib/domain/pet-practice-books';

/** 三势（v67）：秘术标上势，眼下能势克就提示。首领战不判定。 */
const stanceHint=(foe:ScrollSide,id:string,st:Pick<DuelState,'bv'|'raid'>)=>{const c=stanceCounter(id,foe,st.bv,st.raid);return c?`势克 ×${stanceBonus}（${stanceName[c]}克${stanceName[c==='gang'?'qiao':c==='qiao'?'shou':'gang']}）`:''};
const stanceTag=(id:string,st:Pick<DuelState,'bv'|'raid'>)=>st.bv>=stanceSince&&!st.raid&&stanceOf(id)?' · '+stanceName[stanceOf(id)!]+'势':'';
import {duelEndText} from '../lib/client/pet-duel';
import {holdReplayOpen} from '../lib/client/pet-news';
import {teamReturn} from '../lib/client/pet-battle-share';
import {useDialogHistory} from '../lib/client/club-navigation-react';
import {PetMark} from './pet-mark';
import {BattleSpeed,DuelStage} from './pet-duel-stage';
import './pet-duel.css';
import {DuelLog,LogToggle} from './pet-duel-log';
import {FieldLean} from './pet-field';
import {combatElements} from '../lib/domain/pet-battle-rules';

/** 灵宠约战的对战房间 (docs/PET_DUEL.md, lib/pet-duel-room.ts): get a ticket, join the room by WebSocket, then pick the pets,
 * take turns and see how it ends. The room decides everything; this only shows what it sends and passes on the choices. */
type RoomView={t:'room';you:0|1;/** 灵宠大赛：观战的人 */watch?:boolean;/** 灵宠大赛的一局 */cup?:boolean;phase:'waiting'|'picking'|'fighting'|'over';size:number;names:[string,string];present:[boolean,boolean];
 absent:[number|null,number|null];deadline:number|null;roster:DuelFighter[];picked:[boolean,boolean];duel?:DuelState;settled:boolean;coins:number;note:string|null;now:number};
type Pet=DuelState['sides'][number]['pets'][number];
const label=(kind:string)=>petInfo(kind)?.label??'灵宠';
/** The room of a 自己出招 斗法 is named `battle:<id>` (lib/pet-duel-room.ts). */
export const battlePrefix='battle:';
/** 灵宠大赛的一局在页面上叫 `cup:<比赛>:<第几局>`（lib/domain/pet-cup.ts），票从 /api/pet-cup 拿。 */
export const cupPrefix='cup:';
const cupGame=(id:string)=>{const [matchId,n]=id.slice(cupPrefix.length).split(':');return {matchId,n:Number(n)}};
const roundsLeft=(st:DuelState)=>{const c=st.cup;if(!c)return null;const round=Math.min(st.sides[0].moves,st.sides[1].moves)+1;return c.every-(round-1)%c.every};

export default function PetDuelRoomDialog({duelId,onClose,onDone}:{duelId:string;onClose:()=>void;onDone:()=>void}){
 // 自己出招的斗法 (2026-12-13): the same room, only the attacker in it, the other side moving by itself
 const battle=duelId.startsWith(battlePrefix),cup=duelId.startsWith(cupPrefix);
 const [view,setView]=useState<RoomView|null>(null),[error,setError]=useState(''),[lost,setLost]=useState(false),[order,setOrder]=useState<string[]>([]);
 const [skew,setSkew]=useState(0),[now,setNow]=useState(()=>Date.now());
 const socket=useRef<WebSocket|null>(null),over=useRef(false),done=useRef(false);
 // 等人时允许直接返回约场，交手中须走“离开”的二次确认，不能被手机返回键静默断线。
 // 结果回执抵达前也保留连接。只拦系统返回，不更改倒计时、超时判定或显式退出。
 useDialogHistory(!!view&&view.phase!=='waiting'&&(view.phase!=='over'||!view.settled),undefined,true);
 useEffect(()=>holdReplayOpen(),[]);
 useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),250);return ()=>clearInterval(id)},[]);
 useEffect(()=>{
  let stop=false,tries=0,ping:ReturnType<typeof setInterval>|undefined,url='';
  const connect=async()=>{
   try{
    if(!url){
     const r=await fetch(cup?'/api/pet-cup':'/api/pet-duel',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(cup?cupGame(duelId):battle?{battleId:duelId.slice(battlePrefix.length)}:{duelId}),credentials:'same-origin'});
     const body=await r.json().catch(()=>({})) as {url?:string;error?:string};
     if(!r.ok||!body.url)throw new Error(body.error||'进不了对战房间');
     url=body.url;
    }
    if(stop)return;
    const ws=new WebSocket(location.origin.replace(/^http/,'ws')+url);socket.current=ws;
    ws.onopen=()=>{tries=0;setLost(false);ping=setInterval(()=>{try{ws.send('ping')}catch{/* closing */}},10000)};
    ws.onmessage=e=>{if(e.data==='pong')return;try{const m=JSON.parse(e.data);
     if(m.t==='room'){setView(m);setSkew(m.now-Date.now());if(m.phase==='over')over.current=true;if(m.settled&&!done.current){done.current=true;onDone()}}
     else if(m.t==='error')setError(m.message)}catch{/* ignore */}};
    ws.onclose=()=>{clearInterval(ping);if(stop||over.current)return;setLost(true);if(tries++<8)setTimeout(()=>void connect(),1000*Math.min(tries,3))};
   }catch(e){if(!stop)setError(e instanceof Error?e.message:'进不了对战房间')}
  };
  void connect();
  return ()=>{stop=true;clearInterval(ping);socket.current?.close()};
 },[duelId,onDone,battle,cup]);
 const send=(m:unknown)=>{setError('');try{socket.current?.send(JSON.stringify(m))}catch{setError('连接断了，正在重连')}};
 const left=view?.deadline?Math.max(0,Math.ceil((view.deadline-(now+skew))/1000)):null;
 const close=()=>{if(view&&!view.watch&&view.phase!=='over'&&view.phase!=='waiting'&&!confirm(view.cup?'现在离开，轮到你时房间会马上替你出招，可以随时回来接着打。确定离开？':battle?'现在离开，20 秒内不回来，剩下的由灵宠自动打完。确定离开？':'现在离开，20 秒内不回来就算认输。确定离开？'))return;onClose()};
 return <div className="pb-replay pd-room" role="dialog" aria-modal="true" aria-label={cup?'灵宠大赛':battle?'自己出招的斗法':'灵宠约战'}>
  <div className="pb-replay-box pd-box">
   <div className="pd-top"><b>{cup?(view?.watch?'灵宠大赛 · 观战':'灵宠大赛'):battle?'自己出招':'灵宠约战'}{view?` · ${view.names[0]} 对 ${view.names[1]}${battle&&view.size<2?'':` · ${view.size} 只`}`:''}</b><button type="button" className="ghost" onClick={close}>离开</button></div>
   {lost&&<p className="pet-note pb-why">连接断了，正在重连……</p>}
   {error&&<p className="pet-note pb-why" role="alert">{error}</p>}
   {!view?<p className="pet-note">正在进入房间……</p>:
    view.phase==='waiting'?<Waiting view={view}/>:
    view.phase==='picking'?<Picking view={view} order={order} setOrder={setOrder} left={left} send={send}/>:
    view.duel?<Fight view={view} left={left} send={send} onClose={onClose} battle={battle}/>:<p className="pet-note">{view.note??'约战已经结束。'}</p>}
  </div>
 </div>;
}

function Waiting({view}:{view:RoomView}){
 const other=view.names[1-view.you];
 return <div className="pd-wait"><p>{view.present[1-view.you]?`${other}已经在房间里了，马上开始。`:`等${other}进入房间……`}</p>
  <p className="pet-note">两边都到齐了就开始选灵宠。5 分钟内对方没进来，这场约战自动取消，不算出征。</p></div>;
}

function Picking({view,order,setOrder,left,send}:{view:RoomView;order:string[];setOrder:(f:(x:string[])=>string[])=>void;left:number|null;send:(m:unknown)=>void}){
 const mine=view.picked[view.you];
 if(mine)return <p className="pd-wait">已经选好了，等{view.names[1-view.you]}选……{left!==null&&` ${left} 秒`}</p>;
 const toggle=(id:string)=>setOrder(x=>x.includes(id)?x.filter(y=>y!==id):x.length<view.size?[...x,id]:x);
 return <div className="pd-pick">
  <p><b>选 {view.size} 只出战</b>，按点的顺序上场，第一只先上。<span className="pd-clock">{left??''} 秒</span></p>
  <SpeedHelp/>
  <ul className="pd-roster">{view.roster.map(p=>{const at=order.indexOf(p.petId);return <li key={p.petId}><button type="button" className={at>=0?'primary':'ghost'} onClick={()=>toggle(p.petId)} aria-pressed={at>=0}>
   <PetMark kind={p.kind} stage={p.stage} size="ring"/><span><b>{at>=0?`${at+1}. `:''}{p.name||label(p.kind)}</b><small>{label(p.kind)} · {battleElementLabel(p.kind)} · {petStageNames[p.stage]} Lv.{p.level} · 气血 {p.hp}/{p.max} · {petSpeedLabel(p)}</small></span></button></li>})}</ul>
  <button type="button" className="primary" disabled={order.length!==view.size} onClick={()=>send({t:'pick',pets:order})}>就这 {view.size} 只</button>
  <p className="pet-note">20 秒内没选好，就按亲密从高到低自动上场。</p>
 </div>;
}

const marks=(p:Pet,bv:number)=>[p.plate?plateName[p.plate]:'',p.plateReady?'破障就绪':'',p.myth?mythStatus(p):'',wardStatus(p),scrollStatus(p),mirrorStatus(p),worryStatus(p),snowStatus(p),xiongshuiStatus(p),moonStatus(p),p.insight!==undefined?'白泽图 '+p.insight+'/'+baizeBook.max+(atlasWard(p,bv)?' · 减伤 '+Math.round(atlasWard(p,bv)*100)+'%':''):'',canReply(p,bv)?'珠影回爪 40%':'',pearlStatus(p),p.crystal==='core'?'晶核点亮':p.crystal?'晶翼·首段减伤 '+lion.wall*100+'%':'',p.guard?'护体':p.pearlWall?'抱珠减伤 '+pearlAt(bv).wall*100+'%':p.tiger==='guard'?'虎踞减伤 20%':'',p.armor?'防御↑':'',p.weak?'攻击↓':'',p.arceusRegenTurns?'自我再生 · 攻击提高，余 '+p.arceusRegenTurns+' 次':'',p.burn?(p.burnBy==='coil'?'中毒':'灼烧'):'',p.stunned?'麻痹':'',p.charm?'魅惑':'',p.dodge?'闪避':'',p.tiger?'首个命中段 ×1.5':p.charged?'蓄力':'',p.foiled?'被骗':''].filter(Boolean);
/** Under the stage: each side's team (the one on the ring larger, fallen ones greyed), its five element and what is on it now (each as a small tag). */
function Side({pets,active,mine,owner,bv}:{bv:number;pets:Pet[];active:number;mine:boolean;owner:string}){
 const p=pets[active],m=marks(p,bv);
 return <div className={'pd-side'+(mine?' mine':'')}>
  <div className="pd-bench">{pets.map((x,k)=><span key={k} className={(k===active?'on ':'')+(x.hp<=0?'down':'')} title={`${x.name||label(x.f.kind)} ${x.hp}/${x.f.max}`}><PetMark kind={x.f.kind} stage={x.f.stage} size="name"/></span>)}</div>
  <small>{mine?'你':owner} · {label(p.f.kind)} · {p.plate?p.plate+"系":battleElementLabel(p.f.kind,bv,p.f.practiceMyth)}{m.length?' · ':''}{m.map((x,k)=><Fragment key={k}>{k?' ':''}<i>{x}</i></Fragment>)}</small></div>;
}

type PracticeControls={auto:boolean;ready:()=>void;started:boolean;toggle:()=>void;advance:()=>void;finish:()=>void;again:ReactNode};
type FightProps={
 view:Pick<RoomView,'duel'|'you'|'names'|'absent'|'settled'|'coins'>&Partial<Pick<RoomView,'watch'|'cup'>>;
 left:number|null;send:(m:{t:'move';move:DuelMove}|{t:'forfeit'})=>void;onClose:()=>void;
 battle?:boolean;practice?:PracticeControls;
};
/** 练习只复用对战面板，房间连接、倒计时和结算仍由正式房间管理。 */
/** 每一招的属性和对眼前这只的克制（v52 起按招式算，阿尔宙斯全系和石板也算）。 */
function moveTag(me:Parameters<typeof duelBattleElement>[0],foe:Parameters<typeof duelBattleElement>[1],id:Parameters<typeof strikeElements>[1],v:number,field?:Parameters<typeof duelBattleElement>[4]){
 const xs=strikeElements(me,id,v),e=xs.length>1?'全':xs[0],k=duelBattleElement(me,foe,v,{id},v>=lionDualSince&&(isCrystalLion(me.f.kind)||isCrystalLion(foe.f.kind))?field:undefined);
 return (e?e+'系':'无属性')+(k>1?` · 克制 ×${Number(k.toFixed(3))}`:k<1?baizeIgnoresElementWeakness(me.f,v)?' · 洞悉万物不减':` · 被克 ×${Number(k.toFixed(3))}`:'');
}
export function Fight({view,left,send,onClose,battle=false,practice}:FightProps){
 // 战斗界面只留战斗（宗主 2026-12-16）：舞台、双方状态、出招；对战记录打完再看，招式长说明点「招式详情」展开
 const [playing,setPlaying]=useState(false),[speed,setSpeed]=useState(1),[detail,setDetail]=useState(false),[logOpen,setLogOpen]=useState(false);
 const st=view.duel!,you=view.you,them=(1-you) as 0|1,mine=st.sides[you],theirs=st.sides[them];
 const me=mine.pets[mine.active],foe=theirs.pets[theirs.active];
 const watch=!!view.watch,waiting=st.end?undefined:st.replace??st.turn,myTurn=!watch&&waiting===you,choosing=!watch&&st.replace===you,shift=roundsLeft(st);
 // its own moves at their levels, then the 秘术 it carries (docs/PET_SKILLS.md)
 // 携带的技能；四个都在冷却时（v25 起普攻可以不带），本能的普通攻击也列出来（readySkills）
 const carried=movesOf(me.f,st.bv).filter(s=>s.id!=='rebirth'),edge=duelBattleElement(me,foe,st.bv),skills=[...carried,...readySkills(st,you).filter(s=>!carried.some(c=>c.id===s.id))];
 const move=(m:DuelMove)=>send({t:'move',move:m});
 const away=view.absent[them]!==null;
 const next=practice?.auto&&practice.started?practice.advance:undefined;
 useEffect(()=>{
  if(!next||playing||!myTurn)return;
  const timer=setTimeout(next,250);
  return ()=>clearTimeout(timer);
 },[next,playing,myTurn,st]);
 const picking=!practice?.auto&&myTurn&&!choosing&&!playing;
 return <div className="pd-fight">
  <DuelStage st={st} you={you} names={view.names} onPlaying={setPlaying} onReady={practice?.ready} speed={speed}/>
  <div className="pd-command-panel">
  <div className="pd-sides"><Side bv={st.bv} pets={mine.pets} active={mine.active} mine={!watch} owner={view.names[you]}/><Side bv={st.bv} pets={theirs.pets} active={theirs.active} mine={false} owner={view.names[them]}/></div>
  {shift!==null&&!st.end&&<p className="pet-note pd-cup-field">大赛场地每 {st.cup!.every} 回合换一块：{shift===1?'下一回合就换':`还有 ${shift} 回合换场地`}</p>}
  {st.end&&playing?<p className="pd-turn">胜负揭晓中……</p>:st.end?<div className={'pd-result '+(watch||st.end.winner===you?'win':'lose')}><b>{watch?`${view.names[st.end.winner]}赢了这一局`:st.end.winner===you?'你赢了！':'你输了。'}</b>
    <span>{duelEndText[st.end.reason]}{view.settled&&view.coins&&st.end.winner===you?`，得 ${view.coins} 灵兽币`:''}{view.cup?'。':view.settled&&st.end.winner===you?battle?'。'+teamReturn(mine.pets.map(x=>x.f),theirs.pets.map(x=>x.f),st.bv):'。没倒下的灵宠回复上限 50% 的气血':''}</span>
    {practice?<><small>仅供练习，不计战绩和奖励</small><div className="pet-actions">
     {practice.again}
     <button type="button" className="ghost" onClick={onClose}>调整阵容</button>
    </div></>:<>{!view.settled&&<small>正在记录结果……</small>}<button type="button" className="primary" onClick={onClose}>关闭</button></>}
    {st.steps.length>0&&<LogToggle open={logOpen} toggle={()=>setLogOpen(!logOpen)}/>}</div>
  :<>
   <p className={'pd-turn'+(myTurn?' mine':'')}>{watch?`观战中：等${view.names[waiting??0]}出招`:practice?.auto?'双方自动出招中':practice&&playing?'招式施展中…':choosing?'你的灵宠倒下了，选下一只上场':myTurn?<>轮到你出招{battle&&<small>（到时间没选就自动帮你出）</small>}</>:`等${view.names[them]}出招`}{!practice&&<span className={'pd-clock'+(myTurn&&left!==null&&left<=5?' hurry':'')}>{left??''} 秒</span>}
    {away&&!watch&&<em>{view.cup?`${view.names[them]}不在房间，轮到对方时会自动出招`:`${view.names[them]}离开了房间，20 秒内不回来就算认输`}</em>}</p>
   {picking&&<div className="pd-moves" data-detail={detail?'':undefined}>
    <small className={st.bv>=moveElementSince?'pd-rule':undefined}>{st.bv>=moveElementSince?'克制按每一招的属性算，普通攻击和通用秘术无属性':edge>1?'你克制对方，伤害 ×'+Number(edge.toFixed(3)):edge<1?baizeIgnoresElementWeakness(me.f,st.bv)?'洞悉万物 · 无视克制减伤':'你被对方克制，伤害 ×'+Number(edge.toFixed(3)):'五行无克'}</small>
    {skills.map(s=>{const cd=me.cd[s.id]??0,boosted=!cd&&empoweredMoon(me,s.id),hint=cd?'':[s.id==='lionBreak'&&me.crystal==='core'?(me.charged?'晶核与蓄力取高':'亮核 · 本次 ×'+Number((lion.lit*skillDamageFactor(skillLevelOf(me.f,s.id,st.bv),st.bv,me.f.kind)).toFixed(5))):'',s.id==='pearlTide'&&pearlLow(me)&&!me.f.sheet?.pearlTide?.replace&&me.f.sheet?.pearlTide?.power===undefined?'半血强化 · 基础 ×'+pearlAt(st.bv).low.toFixed(2):'',plateHint(me,foe,s.id,st.bv),mythHint(me,foe,s),worryHint(me,foe,s.id),snowHint(me,foe,s.id),xiongshuiHint(me,foe,s.id),darkHint(me,foe,s.id),stanceHint(foe,s.id,st),moonHint(me,s.id,boosted?skillDamageFactor(skillLevelOf(me.f,s.id,st.bv),st.bv,me.f.kind):1)].filter(Boolean).join(' · ');
     const tag=st.bv>=moveElementSince?moveTag(me,foe,s.id,st.bv,st.field):'';
     return <button key={s.id} type="button" className={cd?'ghost':'secondary'} disabled={!!cd} onClick={()=>move({type:'skill',skill:s.id})} title={s.effect}>
     <b>{bookFull(me)&&!cd?(breaksAtlas(me,s.id,st.bv)||s.id==='plume'?'破妄·':s.id==='cry'?'回春·':''):''}{s.name}{st.bv>=7&&skillLevelOf(me.f,s.id,st.bv)>1?` Lv.${skillLevelOf(me.f,s.id,st.bv)}`:''}{cd?` · 冷却 ${cd}`:''}</b>{hint&&<small className="pd-myth">{hint}</small>}{st.bv>=moveElementSince&&<small className="pd-el" data-edge={tag.includes('克制 ×')?'up':tag.includes('被克 ×')?'down':undefined}>{tag}{stanceTag(s.id,st)}</small>}<small>{boosted?'平时：':''}{s.effect}</small></button>})}
   </div>}
   {!practice?.auto&&myTurn&&!playing&&mine.pets.length>1&&<div className="pd-switch">{mine.pets.map((p,k)=>k!==mine.active&&p.hp>0&&<button key={k} type="button" className="ghost" onClick={()=>move({type:'switch',to:k})}>
    {choosing?'派':'换上'}{p.name||label(p.f.kind)}（{p.hp}/{p.f.max}）<PetMark kind={p.f.kind} stage={p.f.stage} size="name"/><FieldLean field={st.field} v={st.bv} elements={combatElements(p,st.bv)}/></button>)}</div>}
  </>}
  {(!st.end||playing)&&<div className="pet-actions pd-controls">
   <BattleSpeed speed={speed} change={setSpeed}/>
   {picking&&<button type="button" className="ghost" aria-pressed={detail} onClick={()=>setDetail(!detail)}>{detail?'收起详情':'招式详情'}</button>}
   {practice&&!st.end&&<>
    <button type="button" className="ghost" onClick={practice.toggle}>{practice.auto?'改为手动':'自动出招'}</button>
    <button type="button" className="ghost" onClick={practice.finish}>直接看结果</button>
   </>}
   {!practice&&!watch&&!st.end&&<button type="button" className="ghost pd-giveup" onClick={()=>{if(confirm('确定投降？这场斗法将判你认输。'))send({t:'forfeit'})}}>投降</button>}
  </div>}
  {st.end&&!playing&&logOpen&&<DuelLog st={st} you={you} names={view.names}/>}
  </div>
 </div>;
}
