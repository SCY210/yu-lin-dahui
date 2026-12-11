import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState} from '../lib/domain/types';
import {clubOwnerId,hasOwnerPermissions,isClubOwner} from '../lib/domain/ownership';
import {grantPetDeputyGift} from '../lib/domain/pet-deputy-gift';
import {giftablePets,petGift,petView,newPet} from '../lib/domain/pets';
import {petKinds,petDrawPool,petEggOdds,petPokeEggOdds,petKunlunEggOdds,petHoldLimit,petLevelOf,affinityFor} from '../lib/domain/pet-catalog';
import {petStats,petMaxHp,fight,battleRulesVersion} from '../lib/domain/pet-battle-rules';
import {ropeBlock} from '../lib/domain/pet-capture';
import {coinFixture,coinEpoch} from './helpers/automatic-coins-fixture';

function fixture(){const s=coinFixture(),id=clubOwnerId(emptyState());s.settings.ownerAccountId=id;s.accounts[0].id=id;s.accounts[1].role='admin';return s}
test('权限只认服务端角色，撤权立即生效，身份标签不变，数组插删不留下过期索引',()=>{
 const s=fixture(),deputy=s.accounts[1];assert.equal(isClubOwner(s,deputy),false);assert.equal(hasOwnerPermissions(s,deputy),true);
 assert.equal(hasOwnerPermissions(s,{id:s.accounts[2].id,role:'admin'} as never),false);assert.equal(hasOwnerPermissions(s,{id:'missing',role:'admin'} as never),false);
 deputy.role='member';assert.equal(hasOwnerPermissions(s,{...deputy,role:'admin'} as never),false);
 deputy.role='admin';assert.equal(hasOwnerPermissions(s,deputy),true);s.accounts.splice(0,1);assert.equal(hasOwnerPermissions(s,deputy),true);
 s.accounts.splice(0,1);assert.equal(hasOwnerPermissions(s,deputy),false);s.accounts.push(deputy);assert.equal(hasOwnerPermissions(s,deputy),true);
});
test('谱尼只发给唯一副宗主一次，保留原巢位、旧赠蛋回执、羽币和其他球友',()=>{
 const s=fixture();petGift(s,s.accounts[0],{playerId:s.players[1].id,kind:'fairy'},coinEpoch-1);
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
test('谱尼不进任何蛋池或普通赠予列表，不能伪造发放给别人，也不能夺走',()=>{
 assert.ok(!petDrawPool.includes('puni'));for(const pool of [petEggOdds,petPokeEggOdds,petKunlunEggOdds])assert.ok(!pool.some(x=>x.kind==='puni'));
 const s=fixture();for(const a of s.accounts)for(const p of s.players)assert.throws(()=>petGift(s,a,{playerId:p.id,kind:'puni'},coinEpoch));
 assert.ok(!giftablePets(undefined).includes('puni'));assert.ok(!petView(s,s.accounts[1],undefined,coinEpoch).giftKinds.includes('puni'));
 grantPetDeputyGift(s,coinEpoch);const pet=s.players[1].pets!.items[0];assert.match(ropeBlock(s,s.players[2],s.players[1],pet,coinEpoch)!,/赠予/);
});
test('谱尼同阶段同级攻防血远高于其他种类，百级仍按递增曲线；旧战报不受影响',()=>{
 assert.equal(battleRulesVersion,22);
 for(const stage of ['baby','adult','ascend'] as const)for(const level of [1,20,100]){const special=petStats('puni',stage,level);for(const kind of petKinds.filter(k=>k!=='puni')){const normal=petStats(kind,stage,level);for(const key of ['atk','def','hp'] as const)assert.ok(special[key]>=normal[key]*3,`${kind} ${stage} Lv.${level} ${key}`)}}
 const pet=newPet('puni','gift',coinEpoch);pet.affinity=affinityFor(20,'puni');assert.equal(petLevelOf(pet),20);pet.affinity=affinityFor(21,'puni');assert.equal(petLevelOf(pet),21);assert.ok(affinityFor(100,'puni')-affinityFor(99,'puni')>affinityFor(21,'puni')-affinityFor(20,'puni'));
 for(const kind of petKinds.filter(k=>k!=='puni')){const max=petMaxHp(kind,'adult',20),enemyMax=petMaxHp('dragon','adult',20),a={kind,stage:'adult' as const,level:20,hp:max,max},b={kind:'dragon' as const,stage:'adult' as const,level:20,hp:enemyMax,max:enemyMax};assert.deepEqual(fight(a,b,67,22),fight(a,b,67,21))}
});
