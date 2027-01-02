import {battleMarks,carriedAt,markOf,petCarriers,talentAt} from './pet-buffs';
import type {Player,State} from './types';

// 灵宠已经分家（docs/PET_FREEZE.md）。2026-12-17 以前打球时的灵宠加成已经算进羽币、道缘和赛季积分，
// 而这三样每次都从头重算。删灵宠资料之前，把重算要用的结果抄成下面这一小份，之后只读它，不再读灵宠资料。
// 羽币那部分不用抄：发过的都在 treasureRewardClaims（source 'pet'），照发过的数算。

/** 一位球友在一场活动里的积分加成：keep 连胜达到几局时输球不断；lurk 第一局输球改得胜局基础分的几成；
 * rally 输过以后赢的第一局多加几成；spirit 赢的每一局再加一点。 */
export type OldPointBonus={keep?:number;lurk?:number;rally?:number;spirit?:true};
export type OldBonuses={at:number;
 /** 对局编号 → 当时有搭档加成的人。同队两人都在才有道缘加成。 */
 bonds:Record<string,string[]>;
 /** 活动编号 → 球友编号 → 积分加成。 */
 points:Record<string,Record<string,OldPointBonus>>};
/** 读这一份的函数只拿得到部分资料，测试里也常常没有设置。 */
export type WithOldBonuses={settings?:{oldBonuses?:OldBonuses}};

type Source=Pick<State,'events'|'matches'>&{players:readonly Player[]};
/** 从灵宠资料里抄出重算要用的结果；算法和 bonds.ts、talismans.ts 原来逐局判断的一样。 */
export function oldBonusesFrom(s:Source,at:number):OldBonuses{
 const result:OldBonuses={at,bonds:{},points:{}},carriers=petCarriers(s.players);
 if(!carriers.size)return result;
 const marks=battleMarks(s.players,s.matches);
 for(const m of s.matches){
  const start=m.start??m.end;if(start==null)continue;
  const carrying=(id:string)=>{const c=carriedAt(carriers.get(id),start);return !!c&&!markOf(marks,id,m.eventId,c.pet.id).wounded};
  const ids=[m.a,m.b].flatMap(team=>{const on=team.filter(carrying);return on.length>1?on:[]});
  if(ids.length)result.bonds[m.id]=ids;
 }
 for(const e of s.events)for(const [playerId,holding] of carriers){
  const bonus=pointBonusAt(holding,playerId,e.id,e.start,marks);
  if(Object.keys(bonus).length)(result.points[e.id]??={})[playerId]=bonus;
 }
 return result;
}
/** 一位球友在某一刻开始的活动里有什么积分加成。没抄之前，积分重算也用它。 */
export function pointBonusAt(holding:Parameters<typeof carriedAt>[0],playerId:string,eventId:string,at:number,marks:ReturnType<typeof battleMarks>):OldPointBonus{
 const carried=carriedAt(holding,at);if(!carried)return {};
 const mark=markOf(marks,playerId,eventId,carried.pet.id),talent=mark.wounded?undefined:talentAt(holding,at);
 return {...(talent?.kind==='axolotl'?{keep:talent.value}:talent?.kind==='duck'?{lurk:talent.value}:talent?.kind==='moon'?{rally:talent.value}:{}),...(mark.spirit?{spirit:true as const}:{})};
}
