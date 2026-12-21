import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState} from '../lib/domain/types';
import {clubOwnerId,isClubOwner} from '../lib/domain/ownership';
import {grantPetDeputyGift,grantFeiyueDeputyGift} from '../lib/domain/pet-deputy-gift';
import {giftablePets,petGift,petView,newPet} from '../lib/domain/pets';
import {petKinds,petDrawPool,petEggOdds,petPokeEggOdds,petKunlunEggOdds,petHoldLimit,petLevelOf,affinityFor} from '../lib/domain/pet-catalog';
import {petStats,petMaxHp,fight,battleRulesVersion} from '../lib/domain/pet-battle-rules';
import {ropeBlock} from '../lib/domain/pet-capture';
import {coinFixture,coinEpoch} from './helpers/automatic-coins-fixture';

function fixture(){const s=coinFixture(),id=clubOwnerId(emptyState());s.settings.ownerAccountId=id;s.accounts[0].id=id;s.accounts[1].role='admin';return s}
test('副宗主领取绯月九尾一次，保留谱尼回执和原巢，收回或换人后不补发',()=>{
 const s=fixture();grantPetDeputyGift(s,coinEpoch);
 const old=structuredClone(s.settings.petDeputyGift),h=s.players[1].pets!,nest=h.nest;
 assert.equal(grantFeiyueDeputyGift(s,coinEpoch+1),true);
 assert.equal(h.nest,nest);assert.deepEqual(s.settings.petDeputyGift,old);
 const pet=h.items.pop()!;assert.equal(pet.kind,'feiyue');assert.equal(pet.hatchedAt,undefined);
 assert.equal(s.settings.feiyueDeputyGift!.petId,pet.id);
 s.accounts[1].role='member';s.accounts[2].role='admin';
 const before=structuredClone(s);assert.equal(grantFeiyueDeputyGift(s,coinEpoch+2),false);assert.deepEqual(s,before);
});
test('九尾狐只认唯一副宗主，已有同种只记回执，满仓有空位再发',()=>{
 const s=fixture();s.accounts[2].role='admin';assert.equal(grantFeiyueDeputyGift(s,coinEpoch),false);
 s.accounts[2].role='member';
 const h=s.players[1].pets={items:Array.from({length:petHoldLimit},()=>newPet('qing','draw',coinEpoch))};
 assert.equal(grantFeiyueDeputyGift(s,coinEpoch),false);h.items.pop();
 assert.equal(grantFeiyueDeputyGift(s,coinEpoch+1),true);assert.equal(h.items.length,petHoldLimit);
 const prior=fixture(),egg=petGift(prior,prior.accounts[0],{playerId:prior.players[1].id,kind:'feiyue'},coinEpoch);
 assert.equal(grantFeiyueDeputyGift(prior,coinEpoch+1),true);
 assert.equal(prior.settings.feiyueDeputyGift!.petId,egg.id);assert.equal(prior.players[1].pets!.items.length,1);
});
test('谱尼只发给唯一副宗主一次，保留原巢位、旧赠蛋回执、羽币和其他球友',()=>{
 const s=fixture();const egg={id:'legacy-fairy',kind:'fairy' as const,at:coinEpoch-1,source:'gift' as const,affinity:0,storage:'stored' as const};s.players[1].pets={items:[egg],nest:egg.id};
 const oldPet=structuredClone(s.players[1].pets!.items[0]),nest=s.players[1].pets!.nest,others=structuredClone([s.players[0],...s.players.slice(2)]),money=structuredClone(s.treasureLedger);
 s.settings.petLaunchGifts={version:'fairy-psyduck-v1',at:1,ownerPlayerId:s.players[0].id,deputyPlayerId:s.players[1].id,petIds:['prior']};const receipt=structuredClone(s.settings.petLaunchGifts);
 assert.equal(grantPetDeputyGift(s,coinEpoch),true);const pet=s.players[1].pets!.items.at(-1)!;
 assert.equal(pet.kind,'puni');assert.equal(pet.source,'gift');assert.equal(pet.hatchedAt,undefined);assert.equal(pet.affinity,0);assert.equal(s.players[1].pets!.nest,nest);assert.deepEqual(s.players[1].pets!.items[0],oldPet);
 assert.deepEqual([s.players[0],...s.players.slice(2)],others);assert.deepEqual(s.treasureLedger,money);assert.deepEqual(s.settings.petLaunchGifts,receipt);
 assert.equal(s.settings.petDeputyGift!.petId,pet.id);s.players[1].pets!.items.pop();s.accounts[1].role='member';s.accounts[2].role='admin';const once=structuredClone(s);assert.equal(grantPetDeputyGift(s,coinEpoch+1),false);assert.deepEqual(s,once);
});
test('满仓稍后重试；身份不唯一、停用、来宾和其他俱乐部不发放',()=>{
 const s=fixture();s.players[1].pets={items:Array.from({length:petHoldLimit},(_,i)=>newPet('qing','draw',coinEpoch,{id:'old'+i}))};const before=structuredClone(s);assert.equal(grantPetDeputyGift(s,coinEpoch),false);assert.deepEqual(s,before);s.players[1].pets.items.pop();assert.equal(grantPetDeputyGift(s,coinEpoch),true);assert.equal(s.players[1].pets.items.length,petHoldLimit);
 for(const change of [(x:typeof s)=>{x.accounts[2].role='admin'},(x:typeof s)=>{x.accounts[1].role='member'},(x:typeof s)=>{x.players[1].enabled=false},(x:typeof s)=>{x.players[1].guestEventId='guest';x.accounts.splice(1,1)},(x:typeof s)=>{x.settings.ownerAccountId='other'}]){const x=fixture();change(x);const old=structuredClone(x);assert.equal(grantPetDeputyGift(x,coinEpoch),false);assert.deepEqual(x,old)}
 const prior=fixture();const pet=newPet('puni','gift',coinEpoch);prior.players[1].pets={items:[pet]};assert.equal(grantPetDeputyGift(prior,coinEpoch+1),true);assert.equal(prior.players[1].pets.items.length,1);assert.equal(prior.settings.petDeputyGift!.petId,pet.id);
});
test('宗主可以送任何一种灵蛋，副宗主一种也不能送（2026-12-21 宗主）',()=>{
 assert.deepEqual(giftablePets(),[...petKinds]);
 for(const kind of petKinds){
  const s=fixture(),owner=s.accounts[0],deputy=s.accounts[1],target=s.players[2].id;
  assert.ok(isClubOwner(s,owner)&&!isClubOwner(s,deputy)&&deputy.role==='admin');
  assert.throws(()=>petGift(s,deputy,{playerId:target,kind},coinEpoch),/403/,kind+' 副宗主不能送');
  const pet=petGift(s,owner,{playerId:target,kind},coinEpoch);
  assert.equal(pet.kind,kind);assert.equal(pet.source,'gift');assert.ok(s.players[2].pets!.items.some(x=>x.id===pet.id));
 }
 const s=fixture();assert.deepEqual(petView(s,s.accounts[0],undefined,coinEpoch).giftKinds,[...petKinds]);assert.deepEqual(petView(s,s.accounts[1],undefined,coinEpoch).giftKinds,[]);
});
test('谱尼不进任何蛋池；只有宗主能赠送，别人伪造不了，也不能夺走',()=>{
 assert.ok(!petDrawPool.includes('puni'));for(const pool of [petEggOdds,petPokeEggOdds,petKunlunEggOdds])assert.ok(!pool.some(x=>x.kind==='puni'));
 const s=fixture();for(const a of s.accounts.filter(a=>!isClubOwner(s,a)))for(const p of s.players)assert.throws(()=>petGift(s,a,{playerId:p.id,kind:'puni'},coinEpoch),/403/);
 assert.ok(giftablePets().includes('puni'));assert.ok(!petView(s,s.accounts[1],undefined,coinEpoch).giftKinds.includes('puni'),'副宗主看不到赠送清单');
 grantPetDeputyGift(s,coinEpoch);const pet=s.players[1].pets!.items[0];assert.match(ropeBlock(s,s.players[2],s.players[1],pet,coinEpoch)!,/缚灵索玩法已经取消/,'nobody can take it: the 缚灵索 is gone (2026-12-13)');
});
test('谱尼同阶段同级攻防血远高于其他种类，百级仍按递增曲线；旧战报不受影响',()=>{
 assert.ok(battleRulesVersion>=49);
 for(const stage of ['baby','adult','ascend'] as const)for(const level of [1,20,100]){const special=petStats('puni',stage,level);for(const kind of petKinds.filter(k=>k!=='puni')){const normal=petStats(kind,stage,level);for(const key of ['atk','def','hp'] as const)assert.ok(special[key]>=normal[key]*3,`${kind} ${stage} Lv.${level} ${key}`)}}
 const pet=newPet('puni','gift',coinEpoch);pet.affinity=affinityFor(20,'puni');assert.equal(petLevelOf(pet),20);pet.affinity=affinityFor(21,'puni');assert.equal(petLevelOf(pet),21);assert.ok(affinityFor(100,'puni')-affinityFor(99,'puni')>affinityFor(21,'puni')-affinityFor(20,'puni'));
 for(const kind of petKinds.filter(k=>k!=='puni')){const max=petMaxHp(kind,'adult',20),enemyMax=petMaxHp('dragon','adult',20),a={kind,stage:'adult' as const,level:20,hp:max,max},b={kind:'dragon' as const,stage:'adult' as const,level:20,hp:enemyMax,max:enemyMax};assert.deepEqual(fight(a,b,67,23),fight(a,b,67,22))}
});
