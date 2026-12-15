import {finishWorry} from './pet-feifei';
import {applyDuelMove,duelHit,startDuel,type DuelFighter,type DuelState,type DuelStep} from './pet-duel-rules';
import {arceusOpeningSince,openingArceusPlate,baizeRise,canRebirth,battleRulesVersion,choose,petDefense,petMaxHp,rebirthFor,seededRandom,type Fighter,type FightStage} from './pet-battle-rules';
/** How much harder the boss hits in a round: 狂暴 from round raidEnrage.from on. */
export const rageOf=(round:number)=>round>=raidEnrage.from?raidEnrage.per*(round-raidEnrage.from+1):0;
import type {PetKind} from './pet-catalog';

/** 首领战 (docs/PET_RAID.md, 2026-12-11 宗主): a member's whole team, every pet on the field at once, against one boss
 * whose 气血 the whole club shares. Pure and deterministic like the other fights: the server runs raidFight once with a
 * random seed and stores the inputs; the page runs it again to show it. The moves are the 约战 engine's (pet-duel-rules.ts),
 * driven one pet at a time: each round every pet still standing moves in order of speed, the boss among them. No round
 * limit: from round `enrage.from` the boss hits harder every round (狂暴), so every fight ends. 白泽 hits the whole team
 * every few of its moves (群攻). */
/** 2: 白泽带三护法（RaidGo.escorts）；1 的回放照旧，页面认得比它旧的 */
export const raidRulesVersion=2;
export const raidEnrage={from:30,per:0.1} as const;
/** A safety net only: with 狂暴 no fight gets anywhere near it. */
export const raidRoundCap=400;
/** 每次出手最多派几只灵宠（宗主 2026-12-11：从 20 改成 6）；页面的勾选也按它限制。 */
export const raidTeamLimit=6;

export type RaidBoss={kind:PetKind;name:string;level:number;max:number;hp:number;/** its hits ×this */boost:number;/** its defence ×this */guard:number;
 /** 群攻: every this many of its moves hits every pet */aoe?:number;aoeName?:string};
export type RaidFighter=DuelFighter;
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
export const raidBossKit:Partial<Record<PetKind,Pick<Fighter,'arts'|'skills'|'moves'>&{iceOdds?:number}>>={
 leopard:{arts:['xuanbing'],skills:{xuanbing:5},moves:['swipe','rend','crouch','xuanbing'],iceOdds:0.9}};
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
/** how much one boss move may still take from this pet: all but 1 while it has half its 气血 or more */
const capOf=(p:{hp:number;f:{max:number}})=>p.hp>=p.f.max*raidSurvive?p.hp-1:undefined;
export function raidFight(team:RaidFighter[],boss:RaidFighter&{aoe?:number;aoeName?:string},seed:number,bv:number=battleRulesVersion,escorts:readonly RaidFighter[]=[]):RaidResult{
 // 白泽带三护法（2026-12-11 宗主）: the boss's side is the boss (0) and its escorts (1…), all on the field at once
 const st:DuelState=startDuel([{playerId:'team',pets:team},{playerId:'boss',pets:[boss,...escorts]}],seed,bv,{raid:true});
 const pick=seededRandom((seed^0x9e3779b9)>>>0),me=st.sides[0],them=st.sides[1],foe=them.pets[0],start=foe.hp,steps:RaidStep[]=[],withEscorts=escorts.length>0;
 // the boss never gets back up (白泽's 瑞兽重生 is for members' pets): its 气血 is the whole club's, and a fall ends the raid stage
 foe.reborn=true;
 const baseBoost=them.pets.map(p=>p.f.boost??1);let round=0,bossMoves=0;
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
 // one move through the 约战 engine: no move limit, no waiting for a replacement
 const move=(i:0|1,skill:string)=>{st.end=undefined;st.replace=undefined;st.turn=i;st.sides[i].moves=0;
  for(const x of applyDuelMove(st,i,{type:'skill',skill:skill as never}))push(x)};
 if(bv>=arceusOpeningSince)for(const pet of standing()){
  const p=me.pets[pet];if(p.f.kind!=='arceus')continue;
  for(const k of foesUp()){
   const plate=openingArceusPlate(p,them.pets[k],bv);if(!plate)continue;
   steps.push({n:steps.length,round:0,by:0,pet,kind:'passive',...plate,hp:hp()});
   break;
  }
 }
 while(foe.hp>0&&standing().length&&round<raidRoundCap){
  round++;
  if(rageOf(round))them.pets.forEach((p,k)=>{p.f={...p.f,boost:baseBoost[k]*(1+rageOf(round))}});
  // who moves this round, fastest first; the boss's side after a pet just as fast, the boss before its escorts
  const order=[...standing().map(k=>({k,side:0,spd:me.pets[k].spd})),...foesUp().map(k=>({k,side:1,spd:them.pets[k].spd}))]
   .sort((a,b)=>b.spd-a.spd||a.side-b.side||a.k-b.k);
  for(const {k,side} of order){
   if(foe.hp<=0||!standing().length)break;
   if(side===0){
    const p=me.pets[k];if(p.hp<=0)continue;
    me.active=k;
    // with escorts each pet goes for one of the boss's side still standing, at random (宗主 2026-12-11)
    if(withEscorts){const up=foesUp();them.active=up[Math.floor(pick()*up.length)]}
    move(0,choose(p,them.pets[them.active],pick,bv,true).id);
   }else if(k===0){
    bossMoves++;them.active=0;
    const alive=standing();
    if(boss.aoe&&bossMoves%boss.aoe===0){
     // 群攻: one hit on every pet standing; a stunned boss loses the move like any other
     if(foe.stunned){foe.stunned=false;foe.iced=false;steps.push({n:steps.length,round,by:1,pet:0,kind:'skip',stunned:true,note:'被定住，动弹不得',...(withEscorts?{foe:0}:{}),hp:hp()});continue}
     const tails:{note?:string}={};
     const hits=alive.map(t=>{
      const p=me.pets[t],before=p.worry?.saved??0;p.capLeft=capOf(p);
      const h=duelHit(st,foe,p,1);delete p.capLeft;
      if(p.worry?.open)finishWorry(p,before,tails);
      return h
     });
     const down=alive.filter(t=>me.pets[t].hp<=0);
     for(const t of down){const p=me.pets[t];if(canRebirth(p.f,bv)&&!p.reborn){p.reborn=true;p.hp=Math.round(p.f.max*rebirthFor(p.f,bv));if(p.insight!==undefined)baizeRise(p,{},bv)}}
     steps.push({n:steps.length,round,by:1,pet:0,kind:'aoe',move:'aoe',name:boss.aoeName??'群攻',targets:alive,hits,...tails,...(down.filter(t=>me.pets[t].hp<=0).length?{down:down.filter(t=>me.pets[t].hp<=0)}:{}),...(withEscorts?{foe:0}:{}),hp:hp()});
    }else{
     me.active=alive[Math.floor(pick()*alive.length)];
     const p=me.pets[me.active];p.capLeft=capOf(p);
     move(1,choose(foe,p,pick,bv,true).id);delete p.capLeft;
    }
   }else{
    // an escort: one pet at random, one move, never more than the boss's own cap
    const e=them.pets[k];if(e.hp<=0)continue;
    const alive=standing();them.active=k;me.active=alive[Math.floor(pick()*alive.length)];
    const p=me.pets[me.active];p.capLeft=capOf(p);
    move(1,choose(e,p,pick,bv,true).id);delete p.capLeft;
   }
  }
 }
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
export type RaidGo={id:string;playerId:string;at:number;seed:number;bv:number;team:RaidFighter[];boss:RaidFighter&{aoe?:number;aoeName?:string};done:number;
 /** 白泽带的三护法（2026-12-11 宗主），开打时全宗共享的气血（2026-12-12），倒下的是 0 */escorts?:RaidFighter[]};
/** A go's moves on the clock. Fighting it again takes about a millisecond; kept for the goes seen lately. */
const timelines=new Map<string,{steps:RaidStep[];events:RaidEvent[];end:number}>();
export function timelineOf(f:Pick<RaidGo,'id'|'at'|'seed'|'bv'|'team'|'boss'|'escorts'>){
 const known=timelines.get(f.id);if(known)return known;
 const steps=raidFight(f.team,f.boss,f.seed,f.bv,f.escorts).steps,t={steps,...raidTimeline(steps,f.at,f.boss.hp,f.escorts?.map(x=>x.hp))};
 timelines.set(f.id,t);if(timelines.size>64)timelines.delete(timelines.keys().next().value!);
 return t;
}
/** The boss's 气血 at `until`, from `hp` with the goes counted up to their `done`: for a page between refreshes. Stops at
 * the move that brings it to 0, and says whose go that was. */
export function raidProject(hp:number,max:number,goes:RaidGo[],until:number,escorts?:readonly {hp:number;max:number}[]){
 const done=new Map(goes.map(f=>[f.id,f.done]));let fell:{t:number;goId:string;playerId:string}|undefined;
 let esc=escorts?.map(x=>x.hp)??[];const escMax=escorts?.map(x=>x.max)??[];
 for(const e of raidQueue(goes.map(f=>({f,events:timelineOf(f).events})),until)){
  hp=e.delta>0?Math.max(0,hp-e.delta):Math.min(max,hp-e.delta);done.set(e.f.id,e.i+1);
  if(escorts)esc=escortsAfter(esc,escMax,e.esc).hp;
  if(hp<=0){fell={t:e.t,goId:e.f.id,playerId:e.f.playerId};break}
 }
 return {hp,done,fell,escorts:esc};
}
export function raidQueue<F extends {id:string;at:number;done:number}>(goes:{f:F;events:RaidEvent[]}[],until:number){
 return goes.flatMap(({f,events})=>events.slice(f.done).filter(e=>e.t<=until).map(e=>({...e,f})))
  .sort((a,b)=>a.t-b.t||a.f.at-b.f.at||(a.f.id<b.f.id?-1:a.f.id>b.f.id?1:0)||a.i-b.i);
}
