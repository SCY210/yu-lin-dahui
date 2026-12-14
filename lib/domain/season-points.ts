import type {RatedGame} from './realm-rating';
import {battleSpirit} from './pet-activity-shared';
import {month,type Match} from './types';
import {rankingQuarter} from '../ranking-quarter';

/** 赛季积分, separate from 修为: the loser of a rated game gets `loss`, the winner `win`, plus an upset bonus when
 * the winners' average 修为 before the game was at least `gap` below the opponents'. */
export const seasonPointsPolicy={win:3,loss:-1,upsets:[{gap:150,bonus:2},{gap:50,bonus:1}],streak:{start:2,cap:3}} as const;
export function upsetBonus(g:Pick<RatedGame,'won'|'team'|'opponent'>){if(!g.won)return 0;const gap=g.opponent-g.team;return seasonPointsPolicy.upsets.find(u=>gap>=u.gap)?.bonus??0}
export function winningStreakBonus(wins:number){return Number.isSafeInteger(wins)?Math.max(0,Math.min(seasonPointsPolicy.streak.cap,wins-seasonPointsPolicy.streak.start+1)):0}
export function gamePoints(g:Pick<RatedGame,'won'|'team'|'opponent'>,consecutiveWins=0){return (g.won?seasonPointsPolicy.win:seasonPointsPolicy.loss)+upsetBonus(g)+(g.won?winningStreakBonus(consecutiveWins):0)}

const replayOrder=(a:RatedGame,b:RatedGame)=>a.end-b.end||a.matchId.localeCompare(b.matchId)||a.gameIndex-b.gameIndex;
/** Replay the same canonical order as Elo without changing its values. Scope is
 * quarter + format, independent of the selected monthly/quarterly/annual view. */
/** What 灵符 did to each game (lib/domain/talismans.ts), by `${matchId}:${gameIndex}:${playerId}`: a doubled win, a
 * shielded loss that costs nothing, a loss that keeps the winning streak. Coins and 修为 never take it. */
export type SeasonGameEffects={doubled:Set<string>;shielded:Set<string>;kept:Set<string>;lurked?:Map<string,number>;/** 月华 (lib/domain/pet-buffs.ts): a won game that earns this share of a win's base points more. */moonlit?:Map<string,number>;/** 斗法战意 (lib/domain/pet-battle-rules.ts): won games that earn extra points. */spirited?:Set<string>};
/** 潜伏 (lib/domain/pet-buffs.ts): the lost game costs nothing and earns `share` of a win's base points instead, with no
 * upset or streak bonus. */
const lurkPoints=(base:number,share:number|undefined,factor:number)=>share===undefined?0:-base+seasonPointsPolicy.win*share*factor;
/** 月华: a won game earns `share` of a win's base points more, with no upset or streak bonus. */
const moonPoints=(share:number|undefined,factor:number)=>share===undefined?0:seasonPointsPolicy.win*share*factor;
const effectKey=(g:RatedGame)=>g.matchId+':'+g.gameIndex+':'+g.playerId;
// 榜单与自动羽币使用同样的排序和连胜状态，羽币不生成每一局的榜单分项，也不带灵符效果。
function streakCounter(){
 const streaks=new Map<string,Map<string,number>>();
 return (game:RatedGame,key:string,kept=false)=>{
  let runs=streaks.get(game.playerId);
  if(!runs)streaks.set(game.playerId,runs=new Map());
  const wins=game.won?(runs.get(key)??0)+1:kept?runs.get(key)??0:0;
  runs.set(key,wins);
  return wins;
 };
}
export function visitSeasonWins(games:RatedGame[],scope:(game:RatedGame)=>string,visit:(game:RatedGame,wins:number)=>void){
 const consecutive=streakCounter();
 for(const game of [...games].sort(replayOrder)){
  const wins=consecutive(game,scope(game));
  if(game.won)visit(game,wins);
 }
}
export function scoreSeasonGames(games:RatedGame[],scope:(game:RatedGame)=>string,rewardFactor:(game:RatedGame)=>1|0.5=()=>1,effects?:SeasonGameEffects){
 const consecutive=streakCounter();
 return [...games].sort(replayOrder).map(game=>{
  const id=effects?effectKey(game):'',kept=!game.won&&!!effects?.kept.has(id);
  const wins=consecutive(game,scope(game),kept);
  const factor=rewardFactor(game),base=gamePoints(game,game.won?wins:0)*factor;
  const doublePoints=game.won&&effects?.doubled.has(id)?base:0,shieldPoints=!game.won&&effects?.shielded.has(id)?-base:0,petLurkPoints=game.won?0:lurkPoints(base,effects?.lurked?.get(id),factor),petSpiritPoints=game.won&&effects?.spirited?.has(id)?battleSpirit.seasonPoints*factor:0,petMoonPoints=game.won?moonPoints(effects?.moonlit?.get(id),factor):0;
  return {game,consecutiveWins:wins,rewardFactor:factor,upsetPoints:upsetBonus(game)*factor,streakPoints:game.won?winningStreakBonus(wins)*factor:0,doublePoints,shieldPoints,petLurkPoints,petSpiritPoints,petMoonPoints,keptStreak:kept,points:base+doublePoints+shieldPoints+petLurkPoints+petSpiritPoints+petMoonPoints};
 });
}

// 连胜、灵符和自动羽币都按开局月份分季。回放通常按时间排序，只保留最近一个月的三种键。
let latestScopes:{period:string;singles:string;doubles:string;other:string}|undefined;
export function seasonGameScope(game:RatedGame,match:Pick<Match,'a'|'b'>){
 const period=month(game.start);
 if(latestScopes?.period!==period){
  const quarter=rankingQuarter(period);
  latestScopes={period,singles:quarter+':singles',doubles:quarter+':doubles',other:quarter+':other'};
 }
 return match.a.length===1&&match.b.length===1?latestScopes.singles:match.a.length===2&&match.b.length===2?latestScopes.doubles:latestScopes.other;
}
export type WinningStreaks={singles:number;doubles:number};
export type AvatarStreak={winningStreak:WinningStreaks;losingStreak:WinningStreaks};
/** One pass for the avatar signs: the current-quarter winning and losing runs per format, kept only for the format
 * of the player's most recent rated game (the live state). Same rated sequence, order and quarter scope as the
 * season-point streaks; a win resets the losing run and a loss resets the winning run. */
export function activeAvatarStreaks(games:RatedGame[],matches:Map<string,Match>,quarter:string,kept?:Set<string>){
 const runs=new Map<string,{singles:{wins:number;losses:number};doubles:{wins:number;losses:number};latest:'singles'|'doubles'}>();
 for(const game of [...games].sort(replayOrder)){
  const scope=seasonGameScope(game,matches.get(game.matchId)!);
  if(!scope.startsWith(quarter+':'))continue;
  const format=scope.endsWith(':singles')?'singles':scope.endsWith(':doubles')?'doubles':null;
  if(!format)continue;
  const run=runs.get(game.playerId)??{singles:{wins:0,losses:0},doubles:{wins:0,losses:0},latest:format};
  // 续脉符 (lib/domain/talismans.ts): the loss it covers leaves the winning streak and its sign standing.
  const current=run[format];if(game.won){current.wins++;current.losses=0}else if(!kept?.has(effectKey(game))){current.losses++;current.wins=0}
  run.latest=format;runs.set(game.playerId,run);
 }
 const result=new Map<string,AvatarStreak>();
 for(const [playerId,run] of runs){
  const only=(count:number):WinningStreaks=>run.latest==='singles'?{singles:count,doubles:0}:{singles:0,doubles:count};
  result.set(playerId,{winningStreak:only(run[run.latest].wins),losingStreak:only(run[run.latest].losses)});
 }
 return result;
}
