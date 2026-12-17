import {test} from 'node:test';
import assert from 'node:assert/strict';
import {coinFixture} from './helpers/automatic-coins-fixture';

// carriedAt 只回答 petPlayCutoff（2026-12-18）以前的时刻，所以用那之前的时间。
const t=Date.UTC(2026,11,16,12);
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

test('喂养候选保持背包和仓库次序，携带时间相同时以后写入的为准',()=>{
 const {h,view}=setup(6);
 h.carry=[{petId:'x0',at:t-5},{petId:'x2',at:t-40},{petId:'x1',at:t-5}];
 h.items[3].source='gift';
 h.items[4].source='support';
 h.items.push(newPet('fire','shop',t-3,{id:'nest',nestAt:t-3}),newPet('fire','shop',t-2,{id:'egg'}));
 h.nest='nest';
 const before=structuredClone(h),v=view();
 assert.deepEqual(v.items.find(x=>x.carried)?.id,'x1');
 assert.deepEqual(v.items[0].foods,['x2','x5','nest','egg']);
 assert.deepEqual(v.items[2].foods,['x0','x5','nest','egg']);
 assert.ok(v.eggs.every(x=>x.foods.length===0));
 assert.deepEqual(h,before);
 h.carry.push({petId:'x0',at:t-1});
 assert.deepEqual(view().items[2].foods,['x1','x5','nest','egg']);
});

test('旧存档优先保留携带、守家和孵化，整理后不丢失记录，无重复迁移',()=>{
 const {h,view}=setup(20);
 h.carry=[{petId:'x18',at:t-100}];h.guards=['x15','x16','x17'];
 h.nest='x19';delete h.items[19].hatchedAt;h.items[19].nestAt=t-100;
 const before=structuredClone(h),v=view();
 assert.deepEqual(h,before);
 assert.equal(v.items.length,6);assert.equal(v.storage.length,14);
 for(const id of ['x15','x16','x17','x18'])assert.ok(v.items.some(x=>x.id===id));
 assert.ok(v.eggs.some(x=>x.id==='x19'&&x.inNest),'孵化中的灵蛋在仓库里接着孵（2026-12-13）');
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
 for(let n=0;n<=109;n++){
  const {h,view,move}=setup(n);
  for(const x of h.items.slice(0,-1))x.storage='stored';
  const before=structuredClone(h),v=view();
  assert.equal(v.items.length,Math.min(n,6));
  assert.equal(v.storage.length,Math.max(0,Math.min(n-6,100)));
  assert.equal(v.waiting.length,Math.max(0,n-106));
  assert.equal(new Set([...v.items,...v.storage,...v.waiting].map(x=>x.id)).size,n);
  assert.throws(()=>move('x0'),/背包要满 6 只才能存入仓库/,'旧页面只发 storeId：说清楚要满 6 只，不报 takeId Required');
  assert.throws(()=>move(undefined,'x6'));
  assert.deepEqual(h,before);
  settlePetSlots(h,clock);assert.deepEqual(view(),v);assert.equal(settlePetSlots(h,clock),false);
 }
});

test('灵蛋只放仓库（2026-12-13）：新蛋进仓库，背包只补破壳的，卖蛋不动背包',()=>{
 const {s,a,h,view}=setup(5);
 const egg=newPet('fire','shop',t,{price:50});receivePet(h,egg,clock);
 assert.equal(bagPets(h).length,5,'背包有空位，灵蛋也不进背包');assert.deepEqual(view().storage.map(x=>x.id),[egg.id]);assert.deepEqual(view().eggs.map(x=>x.id),[egg.id]);
 const six=newPet('water','shop',t,{hatchedAt:t}),seven=newPet('fire','shop',t,{hatchedAt:t});
 receivePet(h,six,clock);receivePet(h,seven,clock);
 assert.ok(bagPets(h).includes(six),'第六只破壳的进背包');assert.deepEqual(view().storage.map(x=>x.id),[egg.id,seven.id]);
 petEggSell(s,a,{petId:egg.id,requestId:crypto.randomUUID()},t+10);
 assert.deepEqual(view().storage.map(x=>x.id),[seven.id]);assert.equal(view().items.length,6);
 removePet(h,six,clock);assert.ok(bagPets(h).includes(seven),'破壳的从仓库补位');assert.equal(view().storage.length,0);
});

test('容量 6 加 100，满时原子互换，奖励排队，腾位后按顺序补入',()=>{
 const {s,h,view,move}=setup(6);
 for(let i=0;i<100;i++)petGift(s,s.accounts[0],{playerId:'p1',kind:'fire'},t);
 assert.equal(h.nest,h.items[6].id,'仓库里的第一颗蛋直接进孵化巢');
 const v=view();assert.equal(v.items.length,6);assert.equal(v.storage.length,100);
 const egg=v.storage[1].id;
 const before=structuredClone(h);
 assert.throws(()=>petGift(s,s.accounts[0],{playerId:'p1',kind:'fire'},t),/最多放 106/);
 assert.throws(()=>move(undefined,egg));
 assert.throws(()=>move('x0'));
 assert.throws(()=>move('x0','wrong'),/位置已变/);assert.deepEqual(h,before);
 assert.throws(()=>move('x0',egg),/灵蛋只能放在仓库/);assert.deepEqual(h,before);
 h.items.find(x=>x.id===egg)!.hatchedAt=t;
 move('x0',egg);assert.throws(()=>move('x0',egg),/位置已变/);
 assert.equal(view().items.some(x=>x.id===egg),true);
 assert.equal(view().storage.some(x=>x.id==='x0'),true);
 const prize=newPet('baize','raid',t);receivePet(h,prize,clock);
 assert.equal(view().waiting[0].id,prize.id);assert.equal(view().storage.length,100);
 removePet(h,h.items[0],clock);assert.equal(prize.storage,'stored');assert.equal(view().waiting.length,0);
 assert.equal(h.items.length,106);assert.equal(new Set(h.items.map(x=>x.id)).size,106);
});

test('灵蛋在仓库里孵：互换不打断孵化，灵蛋换不进背包，战斗中与跨账号请求均不能移动',()=>{
 const {s,a,h,move}=setup(8);
 const egg=h.items[0];delete egg.hatchedAt;settlePetSlots(h,clock);
 assert.equal(egg.storage,'stored','没破壳的在仓库');
 petNest(s,a,{petId:egg.id},t-80);assert.equal(h.nest,egg.id);
 assert.throws(()=>move('x1',egg.id),/灵蛋只能放在仓库/);
 move('x1','x7');assert.equal(h.nest,egg.id,'互换不影响孵化巢');assert.equal(egg.nestAt,t-80);
 assert.throws(()=>petStorage(s,s.accounts[2],{storeId:'x2',takeId:'x1'},t),/位置已变/);
 h.items[2].raidUntil=t+50;
 assert.throws(()=>move('x2','x1'),/正在出战/);
 h.items[2].battleUntil=t+80;delete h.items[2].raidUntil;
 assert.throws(()=>move('x2','x1'),/正在出战/);
 s.settings.petDuels=[{id:'d',from:'p1',to:'p2',status:'accepted',at:t,size:1}];
 assert.throws(()=>move('x3','x1'),/约战/);assert.deepEqual(petSlots(h).stored,[egg,h.items[1]]);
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
 treasureGrant(s,owner,{currency:'pet',playerId:a.playerId,amount:100,reason:'测试',requestId:crypto.randomUUID()},t);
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
