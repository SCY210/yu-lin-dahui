import {levelStride,rewardShare,winCoinsShare,type FightStage} from '../domain/pet-battle-rules';
import {teamLeader} from '../domain/pet-team-battle';

type Rank={stage:FightStage;level:number};
export const rewardPercent=(share:number)=>Math.round(share*1000)/10+'%';
export const strideNote=`胜利灵兽币折扣（击倒灵兽币和全胜加奖）：赢家每高满 ${levelStride.every} 级，少 ${levelStride.tenths*10} 个百分点。高 0–2 级拿 100%，3–5 级 70%，6–8 级 40%，9–11 级 10%，12 级及以上为 0。低等级获胜不打等级折扣。高一阶再乘 1/2，高两阶再乘 1/3。`;
export const rewardNote='亲密、胜后回血和出征败扣仍从高 10 级起每级少 10 个百分点，品阶照旧相乘。战意只在原比例为零时不给。约战和首领战不套用此折扣。';
export function coinRate(winner:Rank,loser:Rank,v:number){
 const coins=winCoinsShare(winner,loser,v);
 return coins>=1?'':`以大欺小：胜利灵兽币比例 ${rewardPercent(coins)}。`;
}
export function teamReturn(won:readonly Rank[],lost:readonly Rank[],v:number){
 if(!won.length||!lost.length)return '';
 const high=teamLeader(won),low=teamLeader(lost);
 const share=rewardShare(high,low,v),rate=coinRate(high,low,v);
 if(!share)return rate+'本场没有战意、亲密或额外回血。';
 return rate+(share===1?'上场的灵宠都回满了气血。':`上场的灵宠回复缺失气血的 ${rewardPercent(share)}。`);
}
