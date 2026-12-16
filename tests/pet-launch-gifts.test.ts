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
test('为已验证宗主及唯一副宗主各赠一颗蛋，保留原宠物、巢位和羽币，重读不重发',()=>{
 const s=fixture();petGift(s,s.accounts[0],{playerId:'p1',kind:'duck'},coinEpoch-1);
 const nest=s.players[1].pets!.nest,existing=structuredClone(s.players[1].pets!.items[0]),others=structuredClone(s.players.slice(2)),wallet=structuredClone(s.treasureLedger);
 assert.equal(grantPetLaunchGifts(s,coinEpoch),true);
 assert.equal(s.players[0].pets!.items[0].kind,'psyduck');assert.equal(s.players[1].pets!.items.at(-1)!.kind,'fairy');
 assert.equal(s.players[1].pets!.nest,nest);assert.deepEqual(s.players[1].pets!.items[0],existing);assert.deepEqual(s.players.slice(2),others);assert.deepEqual(s.treasureLedger,wallet);
 for(const p of s.players.slice(0,2))for(const pet of p.pets!.items){assert.equal(pet.source,'gift');assert.equal(pet.hatchedAt,undefined);assert.equal(pet.affinity,0)}
 assert.equal(s.audits.filter(a=>a.action==='petGift').length,3);assert.deepEqual(s.settings.petLaunchGifts!.petIds,[s.players[1].pets!.items.at(-1)!.id,s.players[0].pets!.items[0].id]);
 const once=structuredClone(s);assert.equal(grantPetLaunchGifts(s,coinEpoch+1),false);assert.deepEqual(s,once);
 const ownView=petView(s,s.accounts[1],undefined,coinEpoch);assert.doesNotMatch(JSON.stringify(ownView),/潜规则|副宗主特权|特殊加成/);
});
test('不猜宗主或副宗主身份，不向其他俱乐部、停用球友或身份不唯一的名单发放',()=>{
 const ordinary=coinFixture(),before=structuredClone(ordinary);ordinary.accounts[1].role='admin';assert.equal(grantPetLaunchGifts(ordinary,coinEpoch),false);assert.deepEqual(ordinary.players,before.players);
 for(const mutate of [(s:ReturnType<typeof fixture>)=>{s.accounts[1].role='member'},(s:ReturnType<typeof fixture>)=>{s.accounts[2].role='admin'},(s:ReturnType<typeof fixture>)=>{s.players[1].enabled=false},(s:ReturnType<typeof fixture>)=>{s.players[0].enabled=false}]){
  const s=fixture();mutate(s);const saved=structuredClone(s);assert.equal(grantPetLaunchGifts(s,coinEpoch),false);assert.deepEqual(s,saved);
 }
});
test('两笔都能完成才发放，满仓不会部分发放或令读取失败，腾出空位后再完成',()=>{
 const s=fixture();s.players[0].pets={items:Array.from({length:petHoldLimit},(_,i)=>({id:'old'+i,kind:'qing' as const,at:1,hatchedAt:1,source:'draw' as const,affinity:0}))}; // 破壳的：灵蛋只放仓库（2026-12-13），25 颗蛋会先满仓
 const before=structuredClone(s);assert.equal(grantPetLaunchGifts(s,coinEpoch),false);assert.deepEqual(s,before);
 s.players[0].pets.items.pop();assert.equal(grantPetLaunchGifts(s,coinEpoch),true);assert.equal(s.players[0].pets.items.length,petHoldLimit);assert.equal(s.players[1].pets!.items[0].kind,'fairy');
});
test('保留已有同种赠蛋，收回蛋、修改角色和更换副宗主都不触发重新发放',()=>{
 const s=fixture(),prior=petGift(s,s.accounts[0],{playerId:'p1',kind:'fairy'},coinEpoch-1);assert.equal(grantPetLaunchGifts(s,coinEpoch),true);assert.equal(s.players[1].pets!.items.filter(p=>p.kind==='fairy').length,1);assert.equal(s.settings.petLaunchGifts!.petIds[0],prior.id);
 s.players[1].pets!.items=[];s.accounts[1].role='member';s.accounts[2].role='admin';const saved=structuredClone(s);assert.equal(grantPetLaunchGifts(s,coinEpoch+1),false);assert.deepEqual(s,saved);
});
test('两个赠予种类不能通过免费领取、宝阁概率池或伪造类型抽取，普通道友不能赠蛋',()=>{
 assert.ok(!petDrawPool.includes('fairy')&&!petDrawPool.includes('psyduck'));assert.ok(!petEggOdds.some(o=>o.kind==='fairy'||o.kind==='psyduck'));assert.ok(Math.abs(petEggOdds.reduce((n,o)=>n+o.chance,0)-1)<1e-12);
 assert.equal(petClaimInput.safeParse({requestId:crypto.randomUUID(),kind:'fairy'}).success,false);assert.equal(petEggBuyInput.safeParse({expectedPrice:300,requestId:crypto.randomUUID(),kind:'psyduck'}).success,false);
 const s=fixture();assert.throws(()=>petGift(s,s.accounts[2],{playerId:'p2',kind:'fairy'},coinEpoch),/只有宗主/);
 const pet=petClaim(s,s.accounts[2],{requestId:crypto.randomUUID()},coinEpoch,()=>.99999);assert.ok(petDrawPool.includes(pet.kind));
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
