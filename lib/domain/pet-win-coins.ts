import {appendTreasureLedger} from './treasure-ledger';
import type {State,TreasureLedger} from './types';

export const defaultPetDailyWinCap=1500;
export const maxPetDailyWinCap=1_000_000;
const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'});
const longestMadridDay=25*3600000;
const battleReason='斗法击倒对方',sweepReason='团体斗法全胜';
export const dailyWinCapOf=(s:Pick<State,'settings'>)=>s.settings.petBattleRewards?.dailyWinCap??defaultPetDailyWinCap;

function isWinAward(row:TreasureLedger){
 if(row.kind!=='prize'||!Number.isSafeInteger(row.delta)||row.delta<=0)return false;
 return (row.reason===battleReason||row.reason===sweepReason)&&row.requestId?.startsWith('pet-battle:');
}

/** Only at settlement: use the already-loaded, durable wallet ledger (not limited battle reports).
 * Wallet write and result are committed in the same revision transaction; a race must recompute on reload.
 * Count gross paid awards for the Madrid calendar day of payout, even if a fight started earlier. */
export function awardPetWinCoins(s:State,award:{playerId:string;actor:string;at:number;id:string;coins:number;sweep?:boolean}){
 if(award.coins<=0)return 0;
 const {playerId,actor,at,id}=award,requestId='pet-battle:'+id;
 const today=day.format(at),cap=dailyWinCapOf(s);
 let paid=0;
 for(const row of s.treasureLedger){
  if(row.playerId!==playerId||!isWinAward(row))continue;
  if(row.requestId===requestId)return row.delta;
  if(row.at>at-longestMadridDay&&row.at<at+longestMadridDay&&day.format(row.at)===today)paid+=row.delta;
 }
 const coins=Math.min(award.coins,Math.max(0,cap-paid));
 if(coins>0)appendTreasureLedger(s,{playerId,actor,at,delta:coins,kind:'prize',reason:award.sweep?sweepReason:battleReason,requestId});
 return coins;
}
