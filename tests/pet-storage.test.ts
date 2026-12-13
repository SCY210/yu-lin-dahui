import {test} from 'node:test';
import assert from 'node:assert/strict';
import {coinFixture,coinEpoch as t} from './helpers/automatic-coins-fixture';
import {newPet,petView,petStorage,petCarry,carriedOwnPet,autoCarry,petNest,petGift,petCare,holding} from '../lib/domain/pets';
import {receivePet,removePet,settlePetSlots,petSlots,bagPets} from '../lib/domain/pet-storage';
import {carriedAt} from '../lib/domain/pet-buffs';
import {duelRoster} from '../lib/domain/pet-duel';
import {petGuards,teamGuards} from '../lib/domain/pet-battle';

function setup(n=7){
 const s=coinFixture(),a=s.accounts[1],p=s.players[1],h=holding(p);
 h.items=Array.from({length:n},(_,i)=>newPet('fire','shop',t-5000,{id:'x'+i,hatchedAt:t-4000,name:'火'+i,affinity:i*100}));
 const view=()=>petView(s,a,[],t);
 const move=(storeId?:string,takeId?:string)=>petStorage(s,a,{storeId,takeId},t);
 return {s,a,p,h,view,move};
}

test('旧存档优先保留携带、守家和孵化，整理后不丢失记录，无重复迁移',()=>{
 const {h,view}=setup(20);
 h.carry=[{petId:'x18',at:t-100}];h.guards=['x15','x16','x17'];
 h.nest='x19';delete h.items[19].hatchedAt;h.items[19].nestAt=t-100;
 const before=structuredClone(h),v=view();
 assert.deepEqual(h,before);
 assert.equal(v.items.length,6);assert.equal(v.storage.length,14);
 for(const id of ['x15','x16','x17','x18','x19'])assert.ok(v.items.some(x=>x.id===id));
 assert.equal(settlePetSlots(h),true);assert.equal(settlePetSlots(h),false);
 assert.deepEqual(view(),v);
 const after=structuredClone(h);
 for(const pet of after.items)delete pet.storage;
 assert.deepEqual(after,before);
});

test('仓库不参与斗法、守家、约战、照顾或自动携带，取回恢复资格',()=>{
 const {s,a,p,h,move}=setup();settlePetSlots(h);
 assert.throws(()=>petGuards(s,a,{petIds:['x6']}),/取回背包/);
 assert.throws(()=>petCarry(s,a,{petId:'x6'},t),/取回背包/);
 assert.throws(()=>petCare(s,a,{petId:'x6',tap:1},t),/取回背包/);
 autoCarry(s,t-20);assert.equal(carriedOwnPet(h,t)?.id,'x5');
 petGuards(s,a,{petIds:['x5','x3']});
 move('x5','x6');
 assert.deepEqual(h.guards,['x3']);
 assert.equal(carriedAt(h,t-1)?.pet.id,'x5');assert.equal(carriedAt(h,t)?.pet.id,'x6');
 assert.equal(duelRoster(s,p,t,[]).some(x=>x.petId==='x5'),false);
 assert.equal(teamGuards(s,p,[],t).some(x=>x.pet.id==='x5'),false);
 assert.equal(duelRoster(s,p,t,[]).some(x=>x.petId==='x6'),true);
 assert.equal(h.items[5].affinity,500);
});

test('最后一只入库后结束携带，历史加成保留，取回后重新计时',()=>{
 const {s,h,move}=setup(1);
 h.carry=[{petId:'x0',at:t-10}];move('x0');
 assert.equal(autoCarry(s,t+1),false);
 assert.equal(carriedAt(h,t-1)?.pet.id,'x0');assert.equal(carriedAt(h,t),undefined);
 assert.equal(carriedOwnPet(h,t),undefined);assert.equal(bagPets(h).length,0);
 petStorage(s,s.accounts[1],{takeId:'x0'},t+10);
 assert.equal(carriedAt(h,t+5),undefined);assert.equal(carriedAt(h,t+10)?.pet.id,'x0');
});

test('容量 6 加 20，满时原子互换，奖励排队，腾位后按顺序补入',()=>{
 const {s,h,view,move}=setup(6);
 for(let i=0;i<20;i++)petGift(s,s.accounts[0],{playerId:'p1',kind:'fire'},t);
 assert.equal(h.nest,undefined);
 const v=view();assert.equal(v.items.length,6);assert.equal(v.storage.length,20);
 const egg=v.storage[0].id;
 const before=structuredClone(h);
 assert.throws(()=>petGift(s,s.accounts[0],{playerId:'p1',kind:'fire'},t),/最多放 26/);
 assert.throws(()=>move(undefined,egg),/背包已满/);
 assert.throws(()=>move('x0'),/仓库已满/);
 assert.throws(()=>move('x0','wrong'),/位置已变/);assert.deepEqual(h,before);
 move('x0',egg);assert.throws(()=>move('x0',egg),/位置已变/);
 assert.equal(view().items.some(x=>x.id===egg),true);
 assert.equal(view().storage.some(x=>x.id==='x0'),true);
 const prize=newPet('baize','raid',t);receivePet(h,prize);
 assert.equal(view().waiting[0].id,prize.id);assert.equal(view().storage.length,20);
 removePet(h,h.items[0]);assert.equal(prize.storage,'stored');assert.equal(view().waiting.length,0);
 assert.equal(h.items.length,26);assert.equal(new Set(h.items.map(x=>x.id)).size,26);
});

test('入库保留孵化时间段，战斗中与跨账号请求均不能移动',()=>{
 const {s,a,h,move}=setup(2);
 const egg=h.items[0];delete egg.hatchedAt;petNest(s,a,{petId:egg.id},t-80);
 move(egg.id);assert.equal(h.nest,undefined);assert.deepEqual(egg.nestSpans,[[t-80,t]]);
 assert.throws(()=>petNest(s,a,{petId:egg.id},t),/取回背包/);
 assert.throws(()=>petStorage(s,s.accounts[2],{takeId:egg.id},t),/位置已变/);
 h.items[1].raidUntil=t+50;
 assert.throws(()=>move('x1',egg.id),/正在出战/);
 h.items[1].battleUntil=t+80;delete h.items[1].raidUntil;
 assert.throws(()=>move('x1'),/正在出战/);
 s.settings.petDuels=[{id:'d',from:'p1',to:'p2',status:'accepted',at:t,size:1}];
 assert.throws(()=>move(undefined,egg.id),/约战/);assert.deepEqual(petSlots(h).stored,[egg]);
});
