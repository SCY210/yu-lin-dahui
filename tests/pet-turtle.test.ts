import {test} from 'node:test';
import assert from 'node:assert/strict';
import {artEffect,artPower,battleRulesVersion,fight,skillsAt,type FightStage} from '../lib/domain/pet-battle-rules';
import {applyDuelMove,startDuel,type DuelFighter} from '../lib/domain/pet-duel-rules';

function pet(kind:DuelFighter['kind'],stage:FightStage='baby'):DuelFighter{
 return {kind,stage,level:5,hp:100,max:100,petId:kind,name:kind};
}

test('第 34 版玄甲首回合仍抢先，只挡一招，旧战报和熊猫仍挡两招',()=>{
 assert.equal(battleRulesVersion,37);
 const opening=(kind:'turtle'|'panda',v:number)=>fight(pet(kind),pet('tiger'),1,v).steps.slice(0,4);
 const old=opening('turtle',33),now=opening('turtle',34);
 assert.deepEqual(now.map(s=>s.move),['shell','swipe','slam','rend']);
 assert.deepEqual(now.slice(0,3),old.slice(0,3));
 assert.equal(old[3].hits![0].damage,9);
 assert.equal(now[3].hits![0].damage,18);
 assert.deepEqual(opening('panda',34),opening('panda',33));
 for(const stage of ['baby','adult','ascend'] as const){
  assert.match(skillsAt('turtle',stage)[1].effect,/下一招前受伤减半/);
  assert.match(skillsAt('turtle',stage,33)[1].effect,/下两招前受伤减半/);
  assert.match(skillsAt('panda',stage)[1].effect,/下两招前受伤减半/);
 }
});

test('不动明王只降低化形玄武的回复，五级说明与实际效果一致',()=>{
 for(const level of [1,2,3,4,5]){
  const pct=15+5*level;
  assert.equal(artPower('budong',level,34,'turtle','ascend').heal,pct/100);
  assert.equal(artPower('budong',level,33,'turtle','ascend').heal,[.24,.28,.32,.36,.41][level-1]);
  assert.ok(artEffect('budong',level,34,'turtle','ascend').includes(pct+'%'));
  for(const kind of ['panda','qilin','arceus','turtle'] as const)for(const stage of ['adult','ascend'] as const){
   if(kind!=='turtle'||stage!=='ascend')assert.deepEqual(artPower('budong',level,34,kind,stage),artPower('budong',level,33,kind,stage));
   assert.deepEqual(artPower('pojun',level,34,kind,stage),artPower('pojun',level,33,kind,stage));
  }
 }
});

test('约战和团体战共用的出招逻辑按开战版本计时，玄甲不叠加不动明王的减伤',()=>{
 for(const kind of ['turtle','panda'] as const)for(const v of [33,34]){
  const tank:DuelFighter={...pet(kind,'ascend'),hp:100,max:200,arts:['budong'],moves:['slam','shell','coil','budong']};
  const st=startDuel([{playerId:'a',pets:[tank]},{playerId:'b',pets:[pet('fire')]}],9,v);
  st.turn=0;
  const target=st.sides[0].pets[0],short=kind==='turtle'&&v===34;
  const play=(i:0|1,skill:'shell'|'basic'|'slam'|'budong')=>applyDuelMove(st,i,{type:'skill',skill});
  play(0,'shell');
  assert.equal(target.guard,short?1:2);
  play(1,'basic');play(0,'slam');
  assert.equal(target.guard,short?0:1);
  play(1,'basic');
  const hp=target.hp;
  play(0,'budong');
  assert.equal(target.hp-hp,short?40:48);
  assert.equal(target.guard,2);
  play(1,'basic');play(0,'shell');
  assert.equal(target.guard,short?1:2);
 }
});
