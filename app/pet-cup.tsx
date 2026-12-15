'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import type {ClubData} from '../lib/contracts/club';
import type {CardContext} from './match-card';
import {epoch} from './form-fields';
import {madridDateTime} from '../lib/time-planning';
import {petInfo,petStageNames} from '../lib/domain/pet-catalog';
import {battleElementLabel} from '../lib/domain/pet-battle-rules';
import {fieldIds,fields,type FieldId} from '../lib/domain/pet-fields';
import {realmItems,realmRules,type RealmAction,type RealmItem} from '../lib/domain/pet-cup-realm';
import {RealmStage,type StageEvent,type StagePet,type StageState} from './pet-cup-realm-stage';
import {acted,logKey,realmStep,type RealmSnap} from '../lib/client/pet-cup-realm-events';
import {openDuelRoom} from '../lib/client/pet-duel';
import {cupHintSeen,rememberCupHint} from '../lib/client/feature-tour';
import {PetMark} from './pet-mark';
import './pet-cup.css';

/** 灵宠大赛 (docs/PET_CUP.md) 在灵宠园的「大赛」页：报名、上古秘境、淘汰赛对阵和每一局的禁场排阵，宗主在这里开一届。
 * 所有判断在服务器（lib/domain/pet-cup.ts）；这里只显示 petCupView 给的，并把选择发回去。 */
type PetsView=ClubData['treasureShop']['pets'];
type CupBox=NonNullable<NonNullable<PetsView['battle']>['cup']>;
type Cup=NonNullable<CupBox['cup']>;
type Match=Cup['matches'][number];
type Game=Match['games'][number];
type Card=Cup['choices'][number];
type Run=(action:string,payload:Record<string,unknown>)=>Promise<unknown>;
type Props={data:ClubData;open:CardContext['open'];run:Run;busy?:boolean};

const H=3600000;
const when=(t:number)=>new Date(t).toLocaleString('zh-CN',{timeZone:'Europe/Madrid',month:'numeric',day:'numeric',weekday:'short',hour:'2-digit',minute:'2-digit'});
function left(ms:number){if(ms<=0)return '0 秒';const d=Math.floor(ms/86400000),h=Math.floor(ms%86400000/H),m=Math.floor(ms%H/60000),s=Math.ceil(ms%60000/1000);return d?`${d} 天 ${h} 小时`:h?`${h} 小时 ${m} 分`:m?`${m} 分 ${s} 秒`:`${s} 秒`}
const phaseName={signup:'报名中',waiting:'报名已截止，等秘境开启',realm:'上古秘境开启中',gap:'秘境已关闭，等淘汰赛',knockout:'约战淘汰赛',done:'已决出灵宠王',stopped:'已停止'} as const;
const howName={play:'',bye:'轮空晋级',absent:'对手没来，晋级',seed:'两人都没来，种子高的晋级'} as const;
const reasonName={ko:'全部击倒',limit:'打满回合比剩余气血',forfeit:'认输',left:'离场',auto:'没人开房间，自动打完'} as const;
const petName=(p:Pick<Card,'name'|'kind'>)=>p.name||petInfo(p.kind)?.name||'灵宠';

function useNow(every=1000){const [now,setNow]=useState(()=>Date.now());useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),every);return ()=>clearInterval(id)},[every]);return now}

/** 第一次用的小提示，用过（点掉）就不再出现。 */
function Hint({id,account,children}:{id:string;account:string;children:React.ReactNode}){
 const [shown,setShown]=useState(()=>!!account&&!cupHintSeen(account,id));
 if(!shown)return null;
 return <p className="pc-hint" role="note"><span>{children}</span><button type="button" className="ghost" onClick={()=>{rememberCupHint(account,id);setShown(false)}}>知道了</button></p>;
}

export function PetCupSection({data,open,run,busy=false}:Props){
 const box=data.treasureShop.pets.battle?.cup,owner=data.me?.isOwner===true,account=data.me?.id??'';
 const [rules,setRules]=useState(false);
 const now=useNow();
 if(!box)return null;
 const c=box.cup;
 return <section className="pet-cup" aria-label="灵宠大赛">
  <header className="pc-head">
   <div><h3>{c?c.name:'灵宠大赛'}</h3>{c&&<small>{phaseName[c.phase]} · 斗法规则第 {c.bv} 版（这一届不变）</small>}</div>
   <button type="button" className="secondary" aria-expanded={rules} onClick={()=>setRules(x=>!x)}>{rules?'收起说明':'说明'}</button>
  </header>
  {box.titles.length>0&&<p className="pc-titles">{box.titles.map(t=><span key={t.n+t.title} className={t.title==='灵宠王'?'king':''}>{t.title}<small>第 {t.n} 届</small></span>)}</p>}
  {rules&&<CupRules cup={c}/>}
  {owner&&<OwnerCup cup={c} open={open} busy={busy}/>}
  {!c?<NoCup hall={box.hall}/>:<>
   <Timeline cup={c} now={now}/>
   {c.note&&<p className="pet-note">{c.note}</p>}
   {c.phase==='signup'&&<Signup cup={c} run={run} busy={busy} account={account}/>}
   {(c.phase==='waiting'||c.phase==='signup')&&<Entrants cup={c}/>}
   {c.realm&&!c.matches.length&&<Realm cup={c} run={run} busy={busy} now={now} account={account} myName={c.names[data.me?.playerId??'']??''}/>}
   {c.matches.length>0&&<Knockout cup={c} run={run} busy={busy} now={now} account={account}/>}
   {c.realm&&c.matches.length>0&&<details className="pc-old"><summary>回看秘境战报</summary><RealmLog cup={c}/></details>}
   {c.champion&&<p className="pc-champion">第 {c.n} 届灵宠王：<b>{c.champion}</b></p>}
   {box.hall.length>0&&<Hall hall={box.hall}/>}
  </>}
 </section>;
}

function NoCup({hall}:{hall:CupBox['hall']}){
 return <div className="pc-empty"><p>现在没有进行中的灵宠大赛。宗主开一届后，这里会显示报名。</p>{hall.length>0&&<Hall hall={hall}/>}</div>;
}
function Hall({hall}:{hall:CupBox['hall']}){
 return <div className="pc-hall"><h4>历届灵宠王</h4><ul>{hall.map(h=><li key={h.n}><b>{h.name}</b>：{h.champion??'未决出'}{h.second?`，亚军 ${h.second}`:''}</li>)}</ul></div>;
}

function Timeline({cup:c,now}:{cup:Cup;now:number}){
 const rows:[string,number,number?][]=[['报名截止',c.signupEnd],['上古秘境',c.realmStart,c.realmEnd],['淘汰赛开始',c.knockoutStart]];
 return <ol className="pc-time">{rows.map(([name,a,b])=><li key={name} className={now>=(b??a)?'past':now>=a?'now':''}><b>{name}</b><span>{when(a)}{b?` – ${when(b)}`:''}</span></li>)}
  <li><b>淘汰赛</b><span>每轮 BO5，先赢 3 局；每轮相隔 {c.roundGapHours} 小时，每轮时段 {c.slotHours} 小时</span></li></ol>;
}

/** 完整规则，数值按这一届的设置。 */
function CupRules({cup:c}:{cup:Cup|null}){
 const limit=c?.limit??80,move=c?.moveSec??15,every=c?.every??5,slot=c?.slotHours??2;
 return <div className="pc-rules">
  <h4>大赛流程</h4>
  <p>宗主开一届 → 报名（登记 3–6 只自己已破壳的灵宠和配招）→ <b>上古秘境</b>（异步闯几天）→ 前 16 名进 <b>约战淘汰赛</b> → 冠军得「灵宠王」称号。</p>
  <h4>上古秘境</h4>
  <ul>
   <li>秘境里有 16 个地点：外围 8 处、中层 5 处、内圈 2 处，中心是传承殿。每处有自己的斗法场地，在那里打就按那块场地。</li>
   <li>每人 {realmRules.lives} 条命，开局 {realmRules.apStart} 点行动力，每 2 小时回 1 点，最多攒 {realmRules.apMax} 点；同时每只灵宠各回 {Math.round(realmRules.regenShare*100)}% 气血，倒下的也会慢慢缓过来。</li>
   <li>移动（1 点，到相邻地点）· 潜行（2 点，不会撞进埋伏）· 探索（1 点，找秘境积分和法宝，也可能撞上妖兽；同一处 12 小时内探索的人越多越少）· 埋伏（1 点，下次行动前有人走进来就先打）· 挑战（1 点，和同一处的人打一场）· 打坐（不花，下一跳多回 1 点）。</li>
   <li>打一场是自动团体斗法：按你排的顺序派 3 只没倒下的灵宠上场，气血各自带着走。输的掉 1 条命，赢的拿走对方一半秘境积分。命掉光就出局。</li>
   <li><b>神识</b>：只能看到自己这处和相邻地点各有几个人，同一处的人才知道是谁。</li>
   <li><b>空间崩塌</b>：秘境过了 40%、70%、90% 的时间时，外围、中层、内圈依次崩塌（提前 6 小时预警），还在里面的掉 1 条命并被甩进里一圈。传承殿不塌。</li>
   <li>法宝（每种最多带 {realmRules.itemCap} 件）：{(Object.keys(realmItems) as RealmItem[]).map(k=>`${realmItems[k].name}——${realmItems[k].note}`).join('；')}。</li>
   <li>秘境关闭时，<b>活着的</b>按秘境积分排在前面，出局的排在后面（撑得越久越前）。前 16 名进淘汰赛，按名次排种子。</li>
  </ul>
  <h4>约战淘汰赛</h4>
  <ul>
   <li>6v6（报名不满 6 只的，少的位置就空着），每轮 <b>BO5</b>，先赢 3 局晋级，决赛也是。秘境里的伤和命不带进淘汰赛，每局所有灵宠都满血。</li>
   <li>每轮开打前是<b>换宠窗口</b>：可以从自己所有已破壳、没被羁押的灵宠里重新挑 3–6 只。这一轮开打后锁定。</li>
   <li>每一局：双方各<b>禁一块场地</b>（30 秒，没选就不禁）→ 从剩下的场地里随机抽一块，双方都看得到 → 各自<b>排上阵顺序</b>（90 秒，看不到对方的，没交就按登记的顺序）→ 开打。</li>
   <li>开打后<b>每 {every} 回合换一块场地</b>（第 {every+1}、{every*2+1}…回合起），不会是禁掉的两块，也不会和当前一样。</li>
   <li>一招限时 {move} 秒，到时间自动出招；离开房间不算认输，轮到你时房间马上替你出招，可以随时回来接着打。每局最多 {limit} 回合，到了按双方剩余气血比例（全队合计）判胜负。</li>
   <li>每轮有一个 {slot} 小时的时段，两人都点「准备」就开打，局与局之间休息 2 分钟。时段结束还没开打的：只来了一方的，那一方晋级；都没来，种子高的晋级。排阵结束 1 小时还没人进房间打的那一局，按双方阵容自动打完。</li>
   <li>淘汰赛的每一局所有人都能观战。</li>
  </ul>
  <h4>称号</h4>
  <p>冠军「灵宠王」，亚军、四强和秘境里活到最后的都有称号，显示在大赛页上，注明第几届。</p>
 </div>;
}

function OwnerCup({cup:c,open,busy}:{cup:Cup|null;open:CardContext['open'];busy:boolean}){
 const live=c&&c.phase!=='done'&&c.phase!=='stopped';
 const t=(x:number)=>madridDateTime(x);
 const fieldsOf=[
  {key:'name',label:'名字（留空就是「第 N 届灵宠大赛」）',optional:true},
  {key:'signupEnd',label:'报名截止',type:'datetime-local'},
  {key:'realmStart',label:'秘境开启（不能早于报名截止）',type:'datetime-local'},
  {key:'realmEnd',label:'秘境关闭（至少开 12 小时，最长 7 天）',type:'datetime-local'},
  {key:'knockoutStart',label:'淘汰赛第一轮开始（不能早于秘境关闭）',type:'datetime-local'},
  {key:'roundGapHours',label:'两轮之间隔几小时（24 就是每天一轮）',type:'number',min:2,max:168,step:1},
  {key:'slotHours',label:'每轮的时段几小时（至少 2；时段内两人都准备就开打）',type:'number',min:2,max:24,step:1},
  {key:'limit',label:'每局最多几回合（到了按剩余气血判胜负；6v6 一般要 50–80 回合打完）',type:'number',min:20,max:150,step:1},
  {key:'moveSec',label:'一招限时几秒',type:'number',min:10,max:30,step:1}];
 const convert=(x:Record<string,unknown>)=>({...(String(x.name??'').trim()?{name:String(x.name).trim()}:{}),signupEnd:epoch(String(x.signupEnd)),realmStart:epoch(String(x.realmStart)),realmEnd:epoch(String(x.realmEnd)),knockoutStart:epoch(String(x.knockoutStart)),
  roundGapHours:Number(x.roundGapHours),slotHours:Number(x.slotHours),limit:Number(x.limit),moveSec:Number(x.moveSec)});
 const start=()=>{const base=Date.now(),day=(n:number,h=20)=>madridDateTime(base+n*86400000).slice(0,10)+`T${String(h).padStart(2,'0')}:00`;
  open('开一届灵宠大赛','petCupStart',{name:'',signupEnd:day(1),realmStart:day(1),realmEnd:day(4,22),knockoutStart:day(5),roundGapHours:24,slotHours:2,limit:80,moveSec:15},fieldsOf,convert,
  '开了以后所有球友在灵宠园「大赛」页报名，首页也会出公告。这一届从报名到决赛固定用现在的斗法规则版本，之后的平衡调整等这届打完才影响大赛。报名截止后报名和秘境开启时间不能再改；淘汰赛开打后时段和回合上限不能再改。会记入宗门事务记录。');};
 const edit=()=>c&&open('修改灵宠大赛','petCupEdit',{name:c.name,signupEnd:t(c.signupEnd),realmStart:t(c.realmStart),realmEnd:t(c.realmEnd),knockoutStart:t(c.knockoutStart),roundGapHours:c.roundGapHours,slotHours:c.slotHours,limit:c.limit,moveSec:c.moveSec},fieldsOf,convert,
  '已经过去的阶段不能再改时间。改了马上生效，大家的页面会按新时间刷新。会记入宗门事务记录。');
 const stop=()=>open('停止灵宠大赛','petCupStop',{reason:''},[{key:'reason',label:'原因（会显示给大家）'}],x=>({reason:String(x.reason??'').trim()}),
  '停止后这一届不再进行，不发称号；已经打完的对局保留记录。停了以后可以重新开一届。会记入宗门事务记录。');
 return <div className="pc-owner"><b>宗主</b>
  {live?<><button type="button" className="secondary" disabled={busy} onClick={edit}>修改时间和设置</button><button type="button" className="ghost" disabled={busy} onClick={stop}>停止这一届</button></>
   :<button type="button" className="primary" disabled={busy} onClick={start}>开一届灵宠大赛</button>}
 </div>;
}

/** 从自己的灵宠里挑 3–6 只，点的顺序就是上场顺序。 */
function PetPicker({choices,initial,min=3,max=6,lock,action,label,run,busy}:{choices:Card[];initial:string[];min?:number;max?:number;lock?:string[];action:string;label:string;run:Run;busy:boolean}){
 const [picked,setPicked]=useState(initial);
 const shown=lock?choices.filter(p=>lock.includes(p.id)):choices;
 const toggle=(id:string)=>setPicked(x=>x.includes(id)?x.filter(y=>y!==id):x.length<max?[...x,id]:x);
 const same=picked.join()===initial.join();
 return <div className="pc-picker">
  <ul>{shown.map(p=>{const at=picked.indexOf(p.id);return <li key={p.id}><button type="button" disabled={!p.ok} className={at>=0?'primary':'ghost'} aria-pressed={at>=0} onClick={()=>toggle(p.id)}>
   {p.kind&&p.stage&&<PetMark kind={p.kind} stage={p.stage} size="ring"/>}<span><b>{at>=0?`${at+1}. `:''}{petName(p)}</b><small>{p.kind?battleElementLabel(p.kind as never)+' · ':''}{p.stage?petStageNames[p.stage]:''} Lv.{p.level}{p.ok?'':' · 现在不能参赛'}</small></span></button></li>})}</ul>
  <button type="button" className="primary" disabled={busy||picked.length<min||picked.length>max||same} onClick={()=>void run(action,{pets:picked})}>{label}（已选 {picked.length} 只）</button>
 </div>;
}

function Signup({cup:c,run,busy,account}:{cup:Cup;run:Run;busy:boolean;account:string}){
 const ready=c.choices.filter(p=>p.ok).length;
 return <div className="pc-card">
  <h4>{c.joined?'已报名':'报名'}</h4>
  <Hint id="signup" account={account}>点灵宠挑 3–6 只，点的顺序就是秘境里的出战顺序。报名截止前随时能改。</Hint>
  {ready<3?<p className="pet-note">至少要 3 只已破壳、没被羁押的灵宠才能报名（你现在有 {ready} 只）。</p>:
   <PetPicker key={c.myPets.map(p=>p.id).join()} choices={c.choices} initial={c.myPets.map(p=>p.id)} action="petCupJoin" label={c.joined?'改成这几只':'报名'} run={run} busy={busy}/>}
  {c.joined&&<button type="button" className="ghost" disabled={busy} onClick={()=>{if(confirm('确定退出这一届灵宠大赛？报名截止前还可以再报。'))void run('petCupLeave',{})}}>退出报名</button>}
 </div>;
}
function Entrants({cup:c}:{cup:Cup}){
 return <div className="pc-card"><h4>已报名 {c.entries} 人</h4><p className="pc-names">{c.entrants.map(e=><span key={e.id}>{e.name}<small>{e.pets} 只</small></span>)}</p></div>;
}

// ---------- 秘境 ----------
const ringName=['外围','中层','内圈','中心'];
function RealmMap({cup:c,me,pick,picked}:{cup:Cup;me:NonNullable<NonNullable<Cup['realm']>['me']>|null;pick:(i:number)=>void;picked:number|null}){
 const realm=c.realm!,map=c.map;
 // 一圈一圈排：外围 8 个、中层 5 个、内圈 2 个、中心 1 个
 const pos=useMemo(()=>map.map((n,i)=>{
  const same=map.map((x,k)=>[x,k] as const).filter(([x])=>x.ring===n.ring),k=same.findIndex(([,j])=>j===i),r=[140,98,56,0][n.ring],a=(k/same.length)*Math.PI*2-Math.PI/2+(n.ring===2?Math.PI/2:0.2);
  return {x:160+r*Math.cos(a),y:160+r*Math.sin(a)};
 }),[map]);
 const near=me?map[me.node].links:[];
 return <svg className="pc-map" viewBox="0 0 320 320" role="img" aria-label="秘境地图">
  {map.flatMap((n,i)=>n.links.filter(j=>j>i).map(j=><line key={i+'-'+j} x1={pos[i].x} y1={pos[i].y} x2={pos[j].x} y2={pos[j].y} className={n.ring<realm.collapsed||map[j].ring<realm.collapsed?'gone':''}/>))}
  {map.map((n,i)=>{const gone=n.ring<realm.collapsed,here=me?.node===i,count=me?(here?me.here.length:me.near[i]):undefined;
   return <g key={i} className={'pc-node'+(gone?' gone':'')+(here?' here':'')+(near.includes(i)?' near':'')+(picked===i?' picked':'')} onClick={()=>!gone&&pick(i)} role="button" tabIndex={gone?-1:0} aria-label={`${n.name}（${ringName[n.ring]}）${gone?' 已崩塌':''}`}
    onKeyDown={e=>{if(e.key==='Enter'&&!gone)pick(i)}}>
    <circle cx={pos[i].x} cy={pos[i].y} r={n.ring===3?18:13}/>
    <text x={pos[i].x} y={pos[i].y+(n.ring===3?32:26)}>{n.name}</text>
    {count!==undefined&&count>0&&<text className="pc-count" x={pos[i].x} y={pos[i].y+4}>{count}</text>}
    {here&&<text className="pc-me" x={pos[i].x} y={pos[i].y+4}>我</text>}
   </g>})}
 </svg>;
}
const viewKey='pc-realm-view';
/** 3D 场景里站在前面的三只：按出战顺序先排没倒下的，不够再补倒下的。 */
function stageTeam(c:Cup,hp:Record<string,number>):StagePet[]{
 const ok=c.myPets.filter(p=>p.stage),up=(p:Card)=>(hp[p.id]??0)>0;
 return [...ok.filter(up),...ok.filter(p=>!up(p))].slice(0,3).map(p=>({id:p.id,kind:p.kind,stage:p.stage!,name:petName(p),down:!up(p)}));
}
function Realm({cup:c,run,busy,now,account,myName}:{cup:Cup;run:Run;busy:boolean;now:number;account:string;myName:string}){
 const realm=c.realm!,me=realm.me,[picked,setPicked]=useState<number|null>(null),[target,setTarget]=useState<string|null>(null);
 const [view,setView]=useState<'3d'|'map'>(()=>{try{return localStorage.getItem(viewKey)==='map'?'map':'3d'}catch{return '3d'}});
 const pickView=(v:'3d'|'map')=>{setView(v);try{localStorage.setItem(viewKey,v)}catch{/* private mode */}};
 const [immersive,setImmersive]=useState(false),[overview,setOverview]=useState(false),[panel,setPanel]=useState<'act'|'team'|'log'|'none'>('act');
 const [event,setEvent]=useState<StageEvent|null>(null);
 const pending=useRef<{action:RealmAction;b:RealmSnap;seen:Set<string>;at:number}|null>(null);
 const snap=(m:NonNullable<typeof me>):RealmSnap=>({node:m.node,lives:m.lives,points:m.points,ap:m.ap,focus:m.focus,decoy:m.decoy,items:m.items});
 const act=(action:RealmAction)=>{
  if(me)pending.current={action,b:snap(me),seen:new Set(realm.log.map(logKey)),at:Date.now()};
  Promise.resolve(run('petCupRealm',{action})).catch(()=>{pending.current=null});
 };
 // 服务器的结果回来以后，看这一下发生了什么，交给 3D 场景去演
 useEffect(()=>{
  const p=pending.current;if(!p)return;
  if(!me||Date.now()-p.at>20000){pending.current=null;return}
  const a=snap(me);if(!acted(p.b,a))return;
  pending.current=null;
  // 只看这一下新出现、说到自己的战报（别人同一时间的动静不算）
  const step=realmStep(p.action,p.b,a,realm.log.filter(l=>!p.seen.has(logKey(l))&&(!myName||l.text.includes(myName))),c.map[a.node].links);
  if(step)setEvent({...step,id:Date.now()});
 },[realm]); // eslint-disable-line react-hooks/exhaustive-deps -- only a new state from the server matters
 useEffect(()=>{
  if(!immersive)return;
  const old=document.body.style.overflow;document.body.style.overflow='hidden';
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setImmersive(false)};
  addEventListener('keydown',key);
  return()=>{document.body.style.overflow=old;removeEventListener('keydown',key)};
 },[immersive]);
 const node=picked!==null?c.map[picked]:null,linked=me&&picked!==null&&c.map[me.node].links.includes(picked);
 const items=me?(Object.entries(me.items) as [RealmItem,number][]).filter(([,n])=>n>0):[];
 const foe=me&&target?me.here.find(x=>x.id===target):undefined;
 const challenge=(id:string)=>{if(confirm(`挑战${c.names[id]??'这位道友'}？输了掉 1 条命。`)){act({type:'challenge',target:id});setTarget(null)}};
 const title=<>上古秘境 · 还剩 {realm.alive}/{realm.total} 人 · {now<realm.end?`${left(realm.end-now)}后关闭`:'已关闭'}</>;
 const warn=realm.next?.warned?<p className="pc-warn" role="alert">空间即将崩塌：{ringName[realm.next.ring]}在 {left(realm.next.at-now)}后化为虚无，里面的人会掉 1 条命！</p>:null;
 const stage:StageState={map:c.map.map(n=>({name:n.name,ring:n.ring,links:n.links,...('spring' in n&&n.spring?{spring:true}:{})})),collapsed:realm.collapsed,warn:realm.next?.warned?realm.next.ring:null,
  me:me?{node:me.node,out:me.out,hidden:!!me.hidden,ambush:me.ambush,focus:me.focus,decoy:me.decoy}:null,
  team:me?stageTeam(c,me.hp):[],here:me?me.here.map(x=>({id:x.id,name:c.names[x.id]??'道友',lives:x.lives})):[],near:me?me.near:{},
  vision:me?.vision?Object.fromEntries(Object.entries(me.vision).map(([k,v])=>[k,v.map(x=>({name:x.name}))])):null,picked,target};
 const controls=!me?<p className="pet-note">你没有进入这一届秘境，可以看秘境战报。</p>:me.out?<p className="pet-note">你已经出局了。可以继续看秘境战报。</p>:<>
  <Hint id="realm" account={account}>点地点选目标：相邻地点可以移动或潜行。数字是那里有几个人（只看得到自己和相邻地点）。</Hint>
  <p className="pc-stats"><span>命 <b>{'♥'.repeat(me.lives)}</b></span><span>行动力 <b>{me.ap}</b>/{realmRules.apMax}{me.nextAp?<small>（{left(me.nextAp-now)}后 +{me.focus?2:1}）</small>:null}</span><span>秘境积分 <b>{me.points}</b></span>
   <span>在 <b>{c.map[me.node].name}</b>（{fields[c.map[me.node].field].name}）</span>{me.hidden&&<span>隐身到 {when(me.hidden)}</span>}{me.ambush&&<span>埋伏中</span>}{me.decoy&&<span>带着替身木偶</span>}</p>
  <div className="pet-actions pc-acts">
   <button type="button" className="secondary" disabled={busy||me.ap<1} onClick={()=>act({type:'explore'})}>探索（1）</button>
   <button type="button" className="secondary" disabled={busy||me.ap<1||me.ambush} onClick={()=>act({type:'ambush'})}>埋伏（1）</button>
   <button type="button" className="ghost" disabled={busy||me.focus} onClick={()=>act({type:'meditate'})}>{me.focus?'打坐中':'打坐'}</button>
   {node&&linked&&<><button type="button" className="primary" disabled={busy||me.ap<1} onClick={()=>{act({type:'move',to:picked});setPicked(null)}}>移动到{node.name}（1）</button>
    <button type="button" className="secondary" disabled={busy||me.ap<2} onClick={()=>{act({type:'sneak',to:picked});setPicked(null)}}>潜行到{node.name}（2）</button></>}
   {foe&&<button type="button" className="primary" disabled={busy||me.ap<1} onClick={()=>challenge(foe.id)}>挑战{c.names[foe.id]??'道友'}（1）</button>}
  </div>
  {node&&!linked&&picked!==me.node&&<p className="pet-note">{node.name}不相邻，{items.some(([k])=>k==='teleport')?'可以用传送符过去。':'要一步步走过去。'}</p>}
  {me.here.length>0&&<div className="pc-here"><b>同在{c.map[me.node].name}的：</b>{me.here.map(x=><button key={x.id} type="button" className="ghost" disabled={busy||me.ap<1} onClick={()=>challenge(x.id)}>挑战{c.names[x.id]??'道友'}（{x.lives} 条命）</button>)}</div>}
  {items.length>0&&<div className="pc-items"><b>法宝：</b>{items.map(([k,n])=><button key={k} type="button" className="ghost" disabled={busy||(k==='teleport'&&(picked===null||picked===me.node))} title={realmItems[k].note}
   onClick={()=>{act({type:'item',item:k,...(k==='teleport'?{to:picked}:{})} as RealmAction);if(k==='teleport')setPicked(null)}}>{realmItems[k].name} ×{n}{k==='teleport'&&node&&picked!==me.node?` → ${node.name}`:''}</button>)}</div>}
  {me.vision&&<div className="pc-vision"><b>窥天镜：</b>{Object.entries(me.vision).map(([n,xs])=><span key={n}>{c.map[Number(n)].name}：{xs.length?xs.map(x=>`${x.name}（${x.lives} 命）`).join('、'):'没人'}</span>)}</div>}
 </>;
 const team=me&&!me.out?<RealmTeam cup={c} hp={me.hp} run={run} busy={busy}/>:null;
 return <div className="pc-card pc-realm">
  <div className="pc-realm-head"><h4>{title}</h4>
   <div className="pc-view" role="group" aria-label="秘境显示"><button type="button" aria-pressed={view==='3d'} onClick={()=>pickView('3d')}>3D 实景</button><button type="button" aria-pressed={view==='map'} onClick={()=>pickView('map')}>平面图</button></div></div>
  {warn}
  {view==='3d'?<>
   <Hint id="realm3d" account={account}>这是秘境的 3D 实景，你的灵宠就站在所在的地点。拖动转视角，双指或滚轮拉远拉近，点地点选目标，点道友可以挑战，双击看全景。点「进入秘境」铺满屏幕。</Hint>
   <RealmStage state={stage} event={event} immersive={immersive} overview={overview} onPick={setPicked} onTarget={setTarget} onOverview={setOverview} onFlat={()=>pickView('map')}>
    {!immersive?<button type="button" className="primary pc-enter" onClick={()=>{setImmersive(true);setPanel('act')}}>进入秘境</button>:<>
     <div className="pc-hud-top">
      <button type="button" className="pc-hud-btn" onClick={()=>setImmersive(false)}>‹ 退出</button>
      <span className="pc-hud-title">{title}</span>
      <button type="button" className="pc-hud-btn" onClick={()=>setOverview(v=>!v)}>{overview?'回到我':'全景'}</button>
     </div>
     {warn&&<div className="pc-hud-warn">{warn}</div>}
     <div className={'pc-hud-panel'+(panel==='none'?' folded':'')}>
      <div className="pc-hud-tabs" role="tablist" aria-label="秘境面板">
       {([['act','行动'],['team','出战顺序'],['log','战报']] as const).map(([k,label])=><button key={k} type="button" role="tab" aria-selected={panel===k} onClick={()=>setPanel(panel===k?'none':k)}>{label}</button>)}
       <button type="button" className="pc-hud-fold" aria-label={panel==='none'?'展开面板':'收起面板'} onClick={()=>setPanel(panel==='none'?'act':'none')}>{panel==='none'?'▴':'▾'}</button>
      </div>
      {panel==='act'&&<div className="pc-hud-body">{controls}</div>}
      {panel==='team'&&<div className="pc-hud-body">{team??<p className="pet-note">没有在秘境里的灵宠。</p>}</div>}
      {panel==='log'&&<div className="pc-hud-body"><RealmLog cup={c}/></div>}
     </div>
    </>}
   </RealmStage>
  </>:<RealmMap cup={c} me={me} pick={setPicked} picked={picked}/>}
  {!immersive&&controls}
  {!immersive&&team}
  {!immersive&&<RealmLog cup={c}/>}
 </div>;
}
/** 秘境里的气血和出战顺序：按顺序派 3 只没倒下的。 */
function RealmTeam({cup:c,hp,run,busy}:{cup:Cup;hp:Record<string,number>;run:Run;busy:boolean}){
 const [order,setOrder]=useState(()=>c.myPets.map(p=>p.id));
 const move=(i:number,d:number)=>setOrder(x=>{const y=[...x],j=i+d;if(j<0||j>=y.length)return x;[y[i],y[j]]=[y[j],y[i]];return y});
 const changed=order.join()!==c.myPets.map(p=>p.id).join();
 return <div className="pc-team"><b>出战顺序（每场派前 3 只没倒下的）</b><ol>{order.map((x,i)=>{const p=c.myPets.find(y=>y.id===x)!;return <li key={x} className={(hp[x]??0)<=0?'down':''}>
  <span>{petName(p)}<small>气血 {hp[x]??0}</small></span><button type="button" className="ghost" aria-label="往前" onClick={()=>move(i,-1)}>↑</button><button type="button" className="ghost" aria-label="往后" onClick={()=>move(i,1)}>↓</button></li>})}</ol>
  {changed&&<button type="button" className="secondary" disabled={busy} onClick={()=>void run('petCupRealmOrder',{pets:order})}>保存顺序</button>}</div>;
}
function RealmLog({cup:c}:{cup:Cup}){
 const log=c.realm?.log??[];
 return <div className="pc-log"><h4>秘境战报</h4>{log.length?<ul>{log.map((l,i)=><li key={i}><time>{when(l.at)}</time>{l.text}</li>)}</ul>:<p className="pet-note">还没有动静。</p>}</div>;
}

// ---------- 淘汰赛 ----------
function Knockout({cup:c,run,busy,now,account}:{cup:Cup;run:Run;busy:boolean;now:number;account:string}){
 const mine=c.matches.find(m=>m.id===c.myMatch);
 return <div className="pc-card pc-knockout">
  {mine&&<MyMatch cup={c} m={mine} run={run} busy={busy} now={now} account={account}/>}
  {!mine&&c.myLineup&&c.phase!=='done'&&<p className="pet-note">你这一轮在等对手决出来。</p>}
  {c.myLineup&&!mine?.games.length&&!mine?.ready.some(Boolean)&&c.phase!=='done'&&<Lineup cup={c} run={run} busy={busy} account={account}/>}
  <Bracket cup={c} now={now}/>
 </div>;
}
function Lineup({cup:c,run,busy,account}:{cup:Cup;run:Run;busy:boolean;account:string}){
 return <div className="pc-lineup"><h4>换宠窗口</h4>
  <Hint id="lineup" account={account}>这一轮开打前，可以从自己所有灵宠里重新挑 3–6 只。点的顺序是默认上阵顺序，每一局开打前还能再排。</Hint>
  <PetPicker key={(c.myLineup??[]).map(p=>p.id).join()} choices={c.choices} initial={(c.myLineup??[]).map(p=>p.id)} action="petCupLineup" label="定下这一轮的阵容" run={run} busy={busy}/></div>;
}
function MyMatch({cup:c,m,run,busy,now,account}:{cup:Cup;m:Match;run:Run;busy:boolean;now:number;account:string}){
 const side=m.mine!,them=m.sides[1-side]!,g=m.games[m.games.length-1];
 const inSlot=now>=m.slot.start&&now<m.slot.end;
 return <div className="pc-mine">
  <h4>{m.roundName} · 你对 {them.name}（{m.wins[side]}:{m.wins[1-side]}）</h4>
  {!g?<>
   <p>时段：{when(m.slot.start)} – {when(m.slot.end)}{now<m.slot.start?`（${left(m.slot.start-now)}后开始）`:inSlot?`（还剩 ${left(m.slot.end-now)}）`:''}</p>
   <Hint id="ready" account={account}>时段内两人都点「准备」就开打。时段结束还没开打，只来了一方的那一方晋级。</Hint>
   {m.ready[side]?<p className="pet-note">你已经准备好了，等{them.name}……</p>:
    <button type="button" className="primary" disabled={busy||!inSlot} onClick={()=>void run('petCupReady',{matchId:m.id})}>准备</button>}
   {m.ready[1-side]&&<p className="pet-note">{them.name}已经准备好了。</p>}
  </>:<GamePanel cup={c} m={m} g={g} side={side} run={run} busy={busy} now={now} account={account}/>}
  {m.games.filter(x=>x.result).length>0&&<GameList m={m}/>}
 </div>;
}
function GamePanel({cup:c,m,g,side,run,busy,now,account}:{cup:Cup;m:Match;g:Game;side:number;run:Run;busy:boolean;now:number;account:string}){
 const them=m.sides[1-side]!.name;
 if(now<g.start)return <p className="pc-stage">第 {g.n} 局 {left(g.start-now)}后开始（局间休息 2 分钟）</p>;
 if(g.stage==='ban'){
  const mine=g.bans[side];
  return <div className="pc-stage"><b>第 {g.n} 局 · 禁一块场地</b><span className="pd-clock">{left(g.banEnd-now)}</span>
   <Hint id="ban" account={account}>禁掉一块你最不想打的场地。两人禁完后，从剩下的场地里随机抽一块，双方都看得到。</Hint>
   {g.banned[side]?<p className="pet-note">你禁了「{mine?fields[mine as FieldId].name:'不禁'}」，等{them}……</p>:
    <div className="pc-fields">{fieldIds.map(f=><button key={f} type="button" className="ghost" disabled={busy} title={fields[f].note} onClick={()=>void run('petCupBan',{matchId:m.id,n:g.n,field:f})}><b>{fields[f].name}</b><small>{fields[f].note}</small></button>)}
     <button type="button" className="ghost" disabled={busy} onClick={()=>void run('petCupBan',{matchId:m.id,n:g.n,field:null})}><b>不禁</b></button></div>}
  </div>;
 }
 const field=g.field as FieldId|null;
 if(g.stage==='order')return <div className="pc-stage"><b>第 {g.n} 局 · 场地「{field?fields[field].name:''}」</b><span className="pd-clock">{left(g.orderEnd-now)}</span>
  {field&&<p className="pet-note">{fields[field].note}。双方禁掉：{g.bans.map(b=>b?fields[b as FieldId].name:'不禁').join('、')}。开打后每 {c.every} 回合换一块（不会是禁掉的）。</p>}
  <Hint id="order" account={account}>看过场地再排上阵顺序，第一只先上。对方看不到你的顺序；没交就按登记的顺序。</Hint>
  {g.ordered[side]?<p className="pet-note">顺序已交，等{them}……</p>:<OrderPicker cup={c} m={m} g={g} run={run} busy={busy}/>}
 </div>;
 return <div className="pc-stage"><b>第 {g.n} 局开打了</b>
  <button type="button" className="primary" onClick={()=>openDuelRoom(`cup:${m.id}:${g.n}`)}>进入房间</button>
  <p className="pet-note">离开房间不算认输，轮到你时会自动出招；可以随时回来。</p></div>;
}
function OrderPicker({cup:c,m,g,run,busy}:{cup:Cup;m:Match;g:Game;run:Run;busy:boolean}){
 const lineup=c.myLineup??[],[order,setOrder]=useState(()=>lineup.map(p=>p.id));
 const move=(i:number,d:number)=>setOrder(x=>{const y=[...x],j=i+d;if(j<0||j>=y.length)return x;[y[i],y[j]]=[y[j],y[i]];return y});
 return <div className="pc-team"><ol>{order.map((x,i)=>{const p=lineup.find(y=>y.id===x)!;return <li key={x}><span>{p.kind&&p.stage&&<PetMark kind={p.kind} stage={p.stage} size="name"/>}{petName(p)}<small>{petInfo(p.kind)?.name}{p.kind?' · '+battleElementLabel(p.kind as never):''} Lv.{p.level}</small></span>
  <button type="button" className="ghost" aria-label="往前" onClick={()=>move(i,-1)}>↑</button><button type="button" className="ghost" aria-label="往后" onClick={()=>move(i,1)}>↓</button></li>})}</ol>
  <button type="button" className="primary" disabled={busy} onClick={()=>void run('petCupOrder',{matchId:m.id,n:g.n,pets:order})}>就这个顺序</button></div>;
}
function GameList({m}:{m:Match}){
 return <ol className="pc-games">{m.games.filter(g=>g.result).map(g=>{const r=g.result!;return <li key={g.n}>第 {g.n} 局：<b>{m.sides[r.winner]?.name}</b>胜 · {reasonName[r.reason]}{r.rounds?` · ${r.rounds} 回合`:''}
  {r.fields.length>0&&<small>场地 {r.fields.map(f=>fields[f].name).join(' → ')}</small>}
  {r.reason!=='auto'&&r.reason!=='forfeit'&&<button type="button" className="ghost" onClick={()=>openDuelRoom(`cup:${m.id}:${g.n}`)}>回看</button>}</li>})}</ol>;
}
function Bracket({cup:c,now}:{cup:Cup;now:number}){
 const rounds=Array.from({length:c.rounds},(_,r)=>c.matches.filter(m=>m.round===r));
 return <div className="pc-bracket" aria-label="淘汰赛对阵">{rounds.map((ms,r)=><div key={r} className="pc-round"><h5>{c.roundNames[r]}<small>{when(ms[0].slot.start)}</small></h5>
  {ms.map(m=>{const live=m.games.find(g=>!g.result&&g.stage==='fight'&&now>=g.start);
   return <div key={m.id} className={'pc-match'+(m.mine!==null?' mine':'')}>
    {m.sides.map((x,i)=><p key={i} className={m.winner===i?'won':m.winner!==null?'lost':''}><span>{x?`${x.seed}. ${x.name}`:'—'}</span><b>{m.games.length?m.wins[i]:''}</b></p>)}
    {m.how&&m.how!=='play'&&<small>{howName[m.how]}</small>}
    {live&&m.mine===null&&<button type="button" className="ghost" onClick={()=>openDuelRoom(`cup:${m.id}:${live.n}`)}>观战第 {live.n} 局</button>}
   </div>})}</div>)}</div>;
}

/** 灵宠园首页的大赛公告：报名时写明截止时间，秘境和淘汰赛时写自己的状态；点一下去大赛页。 */
export function CupNotice({data,onOpen}:{data:ClubData;onOpen:()=>void}){
 const c=data.treasureShop.pets.battle?.cup?.cup,now=useNow(30000);
 if(!c||c.phase==='done'&&c.doneAt!==null&&now-c.doneAt>86400000||c.phase==='stopped')return null;
 const mine=c.matches.find(m=>m.id===c.myMatch),me=c.realm?.me;
 const text=c.phase==='signup'?`${c.name}报名中，${when(c.signupEnd)}截止${c.joined?'（你已报名）':''}`
  :c.phase==='waiting'?`${c.name}：上古秘境 ${when(c.realmStart)} 开启`
  :c.phase==='realm'?(me&&!me.out?`上古秘境开启中：你还有 ${me.lives} 条命、${me.ap} 点行动力`:`上古秘境开启中，还剩 ${c.realm?.alive??0} 人`)
  :c.phase==='gap'?`${c.name}：淘汰赛 ${when(c.knockoutStart)} 开始`
  :c.phase==='knockout'?(mine?`${mine.roundName}：你对 ${mine.sides[1-(mine.mine??0)]?.name}，时段 ${when(mine.slot.start)} 起`:`${c.name}淘汰赛进行中，可以去观战`)
  :`第 ${c.n} 届灵宠王：${c.champion??'未决出'}`;
 return <button type="button" className="pc-notice" onClick={onOpen}><b>灵宠大赛</b><span>{text}</span><em>去看看 ›</em></button>;
}
