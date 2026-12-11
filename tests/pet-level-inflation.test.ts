import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState} from '../lib/domain/types';
import {affinityFor,petLevelOf,type PetRecord} from '../lib/domain/pet-catalog';
import {petLevelCurveSince} from '../lib/domain/pet-level-curve';
import {migratePetLevelBaseline,petHundredLevelSince} from '../lib/domain/pet-level-baseline';
import {deflated,fixPetLevelInflation,inflated} from '../lib/domain/pet-level-inflation';

const now=petHundredLevelSince+86400000;
function fixture(){
 const s=emptyState();
 s.players.push({id:'a',name:'a',ownerId:'a',initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:'',pets:{items:[]}});
 return s;
}
const pet=(kind:string,affinity:number,at=petLevelCurveSince-1):PetRecord=>({id:crypto.randomUUID(),kind,source:'shop',at,hatchedAt:at,affinity,curve:3} as PetRecord);

test('倒推重复换算：放大后能还原，小数值本来就不变',()=>{
 for(const kind of ['dragon','qing','tiger','duck'])for(const real of [0,17,98,296,308,2683]){
  const big=inflated(real,kind),back=deflated(big,kind);assert.ok(back>=real&&inflated(back,kind)===big,`${kind} ${real}`);
 }
 assert.equal(deflated(inflated(296,'dragon'),'dragon'),296);
 assert.equal(deflated(940752115524,'tiger'),2683,'the 9400亿 one');
});

test('修正亲密重复换算：只改被误当旧满级的，按倒推的真实亲密加之后攒的；宗主提升过的不动；只降不升，重跑不变',()=>{
 const s=fixture(),items=s.players[0].pets!.items;
 const dragon=pet('dragon',inflated(296,'dragon')),boosted=pet('arceus',inflated(151,'arceus')),low=pet('fire',inflated(110,'fire'));
 const legit=pet('qing',affinityFor(30,'qing'),petLevelCurveSince),fresh=pet('tiger',affinityFor(40,'tiger'),petHundredLevelSince+1);
 items.push(dragon,boosted,low,legit,fresh);
 migratePetLevelBaseline(s,now);
 assert.equal(petLevelOf(dragon),20,'the bug: kept as an old Lv.20');assert.equal(petLevelOf(legit),20,'picked up after the first conversion: really that high');
 dragon.affinity+=117;
 s.audits.push({id:'x',at:now,actor:'A',action:'petOwnerBoost',reason:'',changes:{petId:boosted.id}});
 const lows=petLevelOf(low),legits=petLevelOf(legit),freshs=petLevelOf(fresh),boosts=petLevelOf(boosted);
 assert.equal(fixPetLevelInflation(s,now+1),true);
 assert.equal(petLevelOf(dragon),petLevelOf({kind:'dragon',affinity:296+117}),'真实亲密加之后攒的');
 assert.equal(dragon.affinity,inflated(296,'dragon')+117,'原始亲密不删');
 assert.equal(petLevelOf(boosted),boosts);assert.equal(petLevelOf(low),lows);assert.equal(petLevelOf(legit),legits);assert.equal(petLevelOf(fresh),freshs);
 const a=s.audits.at(-1)!;assert.equal(a.action,'fixPetLevelInflation');assert.deepEqual((a.changes as {pets:{petId:string;fromLevel:number}[]}).pets.map(x=>[x.petId,x.fromLevel]),[[dragon.id,20]]);
 const saved=structuredClone(s);
 assert.equal(fixPetLevelInflation(s,now+2),false);assert.deepEqual(s,saved);
 delete dragon.levelBaseline!.fixedAt;assert.equal(fixPetLevelInflation(s,now+3),false,'the mark lost: the same offset, nothing changes');
});
