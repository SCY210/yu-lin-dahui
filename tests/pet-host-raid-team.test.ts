import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState} from '../lib/domain/types';
import {clubOwnerId} from '../lib/domain/ownership';
import {grantHostRaidTeam,hostRaidTeam} from '../lib/domain/pet-host-raid-team';
import {newPet} from '../lib/domain/pets';
import {petSlots} from '../lib/domain/pet-storage';
import {petLevelOf,affinityFor} from '../lib/domain/pet-catalog';
import {fightStage} from '../lib/domain/pet-health';
import {coinFixture,coinEpoch} from './helpers/automatic-coins-fixture';

// 宗主的首领战神队（2026-12-15 用户：给宗主配一个打 boss 神队，直接加进宗主背包里面）
function fixture(){
 const s=coinFixture(),id=clubOwnerId(emptyState());s.settings.ownerAccountId=id;s.accounts[0].id=id;
 const old=[...Array(6)].map(()=>newPet('qing','draw',coinEpoch-9e8,{hatchedAt:coinEpoch-8e8,affinity:affinityFor(30,'qing')}));
 const stored=[0,1].map(()=>newPet('fire','draw',coinEpoch-9e8,{hatchedAt:coinEpoch-8e8,storage:'stored'}));
 s.players[0].pets={items:[...old,...stored]};
 return {s,old,stored};
}
test('宗主的神队只发一次：六只化形 100 级阿尔宙斯换进背包，猰貐在仓库，原来的灵宠一只不少',()=>{
 const {s,old,stored}=fixture(),h=s.players[0].pets!;
 assert.equal(grantHostRaidTeam(s,coinEpoch),true);
 const {bag,stored:inStore}=petSlots(h);
 assert.deepEqual(bag.map(x=>x.kind),Array(6).fill('arceus'),'背包是六只阿尔宙斯');
 for(const x of bag){assert.equal(fightStage(x),'ascend');assert.equal(petLevelOf(x),100);assert.equal(x.source,'gift')}
 assert.ok(inStore.some(x=>x.kind==='yayu'),'猰貐在仓库');
 for(const x of [...old,...stored])assert.ok(h.items.includes(x)&&inStore.includes(x),'原来的灵宠都在仓库');
 assert.equal(h.items.length,old.length+stored.length+hostRaidTeam.length);
 assert.deepEqual(s.settings.hostRaidTeam!.petIds.length,7);
 assert.ok(s.audits.some(a=>a.action==='petGift'&&/神队/.test(a.reason)));
 const again=structuredClone(s);assert.equal(grantHostRaidTeam(s,coinEpoch+1),false);assert.deepEqual(s,again,'不会再发');
 for(const p of s.players.slice(1))assert.ok(!p.pets?.items.some(x=>x.kind==='arceus'),'别人没有');
});
test('不是这个俱乐部原来的宗主就不发',()=>{
 const s=coinFixture();s.settings.ownerAccountId='someone-else';
 const before=structuredClone(s);assert.equal(grantHostRaidTeam(s,coinEpoch),false);assert.deepEqual(s,before);
});
