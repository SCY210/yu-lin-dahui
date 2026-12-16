import test from 'node:test';
import assert from 'node:assert/strict';
import {affinityFor,isZodiacKind,manualGiftKind,petBeastEggOdds,petDrawPool,petEggOdds,petInfo,petKinds,petKunlunEggOdds,petPokeEggOdds,petRarity,petShanhaiEggOdds,petXiongshuiEggOdds,petZodiacEggOdds,zodiacPets,type PetKind,type ZodiacKind} from '../lib/domain/pet-catalog';
import {afterWards,battleRulesVersion,fight,moveElement,petStats,side,skillsAt,type BattleHit,type FightStage,type SkillId,type StrikeOptions} from '../lib/domain/pet-battle-rules';
import {applyDuelMove,readySkills,startDuel,type DuelFighter} from '../lib/domain/pet-duel-rules';
import {castZodiac,isZodiacMove,zodiacBegin,zodiacFinish,zodiacHurt,zodiacLeave,zodiacPower,zodiacSince,type ZodiacMove} from '../lib/domain/pet-zodiac';

function fighter(kind:PetKind,stage:FightStage='ascend',max=260):DuelFighter{
 return {kind,stage,hp:max,max,level:25,nature:'calm',petId:kind,name:petInfo(kind)!.label};
}
function pair(kind:ZodiacKind,other:PetKind='turtle',stage:FightStage='ascend'){
 const me=side(fighter(kind,stage),zodiacSince),foe=side(fighter(other),zodiacSince);
 const doMove=(self:typeof me,enemy:typeof me,id:SkillId,change?:(power:number,opts:StrikeOptions)=>BattleHit)=> {
  const started=zodiacBegin(self,enemy,zodiacSince),move=skillsAt(self.f.kind,self.f.stage,zodiacSince).find(x=>x.id===id)??{id,cd:3,name:'试招',effect:''};
  const calls:number[]=[],hits:BattleHit[]=[],step:{heal?:number;note?:string}={};
  if(isZodiacMove(id))castZodiac(self,enemy,id,zodiacPower[id],step,hits,(power,opts={})=>{
   calls.push(Math.round(power*100)/100);opts.move=id;
   const hit=change?.(power,opts)??{damage:power*40};enemy.hp-=hit.damage;return hit;
  });
  zodiacFinish(self,enemy,started,move,id==='basic'?1:isZodiacMove(id)?zodiacPower[id]:1.8,hits,step);
  return {calls,hits,step};
 };
 zodiacBegin(me,foe,zodiacSince);
 return {me,foe,doMove};
}
test('生肖独立十二种；稀有度、属性、常规养成、无属性轻击均一致',()=>{
 assert.equal(zodiacPets.length,12);assert.equal(petKinds.filter(isZodiacKind).length,12);
 assert.deepEqual(zodiacPets.map(p=>p.element),['雷','土','风','水','水','火','火','风','雷','火','土','水']);
 assert.deepEqual(petZodiacEggOdds.map(o=>Math.round(o.chance*100)),[10,10,6,10,6,6,6,10,6,10,10,10]);
 assert.ok(Math.abs(1-petZodiacEggOdds.reduce((x,o)=>x+o.chance,0))<1e-10);
 for(const {id,element,chance} of zodiacPets){
  assert.equal(petRarity[id],chance===.06?'SSR':'SR');
  assert.equal(manualGiftKind(id),false);assert.ok(affinityFor(25,id)>affinityFor(10,id));
  assert.equal(petDrawPool.some(p=>String(p)===id),false);
  assert.ok([petEggOdds,petPokeEggOdds,petKunlunEggOdds,petShanhaiEggOdds,petXiongshuiEggOdds,petBeastEggOdds].every(pool=>!pool.some(o=>o.kind===id)));
  for(const [stage,length] of [['baby',2],['adult',3],['ascend',4]] as const){
   const f=fighter(id,stage),moves=skillsAt(id,stage,zodiacSince),stat=petStats(id,stage,25);
   assert.equal(moves.length,length);assert.ok(Object.values(stat).every(Number.isFinite));
   assert.equal(moveElement(f,moves[0].id,zodiacSince),undefined);
   assert.equal(moveElement(f,moves[1].id,zodiacSince),element);
  }
  assert.equal(skillsAt(id,'ascend',zodiacSince-1).length,1);
 }
});
test('减伤只减实伤首段并与普通护体取高；幼崽条件折半',()=>{
 const {me,foe,doMove}=pair('dewrabbit','turtle','baby');
 doMove(me,foe,'zbListen');assert.equal(me.zodiac!.guard,.1);
 assert.equal(afterWards(100,me,zodiacSince,false,{move:'basic'},true),100);
 assert.equal(afterWards(100,me,zodiacSince,false,{move:'basic'}),90);
 assert.equal(afterWards(100,me,zodiacSince,false,{move:'basic'}),100);
 doMove(me,foe,'zbListen');me.guard=1;
 assert.equal(afterWards(100,me,zodiacSince,false,{move:'basic'}),50);
 assert.equal(me.zodiac!.blocked,undefined);
 const a=pair('qingliox','turtle','baby');
 a.foe.zodiac!.last={move:'basic',damage:55,healed:0,defended:false,guard:false,support:false,dodge:false,light:true,heavy:false,snake:false};
 a.doMove(a.me,a.foe,'zoPlow');assert.equal(a.me.zodiac!.guard,.125);
 assert.equal(afterWards(100,a.me,zodiacSince,false,{move:'basic'}),87.5);
 assert.equal(a.me.zodiac!.blocked,true);
});
test('报晓鸡只返还普通护体的一半，换宠和倒下不会带走记录',()=>{
 const {me,foe}=pair('dawnrooster');foe.guard=1;
 assert.equal(afterWards(100,foe,zodiacSince,false,{move:'zjFog',zodiacHalfWard:true}),75);
 assert.equal(afterWards(100,foe,zodiacSince-1,false,{move:'zjFog',zodiacHalfWard:true}),50);
 foe.guard=0;foe.tiger='guard';assert.equal(afterWards(100,foe,zodiacSince,false,{move:'zjFog',zodiacHalfWard:true}),80);
 zodiacLeave(me,foe);assert.equal(me.zodiac,undefined);assert.equal(foe.zodiac,undefined);
});
test('白虎不是醒山虎：醒山虎只有命中建痕、再命中消耗的本命加成',()=>{
 const {me,foe,doMove}=pair('wakingtiger');
 me.zodiac!.last={move:'basic',damage:30,healed:0,defended:false,guard:false,support:false,dodge:false,light:true,heavy:false,snake:false};
 doMove(me,foe,'ztTrack');assert.equal(me.zodiac!.trace,true);
 const miss=()=>({damage:0,miss:true} as const);
 assert.deepEqual(doMove(me,foe,'ztFlash',miss).calls,[1.8]);assert.equal(me.zodiac!.trace,true);
 assert.deepEqual(doMove(me,foe,'ztFlash').calls,[1.8]);assert.equal(me.zodiac!.trace,undefined);
 assert.deepEqual(doMove(me,foe,'ztFlash').calls,[1.55]);
});
test('听风与猴的双段使用原有逐段管线；后续倍率只奖励实际轻击',()=>{
 const r=pair('dewrabbit');assert.deepEqual(r.doMove(r.me,r.foe,'zbBough').calls,[.70,.70]);
 const m=pair('thundermonkey');
 assert.deepEqual(m.doMove(m.me,m.foe,'zmTwins').calls,[.78,.78]);
 m.me.zodiac!.last={move:'basic',damage:12,healed:0,defended:false,guard:false,support:false,dodge:false,light:true,heavy:false,snake:false};
 assert.deepEqual(m.doMove(m.me,m.foe,'zmTwins').calls,[.78,1]);
});
test('只减下一手主动实得回血；命中、自然回血、首领与旧版本边界',()=>{
 const {me,foe,doMove}=pair('raindragon');
 assert.equal(zodiacBegin(me,foe,zodiacSince-1),undefined);
 doMove(me,foe,'zdTide');assert.equal(foe.zodiac!.healCut,.2);
 const start=zodiacBegin(foe,me,zodiacSince),old=foe.hp;
 const step:{heal:number;clearHeal:number;note?:string}={heal:30,clearHeal:9};foe.hp+=30;
 zodiacFinish(foe,me,start,{id:'regen',name:'回复',effect:'',cd:3},undefined,[],step);
 assert.equal(foe.hp,old+24);assert.equal(step.heal,24);assert.equal(step.clearHeal,9);
 assert.equal(foe.zodiac!.healCut,undefined);
 assert.deepEqual(doMove(me,foe,'zdRain').calls,[1.85]);
 const opponent=fighter('turtle');opponent.petId='boss';const boss=side(opponent,zodiacSince,{raid:true});
 zodiacBegin(me,boss,zodiacSince);doMove(me,boss,'zdTide');assert.equal(boss.zodiac!.healCut,undefined);
});
test('只有有效直击留下承伤记录，溢出恢复不超过气血上限',()=>{
 const {me,foe,doMove}=pair('cloudsheep','turtle','baby');
 me.hp=me.f.max-2;
 zodiacHurt(me,0,{move:'basic'},false);zodiacHurt(me,10,{move:'basic'},true);
 assert.equal(doMove(me,foe,'zlMoss').step.heal,undefined);
 zodiacHurt(me,10,{move:'basic'},false);
 assert.equal(doMove(me,foe,'zlMoss').step.heal,2);assert.equal(me.hp,me.f.max);
});
test('首领战改变行动目标时不能把上一只的标记带过去',()=>{
 const {me,foe,doMove}=pair('wakingtiger');
 me.zodiac!.last={move:'basic',damage:30,healed:0,defended:false,guard:false,support:false,dodge:false,light:true,heavy:false,snake:false};
 doMove(me,foe,'ztTrack');assert.ok(me.zodiac!.trace);
 const opponent=fighter('turtle');opponent.petId='turtle-2';const other=side(opponent,zodiacSince,{raid:true});
 assert.deepEqual(doMove(me,other,'ztFlash').calls,[1.55]);assert.equal(me.zodiac!.trace,undefined);
 assert.ok(zodiacBegin(me,foe,zodiacSince));assert.equal(me.zodiac!.last,undefined);
});
test('自动斗法和真实出招引擎都结算四槽，旧种战报不变',()=>{
 const teams=[{playerId:'a',pets:[{...fighter('dewrabbit'),moves:['basic','zbListen','zbBough','zbDash'] as SkillId[]}]},{playerId:'b',pets:[fighter('turtle')]}] as Parameters<typeof startDuel>[0];
 let seen=false;
 for(let seed=1;seed<25&&!seen;seed++){
  const match=startDuel(teams,seed,zodiacSince);
  if(match.turn===1)applyDuelMove(match,1,{type:'skill',skill:'basic'});
  assert.ok(readySkills(match,0).some(m=>m.id==='zbBough'));
  const actions=applyDuelMove(match,0,{type:'skill',skill:'zbBough'});
  seen=actions.some(s=>s.move==='zbBough'&&s.hits?.length===2);
 }
 assert.ok(seen);
 assert.ok(Array.from({length:16},(_,i)=>fight(fighter('dewrabbit'),fighter('turtle'),3+i,zodiacSince)).some(m=>m.steps.some(s=>s.move==='zbBough'&&s.hits?.length===2)));
 for(const a of ['darkfox','pearlcat','crystallion','tiger','fuzhu','puni','baize'] as const)for(const b of ['qilin','feiyue','arceus','jiuying'] as const)for(const seed of [25,42]){
  assert.deepEqual(fight(fighter(a),fighter(b),seed,73),fight(fighter(a),fighter(b),seed,battleRulesVersion));
 }
});
