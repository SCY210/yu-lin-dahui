import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,type State} from '../lib/domain/types';
import {apply} from '../lib/domain/commands';
import {petCoinBalance,treasureGrant} from '../lib/domain/treasure-shop';
import {beastEggPriceOf,eggKindOf,eggOf,eggSellPriceOf,petEggBuy,petEggBuyInput,petView,type PetRecord} from '../lib/domain/pets';
import {designBeasts,manualGiftKind,petBeastEggOdds,petBeastEggPrice,petEggKinds,petRarity} from '../lib/domain/pet-catalog';
import {realmLedger} from '../lib/domain/realm-rating';

// 异兽灵蛋（2026-12-15 宗主「做一个放进去吧 然后有一个通知就是蛋降临 150」）
const t0=Date.parse('2026-12-15T20:00:00Z');
function fixture(){
 const s=emptyState();s.settings.initialized=true;
 for(const id of ['A','B','C']){s.players.push({id,name:id,ownerId:id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''});s.accounts.push({id,email:'',role:id==='A'?'admin':'member',playerId:id})}
 s.settings.ownerAccountId='A';
 return s;
}
const acct=(s:State,id:string)=>s.accounts.find(a=>a.id===id)!;
const view=(s:State,id:string,now:number)=>petView(s,acct(s,id),realmLedger(s,now).byPlayer.get(id),now);

test('异兽灵蛋：150 灵兽币，五只新灵宠，祸斗文鳐各 41%、飞廉当康各 8%、夔牛 2%，稀有度跟着出货率',()=>{
 assert.equal(petBeastEggPrice,150);
 assert.ok(petEggKinds.includes('beast'));
 assert.deepEqual(petBeastEggOdds.map(o=>[o.kind,o.chance]),[['huodou',.41],['wenyao',.41],['feilian',.08],['dangkang',.08],['kui',.02]]);
 assert.ok(Math.abs(petBeastEggOdds.reduce((n,o)=>n+o.chance,0)-1)<1e-9,'合计为 1');
 assert.deepEqual(designBeasts.map(b=>petRarity[b.id]),['SR','SR','SSR','SSR','SP']);
 assert.equal(petEggBuyInput.safeParse({egg:'beast',expectedPrice:150,requestId:crypto.randomUUID()}).success,true);
 const s=fixture();
 assert.equal(eggOf(s,'beast').name,'异兽灵蛋');
 for(const b of designBeasts){
  assert.equal(eggKindOf(b.id),'beast');assert.ok(manualGiftKind(b.id),'宗主仍能单独赠送');
  assert.equal(eggSellPriceOf(s,{id:'x',kind:b.id,source:'gift',at:t0} as unknown as PetRecord),75,'没有买价的按异兽灵蛋价格的一半');
 }
});

// 2026-12-21 起灵蛋全部停售（只剩灵蛋召唤）：商店不再列出；onSale 摆出停售以前的买法
test('停售以前：买一颗扣 150、开出五只之一；停售以后商店不列、也买不了',()=>{
 const s=fixture();
 assert.ok(!('beastEgg' in view(s,'B',t0)));
 assert.throws(()=>petEggBuy(s,acct(s,'B'),{egg:'beast',expectedPrice:150,requestId:crypto.randomUUID()},t0),/异兽灵蛋已经停售/);
 treasureGrant(s,acct(s,'A'),{currency:'pet',playerId:'B',amount:400,reason:'测试',requestId:crypto.randomUUID()},t0);
 const seen=new Set<string>();
 for(const r of [0,.5,.83,.9,.995]){
  const egg=petEggBuy(s,acct(s,'B'),{egg:'beast',expectedPrice:150,requestId:crypto.randomUUID()},t0,()=>r,{onSale:true});
  seen.add(egg.kind);if(petCoinBalance(s,'B')<150)break;
 }
 assert.equal(petCoinBalance(s,'B'),100,'两颗之后余额 100，第三颗买不起');
 for(const k of seen)assert.ok(designBeasts.some(b=>b.id===k),k);
 assert.throws(()=>petEggBuy(s,acct(s,'B'),{egg:'beast',expectedPrice:150,requestId:crypto.randomUUID()},t0,Math.random,{onSale:true}),/灵兽币/);
 assert.throws(()=>petEggBuy(s,acct(s,'B'),{egg:'beast',expectedPrice:120,requestId:crypto.randomUUID()},t0,Math.random,{onSale:true}),/价格|刷新/);
});

test('宗主改异兽灵蛋价格；副宗主不能改；旧页面不带这一项时保留',async()=>{
 const s=fixture(),owner=acct(s,'A');s.accounts[2].role='admin';
 await assert.rejects(apply(s,acct(s,'C'),'petPotionPrice',{heal:20,revive:40,beastEgg:1},t0),/只有宗主/);
 await apply(s,owner,'petPotionPrice',{heal:20,revive:40,beastEgg:120},t0);
 assert.equal(beastEggPriceOf(s),120);
 assert.match(s.audits.at(-1)!.reason,/异兽灵蛋 120/);
 await apply(s,owner,'petPotionPrice',{heal:20,revive:40},t0);assert.equal(beastEggPriceOf(s),120);
});
