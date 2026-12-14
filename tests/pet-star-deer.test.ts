import assert from 'node:assert/strict';
import test from 'node:test';
import {practiceFighter,practiceLineups,practiceOptions,practicePet,practiceSkills,selectionIssue} from '../lib/client/pet-practice';
import {
 affinityFor,gainPetAffinity,manualGiftKind,petDrawPool,petEggOdds,petGiftKinds,petGrade,petInfo,petKinds,
 petKunlunEggOdds,petLevelOf,petPokeEggOdds,petRareKinds,petShanhaiEggOdds,petTrainingMaxLevel,type PetRecord,
} from '../lib/domain/pet-catalog';
import {artsFor,battleElementLabel,battleRulesVersion,elementSteps,fight} from '../lib/domain/pet-battle-rules';
import {manualFight} from '../lib/domain/pet-manual-battle';
import {teamFight} from '../lib/domain/pet-team-battle';
import {isTrialKind} from '../lib/domain/pet-trial';

const kind='starDeer';

test('星穗灵鹿只走宗主赠蛋，不进免费领取及四种商店蛋池，普通培养到 25 级',()=>{
 assert.deepEqual(petInfo(kind),{id:kind,label:'星穗灵鹿',name:'星穗',element:'土',pool:'gift'});
 assert.equal(petGrade[kind],'红');
 assert.equal(petKinds.filter(k=>k===kind).length,1);
 assert.ok(manualGiftKind(kind)&&petGiftKinds.includes(kind)&&!isTrialKind(kind));
 assert.ok(!petDrawPool.includes(kind)&&!petRareKinds.includes(kind));
 for(const pool of [petEggOdds,petKunlunEggOdds,petPokeEggOdds,petShanhaiEggOdds]){
  assert.ok(!pool.some(o=>o.kind===kind));
  assert.ok(Math.abs(pool.reduce((n,o)=>n+o.chance,0)-1)<1e-10);
 }
 const deer:PetRecord={kind,id:'deer',at:1,source:'gift',hatchedAt:2,affinity:5};
 assert.equal(affinityFor(25,kind),affinityFor(25,'qilin'));
 assert.equal(gainPetAffinity(deer,1e6),affinityFor(25,kind)-5);
 assert.equal(petTrainingMaxLevel,25);assert.equal(petLevelOf(deer),25);
 assert.equal(gainPetAffinity(deer,1),0);
});

test('星穗灵鹿练习及实战为单土，按形态解锁原土系招式机制，秘术只接受土系和通用',()=>{
 assert.equal(battleElementLabel(kind),'土系');
 for(const k of petKinds)assert.equal(elementSteps(kind,k),elementSteps('qilin',k));
 for(const [stage,n] of [['baby',2],['adult',3],['ascend',4]] as const){
  const pet=practicePet(kind,stage,20),model=practicePet('qilin',stage,20);
  assert.equal(pet.practiceMyth,undefined);assert.equal(selectionIssue(pet),'');
  assert.deepEqual(practiceSkills(pet).map(s=>s.name),['角触','苔衣','踏星','穗光'].slice(0,n));
  assert.deepEqual(practiceSkills(pet).map(s=>[s.id,s.cd,s.effect]),practiceSkills(model).map(s=>[s.id,s.cd,s.effect]));
 }
 const pet=practicePet(kind,'ascend',20);
 assert.deepEqual(artsFor(kind),artsFor('qilin'));
 assert.deepEqual(practiceOptions(pet).map(s=>s.id),[...pet.moves,...artsFor(kind)]);
 pet.moves=['quake','bliss','budong','pojun'];assert.equal(selectionIssue(pet),'');
 pet.moves[2]='sanmei';assert.notEqual(selectionIssue(pet),'');
});

test('星穗灵鹿自动、手动选择苔衣和团体可结算并按种子复原',()=>{
 const deer=practicePet(kind,'ascend',20),other=practicePet('turtle','ascend',20);
 const a=practiceFighter(deer,'a'),b=practiceFighter(other,'b'),v=battleRulesVersion;
 const single=()=>fight(a,b,13,v);
 const manual=()=>manualFight([a],[b],13,v,[{type:'skill',skill:'jade'}],true);
 assert.ok(single().steps.length);assert.deepEqual(single(),single());
 const result=manual();assert.ok(result.end);assert.equal(result.steps[0].move,'jade');assert.deepEqual(result,manual());
 for(const n of [2,3] as const){
  const [left,right]=practiceLineups([[deer,other,practicePet('fire','adult',8)],[other,deer,practicePet('water','adult',8)]],n);
  const team=()=>teamFight(left,right,13,v);
  assert.ok(team().end);assert.deepEqual(team(),team());
 }
});
