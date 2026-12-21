import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,type State} from '../lib/domain/types';
import {apply} from '../lib/domain/commands';
import {petCoinBalance,treasureGrant} from '../lib/domain/treasure-shop';
import {holding,petEggBuy,petEggSell,petSummon,petSelfActions,petView,summonView} from '../lib/domain/pets';
import {petEggKinds,petKinds,petRarity,petSoulCoins,petStorageLimit,xiongshuiPetKinds,type PetKind} from '../lib/domain/pet-catalog';
import {inSummonPool,petSummon as rule,petSummonKinds,petSummonPool,summonDraw,summonOdds} from '../lib/domain/pet-summon';
import {realmLedger} from '../lib/domain/realm-rating';

// 灵蛋召唤（2026-12-21 宗主「只能有召唤 召唤不能出限定灵宠 对所有人开放 灵蛋就不卖了」，数值是 2026-12-20 定的 U29 方案）
const t0=Date.parse('2026-12-21T20:00:00Z');
function fixture(){
 const s=emptyState();s.settings.initialized=true;
 for(const id of ['A','B','C','D']){s.players.push({id,name:id,ownerId:id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''});s.accounts.push({id,email:'',role:id==='A'||id==='D'?'admin':'member',playerId:id})}
 s.settings.ownerAccountId='A';
 return s;
}
const acct=(s:State,id:string)=>s.accounts.find(a=>a.id===id)!;
const view=(s:State,id:string,now=t0)=>petView(s,acct(s,id),realmLedger(s,now).byPlayer.get(id),now);
const grant=(s:State,id:string,amount:number)=>treasureGrant(s,acct(s,'A'),{currency:'pet',playerId:id,amount,reason:'测试',requestId:crypto.randomUUID()},t0);
const rolls=(...list:number[])=>{let i=0;return ()=>list[i++%list.length]};
const summon=(s:State,id:string,count:1|10,random?:()=>number,requestId:string=crypto.randomUUID())=>petSummon(s,acct(s,id),{count,expectedPrice:100,requestId},t0,random);

test('蛋池：60 种，不含限定灵宠，首领战的能召；每一档和图鉴的稀有度一致',()=>{
 assert.equal(petSummonKinds.length,60);assert.equal(new Set(petSummonKinds).size,60);
 assert.deepEqual(Object.fromEntries(Object.entries(petSummonPool).map(([r,k])=>[r,k.length])),{R:5,SR:29,SSR:20,SP:6});
 for(const k of [...xiongshuiPetKinds,'snowpuff','pinehog','giftcoon','polardeer'])assert.ok(inSummonPool(k),k);
 for(const [r,kinds] of Object.entries(petSummonPool))for(const k of kinds)assert.equal(petRarity[k],r,k);
 const limited=['puni','feifei','starDeer','chaoling','darkfox','pearlcat','crystallion','roselion','axolotl','duck','moon'];
 assert.deepEqual(petKinds.filter(k=>!inSummonPool(k)).sort(),[...limited].sort(),'除了限定的，图鉴里的都能召');
});

test('概率：62% / 30% / 6.5% / 1.5%，档内平分；一次 100、十连 1000，保底 40',()=>{
 assert.deepEqual(rule.rates,{R:620,SR:300,SSR:65,SP:15});assert.equal(Object.values(rule.rates).reduce((n,x)=>n+x,0),1000);
 assert.deepEqual([rule.price,rule.ten,rule.pity],[100,10,40]);
 const odds=summonOdds();
 assert.deepEqual(odds.map(o=>[o.rarity,o.rate]),[['R',62],['SR',30],['SSR',6.5],['SP',1.5]]);
 assert.ok(Math.abs(odds.reduce((n,o)=>n+o.each*o.kinds.length,0)-100)<1e-9);
 assert.equal(odds[0].each,12.4);assert.equal(odds[3].each,.25);
});

test('抽取：第一个随机数定档（从 SP 往下数），第二个定种类；保底和十连保 SR',()=>{
 assert.deepEqual(summonDraw(0,1,rolls(0,0)).eggs.map(e=>e.kind),['arceus'],'0 落在 SP');
 assert.deepEqual(summonDraw(0,1,rolls(.0149,.999)).eggs.map(e=>e.kind),['polardeer']);
 assert.equal(summonDraw(0,1,rolls(.015,0)).eggs[0].rarity,'SSR');
 assert.equal(summonDraw(0,1,rolls(.0799,0)).eggs[0].rarity,'SSR');
 assert.equal(summonDraw(0,1,rolls(.08,0)).eggs[0].rarity,'SR');
 assert.equal(summonDraw(0,1,rolls(.38,0)).eggs[0].rarity,'R');
 assert.deepEqual(summonDraw(0,1,rolls(.9999,.9999)).eggs.map(e=>e.kind),['pangolin']);
 // 连续 39 次没出：第 40 次必出 SSR 或 SP，出了归零
 const pity=summonDraw(39,1,rolls(.9999,0));
 assert.equal(pity.eggs[0].rarity,'SSR');assert.equal(pity.eggs[0].guaranteed,true);assert.equal(pity.misses,0);
 assert.equal(summonDraw(39,1,rolls(0,0)).eggs[0].rarity,'SP');
 assert.equal(summonDraw(38,1,rolls(.9999,0)).misses,39);
 assert.equal(summonDraw(5,1,rolls(.05,0)).misses,0,'自己抽到 SSR 也归零');
 // 十连：前九颗都是 R，第十颗只在 SR 以上里抽
 const ten=summonDraw(0,10,rolls(.9999,0));
 assert.deepEqual(ten.eggs.map(e=>e.rarity),[...Array(9).fill('R'),'SR']);assert.equal(ten.eggs[9].guaranteed,true);
 assert.equal(summonDraw(0,10,rolls(.5,0,.5,0,.5,0,.5,0,.5,0,.5,0,.5,0,.5,0,.2,0,.9999,0)).eggs[9].guaranteed,false,'前面出过 SR 就不保');
 // 十连里赶上保底
 const late=summonDraw(35,10,rolls(.9999,0));
 assert.equal(late.eggs[4].rarity,'SSR');assert.equal(late.eggs[4].guaranteed,true);assert.equal(late.eggs[9].rarity,'R','保底出过 SSR，第十颗不用再保 SR');
});

test('召唤：扣币、发蛋进仓库、记保底，一次请求一起落地；重发只算一次',async()=>{
 const s=fixture(),p=s.players[1];grant(s,'B',2000);
 const requestId=crypto.randomUUID(),eggs=summon(s,'B',10,rolls(.9999,0),requestId);
 assert.equal(eggs.length,10);assert.equal(petCoinBalance(s,'B'),1000);
 const h=holding(p),got=h.items.filter(x=>x.summon);
 assert.equal(got.length,10);assert.ok(got.every(x=>x.source==='shop'&&x.price===100&&x.storage==='stored'&&!x.hatchedAt));
 assert.equal(h.nest,got[0].id,'孵化巢空着，第一颗直接开始孵');
 assert.deepEqual(h.summon?.log.map(x=>x.id),[requestId]);assert.equal(h.summon?.misses,10);assert.equal(h.summon?.total,10);
 assert.equal(s.treasureLedger.filter(r=>r.requestId===requestId).length,1);assert.equal(s.treasureLedger.at(-1)!.reason,'灵蛋召唤·十连');
 const audit=s.audits.at(-1)!;assert.equal(audit.action,'petSummon');assert.equal((audit.changes as {eggs:unknown[]}).eggs.length,10);
 // 重发：不再扣币发蛋
 assert.deepEqual(summon(s,'B',10,rolls(0,0),requestId),eggs);
 assert.equal(petCoinBalance(s,'B'),1000);assert.equal(h.items.length,10);
 // 走命令入口，副宗主和球友都能召（对所有人开放）
 grant(s,'D',100);
 await apply(s,acct(s,'D'),'petSummon',{count:1,expectedPrice:100,requestId:crypto.randomUUID()},t0);
 assert.equal(holding(s.players[3]).items.length,1);assert.equal(petCoinBalance(s,'D'),0);
 assert.ok(petSelfActions.includes('petSummon'));
});

test('灵兽币不够、价格变了、仓库放不下：整次不召，什么都不变',()=>{
 const s=fixture(),p=s.players[1];grant(s,'B',950);
 const before=JSON.stringify(s);
 assert.throws(()=>summon(s,'B',10),/灵兽币不足：十连要 1000/);
 assert.throws(()=>petSummon(s,acct(s,'B'),{count:1,expectedPrice:50,requestId:crypto.randomUUID()},t0),/409: 灵蛋召唤价格已更新/);
 assert.throws(()=>petSummon(s,acct(s,'B'),{count:3,expectedPrice:100,requestId:crypto.randomUUID()},t0));
 const h=holding(p);for(let i=0;i<petStorageLimit-5;i++)h.items.push({id:'e'+i,kind:'fire',at:t0,source:'shop',affinity:0,storage:'stored'});
 const full=JSON.stringify(s);
 assert.throws(()=>summon(s,'B',10),/仓库只剩 5 格，放不下 10 颗灵蛋/);
 assert.equal(JSON.stringify(s),full);
 summon(s,'B',1,rolls(.5,0));assert.equal(petCoinBalance(s,'B'),850,'单抽放得下');
 assert.notEqual(JSON.stringify(s),before);
 // 请求编号已经用在别的地方
 const used=crypto.randomUUID();treasureGrant(s,acct(s,'A'),{currency:'pet',playerId:'B',amount:1,reason:'测试',requestId:used},t0);
 assert.throws(()=>petSummon(s,acct(s,'A'),{count:1,expectedPrice:100,requestId:used},t0),/已经用于其他操作/);
});

test('页面：价格、保底还差几次、概率，召唤记录新的在前、只留最近 30 颗',()=>{
 const s=fixture();grant(s,'B',100000);
 let v=view(s,'B').summon;
 assert.deepEqual([v.price,v.ten,v.pity,v.left,v.total,v.log.length],[100,10,40,40,0,0]);
 for(let i=0;i<3;i++)summon(s,'B',10,rolls(.9999,0));
 v=view(s,'B').summon;
 assert.equal(v.left,10,'十连保的是 SR，不算出了');assert.equal(v.total,30);assert.equal(v.log.length,3);
 const lastTen=v.log[0].id;
 for(let i=0;i<9;i++)summon(s,'B',1,rolls(.9999,0));
 v=view(s,'B').summon;
 assert.equal(v.left,1,'连续 39 次没出：下一次必出');
 assert.equal(v.log.reduce((n,x)=>n+x.eggs.length,0),29,'超过 30 颗就丢掉最早的一次');assert.equal(v.log.length,11);assert.equal(v.log[9].id,lastTen);
 assert.ok(v.log[0].at>=v.log[1].at);
 summon(s,'B',1,rolls(.9999,0));v=view(s,'B').summon;
 assert.equal(v.left,40);assert.equal(v.log[0].eggs[0].guaranteed,true);assert.equal(petRarity[v.log[0].eggs[0].kind as PetKind],'SSR');
 assert.deepEqual(summonView(undefined).left,40);
});

test('召出的灵蛋卖回宗门得 50',()=>{
 const s=fixture();grant(s,'B',100);
 summon(s,'B',1,rolls(.5,0));
 const egg=holding(s.players[1]).items[0];
 assert.equal(view(s,'B').eggs.find(x=>x.id===egg.id)?.sellPrice,50);
 petEggSell(s,acct(s,'B'),{petId:egg.id,requestId:crypto.randomUUID()},t0+1);
 assert.equal(petCoinBalance(s,'B'),50);
});

test('商店里的七种灵蛋全部停售：谁都买不了，不扣币；页面不再列出；以前买的请求重发仍返回那颗',()=>{
 const s=fixture();grant(s,'B',5000);grant(s,'A',5000);
 s.settings.petRaid={id:'j',event:'jiuying',endAt:t0-1} as never;
 for(const id of ['A','B'])for(const egg of petEggKinds){
  assert.throws(()=>petEggBuy(s,acct(s,id),{egg,expectedPrice:100,requestId:crypto.randomUUID()},t0),/停售|已下架/,egg);
 }
 assert.equal(petCoinBalance(s,'B'),5000);assert.equal(holding(s.players[1]).items.length,0);
 const v=view(s,'B') as Record<string,unknown>;
 for(const key of ['eggPrice','eggOdds','shanhaiEgg','beastEgg','zodiacEgg','kunlunEgg','xiongshuiEgg','pokeEgg'])assert.ok(!(key in v),key);
 const requestId=crypto.randomUUID(),old=petEggBuy(s,acct(s,'B'),{expectedPrice:50,requestId},t0,()=>0,{onSale:true});
 assert.equal(petEggBuy(s,acct(s,'B'),{expectedPrice:50,requestId},t0),old,'停售以前的请求重发不报错');
});

test('模拟：平均约 1135 灵兽币出一只 SSR 或 SP，最多 40 次；买了就卖、孵出返魂都不赚',()=>{
 let seed=20261221;const random=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
 let misses=0,pulls=0,high=0,gap=0,maxGap=0,soul=0;
 while(pulls<200000){const r=summonDraw(misses,10,random);misses=r.misses;pulls+=10;
  for(const e of r.eggs){gap++;soul+=petSoulCoins(e.kind);if(e.rarity==='SSR'||e.rarity==='SP'){high++;maxGap=Math.max(maxGap,gap);gap=0}}}
 const perHigh=pulls*rule.price/high;
 assert.ok(perHigh>1050&&perHigh<1250,String(perHigh));assert.ok(maxGap<=40);
 assert.ok(soul/pulls<rule.price-20,'返魂平均 '+soul/pulls);
 assert.ok(Math.floor(rule.price/2)<rule.price,'卖蛋得一半');
});
