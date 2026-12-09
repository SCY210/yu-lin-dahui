import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,month,type State} from '../lib/domain/types';
import {treasureBalance,treasureProduct,treasureRedeem,applyTreasure,storageRing} from '../lib/domain/treasure-shop';
import {appendTreasureLedger} from '../lib/domain/treasure-ledger';
import {aliasesByPlayer,applyAliases,nextAliasEnd} from '../lib/domain/alias';
import {hornBroadcasts} from '../lib/domain/horn';
import {treasureGiftPack} from '../lib/domain/gift-packs';
import {clubViewValidUntil} from '../lib/club-read-cache';
import {sharedViewValidUntil} from '../lib/club-view-shared';
import {projectClubState} from '../lib/club-view';

const hour=3600000,day=24*hour;
function club(){
 const s:State=emptyState();s.settings.ownerAccountId='owner';
 s.accounts=[{id:'owner',role:'admin',playerId:'a',email:''},{id:'vice',role:'admin',playerId:'b',email:''},{id:'member',role:'member',playerId:'c',email:''},{id:'other',role:'member',playerId:'d',email:''}];
 s.players=s.accounts.map(a=>({id:a.playerId,ownerId:a.id,name:'F-'+a.id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''}));
 for(const playerId of ['c','d'])appendTreasureLedger(s,{playerId,delta:500,kind:'grant',actor:'owner',at:0,requestId:'setup-'+playerId,reason:'fictional'});
 const p=treasureProduct(s,s.accounts[0],{name:'化名符',description:'',kind:'alias',price:1,stock:10,active:true,hornSpecs:[{hours:72,price:60},{hours:168,price:120},{hours:720,price:360}]},1);
 return {s,p,owner:s.accounts[0],vice:s.accounts[1],member:s.accounts[2],other:s.accounts[3]};
}
const buy=(over:Record<string,unknown>={})=>({quantity:1,expectedPrice:60,hornHours:72,hornText:'无名剑客',requestId:crypto.randomUUID(),...over});

test('the owner sets 化名符 durations like a 传音玉简; the cheapest is the listed price',()=>{
 const {s,p,owner}=club();
 assert.equal(p.kind,'alias');assert.equal(p.price,60);assert.equal(p.hornSpecs?.length,3);
 assert.throws(()=>treasureProduct(s,owner,{name:'x',description:'',kind:'alias',price:5,stock:1,active:true},2),/化名符需要设置时长/);
});

test('buying a 化名符 for oneself changes the shown name at once and it comes back by itself',()=>{
 const {s,p,member}=club();
 const order=treasureRedeem(s,member,{productId:p.id,...buy()},10*hour);
 assert.equal(order.kind,'alias');assert.equal(order.total,60);assert.equal(order.hornEnd,10*hour+3*day);
 assert.equal(treasureBalance(s,'c'),440);assert.equal(s.treasureProducts[0].stock,9);
 assert.deepEqual([...aliasesByPlayer(s,11*hour)],[['c',{orderId:order.id,name:'无名剑客',start:10*hour,end:10*hour+3*day}]]);
 assert.deepEqual(hornBroadcasts(s,11*hour),[],'a name is not a banner');
 const copy=structuredClone(s),shown=applyAliases(copy,11*hour);
 assert.equal(copy.players.find(p=>p.id==='c')?.name,'无名剑客');
 assert.deepEqual(shown.get('c'),{trueName:'F-member',aliasEnd:10*hour+3*day,aliasOrderId:order.id});
 assert.equal(s.players.find(p=>p.id==='c')?.name,'F-member','the stored name never changes');
 assert.equal(nextAliasEnd(s,11*hour),10*hour+3*day);
 assert.ok(clubViewValidUntil(s,member,11*hour)<=10*hour+3*day,'the conditional read expires when the name changes back');
 assert.ok(sharedViewValidUntil(s,11*hour)<=10*hour+3*day,'shared boards built with the name expire with it');
 assert.equal(aliasesByPlayer(s,10*hour+3*day).size,0);assert.equal(nextAliasEnd(s,10*hour+3*day),Infinity);
});

test('everyone sees the name in force, with the real name beside it, on players and boards alike',()=>{
 const {s,p,member,other}=club();
 treasureRedeem(s,member,{productId:p.id,...buy()},10*hour);
 const now=11*hour,view=projectClubState(s,other,month(now),new Date(now).getUTCFullYear(),now);
 const shown=view.players.find(x=>x.id==='c');
 assert.equal(shown?.name,'无名剑客');assert.equal(shown?.trueName,'F-member');assert.equal(shown?.aliasEnd,10*hour+3*day);
 assert.equal(view.players.find(x=>x.id==='d')?.trueName,undefined);
 const later=projectClubState(s,other,month(now),new Date(now).getUTCFullYear(),10*hour+3*day);
 assert.equal(later.players.find(x=>x.id==='c')?.name,'F-member');
});

test('a name must not pass for someone else, carry blocked words or run long; one at a time',()=>{
 const {s,p,member,other}=club();s.settings.blockedWords=['坏词'];
 const refused:[string,RegExp][]=[['F-other',/其他道友的名字/],['f-  MEMBER',/自己的名字/],['一二三四五六七八九十一二三',/12 个字/],['坏词',/屏蔽词/]];
 const before=structuredClone(s);
 for(const [hornText,message] of refused){assert.throws(()=>treasureRedeem(s,member,{productId:p.id,...buy({hornText})},2),message);assert.deepEqual(s,before)}
 treasureRedeem(s,member,{productId:p.id,...buy()},3);
 assert.throws(()=>treasureRedeem(s,other,{productId:p.id,...buy()},4),/已经有道友在用/);
 assert.throws(()=>treasureRedeem(s,member,{productId:p.id,...buy({hornText:'另一个名字'})},5),/还在生效中/);
 assert.throws(()=>treasureRedeem(s,member,{productId:p.id,...buy({hornText:'F-vice'})},5));
});

test('a gifted 化名符 waits in the receiver’s ring; they name it and start it',()=>{
 const {s,p,member,other}=club();
 const order=treasureRedeem(s,member,{productId:p.id,...buy({hornText:undefined,giftTo:'d',expectedAffinity:undefined,message:'送你'})},hour);
 assert.equal(order.giftTo,'d');assert.equal(order.hornText,undefined);assert.equal(aliasesByPlayer(s,2*hour).size,0);
 const [item]=storageRing(s,'d');assert.equal(item.kind,'alias');assert.equal(item.hornHours,72);assert.equal(item.hornText,undefined);
 assert.throws(()=>treasureRedeem(s,member,{productId:p.id,...buy({giftTo:'d'})},hour),/对方自己起名/);
 assert.throws(()=>applyTreasure(s,member,'treasureHornUse',{orderId:order.id,hornText:'x'},2*hour),/储物戒里没有这个化名符/);
 assert.throws(()=>applyTreasure(s,other,'treasureHornUse',{orderId:order.id,hornText:'F-member'},2*hour),/其他道友的名字/);
 applyTreasure(s,other,'treasureHornUse',{orderId:order.id,hornText:'云中客'},2*hour);
 assert.deepEqual(aliasesByPlayer(s,3*hour).get('d'),{orderId:order.id,name:'云中客',start:2*hour,end:2*hour+3*day});
 assert.equal(aliasesByPlayer(s,3*hour).get('c'),undefined,'the giver keeps their own name');
});

test('the owner and administrators can take a name back early; members cannot',()=>{
 const {s,p,member,vice,other}=club();
 const order=treasureRedeem(s,member,{productId:p.id,...buy()},hour);
 assert.throws(()=>applyTreasure(s,other,'treasureHornRemove',{orderId:order.id},2*hour),/只有宗主或副宗主可以收回化名/);
 applyTreasure(s,vice,'treasureHornRemove',{orderId:order.id},2*hour);
 assert.equal(aliasesByPlayer(s,3*hour).size,0);assert.equal(treasureBalance(s,'c'),440,'no automatic refund');
 treasureRedeem(s,member,{productId:p.id,...buy({hornText:'第二个名字'})},4*hour);
 assert.equal(aliasesByPlayer(s,5*hour).get('c')?.name,'第二个名字','once taken back a new one can be used');
});

test('a 化名符 cannot go into a 宗门赏赐',()=>{
 const {s,p,owner}=club();
 assert.throws(()=>treasureGiftPack(s,owner,{title:'Fictional pack',playerIds:['c'],productId:p.id,quantity:1,requestId:crypto.randomUUID()},2),/化名符不能放进赏赐/);
});
