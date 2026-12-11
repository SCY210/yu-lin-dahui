import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fight,petMaxHp,turnOrderSince,type Fighter,type BattleStep} from '../lib/domain/pet-battle-rules';
import type {PetKind} from '../lib/domain/pets';

const pet=(kind:PetKind,moves?:Fighter['moves']):Fighter=>{const max=petMaxHp(kind,'ascend',20);return {kind,stage:'ascend',level:20,hp:max,max,...(moves?{moves}:{})}};
/** Who moved each round, in order, leaving out 顺风追击 and 灼烧/中毒 (they are not a move of their own). */
const movers=(steps:BattleStep[])=>{const by=new Map<number,(0|1)[]>();for(const x of steps){if(x.name==='顺风追击'||x.burn!==undefined)continue;by.set(x.round,[...(by.get(x.round)??[]),x.by])}return [...by.values()]};

test('固定出手顺序 (v26): only round 1 draws who goes first; every later round keeps that order',()=>{
 const kinds:PetKind[]=['qing','kun','duck','moon','water','turtle','tiger','dragon','fire','wolf'];
 let fights=0,flipped=0;
 for(const a of kinds)for(const b of kinds)for(let seed=1;seed<=6;seed++){
  const r=fight(pet(a),pet(b),seed*7919+a.length,turnOrderSince);fights++;
  const rounds=movers(r.steps),first=rounds[0];
  for(const m of rounds.slice(1))if(m.length===2)assert.deepEqual(m,first,`${a} vs ${b} seed ${seed}: same order every round`);
  // never the same side twice in a row across a round, except the last round cut short by a knock-out
  const flat=rounds.flat();for(let k=1;k<flat.length;k++)assert.notEqual(flat[k],flat[k-1],`${a} vs ${b} seed ${seed}: no side moves twice in a row`);
  const old=movers(fight(pet(a),pet(b),seed*7919+a.length,turnOrderSince-1).steps);
  if(old.slice(1).some(m=>m.length===2&&m.join()!==old[0].join()))flipped++;
 }
 assert.ok(flipped>fights/4,'before v26 the order did change from round to round');
});

test('v26: 先出手 still wins round 1; 水幕 then guards through the other side’s next move even when it went second',()=>{
 for(let seed=1;seed<=40;seed++){
  const r=fight(pet('qing',['gust','breeze','tailwind','basic']),pet('tiger'),seed,turnOrderSince);
  const one=r.steps.filter(x=>x.round===1&&x.burn===undefined);
  if(one[0].move==='gust'||one[0].move==='breeze')assert.equal(one[0].by,0,'a quick move goes first in round 1');
 }
 // when the tiger went first, the tiger's hit right after a 水幕 lands on the guard
 const ratio=(v:number)=>{
  const after:number[]=[],plain:number[]=[];
  for(let seed=1;seed<=400;seed++){
   const r=fight(pet('water',['veil','basic']),pet('tiger',['swipe']),seed,v);
   const steps=r.steps.filter(x=>x.burn===undefined);if(steps[0].by!==1)continue;
   let guarded=false;
   for(const x of steps){if(x.by===0)guarded=x.move==='veil';else{const h=x.hits?.[0];if(h&&!h.miss&&!h.crit)(guarded?after:plain).push(h.damage)}}
  }
  const avg=(x:number[])=>x.reduce((a,b)=>a+b,0)/x.length;return avg(after)/avg(plain);
 };
 const now=ratio(turnOrderSince),before=ratio(turnOrderSince-1);
 assert.ok(now<0.65,'v26: 水幕 halves the next hit even when it went second');
 assert.ok(before>now+0.1,'before v26 it often wore off at the end of the round, before the other side moved');
});
