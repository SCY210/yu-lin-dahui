import {fail,type State,type TreasureLedger} from './types';

/** Half coins are exact binary values. Keep integer balances compatible, rejecting other fractions and lost precision. */
export function sumCoinAmounts(values:number[],message='羽币账本异常，请联系宗主'){
 const valid=(value:number)=>Number.isSafeInteger(value)||Number.isSafeInteger(value*2);
 return values.reduce((sum,value)=>{
  if(!valid(value))fail(message);
  if(Number.isInteger(sum)&&Number.isInteger(value)){const next=sum+value;if(!Number.isSafeInteger(next))fail(message);return next}
  const units=sum*2+value*2;
  if(!Number.isSafeInteger(sum*2)||!Number.isSafeInteger(value*2)||!Number.isSafeInteger(units))fail(message);
  return units/2;
 },0);
}
const safeSum=sumCoinAmounts;
/** 两种钱包（2026-12-14 宗主：隔离羽币和灵宠园用的币）：羽币打球赚、宝阁花；灵兽币灵宠园里赚、灵宠园里花，互不兑换。 */
export type Wallet='coin'|'pet';
export const walletOf=(row:Pick<TreasureLedger,'currency'>):Wallet=>row.currency==='pet'?'pet':'coin';
export const walletName=(wallet:Wallet)=>wallet==='pet'?'灵兽币':'羽币';
export function treasureBalance(s:State,playerId:string,wallet:Wallet='coin'){const balance=safeSum(s.treasureLedger.filter(row=>row.playerId===playerId&&walletOf(row)===wallet).map(row=>row.delta));if(balance<0)fail(walletName(wallet)+'账本异常，请联系宗主');return balance}
/** 灵兽币余额。 */
export const petCoinBalance=(s:State,playerId:string)=>treasureBalance(s,playerId,'pet');

/** All pre-feature movements are a protected opening balance. Every new movement
 * receives a per-wallet sequence in the same optimistic transaction as its coins,
 * so timestamps, random IDs and database row-return order cannot reorder spends. */
export function appendTreasureLedger(s:State,row:Omit<TreasureLedger,'id'|'balance'|'sequence'>,duplicate?:'reuse-request'){
 const ledger=s.treasureLedger.filter(entry=>entry.playerId===row.playerId);
 // 已经取得本人的钱包记录；只在调用者明确指定时复用同一笔，不额外遍历全宗流水。
 if(duplicate==='reuse-request'&&row.requestId){
  const prior=ledger.find(entry=>entry.requestId===row.requestId&&entry.kind===row.kind);
  if(prior)return prior;
 }
 const sequence=ledger.reduce((latest,entry)=>Math.max(latest,entry.sequence??0),0)+1;
 const wallet=walletOf(row),balance=safeSum([treasureBalance(s,row.playerId,wallet),row.delta]);
 if(!Number.isSafeInteger(sequence)||balance<0)fail('囊中'+walletName(wallet)+'不足或账本异常');
 const next={...row,id:crypto.randomUUID(),balance,sequence};s.treasureLedger.push(next);return next;
}
/** 灵兽币的一笔：灵宠园里的收入和花费都走这里。 */
export function appendPetLedger(s:State,row:Omit<TreasureLedger,'id'|'balance'|'sequence'|'currency'>,duplicate?:'reuse-request'){
 return appendTreasureLedger(s,{...row,currency:'pet'},duplicate);
}

/** Only an unspent automatic reward can be reclaimed. Independent grants and
 * refunds are protected; spending consumes automatic coins first. Historical
 * pre-feature movements are intentionally not inferred as automatic earnings. */
export function automaticRewardPool(s:State,playerId:string){
 // 自动奖励只发羽币，只看羽币钱包。
 const rows=s.treasureLedger.filter(row=>row.playerId===playerId&&walletOf(row)==='coin');
 let protectedCoins=safeSum(rows.filter(row=>row.sequence===undefined).map(row=>row.delta)),automatic=0;
 if(protectedCoins<0)fail('羽币账本异常，请联系宗主');
 const ordered=rows.filter(row=>row.sequence!==undefined).sort((a,b)=>a.sequence!-b.sequence!);
 let previous=0;
 for(const row of ordered){
  if(!Number.isSafeInteger(row.sequence)||row.sequence!<=previous)fail('羽币账本顺序异常，请联系宗主');previous=row.sequence!;
  if(row.kind==='automatic_reward'){
   if(row.delta<0)fail('羽币自动奖励异常');automatic=safeSum([automatic,row.delta]);
  }else if(row.kind==='automatic_correction'){
   if(row.delta>0||-row.delta>automatic)fail('羽币奖励校正异常');automatic+=row.delta;
  }else if(row.delta>=0){protectedCoins=safeSum([protectedCoins,row.delta])}
  else{
   const spending=-row.delta;
   if(row.kind==='redeem'){const used=Math.min(automatic,spending);automatic-=used;protectedCoins-=spending-used}
   else{const used=Math.min(protectedCoins,spending);protectedCoins-=used;automatic-=spending-used}
   if(automatic<0||protectedCoins<0)fail('囊中羽币不足或账本异常');
  }
 }
 if(safeSum([automatic,protectedCoins])!==treasureBalance(s,playerId))fail('羽币账本异常，请联系宗主');
 return automatic;
}
