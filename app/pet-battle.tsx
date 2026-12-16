'use client';
import {defaultDungeonWindows} from '../lib/domain/pet-win-windows';
import {WinWindowBadge,WinWindowsEditor,invalidWinWindows,winPrompt} from './pet-win-windows';
import {petSpeedLabel,speedText} from '../lib/domain/pet-speed';
import {SpeedHelp,leadNote} from './pet-speed';
import {lazy,useCallback,useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import type {ClubData} from '../lib/contracts/club';
import type {CardContext} from './match-card';
import {petInfo,petStageNames} from '../lib/domain/pet-catalog';
import {baseMissChance,critRule,guardLineupMax,winnerHpAt,winnerMaxSince,winnerMaxShare,winnerHealSince,clearImmune,battleRecovery,battleRulesVersion,battleSpirit,fineOf,levelBully,levelStride,winCoinsShare,rewardShare,stageRank,elementFactor,battleElementLabel,fight,recoverLine,recoverShare,guardRecoveryLine,guardRecoveryShare,sortieShare,msToReach,woundLine,woundShare,hourShare,type BattleStep,type FightStage} from '../lib/domain/pet-battle-rules';
import {PetMark,PetOption} from './pet-mark';
import BattleJournal from './pet-battle-journal';
import {holdReplayOpen} from '../lib/client/pet-news';
import {rewardPercent,rewardNote as rewardScope,strideNote,coinRate,teamReturn} from '../lib/client/pet-battle-share';
import Deferred from './deferred';
import {DuelBlock} from './pet-duel';
import {arenaWaitMs,BattleSpeed,DuelStage,ReplayNotice,type ArenaFallback} from './pet-duel-stage';
import {arenaSrc,charmFacts,hitFacts,moonFacts,spiritFacts} from './pet-arena';
import {hitMark,hitNotice} from '../lib/client/pet-hit';
import {startDuel,type DuelFighter} from '../lib/domain/pet-duel-rules';
import {teamFight,teamRules} from '../lib/domain/pet-team-battle';
import {manualFight} from '../lib/domain/pet-manual-battle';
import {battleReview,teamBattleReview,reviewVersion,type BattleReview} from '../lib/client/pet-battle-review';
import {practiceFromBattle,type PracticePreset} from '../lib/client/pet-practice';
import {petNatures} from '../lib/domain/pet-natures';
import {openDuelRoom} from '../lib/client/pet-duel';
import {RaidBlock} from './pet-raid';
import {ItemTile} from './pet-items';
import {useRaidHidden} from '../lib/client/raid-hidden';
import {onRaidAsked} from '../lib/client/pet-tab';
import PetDungeonHub from './pet-dungeon-hub';
import {weeklyMaxCoins} from '../lib/domain/pet-weekly-reward';
const EggManager=lazy(()=>import('./pet-egg-manager'));
const TarnEditor=lazy(()=>import('./tarn-editor'));
import './pet-duel.css';
const PetGardenDialog=lazy(()=>import('./pet-garden'));
const Practice=lazy(()=>import('./pet-practice'));
const SkillStudio=lazy(()=>import('./pet-studio'));
const StoryLogs=lazy(()=>import('./pet-story-logs'));
const ClubOverview=lazy(()=>import('./pet-overview'));
import {useMinuteClock} from './use-minute-clock';
import './owner-record.css';
import './pet-battle.css';
import {DuelLog,LogToggle} from './pet-duel-log';
import {fieldAt,fieldIds,fields} from '../lib/domain/pet-fields';
import {FieldBadge,FieldReveal,FieldStrip} from './pet-field';
import {BotBlock} from './pet-bots';
import {botRewardMax,botTierInfo,botTiers,defaultBotRewards} from '../lib/domain/pet-bots';

/** 灵宠斗法 (docs/PET_BATTLE.md) on the 灵宠园 page: each pet's 气血 and moves, sending one out, the battles and their
 * 3D replay (public/lingchong/arena.html). The server decides everything (lib/domain/pet-battle.ts); the replay fights
 * the battle again here from its seed with the same rules, so it shows exactly what happened. */
type PetsView=ClubData['treasureShop']['pets'];
type BattleView=PetsView['battle'];
type Pet=PetsView['items'][number];
type Log=BattleView['battles'][number];
type Run=(action:string,payload:Record<string,unknown>)=>Promise<unknown>;
const label=(kind:string)=>petInfo(kind)?.label??'灵宠';
const count=(n:number)=>new Intl.NumberFormat('zh-CN').format(n);
const pct=(hp:number,max:number)=>max?Math.max(0,Math.min(100,Math.round(hp/max*100))):0;
/** 出征次数（服务器算好的；旧页面数据没有时当作用完）。 */
const sortiesOf=(battle:BattleView)=>battle.sorties??{left:0,cap:battle.limits.sortieCap,next:null};
function waitText(ms:number){const h=Math.floor(ms/3600000),m=Math.ceil(ms%3600000/60000);return h?`${h} 小时${m?` ${m} 分`:''}`:`${m} 分钟`}
const relation=(a:string,b:string)=>{const f=elementFactor(a as never,b as never);return f>1?'克制对方':f<1?'被对方克制':'五行无克'};

/** `chip` (斗法舞台): a light bar stays behind for a moment where the 气血 was, so a hit shows how much it took. */
export function HpBar({hp,max,small,chip}:{hp:number;max:number;small?:boolean;chip?:boolean}){
 const p=pct(hp,max);
 return <div className={'pb-hp'+(small?' small':'')+(chip?' chip':'')} role="meter" aria-label="气血" aria-valuemin={0} aria-valuemax={max} aria-valuenow={hp}>{chip&&<b className="pb-hp-chip" style={{width:p+'%'}}/>}<i className={p<=25?'low':p<=50?'mid':''} style={{width:p+'%'}}/></div>;
}

/** A section that stays folded until its header is tapped: rules and other long notes on the 灵宠园 page. */
export function Fold({label,note,className='',defaultOpen=false,children}:{label:ReactNode;note?:ReactNode;className?:string;defaultOpen?:boolean;children:ReactNode}){
 const [open,setOpen]=useState(defaultOpen);
 return <div className={'pet-fold '+className}><button type="button" className="pb-toggle" aria-expanded={open} onClick={()=>setOpen(x=>!x)}><b>{label}</b>{note&&<small>{note}</small>}<span aria-hidden="true">{open?'收起':'展开'}</span></button>
  {open&&<div className="pet-fold-body">{children}</div>}</div>;
}

/** Under a hatched pet: its 气血, marks, record and the two pills. The moves are in app/pet-skills.tsx PetSkillPanel. */
export function PetVitals({pet,battle,balance,open,run,busy,feed}:{pet:Pet;battle:BattleView|undefined;run?:Run;balance:number;open:CardContext['open'];busy:boolean;feed?:ReactNode}){
 const now=useMinuteClock(),healing=useRef(false);
 // data saved on the device before 斗法 existed has no battle part yet
 const v=battle?.pets[pet.id];if(!battle||!v||pet.stage==='egg')return null;
 const heal=battle.potions.heal,revive=battle.potions.revive,full=v.hp>=v.max;
 const restore=async()=>{
  if(!run||!pet.selfHeal||pet.selfHeal.blocked||full||busy||healing.current)return;
  healing.current=true;
  try{await run('petHeal',{petId:pet.id})}
  // 写入口已提示具体错误；宗主刚收回权限或这只宠已出战，还要同步最新按钮状态。
  catch{window.dispatchEvent(new Event('yulin:club-stale'))}
  finally{healing.current=false}
 };
 // a potion kept in the 储物戒 is taken first; without one it is bought and taken at once
 const held=battle.potionsHeld??{heal:0,revive:0};
 const take=(kind:'heal'|'revive')=>{const p=battle.potions[kind],own=held[kind]>0,effect=kind==='heal'?`让它马上回复 ${Math.round(battleRecovery.heal*100)}% 气血`:`让它马上回满气血${v.wounded?'并解除重伤，下一场活动照常陪你':''}`;
  open(`服用${p.name}`,'petPotion',own?{petId:pet.id,kind,useHeld:true}:{petId:pet.id,kind,expectedPrice:p.price},[],x=>own?{petId:x.petId,kind:x.kind,useHeld:true}:{petId:x.petId,kind:x.kind,expectedPrice:x.expectedPrice},
   (own?`用一颗存着的${p.name}（还有 ${held[kind]} 颗），`:`花 ${p.price} 灵兽币，`)+effect+(own?'。':`。囊中现有 ${count(balance)} 灵兽币。`))};
 const label2=(kind:'heal'|'revive')=>held[kind]>0?`服${battle.potions[kind].name}（存 ${held[kind]} 颗）`:`${battle.potions[kind].name} · ${battle.potions[kind].price} 灵兽币`;
 // under the icon: what is held, else the price, else why it cannot be taken
 const sub=(kind:'heal'|'revive',why:string)=>why||(held[kind]>0?`存 ${held[kind]}`:balance<battle.potions[kind].price?'灵兽币不够':`${battle.potions[kind].price} 灵兽币`);
 const pills=!full||v.wounded;
 // 回元丹（petBuff）还剩多久：回血 ×2
 const regenLeft=Math.max(0,(battle.buffsOn?.regen??0)-now);
 return <section className="pb-vitals" aria-label="气血与技能">
  <div className="pb-vitals-head"><b>气血 {v.hp}/{v.max}</b>
   {v.wounded&&<em className="hurt">重伤 · 没精神</em>}{v.spirit&&<em className="spirit">战意</em>}
   <span>{v.wins} 胜 {v.losses} 负</span></div>
  <HpBar hp={v.hp} max={v.max}/>
  {run&&pet.selfHeal&&<div className="pb-self-heal">
   <div><b><OwnerMark icon="heal" size={16}/><span>随时回血 · {pet.name||label(pet.kind)}</span></b>
    <small role="status">{pet.selfHeal.blocked??(full?'气血已满':'宗主赐予 · 不耗灵兽币和丹药')}</small></div>
   <button type="button" className="secondary" disabled={busy||full||!!pet.selfHeal.blocked}
    aria-label={'一键回满「'+(pet.name||label(pet.kind))+'」的气血'} onClick={restore}>一键回满</button>
  </div>}
  <p className="pet-note">{v.wounded?`重伤中：气血回到 ${woundLine(v.max)}（${Math.round(woundShare*100)}%）就好，不用回满；不用管约 ${waitText(msToReach(v.hp,woundLine(v.max),v.max,hourShare(battle.limits),0,regenLeft>0?[{from:0,until:regenLeft}]:undefined))}，喂灵果、服回春丹更快。在那之前开始的活动里它不算携带（没有陪伴羽币、天赋和道缘加成）。`:full?'气血是满的。':`不用管也会慢慢恢复，再过约 ${waitText(v.full)} 回满。`}
   {regenLeft>0&&!full?` 回元丹生效中（还剩约 ${waitText(regenLeft)}），回气血 ×2。`:''}
   {v.recovering?` 气血回到 ${recoverLine(v.max)}（${Math.round(recoverShare*100)}%）之前，别人不能挑战它。`:''}
   {!v.recovering&&v.guardRecovering?` 守家休养中：气血回到 ${guardRecoveryLine(v.max)}（${Math.round(guardRecoveryShare*100)}%）就能再守家；气血达到 ${Math.round(sortieShare*100)}% 仍可主动出征。`:''}
   {v.spirit?` 带着战意：下一场活动陪伴羽币 ×${battleSpirit.companion}、天赋灵兽币 ×${battleSpirit.talent}，每赢一局多 ${battleSpirit.seasonPoints} 季度积分。`:''}</p>
  {/* 整齐一点 (宗主 2026-12-11): full and unhurt, neither pill can be taken, so no pills. 2026-12-13: the pills are icons,
      in one row with 灵果、蟠桃 and feeding (feed, from the pet panel) */}
  {(pills||feed)&&<div className="pet-tray" role="group" aria-label="喂养和服药">{feed}
   {pills&&<ItemTile kind="heal" name={heal.name} sub={sub('heal',full?'气血已满':'')} label={full?`${heal.name} · 气血已满`:label2('heal')} disabled={busy||full||(held.heal<1&&balance<heal.price)} onClick={()=>take('heal')}/>}
   {pills&&<ItemTile kind="revive" name={revive.name} sub={sub('revive',!v.wounded&&full?'没有受伤':'')} label={!v.wounded&&full?`${revive.name} · 没有受伤`:label2('revive')} disabled={busy||(!v.wounded&&full)||(held.revive<1&&balance<revive.price)} onClick={()=>take('revive')}/>}
  </div>}
 </section>;
}

type Fighter=BattleView['pets'][string];
type Opponent=BattleView['opponents'][number];
/** Why the chosen pet cannot fight right now (an activity on, 重伤, too little 气血), if it cannot. */
export function unfitFor(battle:BattleView,v:Fighter|undefined){
 return !v?'':v.wounded?'它重伤未愈':v.resting&&v.resting>Date.now()?'它刚打完一场，喘口气':v.hp<v.max*sortieShare?`气血不到 ${Math.round(sortieShare*100)}%`:'';
}
/** Why this opponent cannot be challenged by that pet, if it cannot. */
export function offReason(o:Opponent&{unavailable?:boolean}){
 return o.unavailable?'对方暂时不能应战':o.wounded?'重伤中':o.recovering?'重伤后休养中':o.guardRecovering?`守家休养中（未到 ${Math.round(guardRecoveryShare*100)}%）`:o.fighting?'正在斗法':o.tired?'今天被挑战够了':'';
}
/** The pet to send by default: the one carried, if it may fight. */
export function fightersOf(data:ClubData,battle:BattleView){
 return data.treasureShop.pets.items.filter(p=>p.stage!=='egg'&&battle.pets[p.id]&&!battle.capture?.away[p.id]);
}
type Rank={stage:FightStage;level:number};
/** What a win brings (以大欺小 by stage and, from v19, by level: rewardShare) and what losing costs (fineOf). */
export function stakes(mine:Rank,theirs:Rank,fineBase?:number,manual=false){
 const s=rewardShare(mine,theirs,battleRulesVersion),coins=winCoinsShare(mine,theirs,battleRulesVersion),fine=fineOf(theirs,mine,battleRulesVersion,fineBase);
 // 只提示实际触发折扣的等级差。自己出招按团体结算，按缺失气血而非气血上限回血。
 const ds=stageRank[mine.stage]-stageRank[theirs.stage],dl=mine.level-theirs.level,gap=[ds>0?`高 ${ds} 阶`:'',dl>=levelStride.every?`高 ${dl} 级`:''].filter(Boolean).join('、');
 const heal=manual?`回复缺失气血的 ${rewardPercent(s)}`:`回复上限 ${rewardPercent(winnerMaxShare*s)} 的气血`;
 const win=coins!==s?`你比对方${gap}，赢了击倒灵兽币按 ${rewardPercent(coins)} 算。亲密按 ${rewardPercent(s)} 算，得战意，${heal}。`:
  s>=1?`赢了得到战意，还能${heal}。`:s<=0?`你比对方${gap}，赢了没有战意、击倒灵兽币和亲密，也不回血。`:`你比对方${gap}，赢了击倒灵兽币、亲密和回血只有平常的 ${rewardPercent(s)}（${heal}）。`;
 return win+(fine?`输了扣 ${fine} 灵兽币。`:'输了不扣灵兽币。');
}
/** 记住上一次出战的灵宠（2026-12-16 用户：自动斗法要记住上一次出战的灵宠）：单挑那只和团体战那几只（按上场先后），存在这台设备上，
 * 和「全自动 / 自己出招」一样。点了出征就记，下次打开斗法默认还是它们；那只现在不能出战（重伤、气血不够、不在了）就照旧选带着的那只。 */
const lastKey='pet-battle-last';
type Last={one?:string;team?:string[]};
export function lastSortie():Last{try{const x=JSON.parse(localStorage.getItem(lastKey)??'{}') as Last;return {one:typeof x.one==='string'?x.one:undefined,team:Array.isArray(x.team)?x.team.filter(id=>typeof id==='string'):undefined}}catch{return {}}}
function rememberSortie(x:Last){try{localStorage.setItem(lastKey,JSON.stringify({...lastSortie(),...x}))}catch{/* private mode */}}
/** 自己出招 (宗主 2026-12-13): what changes when the attacker picks every move in the 约战 room. */
export const manualNote=(n:number)=>`自己出招：在约战房间里每一招自己选，每招 20 秒，没选就自动帮你出；离开房间 20 秒，剩下的自动打完。对方的灵宠自动出招。用约战的规则（克制 ×1.3），${n>1?'每边一次一只在场，倒下了换下一只。':'一只对一只。'}只占 1 次出征次数；赢的一方上场的按原规则回复缺失气血，输的一方倒下的重伤。`;
export function askChallenge(open:CardContext['open'],battle:BattleView,mine:Pet,v:Fighter,o:Opponent,manual=false){
 const rewardNote=winPrompt(battle.rewards?.winWindows,battle.rewards?.fine);
 if(manual)return open('自己出招 · 单挑','petBattle',{targetId:o.playerId,petId:mine.id,manual:true},[],x=>{rememberSortie({one:x.petId as string});return {targetId:x.targetId,petId:x.petId,manual:true}},
  rewardNote+`派「${mine.name||label(mine.kind)}」（${petStageNames[mine.stage]} Lv.${mine.level}，气血 ${v.hp}/${v.max}）去挑战 ${o.name} 的${label(o.kind)}（${petStageNames[o.stage]} Lv.${o.level}，气血 ${o.hp}/${o.max}）。${battleElementLabel(mine.kind as never)}对${battleElementLabel(o.kind as never)}，${relation(mine.kind,o.kind)}。${leadNote(mine,o.speed)}${manualNote(1)}在奖励时段开场，击倒对方的基础奖励是 ${battle.rewards?.knockout??battleSpirit.knockout} 灵兽币。${stakes({stage:mine.stage as FightStage,level:mine.level},{stage:o.stage,level:o.level},battle.rewards?.fine,true)}出征次数还剩 ${sortiesOf(battle).left}/${battle.limits.sortieCap}。`);
 open('派灵宠出征','petBattle',{targetId:o.playerId,petId:mine.id},[],x=>{rememberSortie({one:x.petId as string});return {targetId:x.targetId,petId:x.petId}},
  rewardNote+`派「${mine.name||label(mine.kind)}」（${petStageNames[mine.stage]} Lv.${mine.level}，气血 ${v.hp}/${v.max}）去挑战 ${o.name} 的${label(o.kind)}${o.standIn?'（带着的那只重伤了，由它替补守家）':''}（${petStageNames[o.stage]} Lv.${o.level}，气血 ${o.hp}/${o.max}）。${battleElementLabel(mine.kind as never)}对${battleElementLabel(o.kind as never)}，${relation(mine.kind,o.kind)}。${leadNote(mine,o.speed)}打完不会回满血，被打空就重伤、缺席下一场活动；${stakes({stage:mine.stage as FightStage,level:mine.level},{stage:o.stage,level:o.level},battle.rewards?.fine)}出征次数还剩 ${sortiesOf(battle).left}/${battle.limits.sortieCap}，用掉的每 ${battle.limits.sortieEvery} 分钟回来 1 次。`);
}
/** 团体斗法 (2026-12-11 宗主): 2–3 of one's own against as many of theirs. 自己排出场顺序 (宗主 2026-12-12): the order
 * they are ticked in is the order they come on (the pet picked to set out, then the rest, ticked to begin with). */
export function askTeam(open:CardContext['open'],battle:BattleView,mine:Pet,fit:Pet[],o:Opponent,manual=false){
 const most=Math.min(3,o.team??0,fit.length),order=[mine,...fit.filter(p=>p.id!==mine.id)],R=battle.rewards??{knockout:battleSpirit.knockout,affinity:battleSpirit.affinity,fine:5};
 // 上一次团体战派的那几只还能出战就默认勾上它们（按当时的先后），不够 2 只就照旧
 const kept=(lastSortie().team??[]).filter(id=>order.some(p=>p.id===id)).slice(0,most),start=kept.length>=2?kept:order.slice(0,most).map(p=>p.id);
 open(manual?'自己出招 · 团体斗法':'团体斗法','petBattle',{targetId:o.playerId,team:start,...(manual?{manual:true}:{})},
  [{key:'team',label:`派哪几只、谁先上（2–${most} 只，按勾选的先后上场）`,type:'checklist',ordered:true,options:order.map(p=>[p.id,`${p.name||label(p.kind)} · ${petStageNames[p.stage]} Lv.${p.level} · 气血 ${battle.pets[p.id].hp}/${battle.pets[p.id].max} · ${petSpeedLabel(p)}`] as [string,string]),
   optionView:id=>{const p=order.find(x=>x.id===id)!;return <PetOption kind={p.kind} stage={p.stage} name={p.name||label(p.kind)} note={`${petStageNames[p.stage]} Lv.${p.level} · 气血 ${battle.pets[p.id].hp}/${battle.pets[p.id].max} · ${petSpeedLabel(p)}`}/>}}],
  x=>{const ids=[...new Set((x.team as string[]|undefined)??[])].filter(id=>order.some(p=>p.id===id));
   if(ids.length<2)throw new Error('团体战至少派 2 只');if(ids.length>most)throw new Error(`最多派 ${most} 只（对方能应战的有 ${o.team??0} 只）`);
   rememberSortie({team:ids});
   return {targetId:x.targetId,petId:ids[0],team:ids,...(manual?{manual:true}:{})}},
  winPrompt(battle.rewards?.winWindows,R.fine)+`圆圈里的数字是上场顺序：先取消再按想要的先后勾选，就能自己排。派几只就和 ${o.name} 同样只数的灵宠打（对方设了防守阵容就按阵容的先后，没设就由带着守家的那只打头阵，其余按亲密）。`+
  ((o.lineup?.length??0)>1?`${o.name}现在的团战阵容：${lineupText(o)}；派 2 只就对上前 2 只。`:'')+(manual?manualNote(2):`全自动，用约战的规则：每边一次一只在场，倒下了换下一只，直到一边全倒。只占 1 次出征次数，出征方上场的灵宠打完按原规则喘口气；输的一方倒下的会重伤，赢的一方上场的（倒下的也算）按原规则回复缺失气血。`)+
  `在奖励时段开场，赢了按净击倒算灵兽币：击倒对方的只数减去自己倒下的只数，每只基础 ${R.knockout} 灵兽币（最少 0），上场的每只基础亲密 +${R.affinity}；一只都没倒就赢，另加 ${R.knockout*teamRules.sweepShare} × 只数 灵兽币。出征输了基础扣 ${R.fine} × 只数 灵兽币。双方各取最高阶、同阶等级最高的那只比较。${strideNote}${rewardScope}`);
}
/** 团战阵容 (宗主 2026-12-13): who would defend a 团体斗法 now, in their order (lib/domain/pet-battle.ts teamGuards). */
function FoeLineup({o}:{o:Opponent}){
 const xs=o.lineup??[];if(xs.length<2)return null;
 return <div className="pb-lineup" role="group" aria-label={`${o.name}的团战阵容`}><small>团战阵容{xs[0].speed?' · 首发速度 '+speedText(xs[0].speed):''}</small><div>{xs.map((x,i)=>
  <span key={i} title={`${i+1}. ${label(x.kind)} · ${petStageNames[x.stage]} Lv.${x.level} · 气血 ${x.hp}/${x.max}${x.speed?' · 速度 '+speedText(x.speed):''}`}><i>{i+1}</i><PetMark kind={x.kind} stage={x.stage} size="ring"/><small>Lv.{x.level}</small><HpBar hp={x.hp} max={x.max} small/></span>)}</div></div>;
}
const lineupText=(o:Opponent)=>(o.lineup??[]).map((x,i)=>`${i+1}. ${label(x.kind)}（${petStageNames[x.stage]} Lv.${x.level}，气血 ${x.hp}/${x.max}${x.speed?'，速度 '+speedText(x.speed):''}）`).join('、');
/** 防守阵容 (宗主 2026-12-12): up to three of one's own, in the order they defend (lib/domain/pet-battle.ts guardOf,
 * teamGuards); none set, the one carried defends and in 团体战 the rest come by 亲密. The order is the order ticked. */
function GuardLineup({battle,fighters,open,busy}:{battle:BattleView;fighters:Pet[];open:CardContext['open'];busy:boolean}){
 const set=(battle.guards??[]).flatMap(id=>fighters.filter(p=>p.id===id));
 const ask=()=>open('防守阵容','petGuards',{petIds:set.map(p=>p.id)},
  [{key:'petIds',label:`谁守家、谁先上（最多 ${guardLineupMax} 只，按勾选的先后）`,type:'checklist',ordered:true,options:fighters.map(p=>[p.id,`${p.name||label(p.kind)} · ${petStageNames[p.stage]} Lv.${p.level} · ${petSpeedLabel(p)}`] as [string,string]),
   optionView:id=>{const p=fighters.find(x=>x.id===id)!;return <PetOption kind={p.kind} stage={p.stage} name={p.name||label(p.kind)} note={`${petStageNames[p.stage]} Lv.${p.level} · ${petSpeedLabel(p)}`}/>}}],
  x=>{const ids=[...new Set((x.petIds as string[]|undefined)??[])].filter(id=>fighters.some(p=>p.id===id));
   if(ids.length>guardLineupMax)throw new Error(`防守阵容最多 ${guardLineupMax} 只`);return {petIds:ids}},
  `别人来挑战你时，按这里的先后守家：单挑由第一只能打的守（重伤或休养的跳过，换下一只）；团体战按这个顺序上场，不够的再按亲密补上。圆圈里的数字是先后，先取消再按想要的先后勾选就能调整。一只都不勾就是取消，照原来由带着的那只守家。`);
 return <div className="pb-guards"><small>防守阵容</small>
  <div>{set.length?set.map((p,i)=><span key={p.id}><i>{i+1}</i><PetMark kind={p.kind} stage={p.stage} size="ring"/>{p.name||label(p.kind)}</span>)
   :<span className="pb-guards-none">没设，带着的那只守家</span>}</div>
  <button type="button" className="ghost" disabled={busy} onClick={ask}>{set.length?'调整':'设置'}</button></div>;
}



/** The 斗法 tab: who to send, whom to fight, and the latest battles. It stays mounted while another tab is open
 * (`active` false shows nothing), so a battle this member just started still replays by itself. */
type BattleProps={data:ClubData;open:CardContext['open'];run:Run;busy:boolean;viewId?:string;active?:boolean;hub?:{exit:()=>void;raid:()=>void}};
export function PetBattleSection({data,open,run,busy,viewId,active=true,hub}:BattleProps){
 const battle=data.treasureShop.pets.battle as BattleView|undefined;
 return battle?<BattleSection data={data} battle={battle} open={open} run={run} busy={busy} viewId={viewId} active={active} hub={hub}/>
  :hub?<PetDungeonHub key={data.me?.id} data={data} busy={busy} run={run} exit={hub.exit}/>:null;
}
/** Whether the 斗法 tab has news to show by itself: battles fought against this member, or a pet of theirs away. */
export function battleNews(battle:BattleView|undefined){
 return !!battle&&(battle.unseen>0||Object.keys(battle.capture?.away??{}).length>0);
}
/** 会心怎么算 (宗主 2026-12-13): the numbers come from the rules themselves (lib/domain/pet-battle-rules.ts critRule). */
const pctOf=(x:number)=>Math.round(x*100);
export const critText=`会心：每次打中都要判一次会心，几率 ${pctOf(critRule.base)}%，会心的这一下伤害 ×${critRule.mult}，战报和动画里标「会心」。`
 +`有的技能自带会心几率，用它代替 ${pctOf(critRule.base)}%：裂空爪、冰棱爪 ${pctOf(critRule.rend)}%，破军按秘术等级（技能说明里写着）。`
 +`性格带的会心几率再加在上面（${Object.values(petNatures).filter(n=>n.crit).map(n=>`${n.name} ${n.crit!>0?'+':'−'}${pctOf(Math.abs(n.crit!))}%`).join('、')}）。`
 +`先算攻击、防御、五行克制和伤害浮动，再乘会心；对方护体时还会减半。对方用技能躲开时显示「闪避」。未被免疫或闪避的每一击仍有 ${Math.round(baseMissChance()*100)}% 几率「失手」。只有命中才可能会心。全自动、自己出招、约战、团体战和首领战都一样。`;
const shownOpponents=6,foeViewKey='pet-battle-foe-view',handKey='pet-battle-hand';
type Seg='foe'|'bot'|'log'|'more';
const segNames:[Seg,string][]=[['foe','对手'],['bot','人机'],['log','战报'],['more','守家 · 规则']];
function BattleSection({data,battle,open,run,busy,viewId,active,hub}:BattleProps&{battle:BattleView;active:boolean}){
 const fighters=fightersOf(data,battle),[visit,setVisit]=useState<string|null>(null);
 const [pick,setPick]=useState(''),[replayId,setReplayId]=useState<string|null>(null),[closed,setClosed]=useState<string[]>([]),[allLogs,setAllLogs]=useState(false);
 const excursion=!!hub;
 // 约战 and 自动斗法 apart too (宗主 2026-12-11): an invite or a 约战 under way opens on 约战 and marks its tab
 const [part,setPart]=useState<'raid'|'auto'|'duel'|'practice'|null>(null),[allOpponents,setAllOpponents]=useState(false);
 // 团体战更显眼 (宗主 2026-12-12): 单挑 or 团体战 chosen above the opponents, and every card's big button says which
 const [mode,setMode]=useState<'one'|'team'>('one');
 // 竖屏手机一屏布局（app/pet-compact.css）：自动斗法一次看一组。有没打完的自己出招先看对手，有新战报先看战报；
 // 其他排版里这排按钮不显示，内容照旧全部列出。
 const [askedSeg,setSeg]=useState<Seg>(()=>battle.manual?'foe':battle.unseen>0&&battle.battles.length?'log':'foe');
 const segs=segNames.filter(([k])=>k==='bot'?!!battle.bots:k==='log'?battle.battles.length>0:true),seg=segs.some(([k])=>k===askedSeg)?askedSeg:'foe';
 // 自己出招 (宗主 2026-12-13): 全自动 or picking every move in the 约战 room; remembered on this device
 const [hand,setHandState]=useState<'auto'|'manual'>(()=>{try{return localStorage.getItem(handKey)==='manual'?'manual':'auto'}catch{return 'auto'}});
 const setHand=(x:'auto'|'manual')=>{setHandState(x);try{localStorage.setItem(handKey,x)}catch{/* private mode */}};
 // 卡片 / 列表 (宗主 2026-12-12): the old one-row-each list kept beside the cards; the choice is remembered on this device
 const [view,setViewState]=useState<'card'|'list'>(()=>{try{return localStorage.getItem(foeViewKey)==='list'?'list':'card'}catch{return 'card'}});
 const setView=(x:'card'|'list')=>{setViewState(x);try{localStorage.setItem(foeViewKey,x)}catch{/* private mode */}};
 // 打完的首领战，球友在这台设备上隐藏了就不再显示（宗主要开下一场，照常显示）
 const lastRaid=battle.raid?.raid,raidHide=useRaidHidden(lastRaid?.id),raidOver=!!lastRaid&&!(lastRaid.on&&lastRaid.asOf<lastRaid.endAt);
 const raidShown=!!battle.raid&&(!!battle.raid.canStart||!!battle.raid.canStartJiuying||!!lastRaid&&!(raidOver&&raidHide)),duelShown=!!battle.duel,duelNews=!!battle.duel?.current;
 const showing=part==='raid'&&!raidShown||part==='duel'&&!duelShown?'auto':part??(duelNews?'duel':'auto');
 const legacy=useCallback(()=>{setPart('raid')},[]);
 useEffect(()=>{if(active&&raidShown&&typeof window!=='undefined')return onRaidAsked(legacy)},[active,raidShown,legacy]);
 // 默认：自己点选的 → 从某只灵宠进来的那只 → 上一次单挑出战、现在还能出战的那只 → 带着的那只
 const [last]=useState(lastSortie),lastFit=fighters.find(p=>p.id===last.one&&!unfitFor(battle,battle.pets[p.id]));
 const mine=fighters.find(p=>p.id===pick)??fighters.find(p=>p.id===viewId)??lastFit??fighters.find(p=>p.carried)??fighters[0];
 // a battle this member just started plays by itself once its record arrives, even if someone challenges them meanwhile
 // and that battle lands on top of the list (it used to take the newest record and so cut the replay short, 2026-12-11)
 const [before]=useState(()=>new Set(battle.battles.map(b=>b.id)));
 // 自己出招: the fight this member just set up opens its room as soon as it arrives (once; 继续 opens it again)
 const manualId=battle.manual?.id,[manualBefore]=useState(()=>manualId),manualOpened=useRef(manualId);
 useEffect(()=>{if(!excursion&&manualId&&manualId!==manualBefore&&manualOpened.current!==manualId){manualOpened.current=manualId;openDuelRoom('battle:'+manualId)}},[manualId,manualBefore,excursion]);
 // a 自己出招 fight was just watched in its room: no replay of it on top
 const fresh=battle.battles.find(b=>b.side===0&&!before.has(b.id)&&!closed.includes(b.id)&&!b.team?.moves)??null;
 const replay=(replayId?battle.battles.find(b=>b.id===replayId):undefined)??fresh;
 const closeReplay=()=>{setReplayId(null);if(replay)setClosed(x=>[...x,replay.id])};
 // 出征次数到点回来：倒计时每 30 秒走一次（服务器在那个时刻也会给出新的次数）
 const [clock,setClock]=useState(()=>Date.now()),sortieNext=battle.sorties?.next??null;
 useEffect(()=>{if(!sortieNext||excursion||!active)return;const t=setInterval(()=>setClock(Date.now()),30000);return()=>clearInterval(t)},[sortieNext,excursion,active]);
 // battles fought against this member while away are marked seen by the 战报弹窗 (app/pet-news-popup.tsx), on any page
 const recordVisit=useCallback((id:string)=>{void run('petVisit',{playerId:id}).catch(()=>undefined)},[run]);
 const news=battle.unseen>0&&<em className="hurt">{battle.unseen} 条新战报</em>;
 const garden=visit&&<Deferred><PetGardenDialog key={visit} playerId={visit} ctx={{data,open,busy,visit:recordVisit}} onClose={()=>setVisit(null)}/></Deferred>;
 const practice=showing==='practice'&&<Deferred><Practice pets={fighters} selected={mine?.id} learning={battle.learning} opponents={battle.opponents} fullAt={battle.practice?.fullAt??0} run={run} busy={busy}/></Deferred>;
 const practiceTab=<button type="button" aria-pressed={showing==='practice'} onClick={()=>setPart('practice')}>练习模式</button>;
 // 斗法页保留选宠和未看战报；副本显示期间不让练习、回放或倒计时在背后运行。
 if(hub)return <PetDungeonHub key={data.me?.id} data={data} busy={busy} run={run} selected={fighters.find(p=>p.carried)?.id??mine?.id}
  exit={hub.exit} legacy={raidShown?()=>{hub.raid();legacy()}:undefined}/>;
 if(active&&showing==='raid')return <section className="pb-section" aria-label="旧活动">
  <button type="button" className="ghost" onClick={()=>setPart('auto')}>‹ 返回斗法</button>
  <RaidBlock data={data} battle={battle} open={open} run={run} busy={busy}/>
 </section>;
 // no pet to send yet: the others' gardens can still be visited
 if(!fighters.length)return active?<section className="pb-section" aria-label="斗法">
  <div className="pet-mode pb-parts" role="group" aria-label="斗法内容">
   <button type="button" aria-pressed={showing!=='practice'} onClick={()=>setPart('auto')}>自动斗法</button>{practiceTab}
  </div>
  {practice||<><WinWindowBadge rows={battle.rewards?.winWindows} fine={battle.rewards?.fine}/>{battle.banReason&&<p className="pet-note pb-why" role="status">{battle.banReason}，仍可使用练习模式。其他球友仍可挑战你，暂停期间不显示灵宠遇袭提醒。</p>}<div className="pb-head"><b>还没有能出征的灵宠</b>{news}</div><p className="pet-note">灵蛋破壳以后就能派它去和球友的灵宠斗法。先去球友的灵宠园逛逛吧。</p>
  {battle.opponents.length>0&&<ul className="pb-opponents">{battle.opponents.map(o=><li key={o.playerId}><PetMark kind={o.kind} stage={o.stage} size="ring"/><div><b>{o.name}</b><small>{label(o.kind)} · {battleElementLabel(o.kind as never)} · {petStageNames[o.stage]} Lv.{o.level}{o.speed?' · 速度 '+speedText(o.speed):''}{o.standIn?' · 替补守家':''}</small></div>
   <div className="pet-actions"><button type="button" className="ghost" onClick={()=>setVisit(o.playerId)}>光顾</button></div></li>)}</ul>}
  {garden}</>}
 </section>:null;
 const v=mine?battle.pets[mine.id]:undefined;
 const sorties=sortiesOf(battle);
 const unfit=mine?unfitFor(battle,v):'';
 const pending=battle.manual??null,why=battle.banReason||unfit||(!mine||!v?'':pending?'还有一场自己出招的斗法没打完':battle.block??'');
 // 团体斗法: the pets fit to set out now, the one picked first
 const fit=fighters.filter(p=>!unfitFor(battle,battle.pets[p.id]));
 const manual=hand==='manual';
 const teamUp=(o:Opponent)=>{if(mine&&v)askTeam(open,battle,mine,fit,o,manual)};
 const challenge=(o:Opponent)=>{if(mine&&v)askChallenge(open,battle,mine,v,o,manual)};
 const opponents=[...battle.opponents].sort((x,y)=>Number(!!offReason(x))-Number(!!offReason(y))),listed=allOpponents?opponents:opponents.slice(0,shownOpponents);
 const canTeam=fit.length>1&&battle.opponents.some(o=>(o.team??0)>1),team=canTeam&&mode==='team';
 // 团战阵容: under each opponent in 团体战 mode; with no 团体战 to choose here (fewer than 2 fit), always
 const showLineup=team||!canTeam;
 // the one button that sets out against `o`: 团体战 · N 对 N in team mode, else 单挑 (挑战 when no team is possible)
 const goButton=(o:Opponent,cls:string)=>{const off=offReason(o);
  if(team){const n=Math.min(3,o.team??0,fit.length);return <button type="button" className={cls+' pb-team-go'} disabled={busy||!!why||n<2} onClick={()=>teamUp(o)}>{n<2?(n===0?'对方暂时不能应战':'对方只有 1 只能应战'):`团体战 · ${n} 对 ${n}`}</button>}
  return <button type="button" className={'secondary '+cls} disabled={busy||!!why||!!off} onClick={()=>challenge(o)}>{off||(canTeam?'单挑':'挑战')}</button>};
 const replayBox=replay&&<PetBattleReplay key={replay.id} log={replay} onClose={closeReplay} practice={{data,run,busy}}/>;
 if(!active)return replayBox||null;
 return <section className="pb-section" aria-label="斗法" data-seg={showing==='auto'?seg:undefined}>
  <div className="pet-mode pb-parts" role="group" aria-label="斗法内容">
   <button type="button" aria-pressed={showing==='auto'} onClick={()=>setPart('auto')}>自动斗法{battle.unseen>0&&<em className="pet-tab-news" aria-label={`${battle.unseen} 条新战报`}>{battle.unseen}</em>}</button>
   {duelShown&&<button type="button" aria-pressed={showing==='duel'} onClick={()=>setPart('duel')}>约战{duelNews&&<em className="pb-live" aria-label="有约战"/>}</button>}
   {practiceTab}
   {/* 首领战（2026-12-15 宗主：斗法里看不到首领战）：有一场在打、宗主能开、或打完还没隐藏的，斗法这一排就有入口 */}
   {raidShown&&<button type="button" aria-pressed={false} onClick={legacy}>首领战{lastRaid&&!raidOver&&<em className="pb-live" aria-label="首领战进行中"/>}</button>}
  </div>
  <FieldStrip view={battle.fields} accountId={data.me?.id}/>
  {practice}
  {/* kept mounted while another part is shown, so a search for an opponent goes on */}
  {duelShown&&<div hidden={showing!=='duel'}><DuelBlock battle={battle} run={run} busy={busy} active={showing==='duel'}/></div>}
  {showing==='auto'&&<>
  <div className="pet-mode pb-parts pb-segs" role="group" aria-label="自动斗法分组">{segs.map(([k,name])=>
   <button type="button" key={k} aria-pressed={seg===k} onClick={()=>setSeg(k)}>{name}
    {k==='foe'&&pending&&<em className="pet-tab-news" aria-label="有一场自己出招的斗法没打完">!</em>}
    {k==='log'&&battle.unseen>0&&<em className="pet-tab-news" aria-label={`${battle.unseen} 条新战报`}>{battle.unseen}</em>}</button>)}</div>
  <WinWindowBadge rows={battle.rewards?.winWindows} fine={battle.rewards?.fine}/>
  {/* 好看一点 (宗主 2026-12-11): the pet that sets out on a card of its own, the opponents as cards, the record as cards */}
  {mine&&v&&<div className={'pb-me'+(v.wounded?' hurt':'')}>
   <div className="pb-me-pet"><PetMark kind={mine.kind} stage={mine.stage} size="entry"/></div>
   <div className="pb-me-info"><b>{mine.name||label(mine.kind)}{news}</b><small>{label(mine.kind)} · {petStageNames[mine.stage]} Lv.{mine.level} · {battleElementLabel(mine.kind as never)}</small>
    <small className="pet-speed">{petSpeedLabel(mine)}</small>
    <div className="pb-me-hp"><HpBar hp={v.hp} max={v.max}/><span>{v.hp}/{v.max}</span></div></div>
   <div className="pb-me-foot"><span className="pb-pips" aria-hidden="true">{Array.from({length:sorties.cap},(_,i)=><i key={i} className={i<sorties.left?'on':''}/>)}</span>
    <b>还能出征 {sorties.left}/{sorties.cap} 次</b>{sorties.next&&<small>约 {waitText(Math.max(0,sorties.next-clock))}后回来 1 次</small>}<small className="pb-me-record">{v.wins} 胜 {v.losses} 负</small></div>
  </div>}
  {/* why it cannot set out, right under its own card */}
  {why&&(!pending||battle.banReason)&&<p className="pet-note pb-why" role="status">{battle.banReason?why+'，仍可使用练习模式。其他球友仍可挑战你，暂停期间不显示灵宠遇袭提醒。':why+'，现在不能出征。'}</p>}
  {fighters.length>1&&<div className="pb-pick" role="group" aria-label="出征的灵宠"><small>换出征的灵宠</small><div>{fighters.map(p=>{const f=battle.pets[p.id];
   return <button key={p.id} type="button" aria-pressed={p.id===mine?.id} onClick={()=>setPick(p.id)}><PetMark kind={p.kind} stage={p.stage} size="ring"/><span>{p.name||label(p.kind)}<small className="pb-pick-lv">{petStageNames[p.stage]} Lv.{p.level}</small><small className="pet-speed">{petSpeedLabel(p)}</small><HpBar hp={f.hp} max={f.max} small/></span></button>})}</div></div>}
  <SpeedHelp/>
  <GuardLineup battle={battle} fighters={fighters} open={open} busy={busy}/>
  {pending&&<div className="pb-manual"><span>和{pending.targetName}自己出招的斗法还没打完{pending.winOpenAtStart===true?' · 已锁定奖励时段':pending.winOpenAtStart===false?' · 开场不在奖励时段':' · 旧局在结算时核对原开场时间'}{pending.size>1?`（${pending.size} 对 ${pending.size}）`:''}</span><button type="button" className="primary" onClick={()=>openDuelRoom('battle:'+pending.id)}>继续</button></div>}
  {/* 斗法人机（宗主 2026-12-15）：同级打不过、低级没奖励时，和自己的三档傀儡过招 */}
  <BotBlock battle={battle} mine={mine as never} why={why} open={open} run={run} busy={busy} accountId={data.me?.id}/>
  {battle.opponents.length?<><div className="pb-sub-row"><h3 className="pb-sub">挑战谁 <small>{opponents.length} 位球友带着灵宠</small></h3>
   <div className="pb-view" role="group" aria-label="对手显示方式"><button type="button" aria-pressed={view==='card'} onClick={()=>setView('card')}>卡片</button><button type="button" aria-pressed={view==='list'} onClick={()=>setView('list')}>列表</button></div></div>
   {canTeam&&<div className="pb-modes" role="group" aria-label="挑战方式">
    <button type="button" aria-pressed={!team} onClick={()=>setMode('one')}><span className="pb-mode-pets" aria-hidden="true">{mine&&<PetMark kind={mine.kind} stage={mine.stage} size="ring"/>}</span><b>单挑</b><small>1 只对 1 只</small></button>
    <button type="button" className="team" aria-pressed={team} onClick={()=>setMode('team')}><span className="pb-mode-pets" aria-hidden="true">{[mine,...fit.filter(p=>p.id!==mine?.id)].slice(0,3).map(p=>p&&<PetMark key={p.id} kind={p.kind} stage={p.stage} size="ring"/>)}</span><b>团体战</b><small>2–3 只一起上</small></button>
   </div>}
   <div className="pb-modes pb-hands" role="group" aria-label="出招方式">
    <button type="button" aria-pressed={!manual} onClick={()=>setHand('auto')}><b>全自动</b><small>灵宠自己打，马上出结果</small></button>
    <button type="button" aria-pressed={manual} onClick={()=>setHand('manual')}><b>自己出招</b><small>像约战一样每招自己选</small></button>
   </div>
   {team&&<p className="pb-team-note">团体战：派 2–3 只轮流上场，对方也派同样只数；只算 1 次出征。在奖励时段开场，赢了按击倒只数减自己倒下的只数给灵兽币。</p>}
   {view==='list'?<ul className="pb-opponents">{listed.map(o=>
    <li key={o.playerId}><PetMark kind={o.kind} stage={o.stage} size="ring"/><div><b>{o.name}</b><small>{label(o.kind)} · {battleElementLabel(o.kind as never)} · {petStageNames[o.stage]} Lv.{o.level}{o.speed?' · 速度 '+speedText(o.speed):''}{o.standIn?' · 替补守家':''}{mine?` · ${relation(mine.kind,o.kind)}`:''}</small><HpBar hp={o.hp} max={o.max} small/>{showLineup&&<FoeLineup o={o}/>}</div>
     <div className="pet-actions"><button type="button" className="ghost" onClick={()=>setVisit(o.playerId)}>光顾</button>{goButton(o,'')}</div></li>)}</ul>
   :<ul className={'pb-foes'+(team?' team':'')}>{listed.map(o=>{
   const off=offReason(o),f=mine?elementFactor(mine.kind as never,o.kind as never):1;
   return <li key={o.playerId} className={off?'off':''}>
    <button type="button" className="pb-foe-visit" onClick={()=>setVisit(o.playerId)}>光顾</button>
    <PetMark kind={o.kind} stage={o.stage} size="entry"/><b>{o.name}</b><small>{label(o.kind)} · {battleElementLabel(o.kind as never)} · {petStageNames[o.stage]} Lv.{o.level}</small>
    {o.speed!==undefined&&<small className="pet-speed">速度 {speedText(o.speed)}</small>}
    <div className="pb-tags">{mine&&<em className={f>1?'up':f<1?'down':''}>{relation(mine.kind,o.kind)}</em>}{o.standIn&&<em>替补守家</em>}</div>
    <HpBar hp={o.hp} max={o.max} small/>
    {showLineup&&<FoeLineup o={o}/>}
    {goButton(o,'pb-foe-go')}</li>})}</ul>}
   {opponents.length>shownOpponents&&<button type="button" className="ghost pb-more" aria-expanded={allOpponents} onClick={()=>setAllOpponents(x=>!x)}>{allOpponents?'收起':`看全部 ${opponents.length} 位球友`}</button>}</>
   :<p className="pet-note pb-nofoe">还没有别的球友携带破壳的灵宠。</p>}
  {battle.battles.length>0&&<BattleJournal battles={battle.battles} expanded={allLogs} toggle={()=>setAllLogs(x=>!x)}
   selected={replayId===replay?.id?replayId:null} open={setReplayId} close={closeReplay}/>}
  <Fold label="斗法规则" note="出征次数、击倒和会心">
   <p className="pet-note">规则：出征次数最多攒 {battle.limits.sortieCap} 次，用掉的每 {battle.limits.sortieEvery} 分钟回来 1 次；气血不用管 {waitText(battle.limits.fullMinutes*60000)}从空到满；不限品阶；不限每天被挑战次数；出征打完一场{(battle.limits.restMinutes??1)>0?`喘口气 ${battle.limits.restMinutes??1} 分钟才能再出征`:'不用等就能再出征'}，被动守家不会重算冷却；守家实际掉血且未倒地、低于 40% 的灵宠暂不应战，倒地仍要恢复到 50% 才能被挑战；主动出征仍只要求 25% 气血并符合原条件。活动进行中也能斗法。按开场时刻判断，自动单挑、团体和自己出招只有在宗主设置的时段内才发胜利灵兽币，不设每日灵兽币上限。基础结算：时段内击倒对方得 {battle.rewards?.knockout??battleSpirit.knockout} 灵兽币，赢了亲密 +{battle.rewards?.affinity??battleSpirit.affinity}，出征输了扣 {battle.rewards?.fine??5} 灵兽币。</p>
   <p className="pet-note"><b>以大欺小</b>　{strideNote}{rewardScope}</p>
   <p className="pet-note">{critText}</p>
  </Fold>
  </>}
  {garden}
  {replayBox}
 </section>;
}

/** The owner of the club's tools (lib/domain/pet-battle.ts petReviveAll, petRevivePlayer, petPotionPrice, petBattleLimits
 * and the club overview), folded under 「宗主工具」 at the foot of the 灵宠园 page whichever tab is open. */
type OwnerToolProps={data:ClubData;open:CardContext['open'];busy:boolean;shopManagement?:ReactNode};
export function PetOwnerTools({data,open,busy,shopManagement}:OwnerToolProps){
 const battle=data.treasureShop.pets.battle as BattleView|undefined;
 return battle?.owner?<OwnerTools data={data} battle={battle} open={open} busy={busy} shopManagement={shopManagement}/>:null;
}
// 宗主印、卷宗、铜钱等用同一组静态线稿，不启动动画或加载图片。
const ownerMarks={
 ban:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM6 6l12 12',
 allow:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM8 12l3 3 5-6',
 moon:'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Zm-3-11v6m-3-3h6',
 crown:'M3 6l5 4 4-7 4 7 5-4-2 11H5ZM6 21h12',
 scroll:'M5 4h13a2 2 0 0 1 0 4h-1M17 6v12a2 2 0 0 0 4 0v-2H8v2a2 2 0 0 1-4 0V6a2 2 0 0 1 4 0v2H4M10 11h4m-4 3h4M6 20h13',
 rules:'M12 6a8 8 0 1 0 8 8 8 8 0 0 0-8-8Zm-2-4h4m-2 0v4m6 2 2-2m-8 4v4l3 2',
 trophy:'M6 4h12v5a6 6 0 0 1-12 0ZM6 6H2q0 6 5 6m11-6h4q0 6-5 6m-5 3v5m-4 1h8',
 pond:'M9 10Q7 6 12 2q5 4 3 8a4 4 0 0 1-6 0ZM2 15q2.5 2 5 0t5 0 5 0 5 0M2 19q2.5 2 5 0t5 0 5 0 5 0',
 coin:'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18ZM9.5 9.5h5v5h-5Z',
 shop:'M3 9l2-5h14l2 5M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M5 12v8h14v-8M10 20v-5h4v5',
 heal:'M12 21C9 18 2 14 2 9a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 5-7 9-10 12ZM9 12h6m-3-3v6',
 boost:'M5 18l7-7 7 7M5 11l7-7 7 7',
 tune:'M3 6h9m5 0h4M3 12h3m5 0h10M3 18h10m5 0h3M12 4h5v4h-5ZM6 10h5v4H6Zm7 6h5v4h-5Z',
 art:'M10 4Q11 12 18 13 11 14 10 22 9 14 2 13 9 12 10 4ZM18 2v7m-3.5-3.5h7',
 gift:'M3 8h18v4H3Zm2 4v9h14v-9M12 8v13m0-13C3 9 4 0 9 3q2 1 3 5 1-4 3-5c5-3 6 6-3 5Z',
 reset:'M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6m2-2v5l3 2',
 more:'M9 5l7 7-7 7',
};
function OwnerMark({icon,size=17}:{icon:keyof typeof ownerMarks;size?:number}){
 return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ownerMarks[icon]}/></svg>;
}

// 面板已标明身份，按钮只显示操作名；保留原来的完整无障碍名称和编辑器展开状态。
function OwnerAction({icon,kind='tile',onClick,disabled,expanded,children}:{
 icon:keyof typeof ownerMarks;kind?:'tile'|'link'|'gift'|'reset';onClick:()=>void;disabled?:boolean;expanded?:boolean;children:string;
}){
 return <button type="button" className={'pb-owner-action pb-owner-'+kind} onClick={onClick} disabled={disabled}
  aria-label={expanded===undefined?'宗主：'+children:undefined} aria-expanded={expanded} aria-haspopup={expanded===undefined?'dialog':undefined}>
  <OwnerMark icon={icon}/><span>{children}</span>
  {(kind==='gift'||kind==='reset')&&<small>需确认</small>}
  {kind!=='tile'&&<OwnerMark icon="more" size={15}/>}
 </button>;
}
function OwnerEggs(props:{data:ClubData;open:CardContext['open'];busy:boolean}){
 const [shown,setShown]=useState(false);
 return <div className="pb-owner-group pb-owner-egg">
  <OwnerAction icon="gift" disabled={props.busy} expanded={shown} onClick={()=>setShown(!shown)}>灵蛋管理</OwnerAction>
  {shown&&<Deferred><EggManager {...props}/></Deferred>}
 </div>;
}
// 复用主界面传入的懒加载面板，只有宗主展开后才挂载；这里只管灵兽币那一边（灵兽币、灵宠道具、球友囊中灵兽币）。
function ShopManagement({busy,children}:{busy:boolean;children:ReactNode}){
 const [expanded,setExpanded]=useState(false);
 return <div className="pb-owner-group pb-shop">
  <OwnerAction icon="shop" expanded={expanded} disabled={busy} onClick={()=>setExpanded(value=>!value)}>灵兽币管理</OwnerAction>
  {expanded&&<Deferred>{children}</Deferred>}
 </div>;
}
function OwnerTools({data,battle,open,busy,shopManagement}:OwnerToolProps&{battle:BattleView}){
 const reviveAll=()=>open('赏赐全员回满','petReviveAll',{},[],()=>({}),'所有球友背包中的破壳灵宠马上回满气血、解除重伤，不用他们的还魂丹，也不扣灵兽币。球友打开网站时会收到宗门赏赐提醒。会记入宗门事务记录。');
 // 「赐予」是长期权限，与下方的一次性恢复不同。不预选球友，避免误操作。
 const healTargets=data.treasureShop.pets.healTargets,canGrant=healTargets?.filter(t=>!t.granted)??[],canRevoke=healTargets?.filter(t=>t.granted)??[];
 const grantHealing=(granted:boolean)=>{
  const choices=granted?canGrant:canRevoke;
  open(granted?'赐予随时回血':'收回随时回血','petHealGrant',{playerId:''},[
   {key:'playerId',label:'球友',type:'select',invalid:v=>!v,options:choices.map(t=>[t.playerId,t.name+(t.stale?'（已停用或换绑）':'')] as [string,string])},
  ],x=>{
   const playerId=String(x.playerId??'');
   if(!choices.some(t=>t.playerId===playerId))throw new Error('请选择球友');
   return {playerId,granted};
  },granted?'这位球友可在自家灵宠的气血条下反复一键回满，不耗灵兽币和丹药。出战时不能用。权限长期有效，直到宗主收回。':'已赐予 '+canRevoke.length+' 位球友。收回所选球友的权限后，已经恢复的气血不变，仍可正常服药和自然恢复。');
 };
 // 宗主恢复一位球友的灵宠 (petRevivePlayer): pick the member; the hurt ones are listed first
 const targets=battle.reviveTargets??[];
 const reviveOne=()=>open('恢复球友灵宠','petRevivePlayer',{playerId:targets[0]?.playerId??''},[
   {key:'playerId',label:'球友',type:'select',options:targets.map(t=>[t.playerId,`${t.name}（${t.pets} 只${t.wounded?`，${t.wounded} 只重伤`:t.hurt?`，${t.hurt} 只没满血`:'，都满血'}）`])}],
  x=>({playerId:String(x.playerId)}),'这位球友背包中的破壳灵宠马上回满气血、解除重伤，不用这位球友的还魂丹，也不扣灵兽币。只有这位球友会收到宗门赏赐提醒。会记入宗门事务记录。');
 // 宗主重置出征和防守次数 (petBattleReset): tick the members, all ticked at first (全选 / 清空); all of them means everyone
 const resetOptions:[string,string][]=(battle.reviveTargets??[]).map(t=>[t.playerId,t.name]);
 const reset=()=>open('重置出征和防守次数','petBattleReset',{playerIds:resetOptions.map(o=>o[0])},[{key:'playerIds',label:'重置哪些球友',type:'checklist',options:resetOptions,selectAll:true}],
  x=>{const ids=Array.isArray(x.playerIds)?x.playerIds.map(String):[];if(!ids.length)throw new Error('请至少选一位球友');return ids.length===resetOptions.length?{}:{playerIds:ids}},'今天和本周已经出征的次数、每只灵宠今天已经被挑战的次数都清零，马上可以再出征、再被挑战。营救每天一次不受影响。会记入宗门事务记录。');
 // 宗主提升球友灵宠 (petOwnerBoost): pick one hatched pet; raise its stage, its 亲密 level, or both (blank = as it is)
 const boost=battle.boostTargets??[],stageNames:Record<string,string>={baby:'幼崽',adult:'成年',ascend:'化形'};
 const raise=()=>open('提升球友灵宠','petOwnerBoost',{pet:boost[0]?`${boost[0].playerId}|${boost[0].petId}`:'',stage:'',level:''},[
   {key:'pet',label:'灵宠',type:'select',options:boost.map(t=>[`${t.playerId}|${t.petId}`,`${t.player} · ${t.name||t.label}（${t.label}，${stageNames[t.stage]} Lv.${t.level}）`])},
   {key:'stage',label:'品阶提升到',type:'select',options:[['','不变'],['adult','成年'],['ascend','化形']]},
   {key:'level',label:'亲密等级提升到（Lv.1–100，留空不变）',type:'number',min:1,max:100,step:1,optional:true}],
  x=>{const [playerId,petId]=String(x.pet).split('|'),level=x.level===''||x.level===undefined||x.level===null?undefined:Number(x.level);
   if(!x.stage&&level===undefined)throw new Error('请选品阶或填亲密等级');
   return {playerId,petId,...(x.stage?{stage:String(x.stage)}:{}),...(level!==undefined?{level}:{})}},
  '只升不降：不看局数和亲密，不用化形丹，也不扣任何人的灵兽币。背包灵宠升品阶后气血回满、解除重伤，仓库灵宠保留原气血。亲密直接设到那一级的起点。会记入宗门事务记录。');
 const fruit=data.treasureShop.pets.fruit,eggPrice=data.treasureShop.pets.eggPrice,pokePrice=data.treasureShop.pets.pokeEgg?.price,kunlunPrice=data.treasureShop.pets.kunlunEgg?.price,xiongshuiPrice=data.treasureShop.pets.xiongshuiEgg?.price??data.treasureShop.pets.xiongshuiEggPrice,beastPrice=data.treasureShop.pets.beastEgg?.price,quickenPrice=data.treasureShop.pets.quicken?.price,wisdomPrice=battle.learning?.wisdom.price,peachPrice=data.treasureShop.pets.peach?.price,naturePrice=data.treasureShop.pets.natureItem?.price;
 const prices=()=>open('灵宠道具价格','petPotionPrice',{heal:battle.potions.heal.price,revive:battle.potions.revive.price,...(fruit?{fruit:fruit.price}:{}),...(eggPrice!==undefined?{egg:eggPrice}:{}),...(pokePrice!==undefined?{pokeEgg:pokePrice}:{}),...(kunlunPrice!==undefined?{kunlunEgg:kunlunPrice}:{}),...(xiongshuiPrice!==undefined?{xiongshuiEgg:xiongshuiPrice}:{}),...(beastPrice!==undefined?{beastEgg:beastPrice}:{}),...(quickenPrice!==undefined?{quicken:quickenPrice}:{}),...(wisdomPrice!==undefined?{wisdom:wisdomPrice}:{}),...(peachPrice!==undefined?{peach:peachPrice}:{}),...(naturePrice!==undefined?{nature:naturePrice}:{}),...(battle.buffs?{raidBuff:battle.buffs.raid.price,regenBuff:battle.buffs.regen.price}:{})},[
   {key:'heal',label:`${battle.potions.heal.name}价格（灵兽币）`,type:'number',min:1,max:100000,step:1},{key:'revive',label:`${battle.potions.revive.name}价格（灵兽币）`,type:'number',min:1,max:100000,step:1},
   ...(fruit?[{key:'fruit',label:`${fruit.name}价格（灵兽币一个）`,type:'number' as const,min:1,max:100000,step:1}]:[]),
   ...(eggPrice!==undefined?[{key:'egg',label:'灵蛋价格（灵兽币一颗）',type:'number' as const,min:1,max:100000,step:1}]:[]),
   ...(pokePrice!==undefined?[{key:'pokeEgg',label:'宝可梦灵蛋价格（灵兽币一颗）',type:'number' as const,min:1,max:100000,step:1}]:[]),
   ...(kunlunPrice!==undefined?[{key:'kunlunEgg',label:'昆仑灵蛋价格（灵兽币一颗）',type:'number' as const,min:1,max:100000,step:1}]:[]),
   // 凶水灵蛋九婴首领战一打完就上架，宗主可以先定好价格
   ...(xiongshuiPrice!==undefined?[{key:'xiongshuiEgg',label:'凶水灵蛋价格（灵兽币一颗，凶水 · 九婴首领战打完上架）',type:'number' as const,min:1,max:100000,step:1}]:[]),
   ...(beastPrice!==undefined?[{key:'beastEgg',label:'异兽灵蛋价格（灵兽币一颗，开出五只新灵宠之一）',type:'number' as const,min:1,max:100000,step:1}]:[]),
   ...(quickenPrice!==undefined?[{key:'quicken',label:'催灵火价格（灵兽币一把）',type:'number' as const,min:1,max:100000,step:1}]:[]),
   ...(wisdomPrice!==undefined?[{key:'wisdom',label:'悟道丹价格（灵兽币一颗）',type:'number' as const,min:1,max:100000,step:1}]:[]),
   ...(peachPrice!==undefined?[{key:'peach',label:'蟠桃价格（灵兽币一个）',type:'number' as const,min:1,max:100000,step:1}]:[]),
   ...(naturePrice!==undefined?[{key:'nature',label:'洗心丹价格（灵兽币一颗，换一次性格）',type:'number' as const,min:1,max:100000,step:1}]:[]),
   ...(battle.buffs?[{key:'raidBuff',label:`${battle.buffs.raid.name}价格（灵兽币一颗，首领战伤害 ×2 一小时）`,type:'number' as const,min:1,max:100000,step:1},{key:'regenBuff',label:`${battle.buffs.regen.name}价格（灵兽币一颗，回气血 ×2 一小时）`,type:'number' as const,min:1,max:100000,step:1}]:[])],
  x=>({heal:Number(x.heal),revive:Number(x.revive),...(x.fruit!==undefined?{fruit:Number(x.fruit)}:{}),...(x.egg!==undefined?{egg:Number(x.egg)}:{}),...(x.pokeEgg!==undefined?{pokeEgg:Number(x.pokeEgg)}:{}),...(x.kunlunEgg!==undefined?{kunlunEgg:Number(x.kunlunEgg)}:{}),...(x.xiongshuiEgg!==undefined?{xiongshuiEgg:Number(x.xiongshuiEgg)}:{}),...(x.beastEgg!==undefined?{beastEgg:Number(x.beastEgg)}:{}),...(x.quicken!==undefined?{quicken:Number(x.quicken)}:{}),...(x.wisdom!==undefined?{wisdom:Number(x.wisdom)}:{}),...(x.peach!==undefined?{peach:Number(x.peach)}:{}),...(x.nature!==undefined?{nature:Number(x.nature)}:{}),...(x.raidBuff!==undefined?{raidBuff:Number(x.raidBuff)}:{}),...(x.regenBuff!==undefined?{regenBuff:Number(x.regenBuff)}:{})}),'改价从下一次购买起生效，已经存着的丹药、灵果、蟠桃、灵蛋和赏赐的催灵火不受影响；球友正开着旧价格的确认框时会提示刷新。会记入宗门事务记录。');
 const banTargets=battle.banTargets??[],bannedCount=banTargets.filter(t=>t.banned).length;
 const manageBan=(banned:boolean)=>{
  const choices=banTargets.filter(t=>t.banned!==banned);
  open(banned?'暂停斗法资格':'恢复斗法资格','petBattleBan',{playerId:'',banned},[
   {key:'playerId',label:'球友',type:'select',options:[['','请选择球友'],...choices.map(t=>[t.playerId,t.name] as [string,string])]},
  ],x=>{const playerId=String(x.playerId??'');if(!choices.some(t=>t.playerId===playerId))throw new Error('请选择球友');return {playerId,banned}},
  banned?'这位球友不能主动出征或参加新约战。其他球友仍可挑战，灵宠照常守家，暂停期间不显示灵宠遇袭提醒。已经开打的场次照常结算；练习、首领战、养成和打球不受影响。此操作可随时撤销，并记入宗门事务记录。':'恢复后可以主动出征和约战，保留期内的遇袭提醒重新可见。不会补发先前取消的约战邀请。此操作会记入宗门事务记录。');
 };
 const L=battle.limits;
 const limits=()=>open('出征次数、冷却和回血','petBattleLimits',{sortieCap:L.sortieCap,sortieEvery:L.sortieEvery,fullMinutes:L.fullMinutes,challengedPerDay:L.challengedPerDay,restMinutes:L.restMinutes??1},[
   {key:'sortieCap',label:'出征次数最多攒几次',type:'number',min:1,max:20,step:1},{key:'sortieEvery',label:'用掉的出征次数每几分钟回来 1 次',type:'number',min:1,max:720,step:1},
   {key:'fullMinutes',label:'气血只靠时间从空到满要几分钟',type:'number',min:10,max:4320,step:1},{key:'restMinutes',label:'出征打完一场喘口气（冷却）几分钟，0 是不用等；被动守家不重算',type:'number',min:0,max:120,step:1}],
  x=>({sortieCap:Number(x.sortieCap),sortieEvery:Number(x.sortieEvery),fullMinutes:Number(x.fullMinutes),challengedPerDay:Number(x.challengedPerDay??L.challengedPerDay),restMinutes:Number(x.restMinutes)}),'马上生效，对所有球友都一样。回血按气血上限的比例算，幼崽、成年、化形都一样快；带着打球、灵果和丹药另外回血。营救不占出征次数。会记入宗门事务记录。');
 // 斗法场地（v72，2026-12-15）：只有宗主能改；副宗主看不到这一项
 const FV=battle.fields;
 const fieldSettings=()=>FV&&open('斗法场地','petFields',{enabled:FV.off?'off':'on',fixed:FV.fixed?.field??'',hours:'',...Object.fromEntries(fieldIds.map(id=>['w_'+id,FV.weights[id]]))},[
   {key:'enabled',label:'场地开关',type:'select',options:[['on','开启：每场随机一块场地'],['off','关闭：每场都是平地']]},
   {key:'fixed',label:FV.fixed?`固定一块场地（现在固定为「${fields[FV.fixed.field].name}」，到 ${new Date(FV.fixed.until).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}）`:'固定一块场地（活动、比赛日用）',type:'select',options:[['','不固定，按下面的权重随机'],...fieldIds.map(id=>[id,fields[id].name] as [string,string])]},
   {key:'hours',label:'固定几小时（1–72，固定场地时必填）',type:'number',min:1,max:72,step:1,optional:true},
   ...fieldIds.map(id=>({key:'w_'+id,label:`${fields[id].name}出现权重（默认 ${fields[id].weight}，0 是不出现）`,type:'number' as const,min:0,max:100,step:1}))],
  x=>{const fixed=String(x.fixed??''),hours=x.hours===''||x.hours===undefined||x.hours===null?undefined:Number(x.hours);
   if(fixed&&!hours)throw new Error('固定场地要填几小时');
   return {enabled:x.enabled!=='off',weights:Object.fromEntries(fieldIds.map(id=>[id,Number(x['w_'+id])])),fixed:fixed?{field:fixed,hours}:null}},
  '每场开打时按权重随机抽一块场地，权重越大越常出现（默认：平地和五行场地各 12，特殊场地各 6，稀有场地各 2）。约战开打才揭晓，出征、团体、自己出招和营救也一样；首领战不受场地影响。从下一场起生效，打完的战报照原来的场地回放。会记入宗门事务记录。');
 const R=battle.rewards??{knockout:battleSpirit.knockout,affinity:battleSpirit.affinity,fine:5,winWindows:[]};
 const schedule=data.treasureShop.pets.dungeonHours;
 const dungeon=()=>open('暮羽开放时段','petDungeonHours',{windows:schedule?.windows??null},[
  {key:'windows',label:'暮羽异闻入场时段',control:(value,change)=><WinWindowsEditor value={value??defaultDungeonWindows} onChange={change} onResetDungeon={()=>change(null)}/>,invalid:invalidWinWindows}],
  x=>({revision:schedule?.revision??0,windows:x.windows}),
  '仅影响暮羽异闻，不改变斗法奖励。默认每天 '+defaultDungeonWindows.map(r=>r.start+'–'+r.end).join('、')+'。清空并保存可暂停入场，恢复默认也需保存。已发回执仍按原期限结算，不补发奖励。');
 const rewards=()=>open('斗法奖励','petBattleRewards',{knockout:R.knockout,affinity:R.affinity,fine:R.fine,winWindows:R.winWindows??[]},[
   {key:'winWindows',label:'胜利灵兽币时段',control:(value,change)=><WinWindowsEditor value={value} onChange={change}/>,invalid:invalidWinWindows},
   {key:'knockout',label:'时段内击倒对方得几灵兽币',type:'number',min:0,max:1000,step:1},{key:'affinity',label:'赢了灵宠亲密加几',type:'number',min:0,max:100,step:1},
   {key:'fine',label:'出征输了扣几灵兽币（时段外也扣，守家和营救不扣）',type:'number',min:0,max:1000,step:1}],
  x=>({knockout:Number(x.knockout),affinity:Number(x.affinity),fine:Number(x.fine),winWindows:x.winWindows}),'自动单挑、团体和自己出招按开场时段结算，时段内不设每日灵兽币上限。时段外仍可斗法，亲密和罚款照旧。约战、首领战、红包和其他收入不受影响。');
 // 斗法人机奖励（宗主 2026-12-15）：三档傀儡赢了得、输了扣的灵兽币
 const BR=battle.bots?.rewards??defaultBotRewards;
 const botRewards=()=>open('人机奖励','petBotRewards',Object.fromEntries(botTiers.flatMap((t,i)=>[['win_'+t,BR.win[i]],['fine_'+t,BR.fine[i]]])),
  botTiers.flatMap(t=>[{key:'win_'+t,label:`${botTierInfo[t].name}：赢了得几灵兽币`,type:'number' as const,min:0,max:botRewardMax,step:1},{key:'fine_'+t,label:`${botTierInfo[t].name}：输了扣几灵兽币`,type:'number' as const,min:0,max:botRewardMax,step:1}]),
  x=>({win:botTiers.map(t=>Number(x['win_'+t])),fine:botTiers.map(t=>Number(x['fine_'+t]))}),
  `每位道友斗法里的三档傀儡（简单、普通、困难）。默认赢 ${defaultBotRewards.win.join(' / ')}、输扣 ${defaultBotRewards.fine.join(' / ')}。不看胜利灵兽币时段和以大欺小；输了余额不够只扣到 0。保存后下一场起生效。`);
 const weeklyReward=()=>open('山海试炼奖励','petWeeklyReward',{coins:data.treasureShop.pets.weeklyRewardCoins},[
  {key:'coins',label:'首次通关奖励（灵兽币，0 为无奖励）',type:'number',min:0,max:weeklyMaxCoins,step:1},
 ],v=>({coins:Number(v.coins)}),'只影响保存后首次通关的球友；已通关的按原有奖励领取。与正式斗法、落羽潭和暮羽异闻奖励独立。');
 const [studio,setStudio]=useState<'native'|'new'|null>(null);
 const [editTarn,setEditTarn]=useState(false),[storyLogs,setStoryLogs]=useState(false);
 const [overview,setOverview]=useState(false),[peek,setPeek]=useState<Log|null>(null);
 return <>
  <Fold label={<><OwnerMark icon="crown" size={18}/>宗主工具</>} className="pb-owner-fold">
   {data.me?.isOwner===true&&<OwnerEggs key={'eggs:'+data.me.id} data={data} open={open} busy={busy}/>}
   <div className="pb-owner-group" role="group" aria-label="斗法与奖励">
    <div className="pb-owner-heading"><b>斗法与资格</b>
     {battle.overview&&<OwnerAction kind="link" icon="scroll" onClick={()=>setOverview(true)}>全宗斗法与光顾</OwnerAction>}
    </div>
    <OwnerAction icon="rules" disabled={busy} onClick={limits}>出征次数、冷却和回血</OwnerAction>
    {FV&&<OwnerAction icon="moon" disabled={busy} onClick={fieldSettings}>{'斗法场地（'+(FV.off?'已关闭':FV.fixed?'固定'+fields[FV.fixed.field].name:'随机')+'）'}</OwnerAction>}
    <div className="pb-owner-pair">
     <OwnerAction icon="ban" disabled={busy||banTargets.length===bannedCount} onClick={()=>manageBan(true)}>暂停斗法资格</OwnerAction>
     <OwnerAction icon="allow" disabled={busy||!bannedCount} onClick={()=>manageBan(false)}>{'恢复斗法资格（'+bannedCount+'）'}</OwnerAction>
    </div>
    <div className="pb-owner-band"><b>副本与奖励</b></div>
    <div className="pb-owner-pair">
     <OwnerAction icon="trophy" disabled={busy} onClick={rewards}>斗法奖励</OwnerAction>
     <OwnerAction icon="pond" expanded={editTarn} disabled={busy} onClick={()=>{setStudio(null);setEditTarn(!editTarn)}}>落羽潭奖励</OwnerAction>
    </div>
    <OwnerAction icon="moon" disabled={busy} onClick={dungeon}>暮羽开放时段</OwnerAction>
    <div className="pb-owner-pair">
     <OwnerAction icon="trophy" disabled={busy} onClick={weeklyReward}>山海试炼奖励</OwnerAction>
     <OwnerAction icon="scroll" onClick={()=>setStoryLogs(true)}>剧情参与记录</OwnerAction>
    </div>
    <OwnerAction icon="trophy" disabled={busy} onClick={botRewards}>人机奖励</OwnerAction>
    {editTarn&&<Deferred><TarnEditor key={data.treasureShop.pets.tarnRewards?.revision??0} saved={data.treasureShop.pets.tarnRewards} exchange={data.treasureShop.pets.tarnExchange} open={open} busy={busy} close={()=>setEditTarn(false)}/></Deferred>}
   </div>
   <div className="pb-owner-group" role="group" aria-label="灵宠与技能">
    <div className="pb-owner-heading"><b>灵宠与技能</b>
     <OwnerAction kind="link" icon="coin" disabled={busy} onClick={prices}>灵宠道具价格</OwnerAction>
    </div>
    {healTargets&&<div className="pb-owner-pair">
     <OwnerAction icon="heal" disabled={busy||!canGrant.length} onClick={()=>grantHealing(true)}>赐予随时回血</OwnerAction>
     <OwnerAction icon="reset" disabled={busy||!canRevoke.length} onClick={()=>grantHealing(false)}>收回随时回血</OwnerAction>
    </div>}
    {(targets.length>0||boost.length>0)&&<div className="pb-owner-pair">
     {targets.length>0&&<OwnerAction icon="heal" disabled={busy} onClick={reviveOne}>恢复球友灵宠</OwnerAction>}
     {boost.length>0&&<OwnerAction icon="boost" disabled={busy} onClick={raise}>提升球友灵宠</OwnerAction>}
    </div>}
    <div className="pb-owner-pair">
     <OwnerAction icon="tune" expanded={studio==='native'} onClick={()=>{setEditTarn(false);setStudio(studio==='native'?null:'native')}}>技能调校</OwnerAction>
     <OwnerAction icon="art" expanded={studio==='new'} onClick={()=>{setEditTarn(false);setStudio(studio==='new'?null:'new')}}>秘术制作器</OwnerAction>
    </div>
    {studio&&<Deferred><SkillStudio key={studio} tab={studio} studio={battle.learning?.studio} open={open} busy={busy} close={()=>setStudio(null)}/></Deferred>}
   </div>
   {data.me?.isOwner&&shopManagement&&<ShopManagement key={'shop:'+data.me.id} busy={busy}>{shopManagement}</ShopManagement>}
   <div className="pb-owner-confirm" role="group" aria-label="需确认的宗门操作">
    <OwnerAction kind="gift" icon="gift" disabled={busy} onClick={reviveAll}>赏赐全员回满</OwnerAction>
    <OwnerAction kind="reset" icon="reset" disabled={busy} onClick={reset}>重置出征和防守次数</OwnerAction>
   </div>
  </Fold>
  {storyLogs&&<Deferred><StoryLogs key={data.me.id} accountId={data.me.id} close={()=>setStoryLogs(false)}/></Deferred>}
  {overview&&battle.overview&&<Deferred><ClubOverview view={battle.overview} onClose={()=>setOverview(false)} onReplay={log=>{setOverview(false);setPeek(log)}}/></Deferred>}
  {peek&&(peek.team?<TeamReplay log={peek} onClose={()=>{setPeek(null);setOverview(true)}}/>:<BattleReplay log={peek} onClose={()=>{setPeek(null);setOverview(true)}}/>)}
 </>;
}

/** 收件箱与灵宠园打开相同的战报，不复制战斗数据或逻辑。 */
export type ReportPracticeContext={data:ClubData;run:Run;busy:boolean};
type ReplayProps={log:Log;onClose:()=>void;onPractice?:()=>void;practiceError?:boolean};
export function PetBattleReplay(props:Omit<ReplayProps,'onPractice'|'practiceError'>&{practice?:ReportPracticeContext}){
 const {log,onClose,practice}=props;
 const [preset,setPreset]=useState<PracticePreset|null>(null),[failed,setFailed]=useState(false);
 const battle=practice?.data.treasureShop?.pets?.battle;
 const viewer=log.side;
 const openPractice=practice&&battle&&log.v<=battleRulesVersion?()=>{
  try{
   const next=practiceFromBattle(log,viewer,battle.learning?.studio);
   if(next){setFailed(false);setPreset(next)}else setFailed(true);
  }catch{setFailed(true)}
 }:undefined;
 const Replay=log.team?TeamReplay:BattleReplay;
 return preset&&practice&&battle
  ?<ReportPracticeScreen preset={preset} practice={practice} battle={battle} back={()=>setPreset(null)}/>
  :<Replay log={log} onClose={onClose} onPractice={openPractice} practiceError={failed}/>;
}
function ReportPracticeScreen({practice,preset,battle,back}:{practice:ReportPracticeContext;preset:PracticePreset;battle:BattleView;back:()=>void}){
 const title=useRef<HTMLButtonElement>(null);
 useEffect(()=>{const release=holdReplayOpen();title.current?.focus();return release},[]);
 return <div className="pb-replay" role="dialog" aria-modal="true" aria-label="原阵容演武" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();back()}}}>
  <div className="pb-replay-box pb-practice-box">
   <div className="pd-top"><b>原阵容演武</b><button ref={title} type="button" className="ghost" onClick={back}>返回战报</button></div>
   <Deferred><Practice pets={[]} opponents={[]} learning={battle.learning?{...battle.learning,pets:{}}:undefined} fullAt={battle.practice?.fullAt??0} run={practice.run} busy={practice.busy} preset={preset}/></Deferred>
  </div>
 </div>;
}
function ReviewPanel({review,side,onPractice,practiceError}:{review:BattleReview|undefined;side:0|1;onPractice?:()=>void;practiceError?:boolean}){
 return <section className="pb-review" aria-label="战报复盘">
  <div className="pb-review-heading"><b>战报复盘</b>{onPractice&&<button type="button" className="secondary" onClick={onPractice}>原阵容去演武</button>}</div>
  {review?<><p>{review.settled}{review.first!==undefined?' 首个记载招式由'+(review.first===side?'我方':'对方')+'使出。':''}</p>{review.moments.length>0&&<ol>{review.moments.map(x=><li key={x.at}>
   <strong>{x.at} · {x.who===side?'我方':'对方'} · {x.what}</strong>{x.facts.length>0&&<small>{[...new Set(x.facts)].join(' · ')}</small>}
  </li>)}</ol>}</>:<p>这份战报没有可核对的回合细节，不推测过程。</p>}
  {onPractice&&<small>想试不同打法？去演武先只换一招，或只调上阵顺序，再比对结果。不耗正式出征次数。</small>}
  {practiceError&&<p role="alert">战报资料不足，无法带入演武。</p>}
 </section>;
}

/** The replay: the arena in an iframe, the two health bars and what each step did, one step at a time. */
function BattleReplay({log,onClose,onPractice,practiceError}:ReplayProps){
 useEffect(()=>holdReplayOpen(),[]);
 const result=useMemo(()=>{
  try{return reviewVersion(log.v)?fight(log.attacker,log.defender,log.seed,log.v,{explainMisses:true,field:log.field}):null}catch{return null}
 },[log]);
 const review=useMemo(()=>battleReview(log,result),[log,result]);
 // fought under rules newer than this page knows: the site was updated after the page loaded, so a refresh shows it
 const newer=log.v>battleRulesVersion;
 const frame=useRef<HTMLIFrameElement>(null),[ready,setReady]=useState(false),[flat,setFlat]=useState<ArenaFallback>(false),[at,setAt]=useState(-1);
 // 再看一遍时重建舞台，沿用当前倍速。
 const [speed,setSpeed]=useState(1),[take,setTake]=useState(0);
 // 每一步的记录播完才看（宗主 2026-12-16）：播的时候只留舞台和当前这一步，播完点「查看对战记录」展开整场
 const [logOpen,setLogOpen]=useState(false);
 const timing=useRef({index:-1,remaining:0});
 const again=()=>{timing.current.index=-1;setTake(x=>x+1);setFlat(false);setReady(false);setAt(-1);setLogOpen(false)};
 const steps=useMemo(()=>result?.steps??[],[result]),done=!result||at>=steps.length;
 const names=[log.side===0?'你的'+(log.attacker.name||label(log.attacker.kind)):log.attackerName+'的'+label(log.attacker.kind),log.side===1?'你的'+(log.defender.name||label(log.defender.kind)):log.defenderName+'的'+label(log.defender.kind)];
 const post=useCallback((m:Record<string,unknown>)=>frame.current?.contentWindow?.postMessage(m,location.origin),[]);
 useEffect(()=>{
  const listen=(e:MessageEvent)=>{if(e.origin!==location.origin||e.source!==frame.current?.contentWindow||!e.data)return;
   if(e.data.type==='arena:ready')setReady(true);else if(e.data.type==='arena:nowebgl'||e.data.type==='arena:error'){setFlat(e.data.type==='arena:nowebgl'?'nowebgl':'error');setReady(true)}};
  addEventListener('message',listen);return()=>removeEventListener('message',listen);
 },[]);
 // iframe 整页没取到时不会发 arena:error。只为当前这一轮等一次，跳过、重试或关闭都取消。
 useEffect(()=>{
  const pending=frame.current;if(!pending||done||ready)return;
  const timer=setTimeout(()=>{if(frame.current===pending){setFlat('error');setReady(true)}},arenaWaitMs);
  return()=>clearTimeout(timer);
 },[done,ready,take]);
 // 场地（v72）：先揭晓场地，再开始播招式
 const [revealing,setRevealing]=useState(()=>fieldAt(log.field,log.v)!=='plain'),revealed=()=>setRevealing(false);
 useEffect(()=>{if(ready&&at<0&&!revealing){const t=setTimeout(()=>setAt(0),500);return()=>clearTimeout(t)}},[ready,at,revealing]);
 useEffect(()=>{if(ready)post({type:'arena:speed',speed})},[ready,post,speed]);
 useEffect(()=>{
  if(at<0||!result)return;
  if(at>=steps.length){post({type:'arena:end',winner:result.winner});return}
  const s=steps[at];
  post({type:'arena:step',by:s.by,move:s.field?undefined:s.move,...spiritFacts(s,s.by===0?log.attacker:log.defender,log.v),...moonFacts(s.by===0?log.attacker:log.defender,s,log.v),...hitFacts(s.hits),...charmFacts(s,s.by),poison:!!s.burn&&s.name==='中毒',passive:s.passive,hit:!!s.hits?.length&&!s.burn,heal:!!s.heal||!!s.clearHeal,burn:!!s.burn,stunned:!!s.stunned,foiled:!!s.foiled,down:!!s.down,rise:!!s.rise,downSide:1-s.by,clear:s.clear});
 },[at,result,steps,post,log]);
 // 改变倍速只重排剩余时长，不重新发送当前招式。
 useEffect(()=>{
  const s=steps[at];if(!s)return;
  if(timing.current.index!==at)timing.current={index:at,remaining:s.down||s.rise?1700:1250};
  const stamp=performance.now(),pending=timing.current;
  const t=setTimeout(()=>{pending.index=-1;setAt(at+1)},pending.remaining/speed);
  return()=>{clearTimeout(t);pending.remaining=Math.max(0,pending.remaining-(performance.now()-stamp)*speed)};
 },[at,steps,speed]);
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose()};addEventListener('keydown',key);return()=>removeEventListener('keydown',key)},[onClose]);
 const shown=at<0?null:steps[Math.min(at,steps.length-1)];
 // at the end, the winner's 气血 as it was kept: 赢了回血 (winnerHp) puts some of what it lost back
 // from v19 a win over a lower stage or level brings less back (rewardShare)
 const pair=[log.attacker,log.defender],share=log.v>=levelBully.since?rewardShare(pair[log.winner]!,pair[1-log.winner]!,log.v):1;
 const healed=done&&result&&log.at>=winnerHealSince?winnerHpAt(log.at,log.winner,[log.attacker.hp,log.defender.hp][log.winner]!,result.hp[log.winner]!,[log.attacker.max,log.defender.max][log.winner]!,share):undefined;
 const hp=done&&result?result.hp.map((x,i)=>i===log.winner&&healed!==undefined?healed:x):shown?shown.hp:[log.attacker.hp,log.defender.hp];
 const back=healed!==undefined&&result&&healed>result.hp[log.winner]!?(log.at>=winnerMaxSince&&!(log.winner===1&&healed===log.defender.hp)?`${names[log.winner]}赢了，回复上限 ${rewardPercent(winnerMaxShare*share)} 的气血，现在 ${healed}。`:log.winner===1?`${names[1]}守住了家，气血回到开打前的 ${healed}。`:`${names[0]}赢了，补回这场掉的一半气血，现在 ${healed}。`):'';
 const won=log.winner===log.side;
 const src=arenaSrc(log.attacker,log.defender,log.v,log.field);
 return <div className="pb-replay" role="dialog" aria-modal="true" aria-label="斗法回放">
  <div className="pb-replay-box" data-playing={done?undefined:''}>
   <div className="pb-replay-bars">{[log.attacker,log.defender].map((f,i)=><div key={i} className={i===1?'right':''}><b>{names[i]}</b><small>{petStageNames[f.stage]} Lv.{f.level} · {hp[i]}/{f.max}</small><HpBar hp={hp[i]} max={f.max} chip/></div>)}</div>
   {result&&<div className="pb-arena">{!flat&&<iframe key={take} ref={frame} src={src} title="斗法回放"/>}
    {shown&&!done&&<StepFloats key={at} step={shown} speed={speed}/>}{!done&&<button type="button" className="pb-skip" onClick={()=>setAt(steps.length)}>跳过</button>}
    {flat&&<div className="pd-flat">{pair.map((pet,i)=><span key={i} className={'pd-flat-pet'+(i?' right':'')}><PetMark kind={pet.kind} stage={pet.stage} size="entry"/></span>)}</div>}
    {(flat||!ready&&!done)&&<ReplayNotice flat={flat} retry={again}/>}
    <FieldBadge field={log.field} v={log.v}/>{revealing&&ready&&<FieldReveal field={log.field} v={log.v} speed={speed} onDone={revealed}/>}</div>}
   <p className="pb-caption" aria-live="polite">{!result?(newer?'这场斗法用的是刚更新的规则，这个页面还是更新前的版本。刷新一下就能看回放。':'这场斗法是很早以前的规则打的，只能看结果。'):done?(won?`赢了！${log.knockout?'把对方打到重伤。':'打满回合，剩余气血比对方多。'}${log.outsideWinWindow?'开场不在奖励时段，未发胜利灵兽币。':''}${log.knockout&&log.v>=levelBully.since?coinRate(pair[log.winner]!,pair[1-log.winner]!,log.v):''}${share===0?'本场没有战意、亲密或额外回血。':''}${back}`:`输了。${log.knockout?'被打到重伤，下一场活动它要歇着。':'打满回合，剩余气血比对方少。'}`):shown?caption(shown,names,log.v,pair):'准备开打…'}</p>
   {result&&steps.length>0&&<div className="pb-replay-progress"><small>{done?`打完 · 共 ${result.rounds} 回合`:shown?`第 ${shown.round} 回合`:'准备'}</small><span><i style={{width:`${Math.round(Math.max(0,Math.min(at,steps.length))/steps.length*100)}%`}}/></span></div>}
   <ReviewPanel review={review} side={log.side} onPractice={onPractice} practiceError={practiceError}/>
   {result&&done&&logOpen&&<ol className="pb-replay-log" aria-label="每一步">{steps.map((s,i)=><li key={i} className={s.by===log.side?'mine':''}>{caption(s,names,log.v,pair)}</li>)}</ol>}
   <div className="pet-actions">{!done&&result&&<BattleSpeed speed={speed} change={setSpeed}/>}
    {done&&result&&steps.length>0&&<button type="button" className="ghost" onClick={again}>再看一遍</button>}
    {done&&result&&steps.length>0&&<LogToggle open={logOpen} toggle={()=>setLogOpen(!logOpen)}/>}
    {newer&&<button type="button" className="primary" onClick={()=>location.reload()}>刷新</button>}
    <button type="button" className="primary" onClick={onClose}>{done?'关闭':'离开'}</button></div>
  </div>
 </div>;
}
/** Over the arena for one step: the 气血 each side lost or got back, a miss, 会心 a little bigger. Side 0 stands on the left. */
function StepFloats({step:s,speed}:{step:BattleStep;speed:number}){
 const marks:{side:0|1;text:string;tone:string}[]=[],foe=(1-s.by) as 0|1;
 if(s.burn)marks.push({side:foe,text:`-${s.burn}`,tone:'burn'});
 for(const h of s.hits??[])marks.push(hitMark(h,s.by));
 if(s.heal)marks.push({side:s.by,text:`+${s.heal}`,tone:'heal'});
 if(s.clearHeal)marks.push({side:s.by,text:`+${s.clearHeal}`,tone:'heal'});
 // the move's name on the stage, on the side of the one using it
 const move=!s.burn&&s.name?s.name:'';
 if(!marks.length&&!move)return null;
 return <div className="pb-floats" aria-hidden="true">{move&&<span className={'pb-move'+(s.by?' right':'')}>{move}</span>}{marks.map((m,i)=><b key={i} className={`${m.side?'right':'left'} ${m.tone}`} style={{animationDelay:`${(0.44+i*0.16)/speed}s`,animationDuration:`${1.15/speed}s`}}>{m.text}</b>)}</div>;
}
function caption(s:BattleStep,names:string[],v:number,pair:Log['attacker'][]){
 const who=names[s.by],foe=names[1-s.by];
 const clear=s.clear===undefined?'':v>=clearImmune.since?`${names[s.clear]}身体变透明了，接下来两回合不受伤害，每回合回复 ${pair[s.clear]?.sheet?.skin?.heal??Math.round(clearImmune.heal*100)}% 气血。`:`${names[s.clear]}身体变透明了，接下来两回合受伤减半。`;
 const healed=s.clearHeal?`${who}透明中回复 ${s.clearHeal} 点气血，`:'';
 if(s.field&&s.heal)return `第 ${s.round} 回合结束：${who}受「${s.name}」回复 ${s.heal} 点气血。`;
 if(s.field&&s.burn)return `第 ${s.round} 回合结束：${foe}遭「${s.name}」，掉了 ${s.burn} 点气血${s.down?'，倒下了':''}。${clear}`;
 if(s.burn)return `${foe}${s.name==='中毒'?'中了毒':'被灼烧'}，掉了 ${s.burn} 点气血${s.rise&&s.note?.startsWith('瑞兽重生')?'，'+s.note:''}${s.down?'，倒下了':''}。${clear}`;
 if(s.stunned||s.foiled)return `第 ${s.round} 回合：${healed}${who}${s.note}。`;
 let text=`${s.round===0?'开场先机':'第 '+s.round+' 回合'}：${healed}${who}${s.passive?'自动触发':'使出'}「${s.name}」`;
 if(s.hits?.length)text+='，'+s.hits.map((h,i,hits)=>(hits.length>1?`第 ${i+1} 击`:'')+(hitNotice(h,foe)??`造成 ${h.damage} 点伤害${h.crit?'（会心！）':''}${h.strong?'（克制）':''}${h.plateGuard?'（石板护身）':''}`)).join('，');
 if(s.heal)text+=`，回复 ${s.heal} 点气血`;
 if(s.note&&!s.rise)text+=`（${s.note}）`;
 if(s.rise)text+=s.note?.startsWith('瑞兽重生')?'。'+foe+s.note+'！':s.note?.includes('轮回')?`。${foe}触发轮回魂印，回溯至此前状态！`:`。${foe}倒下了，又浴火重生！`;else if(s.down)text+=`。${foe}倒下了！`;
 return text+(text.endsWith('！')?'':'。')+clear;
}

/** 团体斗法的回放 (2026-12-11 宗主): fought again here with the 约战 engine and acted out on the 约战 stage, the fallen
 * replaced in turn; then what became of every pet on both sides. */
function TeamReplay({log,onClose,onPractice,practiceError}:ReplayProps){
 useEffect(()=>holdReplayOpen(),[]);
 const team=log.team!,newer=log.v>battleRulesVersion,me=log.side;
 const sides=useMemo(()=>[team.attackers,team.defenders] as unknown as [DuelFighter[],DuelFighter[]],[team]);
 const moves=team.moves,final=useMemo(()=>{
  try{return !reviewVersion(log.v)?null:moves?manualFight(sides[0],sides[1],log.seed,log.v,moves,true,undefined,log.field):teamFight(sides[0],sides[1],log.seed,log.v,log.field)}catch{return null}
 },[sides,log.seed,log.v,log.field,moves]);
 const review=useMemo(()=>teamBattleReview(log,final),[log,final]);
 const opening=useMemo(()=>final?startDuel([{playerId:'attacker',pets:sides[0]},{playerId:'defender',pets:sides[1]}],log.seed,log.v,log.field?{field:log.field}:undefined):null,[final,sides,log.seed,log.v,log.field]);
 const [phase,setPhase]=useState<'intro'|'playing'|'result'|'done'>(final?'intro':'done'),[speed,setSpeed]=useState(1),[take,setTake]=useState(0);
 const [logOpen,setLogOpen]=useState(false);
 const again=useCallback(()=>{setTake(x=>x+1);setPhase('intro');setLogOpen(false)},[]);
 const progress=useCallback((active:boolean)=>{if(!active)setPhase('result')},[]);
 // 先给舞台首发阵容和动作，等队列播完再交付终局。不能因等模型就提前亮出末场阵容、跳过整场。
 const hasMoves=!!(opening&&final&&final.steps.length>opening.steps.length);
 useEffect(()=>{
  if(phase!=='intro'&&phase!=='result')return;
  const t=setTimeout(()=>setPhase(phase==='intro'&&hasMoves?'playing':'done'),phase==='intro'?600:900);
  return()=>clearTimeout(t);
 },[phase,hasMoves,take]);
 const done=phase==='done'||!final;
 const st=phase==='intro'?opening:phase==='playing'&&opening&&final?{...opening,steps:final.steps}:final;
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose()};addEventListener('keydown',key);return()=>removeEventListener('keydown',key)},[onClose]);
 const names:[string,string]=[log.attackerName,log.defenderName],won=log.winner===me;
 const who=(i:0|1)=>i===me?'你的':names[i]+'的';
 const ends=team.ends;
 return <div className="pb-replay" role="dialog" aria-modal="true" aria-label="团体斗法回放">
  <div className="pb-replay-box" data-playing={done?undefined:''}>
   {!done&&final&&st&&<DuelStage key={take} st={st} you={me} names={names} onPlaying={progress} retryReplay={again} speed={speed} corner={<button type="button" className="pb-skip" onClick={()=>setPhase('done')}>跳过</button>}/>}
   {!final&&!newer&&<p className="pb-caption">这份战报无法还原每一招，只显示已保存的结果。</p>}
   {newer&&<p className="pb-caption">这场斗法用的是刚更新的规则，这个页面还是更新前的版本。刷新一下就能看回放。</p>}
   {done&&<><p className="pb-caption" aria-live="polite">{won?'赢了！':'输了。'}{log.knockout?(won?'对方全倒了。':'你这边全倒了。'):'打满步数，按剩余气血的比例定胜负。'}
     {won&&!newer&&(team.healed||log.v>=levelBully.since)?teamReturn(sides[me],sides[1-me],log.v):''}{won&&(team.sweep||team.cleanWin)?`一只都没倒，全胜${team.sweep?`多得 ${team.sweep} 灵兽币`:''}。`:''}{won&&log.outsideWinWindow?'开场不在奖励时段，未发胜利灵兽币。':won&&log.coinsLimited?'灵兽币已按每日上限结算。':''}{won&&log.coins?`一共得 ${log.coins} 灵兽币。`:''}{!won&&log.fine?`扣了 ${log.fine} 灵兽币。`:''}</p>
    <ul className="pb-logs">{([0,1] as const).map(i=>[team.attackers,team.defenders][i].map((f,k)=><li key={i+':'+f.petId}><div><b className={i===me?'win':''}>{who(i)}{i===me&&f.name?f.name:label(f.kind)}</b>
     <small>{petStageNames[f.stage]} Lv.{f.level} · {!team.played[i][k]?'没上场':ends[i][k]<=0?'倒下了':`剩 ${ends[i][k]}/${f.max} 气血`}</small></div></li>))}</ul></>}
   <ReviewPanel review={review} side={log.side} onPractice={onPractice} practiceError={practiceError}/>
   {done&&final&&logOpen&&<DuelLog st={final} you={me} names={names}/>}
   <div className="pet-actions">{!done&&final&&<BattleSpeed speed={speed} change={setSpeed}/>}
    {done&&final&&<button type="button" className="ghost" onClick={again}>再看一遍</button>}
    {done&&final&&final.steps.length>0&&<LogToggle open={logOpen} toggle={()=>setLogOpen(!logOpen)}/>}
    {newer&&<button type="button" className="primary" onClick={()=>location.reload()}>刷新</button>}
    <button type="button" className="primary" onClick={onClose}>{done?'关闭':'离开'}</button></div>
  </div>
 </div>;
}
