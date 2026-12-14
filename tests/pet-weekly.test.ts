import {test} from 'node:test';
import assert from 'node:assert/strict';
import {petCatalog} from '../lib/domain/pet-catalog';
import {madridWeek} from '../lib/domain/pet-buffs';
import {replayTrial,trialChoice,trialForecast,trialTeamIssue,trialTrait,weeklyChallenge,weeklyDates,weeklyLoans,type TrialMove} from '../lib/domain/pet-weekly';

const stone=weeklyChallenge(2972),thunder=weeklyChallenge(2973),road=weeklyChallenge(2974);
const play=(...actions:[TrialMove['slot'],TrialMove['skill']][]):TrialMove[]=>actions.map(([slot,skill])=>({slot,skill}));
const guard=play([2,'focus'],[0,'guard'],[2,'focus'],[1,'guard'],[2,'focus'],[0,'guard'],[1,'guard']);
const disrupt=play([0,'focus'],[1,'strike'],[2,'strike'],[0,'focus'],[1,'strike'],[2,'strike']);
const escort=play([0,'lead'],[2,'clean'],[1,'lead'],[0,'clean'],[2,'lead'],[0,'lead']);

test('山海试炼按马德里当地周一轮换，周末切夏令时和冬令时均不偏移',()=>{
 assert.equal(madridWeek(Date.parse('2026-12-13T23:00Z')),2972);
 for(const monday of ['2026-03-29T22:00Z','2026-10-25T23:00Z','2026-12-13T23:00Z']){
  const t=Date.parse(monday),week=madridWeek(t);
  assert.equal(week,madridWeek(t-1)+1);
  assert.notEqual(weeklyChallenge(week).id,weeklyChallenge(week-1).id);
  assert.equal(weeklyChallenge(week).id,weeklyChallenge(week-3).id);
 }
 assert.deepEqual(weeklyDates(2972),{from:'12月14日',to:'12月20日',next:'12月21日'});
});

test('守碑要守到第七轮且活下来，三次重击按真实护盾抵扣，空点或灵力不足都不算',()=>{
 assert.equal(replayTrial(stone,weeklyLoans,guard.slice(0,6)).phase,'play');
 const result=replayTrial(stone,weeklyLoans,guard);
 assert.deepEqual([result.phase,result.progress,result.hp],['win',3,3]);
 assert.ok(result.logs[1].includes('水幕')&&result.logs[1].includes('挡伤 6'));
 assert.ok(result.logs[3].includes('焰盾')&&result.logs[3].includes('挡伤 6'));
 const miss=replayTrial(stone,weeklyLoans,play([0,'guard'],[1,'guard']));
 assert.equal(miss.phase,'lose');assert.match(miss.reason,/只挡住了 4/);
 const depleted=replayTrial(stone,weeklyLoans,play([0,'guard'],[0,'guard']));
 assert.match(depleted.invalid!,/灵力不足/);
 assert.equal(replayTrial(stone,weeklyLoans,play([0,'strike'])).invalid,'本轮不能这样行动');
 assert.ok(replayTrial(stone,weeklyLoans,[...guard,guard[0]]).invalid);
});

test('截断惊雷：预蓄、切人、命中两次才有一次打断；落雷即使减伤也不算打断',()=>{
 const half=replayTrial(thunder,weeklyLoans,disrupt.slice(0,2));
 assert.deepEqual([half.progress,half.charge,half.hp],[0,2,12]);
 assert.equal(trialForecast(thunder,half)?.charge,2);
 const first=replayTrial(thunder,weeklyLoans,disrupt.slice(0,3));
 assert.deepEqual([first.progress,first.charge,first.hp,first.phase],[1,0,12,'play']);
 const result=replayTrial(thunder,weeklyLoans,disrupt);
 assert.deepEqual([result.progress,result.hp,result.phase],[2,9,'win']);
 assert.ok(replayTrial(thunder,weeklyLoans,[...disrupt,disrupt[0]]).invalid);
 assert.ok(replayTrial(thunder,weeklyLoans,play([0,'strike'])).invalid);
 const noBreak=replayTrial(thunder,weeklyLoans,play([0,'focus'],[1,'strike'],[0,'guard']));
 assert.deepEqual([noBreak.progress,noBreak.hp],[0,10]);
 assert.match(noBreak.logs[2],/还剩 2 点韧性/);
 const missed=replayTrial(thunder,weeklyLoans,play([0,'focus'],[1,'strike'],[0,'guard'],[0,'focus'],[1,'strike'],[2,'guard']));
 assert.equal(missed.phase,'lose');assert.match(missed.reason,/剩下的蓄雷/);
});

test('雾渡青丘：先清瘴再轮换领路；调息和护盾都不能清瘴',()=>{
 const fog=replayTrial(road,weeklyLoans,escort.slice(0,1));
 assert.equal(trialForecast(road,fog)?.fog,2);
 assert.match(trialChoice(road,fog,weeklyLoans,{slot:1,skill:'lead'}).why,/清瘴/);
 const clean=replayTrial(road,weeklyLoans,escort.slice(0,2));
 assert.equal(clean.fog,0);
 assert.match(trialChoice(road,clean,weeklyLoans,{slot:0,skill:'lead'}).why,/换同伴/);
 assert.equal(replayTrial(road,weeklyLoans,play([0,'guard'],[2,'rest'])).fog,2);
 assert.equal(replayTrial(road,weeklyLoans,escort).phase,'win');
 assert.equal(replayTrial(road,weeklyLoans,Array(5).fill({slot:0,skill:'rest'})).phase,'lose');
});

test('专长只按主系；不合适的队伍提前提示，无宠也能借齐三位',()=>{
 for(const {id} of petCatalog){
  const t=trialTrait(id);
  assert.ok(t.ward&&t.block>0&&t.force>0&&t.purge>0,id);
 }
 assert.deepEqual(trialTrait('axolotl'),trialTrait('water'));
 assert.deepEqual(trialTrait('feiyue'),trialTrait('qing'));
 for(const scene of [stone,thunder,road])assert.equal(trialTeamIssue(scene,weeklyLoans),'');
 assert.ok(trialTeamIssue(stone,['qing','dragon','kun']));
 assert.ok(trialTeamIssue(thunder,['turtle','water','qing']));
 assert.ok(trialTeamIssue(road,['turtle','fire','dragon']));
 assert.deepEqual(replayTrial(stone,['zhulong','bifang','dijiang'],guard).hp,replayTrial(stone,weeklyLoans,guard).hp);
});
