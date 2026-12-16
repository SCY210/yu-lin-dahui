import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,type State} from '../lib/domain/types';
import {petCoinBalance,treasureGrant} from '../lib/domain/treasure-shop';
import type {PetRecord} from '../lib/domain/pets';
import {buffUntil,msToReach,battleBuffs} from '../lib/domain/pet-battle-rules';
import {hpRate,petBuff,petHp,petBattleView,petPotionPrice,raidBuffOn,buffsOf} from '../lib/domain/pet-battle';
import {realmLedger} from '../lib/domain/realm-rating';

const t0=Date.parse('2026-12-12T08:00:00Z'),hour=3600000,min=60000,day=24*hour;
function fixture(){
 const s=emptyState();
 for(const id of ['A','B']){s.players.push({id,name:id,ownerId:id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''});s.accounts.push({id,email:'',role:id==='A'?'admin':'member',playerId:id})}
 s.settings.ownerAccountId='A';
 const pet:PetRecord={id:'B-qing',kind:'qing',at:t0-30*day,source:'draw',affinity:0,hatchedAt:t0-20*day};
 s.players[1].pets={items:[pet]};
 treasureGrant(s,s.accounts[0],{currency:'pet',playerId:'B',amount:100,reason:'测试',requestId:crypto.randomUUID()},t0-hour);
 return {s,pet,b:s.accounts[1]};
}
const buy=(s:State,kind:'raid'|'regen',at:number,expectedPrice:number=battleBuffs[kind].price,requestId=crypto.randomUUID())=>petBuff(s,s.accounts[1],{kind,expectedPrice,requestId},at);

test('伏魔丹 30、回元丹 20 羽币：买下当场服，1 小时；再服往后接；同一请求只扣一次；最多攒 24 小时',()=>{
 const {s}=fixture();const id=crypto.randomUUID();
 assert.deepEqual([buffsOf(s).raid.price,buffsOf(s).regen.price],[30,20]);
 buy(s,'raid',t0,30,id);buy(s,'raid',t0,30,id);
 assert.equal(petCoinBalance(s,'B'),70,'one charge per request');
 const h=s.players[1].pets!;assert.ok(raidBuffOn(h,t0));assert.ok(raidBuffOn(h,t0+hour-1));assert.ok(!raidBuffOn(h,t0+hour));
 buy(s,'raid',t0+30*min);assert.equal(buffUntil(h.buffs!.raid,t0+30*min),t0+2*hour,'a second one follows on');assert.equal(petCoinBalance(s,'B'),40);
 assert.throws(()=>buy(s,'regen',t0,5),/价格已更新/);
 h.buffs!.raid=[{from:t0,until:t0+24*hour}];assert.throws(()=>buy(s,'raid',t0),/最多攒 24 小时/);
 const v=petBattleView(s,s.accounts[1],realmLedger(s,t0),t0);assert.equal(v.buffsOn.raid,t0+24*hour);assert.equal(v.buffsOn.regen,null);
 s.players[1].pets!.buffs={};treasureGrant(s,s.accounts[0],{currency:'pet',playerId:'B',amount:-petCoinBalance(s,'B')+10,reason:'测试',requestId:crypto.randomUUID()},t0);
 assert.throws(()=>buy(s,'regen',t0),/灵兽币不足/);
});

test('回元丹：1 小时里气血随时间回得快一倍，之前和之后照旧；重伤也好得早；回满时间跟着算',()=>{
 const {s,pet}=fixture(),h=s.players[1].pets!,rate=hpRate(s),max=petHp(pet,h,[],t0,rate).max;
 pet.fight={hp:0,at:t0};pet.wounds=[{at:t0,heals:t0+day}];
 const at=(t:number)=>petHp(pet,h,[],t,rate).hp,plain=(ms:number)=>Math.min(max,Math.floor(max*rate*ms/hour));
 assert.equal(at(t0+10*min),plain(10*min));
 buy(s,'regen',t0+10*min);
 assert.equal(at(t0+10*min),plain(10*min),'nothing jumps when it is taken');
 assert.equal(at(t0+20*min),plain(30*min),'ten minutes count as twenty');
 assert.equal(at(t0+70*min),Math.min(max,plain(130*min)),'to the end of the hour');
 assert.ok(pet.wounds[0].heals!<t0+day,'重伤 is well again sooner');
 // the 回满 time on the panel counts the faster hour
 assert.equal(msToReach(0,100,100,1,0,[{from:0,until:30*min}]),30*min,'an hour of 气血 in half an hour');
 assert.equal(msToReach(0,100,100,1,0,[{from:10*min,until:20*min}]),50*min);
 assert.equal(msToReach(0,100,100,1,0),hour);
});

test('宗主可以改伏魔丹、回元丹的价格；旧页面不带这两项照旧能改别的',()=>{
 const {s}=fixture();
 petPotionPrice(s,s.accounts[0],{heal:20,revive:40,raidBuff:50,regenBuff:15},t0);
 assert.deepEqual([buffsOf(s).raid.price,buffsOf(s).regen.price],[50,15]);
 petPotionPrice(s,s.accounts[0],{heal:25,revive:40},t0);
 assert.deepEqual([buffsOf(s).raid.price,buffsOf(s).regen.price],[50,15],'kept when not sent');
 assert.throws(()=>petPotionPrice(s,s.accounts[1],{heal:20,revive:40,raidBuff:1},t0),/403/);
});

test('时效丹能买来存，储物戒单独计数，存入不启动，服用不重复扣款',()=>{
 for(const kind of ['regen','raid'] as const){
  const {s,b}=fixture(),h=s.players[1].pets!,price=battleBuffs[kind].price;
  const stock={kind,store:true,expectedPrice:price,requestId:crypto.randomUUID()};
  petBuff(s,b,stock,t0);petBuff(s,b,stock,t0);
  assert.equal(h.potions?.[kind],1);assert.equal(buffUntil(h.buffs?.[kind],t0),0);
  assert.equal(petCoinBalance(s,'B'),100-price);
  const own=petBattleView(s,b,realmLedger(s,t0),t0);assert.equal(own.buffsHeld[kind],1);
  const take={kind,useHeld:true,requestId:crypto.randomUUID()};
  petBuff(s,b,take,t0+day);petBuff(s,b,take,t0+day+1);
  assert.equal(h.potions?.[kind],0);assert.equal(buffUntil(h.buffs?.[kind],t0+day),t0+day+hour);
  assert.equal(petCoinBalance(s,'B'),100-price);
  assert.throws(()=>petBuff(s,b,{...take,requestId:crypto.randomUUID()},t0+day),/没有存着/);
  assert.throws(()=>petBuff(s,b,{...take,store:true,expectedPrice:price},t0+day));
  h.buffs={[kind]:[{from:t0,until:t0+24*hour}]};
  petBuff(s,b,{...stock,requestId:crypto.randomUUID()},t0);
  assert.throws(()=>petBuff(s,b,{...take,requestId:crypto.randomUUID()},t0),/最多攒/);
  assert.equal(h.potions?.[kind],1);
  h.potions={[kind]:20};const coins=petCoinBalance(s,'B');
  assert.throws(()=>petBuff(s,b,{...stock,requestId:crypto.randomUUID()},t0),/最多存/);
  assert.equal(petCoinBalance(s,'B'),coins);
 }
});
