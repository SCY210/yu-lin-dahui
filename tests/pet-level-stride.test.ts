import test from 'node:test';
import assert from 'node:assert/strict';
import {battleRulesVersion,fineOf,levelShare,levelStride,rewardShare,winCoinsAmount,winCoinsShare,winnerHpAt,type FightStage} from '../lib/domain/pet-battle-rules';
import {teamLeader,teamWinnerHp} from '../lib/domain/pet-team-battle';
import {teamReturn} from '../lib/client/pet-battle-share';

const v=61;
const rank=(level:number,stage:FightStage='ascend')=>({level,stage});

test('只有胜利羽币每满三级少三成，不复利；同级与低等级获胜不打等级折扣，品阶仍相乘',()=>{
 assert.equal(levelStride.since,v);assert.ok(battleRulesVersion>=v);
 for(const [gap,pct] of [[0,100],[1,100],[2,100],[3,70],[5,70],[6,40],[8,40],[9,10],[10,10],[11,10],[12,0],[18,0],[19,0],[29,0],[30,0],[99,0]]){
  for(const [stage,divisor] of [['ascend',1],['adult',2],['baby',3]] as const){
   const high=rank(1+gap),low=rank(1,stage),share=winCoinsShare(high,low,v);
   assert.equal(share,pct/(100*divisor));
   assert.equal(winCoinsShare(low,high,v),1);
   assert.equal(winCoinsShare(rank(1),rank(1+gap,stage),v),1/divisor);
   assert.equal(rewardShare(high,low,v),rewardShare(high,low,60));
   for(const base of [1,5,10,15,45,75,90,1000]){
    assert.equal(fineOf(high,low,v,base),fineOf(high,low,60,base));
    assert.equal(winCoinsAmount(base,high,low,v),Math.round(base*pct/(100*divisor)));
    assert.equal(winCoinsAmount(base,high,low,v,3),Math.round(3*base*pct/(100*divisor)));
    assert.equal(winCoinsAmount(base/2*3,high,low,v),Math.round(3*base*pct/(200*divisor)));
   }
  }
 }
 assert.equal(winCoinsAmount(45,rank(18),rank(15),v),32,'45 × 70% 的半点进位');
 assert.equal(winCoinsAmount(45,rank(18),rank(15),v,2),63,'净击倒只在合计后取整');
});

test('高十二级没有胜利羽币，亲密、战意、胜后回血与出征败扣仍按旧版的七成',()=>{
 const high=rank(22),low=rank(10),share=rewardShare(high,low,v);
 assert.equal(share,.7);assert.equal(winCoinsShare(high,low,v),0);
 assert.equal(fineOf(high,low,v,10),7);
 assert.equal(winnerHpAt(Date.parse('2026-12-14T12:00:00Z'),0,90,20,100,share),55);
 assert.equal(teamWinnerHp(0,90,20,100,share),76);
 assert.match(teamReturn([high],[low],v),/胜利灵兽币比例 0%.*回复缺失气血的 70%/);
 assert.match(teamReturn([rank(29)],[low],v),/没有亲密或额外回血/);
});

test('旧版结算、旧战报和团体比较按实际开场版本及最高阶段，不看出场顺序',()=>{
 for(const old of [18,19,20,21,59,60]){
  for(let gap=0;gap<100;gap++){
   const rate=old<19?1:Math.max(0,1-.1*Math.max(0,gap-(old<21?0:9)));
   const high=rank(1+gap),low=rank(1);
   assert.equal(levelShare(1+gap,1,old),rate);
   assert.equal(winCoinsShare(high,low,old),rate);
   assert.equal(winCoinsAmount(45,high,low,old,3),Math.round(45*rate*3));
  }
 }
 const winners=[rank(100,'baby'),rank(14),rank(18)],losers=[rank(15),rank(99,'adult')];
 assert.deepEqual(teamLeader(winners),rank(18));
 assert.deepEqual(teamLeader(losers),rank(15));
 assert.match(teamReturn(winners,losers,v),/胜利灵兽币比例 70%.*回满/);
 assert.equal(teamReturn(winners,losers,60),'上场的灵宠都回满了气血。');
});
