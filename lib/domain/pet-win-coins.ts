import {appendTreasureLedger} from './treasure-ledger';
import {winWindowOpen} from './pet-win-windows';
import type {State} from './types';

/** 资格只在开场决定。自己出招的房间保存布尔快照；流水仍记实际结算时刻。
 * 原本没有奖励的对局不变。时段内照常发，不累计当日收入，也不扫描战报。 */
export function awardPetWinCoins(s:State,award:{playerId:string;actor:string;at:number;id:string;coins:number;sweep?:boolean;winOpenAtStart?:boolean}){
 if(award.coins<=0||!(award.winOpenAtStart??winWindowOpen(s.settings.petBattleRewards?.winWindows??[],award.at)))return 0;
 const {playerId,actor,at,id,coins}=award;
 return appendTreasureLedger(s,{playerId,actor,at,delta:coins,kind:'prize',reason:award.sweep?'团体斗法全胜':'斗法击倒对方',requestId:'pet-battle:'+id},'reuse-request').delta;
}
