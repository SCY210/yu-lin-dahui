import test from 'node:test';
import assert from 'node:assert/strict';
import {practiceFighter,practicePet} from '../lib/client/pet-practice';
import {artsFor,side,moveElement,elementsOf,battleElementLabel,strikeSteps,fight} from '../lib/domain/pet-battle-rules';
import {sameElement,petInfo,type PetKind} from '../lib/domain/pet-catalog';
import {lionDualSince as v} from '../lib/domain/pet-trial';
import {startDuel,duelBattleElement} from '../lib/domain/pet-duel-rules';

const pet=(kind:PetKind)=>practiceFighter(practicePet(kind,'ascend',25,'calm',false),kind);
test('lion dual label, feeding and arts use normal element rules with historical moves intact',()=>{
 const lion=pet('crystallion');
 assert.equal(petInfo('crystallion')?.element,'土雷');
 assert.equal(battleElementLabel('crystallion',v-1),'土系');
 assert.deepEqual(elementsOf('crystallion',v-1),['土']);
 assert.deepEqual(elementsOf('crystallion',v),['土','雷']);
 assert.deepEqual(['lionClaw','lionWing','lionPounce','lionBreak'].map(id=>moveElement(lion,id as 'lionClaw',v)),[undefined,'土','雷','土']);
 assert.equal(moveElement(lion,'lionPounce',v-1),'土');
 assert(sameElement('crystallion','tiger'));
 assert(sameElement('crystallion','qilin'));
 assert(!sameElement('crystallion','kun'));
 assert(artsFor('crystallion',undefined,{v}).includes('shenlei'));
 assert(artsFor('crystallion',undefined,{v}).includes('budong'));
 assert(!artsFor('crystallion',undefined,{v:v-1}).includes('shenlei'));
});
test('lightning beats water but not dual lion, reverse field and raid use same versioned edges',()=>{
 const lion=pet('crystallion'),water=pet('fuzhu'),tiger=pet('tiger');
 const l=side(lion,v),w=side(water,v),t=side(tiger,v);
 assert.equal(strikeSteps(l,w,'lionPounce',v),1);
 assert.equal(strikeSteps(l,w,'lionPounce',v-1),0);
 assert.equal(strikeSteps(t,l,'storm',v),-1);
 assert.equal(strikeSteps(l,t,'lionPounce',v),0);
 assert(duelBattleElement(l,w,v,{id:'lionPounce'},'chaos')<1);
 assert(duelBattleElement(l,w,v,{id:'lionPounce'},'plain')>1);
 const players:Parameters<typeof startDuel>[0]=[{playerId:'A',pets:[lion]},{playerId:'B',pets:[water]}];
 const raid=startDuel([...players],37,v,{raid:true,field:'chaos'});
 assert(duelBattleElement(raid.sides[0].pets[0],raid.sides[1].pets[0],raid.bv,{id:'lionPounce'},raid.field)>1);
 const hits=Array.from({length:64},(_,i)=>fight(lion,water,i+1,v).steps).flat().filter(s=>s.by===0&&s.move==='lionPounce').flatMap(s=>s.hits??[]);
 assert(hits.some(h=>h.strong));
});
