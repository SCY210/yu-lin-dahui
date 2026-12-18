import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState} from '../lib/domain/types';
import {clubOwnerId} from '../lib/domain/ownership';
import {grantPetLaunchGifts} from '../lib/domain/pet-launch-gifts';
import {petClaim,petClaimInput,petEggBuyInput,petGift,petHoldLimit,petView} from '../lib/domain/pets';
import {isZodiacKind,petCatalog,petDrawPool,petEggOdds} from '../lib/domain/pet-catalog';
import {fight,lean,power,petMaxHp,stageRank} from '../lib/domain/pet-battle-rules';
import {coinFixture,coinEpoch} from './helpers/automatic-coins-fixture';

function fixture(){const s=coinFixture(),id=clubOwnerId(emptyState());s.settings.ownerAccountId=id;s.accounts[0].id=id;s.accounts[1].role='admin';return s}
test('初灵蛋旧赠予批次不再补发，也不改库存和回执',()=>{
 const s=fixture();
 const egg={id:'legacy-fairy',kind:'fairy' as const,at:coinEpoch-1,source:'gift' as const,affinity:0};
 s.players[1].pets={items:[egg],nest:egg.id};
 const before=structuredClone(s);
 assert.equal(grantPetLaunchGifts(s,coinEpoch),false);assert.deepEqual(s,before);
 s.settings.petLaunchGifts={version:'fairy-psyduck-v1',at:coinEpoch-1,ownerPlayerId:s.players[0].id,deputyPlayerId:s.players[1].id,petIds:['owner-egg',egg.id]};
 const withReceipt=structuredClone(s);
 assert.equal(grantPetLaunchGifts(s,coinEpoch+1),false);assert.deepEqual(s,withReceipt);
});
test('初灵蛋拒绝新增赠送且不占随机池',()=>{
 for(const kind of ['fairy','psyduck'] as const)assert.ok(!petDrawPool.includes(kind)&&!petEggOdds.some(o=>o.kind===kind));
 assert.equal(petClaimInput.safeParse({requestId:crypto.randomUUID(),kind:'fairy'}).success,false);
 assert.equal(petEggBuyInput.safeParse({expectedPrice:300,requestId:crypto.randomUUID(),kind:'psyduck'}).success,false);
 const s=fixture();assert.throws(()=>petGift(s,s.accounts[0],{playerId:'p2',kind:'fairy'},coinEpoch),/已下架/);
});
test('两种灵宠同阶段同亲密等级的四项基础数值均高于原种类，斗法可重放',()=>{
 // 阿尔宙斯 is stronger on purpose since battle rules v3 (宗主要求加强), so it is left out of this comparison
 // 2026-12-15 新加的常见雷、土（紫电灵貂、岩甲灵鲮）不是「原种类」：它们按模拟调平（tests/pet-common-thunder-earth.test.ts），
 // 岩甲灵鲮招式偏守、攻击系数因此调得高，不和这里的旧数值比
 // 后续生肖灵宠单独与当期珍稀试算，不属于早期赠予宠对比的旧名录。
 const prior=petCatalog.map(p=>p.id).filter(k=>!isZodiacKind(k)&&k!=='roselion'&&k!=='fairy'&&k!=='psyduck'&&k!=='arceus'&&k!=='puni'&&k!=='mink'&&k!=='pangolin');
 for(const stage of ['baby','adult','ascend'] as const)for(const gift of ['fairy','psyduck'] as const){
  for(const kind of prior){assert.ok(petMaxHp(gift,stage,5)>petMaxHp(kind,stage,5));assert.ok(lean[gift].atk*power[gift][stageRank[stage]]>lean[kind].atk*power[kind][stageRank[stage]]);assert.ok(lean[gift].def>lean[kind].def);assert.ok(lean[gift].spd>lean[kind].spd)}
  const max=petMaxHp(gift,stage,5),a={kind:gift,stage,level:5,max,hp:max},other=petMaxHp('tiger',stage,5),b={kind:'tiger' as const,stage,level:5,max:other,hp:other};assert.deepEqual(fight(a,b,42),fight(a,b,42));
 }
});
