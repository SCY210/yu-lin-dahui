import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/domain/tarn';
import {club} from './helpers/performance-fixture';
import {changeTarnExchange} from '../lib/domain/tarn-admin';
import {initialTarnExchange,offers} from '../lib/domain/tarn-exchange';
import {petSelfActions} from '../lib/domain/pets';
import {tarnPet} from '../lib/tarn-roster';
import {petKinds,type PetRecord} from '../lib/domain/pet-catalog';
import {seededRandom} from '../lib/domain/pet-battle-rules';

const at=Date.parse('2026-12-13T10:00:00Z');
const fox:PetRecord={id:'fox',kind:'feiyue',source:'gift',affinity:1200,at:1,hatchedAt:2,grownAt:3,ascendedAt:4,
 nature:'genius',arts:['pojun'],skills:{soar:4,lull:3,tide:4,pojun:4},loadout:['soar','lull','tide','pojun']};
const team={lead:tarnPet(fox)!};

test('落羽潭只在副本快照里给九卷补位，原秘术与真实携带不变',()=>{
 const p:PetRecord={...fox,arts:['pojun','scrollGoose'],skills:{...fox.skills,scrollGoose:5},loadout:['soar','tide','pojun','scrollGoose']};
 const before=structuredClone(p);
 const staged=tarnPet(p)!;
 assert.deepEqual(staged.moves.map(m=>m.id),['basic','soar','tide','pojun']);
 assert.equal(staged.moves.at(-1)?.lv,4);assert.deepEqual(p,before);
});
const play=(s:T.State,zone:number,seed:number,risk=false)=>{
 const rand=seededRandom(seed),r=T.start(s,team,zone,seed%3,rand);
 while(r.phase==='fight'||r.phase==='choice'){
  if(r.phase==='choice')assert.ok(T.choose(r,risk?'tide':T.recommend(r)));
  else assert.ok(T.advance(r,T.suggest(r),rand));
  assert.ok(r.spent<=240);
 }
 return r;
};
test('落羽潭 · 每种已破壳灵宠均有可用招式，主动招冷却时才临时补普攻',()=>{
 for(const kind of petKinds){
  for(const n of [1,2,3]){
   const pet=tarnPet({id:kind,kind,at:1,source:'gift',hatchedAt:2,grownAt:n>1?3:undefined,ascendedAt:n>2?4:undefined,affinity:300})!;
   const r=T.start(T.fresh(),{lead:pet},0,0);
   assert.ok(T.advance(r,T.suggest(r),()=>0));
   assert.ok(Number.isFinite(r.hp)&&Number.isFinite(r.enemy));
  }
 }
 const r=T.start(T.fresh(),team,0,1);
 assert.ok(T.noBasic(team.lead));assert.ok(!T.action(r,'basic'));
 for(const m of team.lead.moves)r.cool[m.id]=1;
 assert.ok(T.action(r,'basic')?.instinct);
 assert.ok(T.advance(r,'basic',()=>0));assert.equal(r.energy,1);
 assert.ok(T.advance(r,'parry',()=>0));assert.equal(r.energy,3);
 assert.ok(T.action(r,'tide')?.charged);
 assert.equal(T.action(r,'basic'),null);
});
test('落羽潭 · 冷却跨阵容与难度，失利不扣加赠、不变保底',()=>{
 const s=T.refresh(T.fresh(),at);Object.assign(s,{team,balance:10});
 assert.ok(T.begin(s,1,at));assert.equal(s.balance,0);
 s.run!.phase='lost';const result=T.finish(s,()=>0,at)!;
 assert.equal(result.gain,0);assert.equal(s.bonus,3);assert.equal(s.miss,0);
 assert.equal(s.readyAt,at+15*60000);
 Object.assign(s,{team,balance:10,wins:[1,0,0],zone:1});
 assert.ok(!T.begin(s,1,s.readyAt-1));assert.ok(T.begin(s,1,s.readyAt));
});
test('落羽潭 · 浅潭可单宠通关，深潭时胜时负，月渊须养成羽印再挑战',()=>{
 const s=T.fresh();
 assert.ok(Array.from({length:20},(_,i)=>play(s,0,i)).some(r=>r.phase==='won'));
 s.equipped=[0,4];s.counts.fill(1);
 const results=Array.from({length:100},(_,i)=>play(s,1,i).phase);
 assert.ok(results.includes('won')&&results.includes('lost'));
 for(const risk of [false,true])for(let i=0;i<60;i++)assert.equal(play(s,2,i,risk).phase,'lost');
 s.counts.fill(15);
 assert.ok(Array.from({length:90},(_,i)=>play(s,2,i)).some(r=>r.phase==='won'));
 const r=T.start(s,team,2,1);r.wave=2;T.openWave(r);
 assert.equal(r.enemyMax,800);r.turn=9;r.hp=1000;
 assert.ok(T.advance(r,T.suggest(r),()=>0));assert.equal(r.phase,'lost');
 const last=T.start(s,team,2,1);last.wave=2;T.openWave(last);last.turn=9;last.enemy=1;
 assert.ok(T.advance(last,T.suggest(last),()=>0));assert.equal(last.phase,'won');
});
test('落羽潭 · 三档基础掉落、引潮、周限额、跨日加赠与羽印光环保底',()=>{
 for(const zone of [0,1,2])for(const risks of [0,1,2]){
  const s=T.refresh(T.fresh(),at);s.run=T.start(s,team,zone,0);
  Object.assign(s.run,{risks,phase:'won'});
  const data=T.finish(s,()=>.999,at)!;
  assert.equal(data.gain,[4,12,30][zone]+6+2*risks);
  assert.equal(data.drops.length,1+zone+Number(risks===2));
  assert.equal(s.bonus,2);assert.equal(T.finish(s,()=>0,at),null);
 }
 const s=T.refresh(T.fresh(),at);
 s.wins=[38,1,0];s.miss=3;s.counts=[15,1,1,0,1,1];
 s.run=T.start(s,team,1,1);s.run.phase='won';
 const drop=T.finish(s,()=>0,at)!;
 assert.equal(drop.drops.length,3);assert.equal(drop.drops[0],3);assert.equal(drop.extra,4);
 assert.ok(drop.luna);assert.ok(s.owned.includes('luna'));
 s.coins=120;
 const order={type:'buy' as const,id:'x',week:s.week,item:'learn',price:24};
 assert.ok(T.buy(s,order));assert.ok(T.buy(s,order));assert.ok(!T.buy(s,order));assert.equal(s.coins,72);
 T.refresh(s,at+4*86400000);
 assert.equal(s.bonus,9);assert.equal(s.used.learn,undefined);
 assert.ok(!T.buy(s,order));assert.equal(s.coins,72);
});
test('落羽潭 · 不按设备时区重置，马德里周一零点才补次数',()=>{
 const s=T.refresh(T.fresh(),Date.parse('2026-12-13T22:59:59Z'));
 s.bonus=0;s.used={fruit:1};
 T.refresh(s,Date.parse('2026-12-13T23:00:00Z'));assert.equal(s.bonus,3);assert.deepEqual(s.used,{});
 T.refresh(s,Date.parse('2026-12-13T23:59:59Z'));assert.equal(s.bonus,3);
});

test('月羽小筑 · 原货架兼容，只准宗主上架白名单奖励，数量价格严格校验，不改入潭快照',()=>{
 const {s}=club(0,4);s.accounts[2].role='admin';
 assert.equal(petSelfActions.includes('petTarnExchange'),false);
 assert.deepEqual(offers().map(x=>[x.name,x.price,x.limit]),[
  ['灵果',8,1],['回春丹',16,1],['悟道丹',24,2],['碧潭流萤',180,0],['赤霞照水',360,0]
 ]);
 const first={id:'peach',price:1,limit:99},aura={id:'sun',price:9999,limit:0};
 const good={revision:0,items:[first,aura]},change=(edit:unknown)=>changeTarnExchange(s,s.accounts[0],edit,at);
 for(const a of s.accounts.slice(1,3))assert.throws(()=>changeTarnExchange(s,a,good,at),/只有宗主/);
 for(const bad of [{revision:0,items:[]},{...good,items:[first,first]},{...good,revision:1},{...good,fee:1},
  {...good,items:[{...aura,limit:1}]},...[
   {id:'luna'},{id:'coins'},{id:'pet'},{id:'__proto__'},{price:0},{price:10000},{price:1.5},
   {limit:0},{limit:100},{limit:-1},{limit:1.5},{name:'羽币'},{quantity:100},{reward:'luna'}
  ].map(patch=>({revision:0,items:[{...first,...patch}]}))])assert.throws(()=>change(bad));
 assert.equal(s.audits.length,0);assert.equal(s.settings.tarnExchange,undefined);
 change(good);assert.deepEqual(s.settings.tarnExchange,{...good,revision:1});
 assert.equal(s.settings.tarnRewards,undefined);assert.throws(()=>change(good),/已更新/);
 assert.deepEqual(s.audits.at(-1)?.changes,{before:initialTarnExchange,after:{...good,revision:1}});
});

test('月羽小筑 · 调低周限、下架再上架不清次数，永久光环下架后仍能佩戴，周一只重置次数',()=>{
 const s=T.refresh(T.fresh(),at);s.coins=500;
 const order={type:'buy' as const,id:'x',week:s.week,item:'learn',price:24};
 assert.ok(T.buy(s,order));assert.ok(T.buy(s,order));
 const aura={...order,item:'firefly',price:180};assert.ok(T.buy(s,aura));
 const snapshot=structuredClone(s),off={revision:1,items:initialTarnExchange.items.filter(x=>x.id==='fruit')};
 assert.equal(T.buy(s,{...order,exchangeRevision:1},off),false);
 const on={revision:2,items:initialTarnExchange.items.map(x=>x.id==='learn'?{...x,limit:1}:x)};
 for(const attempt of [order,{...order,exchangeRevision:1},{...order,exchangeRevision:2},{...aura,exchangeRevision:2}])assert.equal(T.buy(s,attempt,on),false);
 assert.deepEqual(s,snapshot);assert.ok(T.wear(s,{equipped:[],aura:''}));assert.ok(T.wear(s,{equipped:[],aura:'firefly'}));
 T.refresh(s,at+86400000);
 assert.deepEqual(s.used,{});assert.equal(s.aura,'firefly');assert.ok(s.owned.includes('firefly'));
 assert.equal(T.buy(s,{...order,exchangeRevision:2},on),false);
 assert.ok(T.buy(s,{...order,week:s.week,exchangeRevision:2},on));
});
