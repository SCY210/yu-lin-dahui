import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,type State} from '../lib/domain/types';
import {appendPetLedger,appendTreasureLedger,automaticRewardPool,petCoinBalance,treasureBalance} from '../lib/domain/treasure-ledger';
import {petCoinSplitSince,splitPetCoins} from '../lib/domain/pet-coin-split';

function club():State{
 const s=emptyState();
 Object.assign(s.settings,{initialized:true,ownerAccountId:'owner'});
 s.accounts=[{id:'owner',email:'',role:'admin',playerId:'p0'},{id:'m1',email:'',role:'member',playerId:'p1'}];
 s.players=s.accounts.map(a=>({id:a.playerId,name:'Fictional '+a.id,ownerId:a.id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''}));
 return s;
}
const before=petCoinSplitSince-60000,after=petCoinSplitSince+60000;

test('拆币：现有羽币原数转成灵兽币，羽币清零，只做一次；之后两种币各记各的',()=>{
 const s=club();
 appendTreasureLedger(s,{playerId:'p1',actor:'owner',at:before,delta:120,kind:'grant',reason:'old',requestId:'g1'});
 appendTreasureLedger(s,{playerId:'p1',actor:'owner',at:before,delta:30,kind:'automatic_reward',reason:'old',requestId:'a1'});
 appendTreasureLedger(s,{playerId:'p1',actor:'owner',at:before,delta:-50,kind:'redeem',reason:'old',requestId:'r1'});
 appendTreasureLedger(s,{playerId:'p0',actor:'owner',at:before,delta:7,kind:'grant',reason:'old',requestId:'g0'});
 assert.equal(splitPetCoins(s,after),true);
 assert.deepEqual([treasureBalance(s,'p1'),petCoinBalance(s,'p1')],[0,100]);
 assert.deepEqual([treasureBalance(s,'p0'),petCoinBalance(s,'p0')],[0,7]);
 assert.equal(s.settings.petCoinSplitAt,after);assert.equal(automaticRewardPool(s,'p1'),0);
 assert.ok(s.audits.some(a=>a.action==='splitPetCoins'));
 const rows=s.treasureLedger.length;
 assert.equal(splitPetCoins(s,after+1),false,'只做一次');assert.equal(s.treasureLedger.length,rows);
 // 之后打球赚羽币不进灵兽币，灵宠园花灵兽币不动羽币
 appendTreasureLedger(s,{playerId:'p1',actor:'owner',at:after,delta:40,kind:'automatic_reward',reason:'match',requestId:'a2'});
 appendPetLedger(s,{playerId:'p1',actor:'m1',at:after,delta:-60,kind:'redeem',reason:'灵蛋',requestId:'e1'});
 assert.deepEqual([treasureBalance(s,'p1'),petCoinBalance(s,'p1')],[40,40]);
 assert.equal(automaticRewardPool(s,'p1'),40,'自动奖励只看羽币钱包');
 assert.throws(()=>appendPetLedger(s,{playerId:'p1',actor:'m1',at:after,delta:-41,kind:'redeem',reason:'灵蛋',requestId:'e2'}),/囊中灵兽币不足/);
 assert.throws(()=>appendTreasureLedger(s,{playerId:'p1',actor:'m1',at:after,delta:-41,kind:'redeem',reason:'宝物',requestId:'t1'}),/囊中羽币不足/);
 assert.equal(s.treasureLedger.at(-1)!.balance,40,'每笔记的是同一种币的余额');
});

test('拆币之前没有流水的宗门不用转，也不记标记',()=>{
 const s=club();
 appendTreasureLedger(s,{playerId:'p1',actor:'owner',at:after,delta:10,kind:'grant',reason:'new',requestId:'g1'});
 assert.equal(splitPetCoins(s,after),false);assert.equal(s.settings.petCoinSplitAt,undefined);
 assert.deepEqual([treasureBalance(s,'p1'),petCoinBalance(s,'p1')],[10,0]);
 const fresh=emptyState();assert.equal(splitPetCoins(fresh,after),false);
 const old=club();appendTreasureLedger(old,{playerId:'p1',actor:'owner',at:before-60000,delta:10,kind:'grant',reason:'old',requestId:'g1'});
 assert.equal(splitPetCoins(old,before),false,'时钟在拆币之前不转');assert.equal(treasureBalance(old,'p1'),10);
});
