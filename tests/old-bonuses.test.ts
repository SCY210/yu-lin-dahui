import test from 'node:test';
import assert from 'node:assert/strict';
import {activateAutomaticCoins,reconcileAutomaticCoins} from '../lib/domain/automatic-coins';
import {bondHistory,bondPairs,bondRows} from '../lib/domain/bonds';
import {oldBonusesFrom} from '../lib/domain/old-bonuses';
import type {PetKind} from '../lib/domain/pet-catalog';
import {realmLedger} from '../lib/domain/realm-rating';
import {talismanEffects} from '../lib/domain/talismans';
import type {State} from '../lib/domain/types';
import {coinEvent,coinFixture,coinMatch,coinSignup} from './helpers/automatic-coins-fixture';

// 灵宠资料删掉以后，以前打球得过的加成照旧（lib/domain/old-bonuses.ts）。
const at=Date.UTC(2026,11,16,12),hour=3600000,people=['p0','p1','p2','p3'];
function give(s:State,playerId:string,kind:PetKind,stage:'baby'|'adult'|'ascend'){
 const t=at-30*24*hour;
 s.players.find(x=>x.id===playerId)!.pets={items:[{id:playerId+'-pet',kind,at:t,source:'draw',affinity:0,hatchedAt:t,...(stage!=='baby'?{grownAt:t}:{}),...(stage==='ascend'?{ascendedAt:t}:{})}],carry:[{petId:playerId+'-pet',at:t}]};
}
function activity(s:State,id:string,end:number,results:boolean[]){
 const e=coinEvent(s,id,end);for(const p of people)coinSignup(s,e,p);
 results.forEach((won,i)=>{const start=e.start+60000+i*600000;coinMatch(s,e,id+'-m'+i,{start,end:start+300000,scoreA:won?21:15,scoreB:won?15:21,games:[{a:won?21:15,b:won?15:21}]})});
}
/** 再生、潜伏、月华、战意、重伤、搭档加成和灵宠羽币都用上。 */
function club(){
 const s=coinFixture();
 give(s,'p0','axolotl','ascend');give(s,'p1','moon','adult');give(s,'p2','duck','ascend');give(s,'p3','fire','adult');
 s.players[2].pets!.items[0].spirits=[at+hour];s.players[3].pets!.items[0].wounds=[{at:at+4*hour}];
 activateAutomaticCoins(s,at-hour);
 activity(s,'a',at+2*hour,[true,true,true,false,true]);activity(s,'b',at+6*hour,[false,true,false,true]);activity(s,'c',at+10*hour,[true,false]);
 reconcileAutomaticCoins(s,at+12*hour);
 return s;
}
function without(s:State){
 const next=structuredClone(s);next.settings.oldBonuses=oldBonusesFrom(s,at+13*hour);
 for(const p of next.players)delete p.pets;
 return next;
}
function results(s:State){
 const now=at+48*hour,ledger=realmLedger(s,now),e=talismanEffects(s,ledger.games,now),history=bondHistory(s);
 return {bonds:bondPairs(s),rows:people.map(id=>bondRows(s,id)),shared:[history.pairs(),people.map(id=>history.rowFor(id))],
  effects:Object.fromEntries(Object.entries(e).map(([k,v])=>[k,[...v]]))};
}
test('删掉灵宠资料以后，道缘、赛季积分加成和发过的羽币都不变',()=>{
 const before=club(),after=without(before),was=results(before);
 for(const key of ['revived','lurked','moonlit','spirited'])assert.ok(was.effects[key].length,'合成资料要真的用上 '+key);
 assert.ok(before.treasureRewardClaims.some(r=>r.source==='pet'&&r.amount>0));
 assert.deepEqual(results(after),was);
 const coins=structuredClone([after.treasureRewardClaims,after.treasureLedger]);
 assert.equal(reconcileAutomaticCoins(after,at+13*hour),false,'没有要补扣的');
 assert.deepEqual([after.treasureRewardClaims,after.treasureLedger],coins);
 const careless=structuredClone(before);for(const p of careless.players)delete p.pets;
 assert.notDeepEqual(results(careless),was,'不抄结果直接删会变');assert.equal(reconcileAutomaticCoins(careless,at+13*hour),true);
});
test('以后改正旧比分，加成跟着比分走，和资料还在时一样',()=>{
 const before=club(),after=without(before);
 for(const s of [before,after]){const m=s.matches.find(x=>x.id==='a-m1')!;m.scoreA=15;m.scoreB=21;m.games=[{a:15,b:21}]}
 assert.deepEqual(results(after),results(before));
});
test('只抄用得上的：没有灵宠就是空的，没带灵宠、蛋和受伤的不算',()=>{
 assert.deepEqual(oldBonusesFrom(coinFixture(),7),{at:7,bonds:{},points:{}});
 const bonuses=oldBonusesFrom(club(),7);
 assert.deepEqual(bonuses.bonds['a-m0'].sort(),people);
 assert.deepEqual(bonuses.points.a,{p0:{keep:2},p1:{rally:0.5},p2:{lurk:1,...(bonuses.points.a.p2.spirit?{spirit:true}:{})}});
 assert.deepEqual([bonuses.points.a.p2.spirit,bonuses.points.b.p2.spirit,bonuses.points.c.p2.spirit].filter(Boolean).length,1,'战意只算下一场');
 assert.deepEqual(bonuses.bonds['b-m0']?.sort(),['p0','p1'],'重伤的那场 p3 不算带着，p2、p3 就没有搭档加成');
});
