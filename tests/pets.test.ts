import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,type Match,type State} from '../lib/domain/types';
import {apply} from '../lib/domain/commands';
import {treasureBalance,treasureGrant} from '../lib/domain/treasure-shop';
import {petStorage,petEggSell,petFeed,petStage,holding,type PetRecord,petHide,petClaimInput,petEggBuyInput,petAscend,petBreak,petCare,petCarry,petClaim,petFruitBuy,petDay,petDrawPool,petEggBuy,petEggOdds,petGift,petGiftRevoke,petGrow,petHatch,petNest,petNestOut,petPillBuy,petQuicken,petRename,petView,petWarm,companionGames,countedGames,hatchProgress} from '../lib/domain/pets';
import {realmLedger} from '../lib/domain/realm-rating';
import {levelFactor,petStats} from '../lib/domain/pet-battle-rules';
import {giftPackNotices,treasureGiftPack} from '../lib/domain/gift-packs';
import {petGardenView} from '../lib/domain/pet-garden';
import {migratePetLevelCurve,petRarityCurveSince} from '../lib/domain/pet-level-curve';
import {drawShanhaiEgg,shanhaiEggOdds,shanhaiPool,affinityFor,fedAffinity,levelProgress,petBreakItem,petCatalog,petLevel,petMaxLevel,petRaidKinds,petPokeEggOdds,petKunlunEggOdds,isRaidPet,plainAffinityFor,sameElement} from '../lib/domain/pet-catalog';
import {petBattle,petBattleView,petHp,hpRate} from '../lib/domain/pet-battle';
import {ropeBlock} from '../lib/domain/pet-capture';
import {projectClubState} from '../lib/club-view';
import {coinEpoch,coinFixture} from './helpers/automatic-coins-fixture';

const t0=Date.parse('2026-10-01T08:00:00Z'),hour=3600000,day=24*hour;
function fixture(){
 const s=emptyState();
 for(const id of ['A','B','C','D']){s.players.push({id,name:id,ownerId:id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''});s.accounts.push({id,email:'',role:id==='A'?'admin':'member',playerId:id})}
 s.settings.ownerAccountId='A';
 return s;
}
const acct=(s:State,id:string)=>s.accounts.find(a=>a.id===id)!;
test('山海三灵沿用宗主赠予，每人每种一只，不进入普通灵蛋和免费池',()=>{
 const s=fixture(),owner=acct(s,'A'),deputy=acct(s,'C');deputy.role='admin';
 for(const kind of ['fuzhu','bifang','dijiang'] as const){
  assert.ok(!petDrawPool.includes(kind)&&!petEggOdds.some(o=>o.kind===kind));
  assert.throws(()=>petGift(s,deputy,{playerId:'B',kind},t0),/只有宗主/);
  const egg=petGift(s,owner,{playerId:'B',kind},t0);
  assert.equal(egg.kind,kind);assert.equal(egg.source,'gift');
  assert.throws(()=>petGift(s,owner,{playerId:'B',kind},t0+1),/已经有/);
 }
});

/** n finished games for A and B against C and D, one an hour from `from`. */
function play(s:State,from:number,n:number){
 for(let i=0;i<n;i++){
  const at=from+i*hour,id='m'+s.matches.length;
  s.matches.push({id,eventId:'event-'+id,roundId:'round-'+id,courtId:'court',a:['A','B'],b:['C','D'],status:'complete',start:at,end:at+20*60000,scoreA:21,scoreB:10,games:[{a:21,b:10}],monthly:true,elo:true,locked:false,enteredBy:'A'} as Match);
 }
}
const gamesOf=(s:State,id:string,now:number)=>countedGames(s,realmLedger(s,now).byPlayer.get(id));
const view=(s:State,id:string,now:number)=>petView(s,acct(s,id),realmLedger(s,now).byPlayer.get(id),now);

test('each member draws one free egg from the common pets, it goes straight into the nest, and cannot be drawn again',()=>{
 const s=fixture(),a=acct(s,'B'),requestId=crypto.randomUUID();
 const pet=petClaim(s,a,{requestId},t0,()=>0.99);
 assert.ok(petDrawPool.includes(pet.kind));assert.equal(pet.kind,'water','the last of the pool for a draw near 1');
 assert.deepEqual(['qing','fire','water'],petDrawPool,'rare and gift pets are not in the draw');
 assert.equal(s.players[1].pets?.nest,pet.id);
 assert.equal(petClaim(s,a,{requestId},t0+1),pet,'the same request returns the same egg');
 assert.throws(()=>petClaim(s,a,{requestId:crypto.randomUUID()},t0+2),/已经领过/);
 assert.equal(s.players[1].pets?.items.length,1);
});

test('the egg hatches after six counted games in the nest, warming adds half a game once a day, and hatching is kept',()=>{
 const s=fixture(),a=acct(s,'B');
 const pet=petClaim(s,a,{requestId:crypto.randomUUID()},t0,()=>0);
 play(s,t0-5*hour,3);
 assert.equal(hatchProgress(pet,gamesOf(s,'B',t0+hour)),0,'games before the nest do not count');
 petWarm(s,a,{petId:pet.id},t0+hour);
 assert.throws(()=>petWarm(s,a,{petId:pet.id},t0+2*hour),/今天已经捂过/);
 play(s,t0+2*hour,5);
 const later=t0+day;
 assert.equal(hatchProgress(pet,gamesOf(s,'B',later)),5.5);
 assert.throws(()=>petHatch(s,a,{petId:pet.id},later),/还没孵好/);
 petWarm(s,a,{petId:pet.id},later);
 assert.equal(view(s,'B',later).items[0].canHatch,true);
 petHatch(s,a,{petId:pet.id},later);
 assert.equal(view(s,'B',later).items[0].stage,'baby');
 assert.equal(s.players[1].pets?.nest,undefined,'the nest is free again');
 assert.equal(view(s,'B',later).items[0].carried,true,'the first pet is carried at once');
 s.matches.forEach(m=>{m.status='cancelled'});
 assert.equal(view(s,'B',later).items[0].stage,'baby','a later correction does not un-hatch it');
});

test('care adds affinity up to each daily limit, and only for a hatched pet',()=>{
 const s=fixture(),a=acct(s,'B'),pet=petClaim(s,a,{requestId:crypto.randomUUID()},t0);
 assert.throws(()=>petCare(s,a,{petId:pet.id,tap:1},t0),/还没破壳/);
 pet.hatchedAt=t0;
 assert.equal(petCare(s,a,{petId:pet.id,tap:7,fruit:2},t0),7+10);
 assert.equal(petCare(s,a,{petId:pet.id,tap:7,fruit:5,catch:20,stroke:50},t0+hour),3+5+24+20,'clamped to 10 taps, 3 fruit, 8 catches and 20 strokes a day');
 assert.equal(petCare(s,a,{petId:pet.id,tap:5},t0+2*hour),0);
 assert.equal(petCare(s,a,{petId:pet.id,tap:5},t0+day),5,'a new Madrid day starts again');
 assert.equal(pet.affinity,17+52+5);
});

test('carrying counts companion games, changes once a day, and growth and 化形 need games, level and a 化形丹',()=>{
 const s=coinFixture(),owner=s.accounts[0],m=s.accounts[1],p=s.players.find(x=>x.id===m.playerId)!;
 treasureGrant(s,owner,{playerId:p.id,amount:1000,reason:'测试',requestId:crypto.randomUUID()},coinEpoch);
 const first=petClaim(s,m,{requestId:crypto.randomUUID()},coinEpoch,()=>0),second=petGift(s,owner,{playerId:p.id,kind:'duck'},coinEpoch);
 assert.throws(()=>petGift(s,owner,{playerId:p.id,kind:'duck'},coinEpoch),/已经有/);
 assert.throws(()=>petGift(s,owner,{playerId:p.id,kind:'cat'},coinEpoch),'only pets in the catalogue');
 assert.throws(()=>petGift(s,m,{playerId:p.id,kind:'axolotl'},coinEpoch),/只有宗主/);
 assert.equal(p.pets?.nest,first.id,'a gift waits in the ring while the nest is busy');
 petNest(s,m,{petId:second.id},coinEpoch);assert.equal(p.pets?.nest,second.id,'eggs can be swapped');
 first.hatchedAt=second.hatchedAt=coinEpoch;p.pets!.nest=undefined;
 petCarry(s,m,{petId:first.id},coinEpoch);
 petCarry(s,m,{petId:second.id},coinEpoch+hour);
 petCarry(s,m,{petId:first.id},coinEpoch+2*hour);petCarry(s,m,{petId:second.id},coinEpoch+3*hour);
 assert.equal(p.pets!.carry!.at(-1)!.petId,second.id,'no limit on changing who is carried');
 const carry=p.pets!.carry!;
 const fake=[60000,hour+60000,3*hour].map(d=>({start:coinEpoch+d})) as never[];
 assert.equal(companionGames(first,carry,fake),1);assert.equal(companionGames(second,carry,fake),2);
 assert.throws(()=>petGrow(s,m,{petId:second.id},coinEpoch),/还不能长大/);
 second.grownAt=coinEpoch;second.affinity=400;
 assert.throws(()=>petAscend(s,m,{petId:second.id},coinEpoch),/没有化形丹/);
 const before=treasureBalance(s,p.id),requestId=crypto.randomUUID();
 petPillBuy(s,m,{expectedPrice:50,requestId},coinEpoch);petPillBuy(s,m,{expectedPrice:50,requestId},coinEpoch);
 assert.equal(treasureBalance(s,p.id),before-50,'a repeated request is charged once');
 assert.equal(p.pets!.pills,1);
 assert.throws(()=>petAscend(s,m,{petId:second.id},coinEpoch),/还不能化形/);
 assert.throws(()=>petPillBuy(s,m,{expectedPrice:400,requestId:crypto.randomUUID()},coinEpoch),/价格已更新/);
 petRename(s,m,{petId:second.id,name:'嘎嘎'});assert.equal(second.name,'嘎嘎');
 assert.throws(()=>petRename(s,m,{petId:second.id,name:'一二三四五六七八九'}),/最多 8 个字/);
});

test('pet actions go through the command entry for members, and other members only see the carried pet',async()=>{
 const s=fixture(),b=acct(s,'B');
 await apply(s,b,'petClaim',{requestId:crypto.randomUUID()},t0);
 const pet=s.players[1].pets!.items[0];pet.hatchedAt=t0;s.players[1].pets!.carry=[{petId:pet.id,at:t0}];
 await apply(s,b,'petCare',{petId:pet.id,tap:2},t0);
 assert.equal(pet.affinity,2);
 await assert.rejects(()=>apply(s,b,'petGift',{playerId:'C',kind:'duck'},t0),/只有宗主/);
 const seenByC=projectClubState(structuredClone(s),acct(s,'C'),'2026-10',2026,t0);
 const shown=seenByC.players.find(x=>x.id==='B') as Record<string,unknown>;
 assert.equal('pets' in shown,false,'the records stay private');
 assert.deepEqual(shown.carriedPet,{kind:pet.kind,stage:'baby',level:1});
 assert.equal('giftablePets' in shown,false);
 assert.equal(seenByC.treasureShop.pets.items.length,0);
 const own=projectClubState(structuredClone(s),b,'2026-10',2026,t0);
 assert.equal(own.treasureShop.pets.items[0].affinity,2);
 const seenByOwner=projectClubState(structuredClone(s),acct(s,'A'),'2026-10',2026,t0).players.find(x=>x.id==='B') as Record<string,unknown>;
 assert.deepEqual(seenByOwner.giftablePets,['qing','fire','water','dragon','phoenix','qilin','tiger','turtle','kun','axolotl','duck','moon','fairy','psyduck','arceus','pikachu','fuzhu','bifang','dijiang','feiyue'],'the owner may give nonexclusive pets outside boss raids');
 assert.equal(petDay(Date.parse('2026-10-01T22:30:00Z')),'2026-10-02','days follow Madrid time');
});

test('a gift egg replaces the free egg, and the owner can take back a gift egg before it hatches',async()=>{
 const s=fixture(),owner=acct(s,'A'),c=acct(s,'C'),view=()=>projectClubState(structuredClone(s),c,'2026-10',2026,t0).treasureShop.pets;
 await apply(s,owner,'petGift',{playerId:'C',kind:'axolotl'},t0);
 await apply(s,owner,'petGift',{playerId:'C',kind:'duck'},t0+1);
 const h=s.players.find(x=>x.id==='C')!.pets!,[axolotl,duck]=h.items;
 assert.equal(h.nest,axolotl.id);assert.equal(view().canClaim,false);
 await assert.rejects(()=>apply(s,c,'petClaim',{requestId:crypto.randomUUID()},t0),/宗主赠予的灵蛋/);
 await assert.rejects(()=>apply(s,c,'petGiftRevoke',{playerId:'C',kind:'duck'},t0),/只有宗主/);
 const seen=()=>projectClubState(structuredClone(s),owner,'2026-10',2026,t0).players.find(x=>x.id==='C') as Record<string,unknown>;
 assert.deepEqual((seen().revocablePets as {kind:string}[]).map(x=>x.kind),['axolotl','duck']);
 // Taking back the egg in the nest moves the next unhatched egg in.
 await apply(s,owner,'petGiftRevoke',{playerId:'C',kind:'axolotl'},t0+2);
 assert.deepEqual(h.items.map(x=>x.kind),['duck']);assert.equal(h.nest,duck.id);assert.equal(duck.nestAt,t0+2);
 assert.deepEqual(seen().giftablePets,['qing','fire','water','dragon','phoenix','qilin','tiger','turtle','kun','axolotl','moon','fairy','psyduck','arceus','pikachu','fuzhu','bifang','dijiang','feiyue'],'a gift-only pet once each; the others again and again');
 assert.ok(s.audits.some(x=>x.action==='petGiftRevoke'));
 // any pet may be given, a common or rare one more than once; a gift-only one once
 await apply(s,owner,'petGift',{playerId:'B',kind:'dragon'},t0+2);await apply(s,owner,'petGift',{playerId:'B',kind:'dragon'},t0+2);
 assert.equal(s.players.find(x=>x.id==='B')!.pets!.items.filter(x=>x.kind==='dragon'&&x.source==='gift').length,2);
 await assert.rejects(()=>apply(s,owner,'petGift',{playerId:'C',kind:'duck'},t0+2),/已经有密探灵鸭/);
 await apply(s,owner,'petGift',{playerId:'B',kind:'moon'},t0+2);
 await assert.rejects(()=>apply(s,owner,'petGift',{playerId:'B',kind:'moon'},t0+2),/已经有广寒灵兔/);
 duck.hatchedAt=t0+3;h.nest=undefined;
 await assert.rejects(()=>apply(s,owner,'petGiftRevoke',{playerId:'C',kind:'duck'},t0),/已经破壳/);
 await assert.rejects(()=>apply(s,owner,'petGiftRevoke',{playerId:'C',kind:'qing'},t0),/没有这颗/);
 // With no gift left, a member who never claimed may take the free egg.
 delete h.items[0].hatchedAt;await apply(s,owner,'petGiftRevoke',{playerId:'C',kind:'duck'},t0);
 assert.equal(view().canClaim,true);
 await apply(s,c,'petClaim',{requestId:crypto.randomUUID()},t0);
 assert.equal(h.items.length,1);assert.equal(h.items[0].source,'draw');
});

test('宝阁灵蛋: 50 coins for a random egg by the posted odds, duplicates allowed, one charge per request, and a full ring refuses',()=>{
 const s=fixture(),b=acct(s,'B');treasureGrant(s,acct(s,'A'),{playerId:'B',amount:2000,reason:'测试',requestId:crypto.randomUUID()},t0);
 assert.ok(Math.abs(petEggOdds.reduce((n,o)=>n+o.chance,0)-1)<1e-9);
 assert.deepEqual(petEggOdds.filter(o=>['dragon','phoenix','qilin','tiger','turtle','kun'].includes(o.kind)).map(o=>Math.round(o.chance*1000)),[50,50,50,50,50,50]);
 assert.deepEqual(petEggOdds.filter(o=>petDrawPool.includes(o.kind)).map(o=>Math.round(o.chance*1000)),[233,233,233]);
 const requestId=crypto.randomUUID(),first=petEggBuy(s,b,{expectedPrice:50,requestId},t0,()=>0);
 assert.equal(first.kind,'qing');assert.equal(first.source,'shop');assert.equal(first.price,50);
 assert.equal(s.players[1].pets?.nest,first.id,'an empty nest takes the bought egg');
 assert.equal(petEggBuy(s,b,{expectedPrice:50,requestId},t0+1),first,'a resent request returns the same egg');
 assert.equal(treasureBalance(s,'B'),1950);
 assert.equal(petEggBuy(s,b,{expectedPrice:50,requestId:crypto.randomUUID()},t0,()=>0.01).kind,'qing','the same kind can come again');
 assert.equal(petEggBuy(s,b,{expectedPrice:50,requestId:crypto.randomUUID()},t0,()=>0.999).kind,'kun');
 assert.throws(()=>petEggBuy(s,b,{expectedPrice:250,requestId:crypto.randomUUID()},t0),/价格已更新/);
 assert.equal(view(s,'B',t0).eggPrice,50);assert.equal(view(s,'B',t0).holdLimit,26);
 const h=s.players[1].pets!;while(h.items.length<26)h.items.push({...h.items[0],id:'x'+h.items.length});
 assert.throws(()=>petEggBuy(s,b,{expectedPrice:50,requestId:crypto.randomUUID()},t0),/最多放 26/);
 const c=acct(s,'C');assert.throws(()=>petEggBuy(s,c,{expectedPrice:50,requestId:crypto.randomUUID()},t0),/羽币不足/);
 assert.equal(s.players[2].pets?.items.length??0,0,'nothing is given without the coins');
});

test('the owner takes back any unhatched egg: a bought one is refunded, a free one cannot be claimed again',()=>{
 const s=fixture(),owner=acct(s,'A'),b=acct(s,'B');treasureGrant(s,owner,{playerId:'B',amount:300,reason:'测试',requestId:crypto.randomUUID()},t0);
 const free=petClaim(s,b,{requestId:crypto.randomUUID()},t0,()=>0);
 const bought=petEggBuy(s,b,{expectedPrice:50,requestId:crypto.randomUUID()},t0+1,()=>0);
 assert.equal(treasureBalance(s,'B'),250);
 assert.throws(()=>petGiftRevoke(s,b,{playerId:'B',petId:bought.id},t0),/只有宗主/);
 petGiftRevoke(s,owner,{playerId:'B',petId:bought.id},t0+2);
 assert.equal(treasureBalance(s,'B'),300,'the price paid comes back');
 assert.ok(s.treasureLedger.some(r=>r.playerId==='B'&&r.kind==='refund'&&r.delta===50));
 petGiftRevoke(s,owner,{playerId:'B',petId:free.id},t0+3);
 assert.equal(s.players[1].pets?.items.length,0);assert.equal(s.players[1].pets?.nest,undefined);
 assert.equal(view(s,'B',t0+3).canClaim,false);
 assert.throws(()=>petClaim(s,b,{requestId:crypto.randomUUID()},t0+4),/已经领过/);
 assert.ok(s.audits.filter(x=>x.action==='petGiftRevoke').every(x=>x.reason==='宗主收回灵蛋'));
});

test('催灵火: 200 coins hatch the egg in the nest at once, charged once per request, never for an egg elsewhere or already done',()=>{
 const s=fixture(),a=acct(s,'B'),owner=acct(s,'A');
 treasureGrant(s,owner,{playerId:'B',amount:500,reason:'测试',requestId:crypto.randomUUID()},t0);
 const egg=petClaim(s,a,{requestId:crypto.randomUUID()},t0,()=>0),other=petGift(s,owner,{playerId:'B',kind:'duck'},t0);
 assert.equal(view(s,'B',t0).items[0].canHatch,false);
 assert.throws(()=>petQuicken(s,a,{petId:other.id,expectedPrice:200,requestId:crypto.randomUUID()},t0),/先把蛋放进孵化巢/);
 assert.throws(()=>petQuicken(s,a,{petId:egg.id,expectedPrice:150,requestId:crypto.randomUUID()},t0),/价格已更新/);
 const requestId=crypto.randomUUID();
 petQuicken(s,a,{petId:egg.id,expectedPrice:200,requestId},t0+1);petQuicken(s,a,{petId:egg.id,expectedPrice:200,requestId},t0+2);
 assert.equal(treasureBalance(s,'B'),300,'charged once');
 const v=view(s,'B',t0+3).items.find(x=>x.id===egg.id)!;assert.equal(v.hatch,6);assert.equal(v.canHatch,true);
 assert.throws(()=>petQuicken(s,a,{petId:egg.id,expectedPrice:200,requestId:crypto.randomUUID()},t0+3),/已经孵好/);
 petHatch(s,a,{petId:egg.id},t0+4);assert.equal(egg.hatchedAt,t0+4);
 assert.ok(s.audits.some(x=>x.action==='petQuicken'));
 const poor=fixture();const e2=petClaim(poor,acct(poor,'B'),{requestId:crypto.randomUUID()},t0,()=>0);
 assert.throws(()=>petQuicken(poor,acct(poor,'B'),{petId:e2.id,expectedPrice:200,requestId:crypto.randomUUID()},t0),/羽币不足/);
});

test('宗门赏赐 can give 催灵火: the member holds them and burns one free on the egg in the nest, once per request',()=>{
 const s=fixture(),owner=acct(s,'A'),b=acct(s,'B');
 const egg=petClaim(s,b,{requestId:crypto.randomUUID()},t0,()=>0);
 assert.throws(()=>treasureGiftPack(s,owner,{title:'孵蛋',playerIds:['B'],coins:5,petItem:'quicken',requestId:crypto.randomUUID()},t0),/选一种/);
 assert.throws(()=>treasureGiftPack(s,b,{title:'孵蛋',playerIds:['B'],petItem:'quicken',requestId:crypto.randomUUID()},t0),/只有宗主/);
 const packId=crypto.randomUUID();
 treasureGiftPack(s,owner,{title:'孵蛋',playerIds:['B','C'],petItem:'quicken',quantity:2,requestId:packId},t0);
 treasureGiftPack(s,owner,{title:'孵蛋',playerIds:['B','C'],petItem:'quicken',quantity:2,requestId:packId},t0);
 assert.equal(view(s,'B',t0).quicken.held,2,'a resent pack gives nothing more');
 assert.deepEqual(giftPackNotices(s,b,t0).map(n=>n.item),['催灵火 × 2']);
 const requestId=crypto.randomUUID();
 petQuicken(s,b,{petId:egg.id,useHeld:true,requestId},t0+1);petQuicken(s,b,{petId:egg.id,useHeld:true,requestId},t0+2);
 const v=view(s,'B',t0+3);assert.equal(v.quicken.held,1,'one used once');assert.equal(v.items[0].canHatch,true);
 assert.equal(treasureBalance(s,'B'),0,'no coins spent');
 assert.ok(s.audits.some(x=>x.action==='petQuicken'&&x.reason==='使用宗门赏赐的催灵火'));
 // none left: the free one is refused, buying still works
 const c=acct(s,'C'),e2=petClaim(s,c,{requestId:crypto.randomUUID()},t0,()=>0);
 s.players.find(p=>p.id==='C')!.pets!.quickensUsed=2;assert.equal(s.treasureOrders.length,0,'no shop orders: the database only takes orders for real products');
 assert.throws(()=>petQuicken(s,c,{petId:e2.id,useHeld:true,requestId:crypto.randomUUID()},t0),/没有宗门赏赐的催灵火/);
 assert.throws(()=>petQuicken(s,c,{petId:e2.id,requestId:crypto.randomUUID()},t0),/请选择/);
});

test('灵果 bought with coins are kept and fed after the day’s free ones, each with affinity and 气血',async()=>{
 const s=fixture(),owner=acct(s,'A'),b=acct(s,'B'),pet=petClaim(s,b,{requestId:crypto.randomUUID()},t0);pet.hatchedAt=t0;
 treasureGrant(s,owner,{playerId:'B',amount:100,reason:'测试',requestId:crypto.randomUUID()},t0);
 assert.deepEqual(view(s,'B',t0).fruit,{name:'灵果',price:10,held:0,holdLimit:50,free:3});
 const id=crypto.randomUUID();
 petFruitBuy(s,b,{quantity:4,expectedPrice:10,requestId:id},t0);petFruitBuy(s,b,{quantity:4,expectedPrice:10,requestId:id},t0);
 assert.deepEqual([s.players[1].pets!.fruits,treasureBalance(s,'B')],[4,60],'a repeated request is charged once');
 assert.throws(()=>petFruitBuy(s,b,{quantity:1,expectedPrice:8,requestId:crypto.randomUUID()},t0),/价格已更新/);
 assert.throws(()=>petFruitBuy(s,b,{quantity:7,expectedPrice:10,requestId:crypto.randomUUID()},t0),/羽币不足/);
 s.players[1].pets!.fruits=48;
 assert.throws(()=>petFruitBuy(s,b,{quantity:3,expectedPrice:10,requestId:crypto.randomUUID()},t0),/最多存 50 个，现在还能买 2 个/);
 s.players[1].pets!.fruits=4;
 // the free three first, then the bought ones; 气血 comes back for every one
 pet.fight={hp:1,at:t0};
 await apply(s,b,'petCare',{petId:pet.id,fruit:2},t0);
 assert.deepEqual([pet.affinity,s.players[1].pets!.fruits],[10,4],'two free ones');
 await apply(s,b,'petCare',{petId:pet.id,fruit:5},t0+1);
 assert.deepEqual([pet.affinity,s.players[1].pets!.fruits,pet.care?.fruit],[35,0,7],'one free one and all four bought ones');
 assert.ok(pet.fight.hp>1);
 assert.equal(petCare(s,b,{petId:pet.id,fruit:3},t0+2),0,'none left');
 // the owner's price
 await apply(s,owner,'petPotionPrice',{heal:20,revive:40,fruit:6},t0);
 assert.equal(view(s,'B',t0).fruit.price,6);
 petFruitBuy(s,b,{quantity:2,expectedPrice:6,requestId:crypto.randomUUID()},t0);assert.equal(treasureBalance(s,'B'),48);
 await apply(s,owner,'petPotionPrice',{heal:20,revive:40},t0);
 assert.equal(view(s,'B',t0).fruit.price,6,'an older page that leaves 灵果 out keeps its price');
});

test('the owner sets the 灵蛋 and 催灵火 prices; they apply from the next purchase and an older page keeps them',async()=>{
 const s=fixture(),owner=acct(s,'A'),b=acct(s,'B');
 treasureGrant(s,owner,{playerId:'B',amount:500,reason:'测试',requestId:crypto.randomUUID()},t0);
 assert.equal(view(s,'B',t0).eggPrice,50);
 await assert.rejects(apply(s,b,'petPotionPrice',{heal:20,revive:40,egg:1},t0),/只有宗主/);
 await apply(s,owner,'petPotionPrice',{heal:20,revive:40,egg:200},t0);
 assert.equal(view(s,'B',t0).eggPrice,200);
 assert.throws(()=>petEggBuy(s,b,{expectedPrice:50,requestId:crypto.randomUUID()},t0),/价格已更新/,'a confirmation opened at the old price is refused');
 const egg=petEggBuy(s,b,{expectedPrice:200,requestId:crypto.randomUUID()},t0,()=>0);
 assert.equal(treasureBalance(s,'B'),300);assert.equal(s.treasureLedger.at(-1)!.delta,-200);assert.equal((s.audits.at(-1)!.changes as {price?:number}).price,200);assert.ok(egg.id);
 await apply(s,owner,'petPotionPrice',{heal:20,revive:40,fruit:6},t0);
 assert.equal(view(s,'B',t0).eggPrice,200,'an older page that leaves 灵蛋 out keeps its price');
 assert.match(s.audits.at(-1)!.reason!,/灵蛋 200、宝可梦灵蛋 100、昆仑灵蛋 100、催灵火 200、悟道丹 30、蟠桃 100、洗心丹 100、伏魔丹 30、回元丹 20、山海经蛋 300 羽币/);
 // 催灵火 on the egg that went into the nest
 assert.equal(view(s,'B',t0).quicken.price,200);
 await apply(s,owner,'petPotionPrice',{heal:20,revive:40,quicken:50},t0);
 assert.equal(view(s,'B',t0).quicken.price,50);assert.equal(view(s,'B',t0).eggPrice,200,'leaving 灵蛋 out keeps it');
 assert.throws(()=>petQuicken(s,b,{petId:egg.id,expectedPrice:200,requestId:crypto.randomUUID()},t0),/价格已更新/);
 petQuicken(s,b,{petId:egg.id,expectedPrice:50,requestId:crypto.randomUUID()},t0);
 assert.equal(treasureBalance(s,'B'),250);assert.ok(egg.quickenedAt);
});

test('同种灵蛋当破境丹用：不花羽币、蛋没了；别种、已破壳、宗主赠予和孵化巢里的不行，重发只用一颗',()=>{
 const s=fixture(),m=acct(s,'B'),p=s.players[1];
 const pet={id:'main',kind:'fire' as const,at:t0,hatchedAt:t0,source:'shop' as const,affinity:0};holding(p).items.push(pet);
 const egg=(id:string,extra:Partial<PetRecord>={})=>{const x={id,kind:'fire' as const,at:t0,source:'shop' as const,affinity:0,...extra};p.pets!.items.push(x);return x};
 egg('other',{kind:'water'});egg('hatched',{hatchedAt:t0});egg('gift',{source:'gift'});egg('nested');p.pets!.nest='nested';egg('same');egg('same2');
 const use=(eggId:string,requestId=crypto.randomUUID())=>petBreak(s,m,{petId:'main',eggId,requestId},t0+hour);
 assert.throws(()=>use('other'),/同一种/);assert.throws(()=>use('hatched'),/还没破壳/);
 assert.throws(()=>use('gift'),/宗主赠予的灵宠不能当破境丹用/);assert.throws(()=>use('nested'),/孵化巢里的蛋不能当破境丹用/);
 const requestId=crypto.randomUUID();use('same',requestId);use('same',requestId);
 assert.equal(petStage(pet),'adult');assert.ok(!p.pets!.items.some(x=>x.id==='same'));assert.ok(p.pets!.items.some(x=>x.id==='same2'),'one egg for one request');
 assert.equal(treasureBalance(s,'B'),0,'no 羽币');assert.equal(s.audits.filter(x=>x.action==='petBreak').length,1);
 assert.equal(s.audits.find(x=>x.action==='petBreak')?.reason,'用同种灵蛋破境');
 assert.ok(view(s,'B',t0+hour).items.some(x=>x.id==='same2'),'破境消耗背包灵蛋后自动补位');
 use('same2');assert.equal(petStage(pet),'ascend','no 化形丹 needed');
});

test('a 破境丹 for 150 羽币 takes a hatched pet straight to the next stage, games and 亲密 aside, and each stage raises 攻击、防御 and 气血',()=>{
 const s=fixture(),m=acct(s,'B'),p=s.players[1];
 treasureGrant(s,acct(s,'A'),{playerId:'B',amount:2000,reason:'测试',requestId:crypto.randomUUID()},t0-day);
 const egg=petClaim(s,m,{requestId:crypto.randomUUID()},t0,()=>0);
 const use=(requestId=crypto.randomUUID(),expectedPrice=150)=>petBreak(s,m,{petId:egg.id,expectedPrice,requestId},t0+hour);
 assert.throws(()=>use(),/先孵出来/);
 egg.hatchedAt=t0;
 const baby=view(s,'B',t0).items[0];
 assert.equal(baby.stage,'baby');assert.equal(baby.canGrow,false,'no games, Lv.1: it could not grow up by itself');
 assert.throws(()=>use(undefined,700),/价格已更新/);
 const requestId=crypto.randomUUID();use(requestId);use(requestId);
 assert.equal(treasureBalance(s,'B'),2000-150,'a repeated request is charged once');
 const adult=view(s,'B',t0+hour).items[0];
 assert.equal(adult.stage,'adult');
 for(const k of ['atk','def','hp'] as const){assert.ok(adult.stats![k]>baby.stats![k],k);assert.equal(adult.stats![k],baby.nextStats![k],'the page said what it would become')}
 use();
 const ascended=view(s,'B',t0+hour).items[0];
 assert.equal(ascended.stage,'ascend','no 化形丹 needed');assert.equal(p.pets!.pills??0,0);
 for(const k of ['atk','def','hp'] as const)assert.ok(ascended.stats![k]>adult.stats![k],k);
 assert.equal(ascended.nextStats,undefined);
 assert.throws(()=>use(),/最终形态/);
 assert.throws(()=>use(),/最终形态/);
 assert.equal(treasureBalance(s,'B'),2000-300);
 assert.throws(()=>petBreak(s,acct(s,'C'),{petId:egg.id,expectedPrice:150,requestId:crypto.randomUUID()},t0+hour));
 assert.equal(s.audits.filter(x=>x.action==='petBreak').length,2);
 // poor members are told so
 const s2=fixture(),m2=acct(s2,'C'),e2=petClaim(s2,m2,{requestId:crypto.randomUUID()},t0,()=>0);e2.hatchedAt=t0;
 assert.throws(()=>petBreak(s2,m2,{petId:e2.id,expectedPrice:150,requestId:crypto.randomUUID()},t0),/羽币不足/);
});

test('所有灵宠的每一级都提升攻击、防御和气血，属性成长到 Lv.100 封顶',()=>{
 for(const {id:kind} of petCatalog)for(const stage of ['baby','adult','ascend'] as const)for(let lv=1;lv<petMaxLevel;lv++){
  const a=petStats(kind,stage,lv),b=petStats(kind,stage,lv+1);
  assert.ok(b.atk>a.atk&&b.def>a.def&&b.hp>=a.hp,`${kind} ${stage} Lv.${lv}→${lv+1}: ${JSON.stringify([a,b])}`);
 }
 assert.deepEqual(petStats('fire','adult',100),petStats('fire','adult',140),'属性在 Lv.100 封顶');
 assert.ok(petStats('fire','adult',40).def>petStats('fire','adult',20).def);
 assert.equal(levelFactor(1),1);assert.equal(Math.round(levelFactor(20)*100),138);assert.equal(Math.round(levelFactor(100)*100),298);
});


test('阿尔宙斯和皮卡丘只由宗主赠予，每人每种一次，不进入任何抽蛋池',async()=>{
 for(const kind of ['arceus','pikachu'] as const){
  const s=fixture(),owner=acct(s,'A'),deputy=acct(s,'B'),member=acct(s,'C');deputy.role='admin';
  assert.ok(!petDrawPool.includes(kind)&&!petEggOdds.some(o=>o.kind===kind));
  assert.equal(petClaimInput.safeParse({requestId:crypto.randomUUID(),kind}).success,false);
  assert.equal(petEggBuyInput.safeParse({requestId:crypto.randomUUID(),expectedPrice:300,kind}).success,false);
  await assert.rejects(()=>apply(s,member,'petGift',{playerId:'C',kind},t0),/只有宗主/);
  await assert.rejects(()=>apply(s,deputy,'petGift',{playerId:'C',kind},t0),/只有宗主/);
  const old=petGift(s,owner,{playerId:'C',kind:'dragon'},t0-1),h=s.players.find(p=>p.id==='C')!.pets!,nest=h.nest;
  const before=treasureBalance(s,'C');await apply(s,owner,'petGift',{playerId:'C',kind},t0);
  const given=h.items.find(p=>p.kind===kind)!;assert.equal(given.source,'gift');assert.equal(given.hatchedAt,undefined);
  assert.equal(h.nest,nest);assert.ok(h.items.includes(old));assert.equal(treasureBalance(s,'C'),before);
  await assert.rejects(()=>apply(s,owner,'petGift',{playerId:'C',kind},t0+1),/已经有/);
  assert.equal(h.items.filter(p=>p.kind===kind).length,1);assert.ok(s.audits.some(a=>a.action==='petGift'));
 }
});

test('the egg in the nest can be swapped for another; the one taken out keeps its games and goes on from there when it is back',()=>{
 const s=fixture(),m=acct(s,'B'),p=s.players[1];
 treasureGrant(s,acct(s,'A'),{playerId:'B',amount:2000,reason:'测试',requestId:crypto.randomUUID()},t0-day);
 const a=petClaim(s,m,{requestId:crypto.randomUUID()},t0,()=>0),b=petEggBuy(s,m,{expectedPrice:50,requestId:crypto.randomUUID()},t0,()=>0);
 assert.equal(p.pets!.nest,a.id);
 play(s,t0+hour,2);
 assert.equal(hatchProgress(a,gamesOf(s,'B',t0+4*hour)),2);
 petNest(s,m,{petId:b.id},t0+4*hour);
 assert.equal(p.pets!.nest,b.id);
 play(s,t0+5*hour,3);
 const games=gamesOf(s,'B',t0+9*hour);
 assert.equal(hatchProgress(a,games),2,'out of the nest: no more games, the two kept');
 assert.equal(hatchProgress(b,games),3);
 assert.equal(view(s,'B',t0+9*hour).items.find(x=>x.id===a.id)?.inNest,false);
 petNest(s,m,{petId:a.id},t0+9*hour);
 play(s,t0+10*hour,1);
 const later=gamesOf(s,'B',t0+12*hour);
 assert.equal(hatchProgress(a,later),3,'back in: two kept and one more');assert.equal(hatchProgress(b,later),3,'and the other keeps its three');
 assert.equal(s.audits.filter(x=>x.reason==='孵化巢换蛋').length,2);
 assert.throws(()=>petHatch(s,m,{petId:b.id},t0+12*hour),/还没放进孵化巢|孵化巢/);
});

test('移出孵化巢 (2026-12-12): the only egg comes back out to the ring, keeps its games, and can then be fed',()=>{
 const s=fixture(),m=acct(s,'B'),p=s.players[1];
 const egg=petClaim(s,m,{requestId:crypto.randomUUID()},t0,()=>0);
 const main:PetRecord={id:crypto.randomUUID(),kind:'kun',at:t0,source:'shop',affinity:0,hatchedAt:t0};holding(p).items.push(main); // 风, like the 灵雀 egg
 assert.equal(p.pets!.nest,egg.id,'the only egg sits in the nest');
 play(s,t0+hour,2);
 assert.throws(()=>petFeed(s,m,{petId:main.id,foodId:egg.id,requestId:crypto.randomUUID()},t0+4*hour),/孵化巢/);
 petNestOut(s,m,{petId:egg.id},t0+4*hour);
 assert.equal(p.pets!.nest,undefined,'the nest is empty');
 petNestOut(s,m,{petId:egg.id},t0+4*hour);assert.equal(s.audits.filter(x=>x.action==='petNestOut').length,1,'once out, again is nothing');
 play(s,t0+5*hour,3);
 assert.equal(hatchProgress(egg,gamesOf(s,'B',t0+9*hour)),2,'out of the nest: the two kept, no more');
 assert.equal(view(s,'B',t0+9*hour).items.find(x=>x.id===egg.id)?.inNest,false);
 assert.ok(view(s,'B',t0+9*hour).items.find(x=>x.id===main.id)!.foods.includes(egg.id),'now it may be fed');
 petFeed(s,m,{petId:main.id,foodId:egg.id,requestId:crypto.randomUUID()},t0+9*hour);
 assert.ok(!p.pets!.items.some(x=>x.id===egg.id));
 assert.throws(()=>petNestOut(s,m,{petId:main.id},t0+9*hour),/已经破壳/);
});

test('宗门赏赐 can give every 灵宠 item and 灵符: straight into each member, once per request, with a notice; a kept 破境丹 is taken free',()=>{
 const s=fixture(),owner=acct(s,'A'),b=acct(s,'B'),B=s.players[1],C=s.players[2];
 const give=(f:Record<string,unknown>,quantity=2)=>{const requestId=crypto.randomUUID();for(let i=0;i<2;i++)treasureGiftPack(s,owner,{title:'年终赏赐',playerIds:['B','C'],quantity,requestId,...f},t0)};
 for(const petItem of ['fruit','pill','break','heal','revive','ward'])give({petItem});
 give({talisman:'double'},3);
 for(const p of [B,C]){
  const h=p.pets!;
  assert.deepEqual([h.fruits,h.pills,h.breaks,h.potions?.heal,h.potions?.revive,h.wards],[2,2,2,2,2,2],'a resent pack gives nothing more');
  assert.equal(p.talismans?.filter(t=>t.kind==='double'&&t.usedAt===undefined).length,3);
 }
 assert.deepEqual(giftPackNotices(s,b,t0).map(n=>n.item).sort(),['灵果 × 2','化形丹 × 2','破境丹 × 2','回春丹 × 2','还魂丹 × 2','护主符 × 2','聚灵符 × 3'].sort());
 assert.equal(s.treasureOrders.length,0,'no shop orders, no stock');assert.equal(treasureBalance(s,'B'),0);
 assert.throws(()=>treasureGiftPack(s,owner,{title:'x',playerIds:['B'],petItem:'fruit',talisman:'double',requestId:crypto.randomUUID()},t0),/选一种/);
 assert.throws(()=>treasureGiftPack(s,b,{title:'x',playerIds:['B'],petItem:'fruit',requestId:crypto.randomUUID()},t0),/只有宗主/);
 // a kept 破境丹: taken without coins, once per request
 const egg=petClaim(s,b,{requestId:crypto.randomUUID()},t0,()=>0);egg.hatchedAt=t0;
 assert.equal(view(s,'B',t0).breaks,2);
 const requestId=crypto.randomUUID();
 petBreak(s,b,{petId:egg.id,useHeld:true,requestId},t0+1);petBreak(s,b,{petId:egg.id,useHeld:true,requestId},t0+2);
 assert.equal(egg.grownAt,t0+1);assert.equal(egg.ascendedAt,undefined,'the resent request takes nothing more');assert.equal(B.pets!.breaks,1);
 petBreak(s,b,{petId:egg.id,useHeld:true,requestId:crypto.randomUUID()},t0+3);
 assert.equal(egg.ascendedAt,t0+3);assert.equal(B.pets!.breaks,0);assert.equal(treasureBalance(s,'B'),0);
 const e2=petClaim(s,acct(s,'D'),{requestId:crypto.randomUUID()},t0,()=>0);e2.hatchedAt=t0;
 assert.throws(()=>petBreak(s,acct(s,'D'),{petId:e2.id,useHeld:true,requestId:crypto.randomUUID()},t0),/储物戒里没有破境丹/);
});

test('宗主 and 副宗主 may hide any of their pets: nobody else sees, visits, challenges or ropes them; members cannot hide',()=>{
 const s=fixture(),owner=acct(s,'A'),b=acct(s,'B');s.accounts.find(x=>x.id==='C')!.role='admin';
 const t=t0+40*day,mine=petClaim(s,owner,{requestId:crypto.randomUUID()},t0,()=>0);mine.hatchedAt=t0;
 const other=petGift(s,owner,{playerId:'A',kind:'qilin'},t0);other.hatchedAt=t0;
 const theirs=petClaim(s,b,{requestId:crypto.randomUUID()},t0,()=>0);theirs.hatchedAt=t0;
 s.players[0].pets!.carry=[{petId:mine.id,at:t0}];s.players[1].pets!.carry=[{petId:theirs.id,at:t0}];
 const ledger=realmLedger(s,t);
 assert.equal(view(s,'A',t).canHide,true);assert.equal(view(s,'B',t).canHide,false);
 assert.throws(()=>petHide(s,b,{petId:theirs.id,hidden:true},t),/只有宗主和副宗主/);
 petHide(s,owner,{petId:mine.id,hidden:true},t);petHide(s,owner,{petId:mine.id,hidden:true},t);
 assert.equal(s.audits.filter(x=>x.action==='petHide').length,1,'once');
 assert.equal(view(s,'A',t).items.find(x=>x.id===mine.id)?.hidden,true,'the owner still sees it, marked');
 const garden=petGardenView(s,b,'A',ledger,t);
 assert.deepEqual(garden.pets.map(x=>x.id),[other.id],'a visitor sees only the shown one');
 assert.equal(petGardenView(s,owner,'A',ledger,t).pets.length,2,'the owner sees both in their own garden');
 assert.ok(!petBattleView(s,b,ledger,t)!.opponents.some(o=>o.playerId==='A'),'not an opponent while the carried one is hidden');
 assert.throws(()=>petBattle(s,b,{targetId:'A',petId:theirs.id,requestId:crypto.randomUUID()},t),/没有携带已破壳的灵宠/);
 assert.equal(ropeBlock(s,s.players[1],s.players[0],mine,t),'这只灵宠不能羁押');
 const seen=(by:string)=>(projectClubState(structuredClone(s),acct(s,by),'2026-11',2026,t).players.find(x=>x.id==='A') as Record<string,unknown>).carriedPet;
 assert.equal(seen('B'),undefined,'no badge for others');assert.deepEqual(seen('A'),{kind:mine.kind,stage:'baby',level:1},'but for the owner');
 // a 副宗主 too; once no longer one, the hidden flag no longer counts
 const c=acct(s,'C'),cp=petClaim(s,c,{requestId:crypto.randomUUID()},t0,()=>0);
 petHide(s,c,{petId:cp.id,hidden:true},t);assert.equal(petGardenView(s,b,'C',ledger,t).pets.length,0);
 s.accounts.find(x=>x.id==='C')!.role='member';assert.equal(petGardenView(s,b,'C',ledger,t).pets.length,1);
 petHide(s,owner,{petId:mine.id,hidden:false},t);
 assert.ok(petBattleView(s,b,ledger,t)!.opponents.some(o=>o.playerId==='A'),'shown again');
});

test('宝可梦灵蛋: 100 coins for one of the four 宝可梦, 阿尔宙斯 at 1% and the rest 33% each; the 灵蛋 is 50 and an old stored 灵蛋 price no longer counts',async()=>{
 const s=fixture(),owner=acct(s,'A'),b=acct(s,'B');
 treasureGrant(s,owner,{playerId:'B',amount:500,reason:'测试',requestId:crypto.randomUUID()},t0);
 s.settings.petPotionPrices={heal:20,revive:40,egg:300};
 const v=view(s,'B',t0);assert.equal(v.eggPrice,50,'the price stored before the change is not read');assert.equal(v.pokeEgg.price,100);
 assert.deepEqual(v.pokeEgg.odds.map(o=>[o.kind,Math.round(o.chance*1000)/10]),[['fairy',33],['psyduck',33],['arceus',1],['pikachu',33]]);
 assert.ok(Math.abs(v.pokeEgg.odds.reduce((n,o)=>n+o.chance,0)-1)<1e-9);
 assert.throws(()=>petEggBuy(s,b,{egg:'poke',expectedPrice:50,requestId:crypto.randomUUID()},t0),/宝可梦灵蛋价格已更新/);
 const first=petEggBuy(s,b,{egg:'poke',expectedPrice:100,requestId:crypto.randomUUID()},t0,()=>0),last=petEggBuy(s,b,{egg:'poke',expectedPrice:100,requestId:crypto.randomUUID()},t0,()=>0.99);
 assert.deepEqual([first.kind,last.kind,first.source,first.price],['fairy','pikachu','shop',100]);
 assert.equal(treasureBalance(s,'B'),300);assert.equal(s.treasureLedger.at(-1)!.reason,'宝可梦灵蛋');
 assert.equal(petEggBuy(s,b,{expectedPrice:50,requestId:crypto.randomUUID()},t0,()=>0).kind,'qing','the 灵蛋 stays as it was');
 await apply(s,owner,'petPotionPrice',{heal:20,revive:40,egg:60,pokeEgg:120},t0);
 assert.equal(view(s,'B',t0).eggPrice,60);assert.equal(view(s,'B',t0).pokeEgg.price,120);
 await apply(s,owner,'petPotionPrice',{heal:20,revive:40},t0);assert.equal(view(s,'B',t0).pokeEgg.price,120,'an older page keeps it');
 assert.equal(view(s,'B',t0).pillPrice,50);assert.equal(view(s,'B',t0).breakItem.price,150);
});

test('昆仑四灵 only come from the boss raid: no egg sells them and the owner cannot gift them',async()=>{
 const s=fixture(),owner=acct(s,'A'),b=acct(s,'B');
 const v=view(s,'B',t0),sold=[...v.eggOdds,...v.pokeEgg.odds].map(o=>o.kind);
 for(const kind of petRaidKinds){
  assert.ok(!sold.includes(kind),kind+' is in no 宝阁灵蛋');assert.ok(!petDrawPool.includes(kind),kind+' is not drawn for free');
  assert.throws(()=>petGift(s,owner,{playerId:'B',kind},t0),/只能在首领战里得到/);
 }
 assert.ok(!('kunlunEgg' in v),'no 昆仑灵蛋 before any 首领战');
 assert.deepEqual(view(s,'A',t0).giftKinds.filter(k=>isRaidPet(k)),[]);
 assert.throws(()=>petEggBuy(s,b,{egg:'kunlun',expectedPrice:100,requestId:crypto.randomUUID()},t0),/首领战结束以后/);
});

test('昆仑灵蛋 opens in the shop once a 首领战 is over, won or not: 霜月白狼、竹灵熊猫、踏雪灵豹 33% each, 昆仑白泽 1%',async()=>{
 const s=fixture(),owner=acct(s,'A'),b=acct(s,'B');
 treasureGrant(s,owner,{playerId:'B',amount:500,reason:'测试',requestId:crypto.randomUUID()},t0);
 s.settings.petRaid={endAt:t0+3600000} as never;
 assert.ok(!('kunlunEgg' in view(s,'B',t0)),'not while the 首领战 is on');
 assert.throws(()=>petEggBuy(s,b,{egg:'kunlun',expectedPrice:100,requestId:crypto.randomUUID()},t0),/首领战结束以后/);
 for(const end of [{endAt:t0-1},{endAt:t0+3600000,wonAt:t0-1},{endAt:t0+3600000,stoppedAt:t0-1}]){s.settings.petRaid=end as never;assert.equal(view(s,'B',t0).kunlunEgg?.price,100,JSON.stringify(end))}
 const v=view(s,'B',t0),k=v.kunlunEgg!;
 assert.deepEqual(k.odds.map(o=>[o.kind,Math.round(o.chance*1000)/10]),[['wolf',33],['panda',33],['leopard',33],['baize',1]]);
 assert.ok(Math.abs(k.odds.reduce((n,o)=>n+o.chance,0)-1)<1e-9);
 const first=petEggBuy(s,b,{egg:'kunlun',expectedPrice:100,requestId:crypto.randomUUID()},t0,()=>0),rare=petEggBuy(s,b,{egg:'kunlun',expectedPrice:100,requestId:crypto.randomUUID()},t0,()=>0.995);
 assert.deepEqual([first.kind,rare.kind,first.source,first.price],['wolf','baize','shop',100]);
 assert.equal(treasureBalance(s,'B'),300);assert.equal(s.treasureLedger.at(-1)!.reason,'昆仑灵蛋');
 await apply(s,owner,'petPotionPrice',{heal:20,revive:40,kunlunEgg:80},t0);
 assert.equal(view(s,'B',t0).kunlunEgg?.price,80);assert.equal(view(s,'B',t0).pokeEgg.price,100,'the 宝可梦灵蛋 keeps its own price');
});

test('山海经蛋共 18 兽、3 只普通灵宠，每一签对应的品种和公示概率一致',()=>{
 const kinds=['tiger','turtle','qilin','phoenix','kun','taowu','xiezhi','qinglong','zhuque','zhulong','qiongqi','taotie','pixiu','feiyue','baize','dijiang','bifang','fuzhu'];
 assert.deepEqual(shanhaiPool,kinds);
 const all=[...petDrawPool,...kinds];
 assert.equal(new Set(all).size,21);
 const drawn=new Map<string,number>();
 for(let i=0;i<10000;i++){
  const kind=drawShanhaiEgg(()=>(i+.5)/10000);
  drawn.set(kind,1+(drawn.get(kind)??0));
 }
 assert.deepEqual([...drawn.keys()],all);
 assert.deepEqual([...drawn.values()],[...Array(3).fill(500),...Array(7).fill(1000),...Array(6).fill(200),...Array(5).fill(60)]);
 assert.deepEqual(shanhaiEggOdds.map(o=>[o.kind,o.chance]),[...drawn].map(([kind,tickets])=>[kind,tickets/10000]));
 for(const [x,k] of [[0,'qing'],[.15,'tiger'],[.85,'qinglong'],[.97,'feiyue'],[.976,'baize'],[.982,'dijiang'],[.988,'bifang'],[.994,'fuzhu'],[1-Number.EPSILON,'fuzhu']] as const)assert.equal(drawShanhaiEgg(()=>x),k);
 for(const x of [NaN,-.01,1,Infinity])assert.throws(()=>drawShanhaiEgg(()=>x),/随机值/);
 assert.equal(petEggOdds.length,9);assert.equal(petPokeEggOdds.length,4);assert.equal(petKunlunEggOdds.length,4);
 for(const kind of petCatalog.filter(p=>p.pool==='shanhai').map(p=>p.id)){
  const s=fixture();
  assert.throws(()=>petGift(s,acct(s,'A'),{kind,playerId:'B'},t0),/商店购买/);
  assert.ok(![...petDrawPool,...[...petEggOdds,...petPokeEggOdds,...petKunlunEggOdds].map(o=>o.kind)].includes(kind));
 }
});

test('山海经蛋沿用余额、背包和仓库、孵化与原价回售，重复请求不重新抽取',async()=>{
 const s=fixture(),owner=acct(s,'A'),b=acct(s,'B'),get=()=>view(s,'B',t0+100);
 const order=()=>({egg:'shanhai',expectedPrice:300,requestId:crypto.randomUUID()});
 assert.equal(get().shanhaiEgg.price,300);assert.equal(get().kunlunEgg,undefined);
 assert.deepEqual(get().shanhaiEgg.odds,shanhaiEggOdds.map(({kind,chance})=>({kind,chance})));
 const never=()=>{throw Error('不应抽取')};
 assert.throws(()=>petEggBuy(s,b,order(),t0,never),/羽币不足/);
 treasureGrant(s,owner,{playerId:'B',amount:1200,reason:'测试',requestId:crypto.randomUUID()},t0);
 const c=order(),first=petEggBuy(s,b,c,t0+1,()=>.85);
 assert.equal(petEggBuy(s,b,c,t0+2,never).id,first.id);
 assert.deepEqual([first.kind,first.source,first.price,get().nest,treasureBalance(s,'B')],['qinglong','shop',300,first.id,900]);
 assert.equal(s.treasureLedger.at(-1)?.reason,'山海经蛋');
 assert.equal(s.audits.filter(x=>x.action==='petEggBuy').length,1);
 const second=petEggBuy(s,b,order(),t0+3,()=>.976);
 assert.equal(second.kind,'baize');assert.equal(get().nest,first.id);
 assert.equal(get().items.find(x=>x.id===second.id)?.sellPrice,150);
 const deputy=acct(s,'C');deputy.role='admin';
 const change={heal:20,revive:40,shanhaiEgg:433};
 await assert.rejects(apply(s,deputy,'petPotionPrice',change,t0+4),/只有宗主/);
 await apply(s,owner,'petPotionPrice',change,t0+5);
 await apply(s,owner,'petPotionPrice',{heal:20,revive:40,egg:65},t0+6);
 assert.equal(get().shanhaiEgg.price,433);assert.equal(get().eggPrice,65);assert.equal(get().pokeEgg.price,100);
 assert.throws(()=>petEggBuy(s,b,order(),t0+7,never),/山海经蛋价格已更新/);
 const sale={petId:second.id,requestId:crypto.randomUUID()};
 petEggSell(s,b,sale,t0+8);petEggSell(s,b,sale,t0+8);
 assert.equal(treasureBalance(s,'B'),750);
 const third=petEggBuy(s,b,{...order(),expectedPrice:433},t0+9,()=>0);
 assert.equal(third.kind,'qing');assert.equal(get().items.find(x=>x.id===third.id)?.sellPrice,216);
 petQuicken(s,b,{petId:first.id,requestId:crypto.randomUUID(),expectedPrice:get().quicken.price},t0+10);
 petHatch(s,b,{petId:first.id},t0+11);
 assert.equal(get().items.find(x=>x.id===first.id)?.stage,'baby');
 const h=holding(s.players.find(p=>p.id==='B')!);
 while(h.items.length<6)h.items.push({...third,id:crypto.randomUUID()});
 treasureGrant(s,owner,{playerId:'B',amount:900,reason:'测试',requestId:crypto.randomUUID()},t0+11);
 const stored=petEggBuy(s,b,{...order(),expectedPrice:433},t0+12,()=>.982);
 assert.equal(stored.kind,'dijiang');assert.equal(stored.storage,'stored');
 assert.equal(get().items.length,6);assert.equal(get().storage[0].id,stored.id);
 assert.notEqual(get().nest,stored.id);
 await apply(s,b,'petStorage',{storeId:third.id,takeId:stored.id},t0+13);
 assert.ok(get().items.some(x=>x.id===stored.id&&x.sellPrice===216));
 while(h.items.length<26)h.items.push({...third,id:crypto.randomUUID()});
 const balance=treasureBalance(s,'B');
 assert.throws(()=>petEggBuy(s,b,{...order(),expectedPrice:433},t0+14,never),/最多放 26/);
 assert.equal(treasureBalance(s,'B'),balance);
});

test('亲密 levels get harder, and more so for rarer pets; pets from before keep their level and progress once',()=>{
 assert.deepEqual([2,3,4,8,20].map(plainAffinityFor),[50,125,225,875,5225]);
 assert.deepEqual(['fire','qilin','fairy','arceus'].map(k=>affinityFor(8,k)),[700,1050,1050,1313],'common ×0.8, rare and gift ×1.2, 阿尔宙斯 ×1.5');
 assert.deepEqual([petLevel(875,'fire'),petLevel(875,'qilin')],[8,7],'the same 亲密: a lower level for the rarer one');
 assert.equal(levelProgress(140,'fire'),0.5);
 const s=fixture(),later=petRarityCurveSince+day;
 const b=acct(s,'B'),egg=petClaim(s,b,{requestId:crypto.randomUUID()},t0,()=>0);egg.affinity=725;
 const plain=petGift(s,acct(s,'A'),{playerId:'B',kind:'qilin'},t0);plain.affinity=125;plain.curve=2;
 const fresh=petGift(s,acct(s,'A'),{playerId:'B',kind:'tiger'},later);fresh.affinity=100;
 assert.equal(migratePetLevelCurve(s,later),true);assert.equal(fresh.affinity,100,'a pet from after the change is already on its curve');
 assert.equal(petLevel(egg.affinity,egg.kind),15,'old Lv.15 (725 = 14×50 + 25) stays Lv.15');
 assert.equal(egg.affinity,affinityFor(15,egg.kind)+Math.floor(0.5*(affinityFor(16,egg.kind)-affinityFor(15,egg.kind))),'and halfway, as before');
 assert.deepEqual([plain.affinity,petLevel(plain.affinity,'qilin')],[150,3],'one on the plain curve (Lv.3 at 125) is Lv.3 on its own');
 assert.equal(migratePetLevelCurve(s,later+1),false,'once');assert.equal(migratePetLevelCurve(fixture(),later),false,'nothing to do, nothing changed');
 assert.equal(s.audits.filter(x=>x.action==='migratePetLevelCurve').length,1);
});

test('喂同种灵宠: a duplicate fed to a hatched pet of the same kind gives exactly 300 亲密; gift, away, carried and nest pets cannot be fed',async()=>{
 const s=fixture(),owner=acct(s,'A'),b=acct(s,'B'),p=s.players[1];
 const mk=(extra:Partial<PetRecord>={})=>{const x={id:crypto.randomUUID(),kind:'fire' as const,at:t0,source:'shop' as const,affinity:0,hatchedAt:t0,...extra};holding(p).items.push(x);return x};
 const main=mk({affinity:50}),dup=mk({affinity:400}),egg=mk({hatchedAt:undefined}),carried=mk(),nest=mk({hatchedAt:undefined}),other=mk({kind:'phoenix'}),otherEgg=mk({kind:'phoenix',hatchedAt:undefined}),windEgg=mk({kind:'qing',hatchedAt:undefined});
 const gift=petGift(s,owner,{playerId:'B',kind:'fire'},t0);
 p.pets!.carry=[{petId:carried.id,at:t0}];p.pets!.nest=nest.id;
 assert.deepEqual(view(s,'B',t0).items.find(x=>x.id===main.id)!.foods.sort(),[dup.id,egg.id].sort(),'背包里的重复灵宠和灵蛋');
 assert.deepEqual(view(s,'B',t0).items.find(x=>x.id===other.id)!.foods.sort(),[egg.id],'只从背包选材料');
 assert.equal(view(s,'B',t0).items.find(x=>x.id===main.id)!.nextAffinity,100,'Lv.3 of a common pet: 100');
 assert.throws(()=>petFeed(s,b,{petId:main.id,foodId:gift.id,requestId:crypto.randomUUID()},t0),/取回背包/);
 for(const [food,why] of [[carried,/正带着/],[nest,/孵化巢/],[other,/只能喂给同一种/],[main,/自己/]] as const)
  assert.throws(()=>petFeed(s,b,{petId:main.id,foodId:food.id,requestId:crypto.randomUUID()},t0),why);
 assert.throws(()=>petFeed(s,b,{petId:egg.id,foodId:dup.id,requestId:crypto.randomUUID()},t0),/已经破壳/);
 petStorage(s,b,{storeId:other.id,takeId:gift.id},t0);
 assert.throws(()=>petFeed(s,b,{petId:main.id,foodId:gift.id,requestId:crypto.randomUUID()},t0),/宗主赠予/);
 const requestId=crypto.randomUUID();
 petFeed(s,b,{petId:main.id,foodId:dup.id,requestId},t0);petFeed(s,b,{petId:main.id,foodId:dup.id,requestId},t0);
 assert.equal(petLevel(main.affinity,'fire'),5);assert.equal(main.affinity,350,'early on: Lv.2 to Lv.5');
 assert.ok(!p.pets!.items.some(x=>x.id===dup.id),'the fed one is gone');
 assert.equal(s.audits.filter(x=>x.action==='petFeed').length,1,'once per request');
 await apply(s,b,'petFeed',{petId:main.id,foodId:egg.id,requestId:crypto.randomUUID()},t0);
 assert.equal(main.affinity,950,'an egg of the same kind counts double (2026-12-13): 350 + 600');assert.equal(petLevel(main.affinity,'fire'),9);
 assert.ok(view(s,'B',t0).items.some(x=>x.id===otherEgg.id),'喂养后仓库中的灵蛋自动补入背包');
 // 灵蛋只喂同属性 (2026-12-13): a 灵凰 egg (火) goes to the 灵狸 (火), a 灵雀 egg (风) does not
 await apply(s,b,'petFeed',{petId:main.id,foodId:otherEgg.id,requestId:crypto.randomUUID()},t0);
 assert.equal(main.affinity,1250);assert.ok(!p.pets!.items.some(x=>x.id===otherEgg.id));
 assert.ok(s.audits.some(x=>x.action==='petFeed'&&x.reason==='把灵蛋喂给同属性的别种灵宠'));
 assert.ok(view(s,'B',t0).items.some(x=>x.id===windEgg.id),'the 灵雀 egg moved up into the bag too');
 assert.throws(()=>petFeed(s,b,{petId:main.id,foodId:windEgg.id,requestId:crypto.randomUUID()},t0),/同属性/);
 assert.ok(!petView(s,b,undefined,t0).items.find(x=>x.id===main.id)!.foods!.includes(windEgg.id),'not offered either');
 main.affinity=affinityFor(17,'fire');const last=mk();petFeed(s,b,{petId:main.id,foodId:last.id,requestId:crypto.randomUUID()},t0);
 assert.equal(petLevel(main.affinity,'fire'),17,'高等级喂一只不再保底升级');assert.equal(main.affinity,affinityFor(17,'fire')+300);
 assert.throws(()=>petFeed(s,acct(s,'C'),{petId:main.id,foodId:carried.id,requestId:crypto.randomUUID()},t0));
});

test('卖蛋: an unhatched egg not from the owner goes for 25 coins (half the 灵蛋 price when nothing was paid), the nest one too; once per request',()=>{
 const s=fixture(),owner=acct(s,'A'),b=acct(s,'B'),p=s.players[1];
 const free=petClaim(s,b,{requestId:crypto.randomUUID()},t0,()=>0),gift=petGift(s,owner,{playerId:'B',kind:'qilin'},t0);
 const hatched=petGift(s,owner,{playerId:'B',kind:'fire'},t0);hatched.source='shop';hatched.hatchedAt=t0;
 assert.equal(p.pets!.nest,free.id);assert.equal(view(s,'B',t0).items.find(x=>x.id===free.id)!.sellPrice,25);assert.equal(view(s,'B',t0).items.find(x=>x.id===gift.id)!.sellPrice,undefined,'gifts cannot be sold');
 assert.throws(()=>petEggSell(s,b,{petId:gift.id,requestId:crypto.randomUUID()},t0),/宗主赠予/);
 assert.throws(()=>petEggSell(s,b,{petId:hatched.id,requestId:crypto.randomUUID()},t0),/还没破壳/);
 const before=treasureBalance(s,'B'),requestId=crypto.randomUUID();
 petEggSell(s,b,{petId:free.id,requestId},t0);petEggSell(s,b,{petId:free.id,requestId},t0);
 assert.equal(treasureBalance(s,'B'),before+25,'paid once');assert.equal(p.pets!.nest,undefined,'the nest is empty');
 assert.ok(!p.pets!.items.some(x=>x.id===free.id));assert.equal(s.treasureLedger.at(-1)!.reason,'卖灵蛋');
 assert.throws(()=>petEggSell(s,acct(s,'C'),{petId:gift.id,requestId:crypto.randomUUID()},t0));
});

test('卖蛋 pays half of what was paid: 25 for a 灵蛋, 50 for a 宝可梦灵蛋, half of a changed price, half the current price when none was kept',()=>{
 const s=fixture(),owner=acct(s,'A'),b=acct(s,'B');
 treasureGrant(s,owner,{playerId:'B',amount:1000,reason:'测试',requestId:crypto.randomUUID()},t0);
 const spirit=petEggBuy(s,b,{expectedPrice:50,requestId:crypto.randomUUID()},t0,()=>0),poke=petEggBuy(s,b,{egg:'poke',expectedPrice:100,requestId:crypto.randomUUID()},t0,()=>0);
 s.settings.petPotionPrices={heal:20,revive:40,spiritEgg:35,pokeEgg:120};
 const cheap=petEggBuy(s,b,{expectedPrice:35,requestId:crypto.randomUUID()},t0,()=>0),old=petEggBuy(s,b,{egg:'poke',expectedPrice:120,requestId:crypto.randomUUID()},t0,()=>0);delete old.price;
 const v=view(s,'B',t0),sell=(id:string)=>v.items.find(x=>x.id===id)!.sellPrice;
 assert.equal(sell(spirit.id),25);assert.equal(sell(poke.id),50,'the price paid then, not the 120 now');assert.equal(sell(cheap.id),17,'half of 35, rounded down');assert.equal(sell(old.id),60,'no price kept: half the 宝可梦灵蛋 now');
 const before=treasureBalance(s,'B');petEggSell(s,b,{petId:poke.id,requestId:crypto.randomUUID()},t0);
 assert.equal(treasureBalance(s,'B'),before+50);assert.equal(s.treasureLedger.at(-1)!.delta,50);assert.equal((s.audits.at(-1)!.changes as {paid?:number}).paid,100);
});

test('evolving fills 气血 to the new maximum and ends 重伤: growing up, 化形 and 破境丹 alike',()=>{
 const s=fixture(),m=acct(s,'B'),p=s.players[1];
 treasureGrant(s,acct(s,'A'),{playerId:'B',amount:2000,reason:'测试',requestId:crypto.randomUUID()},t0);
 const pet=petClaim(s,m,{requestId:crypto.randomUUID()},t0,()=>0);pet.hatchedAt=t0;
 const hp=(at:number)=>petHp(pet,p.pets,[],at,hpRate(s));
 for(const step of ['adult','ascend']){
  pet.fight={hp:1,at:t0+hour};pet.wounds=[{at:t0+hour,heals:t0+day}];
  assert.ok(hp(t0+hour).hp<hp(t0+hour).max);
  petBreak(s,m,{petId:pet.id,expectedPrice:petBreakItem.price,requestId:crypto.randomUUID()},t0+hour);
  assert.equal(petStage(pet),step);const now=hp(t0+hour);
  assert.equal(now.hp,now.max,`full after reaching ${step}`);assert.ok(pet.wounds.every(w=>w.cured===t0+hour),'and no longer 重伤');
 }
});

test('亲密到 Lv.100 封顶，Lv.99 亲密足够后可喂到满级，满级不会再消耗重复灵宠',()=>{
 const s=fixture(),b=acct(s,'B'),p=s.players.find(x=>x.id==='B')!;
 const mk=(affinity:number)=>{const x={id:crypto.randomUUID(),kind:'duck' as const,at:t0,source:'shop' as const,affinity,hatchedAt:t0};holding(p).items.push(x);return x};
 const full=mk(affinityFor(130,'duck')),dup=mk(0),young=mk(affinityFor(100,'duck')-100);
 assert.deepEqual([petLevel(full.affinity,'duck'),petLevel(affinityFor(100,'duck'),'duck'),petLevel(affinityFor(100,'duck')-1,'duck')],[100,100,99]);
 assert.equal(levelProgress(full.affinity,'duck'),1);assert.equal(fedAffinity(full.affinity,'duck'),full.affinity);
 const v=view(s,'B',t0).items.find(x=>x.id===full.id)!;
 assert.deepEqual([v.level,v.nextAffinity,v.foods],[100,undefined,[]]);
 const before=structuredClone(p.pets);
 assert.throws(()=>petFeed(s,b,{petId:full.id,foodId:dup.id,requestId:crypto.randomUUID()},t0),/满级/);
 assert.deepEqual(p.pets,before,'满级拒绝不改亲密或消耗材料');
 petFeed(s,b,{petId:young.id,foodId:dup.id,requestId:crypto.randomUUID()},t0);
 assert.equal(petLevel(young.affinity,'duck'),100);assert.ok(!p.pets!.items.some(x=>x.id===dup.id));
});

test('绯月九尾只接受宗主赠蛋，六局破壳后不能重复赠予，不占抽取概率',()=>{
 const s=fixture(),owner=acct(s,'A'),member=acct(s,'B'),input={playerId:'B',kind:'feiyue'};
 assert.ok(!petDrawPool.includes('feiyue'));
 for(const pool of [petEggOdds,petPokeEggOdds,petKunlunEggOdds])assert.ok(!pool.some(x=>x.kind==='feiyue'));
 assert.ok(!petRaidKinds.includes('feiyue'));
 assert.throws(()=>petGift(s,member,input,t0),/只有宗主/);
 const fox=petGift(s,owner,input,t0);
 assert.equal(fox.source,'gift');
 assert.equal(s.players[1].pets?.nest,fox.id);
 assert.equal(view(s,'B',t0).items[0].name,'绒绒');
 assert.throws(()=>petGift(s,owner,input,t0+1),/已经有绯月九尾/);
 play(s,t0+hour,6);petHatch(s,member,{petId:fox.id},t0+day);
 assert.equal(view(s,'B',t0+day).items[0].stage,'baby');
 assert.throws(()=>petGift(s,owner,input,t0+day),/已经有绯月九尾/);
});

test('所有种类百级曲线逐级更难，20级后继续升级并保留已有亲密和稀有度难度',()=>{
 for(const {id:kind} of petCatalog){
  let previous=0;
  for(let lv=2;lv<=100;lv++){
   const from=affinityFor(lv-1,kind),to=affinityFor(lv,kind),cost=to-from;
   assert.ok(cost>previous,`${kind} Lv.${lv} 比上一级更难`);previous=cost;
   assert.equal(petLevel(to,kind),lv);assert.equal(petLevel(to-1,kind),lv-1);
   assert.equal(levelProgress(to,kind),lv===100?1:0);
  }
  assert.equal(petLevel(affinityFor(70,kind),kind),70,'已有高亲密按原有记录恢复对应等级');
  assert.equal(petLevel(Number.MAX_SAFE_INTEGER,kind),100);
  assert.ok(affinityFor(21,kind)>affinityFor(20,kind));
 }
 assert.ok(affinityFor(100,'arceus')>affinityFor(100,'qilin'));
 assert.ok(affinityFor(100,'qilin')>affinityFor(100,'fire'));
});


test('喂同一种的灵蛋亲密翻倍：同种灵蛋 600，同属性的别种灵蛋和重复的已破壳灵宠 300，别的属性不能喂',()=>{
 const s=fixture(),p=s.players[1],b=acct(s,'B');
 const main={id:'m',kind:'fire' as const,at:t0,hatchedAt:t0,source:'shop' as const,affinity:0};holding(p).items.push(main);
 const egg=(id:string,kind:'fire'|'phoenix'|'water'|'feiyue')=>({id,kind,at:t0,source:'shop' as const,affinity:0});
 p.pets!.items.push(egg('same','fire'),egg('other','phoenix'),egg('water','water'),egg('dual','feiyue'),{...main,id:'dup'});
 const gain=(foodId:string)=>{const before=main.affinity;petFeed(s,b,{petId:'m',foodId,requestId:crypto.randomUUID()},t0);return main.affinity-before};
 assert.equal(gain('same'),600);assert.equal(gain('other'),300);assert.equal(gain('dup'),300);
 assert.equal(gain('dual'),300,'风火 shares 火');
 assert.throws(()=>gain('water'),/灵蛋只能喂给同属性的灵宠：沧澜灵鲤是水属性，焰尾灵狸是火属性/);
 assert.deepEqual([sameElement('axolotl','water'),sameElement('axolotl','dragon'),sameElement('feiyue','kun'),sameElement('puni','arceus'),sameElement('fire','water')],[true,true,true,false,false]);
 assert.equal(s.audits.find(x=>x.action==='petFeed'&&(x.changes as {foodId:string}).foodId==='same')?.reason,'把灵蛋喂给同种灵宠（亲密翻倍）');
});

test('喂同种灵宠固定加 300 亲密，高等级累计多次才能升级，重试不重复加亲密',()=>{
 for(const {id:kind} of petCatalog)for(const lv of [1,20,50,99]){
  const from=affinityFor(lv,kind);assert.equal(fedAffinity(from,kind)-from,300);
  if(lv>=50)assert.equal(petLevel(fedAffinity(from,kind),kind),lv);
 }
 const s=fixture(),p=s.players[1],b=acct(s,'B'),from=affinityFor(99,'fire');
 const main={id:'high',kind:'fire' as const,at:t0,hatchedAt:t0,source:'shop' as const,affinity:from};holding(p).items.push(main);
 for(let i=0;i<7;i++){
  const food={...main,id:'food'+i,affinity:0};p.pets!.items.push(food);const key=crypto.randomUUID();
  petFeed(s,b,{petId:main.id,foodId:food.id,requestId:key},t0);petFeed(s,b,{petId:main.id,foodId:food.id,requestId:key},t0);
  assert.equal(main.affinity,from+(i+1)*300);
  assert.equal(petLevel(main.affinity,'fire'),i<6?99:100);
 }
});
