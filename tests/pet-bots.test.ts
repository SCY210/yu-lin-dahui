import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,type State} from '../lib/domain/types';
import {apply} from '../lib/domain/commands';
import {petCoinBalance,treasureGrant} from '../lib/domain/treasure-shop';
import {realmLedger} from '../lib/domain/realm-rating';
import {petLevelOf,type PetKind,type PetRecord} from '../lib/domain/pets';
import {petMaxHp} from '../lib/domain/pet-battle-rules';
import {petBattleView,petBotBattle,petBotRefresh,petBotRewards,limitsOf} from '../lib/domain/pet-battle';
import {botFoe,botLevel,botLook,botRefreshMs,botSeeds,botTierInfo,botTiers,defaultBotRewards} from '../lib/domain/pet-bots';
import {petDrawPool,petRareKinds} from '../lib/domain/pet-catalog';

// 斗法人机（docs/PET_BOTS.md）：三档傀儡，赢了按难度得、输了按难度扣，打赢的那一档换新，「换一批」有冷却。
const t0=Date.parse('2026-12-15T08:00:00Z'),hour=3600000,day=24*hour;
function fixture(){
 const s=emptyState();
 for(const id of ['A','B']){s.players.push({id,name:id,ownerId:id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''});s.accounts.push({id,email:'',role:id==='A'?'admin':'member',playerId:id})}
 s.settings.ownerAccountId='A';
 return s;
}
const acct=(s:State,id:string)=>s.accounts.find(a=>a.id===id)!;
const player=(s:State,id:string)=>s.players.find(p=>p.id===id)!;
function give(s:State,id:string,kind:PetKind,extra:Partial<PetRecord>={}){
 const pet:PetRecord={id:id+'-'+kind,kind,at:t0-30*day,source:'draw',affinity:0,hatchedAt:t0-20*day,grownAt:t0-10*day,...extra};
 const p=player(s,id);p.pets=p.pets??{items:[]};p.pets.items.push(pet);p.pets.carry=[...(p.pets.carry??[]),{petId:pet.id,at:t0-20*day}];
 return pet;
}
const uuid=()=>crypto.randomUUID();
/** A random() that returns the given values in turn (the fight seed, then the new bot's seed). */
const seq=(...xs:number[])=>{let i=0;return ()=>xs[Math.min(i++,xs.length-1)]};

test('three tiers: same stage as the pet sent, levels below and above it, the bots stay the same until refreshed',()=>{
 assert.deepEqual([...botTiers],['easy','normal','hard']);
 assert.ok(botTierInfo.easy.levelGap<botTierInfo.normal.levelGap&&botTierInfo.normal.levelGap<botTierInfo.hard.levelGap);
 assert.equal(botLevel('easy',2),1,'never below Lv.1');assert.equal(botLevel('hard',99),100,'never above Lv.100');
 const seeds=botSeeds('B');assert.deepEqual(botSeeds('B'),seeds,'derived from the player when nothing saved');assert.notDeepEqual(botSeeds('C'),seeds);
 assert.deepEqual(botSeeds('B',{seeds:[1,2,3]}),[1,2,3]);
 for(let k=0;k<200;k++){
  const easy=botLook(k*7919,'easy'),hard=botLook(k*7919,'hard');
  assert.ok((petDrawPool as readonly string[]).includes(easy.kind),'easy bots come from the draw pool');
  assert.ok(!(petDrawPool as readonly string[]).includes(hard.kind),'hard bots are rare or 山海');
  assert.ok(easy.name.startsWith('木傀儡·')&&hard.name.startsWith('玄铁傀儡·'));
 }
 const foe=botFoe(42,'normal',{stage:'adult',level:30});
 assert.equal(foe.stage,'adult');assert.equal(foe.level,30+botTierInfo.normal.levelGap);assert.equal(foe.hp,foe.max);assert.equal(foe.max,petMaxHp(foe.kind,'adult',foe.level));
 assert.ok(foe.nature,'a nature of its own');assert.ok(foe.defense&&foe.defense>0);
 assert.ok(petRareKinds.length>0);
});

test('winning pays by tier and refreshes that tier; losing takes the fine down to 0 at most; both use a sortie',()=>{
 const s=fixture(),pet=give(s,'B','fire',{affinity:4000});
 treasureGrant(s,acct(s,'A'),{currency:'pet',playerId:'B',amount:100,reason:'测试',requestId:uuid()},t0);
 const before=petBattleView(s,acct(s,'B'),realmLedger(s,t0),t0)!;
 assert.deepEqual(before.bots?.rewards,defaultBotRewards);assert.equal(before.bots?.refreshAt,null);
 assert.equal(before.sorties?.left,limitsOf(s).sortieCap);
 // try fight seeds until one is won against easy, and one lost against hard
 let won,lost;
 for(let i=0;i<300&&(!won||!lost);i++){
  const x=(i+0.5)/300;
  if(!won){const c=structuredClone(s);const log=petBotBattle(c,acct(c,'B'),{tier:'easy',petId:pet.id,requestId:uuid()},t0,seq(x,0.25));if(log.winner===0)won={c,log}}
  if(!lost){const c=structuredClone(s);const log=petBotBattle(c,acct(c,'B'),{tier:'hard',petId:pet.id,requestId:uuid()},t0,seq(x,0.25));if(log.winner===1)lost={c,log}}
 }
 assert.ok(won&&lost,'easy can be won and hard can be lost');
 {const {c,log}=won!;
  assert.equal(log.bot,'easy');assert.equal(log.coins,defaultBotRewards.win[0]);assert.equal(petCoinBalance(c,'B'),100+defaultBotRewards.win[0]);
  const h=player(c,'B').pets!;
  assert.equal(h.bots?.seeds[0],Math.floor(0.25*4294967296)>>>0,'the easy one is replaced');
  assert.equal(h.bots?.seeds[1],botSeeds('B')[1],'the others stay');
  assert.equal(h.sorties?.length,1,'one sortie used');assert.equal(h.battles,undefined,'not in the battles between members');
  const p=h.items[0];assert.ok((p.affinity??0)>4000,'affinity as for a win');assert.equal(p.wins,undefined,'not counted in the pet record');
  const v=petBattleView(c,acct(c,'B'),realmLedger(c,t0),t0)!;
  assert.equal(v.battles[0].id,log.id);assert.equal(v.battles[0].bot,'easy');assert.equal(v.battles[0].side,0);assert.equal(v.battles[0].defenderName,log.defender.name);
  assert.equal(v.sorties?.left,limitsOf(c).sortieCap-1);
  assert.equal(c.treasureLedger.filter(r=>r.playerId==='B'&&r.reason==='斗法人机（简单）').length,1);
 }
 {const {c,log}=lost!;
  assert.equal(log.coins,0);assert.equal(log.fine,defaultBotRewards.fine[2]);assert.equal(petCoinBalance(c,'B'),100-defaultBotRewards.fine[2]);
  assert.deepEqual(player(c,'B').pets!.bots,undefined,'a loss keeps the same bot');
 }
 // the same request is not settled twice
 {const {c,log}=won!;const again=petBotBattle(c,acct(c,'B'),{tier:'easy',petId:pet.id,requestId:log.id},t0+hour,seq(0.9));assert.equal(again,log);assert.equal(petCoinBalance(c,'B'),100+defaultBotRewards.win[0])}
 // the fine never takes the balance below 0
 {const c=structuredClone(s);c.treasureLedger=[];
  let log;for(let i=0;i<300;i++){const d=structuredClone(c);log=petBotBattle(d,acct(d,'B'),{tier:'hard',petId:pet.id,requestId:uuid()},t0,seq((i+0.5)/300));if(log.winner===1){assert.equal(log.fine,undefined);assert.equal(petCoinBalance(d,'B'),0);break}}
  assert.equal(log?.winner,1);
 }
});

test('the same rules as setting out: resting, sorties left, wounds',()=>{
 const s=fixture(),pet=give(s,'B','water',{affinity:3000});
 petBotBattle(s,acct(s,'B'),{tier:'easy',petId:pet.id,requestId:uuid()},t0,seq(0.3,0.6));
 assert.throws(()=>petBotBattle(s,acct(s,'B'),{tier:'easy',petId:pet.id,requestId:uuid()},t0+1000,seq(0.3)),/喘口气/);
 const L=limitsOf(s),h=player(s,'B').pets!;
 h.sorties=Array.from({length:L.sortieCap},()=>t0);
 assert.throws(()=>petBotBattle(s,acct(s,'B'),{tier:'easy',petId:pet.id,requestId:uuid()},t0+120000,seq(0.3)),/出征次数用完/);
 assert.throws(()=>petBotBattle(s,acct(s,'B'),{tier:'mega',petId:pet.id,requestId:uuid()} as never,t0+hour),/Invalid/);
});

test('换一批 refreshes all three, then waits; the owner (not the deputy) sets the rewards',()=>{
 const s=fixture();give(s,'B','qing');
 const old=botSeeds('B');
 petBotRefresh(s,acct(s,'B'),t0,seq(0.1,0.2,0.3));
 assert.deepEqual(player(s,'B').pets!.bots?.seeds,[0.1,0.2,0.3].map(x=>Math.floor(x*4294967296)>>>0));assert.notDeepEqual(player(s,'B').pets!.bots?.seeds,old);
 assert.equal(petBattleView(s,acct(s,'B'),realmLedger(s,t0),t0)!.bots?.refreshAt,t0+botRefreshMs);
 assert.throws(()=>petBotRefresh(s,acct(s,'B'),t0+botRefreshMs-60000),/分钟后才能再换一批/);
 petBotRefresh(s,acct(s,'B'),t0+botRefreshMs,seq(0.5));
 // 副宗主 is an admin but not the owner
 s.players.push({id:'D',name:'D',ownerId:'D',initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''});s.accounts.push({id:'D',email:'',role:'admin',playerId:'D'});
 assert.throws(()=>petBotRewards(s,acct(s,'D'),{win:[1,2,3],fine:[1,1,1]},t0),/只有宗主/);
 assert.throws(()=>petBotRewards(s,acct(s,'B'),{win:[1,2,3],fine:[1,1,1]},t0),/只有宗主/);
 apply(s,acct(s,'A'),'petBotRewards',{win:[10,20,50],fine:[0,4,9]},t0);
 assert.deepEqual(s.settings.petBotRewards,{win:[10,20,50],fine:[0,4,9]});
 assert.equal(s.audits.at(-1)?.action,'petBotRewards');
 assert.deepEqual(petBattleView(s,acct(s,'B'),realmLedger(s,t0),t0)!.bots?.rewards,{win:[10,20,50],fine:[0,4,9]});
 assert.throws(()=>petBotRewards(s,acct(s,'A'),{win:[1,2],fine:[1,1,1]} as never,t0));
});

test('bots scale with the pet sent: a level-1 baby meets level-1 bots, a high adult meets close levels',()=>{
 const s=fixture(),pet=give(s,'B','fire',{affinity:0,grownAt:undefined});
 const level=petLevelOf(pet);
 const foe=botFoe(botSeeds('B')[0],'easy',{stage:'baby',level});
 assert.equal(foe.level,Math.max(1,level+botTierInfo.easy.levelGap));assert.equal(foe.stage,'baby');
});
