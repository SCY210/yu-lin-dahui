import {test} from 'node:test';
import assert from 'node:assert/strict';
import {artPower,battleRulesVersion,chargeMultiplier,fight,movesOf,skillsAt} from '../lib/domain/pet-battle-rules';
import {applyDuelMove,startDuel,type DuelFighter} from '../lib/domain/pet-duel-rules';

const pet=(kind:DuelFighter['kind']):DuelFighter=>({kind,stage:'ascend',level:20,hp:500,max:500,name:kind,petId:kind});
const tiger:DuelFighter={...pet('tiger'),arts:['shenlei'],skills:{shenlei:5},moves:['crouch','storm','shenlei','swipe']};

test('第 36 版只调白虎的虎踞和九霄神雷，原有等级、冷却、其他种类及旧版技能不变',()=>{
 assert.equal(battleRulesVersion,44);
 assert.equal(skillsAt('tiger','adult',9)[2].id,'howl');
 assert.match(skillsAt('tiger','adult',35)[2].effect,/下一击 ×2$/);
 assert.match(skillsAt('tiger','adult')[2].effect,/下一击 ×1\.6$/);
 assert.deepEqual(skillsAt('tiger','baby',35),skillsAt('tiger','baby'));
 assert.deepEqual(movesOf(tiger,35).map(s=>[s.id,s.cd]),movesOf(tiger).map(s=>[s.id,s.cd]));
 for(const kind of ['leopard','puni','fire','bifang'] as const)assert.equal(chargeMultiplier(kind,36),2);
 for(const lv of [1,2,3,4,5]){
  assert.equal(artPower('shenlei',lv,35,'tiger').mult,[2,2.2,2.4,2.6,2.8][lv-1]);
  assert.equal(artPower('shenlei',lv,36,'tiger').mult,[1.7,1.87,2.04,2.21,2.38][lv-1]);
  assert.deepEqual(artPower('pojun',lv,35,'tiger'),artPower('pojun',lv,36,'tiger'));
  for(const kind of ['dragon','pikachu','axolotl'] as const)
   assert.deepEqual(artPower('shenlei',lv,35,kind),artPower('shenlei',lv,36,kind));
 }
});

test('自动斗法虎踞接神雷按开战版本计算伤害和提示，旧战报原样回放',()=>{
 for(const v of [35,36]){
  const steps=fight(tiger,pet('fire'),72,v).steps.filter(x=>x.by===0&&!x.burn);
  assert.deepEqual(steps.slice(0,2).map(s=>s.move),['crouch','shenlei']);
  assert.equal(steps[0].note,v===35?'虎踞蓄势，下一击 ×2':'虎踞蓄势，下一击 ×1.6');
  assert.equal(steps[1].hits![0].damage,v===35?292:198);
 }
});

test('约战保留虎踞两回合减伤，蓄力仅改变三连击的首次命中',()=>{
 for(const v of [35,36]){
  const st=startDuel([{playerId:'a',pets:[tiger]},{playerId:'b',pets:[pet('fire')]}],1,v);
  st.turn=0;
  const me=st.sides[0].pets[0];
  const [pose]=applyDuelMove(st,0,{type:'skill',skill:'crouch'});
  assert.equal(pose.note,v===35?'虎踞蓄势，下一击 ×2':'虎踞蓄势，下一击 ×1.6');
  assert.equal(me.guard,2);
  applyDuelMove(st,1,{type:'skill',skill:'basic'});
  const [strike]=applyDuelMove(st,0,{type:'skill',skill:'storm'});
  assert.equal(me.guard,1);
  assert.deepEqual(strike.hits!.map(h=>h.damage),[v===35?50:40,22,19]);
  assert.equal(me.charged,false);
 }
});
