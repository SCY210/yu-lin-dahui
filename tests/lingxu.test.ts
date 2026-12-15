import test from 'node:test';
import assert from 'node:assert/strict';
import {boardOf,freshRecord,lingxuRoll,refreshDay} from '../lib/domain/lingxu-play';
import {defaultLingxuRules,lingxuEnd,lingxuSize} from '../lib/domain/lingxu';
import {seededRandom} from '../lib/domain/pet-battle-rules';
import {affinityFor} from '../lib/domain/pet-catalog';
import {appendPetLedger,petCoinBalance} from '../lib/domain/treasure-ledger';
import {coinEpoch,coinFixture} from './helpers/automatic-coins-fixture';

test('灵墟 boards: same seed same board, 山门 to 宝库, no portal or trap at either edge or twice in a row',()=>{
 for(let seed=1;seed<400;seed++){
  const b=boardOf(seed);
  assert.equal(b.length,lingxuSize);assert.equal(b[0],'start');assert.equal(b[lingxuEnd],'end');
  assert.deepEqual(boardOf(seed),b);
  for(const i of [1,2,lingxuEnd-1,lingxuEnd-2])assert.ok(b[i]!=='portal'&&b[i]!=='trap',`seed ${seed} tile ${i}`);
  for(let i=1;i<lingxuEnd;i++)assert.ok(!((b[i]==='portal'||b[i]==='trap')&&b[i]===b[i-1]));
  assert.equal(b.filter(t=>t==='start'||t==='end').length,2);
 }
});

test('灵墟 dice: five a day up to fifteen, buying resets each day, nothing extra on the same day',()=>{
 let r=freshRecord(seededRandom(1),'2035-01-01');
 r=refreshDay(r,'2035-01-01',defaultLingxuRules);assert.equal(r.dice,5);
 assert.equal(refreshDay(r,'2035-01-01',defaultLingxuRules).dice,5);
 r={...r,bought:4};
 for(const d of ['2035-01-02','2035-01-03'])r=refreshDay(r,d,defaultLingxuRules);
 assert.equal(r.dice,15);assert.equal(r.bought,0);
 r=refreshDay(r,'2035-01-04',defaultLingxuRules);assert.equal(r.dice,15,'capped');
 r=refreshDay({...r,dice:40},'2035-01-05',defaultLingxuRules);assert.equal(r.dice,40,'bought dice above the cap are kept');
});

test('灵墟 rolls: on average a roll pays less than a die costs, coins match the ledger, the board renews at the vault',()=>{
 const s=coinFixture(),p=s.players[1];
 p.pets={items:[{id:'lx',kind:'fire',at:coinEpoch-86400000,source:'draw',hatchedAt:coinEpoch-86400000,grownAt:coinEpoch-3600000,affinity:affinityFor(40,'fire'),curve:3}]};
 appendPetLedger(s,{playerId:p.id,delta:1,kind:'grant',reason:'测试',actor:'owner',at:coinEpoch,requestId:'seed'});
 const random=seededRandom(20351);
 let rec=freshRecord(random,'d');
 const rolls=3000;let rounds=0,fights=0;
 for(let n=0;n<rolls;n++){
  rec={...rec,dice:50};
  const before=rec.round,out=lingxuRoll(s,p,'member1',rec,'r'+n,coinEpoch+n,random);
  rec=out.rec;if(rec.round>before){rounds++;assert.equal(rec.pos,0);assert.deepEqual(rec.seen,[0])}
  if(out.ev.fight)fights++;
  assert.ok(out.ev.roll!>=1&&out.ev.roll!<=6);
  assert.ok(rec.pos>=0&&rec.pos<=lingxuEnd);
 }
 const coins=petCoinBalance(s,p.id)-1;
 assert.equal(coins,rec.total.coins);
 assert.ok(rounds>rolls/14&&rounds<rolls/6,`rounds ${rounds}`);
 assert.ok(fights>rolls*.08,'beasts are fought with the carried pet');
 const perRoll=coins/rolls;
 assert.ok(perRoll>10&&perRoll<defaultLingxuRules.price,`coins per roll ${perRoll.toFixed(1)}`);
 assert.equal(rec.log.length,20);
});
