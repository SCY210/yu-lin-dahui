import assert from 'node:assert/strict';
import test from 'node:test';
import {readySkills} from '../lib/domain/pet-duel-rules';
import type {ManualMove} from '../lib/domain/pet-manual-battle';
import {openingBattle} from '../app/pet-story-opening-battle';
import {openingPaths,openingScenes,openingTurns} from '../app/pet-story-opening-script';

function tryFight(choice:keyof typeof openingPaths,skill:string){
 const moves:ManualMove[]=[];
 let st=openingBattle(choice,moves,0);
 while(!st.end&&moves.length<openingTurns){
  const legal=readySkills(st,0),selected=legal.find(s=>s.id===skill)??legal.find(s=>s.id==='basic');
  assert.ok(selected);
  moves.push({type:'skill',skill:selected.id});st=openingBattle(choice,moves,0);
 }
 return {st,moves};
}
test('两种找回青雀的方法有不同开局，正常进攻来得及，光护羽赶不上',()=>{
 const rope=openingBattle('rope',[],0).sides,wedge=openingBattle('wedge',[],0).sides;
 assert.ok(rope[0].pets[0].hp>wedge[0].pets[0].hp);
 assert.ok(rope[1].pets[0].hp>wedge[1].pets[0].hp);
 for(const id of ['rope','wedge'] as const){
  assert.equal(tryFight(id,'gust').st.end?.winner,0);
  const rescue=tryFight(id,'breeze');
  assert.equal(rescue.moves.length,openingTurns);
  assert.notEqual(rescue.st.end?.winner,0);
 }
 assert.equal(openingBattle('wedge',[],1).sides[0].pets[0].hp,rope[0].pets[0].hp);
});
test('失名夜只使用新场景，不含原剧情体育或记分元素',()=>{
 const scenes=Object.values(openingScenes);
 assert.ok(scenes.every(s=>s.place.startsWith('namefall-')));
 const script=scenes.flatMap(x=>x.beats).map(x=>x.text).join('');
 assert.doesNotMatch(script,/羽毛球|比分|记分|两面负碑|球场|裁判|查账|一比一/);
});
