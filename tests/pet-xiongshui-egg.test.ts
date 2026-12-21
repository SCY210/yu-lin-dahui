import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,type State} from '../lib/domain/types';
import {apply} from '../lib/domain/commands';
import {petCoinBalance,treasureGrant} from '../lib/domain/treasure-shop';
import {kunlunEggPriceOf,xiongshuiEggPriceOf,eggKindOf,eggOf,eggSellPriceOf,holding,kunlunEggOpen,petEggBuy,petEggBuyInput,petEggSell,petView,raidEggLocked,xiongshuiEggOpen,type PetRecord} from '../lib/domain/pets';
import {manualGiftKind,petEggKinds,petKunlunEggOdds,petXiongshuiEggOdds,petXiongshuiEggPrice,petKunlunEggPrice,xiongshuiPetKinds} from '../lib/domain/pet-catalog';
import {petRaidStart,petRaidStop} from '../lib/domain/pet-raid';
import {realmLedger} from '../lib/domain/realm-rating';

// 凶水灵蛋（2026-12-15 宗主「跟以前一样，结束了就会上线新蛋，什么时候打完什么时候上线」）
const t0=Date.parse('2026-12-15T08:00:00Z'),hour=3600000;
function fixture(){
 const s=emptyState();s.settings.initialized=true;
 for(const id of ['A','B','C']){s.players.push({id,name:id,ownerId:id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''});s.accounts.push({id,email:'',role:id==='A'?'admin':'member',playerId:id})}
 s.settings.ownerAccountId='A';
 return s;
}
const acct=(s:State,id:string)=>s.accounts.find(a=>a.id===id)!;
const view=(s:State,id:string,now:number)=>petView(s,acct(s,id),realmLedger(s,now).byPlayer.get(id),now);
const buy=(s:State,id:string,now:number,price=petXiongshuiEggPrice,random?:()=>number)=>petEggBuy(s,acct(s,id),{egg:'xiongshui',expectedPrice:price,requestId:crypto.randomUUID()},now,random,{onSale:true});
// 2026-12-21 起灵蛋全部停售（只剩灵蛋召唤）：buy 用 onSale 摆出停售以前的买法，商店不再列出凶水灵蛋

test('凶水灵蛋概率：凶水八宠合计 100%，九婴、金乌稀有合计 3.5%，九婴最稀有（更强），其余六只均分',()=>{
 assert.deepEqual(petXiongshuiEggOdds.map(o=>o.kind),xiongshuiPetKinds);
 assert.ok(Math.abs(petXiongshuiEggOdds.reduce((n,o)=>n+o.chance,0)-1)<1e-9,'合计为 1');
 const p=(k:string)=>petXiongshuiEggOdds.find(o=>o.kind===k)!.chance,rare=p('jiuying')+p('jinwu');
 assert.ok(rare>=0.03-1e-9&&rare<=0.04+1e-9&&p('jinwu')<=0.02+1e-12,'九婴、金乌合计 '+rare);
 assert.ok(p('jiuying')<p('jinwu'),'九婴比金乌更稀有');
 assert.equal(Math.min(...petXiongshuiEggOdds.map(o=>o.chance)),p('jiuying'),'九婴最稀有');
 const rest=petXiongshuiEggOdds.filter(o=>o.kind!=='jiuying'&&o.kind!=='jinwu');
 assert.equal(rest.length,6);for(const o of rest)assert.ok(Math.abs(o.chance-rest[0].chance)<1e-12,o.kind+' 均分');
 assert.ok(rest[0].chance>p('jinwu'));
 assert.deepEqual(petXiongshuiEggOdds.map(o=>[o.kind,Math.round(o.chance*1000)/10]),[['fengxi',16.1],['dafeng',16.1],['xiushe',16.1],['yayu',16.1],['zaochi',16.1],['jiuying',1.5],['jinwu',2],['tiangou',16.1]]);
 assert.ok(petXiongshuiEggPrice>=petKunlunEggPrice,'默认价格不低于昆仑灵蛋');
 assert.ok(petEggKinds.includes('xiongshui'));
 assert.equal(petEggBuyInput.safeParse({egg:'xiongshui',expectedPrice:250,requestId:crypto.randomUUID()}).success,true);
 assert.ok(Math.abs(petKunlunEggOdds.reduce((n,o)=>n+o.chance,0)-1)<1e-9,'昆仑灵蛋不变');
});

test('凶水八宠都出自凶水灵蛋（卖蛋价按它算），宗主可以赠送',()=>{
 const s=fixture();
 for(const kind of xiongshuiPetKinds){
  assert.equal(eggKindOf(kind),'xiongshui',kind);assert.ok(manualGiftKind(kind),kind+' 宗主可以赠送');
  assert.equal(eggSellPriceOf(s,{id:'x',kind,source:'raid',at:t0} as unknown as PetRecord),petXiongshuiEggPrice/2,'没有买价的按凶水灵蛋价格的一半');
 }
 assert.equal(eggKindOf('baize'),'kunlun');assert.equal(eggKindOf('wolf'),'kunlun');assert.equal(eggKindOf('fire'),'spirit');assert.equal(eggKindOf('pikachu'),'poke');
 assert.equal(eggOf(s,'xiongshui').name,'凶水灵蛋');
});

test('上架时机：最新一场是凶水 · 九婴而且已经结束（打赢、宗主结束或到结束时间）才卖；活动进行中不卖；昆仑灵蛋照旧',()=>{
 const s=fixture();
 treasureGrant(s,acct(s,'A'),{currency:'pet',playerId:'B',amount:2000,reason:'测试',requestId:crypto.randomUUID()},t0);
 // 没有首领战
 assert.equal(xiongshuiEggOpen(s,t0),false);assert.ok(!('xiongshuiEgg' in view(s,'B',t0)));
 assert.equal(xiongshuiEggPriceOf(s),250);
 assert.throws(()=>buy(s,'B',t0),/凶水 · 九婴首领战结束以后/);
 // 昆仑那场：进行中、结束以后都不卖凶水灵蛋
 for(const r of [{endAt:t0+hour},{endAt:t0-1},{endAt:t0+hour,wonAt:t0-1},{endAt:t0+hour,stoppedAt:t0-1}]){
  s.settings.petRaid={id:'k',...r} as never;
  assert.equal(xiongshuiEggOpen(s,t0),false,JSON.stringify(r));assert.ok(!('xiongshuiEgg' in view(s,'B',t0)));
  assert.equal(kunlunEggOpen(s,t0),r.endAt<t0||'wonAt' in r||'stoppedAt' in r,'昆仑灵蛋照旧 '+JSON.stringify(r));
 }
 // 九婴活动进行中：不卖凶水灵蛋，昆仑灵蛋照常（kunlunEggOpen 不变）
 s.settings.petRaid={id:'j',event:'jiuying',endAt:t0+hour} as never;
 assert.equal(xiongshuiEggOpen(s,t0),false);assert.ok(!('xiongshuiEgg' in view(s,'B',t0)));assert.equal(kunlunEggOpen(s,t0),true);
 assert.throws(()=>buy(s,'B',t0),/结束以后才上架/);
 // 打完立刻上架：打赢、宗主结束、到了结束时间（正好那一刻）
 for(const r of [{endAt:t0+hour,wonAt:t0-1},{endAt:t0+hour,stoppedAt:t0-1},{endAt:t0}]){
  s.settings.petRaid={id:'j',event:'jiuying',...r} as never;
  assert.equal(xiongshuiEggOpen(s,t0),true,JSON.stringify(r));
  assert.ok(!('xiongshuiEgg' in view(s,'B',t0)),'停售以后商店不再列出');
  assert.equal(kunlunEggOpen(s,t0),true);
 }
 assert.equal(xiongshuiEggOpen({settings:{...s.settings,petRaid:{id:'j',event:'jiuying',endAt:t0} as never}},t0-1),false,'结束前一刻还不卖');
 const first=buy(s,'B',t0,250,()=>0),rare=buy(s,'B',t0,250,()=>0.81),gold=buy(s,'B',t0,250,()=>0.83);
 assert.deepEqual([first.kind,first.source,first.price,rare.kind,gold.kind],['fengxi','shop',250,'jiuying','jinwu']);
 assert.equal(petCoinBalance(s,'B'),2000-3*250);assert.equal(s.treasureLedger.at(-1)!.reason,'凶水灵蛋');
 assert.throws(()=>buy(s,'B',t0,100),/409: 凶水灵蛋价格已更新/);
 assert.throws(()=>petEggBuy(s,acct(s,'B'),{egg:'xiongshui',expectedPrice:250,requestId:crypto.randomUUID()},t0),/凶水灵蛋已经停售，新灵蛋请到灵宠园「灵蛋召唤」/,'九婴打完也不卖');
 assert.equal(petCoinBalance(s,'B'),2000-3*250);
});

test('真走一遍：宗主开九婴，进行中不卖，宗主结束后马上上架；之后再开一场首领战，打完以前又不卖',()=>{
 const s=fixture(),owner=acct(s,'A');
 petRaidStart(s,owner,{event:'jiuying',endAt:t0+2*hour},t0);
 assert.ok(!('xiongshuiEgg' in view(s,'B',t0+1)));
 petRaidStop(s,owner,{},t0+hour);
 assert.equal(xiongshuiEggOpen(s,t0+hour),true);assert.ok(!('xiongshuiEgg' in view(s,'B',t0+hour)),'停售：打完也不列出');
 petRaidStart(s,owner,{endAt:t0+5*hour},t0+2*hour);
 assert.equal(xiongshuiEggOpen(s,t0+2*hour),false,'最新一场不是九婴');
});

test('宗主改凶水灵蛋价格；副宗主不能改',async()=>{
 const s=fixture(),owner=acct(s,'A');s.accounts[2].role='admin';
 petRaidStart(s,owner,{event:'jiuying',endAt:t0-hour},t0-2*hour);petRaidStop(s,owner,{},t0-hour-1);
 await assert.rejects(apply(s,acct(s,'C'),'petPotionPrice',{heal:20,revive:40,xiongshuiEgg:1},t0),/只有宗主/);
 await apply(s,owner,'petPotionPrice',{heal:20,revive:40,xiongshuiEgg:150},t0);
 assert.equal(xiongshuiEggPriceOf(s),150);
 assert.equal(kunlunEggPriceOf(s),100,'昆仑灵蛋保持自己的价格');
 assert.match(s.audits.at(-1)!.reason,/凶水灵蛋 150/);
 await apply(s,owner,'petPotionPrice',{heal:20,revive:40},t0);assert.equal(xiongshuiEggPriceOf(s),150,'旧页面不带这一项时保留');
});

test('首领战发的凶水灵蛋能卖（2026-12-16 宗主：卖不掉是 bug），按凶水灵蛋现价一半；昆仑首领战的蛋仍不能卖',()=>{
 const s=fixture(),b=acct(s,'B'),p=s.players.find(x=>x.id==='B')!,h=holding(p);
 const egg=(id:string,kind:string)=>({id,kind,source:'raid',at:t0} as unknown as PetRecord);
 h.items.push(egg('xs','jinwu'),egg('kl','baize'));
 assert.equal(raidEggLocked(egg('a','fengxi')),false);assert.equal(raidEggLocked(egg('b','baize')),true);
 const eggs=view(s,'B',t0).eggs??[];
 assert.equal(eggs.find(x=>x.id==='xs')?.sellPrice,petXiongshuiEggPrice/2,'凶水灵蛋有卖掉按钮');
 assert.ok(eggs.some(x=>x.id==='kl')&&eggs.find(x=>x.id==='kl')?.sellPrice===undefined,'昆仑的没有');
 petEggSell(s,b,{petId:'xs',requestId:crypto.randomUUID()},t0+1);
 assert.ok(!h.items.some(x=>x.id==='xs'));assert.equal(petCoinBalance(s,'B'),petXiongshuiEggPrice/2);
 assert.throws(()=>petEggSell(s,b,{petId:'kl',requestId:crypto.randomUUID()},t0+2),/昆仑首领战奖励的灵蛋不能卖/);
});
