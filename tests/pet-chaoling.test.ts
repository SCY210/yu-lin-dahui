import assert from 'node:assert/strict';
import test from 'node:test';
import {practiceFighter,practiceLineups,practiceOptions,practicePet,practiceSkills,selectionIssue} from '../lib/client/pet-practice';
import {
 affinityFor,gainPetAffinity,manualGiftKind,petDrawPool,petEggOdds,petGiftKinds,petGrade,petInfo,petKinds,
 petKunlunEggOdds,petLevelOf,petPokeEggOdds,petRareKinds,petShanhaiEggOdds,petTrainingMaxLevel,type PetRecord,
} from '../lib/domain/pet-catalog';
import {adjustSkill,artsFor,battleElementLabel,battleRulesVersion,chaolingSince,elementSteps,fight,petSkills} from '../lib/domain/pet-battle-rules';
import {manualFight} from '../lib/domain/pet-manual-battle';
import {teamFight} from '../lib/domain/pet-team-battle';
import {isTrialKind} from '../lib/domain/pet-trial';
import {applyDuelMove,startDuel} from '../lib/domain/pet-duel-rules';
import {bossFighter,raidFight} from '../lib/domain/pet-raid-rules';
import type {Design} from '../lib/domain/pet-design';

const kind='chaoling',v=battleRulesVersion;

test('潮铃水豚只走宗主赠蛋，不进免费领取及四种商店蛋池，普通培养到 25 级',()=>{
 assert.deepEqual(petInfo(kind),{id:kind,label:'潮铃水豚',name:'潮铃',element:'水',pool:'gift'});
 assert.equal(petGrade[kind],'红');
 assert.equal(petKinds.filter(k=>k===kind).length,1);
 assert.ok(manualGiftKind(kind)&&petGiftKinds.includes(kind)&&!isTrialKind(kind));
 assert.ok(!petDrawPool.includes(kind)&&!petRareKinds.includes(kind));
 for(const pool of [petEggOdds,petKunlunEggOdds,petPokeEggOdds,petShanhaiEggOdds]){
  assert.ok(!pool.some(o=>o.kind===kind));
  assert.ok(Math.abs(pool.reduce((n,o)=>n+o.chance,0)-1)<1e-10);
 }
 const capy:PetRecord={kind,id:'capy',at:1,source:'gift',hatchedAt:2,affinity:5};
 assert.equal(affinityFor(25,kind),affinityFor(25,'qilin'));
 assert.equal(gainPetAffinity(capy,1e6),affinityFor(25,kind)-5);
 assert.equal(petTrainingMaxLevel,25);assert.equal(petLevelOf(capy),25);
 assert.equal(gainPetAffinity(capy,1),0);
});

test('潮铃水豚以水系参加正式战斗和演武，三阶解锁 2、3、4 招，秘术只学水系和通用',()=>{
 assert.equal(battleElementLabel(kind),'水系');
 for(const k of petKinds)assert.equal(elementSteps(kind,k),elementSteps('water',k));
 for(const [stage,n] of [['baby',2],['adult',3],['ascend',4]] as const){
  const pet=practicePet(kind,stage,25);
  assert.equal(pet.practiceMyth,undefined);assert.equal(selectionIssue(pet),'');
  assert.deepEqual(practiceSkills(pet).map(s=>s.name),['蹭蹭','探头碰','抖抖水','潮铃回响'].slice(0,n));
 }
 const pet=practicePet(kind,'ascend',25);
 assert.deepEqual(artsFor(kind),['xuanbing','pojun','scrollMountain','scrollHold','scrollJade','scrollWave','scrollBell','stanceCut','stanceUnbind','stanceMirror']);
 assert.deepEqual(practiceOptions(pet).map(s=>s.id),[...pet.moves,...artsFor(kind)]);
 pet.moves=['tideShake','tide','xuanbing','pojun'];assert.equal(selectionIssue(pet),'');
 pet.moves[2]='sanmei';assert.notEqual(selectionIssue(pet),'');
});

const fixture=(hp=500,rule?:Design,version=v)=>{
 const a=practiceFighter(practicePet(kind,'ascend',25),'a'),b=practiceFighter(practicePet('qilin','ascend',25),'b');
 const capy={...a,hp,max:1000,...(rule?{sheet:{tideShake:rule}}:{})};
 return startDuel([{playerId:'A',pets:[capy,{...capy,petId:'second'}]},{playerId:'B',pets:[{...b,max:1000,hp:1000}]}],1,version);
};
const shake=(state:ReturnType<typeof fixture>)=>applyDuelMove(state,0,{type:'skill',skill:'tideShake'})[0];

test('潮铃的恢复机制从第 58 版开始，不影响第 57 版朏朏的既有结算',()=>{
 assert.equal(chaolingSince,58);assert.ok(v>=chaolingSince);
 const previous=fixture(500,undefined,chaolingSince-1),current=fixture(500,undefined,chaolingSince);
 assert.equal(shake(previous).heal,undefined);assert.equal(previous.sides[0].pets[0].shookWater,undefined);
 assert.equal(shake(current).heal,100);
});

test('抖抖水仅在自身不超过半血且造成伤害时回 10%，中毒或灼烧少一跳，不叠盾、不解除其他异常',()=>{
 const healthy=fixture(501);
 assert.equal(shake(healthy).heal,undefined);assert.equal(healthy.sides[0].pets[0].shookWater,undefined);
 for(const avoid of [{clear:2},{dodge:true,dodgeOdds:1}]){
  const state=fixture();Object.assign(state.sides[1].pets[0],avoid);
  const step=shake(state);assert.equal(step.hits?.[0].damage,0);
  assert.equal(step.heal,undefined);assert.equal(state.sides[0].pets[0].shookWater,undefined);
 }
 for(const source of ['coil','spark'] as const){
  const state=fixture(),me=state.sides[0].pets[0];
  me.burnBy=source;me.burn=2;me.weak=3;
  const step=shake(state);
  assert.equal(step.heal,100);assert.equal(me.hp,550);assert.equal(me.burn,0);
  assert.equal(me.weak,2);assert.equal(me.guard,0);assert.equal(me.shookWater,true);
  assert.ok(step.note?.includes(source==='coil'?'中毒少一跳':'灼烧少一跳'));
 }
});

test('换宠不刷新已触发的抖水，第二只独立计数，存档往返仍保留每只状态',()=>{
 const state=fixture(300);
 assert.equal(shake(state).heal,100);
 const answer=()=>applyDuelMove(state,1,{type:'skill',skill:'butt'});
 answer();applyDuelMove(state,0,{type:'switch',to:1});answer();
 assert.equal(shake(state).heal,100);
 answer();applyDuelMove(state,0,{type:'switch',to:0});answer();
 const saved=JSON.parse(JSON.stringify(state)) as typeof state;
 assert.ok(saved.sides[0].pets.every(p=>p.shookWater));
 const first=saved.sides[0].pets[0];
 first.cd.tideShake=0;first.burn=2;
 assert.equal(shake(saved).heal,undefined);assert.equal(first.burn,1);
});

test('宗主改倍率保留半血条件，指定回复只取新值，整招重写不再触发原招',()=>{
 const describe=(rule:Design)=>adjustSkill(petSkills.chaoling[2],rule,1,{kind,stage:'ascend'}).effect;
 const tuned={replace:false,power:1.55};
 assert.match(describe(tuned),/1\.55.*半血.*10%/);assert.equal(shake(fixture(500,tuned)).heal,100);
 for(const heal of [0,5]){
  const edited={...tuned,heal};
  assert.doesNotMatch(describe(edited),/10%/);assert.equal(shake(fixture(500,edited)).heal,heal*10);
 }
 const replaced={replace:true,power:1.2};
 assert.doesNotMatch(describe(replaced),/半血/);
 const state=fixture(500,replaced);assert.equal(shake(state).heal,undefined);
 assert.equal(state.sides[0].pets[0].shookWater,undefined);
});

test('潮铃水豚自动斗法、手动、团体和首领作为队员均可结算及按种子复原',()=>{
 const pet=practicePet(kind,'ascend',25),other=practicePet('qilin','ascend',25);
 const a=practiceFighter(pet,'a'),b=practiceFighter(other,'b');
 a.hp=Math.floor(a.max/2);
 const single=()=>fight(a,b,13,v);
 const manual=()=>manualFight([a],[b],13,v,[{type:'skill',skill:'tideShake'}],true);
 assert.equal(single().steps.filter(s=>s.move==='tideShake'&&s.heal).length,1);assert.deepEqual(single(),single());
 const result=manual();assert.ok(result.end);assert.equal(result.steps[0].move,'tideShake');
 assert.equal(result.steps[0].heal,Math.round(a.max*.1));assert.deepEqual(result,manual());
 for(const n of [2,3] as const){
  const [left,right]=practiceLineups([[pet,other,practicePet('fire','adult',8)],[other,pet,practicePet('water','adult',8)]],n);
  const team=()=>teamFight(left,right,13,v);
  assert.ok(team().end);assert.deepEqual(team(),team());
 }
 const boss=bossFighter({kind:'leopard',name:'首领',level:25,max:5000,hp:5000,boost:1,guard:1});
 const raid=()=>raidFight([a,b],boss,13,v);
 assert.ok(raid().damage>0);assert.ok(raid().steps.filter(s=>s.move==='tideShake'&&s.heal).length<=1);
 assert.deepEqual(raid(),raid());
});
