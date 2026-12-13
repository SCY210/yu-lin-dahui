import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState} from '../lib/domain/types';
import {affinityFor,petAffinityOf,petCatalog,petLevelOf,type PetRecord} from '../lib/domain/pet-catalog';
import {migratePetLevelBaseline,petHundredLevelSince} from '../lib/domain/pet-level-baseline';
import {migratePetLevelCurve} from '../lib/domain/pet-level-curve';
import {bestHomePet,petCare,petClaim,petFeed,petView} from '../lib/domain/pets';
import {petBattle} from '../lib/domain/pet-battle';
import {fight} from '../lib/domain/pet-battle-rules';
import {duelRoster} from '../lib/domain/pet-duel';

const now=petHundredLevelSince+86400000;
function fixture(){
 const s=emptyState();
 for(const id of ['a','b']){
  s.players.push({id,name:id,ownerId:id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:'',pets:{items:[]}});
  s.accounts.push({id,email:'',role:'member',playerId:id});
 }
 return s;
}
function oldPet(extra:Partial<PetRecord>={}):PetRecord{return {id:crypto.randomUUID(),kind:'fire',source:'shop',at:petHundredLevelSince-1,hatchedAt:petHundredLevelSince-1,affinity:1000000,curve:3,...extra}}

test('旧满级按每种稀有度恢复20级，历史亲密留存；低等级进度、新版高等级不变，重读不重置',()=>{
 const s=fixture(),items=s.players[0].pets!.items;
 for(const kind of petCatalog.map(x=>x.id))items.push(oldPet({kind}));
 const low=oldPet({affinity:affinityFor(19,'fire')+123}),fresh=oldPet({at:petHundredLevelSince,affinity:affinityFor(70,'fire')});items.push(low,fresh);
 assert.equal(migratePetLevelBaseline(s,petHundredLevelSince-1),false);
 assert.equal(migratePetLevelBaseline(s,now),true);
 for(const pet of items.slice(0,-2)){
  assert.equal(petLevelOf(pet),20);assert.equal(petAffinityOf(pet),affinityFor(20,pet.kind));assert.equal(pet.affinity,1000000);
  pet.affinity+=affinityFor(21,pet.kind)-affinityFor(20,pet.kind);
  assert.equal(petLevelOf(pet),21);
 }
 assert.equal(petLevelOf(low),19);assert.equal(petAffinityOf(low),low.affinity);assert.equal(petLevelOf(fresh),70);
 const saved=structuredClone(s);
 assert.equal(migratePetLevelBaseline(s,now+1),false);assert.deepEqual(s,saved);
 assert.equal(s.audits.filter(x=>x.action==='migratePetLevelBaseline').length,1);
 assert.equal(migratePetLevelBaseline(fixture(),now),false);
});

test('早期曲线先换算，再恢复旧满级；新领蛋直接记录起点，之后达到百级不被误降',()=>{
 const s=fixture(),pet=oldPet({at:Date.parse('2026-10-01'),affinity:100000,curve:undefined});s.players[0].pets!.items.push(pet);
 migratePetLevelCurve(s,now);const converted=pet.affinity;
 migratePetLevelBaseline(s,now);assert.equal(petLevelOf(pet),20);assert.equal(pet.affinity,converted);
 const fresh=petClaim(s,s.accounts[1],{requestId:crypto.randomUUID()},now);fresh.affinity=affinityFor(100,fresh.kind);
 assert.equal(fresh.levelBaseline?.offset,0);assert.equal(migratePetLevelBaseline(s,now+1),false);assert.equal(petLevelOf(fresh),100);
});

test('修复后照顾、固定300喂养只推进新进度，界面和自动携带按有效亲密，重发不重复喂',()=>{
 const s=fixture(),p=s.players[0],a=s.accounts[0],pet=oldPet(),food=oldPet({kind:'phoenix',affinity:0,hatchedAt:undefined}),food2=oldPet({kind:'phoenix',affinity:0,hatchedAt:undefined}); // 同属性的别种灵蛋：固定 300（同种灵蛋 2026-12-13 起翻倍，别的属性不能喂）
 p.pets!.items.push(pet,food,food2);migratePetLevelBaseline(s,now);
 const baseline=structuredClone(pet.levelBaseline),start=affinityFor(20,pet.kind);
 petCare(s,a,{petId:pet.id,tap:10,fruit:3},now);assert.equal(petAffinityOf(pet),start+25);
 const requestId=crypto.randomUUID();petFeed(s,a,{petId:pet.id,foodId:food.id,requestId},now);
 petFeed(s,a,{petId:pet.id,foodId:food.id,requestId},now+1);
 assert.equal(petAffinityOf(pet),start+325);assert.equal(petLevelOf(pet),20);
 petFeed(s,a,{petId:pet.id,foodId:food2.id,requestId:crypto.randomUUID()},now+2);
 assert.equal(petAffinityOf(pet),start+625);assert.equal(petLevelOf(pet),21);assert.deepEqual(pet.levelBaseline,baseline);
 const shown=petView(s,a,[],now).items[0];assert.equal(shown.affinity,start+625);assert.equal(shown.level,21);assert.equal(shown.levelRestored,true);
 assert.equal('levelBaseline' in shown,false);
 const genuine=oldPet({at:now,affinity:affinityFor(22,'fire')});p.pets!.items.push(genuine);
 assert.equal(bestHomePet(p.pets,now),genuine,'历史溢出不抢走携带位置');
 const roster=duelRoster(s,p,now);assert.equal(roster[0].petId,genuine.id);
 const noHistory=new Proxy(s,{get(target,key){if(key==='matches')throw new Error('已有计数时不应重放修为账本');return Reflect.get(target,key)}});
 assert.deepEqual(duelRoster(noHistory,p,now,[]),roster,'轮询复用已算好的陪伴局数，结果一致');
 const restored=roster.find(x=>x.petId===pet.id)!;assert.equal(restored.level,21);assert.equal(restored.affinity,start+625);
});

test('旧高等级战报不改写或重新计算；修复后的新战斗使用20级并正常增加获胜亲密',()=>{
 const s=fixture();
 for(const p of s.players){const pet=oldPet();p.pets!.items.push(pet);p.pets!.carry=[{petId:pet.id,at:pet.at}]}
 petBattle(s,s.accounts[0],{targetId:'b',petId:s.players[0].pets!.items[0].id,requestId:crypto.randomUUID()},now,()=>0.3);
 const log=structuredClone(s.players[0].pets!.battles![0]),replay=fight(log.attacker,log.defender,log.seed,log.v);
 assert.equal(log.attacker.level,100);
 migratePetLevelBaseline(s,now+1);
 assert.deepEqual(s.players[0].pets!.battles![0],log);assert.deepEqual(fight(log.attacker,log.defender,log.seed,log.v),replay);
 for(const p of s.players){const pet=p.pets!.items[0];pet.fight=undefined;pet.wounds=undefined;pet.fought=undefined}
 const before=s.players.map(p=>petAffinityOf(p.pets!.items[0]));
 const latest=petBattle(s,s.accounts[0],{targetId:'b',petId:s.players[0].pets!.items[0].id,requestId:crypto.randomUUID()},now+86400000,()=>0.4);
 assert.equal(latest.attacker.level,20);assert.equal(latest.defender.level,20);
 assert.ok(s.players.some((p,i)=>petAffinityOf(p.pets!.items[0])>before[i]));
});
