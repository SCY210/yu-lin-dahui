'use client';
import {pearlTrait,pearlLimits,pearlActivation,pearlSet,pearlGuide,pearlWakeGuide} from '../lib/domain/pet-pearlcat';
import {petSpeedLabel} from '../lib/domain/pet-speed';
import {SpeedHelp} from './pet-speed';
import {crystalGuide,lionGuide,lionTiming} from '../lib/domain/pet-crystallion';
import {useCallback,useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import type {ClubData} from '../lib/contracts/club';
import {petCatalog,isCrystalLion,isDesignKind,isPetKind,petMaxLevel,petStageNames} from '../lib/domain/pet-catalog';
import {battleInfo as petInfo,isTrialKind,practiceBeasts} from '../lib/domain/pet-trial';
import {feifeiTrait,feifeiTactic} from '../lib/domain/pet-feifei';
import {isXiongshui,xiongshuiTraits} from '../lib/domain/pet-xiongshui';
import {isMyth,mythTraits} from '../lib/domain/pet-myths';
import {artInfo,artSlots,snapshotSkills,battleElementLabel,battleRulesVersion,isArt,loadoutSize,petMaxHp,skillEffectId,skillLevelNote,skillMaxLevel,type SkillId,type FightStage} from '../lib/domain/pet-battle-rules';
import {isNature,natureIds,petNatures} from '../lib/domain/pet-natures';
import {isScroll,doubleProtection,scrollConflict,scrollGuardHelp,scrollMarkHelp,scrollScope,scrollTrial} from '../lib/domain/pet-practice-books';
import {manualFight,type ManualMove} from '../lib/domain/pet-manual-battle';
import {startDuel,type DuelFighter} from '../lib/domain/pet-duel-rules';
import {practiceState,practiceCountdown,practiceMinutes,practiceCap} from '../lib/domain/pet-practice-clock';
import {holdReplayOpen} from '../lib/client/pet-news';
import {practiceLineups,practiceTrialOptions,practiceArt,fitsPracticeArts,practicePet,practiceSkills,practiceStudioFor,trialOriginals,selectionIssue,type PracticePreset,type PracticePet,type PracticeSize,type PracticeTeams} from '../lib/client/pet-practice';
import {Fight} from './pet-duel-room';
import {moonGuide} from '../lib/domain/pet-moon-phase';
import {PlateGuide} from './pet-plates';
import {PetMark} from './pet-mark';
import {RarityBadge,RarityNote,StageStats} from './pet-rarity';
import './pet-practice.css';
import {fieldIds,fields,pickField,type FieldId} from '../lib/domain/pet-fields';

type Pets=ClubData['treasureShop']['pets'];
type Owned=Pets['items'][number];
type Learning=NonNullable<Pets['battle']>['learning'];
type Props={pets:Owned[];selected?:string;learning?:Learning;opponents:NonNullable<Pets['battle']>['opponents'];
 preset?:PracticePreset;fullAt:number;busy:boolean;run:(action:string,payload:Record<string,unknown>)=>Promise<unknown>};
type Slot={side:0|1;index:number};
type Match={teams:[DuelFighter[],DuelFighter[]];seed:number;auto:boolean;field:FieldId};
const names:[string,string]=['我方','对手'];
const stages:FightStage[]=['baby','adult','ascend'];
const sizes:PracticeSize[]=[1,2,3];
const levels=Array.from({length:skillMaxLevel},(_,i)=>i+1);
const seed=()=>Math.floor(Math.random()*4294967296);
const slotName=({side,index}:Slot)=>names[side]+'第'+(index+1)+'位';

/** 复用灵宠园舞台的访客模型。只传本地配招里选定的造型，绝不发送拥有者信息或照顾指令。 */
function TrialStage({pet}:{pet:PracticePet}){
 const frame=useRef<HTMLIFrameElement>(null);
 const [ready,setReady]=useState(false),[flat,setFlat]=useState(false);
 const {kind,stage}=pet;
 useEffect(()=>{
  const listen=(e:MessageEvent)=>{
   if(e.origin!==location.origin||e.source!==frame.current?.contentWindow)return;
   if(e.data?.type==='lc:ready')setReady(true);
   if(e.data?.type==='lc:nowebgl'||e.data?.type==='lc:unavailable')setFlat(true);
  };
  addEventListener('message',listen);
  return ()=>removeEventListener('message',listen);
 },[]);
 useEffect(()=>{
  if(ready)frame.current?.contentWindow?.postMessage({type:'lc:state',visitor:true,pet:{
   id:'trial-'+kind+'-'+stage,kind,stage,name:petInfo(kind)!.label,hatch:6,inNest:false,canHatch:false,care:{}
  }},location.origin);
 },[ready,kind,stage]);
 return flat?<div className="practice-model-flat"><PetMark kind={kind} stage={stage} size="entry"/><small>此设备暂时无法展示 3D 造型</small></div>:
  <div className="pet-stage practice-model"><iframe ref={frame} title={petInfo(kind)!.label+' · 试用造型'} src={kind==='roselion'?'/lingchong/stage.html?book=1&roselion=20261216rose1':kind==='crystallion'?'/lingchong/stage.html?book=1&crystallion=20261215lion1':kind==='pearlcat'?'/lingchong/stage.html?book=1&pearlcat=20261215pearl4':kind==='darkfox'?'/lingchong/stage.html?book=1&darkfox=20261214ink2':'/lingchong/stage.html?trial='+kind} loading="lazy"/></div>;
}

function copyPet(p:Owned,learning?:Learning){
 if(!isPetKind(p.kind)||p.stage==='egg')return;
 const original=practicePet(p.kind,p.stage as FightStage,p.level,isNature(p.nature)?p.nature:'calm',false);
 const learned=learning?.pets[p.id];
 if(!learned?.carried)return original;
 const copy={...original,...(p.kind==='zhulong'?{learned:learned.arts}:{}),skills:{...learned.skills},moves:[...learned.carried]};
 return selectionIssue(copy,learning?.studio)?original:copy;
}

function initialTeams({pets,selected,learning}:Props):PracticeTeams{
 const first=pets.find(p=>p.id===selected);
 const owned=first?[first,...pets.filter(p=>p!==first)]:pets;
 const mine=(['dijiang','bifang','fuzhu'] as const).map((kind,i)=>
  (owned[i]&&copyPet(owned[i],learning))||practicePet(kind,'ascend',10));
 const rivals=(['turtle','tiger','kun'] as const).map((kind,i)=>practicePet(kind,mine[i].stage,mine[i].level));
 return [mine,rivals];
}

/** 只刷新次数和倒计时，不让整套阵容或战斗回放每秒重算。 */
function PracticeGate({fullAt,skew,disabled,pending,label,begin,error}:{
 fullAt:number;skew:number;disabled:boolean;pending:boolean;label:string;begin:()=>void;error:string;
}){
 const [clock,setClock]=useState(()=>Date.now());
 const now=clock+skew,quota=practiceState(fullAt,now);
 useEffect(()=>{
  if(!quota.next)return;
  const tick=()=>setClock(Date.now());
  const timer=setInterval(tick,1000);
  document.addEventListener('visibilitychange',tick);
  return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick)};
 },[quota.next]);
 return <div className="practice-gate">
  <div className="practice-quota"><b>练习次数 {quota.left}/{quota.cap}</b>
   <span>{quota.next?practiceCountdown(quota.next,now)+' 后恢复 1 次':'次数已满'}</span>
  </div>
  {error&&<p className="practice-alert" role="alert">{error}</p>}
  <button type="button" className="primary practice-start" disabled={disabled||pending||!quota.left} onClick={begin}>
   {pending?'正在开局…':quota.left?label:'练习次数已用完'}
  </button>
 </div>;
}

/** 与正式约战共用出招面板。本机只保留本局种子和出招序列，不创建房间或调用结算。 */
function PracticeMatch({match,close,again}:{match:Match;close:()=>void;again:ReactNode}){
 const {teams:[mine,theirs],seed,field}=match,fieldOption=field==='plain'?undefined:field;
 const [auto,setAuto]=useState(match.auto),[finish,setFinish]=useState(false);
 const [moves,setMoves]=useState<ManualMove[]>([]),[started,setStarted]=useState(false);
 const exit=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
  exit.current?.focus();
  // 等舞台就绪再播放对方的先手。浏览器未发就绪消息时也能继续文字对战。
  const timer=setTimeout(()=>setStarted(true),2500);
  const release=holdReplayOpen();
  return ()=>{clearTimeout(timer);release()};
 },[]);
 const ready=useCallback(()=>setStarted(true),[]);
 const duel=useMemo(()=>started||moves.length||finish?manualFight(mine,theirs,seed,battleRulesVersion,moves,finish,scrollTrial,fieldOption):
  startDuel([{playerId:'attacker',pets:mine},{playerId:'defender',pets:theirs}],seed,battleRulesVersion,{scrolls:scrollTrial,field:fieldOption}),
 [mine,theirs,seed,started,moves,finish,fieldOption]);
 const advance=useCallback(()=>setMoves(old=>[...old,{type:'auto'}]),[]);
 return <div className="pb-replay pd-room practice-room" role="dialog" aria-modal="true" aria-label="练习对战"
  onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();close()}}}>
  <div className="pb-replay-box pd-box">
   <div className="pd-top"><b>练习模式 · {mine.length}v{mine.length}</b><button type="button" className="ghost" ref={exit} onClick={close}>返回配招</button></div>
   <Fight key={finish?'result':'play'} view={{duel,you:0,names,absent:[null,null],settled:false,coins:0}} left={null} onClose={close}
    send={event=>{if(event.t==='move'&&!duel.end)setMoves(old=>[...old,event.move])}}
    practice={{auto,ready,started,toggle:()=>setAuto(!auto),advance,finish:()=>setFinish(true),again}}/>
  </div>
 </div>;
}

export default function PetPractice(props:Props){
 const {pets,learning,opponents}=props,studio=learning?.studio;
 const [modelOpen,setModelOpen]=useState(false);
 const [teams,setTeams]=useState<PracticeTeams>(()=>{
  const base=initialTeams(props);
  return [base[0].map((p,i)=>props.preset?.teams[0][i]??p),base[1].map((p,i)=>props.preset?.teams[1][i]??p)];
 });
 const [fallback,setFallback]=useState(()=>props.preset?.teams.map(line=>line.map(p=>!p))??[[],[]]);
 const [size,setSize]=useState<PracticeSize>(props.preset?.size??1),[slot,setSlot]=useState<Slot>({side:1,index:0});
 const [auto,setAuto]=useState(false),[match,setMatch]=useState<Match|null>(null),[fieldChoice,setFieldChoice]=useState<FieldId|'random'>('random');
 const [swap,setSwap]=useState<SkillId|null>(null);
 // 竖屏手机一屏布局（app/pet-compact.css）：配置一次看一组；其他排版里这排按钮不显示，内容照旧全部列出。
 const [seg,setSeg]=useState<'pet'|'moves'|'setup'>('pet');
 const [pending,setPending]=useState(false),[error,setError]=useState('');
 const [receipt,setReceipt]=useState({fullAt:0,skew:0});
 const lock=useRef(false);
 const fullAt=Math.max(props.fullAt,receipt.fullAt);
 const {side,index}=slot,pet=teams[side][index];
 const options=practiceTrialOptions(pet,studio),arts=artSlots[pet.stage],visibleStudio=practiceStudioFor(pet,studio);
 const invalid=names.flatMap((_,s)=>teams[s].slice(0,size).flatMap((p,i)=>{
  const error=selectionIssue(p,studio);
  return error?[{side:s as 0|1,index:i,error}]:[];
 }))[0];
 const select=(at:Slot)=>{setSlot(at);setSwap(null)};
 const update=(p:PracticePet,choosePet=false)=>{
  const list:PracticeTeams=[[...teams[0]],[...teams[1]]];
  list[side][index]=p;setTeams(list);setSwap(null);
  if(choosePet)setFallback(old=>old.map((line,i)=>i===side?line.map((show,j)=>j===index?false:show):line));
 };
 const pickKind=(id:string)=>{
  const own=pets.find(p=>'own/'+p.id===id);
  if(own){const copy=copyPet(own,learning);if(copy)update(copy,true)}
  else if(id.startsWith('trial/')){
   const kind=id.slice(6);
   if(isMyth(kind))update(practicePet(kind,pet.stage,pet.level,pet.nature,true),true);
  }
  else if(isPetKind(id))update(practicePet(id,pet.stage,pet.level,pet.nature,false),true);
  else if(side===1){
   const rival=opponents.find(o=>'rival/'+o.playerId===id);
   if(rival&&isPetKind(rival.kind))update(practicePet(rival.kind,rival.stage as FightStage,rival.level,'calm',false),true);
  }
 };
 const promote=()=>{
  const list:PracticeTeams=[[...teams[0]],[...teams[1]]];
  list[side].splice(index,1);list[side].unshift(pet);
  setFallback(old=>old.map((line,i)=>{if(i!==side)return line;const copy=[...line];copy.unshift(copy.splice(index,1)[0]??false);return copy}));
  setTeams(list);select({side,index:0});
 };
 const toggle=(id:SkillId)=>{
  if(pet.moves.includes(id)){update({...pet,moves:pet.moves.filter(x=>x!==id)});return}
  if(pet.moves.length>=loadoutSize||!fitsPracticeArts([...pet.moves,id],pet.stage)){
   setSwap(swap===id?null:id);return;
  }
  update({...pet,moves:[...pet.moves,id]});
 };
 const start=async()=>{
  if(lock.current||props.busy||!practiceState(fullAt,Date.now()+receipt.skew).left)return;
  if(!match&&invalid){select(invalid);return}
  lock.current=true;setPending(true);setError('');
  try{
   const lineup=match?.teams??practiceLineups(teams,size,studio);
   const result=await props.run('petPracticeStart',{}) as {ok?:boolean;practiceFullAt?:number;serverNow?:number}|undefined;
   if(!result?.ok)throw new Error('未确认练习次数，请刷新后重试');
   if(typeof result.practiceFullAt==='number'&&typeof result.serverNow==='number'){
    setReceipt({fullAt:result.practiceFullAt,skew:result.serverNow-Date.now()});
   }
   const at=seed();
   setMatch({teams:lineup,auto:match?.auto??auto,seed:at,field:fieldChoice==='random'?pickField(at,Date.now()):fieldChoice});
  }catch(e){setError(e instanceof Error?e.message:'练习开局失败，请稍后重试')}
  finally{lock.current=false;setPending(false)}
 };
 const gate=<PracticeGate key={fullAt} fullAt={fullAt} skew={receipt.skew} pending={pending} error={error}
  disabled={props.busy||(!match&&(!!invalid||!!swap))} begin={start} label={match?'再练一局':'开始练习 · '+size+'v'+size}/>;
 return <section className="practice" aria-label="练习配置" data-seg={seg}>
  <div className="practice-heading"><b>演武场</b><span>满血开局 · 不耗出征次数</span></div>
  <p className="pet-note">每 {practiceMinutes} 分钟恢复 1 次，最多攒 {practiceCap} 次。开局或再练各用 1 次，三种规模共用。</p>
  {props.preset&&<div className="practice-from-report" role="note"><b>已从战报带入阵容</b><p>双方满血，使用当前演武规则；可先改一招，再自行出招。这不是重放原战斗。</p>
  {props.preset.notes.map(note=><p key={note}>{note}</p>)}</div>}
  <div className="pet-mode pb-parts practice-segs" role="group" aria-label="练习配置分组">{([['pet','灵宠'],['moves','招式'],['setup','出招 · 场地']] as const).map(([k,name])=>
   <button type="button" key={k} aria-pressed={seg===k} onClick={()=>setSeg(k)}>{name}{k==='moves'&&!!invalid&&<em className="pet-tab-news" aria-label="有灵宠待配招">!</em>}</button>)}</div>
  <div className="practice-size" role="group" aria-label="练习人数">{sizes.map(n=>
   <button type="button" key={n} aria-pressed={size===n} onClick={()=>{setSize(n);select({side,index:Math.min(index,n-1)})}}>{n}v{n}</button>)}</div>
  <div className="practice-lineups">
   {names.map((title,s)=><div key={s} className={s?'practice-rival':'practice-mine'}>
    <b>{title}</b>
    {teams[s].slice(0,size).map((p,i)=>{
     const at={side:s as 0|1,index:i},label=petInfo(p.kind)!.label,bad=!!selectionIssue(p,studio);
     return <button type="button" key={i} aria-pressed={s===side&&i===index} aria-label={slotName(at)+' '+label} onClick={()=>select(at)}>
      <PetMark kind={p.kind} stage={p.stage} size="ring"/><span><b>{label}{p.practiceMyth?' · 试用':''}{fallback[s][i]?' · 演武替补':''}</b>
       <small>{bad?'待配招':petStageNames[p.stage]+' Lv.'+p.level}</small><small className="pet-speed">{petSpeedLabel(p)}</small></span><i>{i+1}</i>
     </button>
    })}
   </div>)}
  </div>
  <SpeedHelp/>
  <p className="pet-note">点上方灵宠换人或配招。{size>1?'按编号上场，场上各一只，战斗中能换宠。':'双方都能选未拥有的灵宠。在「山海试用」里可看八兽造型、试三灵新招。'}</p>
  <div className="practice-editor" data-side={side}>
   <div className="practice-heading practice-slot"><b>{slotName(slot)}<RarityBadge kind={pet.kind}/></b>
    {index>0&&<button type="button" className="ghost" onClick={promote}>调到首位</button>}
    <span>{battleElementLabel(pet.kind,battleRulesVersion,pet.practiceMyth)} · 气血 {petMaxHp(pet.kind,pet.stage,pet.level)}</span></div>
   <label>选择灵宠<select aria-label={slotName(slot)+'选择灵宠'} value={pet.practiceMyth?'trial/'+pet.kind:pet.kind} onChange={e=>pickKind(e.target.value)}>
    {pets.length>0&&<optgroup label="复制我的灵宠和配招">{pets.map(p=><option key={p.id} value={'own/'+p.id}>{p.name||petInfo(p.kind)?.label} · {petInfo(p.kind)?.label} · {battleElementLabel(p.kind)} Lv.{p.level}</option>)}</optgroup>}
    {side===1&&opponents.length>0&&<optgroup label="模拟守家灵宠（只复制种类、形态、等级）">
     {opponents.map(p=><option key={p.playerId} value={'rival/'+p.playerId}>{p.name} · {petInfo(p.kind)?.label} · {battleElementLabel(p.kind as never)} · {petStageNames[p.stage]} Lv.{p.level}</option>)}
    </optgroup>}
    <optgroup label="山海试用">
     {practiceBeasts.map(p=><option key={p.id} value={'trial/'+p.id}>{p.label} · {p.element}系</option>)}
     {trialOriginals.map(kind=><option key={kind} value={'trial/'+kind}>{petInfo(kind)!.label} · 新招</option>)}
    </optgroup>
    <optgroup label="图鉴试用">{petCatalog.map(p=><option key={p.id} value={p.id}>{p.label} · {battleElementLabel(p.id)}{p.id==='darkfox'||p.id==='pearlcat'||isCrystalLion(p.id)?' · 宗主赠蛋':isDesignKind(p.id)?' · 异兽灵蛋':isTrialKind(p.id)?' · 正式数值':''}</option>)}</optgroup>
   </select></label>
   {pet.kind==='zhulong'&&pet.stage!=='baby'&&<p className="pet-note">烛龙可选水系和通用秘术。{options.some(m=>isArt(m.id)&&artInfo(m.id,visibleStudio)?.element==='火')&&'这只烛龙改系前已学的火系秘术仍可携带。'}</p>}
   {pet.kind==='pearlcat'&&<div className="pet-note"><b>珍珠灵猫 · 宗主赠蛋</b>　{pet.stage==='ascend'?<>{pearlTrait}<details><summary>珠影回爪 · 触发条件</summary>{pearlLimits}</details>
    <details><summary>逆潮珠和醒珠 · {pearlActivation(pet.moves,snapshotSkills('pearlcat',pet.stage,[],visibleStudio))}</summary>
     <p>{pearlSet}</p><p>{pearlGuide}</p><p>{pearlWakeGuide}</p>
    </details></>:'成年学会抱珠护身，化形解锁碎月潮和珠影回爪。'}</div>}
   {isCrystalLion(pet.kind)&&<div className="pet-note"><b>{petInfo(pet.kind)!.label} · 宗主赠蛋</b>{'　'}
    {pet.stage==='ascend'&&(!pet.moves.includes('lionWing')||!pet.moves.includes('lionBreak'))?
     '未启用连招：需同时携带晶翼折光和天翼破晶。':crystalGuide(pet.stage)}
    {pet.stage==='ascend'&&<details><summary>晶核何时失效？</summary><p>{lionTiming}</p><p>{lionGuide}</p></details>}
   </div>}
   {pet.kind==='darkfox'&&<p className="pet-note"><b>玄曜九尾 · 宗主赠蛋</b>　演武试用每层克制 ×1.1，被克 ×0.91。{pet.stage==='ascend'?'等对手打中后再开折影。留影防重招，或用烬星碎影抢攻；对手换宠可解影。':'成年习得烬星，化形后可用九尾折影。'}</p>}
   {pet.kind==='arceus'&&<PlateGuide stage={pet.stage} moves={pet.moves} studio={visibleStudio}/>}
   {pet.kind==='moon'&&<p className="pet-note"><b>月相</b>　{moonGuide(pet.stage,pet.moves,snapshotSkills('moon',pet.stage,[],visibleStudio))}</p>}
   {pet.kind==='feifei'&&<p className="pet-note"><b>寄忧</b>　{feifeiTrait} {feifeiTactic}</p>}
   {isXiongshui(pet.kind)&&<p className="pet-note"><b>凶水被动</b>　{xiongshuiTraits[pet.kind]}</p>}
   {(pet.practiceMyth||isTrialKind(pet.kind))&&isMyth(pet.kind)&&<p className="pet-note"><b>{mythTraits[pet.kind].name}</b>　{mythTraits[pet.kind].effect} {mythTraits[pet.kind].counter}
    {!isTrialKind(pet.kind)&&' 想用原招，可从「图鉴试用」选同名灵宠。'}</p>}
   <div className="practice-stats">
    <label>形态<select value={pet.stage} onChange={e=>update({...practicePet(pet.kind,e.target.value as FightStage,pet.level,pet.nature,!!pet.practiceMyth),skills:pet.skills,learned:pet.learned})}>
     {stages.map(k=><option key={k} value={k}>{petStageNames[k]}</option>)}</select></label>
    <label>等级<input type="number" min={1} max={petMaxLevel} inputMode="numeric" value={pet.level||''}
     onChange={e=>update({...pet,level:Math.max(0,Math.min(petMaxLevel,Math.trunc(Number(e.target.value))))})}
     onBlur={()=>{if(!pet.level)update({...pet,level:1})}}/></label>
    <label>性格<select value={pet.nature} onChange={e=>{if(isNature(e.target.value))update({...pet,nature:e.target.value})}}>
     {natureIds.map(id=><option key={id} value={id}>{petNatures[id].name}</option>)}</select></label>
   </div>
   <StageStats kind={pet.kind} level={pet.level||1} nature={pet.nature} stage={pet.stage}/>
   <RarityNote/>
   {(pet.practiceMyth||isTrialKind(pet.kind)||pet.kind==='darkfox'||pet.kind==='pearlcat'||isCrystalLion(pet.kind))&&<div className="practice-viewer">
    <div className="practice-heading"><button className="ghost" type="button" aria-expanded={modelOpen} onClick={()=>setModelOpen(v=>!v)}>{modelOpen?'收起造型':'看 3D 造型'}</button>
     <small>{modelOpen?'拖动旋转，切换形态看成长':'只看造型不消耗练习次数'}</small></div>
    {modelOpen&&!match&&<TrialStage key={pet.kind} pet={pet}/>}
   </div>}
   <div className="practice-heading practice-moves"><b>携带技能 · {pet.moves.length}/{Math.min(options.length,loadoutSize)}</b>
    <button className="ghost" type="button" onClick={()=>update({...pet,moves:practiceSkills(pet).map(s=>s.id)})}>重置配招</button></div>
   <p className="pet-note practice-moves-note">{arts?'点招式即可替换或卸下，秘术最多 '+arts+' 招。':'幼崽只能用两招本命技能。'}</p>
   {arts>0&&<details className="practice-scroll-guide">
    <summary>九卷秘术 · 怎么挡伤、削弱回响？</summary>
    <p>{scrollGuardHelp}</p>
    <p>{scrollMarkHelp}</p>
    <p>演武试招不消耗悟道丹。正式斗法请到灵宠的「技能」里学习并携带。{scrollConflict}。</p>
    <p>{scrollScope}</p>
   </details>}
   <div className="practice-skills">{options.map(m=>{
    const checked=pet.moves.includes(m.id),lv=pet.skills[m.id]??1,art=practiceArt(m.id),scroll=isScroll(m.id),passive=skillEffectId(m.id)==='rebirth';
    const note=art||visibleStudio?.edits[pet.kind+'/'+m.id]?'':skillLevelNote(lv,m.id,m.cd,pet.kind);
    return <div key={m.id} className={'practice-skill'+(scroll?' practice-scroll':'')}>
     <button type="button" aria-pressed={checked} aria-label={m.name} onClick={()=>toggle(m.id)}>
      <i aria-hidden="true">{checked?'✓':''}</i><span><b>{m.name}{art&&<em>{scroll?'九卷 · 冷却 4':'秘术'}</em>}</b><small>{m.effect}{note?'（'+note+'）':''}</small></span>
     </button>
     {swap===m.id&&!checked&&<div className="practice-replace" role="group" aria-label="替换技能">
      <small>{doubleProtection([...pet.moves,m.id])?scrollConflict+'。':''}用「{m.name}」换下哪一招？</small>
      {options.filter(x=>pet.moves.includes(x.id)&&fitsPracticeArts(pet.moves.map(id=>id===x.id?m.id:id),pet.stage)).map(x=>
       <button key={x.id} type="button" className="ghost" onClick={()=>update({...pet,moves:pet.moves.map(id=>id===x.id?m.id:id)})}>换下{x.name}</button>)}
      <button type="button" className="ghost" onClick={()=>setSwap(null)}>取消</button>
     </div>}
     {m.id==='pearlWall'||m.id==='lionWing'?<small>固定招式</small>:!passive&&<select aria-label={m.name+'等级'} value={lv} onChange={e=>update({...pet,skills:{...pet.skills,[m.id]:Number(e.target.value)}})}>
      {levels.map(n=><option key={n} value={n}>Lv.{n}</option>)}</select>}
    </div>
   })}</div>

  </div>
  <details className="practice-list"><summary>查看双方配招</summary>
   {teams.map((line,s)=>line.slice(0,size).map((p,i)=><div key={s+'-'+i}>
    <b>{names[s]} {i+1} · {petInfo(p.kind)?.label} · {battleElementLabel(p.kind as never)} Lv.{p.level}</b>
    <small>{practiceTrialOptions(p,studio).filter(m=>p.moves.includes(m.id)).map(m=>m.name+' Lv.'+(p.skills[m.id]??1)).join('、')||'待配招'}</small>
   </div>))}
  </details>
  <div className="practice-mode" role="group" aria-label="练习出招方式">
   <button type="button" aria-pressed={!auto} onClick={()=>setAuto(false)}>自己出招</button>
   <button type="button" aria-pressed={auto} onClick={()=>setAuto(true)}>全自动</button></div>
  <label className="practice-field">斗法场地 <select value={fieldChoice} onChange={e=>setFieldChoice(e.target.value as FieldId|'random')}>
   <option value="random">随机（开打才揭晓）</option>{fieldIds.map(id=><option key={id} value={id}>{fields[id].name}</option>)}</select>
   {fieldChoice!=='random'&&<small>{fields[fieldChoice].note}</small>}</label>
  <p className="pet-note">对手自动出招，使用约战规则。练习不计战绩，不扣气血、灵兽币或道具，配招只在这里生效。</p>
  {invalid&&<button className="practice-alert" type="button" onClick={()=>{select(invalid);setSeg('moves')}}>{slotName(invalid)} · {invalid.error}</button>}
  {match?<PracticeMatch key={match.seed} match={match} close={()=>{if(!lock.current){setError('');setMatch(null)}}} again={gate}/>:gate}
 </section>;
}
