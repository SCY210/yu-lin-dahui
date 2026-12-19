import {castZodiac,isZodiacMove,zodiacBegin,zodiacFinish,zodiacHurt,zodiacLeave} from './pet-zodiac';
import {interceptWing,finishWing,beginLion,crystalBase} from './pet-crystallion';
import {catchPearl,releasePearl,wakeBlocked,pearlLog,canReply,pearl,pearlAt,pearlChain,pearlLow,pearlProtection} from './pet-pearlcat';
import {armMoonWard,finishMoon,recordMoonWard,spendMoon} from './pet-moon-phase';
import {darkFoxSince,darkFoxGiftSince,darkStrike,interceptMirror,observeAttack,resetMirrors} from './pet-darkfox';
import {shanhaiWard} from './pet-shanhai-ward';
import {scrollTrial,isScroll,nineArtsSince,legacyTrialScroll,castScroll,interceptScroll,finishScrollAction,leaveScrollField,takeRecoil,type ScrollSide} from './pet-practice-books';
import {stanceSince,stanceBegin,stanceOpen,stanceStrike,stanceClose,stanceTaken,stanceBurn,leaveStanceField} from './pet-stances';
import {isTrialKind,type BattleKind as PetKind} from './pet-trial';
import {pvpInitiativeSince} from './pet-initiative';
import {bossPierce,bossShare,seededRandom,mirrorReturn,carriesScroll,bindPracticeScrolls,artKindFactor,arceusOpeningSince,openingArceusPlate,strikeSteps,pvpInitiative,pvpInitiativeRoll,arceusRenewalAttack,finishArceusRenewal,baizeIgnoresElementWeakness,awakenArceusPlate,battleElementSteps,finishJudgment,plateJudgment,plateBurst,plateWard,guardWithPlate,stageRank,type StrikeOptions,afterWards,baseMissChance,ruleFor,castDesigned,originalRecovery,rebirthFor,designedPower,gradeAdvantage,gradeSave,critRule,foxPhantomMove,charmTakes,charmNote,foxBurst,foxAfter,foxCharm,isFeiyue,applyBudong,wilts,wiltRule,consumeHitCharge,finishCrouch,shellTurns,bookBurst,atlasBonus,atlasPierce,breaksAtlas,finishAtlas,usableMoves,hasPuniSeal,puniFirst,puniEnter,puniPreventHit,puniDamaged,puniPurify,puniRewind,puniTurnEnd,puniPassives,type BattleHit,type PuniEvent,canRebirth,baizeRise,isBaize,baizeMightOf,moveBase,liftFactor,puniSealEffect,skillEffectId,bodyOf,clearOpenSince,clearStopSince,defenseScale,clearHeal,rebirthNote,supportMove,artPower,battleRulesVersion,turnsClear,hitsOf,isArt,movesOf,side,skillDamageFactor,skillLevelOf,type Fighter,type FightStage,type Side,type Skill,type SkillId,edgeFactor,elementEdge,elementSteps,combatElements,strikeElements} from './pet-battle-rules';
import {castFeifei,finishWorry,isFeifeiMove,storeWorry} from './pet-feifei';
import {castSnow,isSnowMove} from './pet-snowdeer';
import {castXiongshui,isXiongshuiMove,xiongshuiAfter,xiongshuiAttack,xiongshuiDefense,xiongshuiDodged,xiongshuiHealTax,xiongshuiLeave,xiongshuiPin,xiongshuiShot,xiongshuiSince,xiongshuiStart,xiongshuiTaken,xiongshuiUnload} from './pet-xiongshui';
import {castMyth,isMythMove,mythAfter,mythBegin,mythDefense,observeMyth} from './pet-myths';
import {fields,fieldSince,fieldTune,fieldAt,fieldBurn,fieldCooldown,fieldCrit,fieldDefense,fieldDodgeOdds,fieldGaleDodge,fieldInverts,fieldMiss,fieldStrike,fieldTick,type FieldId} from './pet-fields';

/** 灵宠约战 (docs/PET_DUEL.md): two members in one room take turns, one move each, until one side has no pet standing.
 * Everything here is pure: the room (lib/pet-duel-room.ts) keeps a DuelState, applies each move with applyDuelMove and
 * sends both players the result. The numbers are the auto battle's (pet-battle-rules.ts) apart from the element edge,
 * and the moves that went first there mean something else when the two sides take turns. */
export const duelRulesVersion=1;
/** 克制 counts for more here than in the auto battle, so picking and switching pets matter. */
export const duelElementEdge={strong:1.3,weak:0.77} as const;
/** Each side's moves at most; a switch, a skipped move and a timed-out one all count. 50 from rules v15 (2026-12-11 宗主), 40 before. */
export const duelMoveLimit=40,duelMovesFrom={v:15,moves:50};
export const duelMovesAt=(bv:number)=>bv>=duelMovesFrom.v?duelMovesFrom.moves:duelMoveLimit;
export const duelSizes=[1,2,3] as const;
export type DuelSize=typeof duelSizes[number];
/** How long a player has for each choice, and how long one may be out of the room before losing. */
export const duelTurnMs=20000;

export type DuelFighter=Fighter&{petId:string;name:string;affinity?:number;
 /** 不受五行克制：它打别人、别人打它都按 ×1（首领战的白泽，2026-12-11 宗主）。存在每一场里，旧战报没有这一项，照旧。 */noElement?:boolean;
 /** 玄冰封冰封的几率，盖过秘术等级算的（首领战小雪，pet-raid-rules.ts raidBossKit） */iceOdds?:number};
export type PetState=ScrollSide&{petId:string;name:string;/** came in and has not moved yet */fresh:boolean;/** its last attack missed */missed:boolean;
 /** 首领战 v5：由本场引擎只给玩家珍珠灵猫设置，战报中的原始灵宠不写入。 */raidCatDamage?:number;
 /** 首领战：首领这一招对它最多还能打掉多少气血（pet-raid-rules.ts raidSurvive），只在首领出招时有 */capLeft?:number;
 /** 首领抗性（v76）：这一场已经按气血上限扣掉的（bossShareCap） */shareTaken?:number};
export type DuelSide={playerId:string;pets:PetState[];active:number;moves:number};
export type DuelHit=BattleHit&{/** 首领战 v5：这一段命中猫时实际存下的逆潮珠。 */pearlStored?:number};
export type DuelStep={plate?:Side['plate'];n:number;by:0|1;pet:number;kind:'skill'|'passive'|'switch'|'replace'|'skip'|'burn'|'forfeit';move?:SkillId;name?:string;
 to?:number;hits?:DuelHit[];heal?:number;/** 透明中回的气血（规则 v12） */clearHeal?:number;burn?:number;/** 场地的环境效果（v72，pet-fields.ts） */field?:FieldId;/** 灵宠大赛换了场地：换成的这一块 */shift?:FieldId;note?:string;down?:boolean;rise?:boolean;stunned?:boolean;/** 被魅惑没出成招（规则 v41） */charmed?:boolean;foiled?:boolean;/** 这一方变透明了（规则 v9） */clear?:0|1;
 hp:[number[],number[]];active:[number,number]};
export type DuelEnd={winner:0|1;reason:'knockout'|'limit'|'forfeit'|'left'};
/** 灵宠大赛的一局（lib/domain/pet-cup.ts）：场地按 fields 的顺序每 every 回合换一块，每边最多 limit 招。 */
export type DuelCup={fields:FieldId[];every:number;limit:number};
export type DuelState={/** 这一场的场地（v72）；首领战没有。大赛里是现在这块 */field?:FieldId;/** 灵宠大赛 */cup?:DuelCup;pearlSeed?:number;scrolls?:typeof scrollTrial;books?:true;raid?:boolean;/** 九婴活动的首领战也能用九卷秘术（2026-12-15 宗主） */raidScrolls?:true;v:number;bv:number;rng:number;turn:0|1;/** a side whose pet fell picks the next one before anyone moves */replace?:0|1;
 sides:[DuelSide,DuelSide];steps:DuelStep[];end?:DuelEnd};
export type DuelMove={type:'skill';skill:SkillId}|{type:'switch';to:number};

/** mulberry32, its state kept in the DuelState so a room can stop and pick up again. */
function draw(st:DuelState){
 st.rng=(st.rng+0x6d2b79f5)>>>0;let t=st.rng;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;
}
/** v59 玄曜只在演武开放。v60 正式对局使用普通倍率，演武沿用旧试用倍率。
 * 本机标记放在本场阵位上，不从宠物名、请求字段或保存的快照推断。 */
const practiceFox=Symbol('玄曜九尾 · 本机演武');
const gentleKind=(kind:PetKind,v:number)=>isTrialKind(kind)||kind==='darkfox'&&v>=darkFoxSince&&v<darkFoxGiftSince;
const gentleSide=(p:Side,v:number)=>gentleKind(p.f.kind,v)||practiceFox in p;
export function duelElement(a:PetKind,b:PetKind,v:number=battleRulesVersion){
 const gentle=gentleKind(a,v)||gentleKind(b,v);
 return edgeFactor(elementSteps(a,b,v),gentle?elementEdge:duelElementEdge);
}
/** 房间展示和实际出招用同一份战斗中属性，含无五行首领。 */
/** 传了 move 就按那一招的属性算（v52 起，strikeSteps；id 为空是普通攻击）；不传按灵宠，只作房间提示。 */
export function duelBattleElement(me:Side,foe:Side,v:number,move?:{id?:SkillId},field?:FieldId){
 // 原三灵只有显式选择山海新招才与八兽和限定试用同用练习倍率。
 const gentle=me.myth||foe.myth||gentleSide(me,v)||gentleSide(foe,v);
 // 五行逆乱（v72）：克制倒过来
 const flip=field&&fieldInverts(fieldAt(field,v))?-1:1;
 return (me.f as DuelFighter).noElement||(foe.f as DuelFighter).noElement?1:edgeFactor(flip*(move?strikeSteps(me,foe,move.id,v):battleElementSteps(me,foe,v)),gentle?elementEdge:duelElementEdge);
}
type DuelOptions={raid?:true;raidScrolls?:true;scrolls?:typeof scrollTrial;/** 场地（v72），首领战忽略 */field?:FieldId;/** 灵宠大赛：换场地的顺序和每边招数上限 */cup?:DuelCup};
const pet=(f:DuelFighter,bv:number,options?:DuelOptions,legacyFox=false):PetState=>({...side(options?.scrolls===scrollTrial?bindPracticeScrolls(f,bv,legacyFox):f,bv,options),petId:f.petId,name:f.name,fresh:true,missed:false});
const activeOf=(st:DuelState,i:0|1)=>st.sides[i].pets[st.sides[i].active];
const standing=(s:DuelSide)=>s.pets.filter(p=>p.hp>0).length;
const snapshot=(st:DuelState):Pick<DuelStep,'hp'|'active'>=>({hp:[st.sides[0].pets.map(p=>p.hp),st.sides[1].pets.map(p=>p.hp)],active:[st.sides[0].active,st.sides[1].active]});

/** Start: side 0 challenged side 1. Each team in the order chosen, its first pet going in first. The faster lead moves
 * first. From v52 PvP, exact ties use a separate draw from the saved seed, without consuming combat RNG. */
export function startDuel(teams:[{playerId:string;pets:DuelFighter[]},{playerId:string;pets:DuelFighter[]}],seed:number,bv:number=battleRulesVersion,options?:DuelOptions):DuelState{
 const cup=!options?.raid&&options?.cup&&bv>=fieldSince&&options.cup.fields.length?{fields:options.cup.fields.map(f=>fieldAt(f,bv)),every:Math.max(1,options.cup.every),limit:Math.max(1,options.cup.limit)}:undefined;
 const practice=options?.scrolls===scrollTrial&&!options.raid,field=options?.raid?'plain':cup?cup.fields[0]:fieldAt(options?.field,bv);
 if(options?.field||options?.cup){options={...options};delete options.field;delete options.cup;if(!Object.keys(options).length)options=undefined}
 const legacyFox=practice&&bv===darkFoxSince&&teams.some(t=>t.pets.some(f=>f.kind==='darkfox'));
 const enabled=legacyFox&&teams.some(t=>t.pets.some(f=>f.moves?.some(isScroll)));
 if(!enabled&&options?.scrolls)options=options.raid?{raid:true,...(options.raidScrolls?{raidScrolls:true as const}:{})}:undefined;
 const sides=teams.map(t=>({playerId:t.playerId,pets:t.pets.map(f=>pet(f,bv,options,legacyFox)),active:0,moves:0})) as [DuelSide,DuelSide];
 if(practice&&bv>=darkFoxGiftSince)for(const team of sides)for(const p of team.pets){
  if(p.f.kind==='darkfox')Object.defineProperty(p,practiceFox,{value:true});
 }
 const a=sides[0].pets[0],b=sides[1].pets[0],turn:0|1=bv>=pvpInitiativeSince&&!options?.raid?pvpInitiative(a,b,pvpInitiativeRoll(seed)):puniFirst(a,b,bv)?0:puniFirst(b,a,bv)?1:a.spd>b.spd?0:1;
 const st:DuelState={...(field!=='plain'?{field}:{}),...(cup?{cup}:{}),...(options?.raid?{raid:true as const,...(options.raidScrolls?{raidScrolls:true as const}:{})}:{}),v:duelRulesVersion,bv,rng:seed>>>0,turn,sides,steps:[]};
 if(enabled)Object.defineProperty(st,'scrolls',{value:scrollTrial});
 if((!st.raid||st.raidScrolls)&&bv>=nineArtsSince&&sides.some(t=>t.pets.some(p=>carriesScroll(p.f,bv))))st.books=true;
 if(!st.raid&&bv>=pearl.since&&sides.some(t=>t.pets.some(p=>canReply(p,bv))))st.pearlSeed=seed>>>0;
 if(!st.raid)openingPlates(st);
 return st;
}
/** The skills it may use now: those of its stage, not cooling down. 涅槃 works by itself. */
export function readySkills(st:DuelState,i:0|1):Skill[]{const me=activeOf(st,i);return usableMoves(me.f,me.cd,st.bv)}
/** What a player who lets the time run out does: the plain attack, or the first pet still standing. */
export function timeoutMove(st:DuelState,i:0|1):DuelMove{
 if(st.replace===i)return {type:'switch',to:st.sides[i].pets.findIndex(p=>p.hp>0)};
 return {type:'skill',skill:readySkills(st,i)[0]?.id??movesOf(activeOf(st,i).f,st.bv)[0].id};
}
/** Whose choice it is now, if the duel is not over. */
export const duelWaitingFor=(st:DuelState):0|1|undefined=>st.end?undefined:st.replace??st.turn;

function finish(st:DuelState,end:DuelEnd){st.end=end}
const raidBoss=(p:PetState)=>p.petId==='boss'||typeof p.f.bulk==='number'&&p.f.bulk>1;
/** 首领抗性（v76）：按气血上限扣的伤害打首领，一场合计最多是这一场直接伤害的 bossShare.ratio。直接伤害 = 开场气血 − 现在气血 − 已经这样扣掉的。
 * 不是首领战、不是首领、旧版本照原样。 */
export function bossShareCap(st:Pick<DuelState,'raid'|'bv'>,p:PetState,raw:number){
 if(!st.raid||st.bv<bossShare.since||!raidBoss(p)||raw<=0)return raw;
 const taken=p.shareTaken??0,start=Math.max(0,Math.min(p.f.max,Math.round(p.f.hp))),direct=Math.max(0,start-p.hp-taken);
 const n=Math.max(0,Math.min(raw,Math.floor(direct*bossShare.ratio)-taken));
 p.shareTaken=taken+n;return n;
}
/** 首领破防上限（v77）：无视防御的招打首领，防御最少留下不破防时的 bossPierce.keep。 */
const piercedBoss=(st:DuelState,foe:PetState,opts:StrikeOptions)=>st.raid&&st.bv>=bossPierce.since&&raidBoss(foe)&&(opts.ignoreDef||opts.atlas||(opts.xsPierce??0)>0);
const fieldOf=(st:DuelState)=>st.raid?'plain':fieldAt(st.field,st.bv);
/** 场地的环境效果（v72）：这一方自己出完一招以后，按它出过几招算「回合」，只作用在它场上的灵宠。 */
function fieldTurn(st:DuelState,i:0|1){
 const field=fieldOf(st);if(field==='plain')return;
 const me=st.sides[i],p=activeOf(st,i),foe=activeOf(st,1-i as 0|1);if(p.hp<=0)return;
 // 大赛里按这块场地上的第几回合算；天劫一上场就劈，越劈越狠
 const age=st.cup?(me.moves-1)%st.cup.every+1:me.moves,round=st.cup&&field==='tribulation'?age+fieldTune.tribulationFrom-1:age;
 const tick=fieldTick(field,combatElements(p,st.bv),round,bodyOf(p.f),p.hp/p.f.max<foe.hp/foe.f.max);if(!tick)return;
 if(tick.damage){
  if(p.clear)return;
  p.hp=Math.max(0,p.hp-tick.damage);
  const step:DuelStep={n:st.steps.length,by:i,pet:me.active,kind:'burn',name:tick.name,burn:tick.damage,field,...snapshot(st)};
  const down=fall(st,i,step);Object.assign(step,snapshot(st));st.steps.push(step);
  if(down)fallen(st,i);
 }else if(tick.heal&&p.hp<p.f.max){
  const before=p.hp;p.hp=Math.min(p.f.max,p.hp+tick.heal);
  st.steps.push({n:st.steps.length,by:i,pet:me.active,kind:'passive',name:tick.name,heal:p.hp-before,field,...snapshot(st)});
 }
}
function protectedSide(st:DuelState){return st.raid?undefined:gradeAdvantage(activeOf(st,0).f,activeOf(st,1).f,st.bv)}
function checkLimit(st:DuelState){
 const limit=st.cup?.limit??duelMovesAt(st.bv);
 if(st.end||st.sides[0].moves<limit||st.sides[1].moves<limit)return;
 const share=(s:DuelSide)=>s.pets.reduce((n,p)=>n+p.hp,0)/s.pets.reduce((n,p)=>n+p.f.max,0);
 finish(st,{winner:protectedSide(st)??(share(st.sides[0])>share(st.sides[1])?0:1),reason:'limit'});
}
/** After `i`'s pet falls: the duel is over, or that side picks its next pet. */
function fallen(st:DuelState,i:0|1){
 if(!standing(st.sides[i]))finish(st,{winner:(1-i) as 0|1,reason:'knockout'});
 else st.replace=i;
}
function passive(st:DuelState,i:0|1,e:PuniEvent){
 const step:DuelStep={n:st.steps.length,by:i,pet:st.sides[i].active,kind:'passive',move:e.id,name:`魂印·${puniPassives.find(x=>x.id===e.id)!.name}`,note:e.note,...(e.heal?{heal:e.heal}:{}),...(e.damage?{hits:[{damage:e.damage}]}:{}),...snapshot(st)};
 if(e.damage&&fall(st,1-i as 0|1,step))fallen(st,1-i as 0|1);Object.assign(step,snapshot(st));st.steps.push(step);
}
function openingPlates(st:DuelState){
 if(st.bv<arceusOpeningSince||st.raid)return;
 for(const i of [0,1] as const){
  const event=openingArceusPlate(activeOf(st,i),activeOf(st,1-i as 0|1),st.bv);
  if(event)st.steps.push({n:st.steps.length,by:i,pet:st.sides[i].active,kind:'passive',...event,...snapshot(st)});
 }
}
function enter(st:DuelState,i:0|1){const event=puniEnter(activeOf(st,i),activeOf(st,1-i as 0|1),st.bv);if(event)passive(st,i,event)}

/** Apply a player's choice. Throws on a choice that is not theirs to make or not allowed; the room then ignores it. */
export function applyDuelMove(st:DuelState,i:0|1,move:DuelMove,raidReply?:RaidReply):DuelStep[]{
 if(st.end)throw new Error('约战已经结束');
 if(duelWaitingFor(st)!==i)throw new Error('还没轮到你');
 const from=st.steps.length,me=st.sides[i];
 // 新版资格来自服务端战斗快照，跨 WebSocket、存档和回放不依赖本机符号。
 const books=(!st.raid||!!st.raidScrolls)&&(st.bv>=nineArtsSince?st.books:st.scrolls===scrollTrial);
 if(move.type==='skill'&&isScroll(move.skill)&&(!books||st.bv<nineArtsSince&&!legacyTrialScroll(move.skill)||!readySkills(st,i).some(s=>s.id===move.skill)))throw new Error('这个技能现在用不了');
 if(st.replace===i){
  if(move.type!=='switch'||!me.pets[move.to]||me.pets[move.to].hp<=0)throw new Error('选一只还没倒下的灵宠上场');
  delete activeOf(st,i).crystal;delete activeOf(st,1-i as 0|1).crystal;
  resetMirrors(activeOf(st,i),activeOf(st,1-i as 0|1));
  me.active=move.to;me.pets[move.to].fresh=true;st.replace=undefined;
  if(me.pets[move.to].puni)me.pets[move.to].puni!.entered=false;
  st.steps.push({n:st.steps.length,by:i,pet:move.to,kind:'replace',to:move.to,name:me.pets[move.to].name,...snapshot(st)});
  openingPlates(st);enter(st,i);
  return st.steps.slice(from);
 }
 me.moves++;
 const p=activeOf(st,i);
 // 残血开局 (v17): a 樱冠六角 on the field already below half (from the start, or switched in) turns clear now
 let opened:0|1|undefined;
 if(st.bv>=clearOpenSince)for(const j of [i,1-i] as (0|1)[])if(turnsClear(activeOf(st,j),st.bv))opened=j;
 enter(st,i);enter(st,1-i as 0|1);
 if((st.raid||st.bv<pvpInitiativeSince)&&me.moves===st.sides[1-i as 0|1].moves+1&&puniFirst(p,activeOf(st,1-i as 0|1),st.bv))passive(st,i,{id:'seal_eternal',note:'永恒魂印：气血占优，优先行动'});
 const immune=puniPurify(p,st.bv);if(immune)passive(st,i,immune);
 // at the start of its own move, what protected it through the other side's moves wears off
 if(p.pearlWall)delete p.pearlWall;
 if(p.moon?.watching)delete p.moon.watching;
 if(p.guard)p.guard--;if(p.tiger==='guard')p.tiger='ready';if(p.armor)p.armor--;
 // 透明 (v12) counts its own moves too: each one while still clear afterwards brings back 10%
 let healed=0;if(p.clear){p.clear--;if(p.clear&&p.hp>0)healed=clearHeal(p)}
 if(move.type==='switch'){
  if(move.to===me.active||!me.pets[move.to]||me.pets[move.to].hp<=0)throw new Error('选一只还没倒下的后备灵宠');
  delete p.tiger;delete p.crystal;delete activeOf(st,1-i as 0|1).crystal;xiongshuiLeave(p);zodiacLeave(p,activeOf(st,1-i as 0|1));
  if(p.moon)p.moon={};
  resetMirrors(p,activeOf(st,1-i as 0|1));
  if(books)leaveScrollField(p,activeOf(st,1-i as 0|1),true);
  if(st.bv>=stanceSince&&!st.raid)leaveStanceField(p,activeOf(st,1-i as 0|1));
  for(const k of Object.keys(p.cd) as SkillId[])if(p.cd[k])p.cd[k]!--;
  me.active=move.to;me.pets[move.to].fresh=true;
  if(me.pets[move.to].puni)me.pets[move.to].puni!.entered=false;
  st.steps.push({n:st.steps.length,by:i,pet:move.to,kind:'switch',to:move.to,name:me.pets[move.to].name,...snapshot(st)});
  openingPlates(st);enter(st,i);
 }else{
  const skill=usableMoves(p.f,p.cd,st.bv).find(s=>s.id===move.skill);
  if(!skill)throw new Error('这个技能现在用不了');
  act(st,i,skill,st.raid&&i===1?raidReply:undefined);
  const j=1-i as 0|1,owner=activeOf(st,j);
  if(typeof owner.crystal==='object')delete owner.crystal;
  if(owner.mirror){
   const reflected=mirrorReturn(owner,p,st.bv);
   if(reflected){
    const echo:DuelStep={n:st.steps.length,by:j,pet:st.sides[j].active,kind:'passive',...reflected,...snapshot(st)};
    const down=fall(st,i,echo);Object.assign(echo,snapshot(st));st.steps.push(echo);
    if(down)fallen(st,i);
   }
  }
  if(books&&!st.end)resolveScroll(st,i,from);
  if(!st.end){
   // its own move done: cooldowns tick, 攻击下降 counts its moves, 灼烧 and 中毒 hurt
   for(const k of Object.keys(p.cd) as SkillId[])if(p.cd[k])p.cd[k]!--;
   if(p.weak)p.weak--;if(p.wilt)p.wilt--;
   if(p.burn&&p.clear)p.burn--;
   else if(p.burn&&p.hp>0){
    const base=Math.max(1,Math.round(bodyOf(p.f)*0.05*fieldBurn(fieldOf(st)))),burn=bossShareCap(st,p,st.bv>=stanceSince&&!st.raid?stanceBurn(p,base):base);p.hp=Math.max(0,p.hp-burn);p.burn--;
    const step:DuelStep={n:st.steps.length,by:i,pet:me.active,kind:'burn',name:p.burnBy==='coil'?'中毒':'灼烧',burn,...snapshot(st)};
    fall(st,i,step);Object.assign(step,snapshot(st));st.steps.push(step);
    if(p.hp<=0)fallen(st,i);
   }
  }
  if(!st.end)fieldTurn(st,i);
  if(!st.end&&(!books||p.hp>0))puniTurnEnd(p,activeOf(st,1-i as 0|1),st.bv,()=>draw(st),e=>passive(st,i,e));
 }
 if(healed&&st.steps[from])st.steps[from].clearHeal=healed;
 if(opened!==undefined&&st.steps[from]&&st.steps[from].clear===undefined)st.steps[from].clear=opened;
 if(!st.end){st.turn=(1-i) as 0|1;if((st.raid||st.bv<pvpInitiativeSince)&&st.sides[0].moves===st.sides[1].moves){if(puniFirst(activeOf(st,0),activeOf(st,1),st.bv))st.turn=0;else if(puniFirst(activeOf(st,1),activeOf(st,0),st.bv))st.turn=1}checkLimit(st)}
 if(!st.end)shiftField(st,i);
 return st.steps.slice(from);
}
/** 灵宠大赛：双方都打满一段（every 回合）以后换下一块场地，记一步让舞台重新揭晓。 */
export function cupFieldAt(cup:DuelCup,round:number){return cup.fields[Math.min(cup.fields.length-1,Math.floor((Math.max(1,round)-1)/cup.every))]}
export const cupRound=(st:DuelState)=>Math.min(st.sides[0].moves,st.sides[1].moves)+1;
function shiftField(st:DuelState,i:0|1){
 if(!st.cup)return;
 const next=cupFieldAt(st.cup,cupRound(st)),now=st.field??'plain';
 if(next===now)return;
 if(next==='plain')delete st.field;else st.field=next;
 st.steps.push({n:st.steps.length,by:i,pet:st.sides[i].active,kind:'passive',name:'场地变换',note:`第 ${cupRound(st)} 回合起场地变为「${fields[next].name}」`,shift:next,...snapshot(st)});
}
/** Leaving the room or giving up: the other side wins. */
export function forfeitDuel(st:DuelState,i:0|1,reason:'forfeit'|'left'){
 if(st.end)return [];
 st.steps.push({n:st.steps.length,by:i,pet:st.sides[i].active,kind:'forfeit',...snapshot(st)});
 finish(st,{winner:(1-i) as 0|1,reason});
 return st.steps.slice(-1);
}

/** 只看当前主动行动的攻击段，不重复施放、不额外推进冷却，不读取下一手。 */
function resolveScroll(st:DuelState,i:0|1,from:number){
 const j=1-i as 0|1,p=activeOf(st,i),other=activeOf(st,j);
 const recoil=bossShareCap(st,p,takeRecoil(other));
 if(recoil&&p.hp>0){
  p.hp=Math.max(0,p.hp-recoil);
  const back:DuelStep={n:st.steps.length,by:j,pet:st.sides[j].active,kind:'passive',move:'stanceRecoil',name:'反震甲·反震',hits:[{damage:recoil}],...snapshot(st)};
  const down=fall(st,i,back);Object.assign(back,snapshot(st));st.steps.push(back);
  if(down){fallen(st,i);return}
  if(st.end)return;
 }
 const actions=st.steps.slice(from).filter(s=>s.by===i&&(s.kind==='skill'||s.kind==='skip'));
 const echo=finishScrollAction(p,other,actions);
 if(!echo)return;
 const hit=duelHit(st,other,p,echo.mult,{move:echo.id},true);
 const follow:DuelStep={n:st.steps.length,by:j,pet:st.sides[j].active,kind:'passive',move:echo.id,name:echo.name,note:echo.note,hits:[hit],...snapshot(st)};
 const down=fall(st,i,follow);
 Object.assign(follow,snapshot(st));st.steps.push(follow);
 if(down)fallen(st,i);
}
function fall(st:DuelState,i:0|1,step:DuelStep){
 const p=activeOf(st,i);if(p.hp>0){if((p.clear&&step.hits?.some(h=>h.clearStart))||turnsClear(p,st.bv))step.clear=i;return false}
 if(p.crystal)delete p.crystal;
 zodiacLeave(p,activeOf(st,1-i as 0|1));
 if((!st.raid||st.raidScrolls)&&(st.scrolls===scrollTrial||st.books))leaveScrollField(p,activeOf(st,1-i as 0|1));
 if(!st.raid&&st.bv>=stanceSince)leaveStanceField(p,activeOf(st,1-i as 0|1));
 if(puniRewind(p,activeOf(st,1-i as 0|1),st.bv)){step.rise=true;step.note='轮回魂印：回溯至上次回合结束的状态';return false}
 if(canRebirth(p.f,st.bv)&&!p.reborn){p.reborn=true;p.hp=Math.round(bodyOf(p.f)*rebirthFor(p.f,st.bv));step.rise=true;step.note=rebirthNote[p.f.kind];baizeRise(p,step,st.bv);return false}
 if(protectedSide(st)===i){gradeSave(p,step);return false}
 if(p.moon)p.moon={};
 if(p.pearlWall)delete p.pearlWall;
 step.down=true;return true;
}
/** One hit (exported for the 首领战 group attack, lib/domain/pet-raid-rules.ts). */
export function duelHit(st:DuelState,me:PetState,foe:PetState,mult:number,opts:StrikeOptions&{raidAoe?:true}={},echo=false):DuelHit{
 if(foe.clear)return {damage:0,immune:true};
 if(puniPreventHit(foe,me,st.bv))return {damage:0,immune:true,seal:'seal_void'};
 // 洞悉万物（v29 白泽）：闪避对它无效；五行减伤是否保留由规则版本决定
 const sees=isBaize(me.f,st.bv);
 if(xiongshuiPin(foe))foe.dodge=false;
 const field=fieldOf(st),odds=fieldDodgeOdds(field,foe.dodgeOdds);
 if(foe.dodge){foe.dodge=false;if(!sees&&(odds>=1||(opts.claw?opts.claw():draw(st))<odds)){
  // 踏花无痕（v41 九尾）：躲开的那一下，攻击的一方中了幻影被魅惑；首领和圣洁魂印不吃
  if(!opts.claw&&isFeiyue(foe.f,st.bv)&&!me.f.bulk&&(me.f as DuelFighter).petId!=='boss'&&!hasPuniSeal(me.f,'seal_purity',st.bv)){me.charm=foxCharm.turns;return {damage:0,miss:true,missReason:'dodge',charm:true}}
  xiongshuiDodged(me,foe);return {damage:0,miss:true,missReason:'dodge'}}}
 // 青冥风谷（v72）：风系另有一次闪避，只有这块场地才掷骰
 const gale=sees?0:fieldGaleDodge(field,combatElements(foe,st.bv));
 if(gale&&(opts.claw?opts.claw():draw(st))<gale)return {damage:0,miss:true,missReason:'dodge'};
 if((opts.claw?opts.claw():draw(st))<fieldMiss(field,baseMissChance(st.bv)))return {damage:0,miss:true,missReason:'accuracy'};
 let el=duelBattleElement(me,foe,st.bv,{id:opts.move},field);if((opts.noWeak||baizeIgnoresElementWeakness(me.f,st.bv))&&el<1)el=1;
 const atk=me.atk*xiongshuiAttack(me,foe)*arceusRenewalAttack(me,st.bv)*(me.f.boost??1)*(me.weak?0.8:1)*(opts.claw?1:xiongshuiUnload(foe,consumeHitCharge(me,st.bv,echo)))*liftFactor(me.f,foe.f,st.bv),rawDef=opts.ignoreDef?0:foe.def*xiongshuiDefense(foe,opts)*(opts.atlas?1-atlasPierce(me):1)*(foe.armor?1.4:1)*fieldDefense(field)*liftFactor(foe.f,me.f,st.bv);
 const def=piercedBoss(st,foe,opts)?Math.max(rawDef,foe.def*xiongshuiDefense(foe,{})*(foe.armor?1.4:1)*fieldDefense(field)*liftFactor(foe.f,me.f,st.bv)*bossPierce.keep):rawDef;
 let dmg=atk*mult*(0.7+(opts.claw?opts.claw():draw(st))*0.6)*el*10/(10+def*defenseScale(foe.f.level,st.bv)*0.5);
 const crit=!opts.claw&&draw(st)<(opts.crit??critRule.base)+(me.critUp??0)+fieldCrit(field)&&xiongshuiUnload(foe,critRule.mult)>1;if(crit)dmg*=critRule.mult;
 if(field!=='plain')dmg*=fieldStrike(field,opts.move?strikeElements(me,opts.move,st.bv):[],combatElements(foe,st.bv));
 if(me.pearls?.stored)dmg=releasePearl(me,dmg,opts,echo);
 // 首领战给猫自己的伤害加成，含放珠、回爪和秘术；不改基础攻击、护体或回复。
 if(st.raid&&me.raidCatDamage)dmg*=me.raidCatDamage;
 const beforeWard=dmg;
 dmg=afterWards(dmg,foe,st.bv,opts.breakWard,opts,echo);
 const plateGuard=guardWithPlate(foe,me,mult,opts,st.bv);if(plateGuard)dmg*=plateWard.factor[stageRank[foe.f.stage]];
 if(foe.myth)dmg*=mythDefense(foe);
 if(foe.xs||foe.xsHit){dmg=xiongshuiTaken(foe,me,dmg,opts);xiongshuiShot(foe,crit)}
 let damage=Math.max(1,Math.round(dmg));
 const wing=typeof foe.crystal==='object'&&!echo&&(opts.move||st.raid),prior=wing?foe.scrollGuard?.saved:undefined;
 if(!echo&&foe.pearlWall)damage=pearlProtection(foe,beforeWard,damage,st.bv,opts.breakWard,st.raid);
 if((st.books||st.scrolls===scrollTrial)&&(!st.raid||st.raidScrolls)&&!echo&&foe.scrollGuard)damage=interceptScroll(foe,damage,opts,beforeWard,mult);
 else if(foe.mirror?.mark&&!st.raid&&!echo)damage=interceptMirror(foe,damage,opts);
 // 首领战（pet-raid-rules.ts raidSurvive）：首领这一招对它最多还能打掉多少；普通斗法和约战没有这一项
 if(wing&&st.raid)damage=interceptWing(foe,beforeWard,Math.min(damage,foe.capLeft??damage),opts,prior);
 if(foe.capLeft!==undefined){damage=Math.min(damage,Math.max(0,foe.capLeft));foe.capLeft-=damage}
 if(foe.worry?.open&&!echo)damage=storeWorry(foe,damage,opts.breakWard);
 if(foe.moon?.watching&&!echo&&!opts.breakWard)recordMoonWard(foe,beforeWard,damage);
 if(st.bv>=stanceSince&&!st.raid)damage=stanceTaken(foe,damage,crit,critRule.mult);
 let pearlStored:number|undefined;
 if(foe.pearls){
  const before=damage;damage=catchPearl(me,foe,damage,opts,echo);
  if(st.raid&&before>damage)pearlStored=foe.pearls.stored;
  // 同一招留 1 血的额度只扣实际伤害，逆潮珠挡掉的部分不能吃掉下一段的额度。
  if(foe.capLeft!==undefined)foe.capLeft+=before-damage;
 }
 if(wing&&!st.raid)damage=interceptWing(foe,beforeWard,damage,opts,prior);
 const result:DuelHit={damage,...(plateGuard?{plateGuard:true as const}:{}),...(crit?{crit}:{}),...(el>1?{strong:true}:{}),...(el<1?{weak:true}:{})};
 if(pearlStored)result.pearlStored=pearlStored;
 if(!st.raid&&!echo&&st.bv>=clearStopSince)turnsClear(foe,st.bv,result);
 foe.hp=Math.max(0,foe.hp-result.damage);
 if(foe.zodiac)zodiacHurt(foe,result.damage,opts,echo);
 if(wilts(me.f,st.bv)&&foe.hp>0)foe.wilt=wiltRule.rounds;
 if(result.damage)puniDamaged(foe,me,st.bv);
 return result;
}
const lurkOdds=0.6,feintOdds=0.75;
/** 仅对新版首领正在攻击的玩家化形猫传入。首领的行动编号和环境倍率由首领战提供。 */
type RaidReply={seed:number;strike:(roll:()=>number)=>DuelHit};
function act(st:DuelState,i:0|1,move:Skill,raidReply?:RaidReply){
 const mine=st.sides[i],me=activeOf(st,i),foe=activeOf(st,(1-i) as 0|1),j=(1-i) as 0|1;
 const step:DuelStep={n:st.steps.length,by:i,pet:mine.active,kind:'skill',move:move.id,name:move.name,...snapshot(st)};
 const wasFresh=foe.fresh,foeMissed=foe.missed;me.fresh=false;
 if(st.bv>=stanceSince&&!st.raid)stanceBegin(me);
 mythBegin(me);
 const reportPearl=me.pearls||foe.pearls?pearlLog(me,foe):undefined;
 const lit=me.crystal?beginLion(me,st.bv):false;
 if(me.pearls)wakeBlocked(me);
 if(me.stunned){me.stunned=false;step.kind='skip';step.stunned=true;step.note=me.iced?'被冰封，动弹不得':'被麻痹，动弹不得';me.iced=false;reportPearl?.(step);st.steps.push(step);return}
 if(me.foiled){me.foiled=false;step.kind='skip';step.foiled=true;step.note='被声东击西骗过，扑了个空';me.missed=true;reportPearl?.(step);st.steps.push(step);return}
 if(me.puniBlocked){me.puniBlocked=false;step.kind='skip';step.foiled=true;step.note='元素魂印：本次技能失效';reportPearl?.(step);st.steps.push(step);return}
 const drained=charmTakes(me,foe,()=>draw(st));
 if(drained!==undefined){step.kind='skip';step.stunned=true;step.charmed=true;step.note=charmNote(drained);Object.assign(step,snapshot(st));reportPearl?.(step);st.steps.push(step);return}
 const crouched=me.tiger==='ready';xiongshuiStart(me,foe);
 if(move.cd)me.cd[move.id]=fieldCooldown(fieldOf(st),move.cd,isArt(move.id));
 const zodiac=zodiacBegin(me,foe,st.bv);
 const v=st.bv,lv=skillLevelOf(me.f,move.id,v),art=isArt(move.id)?artPower(move.id,lv,v,me.f.kind,me.f.stage):undefined;
 const effect=skillEffectId(move.id);
 const scroll=(st.books||st.scrolls===scrollTrial)&&(!st.raid||st.raidScrolls)&&isScroll(move.id)?move.id:undefined;
 const hpBefore=foe.hp,rule=scroll?undefined:ruleFor(me.f,move.id,v),saved=foe.worry?.saved??0;
 const hits:DuelHit[]=[];
 const direct=(power:number,opts:StrikeOptions={})=>
  duelHit(st,me,foe,power,{...(rule?.crit===undefined?opts:{...opts,crit:rule.crit/100}),move:move.id});
 const ward=foe.wardUses===undefined?undefined:shanhaiWard(me,foe,!!art||!!scroll,hits,direct);
 const stance=v>=stanceSince&&!st.raid?stanceOpen(foe,move.id,v,step):undefined;
 const strike=stance?stanceStrike(stance,ward?.strike??direct):ward?.strike??direct;
 const replySeed=st.raid?raidReply?.seed:me.f.bulk?undefined:st.pearlSeed;
 const chain=replySeed!==undefined&&canReply(foe,v)?
  pearlChain(replySeed,mine.moves,i,hits,me,foe,seededRandom,(landed,continuing)=>{
   const part:DuelStep={...step,n:st.steps.length,hits:landed,name:move.name+(continuing?'·续击':''),...snapshot(st)};
   reportPearl?.(part);st.steps.push(part);return part;
  },claw=>{
   const hit=raidReply?raidReply.strike(claw):duelHit(st,foe,me,pearl.counter,{move:'pearlCounter',claw},true);
   const back:DuelStep={n:st.steps.length,by:j,pet:st.sides[j].active,kind:'passive',move:'pearlCounter',name:'珠影回爪',hits:[hit],...snapshot(st)};
   const down=fall(st,i,back);
   Object.assign(back,snapshot(st));st.steps.push(back);
   if(down)fallen(st,i);
   return down||!!back.rise;
  }):undefined;
 if(scroll){
  castScroll(me,foe,scroll,lv,artKindFactor[me.f.kind]??1,hits,step,strike,chain?.more);
 }else if(rule?.replace){
  castDesigned(rule,me,foe,move.id,lv,v,hits,step,strike,()=>draw(st),chain?.more);
 }else{
  const base=(lit&&effect==='lionBreak'&&rule?.power===undefined?crystalBase(me,step):undefined)??(effect==='fullmoon'?spendMoon(me,step):undefined)??(v>=pearl.since&&effect==='pearlTide'&&pearlLow(me)?pearlAt(v,st.raid).low:moveBase(effect,me.f,v,st.raid)),mult=designedPower(rule,lv,base===undefined?undefined:v>=7?base*skillDamageFactor(lv,v,me.myth?undefined:me.f.kind):base);
  if(art){const strength=designedPower(rule,lv,art.mult);if(strength!==undefined)for(let k=0;k<(art.hits??1)&&(!k||foe.hp>0&&(!chain||chain.more()));k++)hits.push(strike(strength,{ignoreDef:effect==='shenlei',...(art.crit?{crit:art.crit}:{})}))}
  else if(me.worry&&isFeifeiMove(effect))castFeifei(me,effect,mult!,step,hits,strike);
  else if(isSnowMove(effect))castSnow(me,foe,effect,mult!,step,hits,strike,()=>draw(st),bodyOf(me.f),chain?.more);
  else if(me.xs&&isXiongshuiMove(effect))castXiongshui(me,foe,effect,mult,step,hits,strike);
  else if(zodiac&&isZodiacMove(effect))castZodiac(me,foe,effect,mult!,step,hits,strike,chain?.more,rule?.heal!==undefined);
  else if(me.myth&&isMythMove(effect))castMyth(me,foe,effect,mult!,step,hits,strike,bodyOf(me.f),chain?.more);
  else if(me.f.kind==='darkfox'&&v>=darkFoxSince&&(!st.raid||v>=darkFoxGiftSince)&&mult!==undefined)hits.push(strike(darkStrike(me,foe,effect,mult,step)));
  else if(breaksAtlas(me,effect,v))hits.push(strike(mult!*atlasBonus(me),{atlas:true}));
  else if(hitsOf[effect]){for(let k=0;k<hitsOf[effect]!&&(!k||foe.hp>0&&(!chain||chain.more()));k++)hits.push(strike(mult!))}
  else if(effect==='rend'||effect==='plume'&&isBaize(me.f,v))hits.push(strike(mult!*bookBurst(me,effect,st.bv),{crit:effect==='rend'?critRule.rend:baizeMightOf(me.f,v).crit}));
  else if(effect==='ambush')hits.push(strike(wasFresh||foeMissed?mult!:1));
  else if(effect==='surge')hits.push(strike(mult!,{noWeak:true}));
  else if(effect==='thunder'||effect==='laser')hits.push(strike(mult!,{ignoreDef:true}));
  else if(mult!==undefined&&me.plateReady&&plateJudgment(me,effect,v))hits.push(strike(mult*plateBurst[stageRank[me.f.stage]],{breakWard:true}));
  else if(mult!==undefined)hits.push(strike(mult*foxBurst(me,foe,effect,v)));
  const landed=hits.length>0&&hits.every(h=>!h.miss);
  foxAfter(me,foe,effect,landed&&hits.every(h=>!h.immune),step,()=>draw(st),v);
  if(effect==='spark'&&landed){foe.burn=3;foe.burnBy='spark';step.note='灼烧'}
  if(effect==='coil'&&landed){foe.burn=3;foe.burnBy='coil';step.note='中毒'}
  if(effect==='sanmei'&&landed){foe.burn=3;foe.burnBy='spark';step.note='三昧真火灼烧'}
  if(effect==='xuanbing'&&landed&&draw(st)<((me.f as DuelFighter).iceOdds??art!.odds!)&&foe.hp>0){foe.stunned=true;foe.iced=true;step.note='冰封'}
  if(effect==='budong')applyBudong(me,step,v);
  if(effect==='howl'&&landed&&draw(st)<0.3&&foe.hp>0){foe.stunned=true;step.note='麻痹'}
  if(effect==='flash'&&landed&&draw(st)<0.2&&foe.hp>0){foe.stunned=true;step.note='麻痹'}
  if(effect==='zap'&&landed&&draw(st)<0.3&&foe.hp>0){foe.stunned=true;step.note='麻痹'}
  if(effect==='shell'){me.guard=Math.max(me.guard,shellTurns(me.f.kind,v));step.note='玄甲护体'}
  if(effect==='mountain'){me.armor=3;step.note='防御上升'}
  if(effect==='soar'&&!foxPhantomMove(me,foe,step,v)){me.dodge=true;me.dodgeOdds=1;step.note=isFeiyue(me.f,v)?'化作幻影':'扶摇而上'}
  if((effect==='cry'||effect==='lull')&&(me.insight===undefined||hits[0]?.damage>0)){foe.weak=3;step.note=step.note?'对方攻击下降，'+step.note:'对方攻击下降'}
  if(effect==='mend'){armMoonWard(me);me.guard=Math.max(me.guard,1);step.note='月华护体'}
  if(effect==='bubble'){if(hasPuniSeal(foe.f,'seal_purity',v))step.note='圣洁魂印：免疫冷却延长';else{for(const s of movesOf(foe.f,v))if(s.cd>0&&s.id!=='rebirth')foe.cd[s.id]=(foe.cd[s.id]??0)+1;step.note='对方技能冷却 +1'}}
  if(effect==='kindle'){me.charged=true;step.note='下一击 ×2'}
  if(effect==='veil'){me.guard=Math.max(me.guard,1);step.note='水幕护体'}
  if(effect==='jade'){me.armor=3;if(!awakenArceusPlate(me,foe,step,v))step.note='防御上升'}
  if(effect==='bliss'){me.guard=Math.max(me.guard,2);step.note='祥瑞护体'}
  if(effect==='lurk'){me.dodge=true;me.dodgeOdds=lurkOdds;step.note='潜伏起来'}
  supportMove(effect,me,step,v,st.raid);puniSealEffect(move.id,me,step);
  if(effect==='feint'&&landed&&draw(st)<feintOdds){foe.foiled=true;step.note='声东击西'}
  if(!chain?.stopped)originalRecovery(me,foe,move.id,lv,v,rule,art,hpBefore,hits,step);
 }
 if(stance)stanceClose(me,foe,stance,hits,step);
 if(v>=xiongshuiSince){xiongshuiHealTax(me,foe,step);xiongshuiAfter(me,foe,hits,step,raw=>bossShareCap(st,foe,raw))}
 mythAfter(me,move.id,hits,!!stance?.counter,step);
 if(hits.length){step.hits=hits;me.missed=!hits.every(h=>!h.miss)}
 if(chain?.stopped){finishCrouch(me,crouched,chain.stopped);return}
 finishCrouch(me,crouched,step);
 finishJudgment(me,move.id,step,v);
 finishArceusRenewal(me,move.id,step,v);
 if(hits.some(h=>h.charm))step.note=[step.note,'扑中幻影，被魅惑'].filter(Boolean).join('，');
 finishAtlas(me,foe,effect,step,v,hpBefore);
 if(zodiac)zodiacFinish(me,foe,zodiac,move,art?.mult??moveBase(effect,me.f,v,st.raid),hits,step);
 if(foe.myth)observeMyth(foe,move,hpBefore,step);
 ward?.finish(step);
 if(foe.mirror)observeAttack(foe,move,hits,step);
 if(foe.worry?.open)finishWorry(foe,saved,step);
 const purified=puniPurify(foe,v);
 if(me.moon||foe.moon)finishMoon(me,foe,effect,step);
 if(foe.crystal)finishWing(foe,step);
 chain?.remaining(step);step.n=st.steps.length;
 Object.assign(step,snapshot(st));
 const down=fall(st,j,step);Object.assign(step,snapshot(st));reportPearl?.(step);st.steps.push(step);
 if(purified)passive(st,j,purified);
 if(hits.some(h=>h.seal==='seal_void'))passive(st,j,{id:'seal_void',note:'虚无魂印：免疫这次攻击伤害'});
 if(down){fallen(st,j);return}
 if(!step.rise&&chain?.finish())return;
 if(!rule?.replace&&move.id==='tailwind'&&hits.length&&hits.every(h=>!h.miss)&&foe.hp>0){
  const again:DuelStep={n:st.steps.length,by:i,pet:mine.active,kind:'skill',move:'basic',name:'顺风追击',hits:[duelHit(st,me,foe,1)],...snapshot(st)};
  if(foe.moon?.watching)finishMoon(me,foe,'basic',again);
  Object.assign(again,snapshot(st));const fell=fall(st,j,again);Object.assign(again,snapshot(st));st.steps.push(again);
  if(fell)fallen(st,j);
 }
}

/** What each side's pets went through, for the records and rewards: 气血 at the end, who fell, who went in. */
export function duelOutcome(st:DuelState){
 return st.sides.map(s=>({playerId:s.playerId,pets:s.pets.map((p,k)=>({petId:p.petId,hp:p.hp,max:p.f.max,stage:p.f.stage as FightStage,down:p.hp<=0,
  played:k===0||st.steps.some(x=>(x.kind==='switch'||x.kind==='replace')&&x.to===k&&st.sides[x.by]===s)}))}));
}
