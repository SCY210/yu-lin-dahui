import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState} from '../lib/domain/types';
import {treasureBalance,treasureProduct,treasureShopView,applyTreasure} from '../lib/domain/treasure-shop';
import {giftPackNotices} from '../lib/domain/gift-packs';
import {lotteryKeep,treasureLottery} from '../lib/domain/gift-lottery';
import {wheelTarget} from '../lib/client/lottery-wheel';

function club(){
 const s=emptyState();s.settings.ownerAccountId='owner';
 s.accounts=[{id:'owner',role:'admin',playerId:'o',email:''},{id:'admin',role:'admin',playerId:'d',email:''},{id:'m1',role:'member',playerId:'a',email:''},{id:'m2',role:'member',playerId:'b',email:''},{id:'m3',role:'member',playerId:'c',email:''}];
 s.players=s.accounts.map(a=>({id:a.playerId,ownerId:a.id,name:'Fictional '+a.playerId,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''}));
 return s;
}
const acct=(s:ReturnType<typeof club>,id:string)=>s.accounts.find(a=>a.id===id)!;

test('宗主抽奖：从选的球友里抽 1 位，只有抽中的拿到奖品，重试不重抽',()=>{
 const s=club(),owner=acct(s,'owner'),requestId=crypto.randomUUID();
 const input={title:'Fictional draw',playerIds:['a','b','c','b'],coins:30,requestId};
 const draw=treasureLottery(s,owner,input,10,()=>0.5);
 assert.deepEqual(draw.candidates,['a','b','c']);assert.equal(draw.winnerId,'b');assert.equal(draw.prize,'30 羽币');
 assert.deepEqual(['a','b','c'].map(id=>treasureBalance(s,id)),[0,30,0]);
 const notice=giftPackNotices(s,acct(s,'m2'),11)[0];assert.equal(notice.pack,'Fictional draw');assert.match(notice.message??'',/从 3 位球友里抽中了你/);
 assert.deepEqual(giftPackNotices(s,acct(s,'m1'),11),[]);
 const once=structuredClone(s);assert.equal(treasureLottery(s,owner,input,12,()=>0).winnerId,'b');assert.deepEqual(s,once,'a retried request draws nothing new');
 assert.equal(s.audits.filter(x=>x.action==='treasureLottery').length,1);
 // the ends of the range
 assert.equal(treasureLottery(s,owner,{...input,requestId:crypto.randomUUID()},13,()=>0).winnerId,'a');
 assert.equal(treasureLottery(s,owner,{...input,requestId:crypto.randomUUID()},14,()=>0.9999999).winnerId,'c');
});

test('宗主抽奖：只有宗主（副宗主和球友不行），至少 2 位，停用的人不能进名单',async()=>{
 const s=club();
 for(const id of ['admin','m1'])assert.throws(()=>treasureLottery(s,acct(s,id),{title:'x',playerIds:['a','b'],coins:1,requestId:crypto.randomUUID()},1),/403/);
 assert.throws(()=>treasureLottery(s,acct(s,'owner'),{title:'x',playerIds:['a','a'],coins:1,requestId:crypto.randomUUID()},1),/至少要选 2 位/);
 s.players.find(p=>p.id==='c')!.enabled=false;
 assert.throws(()=>treasureLottery(s,acct(s,'owner'),{title:'x',playerIds:['a','c'],coins:1,requestId:crypto.randomUUID()},1),/已停用/);
 assert.equal(s.treasureLedger.length,0);assert.equal(s.settings.giftLotteries,undefined);
 // through the command router, as the page sends it
 applyTreasure(s,acct(s,'owner'),'treasureLottery',{title:'Fictional draw',playerIds:['a','b'],petItem:'fruit',quantity:2,requestId:crypto.randomUUID()},2);
 assert.equal(s.settings.giftLotteries![0].prize,'灵果 × 2');
});

test('宗主抽奖：宝物只扣 1 份库存；只给宗主看最近的抽奖，最新的在前',()=>{
 const s=club(),owner=acct(s,'owner');
 const p=treasureProduct(s,owner,{name:'Fictional towel',description:'',kind:'physical',price:50,stock:2,active:true},1);
 const draw=treasureLottery(s,owner,{title:'Towel',playerIds:['a','b','c'],productId:p.id,quantity:2,requestId:crypto.randomUUID()},2,()=>0);
 assert.equal(p.stock,0);assert.equal(draw.prize,'Fictional towel × 2');
 assert.deepEqual(s.treasureOrders.map(o=>[o.playerId,o.quantity,o.total]),[['a',2,0]]);
 assert.throws(()=>treasureLottery(s,owner,{title:'Towel',playerIds:['a','b'],productId:p.id,requestId:crypto.randomUUID()},3),/库存不足/);
 for(let i=0;i<lotteryKeep+2;i++)treasureLottery(s,owner,{title:'Draw '+i,playerIds:['a','b'],coins:1,requestId:crypto.randomUUID()},10+i);
 const view=treasureShopView(s,owner).lotteries;
 assert.equal(view.length,lotteryKeep);assert.equal(view[0].title,'Draw '+(lotteryKeep+1));
 assert.deepEqual(treasureShopView(s,acct(s,'admin')).lotteries,[],'副宗主 sees none');assert.deepEqual(treasureShopView(s,acct(s,'m1')).lotteries,[]);
});

test('轮盘停下时，抽中的那一格正对顶上的指针',()=>{
 for(const [i,n] of [[0,2],[1,3],[7,8],[150,200]] as const)for(const j of [-0.5,0,0.49]){
  const turn=wheelTarget(i,n,j),slice=360/n,center=((i+0.5)*slice+turn)%360,off=Math.min(center,360-center);
  assert.ok(off<slice/2,`slice ${i} of ${n} under the pointer (off by ${off.toFixed(2)}°)`);
 }
});
