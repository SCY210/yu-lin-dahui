import {applyDuelMove,duelHit,startDuel,type DuelFighter,type DuelState,type DuelStep} from './pet-duel-rules';
import {battleRulesVersion,choose,petDefense,petMaxHp,rebirthNote,rebirthShare,seededRandom,type FightStage} from './pet-battle-rules';
/** How much harder the boss hits in a round: 狂暴 from round raidEnrage.from on. */
export const rageOf=(round:number)=>round>=raidEnrage.from?raidEnrage.per*(round-raidEnrage.from+1):0;
import type {PetKind} from './pet-catalog';

/** 首领战 (docs/PET_RAID.md, 2026-12-11 宗主): a member's whole team, every pet on the field at once, against one boss
 * whose 气血 the whole club shares. Pure and deterministic like the other fights: the server runs raidFight once with a
 * random seed and stores the inputs; the page runs it again to show it. The moves are the 约战 engine's (pet-duel-rules.ts),
 * driven one pet at a time: each round every pet still standing moves in order of speed, the boss among them. No round
 * limit: from round `enrage.from` the boss hits harder every round (狂暴), so every fight ends. 白泽 hits the whole team
 * every few of its moves (群攻). */
export const raidRulesVersion=1;
export const raidEnrage={from:30,per:0.1} as const;
/** A safety net only: with 狂暴 no fight gets anywhere near it. */
export const raidRoundCap=400;

export type RaidBoss={kind:PetKind;name:string;level:number;max:number;hp:number;/** its hits ×this */boost:number;/** its defence ×this */guard:number;
 /** 群攻: every this many of its moves hits every pet */aoe?:number;aoeName?:string};
export type RaidFighter=DuelFighter;
/** One move, as the page shows it. `by` 0 is the team (`pet` which one), 1 the boss; `targets` the pets the boss hit. */
export type RaidStep={n:number;round:number;by:0|1;pet:number;kind:DuelStep['kind']|'aoe';move?:string;name?:string;targets?:number[];
 hits?:DuelStep['hits'];heal?:number;burn?:number;note?:string;down?:number[];bossDown?:boolean;rise?:boolean;stunned?:boolean;foiled?:boolean;
 hp:{team:number[];boss:number}};
export type RaidResult={steps:RaidStep[];rounds:number;team:number[];boss:number;won:boolean;damage:number};

/** The boss as a fighter: an ascended pet of its kind at its level, with the whole club's 气血 on it. Percentage effects
 * (灼烧, 回血) count from an ordinary body (bulk, pet-battle-rules.ts bodyOf). */
export function bossFighter(b:Pick<RaidBoss,'kind'|'name'|'level'|'max'|'hp'|'boost'|'guard'>):RaidFighter{
 const stage:FightStage='ascend',body=petMaxHp(b.kind,stage,b.level);
 return {kind:b.kind,stage,level:b.level,hp:Math.max(0,b.hp),max:b.max,defense:petDefense(b.kind,stage,b.level)*b.guard,boost:b.boost,bulk:b.max/body,petId:'boss',name:b.name};
}

export function raidFight(team:RaidFighter[],boss:RaidFighter&{aoe?:number;aoeName?:string},seed:number,bv:number=battleRulesVersion):RaidResult{
 const st:DuelState=startDuel([{playerId:'team',pets:team},{playerId:'boss',pets:[boss]}],seed,bv);
 const pick=seededRandom((seed^0x9e3779b9)>>>0),me=st.sides[0],foe=st.sides[1].pets[0],start=foe.hp,steps:RaidStep[]=[];
 // the boss never gets back up (白泽's 瑞兽重生 is for members' pets): its 气血 is the whole club's, and a fall ends the raid stage
 foe.reborn=true;
 const baseBoost=boss.boost??1;let round=0,bossMoves=0;
 const hp=()=>({team:me.pets.map(p=>p.hp),boss:foe.hp});
 const standing=()=>me.pets.map((p,k)=>p.hp>0?k:-1).filter(k=>k>=0);
 const push=(x:DuelStep,extra:Partial<RaidStep>={})=>{
  const by=x.by,down:number[]=[];
  if(by===1&&x.down&&x.kind!=='burn')down.push(x.active[0]);
  if(by===0&&x.kind==='burn'&&x.down)down.push(x.pet);
  steps.push({n:steps.length,round,by,pet:by===0?x.pet:0,kind:x.kind,move:x.move,name:x.name,...(by===1&&x.kind!=='burn'?{targets:[x.active[0]]}:{}),
   ...(x.hits?{hits:x.hits}:{}),...(x.heal?{heal:x.heal}:{}),...(x.burn?{burn:x.burn}:{}),...(x.note?{note:x.note}:{}),...(down.length?{down}:{}),
   ...((by===0&&x.down&&x.kind!=='burn')||(by===1&&x.kind==='burn'&&x.down)?{bossDown:true}:{}),...(x.rise?{rise:true}:{}),...(x.stunned?{stunned:true}:{}),...(x.foiled?{foiled:true}:{}),
   ...extra,hp:{team:x.hp[0].slice(),boss:x.hp[1][0]}});
 };
 // one move through the 约战 engine: no move limit, no waiting for a replacement
 const move=(i:0|1,skill:string)=>{st.end=undefined;st.replace=undefined;st.turn=i;st.sides[i].moves=0;
  for(const x of applyDuelMove(st,i,{type:'skill',skill:skill as never}))push(x)};
 while(foe.hp>0&&standing().length&&round<raidRoundCap){
  round++;
  if(rageOf(round))foe.f={...foe.f,boost:baseBoost*(1+rageOf(round))};
  // who moves this round, fastest first; the boss after a pet just as fast
  const order=[...standing().map(k=>({k,spd:me.pets[k].spd})),{k:-1,spd:foe.spd}].sort((a,b)=>b.spd-a.spd||(a.k<0?1:b.k<0?-1:a.k-b.k));
  for(const {k} of order){
   if(foe.hp<=0||!standing().length)break;
   if(k>=0){
    const p=me.pets[k];if(p.hp<=0)continue;
    me.active=k;move(0,choose(p,foe,pick,bv).id);
   }else{
    bossMoves++;
    const alive=standing();
    if(boss.aoe&&bossMoves%boss.aoe===0){
     // 群攻: one hit on every pet standing; a stunned boss loses the move like any other
     if(foe.stunned){foe.stunned=false;steps.push({n:steps.length,round,by:1,pet:0,kind:'skip',stunned:true,note:'被定住，动弹不得',hp:hp()});continue}
     const hits=alive.map(t=>duelHit(st,foe,me.pets[t],1));
     const down=alive.filter(t=>me.pets[t].hp<=0);
     for(const t of down){const p=me.pets[t];if(p.f.stage==='ascend'&&rebirthNote[p.f.kind]&&!p.reborn){p.reborn=true;p.hp=Math.round(p.f.max*rebirthShare(bv))}}
     steps.push({n:steps.length,round,by:1,pet:0,kind:'aoe',move:'aoe',name:boss.aoeName??'群攻',targets:alive,hits,...(down.filter(t=>me.pets[t].hp<=0).length?{down:down.filter(t=>me.pets[t].hp<=0)}:{}),hp:hp()});
    }else{
     me.active=alive[Math.floor(pick()*alive.length)];
     move(1,choose(foe,me.pets[me.active],pick,bv).id);
    }
   }
  }
 }
 return {steps,rounds:round,team:me.pets.map(p=>p.hp),boss:foe.hp,won:foe.hp<=0,damage:start-foe.hp};
}
