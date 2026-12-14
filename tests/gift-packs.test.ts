import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState} from '../lib/domain/types';
import {treasureBalance,treasureOrder,treasureProduct,treasureShopView,applyTreasure,storageRing} from '../lib/domain/treasure-shop';
import {giftPackNotices,treasureGiftPack} from '../lib/domain/gift-packs';
import {bondPairs,bondRows,giftHistory,giftNotices} from '../lib/domain/bonds';

function club(){
 const s=emptyState();s.settings.ownerAccountId='owner';
 s.accounts=[{id:'owner',role:'admin',playerId:'o',email:''},{id:'admin',role:'admin',playerId:'d',email:''},{id:'m1',role:'member',playerId:'a',email:''},{id:'m2',role:'member',playerId:'b',email:''},{id:'m3',role:'member',playerId:'c',email:''}];
 s.players=s.accounts.map(a=>({id:a.playerId,ownerId:a.id,name:'Fictional '+a.playerId,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''}));
 return s;
}
const [owner,admin,m1]=[0,1,2].map(i=>club().accounts[i]);

test('宗主给一群人发羽币赏赐：每人一笔，重试不重复，不算道缘',()=>{
 const s=club(),requestId=crypto.randomUUID();
 const input={title:'Fictional pack',playerIds:['a','b','a'],coins:20,message:'Fictional note',requestId};
 assert.deepEqual(treasureGiftPack(s,owner,input,10),{packId:requestId,count:2});
 assert.equal(treasureBalance(s,'a'),20);assert.equal(treasureBalance(s,'b'),20);assert.equal(treasureBalance(s,'c'),0);
 const once=structuredClone(s);treasureGiftPack(s,owner,input,11);assert.deepEqual(s,once,'a retried request changes nothing');
 assert.equal(s.audits.filter(x=>x.action==='treasureGiftPack').length,1);
 const notices=giftPackNotices(s,m1,12);
 assert.deepEqual(notices.map(n=>({pack:n.pack,coins:n.coins,affinity:n.affinity,from:n.fromPlayerId,message:n.message})),[{pack:'Fictional pack',coins:20,affinity:0,from:'o',message:'Fictional note'}]);
 assert.ok(notices[0].id.startsWith('pack:'));
 assert.deepEqual(giftPackNotices(s,{...m1,giftSeen:[notices[0].id]},12),[],'acknowledged with the gift popup');
 assert.deepEqual(giftNotices(s,m1,12),[],'not a member-to-member gift');
 assert.deepEqual(bondRows(s,'a'),[]);assert.deepEqual(bondPairs(s),[]);assert.deepEqual(giftHistory(s),[]);
});

test('宝物赏赐免费发放、按人数扣库存，取消时只恢复库存',()=>{
 const s=club();
 const p=treasureProduct(s,owner,{name:'Fictional towel',description:'',kind:'physical',price:50,stock:5,active:false},1);
 assert.throws(()=>treasureGiftPack(s,owner,{title:'Too many',playerIds:['a','b','c'],productId:p.id,quantity:2,requestId:crypto.randomUUID()},2),/库存不足：赏赐共需 6 件/);
 assert.equal(s.treasureOrders.length,0);assert.equal(p.stock,5);
 treasureGiftPack(s,owner,{title:'Fictional pack',playerIds:['a','b'],productId:p.id,quantity:2,requestId:crypto.randomUUID()},3);
 assert.equal(p.stock,1,'an inactive product can still go into a pack');
 assert.deepEqual(s.treasureOrders.map(o=>[o.playerId,o.status,o.total,o.quantity,o.packTitle]),[['a','pending',0,2,'Fictional pack'],['b','pending',0,2,'Fictional pack']]);
 assert.equal(s.treasureLedger.length,0,'no coins move');
 assert.equal(giftPackNotices(s,m1,4)[0].item,'Fictional towel × 2');
 assert.equal(storageRing(s,'a')[0].packTitle,'Fictional pack');
 assert.equal(treasureShopView(s,m1).orders.length,1,'each member sees only their own order');
 treasureOrder(s,owner,{id:s.treasureOrders[0].id,status:'cancelled'},5);
 assert.equal(p.stock,3);assert.equal(s.treasureLedger.length,0,'a free order refunds no coins');
 assert.deepEqual(giftPackNotices(s,m1,6),[],'a cancelled pack item is not announced');
 const gift=treasureProduct(s,owner,{name:'Fictional flower',description:'',kind:'gift',price:10,stock:3,active:true},7);
 treasureGiftPack(s,owner,{title:'Flowers',playerIds:['c'],productId:gift.id,requestId:crypto.randomUUID()},8);
 assert.equal(s.treasureOrders.at(-1)?.status,'fulfilled','道缘礼物 goes straight into the 储物戒');
 assert.deepEqual(bondPairs(s),[]);
});

test('只有宗主能发赏赐；名单、内容和传音玉简都会被拦下',()=>{
 const s=club(),pack=(input:object)=>({title:'Fictional pack',playerIds:['a'],requestId:crypto.randomUUID(),...input});
 for(const actor of [admin,m1])assert.throws(()=>treasureGiftPack(s,actor,pack({coins:5}),1),/403/);
 assert.throws(()=>treasureGiftPack(s,owner,pack({}),1),/羽币、灵兽币、宝物、灵宠道具和灵符中选一种/);
 assert.throws(()=>treasureGiftPack(s,owner,pack({coins:5,productId:'x'}),1),/羽币、灵兽币、宝物、灵宠道具和灵符中选一种/);
 assert.throws(()=>treasureGiftPack(s,owner,pack({coins:5,playerIds:[]}),1),/至少选择一位/);
 assert.throws(()=>treasureGiftPack(s,owner,pack({coins:5,quantity:2}),1),/只有宝物赏赐/);
 s.players.find(p=>p.id==='b')!.enabled=false;
 assert.throws(()=>treasureGiftPack(s,owner,pack({coins:5,playerIds:['a','b']}),1),/已停用/);
 const horn=treasureProduct(s,owner,{name:'Fictional horn',description:'',kind:'horn',price:10,stock:3,active:true,hornSpecs:[{hours:1,price:10}]},1);
 assert.throws(()=>treasureGiftPack(s,owner,pack({productId:horn.id}),1),/传音玉简不能放进赏赐/);
 assert.equal(s.treasureLedger.length+s.treasureOrders.length,0,'a refused pack changes nothing');
 assert.equal(applyTreasure(s,owner,'treasureGiftPack',pack({coins:3}),2),true,'dispatched with the other shop commands');
 assert.equal(treasureBalance(s,'a'),3);
});

test('灵兽币赏赐（2026-12-15 宗主）：每人进灵兽币，羽币不变；提醒标灵兽币；只有发币时能选币种',()=>{
 const s=club(),requestId=crypto.randomUUID();
 treasureGiftPack(s,owner,{title:'Fictional pet pack',playerIds:['a','b'],coins:30,currency:'pet',requestId},10);
 assert.deepEqual([treasureBalance(s,'a','pet'),treasureBalance(s,'a'),treasureBalance(s,'b','pet')],[30,0,30]);
 assert.match(s.audits.at(-1)!.reason!,/每人 30 灵兽币/);
 const notice=giftPackNotices(s,m1,12)[0];assert.equal(notice.coins,30);assert.equal(notice.petCoins,true);
 assert.throws(()=>treasureGiftPack(s,owner,{title:'x',playerIds:['a'],petItem:'fruit',currency:'pet',requestId:crypto.randomUUID()},13),/选币种/);
});
