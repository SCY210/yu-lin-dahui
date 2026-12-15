import type {scrollTrial} from './pet-practice-books';
import type {FieldId} from './pet-fields';
import {applyDuelMove,duelWaitingFor,forfeitDuel,startDuel,type DuelFighter,type DuelMove,type DuelState} from './pet-duel-rules';
import {choose,seededRandom} from './pet-battle-rules';

/** 自己出招 (2026-12-13 宗主: 自动斗法上面允许攻击方选技能操作，就跟实时一样): the side that sets out picks each move,
 * as in 约战, in the 约战 room (lib/pet-duel-room.ts); the side defending is played the way 团体斗法 plays both sides
 * (choose). Everything here is pure: the room keeps only the attacker's moves, and the fight is played again from the
 * seed each time, so the room, the result written to the club and every replay are the same fight.
 * `auto` is a move picked for the attacker the same way (time ran out, or they left); `forfeit` gives up. */
export type ManualMove=DuelMove|{type:'auto'}|{type:'forfeit'};
/** How long the attacker has for each move (as in 约战), and how long a fight may stay open before it is played out. */
export const manualTurnMs=20000,manualOpenMs=15*60000;

/** The fight with the attacker's moves so far. With `finish`, once they run out the rest is played for the attacker
 * too, to the end. A move that is not allowed throws (applyDuelMove). */
export function manualFight(attackers:readonly DuelFighter[],defenders:readonly DuelFighter[],seed:number,bv:number,moves:readonly ManualMove[],finish=false,scrolls?:typeof scrollTrial,field?:FieldId):DuelState{
 const st=startDuel([{playerId:'attacker',pets:[...attackers]},{playerId:'defender',pets:[...defenders]}],seed>>>0,bv,scrolls||field?{...(scrolls?{scrolls}:{}),...(field?{field}:{})}:undefined);
 const pick=seededRandom((seed^0x85ebca6b)>>>0);
 const auto=(i:0|1)=>{const side=st.sides[i];
  if(st.replace===i)return applyDuelMove(st,i,{type:'switch',to:side.pets.findIndex(p=>p.hp>0)});
  applyDuelMove(st,i,{type:'skill',skill:choose(side.pets[side.active],st.sides[1-i].pets[st.sides[1-i].active],pick,bv).id});
 };
 let next=0;
 // a safety net only: the duel's move limit ends every fight long before this
 for(let n=0;n<5000&&!st.end;n++){
  const i=duelWaitingFor(st);if(i===undefined)break;
  if(i===1){auto(1);continue}
  const m=moves[next];
  if(!m){if(!finish)break;auto(0);continue}
  next++;
  if(m.type==='forfeit')forfeitDuel(st,0,'forfeit');
  else if(m.type==='auto')auto(0);
  else applyDuelMove(st,0,m);
 }
 // 没有出过招的手动战报也会保存一条托管占位。仅完整回放时兼容开场即结束的这一条，实时操作仍严格校验。
 const openingMarker=finish&&st.end&&next===0&&moves.length===1&&moves[0]?.type==='auto';
 if(next<moves.length&&!openingMarker)throw new Error('这场已经打完了');
 return st;
}
/** A move from the room, checked for its shape: the fight itself decides whether it may be made. */
export function manualMoveOf(x:unknown):ManualMove|undefined{
 if(!x||typeof x!=='object')return;
 const m=x as Record<string,unknown>;
 if(m.type==='skill'&&typeof m.skill==='string'&&m.skill.length<=40)return {type:'skill',skill:m.skill as never};
 if(m.type==='switch'&&Number.isInteger(m.to)&&(m.to as number)>=0&&(m.to as number)<3)return {type:'switch',to:m.to as number};
 if(m.type==='auto'||m.type==='forfeit')return {type:m.type};
}
