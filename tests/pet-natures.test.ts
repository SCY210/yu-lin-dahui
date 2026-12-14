import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,type State} from '../lib/domain/types';
import {apply} from '../lib/domain/commands';
import {petCoinBalance,treasureGrant} from '../lib/domain/treasure-shop';
import {petNature,petView,type PetKind,type PetRecord} from '../lib/domain/pets';
import {petPotionPrice} from '../lib/domain/pet-battle';
import {battleRulesVersion,movesOf,fight,natureSince,petMaxHp,petStats,side,type Fighter} from '../lib/domain/pet-battle-rules';
import {applyDuelMove,startDuel} from '../lib/domain/pet-duel-rules';
import {drawNature,isNature,natureEffect,natureIds,natureOdds,natureOf,petNatureItem,petNatures} from '../lib/domain/pet-natures';

const t0=Date.parse('2026-12-11T12:00:00Z'),day=86400000;
function fixture(){
 const s=emptyState();
 for(const id of ['A','B']){s.players.push({id,name:id,ownerId:id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''});s.accounts.push({id,email:'',role:id==='A'?'admin':'member',playerId:id})}
 s.settings.ownerAccountId='A';
 return s;
}
const acct=(s:State,id:string)=>s.accounts.find(a=>a.id===id)!;
function give(s:State,id:string,kind:PetKind,extra:Partial<PetRecord>={}){
 const pet:PetRecord={id:id+'-'+kind,kind,at:t0-30*day,source:'draw',affinity:0,hatchedAt:t0-20*day,grownAt:t0-10*day,...extra};
 const p=s.players.find(x=>x.id===id)!;p.pets=p.pets??{items:[]};p.pets.items.push(pet);
 return pet;
}
const uuid=()=>crypto.randomUUID();

test('性格: eight of them; the odds add up, 洗心丹 never gives the same one back, every pet has one from its id',()=>{
 assert.equal(natureIds.length,8);
 assert.ok(Math.abs(natureIds.reduce((n,id)=>n+natureOdds(id),0)-1)<1e-9);
 assert.equal(natureOdds('genius'),0.06,'天纵 is the rare one');
 for(let i=0;i<200;i++){const r=i/200;for(const not of natureIds)assert.notEqual(drawNature(r,not),not)}
 // a pet with no 性格 stored has the same one every time, and pets are spread over all of them about as the odds say
 const seen=new Map<string,number>();
 for(let i=0;i<5000;i++){const n=natureOf({id:'pet-'+i});assert.ok(isNature(n));assert.equal(natureOf({id:'pet-'+i}),n);seen.set(n,(seen.get(n)??0)+1)}
 for(const id of natureIds)assert.ok(Math.abs((seen.get(id)??0)/5000-natureOdds(id))<0.03,id);
 assert.equal(natureOf({id:'x',nature:'genius'}),'genius','a drawn one is kept');
 assert.equal(natureOf({id:'x',nature:'nonsense'}),natureOf({id:'x'}),'a broken value falls back to the id');
 assert.equal(natureEffect('brave'),'攻击 +5%，防御 −6%');assert.equal(natureEffect('calm'),'没有增减');
});

test('性格 in a fight (v18): attack, defence, speed and 会心 change; v17 and older battles replay as they were',()=>{
 const max=petMaxHp('tiger','adult',20),f=(nature?:Fighter['nature']):Fighter=>({kind:'tiger',stage:'adult',level:20,hp:max,max,defense:30,nature});
 assert.ok(battleRulesVersion>=49);assert.equal(natureSince,18);
 const plain=side(f(),18),brave=side(f('brave'),18),genius=side(f('genius'),18),fierce=side(f('fierce'),18);
 assert.ok(Math.abs(brave.atk/plain.atk-1.05)<1e-9&&Math.abs(brave.def/plain.def-0.94)<1e-9,'on top of the stored 开战防御');
 assert.ok(genius.atk>plain.atk&&genius.def>plain.def&&genius.spd>plain.spd);
 assert.equal(fierce.critUp,petNatures.fierce.crit);assert.equal(plain.critUp,0);
 const old=side(f('genius'),17);assert.equal(old.atk,side(f(),17).atk);assert.equal(old.critUp,0);
 // the replay of an old battle is unchanged by a 性格 it was not fought with
 for(let seed=1;seed<=20;seed++)assert.deepEqual(fight(f('genius'),f('calm'),seed,17),fight(f(),f(),seed,17));
 // a fight with 性格 is still the same every time from the same seed
 assert.deepEqual(fight(f('brave'),f('steady'),5),fight(f('brave'),f('steady'),5));
 // the page's numbers count it too
 assert.ok(petStats('tiger','adult',20,undefined,'brave').atk>petStats('tiger','adult',20).atk);
 // 约战 the same
 const d=startDuel([{playerId:'A',pets:[{...f('genius'),petId:'a',name:'a'}]},{playerId:'B',pets:[{...f(),petId:'b',name:'b'}]}],3);
 assert.equal(d.bv,battleRulesVersion);d.turn=0;applyDuelMove(d,0,{type:'skill',skill:movesOf(d.sides[0].pets[0].f)[0].id});assert.ok(d.steps.length>0);
});

test('洗心丹: pay once for a new 性格 at once; the same request once; not an egg or a pet away; the owner sets the price',async()=>{
 const s=fixture(),owner=acct(s,'A'),b=acct(s,'B'),pet=give(s,'B','fire'),egg=give(s,'B','qing',{hatchedAt:undefined,grownAt:undefined});
 treasureGrant(s,owner,{currency:'pet',playerId:'B',amount:300,reason:'测试',requestId:uuid()},t0);
 const before=natureOf(pet),req=uuid();
 const to=petNature(s,b,{petId:pet.id,expectedPrice:petNatureItem.price,requestId:req},t0,()=>0.99);
 assert.notEqual(to,before);assert.equal(pet.nature,to);assert.equal(petCoinBalance(s,'B'),200);
 assert.equal(petNature(s,b,{petId:pet.id,expectedPrice:petNatureItem.price,requestId:req},t0+1,()=>0),to,'the same request: no second draw');
 assert.equal(petCoinBalance(s,'B'),200,'and no second charge');
 assert.ok(s.audits.some(x=>x.action==='petNature'&&x.reason.includes(`换成「${petNatures[to].name}」`)));
 assert.throws(()=>petNature(s,b,{petId:egg.id,expectedPrice:100,requestId:uuid()},t0),/灵蛋还没有性格/);
 assert.throws(()=>petNature(s,b,{petId:pet.id,expectedPrice:80,requestId:uuid()},t0),/价格已更新/);
 // through the command too
 await apply(s,b,'petNature',{petId:pet.id,expectedPrice:100,requestId:uuid()},t0+2);assert.equal(petCoinBalance(s,'B'),100);
 petPotionPrice(s,owner,{heal:20,revive:40,nature:150},t0+3);
 assert.throws(()=>petNature(s,b,{petId:pet.id,expectedPrice:100,requestId:uuid()},t0+4),/价格已更新/);
 assert.throws(()=>petNature(s,b,{petId:pet.id,expectedPrice:150,requestId:uuid()},t0+4),/灵兽币不足/);
 // the member's view shows it and the price
 const v=petView(s,b,[],t0+5);
 assert.equal(v.items.find(x=>x.id===pet.id)?.nature,pet.nature);assert.equal(v.items.find(x=>x.id===egg.id)?.nature,undefined);
 assert.deepEqual(v.natureItem,{name:'洗心丹',price:150});
 // an older price form without it keeps the price
 petPotionPrice(s,owner,{heal:20,revive:40},t0+6);assert.equal(petView(s,b,[],t0+7).natureItem.price,150);
});
