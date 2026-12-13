'use client';
import {lazy,useCallback,useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import type {ClubData} from '../lib/contracts/club';
import type {CardContext} from './match-card';
import {petInfo,petStageNames} from '../lib/domain/pet-catalog';
import {gradeAdvantage,gradeRuleText,critRule,baizeBook,guardLineupMax,winnerHpAt,winnerMaxSince,winnerMaxShare,winnerHealSince,clearImmune,battleRecovery,battleRulesVersion,replayableFrom,battleSpirit,fineOf,levelBully,levelShare,rewardShare,stageRank,elementFactor,elementOf,fight,recoverLine,recoverShare,sortieShare,msToReach,woundLine,woundShare,hourShare,type BattleStep,type FightStage} from '../lib/domain/pet-battle-rules';
import {PetGradeBadge,PetMark,PetOption} from './pet-mark';
import {ropeLine,ropeOutcome,ropePct} from '../lib/client/rope-result';
import {holdReplayOpen} from '../lib/client/pet-news';
import {ropeOf} from '../lib/domain/pet-capture-rules';
import Deferred from './deferred';
import {DuelBlock} from './pet-duel';
import {DuelStage} from './pet-duel-stage';
import {arenaSrc,charmFacts,hitFacts,spiritFacts} from './pet-arena';
import {startDuel,type DuelFighter} from '../lib/domain/pet-duel-rules';
import {teamFight,teamRules} from '../lib/domain/pet-team-battle';
import {manualFight} from '../lib/domain/pet-manual-battle';
import {petNatures} from '../lib/domain/pet-natures';
import {openDuelRoom} from '../lib/client/pet-duel';
import {RaidBlock} from './pet-raid';
import './pet-duel.css';
const PetGardenDialog=lazy(()=>import('./pet-garden'));
const ClubOverview=lazy(()=>import('./pet-overview'));
import {useMinuteClock} from './use-minute-clock';
import './pet-battle.css';

/** 灵宠斗法 (docs/PET_BATTLE.md) on the 灵宠园 page: each pet's 气血 and moves, sending one out, the battles and their
 * 3D replay (public/lingchong/arena.html). The server decides everything (lib/domain/pet-battle.ts); the replay fights
 * the battle again here from its seed with the same rules, so it shows exactly what happened. */
type PetsView=ClubData['treasureShop']['pets'];
type BattleView=PetsView['battle'];
type Pet=PetsView['items'][number];
type Log=BattleView['battles'][number];
type CaptureView=BattleView['capture'];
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
export function Fold({label,note,className='',defaultOpen=false,children}:{label:string;note?:ReactNode;className?:string;defaultOpen?:boolean;children:ReactNode}){
 const [open,setOpen]=useState(defaultOpen);
 return <div className={'pet-fold '+className}><button type="button" className="pb-toggle" aria-expanded={open} onClick={()=>setOpen(x=>!x)}><b>{label}</b>{note&&<small>{note}</small>}<span aria-hidden="true">{open?'收起':'展开'}</span></button>
  {open&&<div className="pet-fold-body">{children}</div>}</div>;
}

/** Under a hatched pet: its 气血, marks, record and the two pills. The moves are in app/pet-skills.tsx PetSkillPanel. */
export function PetVitals({pet,battle,balance,open,busy}:{pet:Pet;battle:BattleView|undefined;balance:number;open:CardContext['open'];busy:boolean}){
 const now=useMinuteClock();
 // data saved on the device before 斗法 existed has no battle part yet
 const v=battle?.pets[pet.id];if(!battle||!v||pet.stage==='egg')return null;
 const away=battle.capture?.away[pet.id];if(away)return <AwayBox pet={pet} away={away} capture={battle.capture} balance={balance} open={open} busy={busy}/>;
 const heal=battle.potions.heal,revive=battle.potions.revive,full=v.hp>=v.max;
 // a potion kept in the 储物戒 is taken first; without one it is bought and taken at once
 const held=battle.potionsHeld??{heal:0,revive:0};
 const take=(kind:'heal'|'revive')=>{const p=battle.potions[kind],own=held[kind]>0,effect=kind==='heal'?`让它马上回复 ${Math.round(battleRecovery.heal*100)}% 气血`:`让它马上回满气血${v.wounded?'并解除重伤，下一场活动照常陪你':''}`;
  open(`服用${p.name}`,'petPotion',own?{petId:pet.id,kind,useHeld:true}:{petId:pet.id,kind,expectedPrice:p.price},[],x=>own?{petId:x.petId,kind:x.kind,useHeld:true}:{petId:x.petId,kind:x.kind,expectedPrice:x.expectedPrice},
   (own?`用一颗存着的${p.name}（还有 ${held[kind]} 颗），`:`花 ${p.price} 羽币，`)+effect+(own?'。':`。囊中现有 ${count(balance)} 羽币。`))};
 const label2=(kind:'heal'|'revive')=>held[kind]>0?`服${battle.potions[kind].name}（存 ${held[kind]} 颗）`:`${battle.potions[kind].name} · ${battle.potions[kind].price} 羽币`;
 // 回元丹（petBuff）还剩多久：回血 ×2
 const regenLeft=Math.max(0,(battle.buffsOn?.regen??0)-now);
 return <section className="pb-vitals" aria-label="气血与技能">
  <div className="pb-vitals-head"><b>气血 {v.hp}/{v.max}</b>
   {v.wounded&&<em className="hurt">重伤 · 没精神</em>}{v.spirit&&<em className="spirit">战意</em>}
   <span>{v.wins} 胜 {v.losses} 负</span></div>
  <HpBar hp={v.hp} max={v.max}/>
  <p className="pet-note">{v.wounded?`重伤中：气血回到 ${woundLine(v.max)}（${Math.round(woundShare*100)}%）就好，不用回满；不用管约 ${waitText(msToReach(v.hp,woundLine(v.max),v.max,hourShare(battle.limits),0,regenLeft>0?[{from:0,until:regenLeft}]:undefined))}，喂灵果、服回春丹更快。在那之前开始的活动里它不算携带（没有陪伴羽币、天赋和道缘加成）。`:full?'气血是满的。':`不用管也会慢慢恢复，再过约 ${waitText(v.full)} 回满。`}
   {regenLeft>0&&!full?` 回元丹生效中（还剩约 ${waitText(regenLeft)}），回气血 ×2。`:''}
   {v.recovering?` 气血回到 ${recoverLine(v.max)}（${Math.round(recoverShare*100)}%）之前，别人不能挑战它。`:''}
   {v.spirit?` 带着战意：下一场活动陪伴羽币 ×${battleSpirit.companion}、天赋羽币 ×${battleSpirit.talent}，每赢一局多 ${battleSpirit.seasonPoints} 季度积分。`:''}</p>
  {/* 整齐一点 (宗主 2026-12-11): full and unhurt, neither pill can be taken, so no buttons */}
  {(!full||v.wounded)&&<div className="pet-actions">
   <button type="button" className="secondary" disabled={busy||full||(held.heal<1&&balance<heal.price)} onClick={()=>take('heal')}>{full?`${heal.name} · 气血已满`:label2('heal')}</button>
   <button type="button" className="secondary" disabled={busy||(!v.wounded&&full)||(held.revive<1&&balance<revive.price)} onClick={()=>take('revive')}>{!v.wounded&&full?`${revive.name} · 没有受伤`:label2('revive')}</button>
  </div>}
 </section>;
}

type Fighter=BattleView['pets'][string];
type Opponent=BattleView['opponents'][number];
type Away=CaptureView['away'][string];
/** Why the chosen pet cannot fight right now (an activity on, 重伤, too little 气血), if it cannot. */
export function unfitFor(battle:BattleView,v:Fighter|undefined){
 return !v?'':v.wounded?'它重伤未愈':v.resting&&v.resting>Date.now()?'它刚打完一场，喘口气':v.hp<v.max*sortieShare?`气血不到 ${Math.round(sortieShare*100)}%`:'';
}
/** Why this opponent cannot be challenged by that pet, if it cannot. */
export function offReason(o:Opponent){
 return o.wounded?'重伤中':o.recovering?'重伤后休养中':o.fighting?'正在斗法':o.tired?'今天被挑战够了':'';
}
/** The pet to send by default: the one carried, if it may fight. */
export function fightersOf(data:ClubData,battle:BattleView){
 return data.treasureShop.pets.items.filter(p=>p.stage!=='egg'&&battle.pets[p.id]&&!battle.capture?.away[p.id]);
}
type Rank={stage:FightStage;level:number};
/** What a win brings (以大欺小 by stage and, from v19, by level: rewardShare) and what losing costs (fineOf). */
export function stakes(mine:Rank,theirs:Rank,fineBase?:number){
 const s=rewardShare(mine,theirs,battleRulesVersion),fine=fineOf(theirs,mine,battleRulesVersion,fineBase);
 // a level gap is named only once it takes something off (v21: 10 levels or more)
 const ds=stageRank[mine.stage]-stageRank[theirs.stage],dl=mine.level-theirs.level,gap=[ds>0?`高 ${ds} 阶`:'',levelShare(mine.level,theirs.level,battleRulesVersion)<1?`高 ${dl} 级`:''].filter(Boolean).join('、');
 const win=s>=1?`赢了得到战意，还能回复上限 ${Math.round(winnerMaxShare*100)}% 的气血。`:s<=0?`你比对方${gap}，赢了没有战意、击倒羽币和亲密，也不回血。`:`你比对方${gap}，赢了击倒羽币、亲密和回血只有平常的 ${Math.round(s*100)}%（回复上限 ${Math.round(winnerMaxShare*s*100)}% 的气血）。`;
 return win+(fine?`输了扣 ${fine} 羽币。`:'');
}
/** 自己出招 (宗主 2026-12-13): what changes when the attacker picks every move in the 约战 room. */
export const manualNote=(n:number)=>`自己出招：在约战房间里每一招自己选，每招 20 秒，没选就自动帮你出；离开房间 20 秒，剩下的自动打完。对方的灵宠自动出招。用约战的规则（克制 ×1.3），${n>1?'每边一次一只在场，倒下了换下一只。':'一只对一只。'}只占 1 次出征次数；赢的一方上场的回满气血，输的一方倒下的重伤。`;
export function askChallenge(open:CardContext['open'],battle:BattleView,mine:Pet,v:Fighter,o:Opponent,manual=false){
 const favored=gradeAdvantage(mine,o),warning=favored===1?'品级受限，本次无法战胜对方。':favored===0?'品级压制，对方无法击倒你的灵宠。':'';
 if(manual)return open('自己出招 · 单挑','petBattle',{targetId:o.playerId,petId:mine.id,manual:true},[],x=>({targetId:x.targetId,petId:x.petId,manual:true}),
  `${warning}派「${mine.name||label(mine.kind)}」（${petStageNames[mine.stage]} Lv.${mine.level}，气血 ${v.hp}/${v.max}）去挑战 ${o.name} 的${label(o.kind)}（${petStageNames[o.stage]} Lv.${o.level}，气血 ${o.hp}/${o.max}）。${elementOf(mine.kind as never)}对${elementOf(o.kind as never)}，${relation(mine.kind,o.kind)}。${manualNote(1)}赢了击倒对方得 ${battle.rewards?.knockout??battleSpirit.knockout} 羽币；出征输了扣羽币，以大欺小照样打折。出征次数还剩 ${sortiesOf(battle).left}/${battle.limits.sortieCap}。`);
 open('派灵宠出征','petBattle',{targetId:o.playerId,petId:mine.id},[],x=>({targetId:x.targetId,petId:x.petId}),
  `${warning}派「${mine.name||label(mine.kind)}」（${petStageNames[mine.stage]} Lv.${mine.level}，气血 ${v.hp}/${v.max}）去挑战 ${o.name} 的${label(o.kind)}${o.standIn?'（带着的那只重伤了，由它替补守家）':''}（${petStageNames[o.stage]} Lv.${o.level}，气血 ${o.hp}/${o.max}）。${elementOf(mine.kind as never)}对${elementOf(o.kind as never)}，${relation(mine.kind,o.kind)}。打完不会回满血，被打空就重伤、缺席下一场活动；${stakes({stage:mine.stage as FightStage,level:mine.level},{stage:o.stage,level:o.level},battle.rewards?.fine)}出征次数还剩 ${sortiesOf(battle).left}/${battle.limits.sortieCap}，用掉的每 ${battle.limits.sortieEvery} 分钟回来 1 次。`);
}
/** 团体斗法 (2026-12-11 宗主): 2–3 of one's own against as many of theirs. 自己排出场顺序 (宗主 2026-12-12): the order
 * they are ticked in is the order they come on (the pet picked to set out, then the rest, ticked to begin with). */
export function askTeam(open:CardContext['open'],battle:BattleView,mine:Pet,fit:Pet[],o:Opponent,manual=false){
 const most=Math.min(3,o.team??0,fit.length),order=[mine,...fit.filter(p=>p.id!==mine.id)],R=battle.rewards??{knockout:battleSpirit.knockout,affinity:battleSpirit.affinity,fine:5};
 open(manual?'自己出招 · 团体斗法':'团体斗法','petBattle',{targetId:o.playerId,team:order.slice(0,most).map(p=>p.id),...(manual?{manual:true}:{})},
  [{key:'team',label:`派哪几只、谁先上（2–${most} 只，按勾选的先后上场）`,type:'checklist',ordered:true,options:order.map(p=>[p.id,`${p.name||label(p.kind)} · ${petStageNames[p.stage]} Lv.${p.level} · 气血 ${battle.pets[p.id].hp}/${battle.pets[p.id].max}`] as [string,string]),
   optionView:id=>{const p=order.find(x=>x.id===id)!;return <PetOption kind={p.kind} stage={p.stage} name={p.name||label(p.kind)} note={`${petStageNames[p.stage]} Lv.${p.level} · 气血 ${battle.pets[p.id].hp}/${battle.pets[p.id].max}`}/>}}],
  x=>{const ids=[...new Set((x.team as string[]|undefined)??[])].filter(id=>order.some(p=>p.id===id));
   if(ids.length<2)throw new Error('团体战至少派 2 只');if(ids.length>most)throw new Error(`最多派 ${most} 只（对方能应战的有 ${o.team??0} 只）`);
   return {targetId:x.targetId,petId:ids[0],team:ids,...(manual?{manual:true}:{})}},
  `圆圈里的数字是上场顺序：先取消再按想要的先后勾选，就能自己排。派几只就和 ${o.name} 同样只数的灵宠打（对方设了防守阵容就按阵容的先后，没设就由带着守家的那只打头阵，其余按亲密）。`+(manual?manualNote(2):`全自动，用约战的规则：每边一次一只在场，倒下了换下一只，直到一边全倒。只占 1 次出征次数，上场的每只打完都要喘口气；输的一方倒下的会重伤，赢的一方上场的（倒下的也算）都回满气血。`)+
  `赢了每击倒对方 1 只得 ${R.knockout} 羽币，上场的每只亲密 +${R.affinity}、得战意；一只都没倒就赢，另加 ${Math.round(R.knockout*teamRules.sweepShare)} × 只数 羽币。出征输了扣 ${R.fine} × 只数 羽币。以大欺小按双方最强的那只比，照样打折。`);
}
/** 防守阵容 (宗主 2026-12-12): up to three of one's own, in the order they defend (lib/domain/pet-battle.ts guardOf,
 * teamGuards); none set, the one carried defends and in 团体战 the rest come by 亲密. The order is the order ticked. */
function GuardLineup({battle,fighters,open,busy}:{battle:BattleView;fighters:Pet[];open:CardContext['open'];busy:boolean}){
 const set=(battle.guards??[]).flatMap(id=>fighters.filter(p=>p.id===id));
 const ask=()=>open('防守阵容','petGuards',{petIds:set.map(p=>p.id)},
  [{key:'petIds',label:`谁守家、谁先上（最多 ${guardLineupMax} 只，按勾选的先后）`,type:'checklist',ordered:true,options:fighters.map(p=>[p.id,`${p.name||label(p.kind)} · ${petStageNames[p.stage]} Lv.${p.level}`] as [string,string]),
   optionView:id=>{const p=fighters.find(x=>x.id===id)!;return <PetOption kind={p.kind} stage={p.stage} name={p.name||label(p.kind)} note={`${petStageNames[p.stage]} Lv.${p.level}`}/>}}],
  x=>{const ids=[...new Set((x.petIds as string[]|undefined)??[])].filter(id=>fighters.some(p=>p.id===id));
   if(ids.length>guardLineupMax)throw new Error(`防守阵容最多 ${guardLineupMax} 只`);return {petIds:ids}},
  `别人来挑战你时，按这里的先后守家：单挑由第一只能打的守（重伤或休养的跳过，换下一只）；团体战按这个顺序上场，不够的再按亲密补上。圆圈里的数字是先后，先取消再按想要的先后勾选就能调整。一只都不勾就是取消，照原来由带着的那只守家。`);
 return <div className="pb-guards"><small>防守阵容</small>
  <div>{set.length?set.map((p,i)=><span key={p.id}><i>{i+1}</i><PetMark kind={p.kind} stage={p.stage} size="ring"/>{p.name||label(p.kind)}</span>)
   :<span className="pb-guards-none">没设，带着的那只守家</span>}</div>
  <button type="button" className="ghost" disabled={busy} onClick={ask}>{set.length?'调整':'设置'}</button></div>;
}
export function askRescue(open:CardContext['open'],mine:Pet,v:Fighter,petId:string,a:Away){
 if(!a.guard)return;
 open('营救灵宠','petBattle',{targetId:a.byId,petId:mine.id,rescue:petId},[],x=>({targetId:x.targetId,petId:x.petId,rescue:x.rescue}),
  `派「${mine.name||label(mine.kind)}」（${petStageNames[mine.stage]} Lv.${mine.level}，气血 ${v.hp}/${v.max}）去挑战 ${a.byName} 的${label(a.guard.kind)}（${petStageNames[a.guard.stage]} Lv.${a.guard.level}），${relation(mine.kind,a.guard.kind)}。赢了当场救回，对方那只算重伤；输了明天还能再来。营救不占出征次数。`);
}

/** A pet of one's own away in 羁押: where it is, when it comes back, and buying it back. */
function AwayBox({pet,away,capture,balance,open,busy}:{pet:Pet;away:CaptureView['away'][string];capture:CaptureView;balance:number;open:CardContext['open'];busy:boolean}){
 const ransom=capture.rules.ransom;
 const buy=()=>open('赎回灵宠','petRansom',{petId:pet.id,expectedPrice:ransom.price},[],x=>({petId:x.petId,expectedPrice:x.expectedPrice}),
  `花 ${ransom.price} 羽币把「${pet.name||label(pet.kind)}」从 ${away.byName} 座下赎回来，马上回到你身边。羽币交给宗门，不给对方。囊中现有 ${count(balance)} 羽币。`);
 return <section className="pb-vitals pb-away" aria-label="被羁押">
  <div className="pb-vitals-head"><b>被羁押</b><em className="hurt">在 {away.byName} 座下</em><span>约 {waitText(away.left)}后回来</span></div>
  <p className="pet-note">它被 {away.byName} 用缚灵索捆走了，最多押 {capture.rules.days} 天，每天还有机会自己挣脱回来（亲密等级越高越容易）。这期间它不跟你打球：没有陪伴羽币、天赋和道缘加成，也不会长大。亲密度、名字和成长进度都还是你的。</p>
  <p className="pet-note">想早点接回来：花羽币赎灵，或者到「斗法」里派别的灵宠去营救{away.triedToday?'（今天已经营救过一次）':''}。</p>
  <div className="pet-actions"><button type="button" className="secondary" disabled={busy||balance<ransom.price} onClick={buy}>{ransom.name} · {ransom.price} 羽币</button></div>
 </section>;
}

/** 羁押 in the 斗法 section: pets held, pets away to rescue, the 护主符, and the owner of the club's controls. */
function CaptureBlock({capture,mine,v,blocked,open,busy,balance}:{capture:CaptureView;mine:Pet|undefined;v:Fighter|undefined;blocked:string;open:CardContext['open'];busy:boolean;balance:number}){
 const r=capture.rules,away=Object.entries(capture.away);
 const ward=()=>open('购买护主符','petWard',{expectedPrice:r.ward.price},[],x=>({expectedPrice:x.expectedPrice}),
  `花 ${r.ward.price} 羽币买一张护主符，带在身上。有人对你的灵宠甩缚灵索时自动挡下一次，绳索断开。最多带 ${r.ward.max} 张。囊中现有 ${count(balance)} 羽币。`);
 const carry=(h:CaptureView['held'][number])=>open('携带羁押的灵宠','petCarry',{petId:h.petId},[],x=>({petId:x.petId}),
  `带上 ${h.ownerName} 的${label(h.kind)}去打球：它在你座下这几天，陪伴羽币和天赋增益都算你的，但它不会长大，也不能派去斗法。它回去以后再换回自己的灵宠，不算换携带。`);
 const release=(h:CaptureView['held'][number])=>open('放它回去','petRelease',{petId:h.petId},[],x=>({petId:x.petId}),`现在就把 ${h.ownerName} 的${label(h.kind)}放回去，不能反悔。`);
 const rescue=(petId:string,a:Away)=>{if(mine&&v)askRescue(open,mine,v,petId,a)};
 const free=(x:NonNullable<CaptureView['all']>[number])=>open('放回被羁押的灵宠','petCaptureFree',{petId:x.petId},[],y=>({petId:y.petId}),`把 ${x.ownerName} 的${label(x.kind)}从 ${x.byName} 座下放回去。`);
 const toggle=()=>open(capture.off?'开启羁押':'关闭羁押','petCaptureSwitch',{enabled:capture.off},[],y=>({enabled:y.enabled}),
  capture.off?'重新允许球友在斗法后甩缚灵索。':'关掉以后谁都不能再甩缚灵索；已经押着的灵宠照常到期回去，也可以在下面逐只放回。');
 return <div className="pb-capture">
  <h3>羁押 <small>{capture.off?'宗主已关闭':`护主符 ${capture.wards}/${r.ward.max}`}</small></h3>
  {capture.held.map(h=><div key={h.petId} className="pb-held"><PetMark kind={h.kind} stage={h.stage} size="ring"/><div><b>座下羁押：{h.ownerName} 的{label(h.kind)}</b><small>{petStageNames[h.stage]} Lv.{h.level} · 约 {waitText(h.left)}后回去{h.carried?' · 携带中':''}</small></div>
   <div className="pet-actions">{!h.carried&&<button type="button" className="secondary" disabled={busy} onClick={()=>carry(h)}>携带它</button>}<button type="button" className="ghost" disabled={busy} onClick={()=>release(h)}>放它回去</button></div></div>)}
  {away.map(([petId,a])=><div key={petId} className="pb-held"><PetMark kind={a.kind} stage={a.stage} size="ring"/><div><b>营救「{a.name||label(a.kind)}」：在 {a.byName} 座下</b><small>{a.guard?`守着它的是${label(a.guard.kind)}（${petStageNames[a.guard.stage]} Lv.${a.guard.level}）`:'对方座下没有能应战的灵宠'} · 约 {waitText(a.left)}后自己回来</small></div>
   <button type="button" className="secondary" disabled={busy||!a.guard||a.triedToday||!!blocked||!mine} onClick={()=>rescue(petId,a)}>{a.triedToday?'今天已营救过':blocked?blocked:'去营救'}</button></div>)}
  <div className="pet-actions">
   {capture.wards<r.ward.max&&<button type="button" className="secondary" disabled={busy||balance<r.ward.price} onClick={ward}>买护主符 · {r.ward.price} 羽币</button>}
   {capture.all&&<button type="button" className="ghost" disabled={busy} onClick={toggle}>{capture.off?'宗主：开启羁押':'宗主：关闭羁押'}</button>}
  </div>
  {capture.all&&capture.all.length>0&&<ul className="pb-logs">{capture.all.map(x=><li key={x.petId}><div>{x.byName} 押着 {x.ownerName} 的{label(x.kind)}<small>约 {waitText(x.left)}后回去</small></div><button type="button" className="ghost" disabled={busy} onClick={()=>free(x)}>放回</button></li>)}</ul>}
 </div>;
}

/** The 斗法 tab: who to send, whom to fight, and the latest battles. It stays mounted while another tab is open
 * (`active` false shows nothing), so a battle this member just started still replays by itself. */
export function PetBattleSection({data,open,run,busy,viewId,active=true}:{data:ClubData;open:CardContext['open'];run:Run;busy:boolean;viewId?:string;active?:boolean}){
 const battle=data.treasureShop.pets.battle as BattleView|undefined;
 return battle?<BattleSection data={data} battle={battle} open={open} run={run} busy={busy} viewId={viewId} active={active}/>:null;
}
/** Whether the 斗法 tab has news to show by itself: battles fought against this member, or a pet of theirs away. */
export function battleNews(battle:BattleView|undefined){
 return !!battle&&(battle.unseen>0||Object.keys(battle.capture?.away??{}).length>0);
}
/** 会心怎么算 (宗主 2026-12-13): the numbers come from the rules themselves (lib/domain/pet-battle-rules.ts critRule). */
const pctOf=(x:number)=>Math.round(x*100);
export const critText=`会心：每次打中都要判一次会心，几率 ${pctOf(critRule.base)}%，会心的这一下伤害 ×${critRule.mult}，战报和动画里标「会心」。`
 +`有的技能自带会心几率，用它代替 ${pctOf(critRule.base)}%：裂空爪、冰棱爪 ${pctOf(critRule.rend)}%，白泽的昆仑神火 ${pctOf(baizeBook.crit)}%，破军按秘术等级（技能说明里写着）。`
 +`性格带的会心几率再加在上面（${Object.values(petNatures).filter(n=>n.crit).map(n=>`${n.name} ${n.crit!>0?'+':'−'}${pctOf(Math.abs(n.crit!))}%`).join('、')}）。`
 +`先算攻击、防御、五行克制和伤害浮动，再乘会心；对方护体时还会减半。被闪避或失手（每招 7%）就没有会心。全自动、自己出招、约战、团体战和首领战都一样。`;
const shownLogs=3,shownOpponents=6,foeViewKey='pet-battle-foe-view',handKey='pet-battle-hand';
function BattleSection({data,battle,open,run,busy,viewId,active}:{data:ClubData;battle:BattleView;open:CardContext['open'];run:Run;busy:boolean;viewId?:string;active:boolean}){
 const capture=battle.capture,fighters=fightersOf(data,battle),[visit,setVisit]=useState<string|null>(null);
 const [pick,setPick]=useState(''),[replayId,setReplayId]=useState<string|null>(null),[closed,setClosed]=useState<string[]>([]),[allLogs,setAllLogs]=useState(false);
 // 整齐一点 (宗主 2026-12-11): 首领战 and 日常斗法 one at a time, 首领战 first while it is on; the opponents six at a time
 // 约战 and 自动斗法 apart too (宗主 2026-12-11): an invite or a 约战 under way opens on 约战 and marks its tab
 const [part,setPart]=useState<'raid'|'auto'|'duel'|null>(null),[allOpponents,setAllOpponents]=useState(false);
 // 团体战更显眼 (宗主 2026-12-12): 单挑 or 团体战 chosen above the opponents, and every card's big button says which
 const [mode,setMode]=useState<'one'|'team'>('one');
 // 自己出招 (宗主 2026-12-13): 全自动 or picking every move in the 约战 room; remembered on this device
 const [hand,setHandState]=useState<'auto'|'manual'>(()=>{try{return localStorage.getItem(handKey)==='manual'?'manual':'auto'}catch{return 'auto'}});
 const setHand=(x:'auto'|'manual')=>{setHandState(x);try{localStorage.setItem(handKey,x)}catch{/* private mode */}};
 // 卡片 / 列表 (宗主 2026-12-12): the old one-row-each list kept beside the cards; the choice is remembered on this device
 const [view,setViewState]=useState<'card'|'list'>(()=>{try{return localStorage.getItem(foeViewKey)==='list'?'list':'card'}catch{return 'card'}});
 const setView=(x:'card'|'list')=>{setViewState(x);try{localStorage.setItem(foeViewKey,x)}catch{/* private mode */}};
 const raidShown=!!battle.raid&&(!!battle.raid.raid||!!battle.raid.canStart),duelShown=!!battle.duel,duelNews=!!battle.duel?.current;
 const showing=part==='raid'&&!raidShown||part==='duel'&&!duelShown?'auto':part??(duelNews?'duel':raidShown&&battle.raid?.raid?.on?'raid':'auto');
 const mine=fighters.find(p=>p.id===pick)??fighters.find(p=>p.id===viewId)??fighters.find(p=>p.carried)??fighters[0];
 // a battle this member just started plays by itself once its record arrives, even if someone challenges them meanwhile
 // and that battle lands on top of the list (it used to take the newest record and so cut the replay short, 2026-12-11)
 const [before]=useState(()=>new Set(battle.battles.map(b=>b.id)));
 // 自己出招: the fight this member just set up opens its room as soon as it arrives (once; 继续 opens it again)
 const manualId=battle.manual?.id,[manualBefore]=useState(()=>manualId),manualOpened=useRef(manualId);
 useEffect(()=>{if(manualId&&manualId!==manualBefore&&manualOpened.current!==manualId){manualOpened.current=manualId;openDuelRoom('battle:'+manualId)}},[manualId,manualBefore]);
 // a 自己出招 fight was just watched in its room: no replay of it on top
 const fresh=battle.battles.find(b=>b.side===0&&!before.has(b.id)&&!closed.includes(b.id)&&!b.team?.moves)??null;
 const replay=(replayId?battle.battles.find(b=>b.id===replayId):undefined)??fresh;
 const closeReplay=()=>{setReplayId(null);if(replay)setClosed(x=>[...x,replay.id])};
 // 缚灵索结算: a rope this member throws shows how it went as soon as its record arrives
 const [ropesBefore]=useState(()=>new Set(battle.battles.filter(b=>b.side===0&&b.rope).map(b=>b.id))),[ropesShown,setRopesShown]=useState<string[]>([]);
 // 出征次数到点回来：倒计时每 30 秒走一次（服务器在那个时刻也会给出新的次数）
 const [clock,setClock]=useState(()=>Date.now()),sortieNext=battle.sorties?.next??null;
 useEffect(()=>{if(!sortieNext)return;const t=setInterval(()=>setClock(Date.now()),30000);return()=>clearInterval(t)},[sortieNext]);
 const ropeDone=battle.battles.find(b=>b.side===0&&b.rope&&!ropesBefore.has(b.id)&&!ropesShown.includes(b.id));
 const ropeBox=ropeDone&&<RopeResult log={ropeDone} days={capture?.rules.days??3} onClose={()=>setRopesShown(x=>[...x,ropeDone.id])}/>;
 // battles fought against this member while away are marked seen by the 战报弹窗 (app/pet-news-popup.tsx), on any page
 const recordVisit=useCallback((id:string)=>{void run('petVisit',{playerId:id}).catch(()=>undefined)},[run]);
 const news=battle.unseen>0&&<em className="hurt">{battle.unseen} 条新战报</em>;
 const garden=visit&&<Deferred><PetGardenDialog key={visit} playerId={visit} ctx={{data,open,busy,visit:recordVisit}} onClose={()=>setVisit(null)}/></Deferred>;
 // no pet to send yet: the others' gardens can still be visited
 if(!fighters.length)return active?<section className="pb-section" aria-label="斗法"><div className="pb-head"><b>还没有能出征的灵宠</b>{news}</div><p className="pet-note">灵蛋破壳以后就能派它去和球友的灵宠斗法。先去球友的灵宠园逛逛吧。</p>
  {battle.opponents.length>0&&<ul className="pb-opponents">{battle.opponents.map(o=><li key={o.playerId}><PetMark kind={o.kind} stage={o.stage} size="ring"/><div><b>{o.name}</b><small><PetGradeBadge kind={o.kind}/> {label(o.kind)} · {petStageNames[o.stage]} Lv.{o.level}{o.standIn?' · 替补守家':''}</small></div>
   <div className="pet-actions"><button type="button" className="ghost" onClick={()=>setVisit(o.playerId)}>光顾</button></div></li>)}</ul>}
  {garden}
 </section>:null;
 const v=mine?battle.pets[mine.id]:undefined;
 const sorties=sortiesOf(battle);
 const unfit=mine?unfitFor(battle,v):'';
 const pending=battle.manual??null,why=unfit||(!mine||!v?'':pending?'还有一场自己出招的斗法没打完':battle.block??'');
 const balance=data.treasureShop.balance;
 // 缚灵索 (lib/domain/pet-capture-rules.ts captureRules.ropes): pick one; the surest one the purse allows comes first
 const ropes=capture?.rules.ropes??[],cheapest=ropes.length?Math.min(...ropes.map(x=>x.price)):Infinity;
 const rope=(b:Log)=>{const o=b.ropeOffer;if(!o)return;const affordable=[...ropes].filter(x=>x.price<=balance).sort((x,y)=>y.chance-x.chance)[0]??ropes[0];
  // 团体斗法: pick which of theirs that was knocked out (those a rope cannot catch say why)
  const targets=o.targets?.filter(t=>!t.block)??[];
  open('甩缚灵索','petRope',{battleId:b.id,kind:affordable.id,...(targets[0]?{petId:targets[0].petId}:{})},[
   ...(o.targets?[{key:'petId',label:'捆哪一只',type:'select' as const,options:targets.map(t=>[t.petId,`${label(t.kind)} · ${petStageNames[t.stage as FightStage]} Lv.${t.level}`] as [string,string]),
    optionView:(id:string)=>{const t=targets.find(x=>x.petId===id)!;return <PetOption kind={t.kind} stage={t.stage} name={label(t.kind)} note={`${petStageNames[t.stage as FightStage]} Lv.${t.level}`}/>}}]:[]),
   {key:'kind',label:'选一根绳',type:'select',options:ropes.map(x=>[x.id,`${x.name} · 成功率 ${ropePct(x.chance)}% · ${x.price} 羽币${'keep' in x&&x.keep?' · 成功就永久归你':''}${x.price>balance?'（羽币不足）':''}`])}],
   x=>{const k=ropes.find(y=>y.id===x.kind)??affordable;return {battleId:x.battleId,kind:k.id,expectedPrice:k.price,...(x.petId?{petId:x.petId}:{})}},
   `甩一根绳捆 ${b.defenderName} 的${o.targets?'一只被击倒的灵宠':label(b.defender.kind)}。捆住了就押在你座下 ${capture.rules.days} 天；没捆住绳子就断了，它 24 小时内会警觉。不管成不成都会用掉，本周不能再甩。囊中现有 ${count(balance)} 羽币。`)};
 // 团体斗法: the pets fit to set out now, the one picked first
 const fit=fighters.filter(p=>!unfitFor(battle,battle.pets[p.id]));
 const manual=hand==='manual';
 const teamUp=(o:Opponent)=>{if(mine&&v)askTeam(open,battle,mine,fit,o,manual)};
 const challenge=(o:Opponent)=>{if(mine&&v)askChallenge(open,battle,mine,v,o,manual)};
 const rules=capture?.rules,logs=allLogs?battle.battles:battle.battles.slice(0,shownLogs);
 const opponents=[...battle.opponents].sort((x,y)=>Number(!!offReason(x))-Number(!!offReason(y))),listed=allOpponents?opponents:opponents.slice(0,shownOpponents);
 const ReplayOf=replay?.team?TeamReplay:BattleReplay;
 const canTeam=fit.length>1&&battle.opponents.some(o=>(o.team??0)>1),team=canTeam&&mode==='team';
 // the one button that sets out against `o`: 团体战 · N 对 N in team mode, else 单挑 (挑战 when no team is possible)
 const goButton=(o:Opponent,cls:string)=>{const off=offReason(o);
  if(team){const n=Math.min(3,o.team??0,fit.length);return <button type="button" className={cls+' pb-team-go'} disabled={busy||!!why||n<2} onClick={()=>teamUp(o)}>{n<2?'对方只有 1 只能应战':`团体战 · ${n} 对 ${n}`}</button>}
  return <button type="button" className={'secondary '+cls} disabled={busy||!!why||!!off} onClick={()=>challenge(o)}>{off||(canTeam?'单挑':'挑战')}</button>};
 const replayBox=replay&&<ReplayOf key={replay.id} log={replay} onClose={closeReplay} onRope={replay.ropeOffer&&!replay.ropeOffer.block&&balance>=cheapest?()=>{closeReplay();rope(replay)}:undefined}/>;
 if(!active)return replayBox||ropeBox?<>{replayBox}{ropeBox}</>:null;
 return <section className="pb-section" aria-label="斗法">
  {(raidShown||duelShown)&&<div className="pet-mode pb-parts" role="group" aria-label="斗法内容">
   {raidShown&&<button type="button" aria-pressed={showing==='raid'} onClick={()=>setPart('raid')}>首领战{battle.raid?.raid?.on?<em className="pb-live" aria-label="进行中"/>:null}</button>}
   <button type="button" aria-pressed={showing==='auto'} onClick={()=>setPart('auto')}>自动斗法{battle.unseen>0&&<em className="pet-tab-news" aria-label={`${battle.unseen} 条新战报`}>{battle.unseen}</em>}</button>
   {duelShown&&<button type="button" aria-pressed={showing==='duel'} onClick={()=>setPart('duel')}>约战{duelNews&&<em className="pb-live" aria-label="有约战"/>}</button>}
  </div>}
  {showing==='raid'&&<RaidBlock data={data} battle={battle} open={open} run={run} busy={busy}/>}
  {/* kept mounted while another part is shown, so a search for an opponent goes on */}
  {duelShown&&<div hidden={showing!=='duel'}><DuelBlock battle={battle} run={run} busy={busy} active={showing==='duel'}/></div>}
  {showing==='auto'&&<>
  {/* 好看一点 (宗主 2026-12-11): the pet that sets out on a card of its own, the opponents as cards, the record as cards */}
  {mine&&v&&<div className={'pb-me'+(v.wounded?' hurt':'')}>
   <div className="pb-me-pet"><PetMark kind={mine.kind} stage={mine.stage} size="entry"/></div>
   <div className="pb-me-info"><b>{mine.name||label(mine.kind)}{news}</b><small><PetGradeBadge kind={mine.kind}/> {label(mine.kind)} · {petStageNames[mine.stage]} Lv.{mine.level} · 五行{petInfo(mine.kind)?.element??''}</small>
    <div className="pb-me-hp"><HpBar hp={v.hp} max={v.max}/><span>{v.hp}/{v.max}</span></div></div>
   <div className="pb-me-foot"><span className="pb-pips" aria-hidden="true">{Array.from({length:sorties.cap},(_,i)=><i key={i} className={i<sorties.left?'on':''}/>)}</span>
    <b>还能出征 {sorties.left}/{sorties.cap} 次</b>{sorties.next&&<small>约 {waitText(Math.max(0,sorties.next-clock))}后回来 1 次</small>}<small className="pb-me-record">{v.wins} 胜 {v.losses} 负</small></div>
  </div>}
  {/* why it cannot set out, right under its own card */}
  {why&&!pending&&<p className="pet-note pb-why">{why}，现在不能出征。</p>}
  {fighters.length>1&&<div className="pb-pick" role="group" aria-label="出征的灵宠"><small>换出征的灵宠</small><div>{fighters.map(p=>{const f=battle.pets[p.id];
   return <button key={p.id} type="button" aria-pressed={p.id===mine?.id} onClick={()=>setPick(p.id)}><PetMark kind={p.kind} stage={p.stage} size="ring"/><span>{p.name||label(p.kind)}<HpBar hp={f.hp} max={f.max} small/></span></button>})}</div></div>}
  <GuardLineup battle={battle} fighters={fighters} open={open} busy={busy}/>
  {pending&&<div className="pb-manual"><span>和{pending.targetName}自己出招的斗法还没打完{pending.size>1?`（${pending.size} 对 ${pending.size}）`:''}</span><button type="button" className="primary" onClick={()=>openDuelRoom('battle:'+pending.id)}>继续</button></div>}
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
   <details className="pet-grade-guide"><summary>斗法品级与越级条件</summary><p>{gradeRuleText}</p></details>
   {team&&<p className="pb-team-note">团体战：派 2–3 只轮流上场，对方也派同样只数；只算 1 次出征，赢了每击倒 1 只都有羽币。</p>}
   {view==='list'?<ul className="pb-opponents">{listed.map(o=>
    <li key={o.playerId}><PetMark kind={o.kind} stage={o.stage} size="ring"/><div><b>{o.name}</b><small><PetGradeBadge kind={o.kind}/> {label(o.kind)} · {petStageNames[o.stage]} Lv.{o.level}{o.standIn?' · 替补守家':''}{mine?` · ${relation(mine.kind,o.kind)}`:''}</small><HpBar hp={o.hp} max={o.max} small/></div>
     <div className="pet-actions"><button type="button" className="ghost" onClick={()=>setVisit(o.playerId)}>光顾</button>{goButton(o,'')}</div></li>)}</ul>
   :<ul className={'pb-foes'+(team?' team':'')}>{listed.map(o=>{
   const off=offReason(o),f=mine?elementFactor(mine.kind as never,o.kind as never):1;
   return <li key={o.playerId} className={off?'off':''}>
    <button type="button" className="pb-foe-visit" onClick={()=>setVisit(o.playerId)}>光顾</button>
    <PetMark kind={o.kind} stage={o.stage} size="entry"/><b>{o.name}</b><small><PetGradeBadge kind={o.kind}/> {label(o.kind)} · {petStageNames[o.stage]} Lv.{o.level}</small>
    <div className="pb-tags">{mine&&<em className={f>1?'up':f<1?'down':''}>{relation(mine.kind,o.kind)}</em>}{o.standIn&&<em>替补守家</em>}</div>
    <HpBar hp={o.hp} max={o.max} small/>
    {goButton(o,'pb-foe-go')}</li>})}</ul>}
   {opponents.length>shownOpponents&&<button type="button" className="ghost pb-more" aria-expanded={allOpponents} onClick={()=>setAllOpponents(x=>!x)}>{allOpponents?'收起':`看全部 ${opponents.length} 位球友`}</button>}</>
   :<p className="pet-note">还没有别的球友携带破壳的灵宠。</p>}
  {capture&&<CaptureBlock capture={capture} mine={mine} v={v} blocked={unfit} open={open} busy={busy} balance={balance}/>}
  {battle.battles.length>0&&<><h3 className="pb-sub">斗法记录 <small>最近 {battle.battles.length} 场</small></h3><ul className="pb-logs pb-records">{logs.map(b=>{const mineSide=b.side===0?b.attacker:b.defender,theirs=b.side===0?b.defender:b.attacker;
   return <li key={b.id} className={(b.winner===b.side?'win':'lose')+(b.ropeOffer?' rope':'')}><div className="pb-rec-vs" aria-hidden="true"><PetMark kind={mineSide.kind} stage={mineSide.stage} size="ring"/><i>VS</i><PetMark kind={theirs.kind} stage={theirs.stage} size="ring"/></div><BattleLine b={b}/><div className="pet-actions">
   {b.ropeOffer&&<button type="button" className="primary" disabled={busy||!!b.ropeOffer.block||balance<cheapest} title={b.ropeOffer.block??undefined} onClick={()=>rope(b)}>{b.ropeOffer.block??'甩缚灵索'}</button>}
   <button type="button" className="ghost pb-replay-go" onClick={()=>setReplayId(b.id)}>回放</button></div></li>})}</ul>
   {battle.battles.length>shownLogs&&<button type="button" className="ghost pb-more" aria-expanded={allLogs} onClick={()=>setAllLogs(x=>!x)}>{allLogs?`只看最近 ${shownLogs} 场`:`看全部 ${battle.battles.length} 场`}</button>}</>}
  <Fold label="斗法规则" note={capture&&!capture.off?'出征次数、击倒和缚灵索':'出征次数和击倒'}>
   <p className="pet-note">规则：出征次数最多攒 {battle.limits.sortieCap} 次，用掉的每 {battle.limits.sortieEvery} 分钟回来 1 次；气血不用管 {waitText(battle.limits.fullMinutes*60000)}从空到满；不限品阶；每只灵宠每天最多被挑战 {battle.limits.challengedPerDay} 次；打完一场{(battle.limits.restMinutes??1)>0?`喘口气 ${battle.limits.restMinutes??1} 分钟才能再斗`:'不用等就能再斗'}；活动进行中也能斗法。击倒对方多得 {battle.rewards?.knockout??battleSpirit.knockout} 羽币，赢了亲密 +{battle.rewards?.affinity??battleSpirit.affinity}，出征输了扣 {battle.rewards?.fine??5} 羽币；高品阶打赢低品阶，羽币和亲密减半，高两阶只得三分之一。</p>
   <p className="pet-note">{critText}</p>
   {rules&&!capture.off&&<p className="pet-note">斗法赢了、把对方灵宠打到重伤，10 分钟内可以甩一根缚灵索，几款任选（{rules.ropes.map(x=>`${x.name} ${x.price} 羽币、成功率 ${ropePct(x.chance)}%${'keep' in x&&x.keep?'、成功就永久归你':''}`).join('；')}），每周共 {rules.rope.perWeek} 根，捆住就押在你座下 {rules.days} 天。宗主赠予的灵宠和入门不满 {rules.newcomerDays} 天的球友不会被抓。</p>}
  </Fold>
  </>}
  {garden}
  {replayBox}
  {ropeBox}
 </section>;
}

/** The owner of the club's tools (lib/domain/pet-battle.ts petReviveAll, petRevivePlayer, petPotionPrice, petBattleLimits
 * and the club overview), folded under 「宗主工具」 at the foot of the 灵宠园 page whichever tab is open. */
export function PetOwnerTools({data,open,busy}:{data:ClubData;open:CardContext['open'];busy:boolean}){
 const battle=data.treasureShop.pets.battle as BattleView|undefined;
 return battle?.owner?<OwnerTools data={data} battle={battle} open={open} busy={busy}/>:null;
}
function OwnerTools({data,battle,open,busy}:{data:ClubData;battle:BattleView;open:CardContext['open'];busy:boolean}){
 const reviveAll=()=>open('赏赐全员回满','petReviveAll',{},[],()=>({}),'所有球友的每只破壳灵宠马上回满气血、解除重伤，不用他们的还魂丹，也不扣羽币。球友打开网站时会收到宗门赏赐提醒。会记入宗门事务记录。');
 // 宗主恢复一位球友的灵宠 (petRevivePlayer): pick the member; the hurt ones are listed first
 const targets=battle.reviveTargets??[];
 const reviveOne=()=>open('恢复球友灵宠','petRevivePlayer',{playerId:targets[0]?.playerId??''},[
   {key:'playerId',label:'球友',type:'select',options:targets.map(t=>[t.playerId,`${t.name}（${t.pets} 只${t.wounded?`，${t.wounded} 只重伤`:t.hurt?`，${t.hurt} 只没满血`:'，都满血'}）`])}],
  x=>({playerId:String(x.playerId)}),'这位球友的每只破壳灵宠（包括正被羁押的）马上回满气血、解除重伤，不用这位球友的还魂丹，也不扣羽币。只有这位球友会收到宗门赏赐提醒。会记入宗门事务记录。');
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
  '只升不降：不看局数和亲密，不用化形丹，也不扣任何人的羽币。升品阶后气血回满、解除重伤。亲密直接设到那一级的起点。会记入宗门事务记录。');
 const fruit=data.treasureShop.pets.fruit,eggPrice=data.treasureShop.pets.eggPrice,pokePrice=data.treasureShop.pets.pokeEgg?.price,kunlunPrice=data.treasureShop.pets.kunlunEgg?.price,quickenPrice=data.treasureShop.pets.quicken?.price,wisdomPrice=battle.learning?.wisdom.price,peachPrice=data.treasureShop.pets.peach?.price,naturePrice=data.treasureShop.pets.natureItem?.price;
 const prices=()=>open('灵宠道具价格','petPotionPrice',{heal:battle.potions.heal.price,revive:battle.potions.revive.price,...(fruit?{fruit:fruit.price}:{}),...(eggPrice!==undefined?{egg:eggPrice}:{}),...(pokePrice!==undefined?{pokeEgg:pokePrice}:{}),...(kunlunPrice!==undefined?{kunlunEgg:kunlunPrice}:{}),...(quickenPrice!==undefined?{quicken:quickenPrice}:{}),...(wisdomPrice!==undefined?{wisdom:wisdomPrice}:{}),...(peachPrice!==undefined?{peach:peachPrice}:{}),...(naturePrice!==undefined?{nature:naturePrice}:{}),...(battle.buffs?{raidBuff:battle.buffs.raid.price,regenBuff:battle.buffs.regen.price}:{})},[
   {key:'heal',label:`${battle.potions.heal.name}价格（羽币）`,type:'number',min:1,max:100000,step:1},{key:'revive',label:`${battle.potions.revive.name}价格（羽币）`,type:'number',min:1,max:100000,step:1},
   ...(fruit?[{key:'fruit',label:`${fruit.name}价格（羽币一个）`,type:'number' as const,min:1,max:100000,step:1}]:[]),
   ...(eggPrice!==undefined?[{key:'egg',label:'灵蛋价格（羽币一颗）',type:'number' as const,min:1,max:100000,step:1}]:[]),
   ...(pokePrice!==undefined?[{key:'pokeEgg',label:'宝可梦灵蛋价格（羽币一颗）',type:'number' as const,min:1,max:100000,step:1}]:[]),
   ...(kunlunPrice!==undefined?[{key:'kunlunEgg',label:'昆仑灵蛋价格（羽币一颗）',type:'number' as const,min:1,max:100000,step:1}]:[]),
   ...(quickenPrice!==undefined?[{key:'quicken',label:'催灵火价格（羽币一把）',type:'number' as const,min:1,max:100000,step:1}]:[]),
   ...(wisdomPrice!==undefined?[{key:'wisdom',label:'悟道丹价格（羽币一颗）',type:'number' as const,min:1,max:100000,step:1}]:[]),
   ...(peachPrice!==undefined?[{key:'peach',label:'蟠桃价格（羽币一个）',type:'number' as const,min:1,max:100000,step:1}]:[]),
   ...(naturePrice!==undefined?[{key:'nature',label:'洗心丹价格（羽币一颗，换一次性格）',type:'number' as const,min:1,max:100000,step:1}]:[]),
   ...(battle.buffs?[{key:'raidBuff',label:`${battle.buffs.raid.name}价格（羽币一颗，首领战伤害 ×2 一小时）`,type:'number' as const,min:1,max:100000,step:1},{key:'regenBuff',label:`${battle.buffs.regen.name}价格（羽币一颗，回气血 ×2 一小时）`,type:'number' as const,min:1,max:100000,step:1}]:[])],
  x=>({heal:Number(x.heal),revive:Number(x.revive),...(x.fruit!==undefined?{fruit:Number(x.fruit)}:{}),...(x.egg!==undefined?{egg:Number(x.egg)}:{}),...(x.pokeEgg!==undefined?{pokeEgg:Number(x.pokeEgg)}:{}),...(x.kunlunEgg!==undefined?{kunlunEgg:Number(x.kunlunEgg)}:{}),...(x.quicken!==undefined?{quicken:Number(x.quicken)}:{}),...(x.wisdom!==undefined?{wisdom:Number(x.wisdom)}:{}),...(x.peach!==undefined?{peach:Number(x.peach)}:{}),...(x.nature!==undefined?{nature:Number(x.nature)}:{}),...(x.raidBuff!==undefined?{raidBuff:Number(x.raidBuff)}:{}),...(x.regenBuff!==undefined?{regenBuff:Number(x.regenBuff)}:{})}),'改价从下一次购买起生效，已经存着的丹药、灵果、蟠桃、灵蛋和赏赐的催灵火不受影响；球友正开着旧价格的确认框时会提示刷新。会记入宗门事务记录。');
 const L=battle.limits;
 const limits=()=>open('出征次数、冷却和回血','petBattleLimits',{sortieCap:L.sortieCap,sortieEvery:L.sortieEvery,fullMinutes:L.fullMinutes,challengedPerDay:L.challengedPerDay,restMinutes:L.restMinutes??1},[
   {key:'sortieCap',label:'出征次数最多攒几次',type:'number',min:1,max:20,step:1},{key:'sortieEvery',label:'用掉的出征次数每几分钟回来 1 次',type:'number',min:1,max:720,step:1},
   {key:'fullMinutes',label:'气血只靠时间从空到满要几分钟',type:'number',min:10,max:4320,step:1},{key:'challengedPerDay',label:'每只灵宠每天最多被挑战次数',type:'number',min:1,max:20,step:1},{key:'restMinutes',label:'打完一场喘口气（冷却）几分钟，0 是不用等',type:'number',min:0,max:120,step:1}],
  x=>({sortieCap:Number(x.sortieCap),sortieEvery:Number(x.sortieEvery),fullMinutes:Number(x.fullMinutes),challengedPerDay:Number(x.challengedPerDay),restMinutes:Number(x.restMinutes)}),'马上生效，对所有球友都一样。回血按气血上限的比例算，幼崽、成年、化形都一样快；带着打球、灵果和丹药另外回血。营救不占出征次数。会记入宗门事务记录。');
 const R=battle.rewards??{knockout:battleSpirit.knockout,affinity:battleSpirit.affinity,fine:5};
 const rewards=()=>open('斗法奖励','petBattleRewards',{knockout:R.knockout,affinity:R.affinity,fine:R.fine},[
   {key:'knockout',label:'击倒对方得几羽币',type:'number',min:0,max:1000,step:1},{key:'affinity',label:'赢了灵宠亲密加几',type:'number',min:0,max:100,step:1},
   {key:'fine',label:'出征输了扣几羽币（守家输了不扣，0 是不扣）',type:'number',min:0,max:1000,step:1}],
  x=>({knockout:Number(x.knockout),affinity:Number(x.affinity),fine:Number(x.fine)}),'从下一场斗法起生效，对所有球友都一样；以前的战报不变。以大欺小照旧打折（高品阶或高 10 级以上打赢，奖励和扣的羽币按比例减少）。约战和首领战不受影响。会记入宗门事务记录。');
 const [overview,setOverview]=useState(false),[peek,setPeek]=useState<Log|null>(null);
 return <>
  <Fold label="宗主工具" note="回满、提升、价格、出征次数、冷却和回血、斗法奖励、全宗记录" className="pb-owner-fold">
   <div className="pet-actions pb-owner"><button type="button" className="secondary" disabled={busy} onClick={reviveAll}>宗主：赏赐全员回满</button>{targets.length>0&&<button type="button" className="secondary" disabled={busy} onClick={reviveOne}>宗主：恢复球友灵宠</button>}{boost.length>0&&<button type="button" className="secondary" disabled={busy} onClick={raise}>宗主：提升球友灵宠</button>}<button type="button" className="ghost" disabled={busy} onClick={prices}>宗主：灵宠道具价格</button><button type="button" className="ghost" disabled={busy} onClick={limits}>宗主：出征次数、冷却和回血</button><button type="button" className="ghost" disabled={busy} onClick={rewards}>宗主：斗法奖励</button><button type="button" className="ghost" disabled={busy} onClick={reset}>宗主：重置出征和防守次数</button>
    {battle.overview&&<button type="button" className="ghost" onClick={()=>setOverview(true)}>宗主：全宗斗法与光顾</button>}</div>
  </Fold>
  {overview&&battle.overview&&<Deferred><ClubOverview view={battle.overview} onClose={()=>setOverview(false)} onReplay={log=>{setOverview(false);setPeek(log)}}/></Deferred>}
  {peek&&(peek.team?<TeamReplay log={peek} onClose={()=>{setPeek(null);setOverview(true)}}/>:<BattleReplay log={peek} onClose={()=>{setPeek(null);setOverview(true)}}/>)}
 </>;
}

function BattleLine({b}:{b:Log}){
 const me=b.side,won=b.winner===me,when=new Intl.DateTimeFormat('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(b.at);
 if(b.team){
  // 团体斗法: how many on each side, how many of theirs fell and how many of one's own
  const n=b.team.attackers.length,theirs=b.team.ends[1-me].filter(x=>x<=0).length,ours=b.team.ends[me].filter(x=>x<=0).length;
  return <div><b className={won?'win':'lose'}>{won?'胜':'负'}</b>{me===0?`你派 ${n} 只灵宠团体挑战${b.defenderName}`:`${b.attackerName}派 ${n} 只灵宠来团体挑战你`}
   {` · 击倒 ${theirs} 只 · 倒下 ${ours} 只`}{won&&b.team.sweep?' · 全胜':''}{won&&b.coins?` · +${b.coins} 羽币`:''}{!won&&b.fine?` · 扣 ${b.fine} 羽币`:''}
   {b.rope?' · '+ropeLine(b.rope,me):''}<small>{when}</small></div>;
 }
 const mine=me===0?b.attacker:b.defender,theirs=me===0?b.defender:b.attacker,who=me===0?b.defenderName:b.attackerName;
 return <div><b className={won?'win':'lose'}>{won?'胜':'负'}</b>{me===0?`你的${mine.name||label(mine.kind)}${b.rescue?'去营救，':''}挑战${who}的${label(theirs.kind)}`:`${who}派${label(theirs.kind)}${b.rescue?'来营救，':'来'}挑战你的${mine.name||label(mine.kind)}`}
  {b.knockout?(won?' · 击倒对方':' · 被击倒'):''}{b.knockout&&won&&b.coins?` · +${b.coins} 羽币`:''}{!won&&b.fine?` · 扣 ${b.fine} 羽币`:''}
  {b.rescue?(me===0?(won?' · 救回来了':' · 没能救回'):(won?' · 守住了':' · 被对方救走了')):''}
  {b.rope?' · '+ropeLine(b.rope,me):''}<small>{when}</small></div>;
}

/** The replay: the arena in an iframe, the two health bars and what each step did, one step at a time. */
function BattleReplay({log,onClose,onRope}:{log:Log;onClose:()=>void;onRope?:()=>void}){
 useEffect(()=>holdReplayOpen(),[]);
 const result=useMemo(()=>log.v>=replayableFrom&&log.v<=battleRulesVersion?fight(log.attacker,log.defender,log.seed,log.v):null,[log]);
 // fought under rules newer than this page knows: the site was updated after the page loaded, so a refresh shows it
 const newer=log.v>battleRulesVersion;
 const frame=useRef<HTMLIFrameElement>(null),[ready,setReady]=useState(false),[flat,setFlat]=useState(false),[at,setAt]=useState(-1);
 // 回放搞好一点 (宗主 2026-12-11): 2 倍速, 再看一遍 (a fresh arena), and every step so far kept in a list
 const [fast,setFast]=useState(false),[take,setTake]=useState(0);
 const again=()=>{setTake(x=>x+1);setReady(flat);setAt(-1)};
 const steps=useMemo(()=>result?.steps??[],[result]),done=!result||at>=steps.length;
 const names=[log.side===0?'你的'+(log.attacker.name||label(log.attacker.kind)):log.attackerName+'的'+label(log.attacker.kind),log.side===1?'你的'+(log.defender.name||label(log.defender.kind)):log.defenderName+'的'+label(log.defender.kind)];
 const post=useCallback((m:Record<string,unknown>)=>frame.current?.contentWindow?.postMessage(m,location.origin),[]);
 useEffect(()=>{
  const listen=(e:MessageEvent)=>{if(e.origin!==location.origin||e.source!==frame.current?.contentWindow||!e.data)return;
   if(e.data.type==='arena:ready')setReady(true);else if(e.data.type==='arena:nowebgl'||e.data.type==='arena:error'){setFlat(true);setReady(true)}};
  addEventListener('message',listen);return()=>removeEventListener('message',listen);
 },[]);
 useEffect(()=>{if(ready&&at<0){const t=setTimeout(()=>setAt(0),500);return()=>clearTimeout(t)}},[ready,at]);
 useEffect(()=>{
  if(at<0||!result)return;
  if(at>=steps.length){post({type:'arena:end',winner:result.winner});return}
  const s=steps[at];
  post({type:'arena:step',by:s.by,move:s.move,...spiritFacts(s),...hitFacts(s.hits),...charmFacts(s,s.by),poison:!!s.burn&&s.name==='中毒',passive:s.passive,hit:!!s.hits?.length&&!s.burn,miss:!!s.hits?.length&&s.hits.every(h=>h.miss||h.immune),heal:!!s.heal||!!s.clearHeal,burn:!!s.burn,stunned:!!s.stunned,foiled:!!s.foiled,down:!!s.down,rise:!!s.rise,downSide:1-s.by,clear:s.clear});
  const t=setTimeout(()=>setAt(at+1),(s.down||s.rise?1700:1250)/(fast?2:1));return()=>clearTimeout(t);
 },[at,result,steps,post,fast]);
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose()};addEventListener('keydown',key);return()=>removeEventListener('keydown',key)},[onClose]);
 const shown=at<0?null:steps[Math.min(at,steps.length-1)];
 // at the end, the winner's 气血 as it was kept: 赢了回血 (winnerHp) puts some of what it lost back
 // from v19 a win over a lower stage or level brings less back (rewardShare)
 const pair=[log.attacker,log.defender],share=log.v>=levelBully.since?rewardShare(pair[log.winner]!,pair[1-log.winner]!,log.v):1;
 const healed=done&&result&&log.at>=winnerHealSince?winnerHpAt(log.at,log.winner,[log.attacker.hp,log.defender.hp][log.winner]!,result.hp[log.winner]!,[log.attacker.max,log.defender.max][log.winner]!,share):undefined;
 const hp=done&&result?result.hp.map((x,i)=>i===log.winner&&healed!==undefined?healed:x):shown?shown.hp:[log.attacker.hp,log.defender.hp];
 const back=healed!==undefined&&result&&healed>result.hp[log.winner]!?(log.at>=winnerMaxSince?`${names[log.winner]}赢了，回复上限 ${Math.round(winnerMaxShare*share*100)}% 的气血，现在 ${healed}。`:log.winner===1?`${names[1]}守住了家，气血回到开打前的 ${healed}。`:`${names[0]}赢了，补回这场掉的一半气血，现在 ${healed}。`):'';
 const won=log.winner===log.side;
 const src=arenaSrc(log.attacker,log.defender);
 return <div className="pb-replay" role="dialog" aria-modal="true" aria-label="斗法回放">
  <div className="pb-replay-box">
   <div className="pb-replay-bars">{[log.attacker,log.defender].map((f,i)=><div key={i} className={i===1?'right':''}><b>{names[i]}</b><small>{petStageNames[f.stage]} Lv.{f.level} · {hp[i]}/{f.max}</small><HpBar hp={hp[i]} max={f.max} chip/></div>)}</div>
   <div className="pb-arena">{!flat&&<iframe key={take} ref={frame} src={src} title="斗法回放"/>}
    {shown&&!done&&<StepFloats key={at} step={shown}/>}{flat&&<p className="pet-note">这台设备不支持 3D 显示，下面照样逐回合显示战况。</p>}</div>
   <p className="pb-caption" aria-live="polite">{!result?(newer?'这场斗法用的是刚更新的规则，这个页面还是更新前的版本。刷新一下就能看回放。':'这场斗法是很早以前的规则打的，只能看结果。'):done?(won?`赢了！${log.knockout?'把对方打到重伤。':'打满回合，剩余气血比对方多。'}${back}`:`输了。${log.knockout?'被打到重伤，下一场活动它要歇着。':'打满回合，剩余气血比对方少。'}`):shown?caption(shown,names,log.v):'准备开打…'}</p>
   {result&&steps.length>0&&<div className="pb-replay-progress"><small>{done?`打完 · 共 ${result.rounds} 回合`:shown?`第 ${shown.round} 回合`:'准备'}</small><span><i style={{width:`${Math.round(Math.max(0,Math.min(at,steps.length))/steps.length*100)}%`}}/></span></div>}
   {result&&at>0&&<ol className="pb-replay-log" aria-label="每一步">{steps.slice(0,Math.min(at,steps.length)).map((s,i)=><li key={i} className={s.by===log.side?'mine':''}>{caption(s,names,log.v)}</li>).reverse()}</ol>}
   <div className="pet-actions">{!done&&<button type="button" className="ghost" onClick={()=>setAt(steps.length)}>跳过</button>}
    {!done&&result&&<button type="button" className="ghost" aria-pressed={fast} onClick={()=>setFast(x=>!x)}>{fast?'2 倍速':'1 倍速'}</button>}
    {done&&result&&steps.length>0&&<button type="button" className="ghost" onClick={again}>再看一遍</button>}
    {newer&&<button type="button" className="primary" onClick={()=>location.reload()}>刷新</button>}
    {done&&onRope&&<button type="button" className="primary" onClick={onRope}>甩缚灵索</button>}
    <button type="button" className={done&&onRope?'ghost':'primary'} onClick={onClose}>{done?'关闭':'离开'}</button></div>
  </div>
 </div>;
}
/** Over the arena for one step: the 气血 each side lost or got back, a miss, 会心 a little bigger. Side 0 stands on the left. */
function StepFloats({step:s}:{step:BattleStep}){
 const marks:{side:0|1;text:string;tone:string}[]=[],foe=(1-s.by) as 0|1;
 if(s.burn)marks.push({side:foe,text:`-${s.burn}`,tone:'burn'});
 for(const h of s.hits??[])marks.push(h.miss?{side:foe,text:'躲开',tone:'miss'}:h.immune?{side:foe,text:'透明',tone:'miss'}:{side:foe,text:`-${h.damage}`,tone:h.crit?'crit':'hit'});
 if(s.heal)marks.push({side:s.by,text:`+${s.heal}`,tone:'heal'});
 if(s.clearHeal)marks.push({side:s.by,text:`+${s.clearHeal}`,tone:'heal'});
 // the move's name on the stage, on the side of the one using it
 const move=!s.burn&&s.name?s.name:'';
 if(!marks.length&&!move)return null;
 return <div className="pb-floats" aria-hidden="true">{move&&<span className={'pb-move'+(s.by?' right':'')}>{move}</span>}{marks.map((m,i)=><b key={i} className={`${m.side?'right':'left'} ${m.tone}`} style={{animationDelay:`${0.44+i*0.16}s`}}>{m.text}</b>)}</div>;
}
function caption(s:BattleStep,names:string[],v:number){
 const who=names[s.by],foe=names[1-s.by];
 const clear=s.clear===undefined?'':v>=clearImmune.since?`${names[s.clear]}身体变透明了，接下来两回合不受伤害，每回合回复 ${Math.round(clearImmune.heal*100)}% 气血。`:`${names[s.clear]}身体变透明了，接下来两回合受伤减半。`;
 const healed=s.clearHeal?`${who}透明中回复 ${s.clearHeal} 点气血，`:'';
 if(s.burn)return `${foe}${s.name==='中毒'?'中了毒':'被灼烧'}，掉了 ${s.burn} 点气血${s.rise&&s.note?.startsWith('瑞兽重生')?'，'+s.note:''}${s.down?'，倒下了':''}。${clear}`;
 if(s.stunned||s.foiled)return `第 ${s.round} 回合：${healed}${who}${s.note}。`;
 let text=`第 ${s.round} 回合：${healed}${who}${s.passive?'自动触发':'使出'}「${s.name}」`;
 if(s.hits?.length)text+='，'+s.hits.map(h=>h.miss?'被躲开了':h.immune?h.seal==='seal_void'?'被虚无魂印抵消':'打在透明的身体上，没有受伤':`造成 ${h.damage} 点伤害${h.crit?'（会心！）':''}${h.strong?'（克制）':''}`).join('，再');
 if(s.heal)text+=`，回复 ${s.heal} 点气血`;
 if(s.note&&!s.rise)text+=`（${s.note}）`;
 if(s.rise)text+=s.note?.startsWith('瑞兽重生')?'。'+foe+s.note+'！':s.note?.includes('轮回')?`。${foe}触发轮回魂印，回溯至此前状态！`:`。${foe}倒下了，又浴火重生！`;else if(s.down)text+=`。${foe}倒下了！`;
 return text+(text.endsWith('！')?'':'。')+clear;
}

/** 团体斗法的回放 (2026-12-11 宗主): fought again here with the 约战 engine and acted out on the 约战 stage, the fallen
 * replaced in turn; then what became of every pet on both sides. */
function TeamReplay({log,onClose,onRope}:{log:Log;onClose:()=>void;onRope?:()=>void}){
 useEffect(()=>holdReplayOpen(),[]);
 const team=log.team!,newer=log.v>battleRulesVersion,me=log.side;
 const sides=useMemo(()=>[team.attackers,team.defenders] as unknown as [DuelFighter[],DuelFighter[]],[team]);
 const moves=team.moves,final=useMemo(()=>newer?null:moves?manualFight(sides[0],sides[1],log.seed,log.v,moves,true):teamFight(sides[0],sides[1],log.seed,log.v),[newer,sides,log.seed,log.v,moves]);
 const [st,setSt]=useState(()=>startDuel([{playerId:'attacker',pets:sides[0]},{playerId:'defender',pets:sides[1]}],log.seed,log.v));
 const [playing,setPlaying]=useState(false),[done,setDone]=useState(!final);
 // the fight goes onto the stage once it has come up; when it has all been played, the result
 useEffect(()=>{if(!final)return;const t=setTimeout(()=>setSt(final),600);return()=>clearTimeout(t)},[final]);
 useEffect(()=>{if(final&&st===final&&!playing){const t=setTimeout(()=>setDone(true),900);return()=>clearTimeout(t)}},[final,st,playing]);
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose()};addEventListener('keydown',key);return()=>removeEventListener('keydown',key)},[onClose]);
 const names:[string,string]=[log.attackerName,log.defenderName],won=log.winner===me;
 const who=(i:0|1)=>i===me?'你的':names[i]+'的';
 const ends=team.ends;
 return <div className="pb-replay" role="dialog" aria-modal="true" aria-label="团体斗法回放">
  <div className="pb-replay-box">
   {!done&&final&&<DuelStage st={st} you={me} names={names} onPlaying={setPlaying}/>}
   {newer&&<p className="pb-caption">这场斗法用的是刚更新的规则，这个页面还是更新前的版本。刷新一下就能看回放。</p>}
   {done&&<><p className="pb-caption" aria-live="polite">{won?'赢了！':'输了。'}{log.knockout?(won?'对方全倒了。':'你这边全倒了。'):'打满步数，按剩余气血的比例定胜负。'}
     {won&&team.healed?'上场的灵宠都回满了气血。':''}{won&&team.sweep?`一只都没倒，全胜多得 ${team.sweep} 羽币。`:''}{won&&log.coins?`一共得 ${log.coins} 羽币。`:''}{!won&&log.fine?`扣了 ${log.fine} 羽币。`:''}</p>
    <ul className="pb-logs">{([0,1] as const).map(i=>[team.attackers,team.defenders][i].map((f,k)=><li key={i+':'+f.petId}><div><b className={i===me?'win':''}>{who(i)}{i===me&&f.name?f.name:label(f.kind)}</b>
     <small>{petStageNames[f.stage]} Lv.{f.level} · {!team.played[i][k]?'没上场':ends[i][k]<=0?'倒下了':`剩 ${ends[i][k]}/${f.max} 气血`}</small></div></li>))}</ul></>}
   <div className="pet-actions">{!done&&<button type="button" className="ghost" onClick={()=>setDone(true)}>跳过</button>}
    {done&&final&&<button type="button" className="ghost" onClick={()=>{setDone(false);setSt(startDuel([{playerId:'attacker',pets:sides[0]},{playerId:'defender',pets:sides[1]}],log.seed,log.v));setTimeout(()=>setSt(final),600)}}>再看一遍</button>}
    {newer&&<button type="button" className="primary" onClick={()=>location.reload()}>刷新</button>}
    {done&&onRope&&<button type="button" className="primary" onClick={onRope}>甩缚灵索</button>}
    <button type="button" className={done&&onRope?'ghost':'primary'} onClick={onClose}>{done?'关闭':'离开'}</button></div>
  </div>
 </div>;
}
/** 缚灵索结算 (docs/PET_BATTLE.md): how the rope just thrown went, shown once its record arrives. */
function RopeResult({log,days,onClose}:{log:Log;days:number;onClose:()=>void}){
 useEffect(()=>holdReplayOpen(),[]);
 const r=log.rope!,caught=log.team?.defenders.find(x=>x.petId===r.petId)??log.defender,o=ropeOutcome(r,days,log.defenderName,label(caught.kind));
 return <div className={'pb-replay pb-rope-result '+r.result} role="dialog" aria-modal="true" aria-label="缚灵索结算">
  <div className="pb-replay-box"><b className="pb-rope-title">{o.title}</b><p>{o.text}</p>
   <small className="pet-note">{ropeOf(r.kind).name} · 成功率 {ropePct(r.chance)}% · 花了 {ropeOf(r.kind).price} 羽币</small>
   <div className="pet-actions"><button type="button" className="primary" onClick={onClose}>知道了</button></div></div>
 </div>;
}
