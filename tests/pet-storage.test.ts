import {test} from 'node:test';
import assert from 'node:assert/strict';
import {coinFixture,coinEpoch as t} from './helpers/automatic-coins-fixture';
import {newPet,petView,petStorage,petCarry,carriedOwnPet,autoCarry,petEggSell,petNest,petGift,petCare,holding} from '../lib/domain/pets';
import {receivePet,removePet,settlePetSlots,petSlots,bagPets} from '../lib/domain/pet-storage';
import {carriedAt} from '../lib/domain/pet-buffs';
import {duelRoster} from '../lib/domain/pet-duel';
import {petOwnerBoost} from '../lib/domain/pets';
import {treasureGrant} from '../lib/domain/treasure-shop';
import {petBuff,petReviveAll,petRevivePlayer,petPotion,petHp,isWounded,petGuards,teamGuards} from '../lib/domain/pet-battle';

const clock={now:t,rate:1,games:()=>[]};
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
 assert.equal(settlePetSlots(h,clock),true);assert.equal(settlePetSlots(h,clock),false);
 assert.deepEqual(view(),v);
 const after=structuredClone(h);
 for(const pet of after.items)delete pet.storage;
 assert.deepEqual(after,before);
});

test('仓库不参与斗法、守家、约战、照顾或自动携带，取回恢复资格',()=>{
 const {s,a,p,h,move}=setup();settlePetSlots(h,clock);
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

test('背包优先放满六只，旧存档的空位自动补齐，仓库与待安置容量保持独立',()=>{
 for(let n=0;n<=29;n++){
  const {h,view,move}=setup(n);
  for(const x of h.items.slice(0,-1))x.storage='stored';
  const before=structuredClone(h),v=view();
  assert.equal(v.items.length,Math.min(n,6));
  assert.equal(v.storage.length,Math.max(0,Math.min(n-6,20)));
  assert.equal(v.waiting.length,Math.max(0,n-26));
  assert.equal(new Set([...v.items,...v.storage,...v.waiting].map(x=>x.id)).size,n);
  assert.throws(()=>move('x0'),/背包要满 6 只才能存入仓库/,'旧页面只发 storeId：说清楚要满 6 只，不报 takeId Required');
  assert.throws(()=>move(undefined,'x6'));
  assert.deepEqual(h,before);
  settlePetSlots(h,clock);assert.deepEqual(view(),v);assert.equal(settlePetSlots(h,clock),false);
 }
});

test('第七只才进仓库，卖蛋后由仓库第一只补位，直到所有灵宠都在背包',()=>{
 const {s,a,h,view}=setup(5);
 const egg=newPet('fire','shop',t,{price:50});receivePet(h,egg,clock);
 assert.equal(bagPets(h).length,6);assert.equal(view().storage.length,0);
 const first=newPet('water','shop',t),second=newPet('fire','shop',t);
 receivePet(h,first,clock);receivePet(h,second,clock);
 assert.deepEqual(view().storage.map(x=>x.id),[first.id,second.id]);
 petEggSell(s,a,{petId:egg.id,requestId:crypto.randomUUID()},t+10);
 assert.ok(bagPets(h).includes(first));assert.deepEqual(view().storage.map(x=>x.id),[second.id]);
 removePet(h,first,clock);assert.ok(bagPets(h).includes(second));assert.equal(view().storage.length,0);
 removePet(h,second,clock);assert.equal(view().items.length,5);assert.equal(view().storage.length,0);
});

test('容量 6 加 20，满时原子互换，奖励排队，腾位后按顺序补入',()=>{
 const {s,h,view,move}=setup(6);
 for(let i=0;i<20;i++)petGift(s,s.accounts[0],{playerId:'p1',kind:'fire'},t);
 assert.equal(h.nest,undefined);
 const v=view();assert.equal(v.items.length,6);assert.equal(v.storage.length,20);
 const egg=v.storage[0].id;
 const before=structuredClone(h);
 assert.throws(()=>petGift(s,s.accounts[0],{playerId:'p1',kind:'fire'},t),/最多放 26/);
 assert.throws(()=>move(undefined,egg));
 assert.throws(()=>move('x0'));
 assert.throws(()=>move('x0','wrong'),/位置已变/);assert.deepEqual(h,before);
 move('x0',egg);assert.throws(()=>move('x0',egg),/位置已变/);
 assert.equal(view().items.some(x=>x.id===egg),true);
 assert.equal(view().storage.some(x=>x.id==='x0'),true);
 const prize=newPet('baize','raid',t);receivePet(h,prize,clock);
 assert.equal(view().waiting[0].id,prize.id);assert.equal(view().storage.length,20);
 removePet(h,h.items[0],clock);assert.equal(prize.storage,'stored');assert.equal(view().waiting.length,0);
 assert.equal(h.items.length,26);assert.equal(new Set(h.items.map(x=>x.id)).size,26);
});

test('入库保留孵化时间段，战斗中与跨账号请求均不能移动',()=>{
 const {s,a,h,move}=setup(7);settlePetSlots(h,clock);
 const egg=h.items[0];delete egg.hatchedAt;petNest(s,a,{petId:egg.id},t-80);
 move(egg.id,'x6');assert.equal(h.nest,undefined);assert.deepEqual(egg.nestSpans,[[t-80,t]]);
 assert.throws(()=>petNest(s,a,{petId:egg.id},t),/取回背包/);
 assert.throws(()=>petStorage(s,s.accounts[2],{storeId:'x1',takeId:egg.id},t),/位置已变/);
 h.items[1].raidUntil=t+50;
 assert.throws(()=>move('x1',egg.id),/正在出战/);
 h.items[1].battleUntil=t+80;delete h.items[1].raidUntil;
 assert.throws(()=>move('x1',egg.id),/正在出战/);
 s.settings.petDuels=[{id:'d',from:'p1',to:'p2',status:'accepted',at:t,size:1}];
 assert.throws(()=>move('x2',egg.id),/约战/);assert.deepEqual(petSlots(h).stored,[egg]);
});

test('入库保留已恢复的气血，离线和回元丹不补算，换回后才继续回血',()=>{
 const {s,a,h,move}=setup(),pet=h.items[0];
 pet.fight={hp:1,at:t-5*60000};
 const before=petHp(pet,h,[],t,1);assert.ok(before.hp>1);
 move('x0','x6');
 const later=t+86400000;
 h.buffs={regen:[{from:t,until:later+600000}]};
 assert.deepEqual(petHp(pet,h,[],later,6),before);
 assert.deepEqual(petView(s,a,[],later).storage[0].health,before);
 petStorage(s,a,{storeId:'x6',takeId:'x0'},later);
 assert.deepEqual(petHp(pet,h,[],later,1),before);
 assert.equal(petHp(pet,h,[],later+180000,1).hp,Math.floor(before.hp+before.max*.1));
});

test('重伤进仓不会自然解除，回元丹和宗主治疗只管背包，自动补位后重新计算重伤时间',()=>{
 const {s,a,h,move}=setup(),pet=h.items[0],owner=s.accounts[0];
 pet.fight={hp:0,at:t};pet.wounds=[{at:t,heals:t+900000}];
 move('x0','x6');
 const later=t+7200000;
 treasureGrant(s,owner,{playerId:a.playerId,amount:100,reason:'测试',requestId:crypto.randomUUID()},t);
 petBuff(s,a,{kind:'regen',expectedPrice:20,requestId:crypto.randomUUID()},later-60000);
 assert.equal(pet.wounds[0].heals,undefined);
 assert.throws(()=>petPotion(s,a,{petId:'x0',kind:'heal',useHeld:true,requestId:crypto.randomUUID()},later),/取回背包/);
 assert.equal(petReviveAll(s,owner,{},later).pets,6);
 assert.equal(petRevivePlayer(s,owner,{playerId:a.playerId},later).pets,6);
 assert.equal(petHp(pet,h,[],later,1).hp,0);assert.ok(isWounded(pet,petHp(pet,h,[],later,1)));
 removePet(h,h.items[1],{...clock,now:later});
 assert.deepEqual(pet.fight,{hp:0,at:later});
 const heals=Number(pet.wounds[0].heals);
 assert.ok(heals>later&&heals<later+900000);
 assert.ok(isWounded(pet,petHp(pet,h,[],heals-1,1)));
 assert.ok(!isWounded(pet,petHp(pet,h,[],heals,1)));
});

test('旧仓库只冻结一次，升阶不重置仓库气血，换入后才恢复',()=>{
 const {s,a,h}=setup(),pet=h.items[6];
 pet.storage='stored';pet.fight={hp:4,at:t-60000};
 const hp=petHp(pet,h,[],t,1).hp;
 assert.equal(settlePetSlots(h,clock),true);
 assert.equal(settlePetSlots(h,{...clock,now:t+3600000}),false);
 petOwnerBoost(s,s.accounts[0],{playerId:a.playerId,petId:pet.id,stage:'adult'},t+3600000);
 assert.equal(petHp(pet,h,[],t+7200000,1).hp,hp);
 petStorage(s,a,{storeId:'x0',takeId:pet.id},t+7200000);
 assert.equal(petHp(pet,h,[],t+7200000,1).hp,hp);
});
