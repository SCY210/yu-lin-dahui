import type {FieldId} from './pet-fields';
import {applyDuelMove,duelWaitingFor,startDuel,type DuelFighter,type DuelState} from './pet-duel-rules';
import {battleRulesVersion,choose,seededRandom,stageRank,type FightStage} from './pet-battle-rules';

/** 团体斗法 (docs/PET_BATTLE.md, 2026-12-11 宗主): 出征时选单挑或团体战。团体战派 2 或 3 只，对方派同样只数守家，
 * 全自动：用约战的引擎（pet-duel-rules.ts），每边一次一只在场，倒下了按顺序换下一只，直到一边全倒或打满约战的步数。
 * 和别的斗法一样是纯函数：服务器用一个随机种子打一次，存下双方阵容和种子，页面再打一次来回放。 */
export const teamSizes=[2,3] as const;
export type TeamSize=typeof teamSizes[number];
export const isTeamSize=(n:number):n is TeamSize=>(teamSizes as readonly number[]).includes(n);
/** 团体战全胜（自己一只都没倒）另加的灵兽币：每只上场的灵宠 击倒灵兽币 × sweepShare。 */
export const teamRules={sweepShare:0.5} as const;
/** 团体、自己出招按整队最高成长阶段、同阶段最高等级比较，和出场顺序无关。 */
export function teamLeader<T extends {stage:FightStage;level:number}>(team:readonly T[]){
 return team.reduce((a,b)=>stageRank[b.stage]>stageRank[a.stage]||a.stage===b.stage&&b.level>a.level?b:a);
}
/** 团体战赢了回满 (2026-12-12 宗主): each of the winner's pets that came on, the fallen too, comes back to full 气血. 以大欺小
 * (`share` below 1) brings back only that share of what it lost, and nothing at all at 0; 守家 still ends no lower than it
 * started. */
export function teamWinnerHp(side:0|1,before:number,after:number,max:number,share:number){
 const left=Math.max(0,after);if(share<=0)return after>0&&side===1?Math.max(before,after):after;
 const back=Math.min(max,left+Math.round((max-left)*Math.min(1,share)));
 return side===1?Math.max(before,back):back;
}

/** Fight it out, both teams in their order. Moves are picked the way the auto battle picks them (choose). */
export function teamFight(attackers:readonly DuelFighter[],defenders:readonly DuelFighter[],seed:number,bv:number=battleRulesVersion,field?:FieldId):DuelState{
 const st=startDuel([{playerId:'attacker',pets:[...attackers]},{playerId:'defender',pets:[...defenders]}],seed>>>0,bv,field?{field}:undefined);
 const pick=seededRandom((seed^0x85ebca6b)>>>0);
 // a safety net only: the duel's move limit ends every fight long before this
 for(let n=0;n<5000&&!st.end;n++){
  const i=duelWaitingFor(st);if(i===undefined)break;
  const side=st.sides[i];
  if(st.replace===i){applyDuelMove(st,i,{type:'switch',to:side.pets.findIndex(p=>p.hp>0)});continue}
  const me=side.pets[side.active],foe=st.sides[1-i].pets[st.sides[1-i].active];
  applyDuelMove(st,i,{type:'skill',skill:choose(me,foe,pick,bv).id});
 }
 return st;
}
/** Which pets of a side came onto the field: the first, and every one switched in. */
export function teamPlayed(st:DuelState,side:0|1):boolean[]{
 return st.sides[side].pets.map((_,k)=>k===0||st.steps.some(x=>x.by===side&&(x.kind==='switch'||x.kind==='replace')&&x.to===k));
}
