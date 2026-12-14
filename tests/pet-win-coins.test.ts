import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState} from '../lib/domain/types';
import {appendTreasureLedger,treasureBalance} from '../lib/domain/treasure-ledger';
import {awardPetWinCoins,dailyWinCapOf} from '../lib/domain/pet-win-coins';

const match=(at:number,id:string,coins:number,playerId='p')=>({at,id,coins,playerId,actor:playerId});
test('gross, per-player Madrid quota includes old paid entries, not spends, grants, raid or fines',()=>{
 const s=emptyState(),at=Date.parse('2026-10-25T22:59:59Z'); // Madrid Sunday and 25-hour autumn day
 const seed=(delta:number,kind:'prize'|'grant'|'redeem',reason:string,requestId:string,time=at,playerId='p')=>appendTreasureLedger(s,{delta,kind,reason,requestId,at:time,playerId,actor:playerId});
 for(let i=0;i<12;i++)seed(120,'prize','斗法击倒对方','pet-battle:old-'+i,Date.parse('2026-10-24T22:01:00Z'));
 seed(46,'prize','团体斗法全胜','pet-battle:old-team');seed(500,'prize','约战击倒对方','pet-duel:old-duel');
 seed(500,'prize','首领战奖励','raid-win:synthetic');seed(500,'grant','斗法击倒对方','pet-battle:unrelated-grant');seed(-25,'redeem','斗法输了扣羽币','pet-battle-fine:old');
 seed(100,'prize','斗法击倒对方','pet-battle:previous-day',Date.parse('2026-10-24T21:59:59Z'));
 assert.equal(dailyWinCapOf(s),1500);
 assert.equal(awardPetWinCoins(s,match(at,'duel-now',10)),10);
 assert.equal(awardPetWinCoins(s,match(at,'partial-now',500)),4);
 assert.equal(awardPetWinCoins(s,match(at,'duel-now',10)),10,'same durable slot does not pay ever again');
 assert.equal(awardPetWinCoins(s,match(at,'another-player',15,'other')),15);
 assert.ok(treasureBalance(s,'p')>500,'other awards are untouched');
 assert.equal(awardPetWinCoins(s,match(at+1000,'night',15)),15,'Madrid local midnight resets quota, not UTC midnight');
});

test('owner lowering or raising daily quota never claws back and does not restore spending',()=>{
 const s=emptyState(),at=Date.parse('2026-03-29T21:59:00Z'); // Madrid 23-hour spring day
 const config=(dailyWinCap:number)=>{s.settings.petBattleRewards={knockout:10,fine:5,affinity:5,dailyWinCap}};
 assert.equal(awardPetWinCoins(s,match(Date.parse('2026-03-28T23:10:00Z'),'morning',400)),400);
 config(300);assert.equal(awardPetWinCoins(s,match(at,'lower',60)),0);assert.equal(treasureBalance(s,'p'),400);
 config(0);assert.equal(awardPetWinCoins(s,match(at,'off',60)),0);
 config(450);assert.equal(awardPetWinCoins(s,match(at,'raised',60)),50);
 assert.equal(awardPetWinCoins(s,match(at+60000,'after-midnight',60)),60);
});
