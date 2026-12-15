import test from 'node:test';
import assert from 'node:assert/strict';
import {isXiongshuiPet,petDrawPool,petEggOdds,petKinds,petKunlunEggOdds,petPokeEggOdds,petRarities,petRarity,petRarityNote,petShanhaiEggOdds,petBeastEggOdds} from '../lib/domain/pet-catalog';

test('四级稀有度：每种灵宠都有，按获取难度分，写明不代表强度',()=>{
 assert.deepEqual([...petRarities],['R','SR','SSR','SP']);
 for(const k of petKinds)assert.ok(petRarities.includes(petRarity[k]),k);
 assert.deepEqual(petKinds.filter(k=>petRarity[k]==='R').sort(),[...petDrawPool].sort(),'R 就是免费领取的三种');
 const odds=[...petEggOdds,...petPokeEggOdds,...petKunlunEggOdds,...petShanhaiEggOdds,...petBeastEggOdds];
 const best=(k:string)=>Math.max(0,...odds.filter(o=>o.kind===k).map(o=>o.chance));
 for(const k of petKinds){
  const r=petRarity[k],p=best(k);
  if(r==='SP')assert.ok(p<=0.02,k+' SP：抽不到或只有 1%～2%');
  if(r==='SSR')assert.ok(p>0.02&&p<0.1,k+' SSR：山海灵蛋 5%～9%');
  // 凶水八宠（2026-12-15 宗主）：五害和天狗按简报定为 SR，暂时只从首领战得到
  if(r==='SR'&&!isXiongshuiPet(k))assert.ok(p>0.04,k+' SR：普通灵蛋 5% 起');
 }
 assert.match(petRarityNote,/只代表获取难度，不代表强度/);
});
