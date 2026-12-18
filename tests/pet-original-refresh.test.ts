import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState} from '../lib/domain/types';
import {petPlayCutoff} from '../lib/domain/pet-activity-shared';
import {eggOf,eggSellPriceOf,giftablePets,hatchProgress,holding,petEggBuy,petGift,petHatch,petInfo,petLevelOf,petStage,petView} from '../lib/domain/pets';
import {petCoinBalance} from '../lib/domain/treasure-ledger';
const day=86_400_000, now=petPlayCutoff+5*day;
const names={fairy:'铃茸兽',psyduck:'墨沼水獭',pikachu:'霆针灵猬',arceus:'五曜碑灵'} as const;
function fixture(){
 const state=emptyState();
 for(const id of ['owner','member']){
  state.players.push({id,name:id,ownerId:id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''});
  state.accounts.push({id,email:'',role:id==='owner'?'admin':'member',playerId:id});
 }
 state.settings.ownerAccountId='owner';
 return {state, owner:state.accounts[0],member:state.accounts[1], h:holding(state.players[1])};
}
test('旧存档的种类编号、昵称、等级、形态、携带不改，视图投影不写数据库',()=>{
 const {state,member,h}=fixture();
 for(const [kind] of Object.entries(names))h.items.push({id:'stable-'+kind,kind:kind as keyof typeof names,at:now-6000,hatchedAt:now-5000,grownAt:now-4000,ascendedAt:now-3000,source:'gift',affinity:1200,name:'自订昵称'});
 h.carry=[{petId:'stable-arceus',at:now-100}];
 const snapshot=structuredClone(state),v=petView(state,member,undefined,now);
 for(const record of h.items){
  const shown=v.items.find(p=>p.id===record.id)!;
  assert.equal(petInfo(shown.kind)?.label,names[record.kind as keyof typeof names]);
  assert.equal(shown.name,'自订昵称');
  assert.equal(shown.level,petLevelOf(record));
  assert.equal(shown.stage,petStage(record));
  assert.equal(shown.carried,record.kind==='arceus');
 }
 assert.deepEqual(state,snapshot);
 assert.ok(!('pokeEgg' in v));
});
test('初灵蛋保留旧买价、请求回执和天数孵化进度；不能新买或新赠',()=>{
 const {state,owner,member,h}=fixture();
 assert.equal(eggOf(state,'poke').name,'初灵蛋');
 const egg={id:'legacy-fairy',kind:'fairy' as const,at:petPlayCutoff-1,source:'shop' as const,storage:'stored' as const,nestAt:petPlayCutoff,affinity:0,price:160,requestId:crypto.randomUUID()};
 h.items.push(egg);h.nest=egg.id;
 assert.equal(eggSellPriceOf(state,egg),80);
 assert.equal(hatchProgress(egg,[],now),5);
 assert.equal(petView(state,member,undefined,now).eggs[0].hatch,5);
 assert.throws(()=>petHatch(state,member,{petId:egg.id},now),/还没孵好/);
 for(const kind of Object.keys(names) as (keyof typeof names)[]){
  assert.throws(()=>petGift(state,owner,{playerId:'member',kind},now),/已下架/);
  assert.ok(!giftablePets().includes(kind));
 }
 assert.equal(petEggBuy(state,member,{egg:'poke',expectedPrice:160,requestId:egg.requestId},now),egg);
 const before=petCoinBalance(state,'member'),n=h.items.length;
 assert.throws(()=>petEggBuy(state,member,{egg:'poke',expectedPrice:100,requestId:crypto.randomUUID()},now),/已下架/);
 assert.equal(petCoinBalance(state,'member'),before);assert.equal(h.items.length,n);
 assert.equal(petHatch(state,member,{petId:egg.id},now+day),egg);
 assert.equal(petInfo(egg.kind)?.label,'铃茸兽');assert.equal(h.items.length,n);
});
