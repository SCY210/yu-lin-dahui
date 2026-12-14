import {appendTreasureLedger,treasureBalance} from './treasure-ledger';
import {clubOwnerId} from './ownership';
import type {State} from './types';

/** 拆币之前的流水（2026-12-14 宗主：羽币为 0，然后全部换成灵兽币；以后完全隔离，不能互换）。 */
export const petCoinSplitSince=Date.parse('2026-12-14T21:30:00Z');
export const petCoinSplitReason='羽币和灵兽币分开：原有羽币全部转成灵兽币';

/** 一次性：每人现有的羽币原数转成灵兽币，羽币清零，记 settings.petCoinSplitAt。之后打球赚的是羽币，灵宠园里的是灵兽币。
 * 只在拆币时刻之后、有拆币之前的流水时做（转的是当时的全部羽币，含拆币时刻到上线之间赚的）；新建的宗门和拆币之后才有的流水不用转。同一人两笔按 requestId 去重。 */
export function splitPetCoins(s:State,now:number){
 // 时钟还在拆币之前（测试里回放旧日子）就不转。
 if(now<petCoinSplitSince||s.settings.petCoinSplitAt!==undefined||!s.settings.initialized)return false;
 if(!s.treasureLedger.some(row=>row.at<petCoinSplitSince))return false;
 const actor=clubOwnerId(s);let players=0,coins=0;
 for(const playerId of new Set(s.treasureLedger.map(row=>row.playerId))){
  const balance=treasureBalance(s,playerId,'coin');if(balance<=0)continue;
  const requestId='pet-coin-split:'+playerId;
  appendTreasureLedger(s,{playerId,actor,at:now,delta:-balance,kind:'grant',reason:petCoinSplitReason,requestId});
  appendTreasureLedger(s,{playerId,actor,at:now,delta:balance,kind:'grant',currency:'pet',reason:petCoinSplitReason,requestId:requestId+':pet'});
  players++;coins+=balance;
 }
 s.settings.petCoinSplitAt=now;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:'system:pet-coin-split',action:'splitPetCoins',reason:petCoinSplitReason,changes:{players,coins}});
 return true;
}
