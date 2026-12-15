import test from 'node:test';
import assert from 'node:assert/strict';
import {battleRulesVersion,clearStopSince as v,fight,side,turnsClear,type BattleHit} from '../lib/domain/pet-battle-rules';
import {applyDuelMove,duelHit,startDuel,type DuelFighter} from '../lib/domain/pet-duel-rules';
import {manualFight} from '../lib/domain/pet-manual-battle';
import {teamFight} from '../lib/domain/pet-team-battle';
import {raidFight} from '../lib/domain/pet-raid-rules';

const ax:DuelFighter={kind:'axolotl',stage:'ascend',level:25,hp:101,max:101,name:'樱',petId:'a'};
const tiger:DuelFighter={kind:'tiger',stage:'ascend',level:100,hp:5000,max:5000,name:'虎',petId:'b',boost:50};
const move={type:'skill',skill:'storm'} as const;
const room=(b=ax)=>startDuel([{playerId:'甲',pets:[tiger]},{playerId:'乙',pets:[b]}],31,v);

test('直击从第一段开始锁血，自动、自己出招、约战、团体和回放一致',()=>{
 assert.ok(battleRulesVersion>=v);assert.equal(v,68);
 for(const stage of ['adult','ascend'] as const){
  const b={...ax,stage};
  const auto=fight(tiger,b,31,v),manual=manualFight([tiger],[b],31,v,[move],true);
  const team=teamFight([tiger,{...tiger,petId:'b2'}],[b,{...b,petId:'a2'}],31,v);
  const st=room(b);const [duel]=applyDuelMove(st,0,move);
  for(const s of [auto.steps[0],manual.steps[0],duel,team.steps[0]]){
   assert.equal(s.clear,1);assert.equal(s.move,'storm');assert.ok(!s.down);
   assert.deepEqual(s.hits?.map(h=>h.damage),[50,0,0]);assert.ok(s.hits?.slice(1).every(h=>h.immune));
  }
  assert.equal(auto.steps[0].hp[1],51);assert.equal(duel.hp[1][0],51);
  assert.equal(manual.steps.filter(s=>s.clear===1).length,1);assert.ok(manual.steps.some(s=>s.down));
  assert.deepEqual(manual,manualFight([tiger],[b],31,v,[move],true));
  assert.deepEqual(auto,fight(tiger,b,31,v));
 }
});
test('第 2 段才到半血时，前段照扣，后段免伤',()=>{
 const first=manualFight([{...tiger,level:25,boost:1.5}],[ax],1,v,[move]).steps[0];
 assert.deepEqual(first.hits?.map(h=>h.damage),[21,29,0]);assert.equal(first.hits?.[2].immune,true);
 assert.equal(first.hp[1][0],51);assert.equal(first.clear,1);
});
test('恰好一半、零伤、制作器阈值及残血开局',()=>{
 const a=side({...ax,max:100,hp:100},v);
 assert.equal(turnsClear(a,v,{damage:0}),false);assert.equal(turnsClear(a,v,{damage:49}),false);
 const h:BattleHit={damage:50};assert.ok(turnsClear(a,v,h));assert.equal(h.damage,50);
 assert.equal(turnsClear(a,v,{damage:120}),false);
 const custom=(threshold:number)=>({...ax,sheet:{skin:{threshold,heal:10}}});
 assert.equal(fight(tiger,custom(60),31,v).steps[0].hp[1],61);
 assert.equal(fight(tiger,custom(0),31,v).steps[0].hp[1],0);
 assert.equal(fight(tiger,{...ax,hp:30},31,v).steps[0].hp[1],30);
});
test('幼崽、旧回放、回响和首领战不套用直击保护',()=>{
 assert.equal(fight(tiger,{...ax,stage:'baby'},31,v).steps[0].down,true);
 for(const legacy of [66,67]){
  assert.equal(fight(tiger,ax,31,legacy).steps[0].down,true);
  assert.equal(manualFight([tiger],[ax],31,legacy,[move],true).steps[0].down,true);
 }
 const st=room();duelHit(st,st.sides[0].pets[0],st.sides[1].pets[0],9,{},true);
 assert.equal(st.sides[1].pets[0].hp,0);
 for(let seed=1;seed<=12;seed++)assert.deepEqual(raidFight([ax],tiger,seed,v),raidFight([ax],tiger,seed,67));
});
