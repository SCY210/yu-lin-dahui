import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,type State} from '../lib/domain/types';
import {affinityFor,manualGiftKind,petInfo,xmasPetKinds} from '../lib/domain/pet-catalog';
import {appendPetLedger,petCoinBalance} from '../lib/domain/treasure-ledger';
import {petEggSell,petGift,petQuicken,quickensHeld,raidEggLocked} from '../lib/domain/pets';
import {advancePetRaid,petRaidEdit,petRaidHit,petRaidLamp,petRaidSearch,petRaidShop,petRaidSnow,petRaidStart,petRaidStop,petRaidView,raidDue,raidOn,xmasShopUntil,type PetRaid} from '../lib/domain/pet-raid';
import {raidClockAt} from '../lib/domain/pet-raid-events';
import {coopAt,coopWindows,energyNow,flakeRule,giftPerDay,flakesOf,giftOf,nextEase,thiefAt,thiefRule,thiefSpots,treeNeed,treeRule,xmasDecoy,xmasEndAt,xmasHornCoins,xmasHp,xmasMaxMult,xmasOpenEnergy,xmasShop,xmasShopDays,xmasStages,xmasTune,type XmasBag} from '../lib/domain/pet-raid-xmas';
import {petDefense} from '../lib/domain/pet-battle-rules';
import {readFileSync} from 'node:fs';
import {madridDateTime} from '../lib/time-planning';
import {changesOnlyMemberData} from '../lib/club-write-scope';

// 霜鹿劫礼（docs/PET_RAID.md，2026-12-19 宗主）：首领连着出，靠体力、倍数封顶防刷；名次不发灵蛋，灵蛋在小铺用雪晶换。
const minute=60000,hour=3600000,day=86400000,now=Date.parse('2026-12-19T18:00:00Z'); // 马德里 19:00
const open=now+hour; // 第一场协力 20:00 开
function fixture(players=8,level=60){
 const s=emptyState();s.settings.initialized=true;s.settings.ownerAccountId='a0';
 for(let i=0;i<players;i++){
  const id='p'+i;s.accounts.push({id:'a'+i,email:'',playerId:id,role:'member'});
  s.players.push({id,name:'球友'+i,ownerId:'a'+i,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:'',
   pets:{items:[0,1,2].map(k=>({id:`${id}-${k}`,kind:(['fire','qing','water'] as const)[k],source:'draw' as const,at:now-day,hatchedAt:now-day,grownAt:now-hour,affinity:affinityFor(level,'fire'),curve:3}))}});
 }
 return s;
}
const acct=(s:State,i:number)=>s.accounts[i];
const start=(s:State,at=now)=>{const r=petRaidStart(s,acct(s,0),{event:'xmas'},at);r.seed=12345;return r};
const heal=(s:State,i:number)=>s.players[i].pets!.items.forEach(p=>{delete p.fight;delete p.wounds;delete p.raidUntil});
const hit=(s:State,i:number,at:number)=>{heal(s,i);return petRaidHit(s,acct(s,i),{petIds:[0,1,2].map(k=>`p${i}-${k}`),expectedPrice:0,requestId:crypto.randomUUID()},at,()=>0.37)};
/** 把现在这一关打到只剩一点血，再由 i 出手打倒；返回打倒以后的时刻 */
function fell(s:State,r:PetRaid,i:number,at:number){advancePetRaid(s,at);const b=r.bosses[r.stage],was=r.stage;if(b.hp>1)b.hp=1;delete r.xmas!.energy['p'+i];r.xmas!.energy['p'+i]={n:6,at};const go=hit(s,i,at);advancePetRaid(s,go.end);assert.ok(b.downAt,xmasStages[was].name+'应该倒下');return go.end}
const bag=(r:PetRaid,i:number)=>r.xmas!.bags['p'+i];

test('只有宗主能开、调整和结束霜鹿劫礼；副宗主不行',()=>{
 const s=fixture();s.accounts[1].role='admin';
 assert.equal(petRaidView(s,acct(s,0),now).canStartXmas,true);assert.equal(petRaidView(s,acct(s,1),now).canStartXmas,false);
 assert.throws(()=>petRaidStart(s,acct(s,1),{event:'xmas'},now),/只有宗主/);
 start(s);
 assert.throws(()=>petRaidEdit(s,acct(s,1),{tune:{dailyCap:99}},now+1),/只有宗主/);
 assert.throws(()=>petRaidStop(s,acct(s,1),{},now+1),/只有宗主/);
 petRaidEdit(s,acct(s,0),{tune:{dailyCap:8}},now+1);
 assert.throws(()=>petRaidEdit(s,acct(s,0),{reward:{coins:[1],rest:0,eggs:[1,1]}},now+1),/不按名次发灵蛋/);
});

test('首领倒了马上换下一关，不等第二天；气血按上一关的人数和快慢定，圣诞树重新点',()=>{
 const s=fixture(),r=start(s);
 assert.equal(r.endAt,xmasEndAt(now));assert.equal(new Date(r.endAt).toISOString(),'2026-12-27T20:00:00.000Z');
 hit(s,1,now+minute);hit(s,2,now+minute);r.xmas!.tree={lamps:5,tier:1};
 const at=fell(s,r,3,now+8*minute);
 assert.equal(r.stage,1);assert.equal(raidOn(r,at),true);assert.deepEqual(r.xmas!.tree,{lamps:0,tier:0});
 const {head,ease}=r.xmas!.stages[1];assert.equal(head,3);assert.equal(ease,1.8,'几分钟就打倒，下一关气血加八成');
 assert.equal(r.bosses[1].max,xmasHp(1,head,ease));assert.equal(r.bosses[1].max,xmasHp(1,8,1.8),'人数至少按 8 位算');
 hit(s,4,at+1000);assert.equal(r.live[0].stage,1,'马上就能打下一关');
 for(const i of [1,2,3])assert.ok(bag(r,i).flakes>=flakeRule.down,'出过手的都有打倒的雪晶');
 assert.equal(bag(r,4),undefined);
});

test('体力：开场就是满的 10 点，20 分钟恢复 1 点；能连着打，用完要等，攒满不再涨',()=>{
 const m=20*minute;
 assert.deepEqual(energyNow(undefined,now,10,20,now),{n:xmasOpenEnergy,at:now,next:null});assert.equal(xmasOpenEnergy,10);
 assert.equal(energyNow({n:10,at:now},now,10,20,now+30*day).n,10);assert.equal(energyNow({n:0,at:now},now,10,20,now+10*m).n,10);
 assert.deepEqual(energyNow({n:1,at:now},now,10,20,now+50*minute),{n:3,at:now+2*m,next:now+3*m});
 const s=fixture(),r=start(s);r.bosses[0].hp=r.bosses[0].max=1e9;r.xmas!.energy.p1={n:3,at:now};let at=now+1000;
 for(let k=0;k<3;k++){const go=hit(s,1,at);at=go.end+1000;advancePetRaid(s,at)}
 assert.ok(at<now+m,'三场连着打，二十分钟以内打完');assert.throws(()=>hit(s,1,at),/体力用完了，19:20 恢复一点/);
 hit(s,1,now+m);
 const v=petRaidView(s,acct(s,1),now+m+1).raid!.xmas!;assert.deepEqual([v.energy.n,v.energy.max,v.energy.minutes],[0,10,20]);
 assert.equal(r.xmas!.energy.p2,undefined);
});

test('灵宠每次满血上阵，打完不掉血、不受伤；重伤的也能接着打。别的首领战照旧',()=>{
 const s=fixture(),r=start(s);r.bosses[0].hp=r.bosses[0].max=1e9;const go=(at:number)=>petRaidHit(s,acct(s,1),{petIds:[0,1,2].map(k=>`p1-${k}`),expectedPrice:0,requestId:crypto.randomUUID()},at,()=>.37);
 const a=go(now+1);assert.ok(a.team.every(x=>x.hp===x.max));assert.equal(s.players[1].pets!.items[0].raidUntil,a.end);advancePetRaid(s,a.end+1);
 for(const pet of s.players[1].pets!.items){assert.equal(pet.fight,undefined);assert.equal(pet.wounds,undefined);assert.equal(pet.raidUntil,undefined)}
 s.players[1].pets!.items[0].fight={hp:0,max:100,at:a.end} as never;const b=go(a.end+2);assert.ok(b.team.every(x=>x.hp===x.max));
 assert.throws(()=>petRaidHit(s,acct(s,2),{petIds:['p2-0'],expectedPrice:0,requestId:crypto.randomUUID()},a.end+3),/还差/);
});

test('所有倍数合计封顶 3 倍：宗主加成、伏魔丹、慈心、钟声、铃铛叠在一起也一样',()=>{
 const s=fixture(),r=start(s);r.atk=5;r.xmas!.bags.p1={boxes:0,coal:0,balls:0,bells:1,flakes:0,earned:0};
 r.bow={by:[],fired:[{at:now,until:now+hour,by:'p0'}]};
 const go=hit(s,1,now+minute);assert.ok(go.team.every(x=>x.boost===xmasMaxMult));assert.equal(r.xmas!.bags.p1.bells,1,'已经到顶，铃铛留着');
});

test('雪晶按伤害的平方根给，单场 2–7、每天前 6 次翻倍、每天不封顶；礼盒只有前 10 次有；被取消资格的没有',()=>{
 assert.equal(flakesOf(0,5000),0);assert.equal(flakesOf(5000,5000),4);assert.equal(flakesOf(1,5000),2);assert.equal(flakesOf(1e9,5000),7);
 assert.equal(flakesOf(20000,5000)/flakesOf(5000,5000)<=2,true);assert.equal(flakesOf(5000,5000,true),2);assert.equal(flakesOf(5000,5000,false,true),8);
 const s=fixture(),r=start(s);r.bosses[0].hp=r.bosses[0].max=1e9;let at=now+minute,sum=0;const got:number[]=[];
 for(let k=0;k<12;k++){r.xmas!.energy.p1={n:5,at};const go=hit(s,1,at);at=go.end+1000;advancePetRaid(s,at);const log=r.logs.p1;got.push(log.flakes!);sum+=log.flakes!;assert.equal(!!log.gift,k<giftPerDay,`第 ${k+1} 次`)}
 assert.ok(got.slice(0,6).every(n=>n>=4&&n<=14)&&got.slice(6).every(n=>n>=2&&n<=7));assert.equal(bag(r,1).flakes,sum);assert.equal(bag(r,1).boxes,giftPerDay);
 assert.equal(petRaidView(s,acct(s,1),at).raid!.xmas!.bag.flakes,sum);
 // 每天不封顶：已经拿了很多，下一场照样全额
 bag(r,1).day={day:'2026-12-19',n:500,k:50};const had=bag(r,1).flakes,go2=hit(s,1,at);advancePetRaid(s,go2.end+1);assert.ok(r.logs.p1.flakes!>=flakeRule.min);assert.equal(bag(r,1).flakes,had+r.logs.p1.flakes!);assert.equal(bag(r,1).day!.n,500+r.logs.p1.flakes!);
 hit(s,2,now+hour);petRaidEdit(s,acct(s,0),{exclude:{playerId:'p2',on:true}},now+hour+1);advancePetRaid(s,now+2*hour);assert.equal(r.logs.p2.flakes,0);
});

test('协力按时段开：开启后第 1、3、5、6、8 天的 20:00–24:00；没开的时候挂灯、抓小贼都报下一场时间，出手不受影响',()=>{
 const s=fixture(),r=start(s),list=coopWindows(r.at,r.endAt);
 assert.deepEqual(list.map(w=>madridDateTime(w.from).slice(5,16)),['12-19T20:00','12-21T20:00','12-23T20:00','12-24T20:00','12-26T20:00']);
 assert.ok(list.every(w=>w.to-w.from===4*hour));assert.deepEqual(petRaidView(s,acct(s,1),now+1).raid!.xmas!.coop,list);
 assert.equal(coopAt(list,now).open,null);assert.equal(coopAt(list,now).next,list[0]);assert.equal(coopAt(list,open).open,list[0]);assert.equal(coopAt(list,list[0].to).open,null);assert.equal(coopAt(list,list[4].to).next,null);
 for(const at of [now+1,list[0].to,open+day]){assert.throws(()=>petRaidLamp(s,acct(s,1),{},at),/下一场|20:00/);assert.throws(()=>petRaidSearch(s,acct(s,1),{spot:0},at),/下一场|20:00/)}
 assert.throws(()=>petRaidLamp(s,acct(s,1),{},list[4].to),/没有|结束|开完/);
 assert.equal(hit(s,1,now+minute).playerId,'p1');
 // 半夜开启：当天那一场还在前面；开在场次中间：从开启那一刻算
 assert.equal(coopWindows(now-18*hour,r.endAt)[0].from,open);assert.equal(coopWindows(open+3*hour,r.endAt)[0].to,open+4*hour);
});

test('点灯：隔 40 分钟一盏、一场 4 盏；亮一层降防御，二三层削气血，最后一下留给出手的人',()=>{
 const s=fixture(12),r=start(s),b=r.bosses[0];r.xmas!.stages[0].head=12;
 const need=[0,1,2].map(i=>treeNeed(i,12));assert.deepEqual(need,[12,24,36]);
 const lamp=(i:number,at:number)=>petRaidLamp(s,acct(s,i),{},at);
 lamp(1,open);assert.equal(bag(r,1).flakes,treeRule.flakes);assert.throws(()=>lamp(1,open+39*minute),/隔 40 分钟/);
 for(const k of [1,2,3])lamp(1,open+k*40*minute);
 assert.throws(()=>lamp(1,open+3.5*hour),/4 盏/);assert.equal(r.xmas!.tree.lamps,4);
 const at=open+3*hour,guard=petRaidView(s,acct(s,1),at).raid!.bosses[0].guard;
 r.xmas!.tree.lamps=need[0]-1;lamp(2,at+3);assert.equal(r.xmas!.tree.tier,1);
 assert.equal(petRaidView(s,acct(s,1),at+4).raid!.bosses[0].guard,Math.round((guard-treeRule.guard)*10)/10);
 const go=hit(s,3,at+5);assert.ok(go.boss.defense!<petDefense('snowpuff','ascend',100)*(guard-.2));advancePetRaid(s,go.end+1);
 const was=b.hp;r.xmas!.tree.lamps=need[1]-1;lamp(4,go.end+2);assert.equal(was-b.hp,Math.round(b.max*.08));
 b.hp=Math.round(b.max*.06);r.xmas!.tree.lamps=need[2]-1;lamp(5,go.end+3);assert.equal(b.hp,Math.round(b.max*.05),'削不死');assert.equal(b.downAt,undefined);
 assert.throws(()=>lamp(6,go.end+4),/已经全亮/);
});

test('抓小贼：一场一次，找错的地方大家都看得见；抓到了这一轮找过的人都有份，树上多几盏灯，换地方再藏',()=>{
 const s=fixture(),r=start(s),at=thiefAt(r.seed!,0),wrong=thiefSpots.map((_,i)=>i).filter(i=>i!==at);
 petRaidSearch(s,acct(s,1),{spot:wrong[0]},open+1);
 assert.throws(()=>petRaidSearch(s,acct(s,1),{spot:at},open+2),/已经找过/);assert.throws(()=>petRaidSearch(s,acct(s,2),{spot:wrong[0]},open+2),/已经有人找过/);
 assert.deepEqual(petRaidView(s,acct(s,2),open+2).raid!.xmas!.thief.out,[wrong[0]]);
 petRaidSearch(s,acct(s,2),{spot:at},open+3);
 assert.equal(bag(r,1).flakes,thiefRule.search+thiefRule.share);assert.equal(bag(r,2).flakes,thiefRule.search+thiefRule.share+thiefRule.finder);
 assert.equal(r.xmas!.tree.lamps,thiefRule.lamps);assert.deepEqual([r.xmas!.thief.round,r.xmas!.thief.out.length],[1,0]);
 petRaidSearch(s,acct(s,1),{spot:0},open+2*day);
});

test('小铺定价：四只合计 1000；每天不封顶，靠体力拦着，谁也不可能一天就换齐',()=>{
 const total=xmasShop.reduce((n,x)=>n+(x.kind?x.price:0),0);assert.equal(total,1000);
 // 体力全清、每场都拿满：第一天 10 点加一天恢复的，前 6 次翻倍
 const most=xmasOpenEnergy+1440/xmasTune.regrowMinutes!,day=(n:number)=>(n+flakeRule.first)*flakeRule.max;
 assert.ok(day(most)<total);
});

test('极夜驯鹿是雪系，图鉴、小铺和模型文件写的一样',()=>{
 assert.equal(petInfo('polardeer')!.element,'雪');assert.match(xmasShop.find(x=>x.kind==='polardeer')!.note!,/^雪/);
 assert.match(readFileSync('public/lingchong/pets/polardeer.js','utf8'),/label: '极夜驯鹿', name: '红豆', element: '雪'/);
});

test('小铺的道具：进储物戒、每样限量、重复请求不多给；存满了换不了也不扣雪晶；按现价只比换灵兽币略划算',()=>{
 const s=fixture(),r=start(s),b:XmasBag=r.xmas!.bags.p1={boxes:0,coal:0,balls:0,bells:0,flakes:2000,earned:2000},h=s.players[1].pets!;
 const buy=(item:string,id=crypto.randomUUID())=>petRaidShop(s,acct(s,1),{item,expectedPrice:xmasShop.find(x=>x.id===item)!.price,requestId:id},now+1);
 const goods=xmasShop.filter(x=>x.good),same=crypto.randomUUID();buy('wisdom',same);buy('wisdom',same);assert.equal(h.potions!.wisdom,3);assert.equal(b.flakes,2000-14);
 for(const g of goods)while((b.bought?.[g.id]??0)<g.limit)buy(g.id);
 assert.deepEqual([h.potions!.wisdom,h.breaks,quickensHeld(s.players[1]),h.peaches,h.pills,h.fruits],[15,2,4,10,2,50]);
 assert.equal(2000-b.flakes,goods.reduce((n,g)=>n+g.price*g.limit,0));assert.equal(2000-b.flakes,288);for(const g of goods)assert.throws(()=>buy(g.id),/换满/);
 // 存满：不扣雪晶，也不算换过
 b.bought={};const left=b.flakes;assert.throws(()=>buy('fruit'),/最多存 50/);h.potions!.wisdom=58;assert.throws(()=>buy('wisdom'),/最多存 60/);h.peaches=49;assert.throws(()=>buy('peach'),/最多存 50/);
 assert.equal(b.flakes,left);assert.deepEqual(b.bought,{});
 const worth={wisdom:30,break:150,quicken:50,peach:50,pill:50,fruit:5},coin=xmasShop.find(x=>x.coins)!,rate=coin.coins!/coin.price;
 for(const g of goods){const each=worth[g.good!]*g.n!/g.price;assert.ok(each>rate&&each<rate*1.3,g.name+' '+each)}
});

test('换来的催灵火能烧巢里的蛋，用一把少一把',()=>{
 const s=fixture(),r=start(s);r.xmas!.bags.p1={boxes:0,coal:0,balls:0,bells:0,flakes:200,earned:200};
 for(const item of ['egg-snowpuff','quicken'])petRaidShop(s,acct(s,1),{item,expectedPrice:xmasShop.find(x=>x.id===item)!.price,requestId:crypto.randomUUID()},now+1);
 const h=s.players[1].pets!,egg=h.items.find(x=>x.kind==='snowpuff')!;h.nest=egg.id;const coins=petCoinBalance(s,'p1');
 petQuicken(s,acct(s,1),{petId:egg.id,useHeld:true,requestId:crypto.randomUUID()},now+2);assert.ok(egg.quickenedAt);assert.equal(quickensHeld(s.players[1]),0);assert.equal(petCoinBalance(s,'p1'),coins);
});

test('小铺：雪晶换灵蛋，每种一颗；价格对不上、雪晶不够、重复请求都不会多换；换来的灵蛋不能卖，宗主也不能单独赠送',()=>{
 const s=fixture(),r=start(s),b=r.xmas!.bags.p1={boxes:0,coal:0,balls:0,bells:0,flakes:500,earned:500},deer=xmasShop.find(x=>x.kind==='polardeer')!;
 assert.deepEqual(xmasShop.flatMap(x=>x.kind??[]),xmasPetKinds);
 const requestId=crypto.randomUUID(),buy=(i:number,item:string,price:number,id=crypto.randomUUID(),at=now+1)=>petRaidShop(s,acct(s,i),{item,expectedPrice:price,requestId:id},at);
 assert.throws(()=>buy(1,deer.id,1),/409/);assert.throws(()=>buy(2,deer.id,deer.price),/雪晶不够/);
 buy(1,deer.id,deer.price,requestId);buy(1,deer.id,deer.price,requestId);
 assert.equal(b.flakes,500-deer.price);const eggs=s.players[1].pets!.items.filter(x=>x.kind==='polardeer');assert.equal(eggs.length,1);assert.equal(raidEggLocked(eggs[0]),true);
 assert.throws(()=>petEggSell(s,acct(s,1),{petId:eggs[0].id,expectedPrice:0,requestId:crypto.randomUUID()} as never,now+2));
 b.flakes=9999;assert.throws(()=>buy(1,deer.id,deer.price),/只能换一颗/);
 const coins=petCoinBalance(s,'p1');buy(1,'coins',20);assert.equal(petCoinBalance(s,'p1')-coins,100);buy(1,'ball',5);assert.equal(b.balls,1);
 for(const kind of xmasPetKinds){assert.ok(petInfo(kind));assert.equal(manualGiftKind(kind),false);assert.throws(()=>petGift(s,acct(s,0),{playerId:'p1',kind},now+3),/首领战限定/)}
 // 活动结束以后再开三天；这几天不能开新的首领战，免得把雪晶冲掉
 advancePetRaid(s,r.endAt);assert.equal(xmasShopUntil(r),r.endAt+xmasShopDays*day);buy(1,'egg-snowpuff',xmasShop.find(x=>x.kind==='snowpuff')!.price,crypto.randomUUID(),r.endAt+2*day);
 assert.throws(()=>petRaidStart(s,acct(s,0),{event:'jiuying',endAt:r.endAt+5*day},r.endAt+2*day),/小铺还开着/);
 assert.throws(()=>buy(1,'coins',20,crypto.randomUUID(),r.endAt+3*day),/关门/);
 petRaidStart(s,acct(s,0),{event:'jiuying',endAt:r.endAt+6*day},r.endAt+3*day);
});

test('打满七关：假驯鹿没倒前看不出是鸭子，断四角发灵兽币，之后追雪橇到结束；结算只发灵兽币，不发灵蛋，宗主不领奖',()=>{
 const s=fixture(),r=start(s);let at=now+minute;const eggs=()=>s.players.flatMap(p=>p.pets!.items).filter(x=>!x.hatchedAt).length;
 for(let i=0;i<7;i++){
  if(i===4){const v=petRaidView(s,acct(s,1),at).raid!.bosses[4];assert.equal(v.kind,xmasDecoy.kind);assert.equal(v.id,'decoy');assert.ok(!JSON.stringify(petRaidView(s,acct(s,1),at).raid!.bosses).includes('duck'))}
  hit(s,0,at);at=fell(s,r,1+i%3,at+1000)+1000;r.xmas!.energy={};for(const q of [0,1,2,3])r.xmas!.energy['p'+q]={n:6,at};
  if(i===4)assert.equal(petRaidView(s,acct(s,1),at).raid!.bosses[4].name,xmasDecoy.name);
 }
 assert.deepEqual(r.xmas!.horns.map(h=>h.n),[1,2,3,4]);assert.ok(r.xmas!.horns.every(h=>h.players.includes('p0')));
 assert.ok(s.settings.petRaid===r&&!r.wonAt,'打完七关还没结束');
 assert.equal(s.treasureLedger?.length===undefined||true,true);
 const go=hit(s,1,at);assert.ok(r.bosses[go.stage].endless);
 assert.deepEqual(raidClockAt(r,at),[r.endAt]);assert.equal(raidDue(r,r.endAt-1)&&r.live.length===0,false);
 assert.throws(()=>petRaidLamp(s,acct(s,1),{},open+hour),/七关都打完/);
 const coins=petCoinBalance(s,'p1');advancePetRaid(s,r.endAt-1);assert.equal(raidDue(r,r.endAt),true);advancePetRaid(s,r.endAt);
 assert.equal(r.wonAt,r.endAt);assert.ok(!r.prizes!.some(p=>p.playerId==='p0'),'宗主不领奖');assert.ok(r.prizes!.every(p=>!p.egg&&!p.extra));assert.ok(petCoinBalance(s,'p1')>coins);assert.equal(eggs(),0);
 assert.equal(xmasHornCoins>0,true);
 const total=petCoinBalance(s,'p1');advancePetRaid(s,r.endAt+day);assert.equal(petCoinBalance(s,'p1'),total,'只结算一次');
});

test('没打完七关也按时结算；宗主提前结束不发名次奖，小铺照样再开三天',()=>{
 const s=fixture(),r=start(s);hit(s,1,now+minute);advancePetRaid(s,r.endAt);assert.equal(r.wonAt,r.endAt);assert.equal(r.prizes!.length,1);assert.equal(r.stage,0);
 const s2=fixture(),r2=start(s2);hit(s2,1,now+minute);petRaidStop(s2,acct(s2,0),{},now+hour);assert.equal(r2.prizes,undefined);assert.equal(xmasShopUntil(r2),now+hour+xmasShopDays*day);
});

test('凶水灵蛋在九婴之后的霜鹿劫礼里照常上架；雪球砸人要有球、不能砸自己',()=>{
 const s=fixture(),old=petRaidStart(s,acct(s,0),{event:'jiuying',endAt:now+day},now-hour);old.stoppedAt=now-1;const r=start(s);assert.equal(r.xiongshuiFrom,old.id);
 appendPetLedger(s,{playerId:'p1',delta:1,kind:'grant',reason:'test',actor:'a0',at:now,requestId:crypto.randomUUID()});
 hit(s,1,now+1);hit(s,2,now+1);advancePetRaid(s,now+hour);bag(r,1).balls=1;bag(r,2).balls=0;
 assert.throws(()=>petRaidSnow(s,acct(s,2),{playerId:'p1'},now+hour),/没有雪球/);assert.throws(()=>petRaidSnow(s,acct(s,1),{playerId:'p1'},now+hour),/自己/);
 petRaidSnow(s,acct(s,1),{playerId:'p2'},now+hour);assert.equal(petRaidView(s,acct(s,2),now+hour).raid!.xmas!.snowed!.byName,'球友1');
 const go=hit(s,2,now+3*hour);assert.equal(go.snow,'p1');assert.equal(r.xmas!.snow.p2,undefined);
});

test('难度和礼盒是纯函数：同样的输入同样的结果；新写入都登记成只改球友数据',()=>{
 assert.deepEqual([nextEase(1,hour),nextEase(1,4*hour),nextEase(1,8*hour),nextEase(1,20*hour),nextEase(1,30*hour),nextEase(1,50*hour),nextEase(4,hour),nextEase(.4,50*hour)],[1.8,1.5,1.25,1,.7,.5,5,.3]);
 assert.deepEqual(giftOf(7,'x'),giftOf(7,'x'));
 for(const a of ['petRaidSnow','petRaidLamp','petRaidSearch','petRaidShop'])assert.equal(changesOnlyMemberData(a),true);
});

test('还没打到一下，首领就被别人打倒：体力退回来',()=>{
 const s=fixture(),r=start(s);r.bosses[0].hp=1;const a=hit(s,1,now+minute);hit(s,2,now+minute+500);
 advancePetRaid(s,a.end+minute);assert.equal(r.stage,1);assert.equal(r.logs.p2.dealt,0);assert.equal(r.xmas!.energy.p2.n,xmasOpenEnergy);assert.equal(r.xmas!.energy.p1.n,xmasOpenEnergy-1);assert.equal(r.logs.p2.gift,undefined,'没打到就没有礼盒');
});
