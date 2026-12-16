import {finishWorry} from './pet-feifei';
import {finishWing} from './pet-crystallion';
import {canReply,pearl,pearlEquipped,pearlRoll,wakePearl} from './pet-pearlcat';
import {applyDuelMove,duelHit,startDuel,type DuelFighter,type DuelState,type DuelStep} from './pet-duel-rules';
import {arceusOpeningSince,openingArceusPlate,baizeRise,canRebirth,battleRulesVersion,choose,movesOf,petDefense,petMaxHp,rebirthFor,seededRandom,strikeElements,type Fighter,type FightStage} from './pet-battle-rules';
import {breathEdge,breathOf,headsOf,regrowUntil,type HeadElement,type RaidMech} from './pet-raid-events';
/** How much harder the boss hits in a round: 狂暴 from round raidEnrage.from on. */
export const rageOf=(round:number)=>round>=raidEnrage.from?raidEnrage.per*(round-raidEnrage.from+1):0;
import type {PetKind} from './pet-catalog';
import {xiongshuiBossKit} from './pet-xiongshui';

/** 首领战 (docs/PET_RAID.md, 2026-12-11 宗主): a member's whole team, every pet on the field at once, against one boss
 * whose 气血 the whole club shares. Pure and deterministic like the other fights: the server runs raidFight once with a
 * random seed and stores the inputs; the page runs it again to show it. The moves are the 约战 engine's (pet-duel-rules.ts),
 * driven one pet at a time: each round every pet still standing moves in order of speed, the boss among them. No round
 * limit: from round `enrage.from` the boss hits harder every round (狂暴), so every fight ends. 白泽 hits the whole team
 * every few of its moves (群攻). */
/** 2: 白泽带三护法（RaidGo.escorts）；1 的回放照旧，页面认得比它旧的。
 * 3（2026-12-15 宗主）：活动可选，凶水 · 九婴的首领机制存在每一场的首领上（`mech`）；没有 mech 的（昆仑）和 2 一模一样。 */
/** v4（2026-12-15）：九婴活动每 rounds 回合放大招（打掉当前气血的 roundHit），不再到回合就收兵；v3 的九婴战报里 rounds 是回合上限。
 * v5：玩家珍珠灵猫伤害 ×1.30，化形可回爪，带齐三本命可用逆潮珠、醒珠。
 * 打法一变就要升版本：旧页面拿到新版本的战报会认出来、不按旧规则乱播。 */
const raidCatSince=5;
/** v6：首领抗性（pet-battle-rules.ts bossShare），按气血上限扣的伤害一场最多是直接伤害的 25%。 */
const raidShareSince=6;
/** v7：首领破防上限（pet-battle-rules.ts bossPierce），无视防御的招打首领最多无视一半防御。 */
const raidPierceSince=7;
export const raidRulesVersion=Math.max(raidCatSince,raidShareSince,raidPierceSince);
export const raidEnrage={from:30,per:0.1} as const;
/** A safety net only: with 狂暴 no fight gets anywhere near it. */
export const raidRoundCap=400;
/** 每次出手最多派几只灵宠（宗主 2026-12-11：从 20 改成 6）；页面的勾选也按它限制。 */
export const raidTeamLimit=6;

export type RaidBoss={kind:PetKind;name:string;level:number;max:number;hp:number;/** its hits ×this */boost:number;/** its defence ×this */guard:number;
 /** 群攻: every this many of its moves hits every pet */aoe?:number;aoeName?:string};
export type RaidFighter=DuelFighter;
/** 一场出手里的首领：群攻（白泽、大风、九婴、金乌），和九婴活动的机制（pet-raid-events.ts RaidMech，2026-12-15） */
export type RaidBossFighter=RaidFighter&{aoe?:number;aoeName?:string;mech?:RaidMech;/** 每几回合首领放一次大招（九婴活动，2026-12-15 宗主）：每只站着的灵宠掉当前气血的 roundHit */rounds?:number;roundHit?:number;/** 这一场能用九卷秘术（九婴活动，2026-12-15 宗主）；存在首领上，回放照这一场来 */scrolls?:true};
/** One move, as the page shows it. `by` 0 is the team (`pet` which one), 1 the boss; `targets` the pets the boss hit. */
export type RaidStep={plate?:DuelStep['plate'];n:number;round:number;by:0|1;pet:number;kind:DuelStep['kind']|'aoe';move?:string;name?:string;targets?:number[];
 hits?:DuelStep['hits'];heal?:number;burn?:number;note?:string;down?:number[];bossDown?:boolean;rise?:boolean;stunned?:boolean;foiled?:boolean;
 /** 白泽带三护法：灵宠打的是首领那边第几只（0 是白泽），首领那边出手的是第几只，倒下的护法 */target?:number;foe?:number;foeDown?:number;
 hp:{team:number[];boss:number;/** 护法的气血 */escorts?:number[]}};
export type RaidResult={steps:RaidStep[];rounds:number;team:number[];boss:number;won:boolean;damage:number;escorts?:number[]};

/** The boss as a fighter: an ascended pet of its kind at its level, with the whole club's 气血 on it. Percentage effects
 * (灼烧, 回血) count from an ordinary body (bulk, pet-battle-rules.ts bodyOf). */
/** 首领战专属招式（2026-12-11 宗主）：小雪（踏雪灵豹）带满级秘术「玄冰封」（伤害 ×2.5，冰封被打的那只灵宠一回合；几率 iceOdds 90%，宗主嫌满级的 80% 低），
 * 换掉雪崩连爪。从下一场出手起生效；已经开打的那一场照开打时的打完（每一场存着开打时的首领）。 */
/** 凶水七位首领（2026-12-15）各带自己的四招（lib/domain/pet-xiongshui.ts xiongshuiBossKit）。 */
export const raidBossKit:Partial<Record<PetKind,Pick<Fighter,'arts'|'skills'|'moves'>&{iceOdds?:number}>>={
 leopard:{arts:['xuanbing'],skills:{xuanbing:5},moves:['swipe','rend','crouch','xuanbing'],iceOdds:0.9},...xiongshuiBossKit as Partial<Record<PetKind,Pick<Fighter,'arts'|'skills'|'moves'>>>};
export function bossFighter(b:Pick<RaidBoss,'kind'|'name'|'level'|'max'|'hp'|'boost'|'guard'>):RaidFighter{
 const stage:FightStage='ascend',body=petMaxHp(b.kind,stage,b.level),kit=raidBossKit[b.kind];
 return {kind:b.kind,stage,level:b.level,hp:Math.max(0,b.hp),max:b.max,defense:petDefense(b.kind,stage,b.level)*b.guard,boost:b.boost,bulk:b.max/body,petId:'boss',name:b.name,
  ...(kit?{arts:[...kit.arts!],skills:{...kit.skills},moves:[...kit.moves!],...(kit.iceOdds!==undefined?{iceOdds:kit.iceOdds}:{})}:{})};
}

/** 不能秒杀（2026-12-11 宗主）：气血还有一半以上的灵宠，首领一招打不倒它，最少留 1 点；
 * 大伤害照样打出来，只是不会一下就倒，人人都能多打几回合。狂暴和会心也一样。只管首领打灵宠。 */
export const raidSurvive=0.5;
/** 首领战奖励：前 10 名的灵兽币，第 11 名起每人 rest；第 2–6 名另有一颗护法灵蛋，第 1 名是白泽灵蛋 */
export const raidPrizes={coins:[200,150,120,100,80,70,60,50,40,30],rest:20,guardianEggRanks:[2,6]} as const;
/** 一场首领战的奖励（2026-12-11 宗主可以改）：coins 从第 1 名起的灵兽币，之后每人 rest；第 eggs[0]–eggs[1] 名各一颗护法灵蛋，
 * 第 lead[0]–lead[1] 名各一颗白泽灵蛋（2026-12-12 宗主也能改；[0,0] 是不发，两段名次不重叠）。没改过就是 raidPrizes，
 * 白泽灵蛋给第 1 名；改奖励以前存下的没有 lead，也是第 1 名。 */
export type RaidReward={coins:number[];rest:number;eggs:[number,number];lead?:[number,number]};
export const raidLeadRanks=[1,1] as const;
export const leadRanks=(w:RaidReward):[number,number]=>w.lead?[w.lead[0],w.lead[1]]:[...raidLeadRanks];
export const raidRewardOf=(r:{reward?:RaidReward}):RaidReward=>r.reward?{...r.reward,lead:leadRanks(r.reward)}:{coins:[...raidPrizes.coins],rest:raidPrizes.rest,eggs:[...raidPrizes.guardianEggRanks],lead:[...raidLeadRanks]};
export const rewardCoins=(w:RaidReward,rank:number)=>w.coins[rank-1]??w.rest;
const inRanks=([lo,hi]:readonly [number,number],rank:number)=>lo>0&&rank>=lo&&rank<=hi;
export const rewardEgg=(w:RaidReward,rank:number)=>inRanks(leadRanks(w),rank)?'lead':inRanks(w.eggs,rank)?'guardian':null;
/** 一场里机制的状态：大风打乱后的速度、修蛇缠住的灵宠、猰貐进没进噬人、九婴的头和这一口吐息的属性 */
type MechState={gust?:Map<number,number>;bound?:{pet:number;need:number;got:number};frenzied?:boolean;heads?:readonly HeadElement[];breath?:HeadElement;teamBefore?:number[]};
const mechState=(m?:RaidMech):MechState=>m?.heads?{heads:m.heads}:{};
/** how much one boss move may still take from this pet: all but 1 while it has half its 气血 or more */
const capOf=(p:{hp:number;f:{max:number}})=>p.hp>=p.f.max*raidSurvive?p.hp-1:undefined;
export function raidFight(team:RaidFighter[],boss:RaidBossFighter,seed:number,bv:number=battleRulesVersion,escorts:readonly RaidFighter[]=[],rv:number=raidRulesVersion):RaidResult{
 // v3 的九婴战报：rounds 是回合上限，到了收兵（没有 roundHit）；v4 起是大招间隔
 const capAt=rv<4&&boss.rounds&&boss.roundHit===undefined?boss.rounds:raidRoundCap,bigEvery=capAt===raidRoundCap?boss.rounds:undefined;
 // 白泽带三护法（2026-12-11 宗主）: the boss's side is the boss (0) and its escorts (1…), all on the field at once
 const st:DuelState=startDuel([{playerId:'team',pets:team},{playerId:'boss',pets:[boss,...escorts]}],seed,bv,{raid:true,...(boss.scrolls?{raidScrolls:true as const}:{})});
 const pick=seededRandom((seed^0x9e3779b9)>>>0),me=st.sides[0],them=st.sides[1],foe=them.pets[0],start=foe.hp,steps:RaidStep[]=[],withEscorts=escorts.length>0;
 // 按本场实装技能判断，每只猫各有两枚珠；不改快照中的 boost，重播不会再乘一次。
 if(rv>=raidCatSince)for(const p of me.pets){
  if(p.f.kind!=='pearlcat'||p.f.bulk)continue;
  p.raidCatDamage=1.30;
  if(bv>=pearl.upgrade&&canReply(p,bv)&&pearlEquipped(movesOf(p.f,bv).map(m=>m.id),p.f.sheet))p.pearls={};
 }
 // the boss never gets back up (白泽's 瑞兽重生 is for members' pets): its 气血 is the whole club's, and a fall ends the raid stage
 foe.reborn=true;
 const baseBoost=them.pets.map(p=>p.f.boost??1);let round=0,bossMoves=0;
 // 凶水 · 九婴（2026-12-15 宗主）：首领身上带的机制；昆仑没有，下面照旧
 const mech=boss.mech,M=mechState(mech);
 const hp=()=>({team:me.pets.map(p=>p.hp),boss:foe.hp,...(withEscorts?{escorts:them.pets.slice(1).map(p=>p.hp)}:{})});
 const standing=()=>me.pets.map((p,k)=>p.hp>0?k:-1).filter(k=>k>=0);
 const foesUp=()=>them.pets.map((p,k)=>p.hp>0?k:-1).filter(k=>k>=0);
 const push=(x:DuelStep,extra:Partial<RaidStep>={})=>{
  const by=x.by,down:number[]=[];
  if(by===1&&x.down&&x.kind!=='burn')down.push(x.active[0]);
  if(by===0&&x.kind==='burn'&&x.down)down.push(x.pet);
  // which of the boss's side fell: the one hit (a pet's move) or the one burning (its own turn)
  const fallen=(by===0&&x.down&&x.kind!=='burn')?x.active[1]:(by===1&&x.kind==='burn'&&x.down)?x.pet:undefined;
  steps.push({n:steps.length,round,by,pet:by===0?x.pet:0,kind:x.kind,move:x.move,name:x.name,...(x.plate?{plate:x.plate}:{}),...(by===1&&x.kind!=='burn'?{targets:[x.active[0]]}:{}),
   ...(x.hits?{hits:x.hits}:{}),...(x.heal?{heal:x.heal}:{}),...(x.burn?{burn:x.burn}:{}),...(x.note?{note:x.note}:{}),...(down.length?{down}:{}),
   ...(fallen===0?{bossDown:true}:fallen!==undefined?{foeDown:fallen}:{}),...(x.rise?{rise:true}:{}),...(x.stunned?{stunned:true}:{}),...(x.foiled?{foiled:true}:{}),
   ...(withEscorts?(by===0?(x.kind==='burn'?{}:{target:x.active[1]}):{foe:x.kind==='burn'?x.pet:x.active[1]}):{}),
   ...extra,hp:{team:x.hp[0].slice(),boss:x.hp[1][0],...(withEscorts?{escorts:x.hp[1].slice(1)}:{})}});
 };
 // —— 凶水 · 九婴的首领机制（pet-raid-events.ts，2026-12-15 宗主）。只在 mech 有时走到，昆仑一步不变 ——
 const last=()=>steps[steps.length-1];
 const addNote=(x:RaidStep,note:string)=>{x.note=[x.note,note].filter(Boolean).join('，')};
 const fall=(t:number)=>{const p=me.pets[t];if(p.hp>0)return;if(canRebirth(p.f,bv)&&!p.reborn){p.reborn=true;p.hp=Math.round(p.f.max*rebirthFor(p.f,bv));if(p.insight!==undefined)baizeRise(p,{},bv)}};
 const frenzy=(life=foe.hp)=>!!mech?.frenzyAt&&life>0&&life<foe.f.max*mech.frenzyAt;
 const environment=(mult=1)=>{
  if(frenzy()&&mech?.frenzyTaken)mult*=mech.frenzyTaken;
  if(mech?.phase==='shield'&&mech.shieldTaken!==undefined)mult*=mech.shieldTaken;
  return mult;
 };
 // 回爪无属性，不吃潮汐。首领、每只护法每轮各动一次；即使引擎为每招重置 moves，
 // 也不会让同一只猫总掷同一个点数，更不会向选人、出招或下一段借随机数。
 const replyFor=(enemy:number,t:number)=>{
  const p=me.pets[t],attacker=them.pets[enemy];
  if(!p.raidCatDamage||!canReply(p,bv))return;
  const key=(seed^Math.imul(round,0x51ed270b)^Math.imul(enemy+1,0x85ebca6b)^Math.imul(t+1,0xc2b2ae35))>>>0;
  return {seed:key,strike:(claw:()=>number)=>duelHit(st,p,attacker,pearl.counter*environment(),{move:'pearlCounter',claw},true)};
 };
 // 回爪也可以斩首、打进噬人、解救同伴。连招拆段时按该段快照记，不能提前显示后面的伤害。
 const onDamage=(k:number,before:number,after:number,counter?:RaidStep)=>{
  const took=Math.max(0,before-after);
  if(M.heads&&after>0){const heads=headsOf(before,foe.f.max),now=headsOf(after,foe.f.max);if(now<heads)addNote(counter??last(),`斩下 ${heads-now} 首，还剩 ${now} 首`)}
  if(!M.frenzied&&frenzy(after)){
   M.frenzied=true;
   steps.push({n:steps.length,round,by:1,pet:0,kind:'passive',name:'噬人',note:'气血不到一半，凶性大发',hp:counter?.hp??hp()});
  }
  const b=M.bound;
  if(b&&k!==b.pet&&took>0){b.got+=took;if(b.got>=b.need){
   M.bound=undefined;
   steps.push({n:steps.length,round,by:0,pet:b.pet,kind:'passive',name:'挣脱缠绕',note:'被同伴救了出来',hp:counter?.hp??hp()});
  }}
  return took;
 };
 // one move through the 约战 engine: no move limit, no waiting for a replacement
 const move=(i:0|1,skill:string)=>{st.end=undefined;st.replace=undefined;st.turn=i;st.sides[i].moves=0;
  const reply=i===1?replyFor(them.active,me.active):undefined;
  let before=foe.hp;
  for(const x of applyDuelMove(st,i,{type:'skill',skill:skill as never},reply)){
   push(x);
   if(mech&&x.move==='pearlCounter'&&x.active[1]===0&&x.hp[1][0]>0)onDamage(x.pet,before,x.hp[1][0],last());
   before=x.hp[1][0];
  }
 };
 /** 修蛇缠住的灵宠轮到时动不了；它倒下就松开，同伴都倒下了它自己挣脱 */
 const bindTurn=(k:number)=>{
  const b=M.bound;if(!b)return false;
  if(me.pets[b.pet].hp<=0){M.bound=undefined;return false}
  if(standing().every(x=>x===b.pet)){M.bound=undefined;steps.push({n:steps.length,round,by:0,pet:b.pet,kind:'passive',name:'挣脱缠绕',note:'同伴都倒下了，自己挣脱',hp:hp()});return false}
  if(k!==b.pet)return false;
  if(wakePearl(me.pets[k])){
   M.bound=undefined;
   steps.push({n:steps.length,round,by:0,pet:k,kind:'passive',name:'醒珠',note:'醒珠·抵消缠绕',hp:hp()});return false;
  }
  steps.push({n:steps.length,round,by:0,pet:k,kind:'skip',stunned:true,note:'被缠住，动弹不得',hp:hp()});return true;
 };
 /** 灵宠出一招：潮汐弱点 ×tideMult、猰貐噬人时挨打 ×frenzyTaken、凿齿举盾时 ×shieldTaken；九婴、金乌不吃控制；之后救缠住的同伴、吃挺矛反击、斩九婴的头 */
 const petMove=(k:number,id:string)=>{
  const p=me.pets[k],base=p.f.boost,before=foe.hp;
  const tide=!!mech!.tide&&!!mech!.tideMult&&strikeElements(p,id as never,bv).includes(mech!.tide);
  const mult=environment(tide?mech!.tideMult!:1);
  if(mult!==1)p.f={...p.f,boost:(base??1)*mult};
  const from=steps.length;move(0,id);
  if(mult!==1)p.f={...p.f,boost:base};
  if(tide&&steps.length>from)addNote(steps[from],`潮汐弱点${mech!.tide}，伤害 ×${mech!.tideMult}`);
  // 九婴、金乌不吃控制（2026-12-15 宗主）：冰封、麻痹、声东击西落在它身上当场作废，这一招的伤害照算（魅惑、元素魂印本来就对首领无效）
  if(mech!.steady&&foe.hp>0&&(foe.stunned||foe.foiled)){
   foe.stunned=false;foe.iced=false;foe.foiled=false;
   const x=steps.slice(from).reverse().find(y=>y.by===0&&y.pet===k&&y.kind!=='passive')??last();
   addNote(x,`${boss.name??'首领'}不吃控制`);
  }
  const took=onDamage(k,before,foe.hp);
  if(mech!.phase==='spear'&&mech!.spearCounter&&took>0&&p.hp>0&&foe.hp>0){
   const cap=capOf(p),c=Math.min(Math.round(took*mech!.spearCounter),cap??Infinity);
   if(c>0){p.hp=Math.max(0,p.hp-c);fall(k);
    steps.push({n:steps.length,round,by:1,pet:0,kind:'passive',name:'挺矛反击',targets:[k],hits:[{damage:c}],...(p.hp<=0?{down:[k]}:{}),hp:hp()})}
  }
 };
 /** 首领这一招前：修蛇每 bindEvery 招改成缠住一只灵宠（这一招不打人）；猰貐噬人时伤害更高 */
 const bossMech=(alive:number[])=>{
  if(mech!.frenzyHit)foe.f={...foe.f,boost:baseBoost[0]*(1+rageOf(round))*(frenzy()?mech!.frenzyHit:1)};
  if(mech!.bindEvery&&!M.bound&&!foe.stunned&&alive.length>=2&&bossMoves%mech!.bindEvery===0){
   const t=alive[Math.floor(pick()*alive.length)];
   M.bound={pet:t,need:Math.max(1,Math.round(me.pets[t].f.max*(mech!.bindRescue??0.5))),got:0};
   steps.push({n:steps.length,round,by:1,pet:0,kind:'passive',name:'缠绕',targets:[t],note:'缠住了一只灵宠',hp:hp()});
   return true;
  }
  if(M.heads)M.breath=breathOf(M.heads,headsOf(foe.hp,foe.f.max));
  M.teamBefore=me.pets.map(p=>p.hp);
  return false;
 };
 /** 首领这一招后：大风的摧屋狂风打乱我方出手顺序（把全队的速度随机换一遍，慢的不吃亏）；猰貐吸血 */
 const afterBoss=(alive:number[],x:RaidStep=last())=>{
  if(mech!.kind==='dafeng'&&x.kind==='aoe'&&boss.aoe&&bossMoves%boss.aoe===0){
   const ks=standing(),speeds=ks.map(k=>me.pets[k].spd).sort((a,b)=>b-a),perm=[...ks];
   for(let i=perm.length-1;i>0;i--){const j=Math.floor(pick()*(i+1));[perm[i],perm[j]]=[perm[j],perm[i]]}
   M.gust=new Map(perm.map((k,i)=>[k,speeds[i]]));addNote(x,'我方出手顺序被打乱');
  }
  if(mech!.drain&&M.teamBefore&&foe.hp>0){
   const lost=alive.reduce((n,t)=>n+Math.max(0,M.teamBefore![t]-me.pets[t].hp),0),heal=Math.min(foe.f.max-foe.hp,Math.round(lost*mech!.drain));
   if(heal>0){foe.hp+=heal;steps.push({n:steps.length,round,by:1,pet:0,kind:'passive',name:'吸血',heal,hp:hp()})}
  }
  M.teamBefore=undefined;M.breath=undefined;
 };
 if(bv>=arceusOpeningSince)for(const pet of standing()){
  const p=me.pets[pet];if(p.f.kind!=='arceus')continue;
  for(const k of foesUp()){
   const plate=openingArceusPlate(p,them.pets[k],bv);if(!plate)continue;
   steps.push({n:steps.length,round:0,by:0,pet,kind:'passive',...plate,hp:hp()});
   break;
  }
 }
 while(foe.hp>0&&standing().length&&round<capAt){
  round++;
  if(rageOf(round))them.pets.forEach((p,k)=>{p.f={...p.f,boost:baseBoost[k]*(1+rageOf(round))}});
  // who moves this round, fastest first; the boss's side after a pet just as fast, the boss before its escorts
  const order=[...standing().map(k=>({k,side:0,spd:M.gust?.get(k)??me.pets[k].spd})),...foesUp().map(k=>({k,side:1,spd:them.pets[k].spd}))]
   .sort((a,b)=>b.spd-a.spd||a.side-b.side||a.k-b.k);
  for(const {k,side} of order){
   if(foe.hp<=0||!standing().length)break;
   if(side===0){
    const p=me.pets[k];if(p.hp<=0)continue;
    if(mech&&bindTurn(k))continue;
    me.active=k;
    // with escorts each pet goes for one of the boss's side still standing, at random (宗主 2026-12-11)
    if(withEscorts){const up=foesUp();them.active=up[Math.floor(pick()*up.length)]}
    const id=choose(p,them.pets[them.active],pick,bv,true).id;
    if(!mech)move(0,id);else petMove(k,id);
   }else if(k===0){
    bossMoves++;them.active=0;
    const alive=standing();
    if(mech&&bossMech(alive))continue;
    let group:RaidStep|undefined;
    if(boss.aoe&&bossMoves%boss.aoe===0){
     // 群攻: one hit on every pet standing; a stunned boss loses the move like any other
     if(foe.stunned){foe.stunned=false;foe.iced=false;steps.push({n:steps.length,round,by:1,pet:0,kind:'skip',stunned:true,note:'被定住，动弹不得',...(withEscorts?{foe:0}:{}),hp:hp()});continue}
     const tails:{note?:string}={};
     const hits=alive.map(t=>{
      const p=me.pets[t],before=p.worry?.saved??0;p.capLeft=capOf(p);
      const h=duelHit(st,foe,p,M.breath?breathEdge(M.breath,p.f.kind,bv):1,{raidAoe:true});delete p.capLeft;
      if(h.pearlStored)tails.note=[tails.note,p.name+'·逆潮珠·挡下重击，存入 '+h.pearlStored].filter(Boolean).join('，');
      if(p.worry?.open)finishWorry(p,before,tails);
      if(p.crystal)finishWing(p,tails);
      return h
     });
     const down=alive.filter(t=>me.pets[t].hp<=0);
     for(const t of down){const p=me.pets[t];if(canRebirth(p.f,bv)&&!p.reborn){p.reborn=true;p.hp=Math.round(p.f.max*rebirthFor(p.f,bv));if(p.insight!==undefined)baizeRise(p,{},bv)}}
     steps.push({n:steps.length,round,by:1,pet:0,kind:'aoe',move:'aoe',name:(boss.aoeName??'群攻')+(M.breath?`（${M.breath}）`:''),targets:alive,hits,...tails,...(down.filter(t=>me.pets[t].hp<=0).length?{down:down.filter(t=>me.pets[t].hp<=0)}:{}),...(withEscorts?{foe:0}:{}),hp:hp()});
     // 群攻同时落地，再按阵位依次回爪。怒极天倾按比例扣血，不走这里。
     group=last();
     for(let i=0;i<alive.length&&foe.hp>0;i++){
      const t=alive[i],reply=replyFor(0,t);if(!reply)continue;
      const roll=pearlRoll(reply.seed,1,1,0,foe,me.pets[t],hits[i],seededRandom);if(!roll)continue;
      const before=foe.hp,hit=reply.strike(roll);
      steps.push({n:steps.length,round,by:0,pet:t,kind:'passive',name:'珠影回爪',move:'pearlCounter',hits:[hit],...(withEscorts?{target:0}:{}),...(foe.hp<=0?{bossDown:true}:{}),hp:hp()});
      if(mech&&foe.hp>0)onDamage(t,before,foe.hp,last());
     }
    }else{
     me.active=alive[Math.floor(pick()*alive.length)];
     const p=me.pets[me.active];p.capLeft=capOf(p);
     move(1,choose(foe,p,pick,bv,true).id);delete p.capLeft;
    }
    if(mech)afterBoss(alive,group);
   }else{
    // an escort: one pet at random, one move, never more than the boss's own cap
    const e=them.pets[k];if(e.hp<=0)continue;
    const alive=standing();them.active=k;me.active=alive[Math.floor(pick()*alive.length)];
    const p=me.pets[me.active];p.capLeft=capOf(p);
    move(1,choose(e,p,pick,bv,true).id);delete p.capLeft;
   }
  }
  // 九婴活动（2026-12-15 宗主）：每 boss.rounds 回合，首领放一次大招，每只站着的灵宠掉当前气血的 roundHit（默认一半，向下取整，打不死）
  if(bigEvery&&round%bigEvery===0&&foe.hp>0&&standing().length){
   const alive=standing(),hits=alive.map(t=>{const p=me.pets[t],d=Math.min(p.hp-1,Math.floor(p.hp*(boss.roundHit??0.5)));p.hp-=d;return {damage:d}});
   steps.push({n:steps.length,round,by:1,pet:0,kind:'aoe',move:'aoe',name:'怒极天倾',note:`第 ${round} 回合，首领放出大招，每只灵宠掉当前 ${Math.round((boss.roundHit??0.5)*100)}% 气血`,targets:alive,hits,hp:hp()});
  }
 }
 if(capAt<raidRoundCap&&round>=capAt&&foe.hp>0&&standing().length)steps.push({n:steps.length,round,by:1,pet:0,kind:'passive',name:'回合用尽',note:`${capAt} 回合已到，收兵再战`,hp:hp()});
 return {steps,rounds:round,team:me.pets.map(p=>p.hp),boss:foe.hp,won:foe.hp<=0,damage:start-foe.hp,...(withEscorts?{escorts:them.pets.slice(1).map(p=>p.hp)}:{})};
}

/** 实时（2026-12-11 宗主）: a go is fought once when it starts, but its moves land on the clock, one after another from
 * `at` + lead, so several members' goes against the same boss interleave. The boss's 气血 at any moment is everyone's
 * moves up to then, in time order (raidQueue); the move that brings it to 0 ends every go still going at that moment. */
export const raidTiming={lead:1500,step:400,aoe:800} as const;
export const raidStepMs=(s:Pick<RaidStep,'kind'>&{round?:number})=>s.round===0?0:s.kind==='aoe'?raidTiming.aoe:raidTiming.step;
/** One move of a go on the clock: when it lands and how much 气血 it takes off the boss (negative: the boss healed), and
 * off each of 白泽's escorts (`esc`, the same way). The escorts' 气血 is the whole club's too (宗主 2026-12-12): what a
 * go takes off them counts for the ranking; once one is down it stays down. */
export type RaidEvent={t:number;i:number;delta:number;esc?:number[]};
export function raidTimeline(steps:RaidStep[],at:number,bossStart:number,escortStart?:readonly number[]):{events:RaidEvent[];end:number}{
 let t=at+raidTiming.lead,prev=bossStart,prevEsc=escortStart?.map(x=>Math.max(0,x));
 const events=steps.map((s,i)=>{const e:RaidEvent={t,i,delta:prev-s.hp.boss};prev=s.hp.boss;
  if(prevEsc&&s.hp.escorts){const now=s.hp.escorts.map(x=>Math.max(0,x)),d=now.map((x,k)=>prevEsc![k]-x);if(d.some(x=>x!==0))e.esc=d;prevEsc=now}
  t+=raidStepMs(s);return e});
 return {events,end:t};
}
/** 白泽's escorts' shared 气血 after one move: a hit takes off what is left, at most; a heal works only on one still standing. */
export function escortsAfter(hp:readonly number[],max:readonly number[],esc:readonly number[]|undefined){
 if(!esc)return {hp:[...hp],took:hp.map(()=>0)};
 const took=hp.map((x,k)=>esc[k]>0?Math.min(esc[k],x):0);
 return {hp:hp.map((x,k)=>esc[k]>0?x-took[k]:esc[k]<0&&x>0?Math.min(max[k],x-esc[k]):x),took};
}
/** The moves of the goes on now that land after the `done` ones and by `until`, in the order they count: by time, then
 * the go that started first, then its own order. The same order on the server and on every phone. */
/** A go as stored (lib/domain/pet-raid.ts RaidLog): enough to fight it again and to know how far it has counted. */
export type RaidGo={id:string;playerId:string;at:number;seed:number;bv:number;v?:number;team:RaidFighter[];boss:RaidBossFighter;done:number;
 /** 白泽带的三护法（2026-12-11 宗主），开打时全宗共享的气血（2026-12-12），倒下的是 0 */escorts?:RaidFighter[];
 /** 跳过（2026-12-15 宗主：画面和灵宠都跳过）：这个时刻以后还没落下的招，全都挪到这一刻一起落下，这一场就此打完 */skip?:number};
/** A go's moves on the clock. Fighting it again takes about a millisecond; kept for the goes seen lately. */
const timelines=new Map<string,{steps:RaidStep[];events:RaidEvent[];end:number}>();
export function timelineOf(f:Pick<RaidGo,'id'|'at'|'seed'|'bv'|'team'|'boss'|'escorts'|'skip'|'v'>){
 const version=f.v??4,key=`${version}:${f.id}:${f.skip??''}`,known=timelines.get(key);if(known)return known;
 const steps=raidFight(f.team,f.boss,f.seed,f.bv,f.escorts,version).steps,full=raidTimeline(steps,f.at,f.boss.hp,f.escorts?.map(x=>x.hp));
 // 跳过：同样的招、同样的伤害，只是剩下的都在跳过的那一刻落下（同一刻的按原来的先后）
 const at=f.skip,t={steps,...(at===undefined||full.end<=at?full:{events:full.events.map(e=>e.t>at?{...e,t:at}:e),end:at})};
 timelines.set(key,t);if(timelines.size>64)timelines.delete(timelines.keys().next().value!);
 return t;
}
/** The boss's 气血 at `until`, from `hp` with the goes counted up to their `done`: for a page between refreshes. Stops at
 * the move that brings it to 0, and says whose go that was. */
/** 九婴活动（2026-12-15）：`endless` 是射日的金乌，没有血条，气血不扣；`regrow` 是九婴长头，和服务器 advanceRaid 一样按时间长回来。 */
export type RaidProjectOptions={endless?:boolean;regrow?:{mark:number;minutes:number}};
export function raidProject(hp:number,max:number,goes:RaidGo[],until:number,escorts?:readonly {hp:number;max:number}[],o:RaidProjectOptions={}){
 const done=new Map(goes.map(f=>[f.id,f.done]));let fell:{t:number;goId:string;playerId:string}|undefined;
 let esc=escorts?.map(x=>x.hp)??[];const escMax=escorts?.map(x=>x.max)??[];
 let mark=o.regrow?.mark??0;const grow=(t:number)=>{if(!o.regrow)return;const g=regrowUntil(hp,max,mark,t,o.regrow.minutes);hp=g.hp;mark=g.mark};
 for(const e of raidQueue(goes.map(f=>({f,events:timelineOf(f).events})),until)){
  grow(e.t);
  const heads=o.regrow?headsOf(hp,max):0;
  if(!o.endless)hp=e.delta>0?Math.max(0,hp-e.delta):Math.min(max,hp-e.delta);done.set(e.f.id,e.i+1);
  if(o.regrow&&headsOf(hp,max)<heads)mark=e.t;
  if(escorts)esc=escortsAfter(esc,escMax,e.esc).hp;
  if(hp<=0){fell={t:e.t,goId:e.f.id,playerId:e.f.playerId};break}
 }
 if(!fell)grow(until);
 return {hp,done,fell,escorts:esc};
}
export function raidQueue<F extends {id:string;at:number;done:number}>(goes:{f:F;events:RaidEvent[]}[],until:number){
 return goes.flatMap(({f,events})=>events.slice(f.done).filter(e=>e.t<=until).map(e=>({...e,f})))
  .sort((a,b)=>a.t-b.t||a.f.at-b.f.at||(a.f.id<b.f.id?-1:a.f.id>b.f.id?1:0)||a.i-b.i);
}
