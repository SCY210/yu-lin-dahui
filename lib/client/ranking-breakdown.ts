import {seasonPointsPolicy} from '../domain/season-points';

/** The point fields of a leaderboard row (aggregateLeaderboard in lib/domain/ranking.ts). */
export type BreakdownRow={points:number;wins?:number;halfRewardWins?:number;halfRewardLosses?:number;losses?:number;upsetPoints?:number;streakPoints?:number;mvpPoints?:number;bountyPoints?:number;bountyWonPoints?:number;bountyLostPoints?:number;talismanDoublePoints?:number;talismanShieldPoints?:number;petLurkPoints?:number;petSpiritPoints?:number;petMoonPoints?:number;talismanProxyPoints?:number;duelWonPoints?:number;duelLostPoints?:number;notificationPoints?:number;attendancePoints?:number;manualPoints?:number};
export type BreakdownLine={label:string;points:number};

/** Where a ranking row's points come from (docs/RANKING_POINTS_BREAKDOWN.md): non-zero sources only, adding up to `points`.
 * Anything the known sources do not explain shows as 其他调整, so the lines always match the total. */
export function pointsBreakdown(r:BreakdownRow):BreakdownLine[]{
 const wins=r.wins??0,halfWins=r.halfRewardWins??0,losses=r.losses??0,halfLosses=r.halfRewardLosses??0;
 const lines:BreakdownLine[]=[
  {label:`胜局 ${wins-halfWins} × ${seasonPointsPolicy.win}`,points:(wins-halfWins)*seasonPointsPolicy.win},
  {label:`15 分制胜局 ${halfWins} × ${seasonPointsPolicy.win/2}`,points:halfWins*seasonPointsPolicy.win/2},
  {label:`负局 ${losses-halfLosses} × ${-seasonPointsPolicy.loss}`,points:(losses-halfLosses)*seasonPointsPolicy.loss},
  {label:`15 分制负局 ${halfLosses} × ${-seasonPointsPolicy.loss/2}`,points:halfLosses*seasonPointsPolicy.loss/2},
  {label:'强弱加成',points:r.upsetPoints??0},
  {label:'连胜加分',points:r.streakPoints??0},
  {label:'聚灵符翻倍',points:r.talismanDoublePoints??0},
  {label:'金钟符免扣',points:r.talismanShieldPoints??0},
  {label:'潜伏加分',points:r.petLurkPoints??0},
  {label:'战意加分',points:r.petSpiritPoints??0},
  {label:'月华加分',points:r.petMoonPoints??0},
  {label:'MVP 加分',points:r.mvpPoints??0},
  {label:'悬赏成功',points:r.bountyWonPoints??0},
  {label:'悬赏失败',points:r.bountyLostPoints??0},
  {label:'替死符免罚',points:r.talismanProxyPoints??0},
  {label:'天机战帖赢分',points:r.duelWonPoints??0},
  {label:'天机战帖输分',points:r.duelLostPoints??0},
  {label:'通知积分',points:r.notificationPoints??0},
  {label:'迟到扣分',points:r.attendancePoints??0},
  {label:'宗主调整',points:r.manualPoints??0},
 ];
 const rest=r.points-lines.reduce((n,line)=>n+line.points,0);
 return [...lines,{label:'其他调整',points:rest}].filter(line=>line.points!==0);
}
