import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState} from '../lib/domain/types';
import {clubOwnerId} from '../lib/domain/ownership';
import {grantHostRaidTeam,hostRaidTeam,hostTeamArts,hostTeamBanned,hostTeamLevel,hostTeamLoadout} from '../lib/domain/pet-host-raid-team';
import {newPet} from '../lib/domain/pets';
import {petSlots} from '../lib/domain/pet-storage';
import {petLevelOf,affinityFor} from '../lib/domain/pet-catalog';
import {fightStage} from '../lib/domain/pet-health';
import {artsFor,movesOf,skillMaxLevel} from '../lib/domain/pet-battle-rules';
import {fightLearning} from '../lib/domain/pet-skills';
import {coinFixture,coinEpoch} from './helpers/automatic-coins-fixture';

// 宗主的首领战神队（2026-12-15 用户：给宗主配一个打 boss 神队，直接加进宗主背包里面）
function fixture(){
 const s=coinFixture(),id=clubOwnerId(emptyState());s.settings.ownerAccountId=id;s.accounts[0].id=id;
 const old=[...Array(6)].map(()=>newPet('qing','draw',coinEpoch-9e8,{hatchedAt:coinEpoch-8e8,affinity:affinityFor(30,'qing')}));
 const stored=[0,1].map(()=>newPet('fire','draw',coinEpoch-9e8,{hatchedAt:coinEpoch-8e8,storage:'stored'}));
 s.players[0].pets={items:[...old,...stored]};
 return {s,old,stored};
}
test('宗主的神队只发一次：六只小澜，化形 25 级，技能和玄冰封、断流斩全满并带上换进背包，原来的灵宠一只不少，没有宝可梦灵蛋和限定的',()=>{
 const {s,old,stored}=fixture(),h=s.players[0].pets!;
 assert.equal(grantHostRaidTeam(s,coinEpoch),true);
 const {bag,stored:inStore}=petSlots(h);
 assert.deepEqual(bag.map(x=>x.kind).sort(),Array(6).fill('water'),'背包是神队');
 assert.ok(!h.items.some(x=>x.kind!=='qing'&&x.kind!=='fire'&&hostTeamBanned(x.kind)),'没有宝可梦灵蛋和限定的');
 for(const x of bag){assert.equal(fightStage(x),'ascend');assert.equal(petLevelOf(x),hostTeamLevel);assert.equal(hostTeamLevel,25);assert.equal(x.source,'gift');
  for(const m of movesOf({kind:x.kind,stage:'ascend'}))assert.equal(x.skills?.[m.id],skillMaxLevel,'技能全满');
  for(const a of hostTeamArts){assert.ok(artsFor(x.kind).includes(a),'能学');assert.equal(x.skills?.[a],skillMaxLevel,'秘术全满')}
  const f=fightLearning(x,'ascend');assert.deepEqual(f.arts,[...hostTeamArts],'两个秘术都带进斗法');
  assert.deepEqual(movesOf({kind:x.kind,stage:'ascend',...f}).map(m=>m.id).sort(),[...hostTeamLoadout].sort(),'携带技能')}
 for(const x of [...old,...stored])assert.ok(h.items.includes(x)&&inStore.includes(x),'原来的灵宠都在仓库');
 assert.equal(h.items.length,old.length+stored.length+hostRaidTeam.length);
 assert.equal(s.settings.hostRaidTeam!.petIds.length,6);assert.equal(s.settings.hostRaidTeam!.version,'host-raid-v5');
 assert.ok(s.audits.some(a=>a.action==='petGift'&&/神队/.test(a.reason)));
 const again=structuredClone(s);assert.equal(grantHostRaidTeam(s,coinEpoch+1),false);assert.deepEqual(s,again,'不会再发');
 for(const p of s.players.slice(1))assert.ok(!p.pets?.items.some(x=>x.source==='gift'),'别人没有');
});
test('不是这个俱乐部原来的宗主就不发',()=>{
 const s=coinFixture();s.settings.ownerAccountId='someone-else';
 const before=structuredClone(s);assert.equal(grantHostRaidTeam(s,coinEpoch),false);assert.deepEqual(s,before);
});
test('旧版发过阿尔宙斯：收回那几只再发这一版，正在出战的等打完再换',()=>{
 const {s,old}=fixture(),h=s.players[0].pets!,owner=s.accounts[0].id;
 const v1=[...Array(6)].map(()=>newPet('arceus','gift',coinEpoch-1000,{giftedBy:owner,hatchedAt:coinEpoch-1000,grownAt:coinEpoch-1000,ascendedAt:coinEpoch-1000,affinity:affinityFor(100,'arceus'),curve:3}));
 h.items.push(...v1);s.settings.hostRaidTeam={version:'host-raid-v1',at:coinEpoch-1000,playerId:s.players[0].id,petIds:v1.map(x=>x.id)};
 v1[0].raidUntil=coinEpoch+5000;
 const busy=structuredClone(s);assert.equal(grantHostRaidTeam(s,coinEpoch),false);assert.deepEqual(s,busy,'正在出战：先不动');
 assert.equal(grantHostRaidTeam(s,coinEpoch+6000),true);
 assert.ok(!h.items.some(x=>x.kind==='arceus'),'阿尔宙斯收回了');
 assert.deepEqual(petSlots(h).bag.map(x=>x.kind).sort(),Array(6).fill('water'));
 for(const x of old)assert.ok(h.items.includes(x),'原来的灵宠还在');
 assert.ok(s.audits.some(a=>/收回旧版的 6 只/.test(a.reason)));
 assert.equal(grantHostRaidTeam(s,coinEpoch+7000),false);
});
