import {test} from 'node:test';
import assert from 'node:assert/strict';
import {club} from './helpers/performance-fixture';
import {affinityFor,petEggOdds,petEggPrice,petLevelOf,type PetRecord,type PetHolding} from '../lib/domain/pet-catalog';
import {petCare,petClaim,petDay,petView,petSupportEggs,petEggSell,petFeed,petBreak,petQuicken,petHatch,petEggBuy,petSelfActions} from '../lib/domain/pets';
import {petSkillUp,wisdomHoldLimit} from '../lib/domain/pet-skills';
import {settlePetSupport,supportActive,supportView,trained} from '../lib/domain/pet-support';
import {changeTarnRewards} from '../lib/domain/tarn-admin';
import {initialTarnRewards} from '../lib/domain/tarn-rewards';
import {treasureBalance} from '../lib/domain/treasure-ledger';
import {madridWeek} from '../lib/domain/pet-buffs';

const time=Date.parse('2026-12-14T12:00:00Z'),day=86400000;
function pet(lv:number,extra:Partial<PetRecord>={}):PetRecord{
 return {kind:'fire',source:'draw',id:crypto.randomUUID(),at:time-2000,hatchedAt:time-1000,
  grownAt:time-900,ascendedAt:time-850,affinity:affinityFor(lv,'fire'),...extra};
}
function example(...items:PetRecord[]){
 const {s}=club(0,5),a=s.accounts[1],p=s.players[1],h:PetHolding={items,claimedAt:time-10};p.pets=h;
 settlePetSupport(s,time);return {s,a,p,h};
}
const request=()=>({requestId:crypto.randomUUID()});
test('扶持按首次开启时的全部持有量判断，三只八级化形的老阵容不能重返',()=>{
 const {s,h,a}=example(pet(8),pet(10,{storage:'stored'}),pet(8,{hidden:true}));
 assert.equal(h.support?.ended,'veteran');assert.equal(supportView(s,h,time,petDay(time)),undefined);
 assert.equal(petCare(s,a,{petId:h.items[0].id,tap:5},time),5);
 h.items.pop();assert.equal(settlePetSupport(s,time+1),false);
 assert.equal(supportActive(s,h),false);assert.throws(()=>petSupportEggs(s,a,request(),time),/不在/);
 assert.equal(s.audits.filter(x=>x.action==='petSupportStart').length,1);
});
test('上线时不足三只八级，后来达到八级仍享扶持，三只十级化形后永久毕业',()=>{
 const last=pet(7),{s,h,a}=example(pet(10),pet(10),last);
 last.affinity=affinityFor(8,'fire');assert.equal(trained(h,8),3);
 settlePetSupport(s,time+20);assert.equal(supportActive(s,h),true);
 last.affinity=affinityFor(10,'fire')-4;
 assert.equal(petCare(s,a,{petId:last.id,tap:2},time+30),4);
 assert.equal(petLevelOf(last),10);assert.equal(h.support?.ended,'graduate');
 h.items.shift();assert.equal(supportActive(s,h),false);
 assert.equal(petCare(s,a,{petId:last.id,tap:1},time+40),1);
});
test('只双倍每日免费份额，库存灵果、过线部分和十级以上保持原值',()=>{
 const baby=pet(1,{grownAt:undefined,ascendedAt:undefined});
 const {s,h,a}=example(baby,pet(10));h.fruits=2;
 assert.equal(petCare(s,a,{petId:baby.id,fruit:5,stroke:20,catch:8,tap:10},time),69*2+10);
 assert.equal(h.fruits,0);assert.equal(petCare(s,a,{petId:baby.id,fruit:1,tap:1},time),0);
 assert.equal(petCare(s,a,{petId:h.items[1].id,tap:3},time),3);
 baby.affinity=affinityFor(10,'fire')-4;
 assert.equal(petCare(s,a,{petId:baby.id,tap:10},time+day),12);
 assert.equal(petCare(s,a,{petId:baby.id,stroke:1},time+day),1);
});
test('每周三个有效照顾日只发一次，悟道丹满仓时保留余量，消耗后自动补入',()=>{
 const {s,h,a}=example(pet(2),pet(3));
 h.potions={wisdom:wisdomHoldLimit-1};
 const act=(d:number,i=0)=>petCare(s,a,{petId:h.items[i].id,tap:1},time+d*day);
 assert.equal(petCare(s,a,{petId:h.items[0].id,tap:0},time),0);assert.equal(h.support?.care?.days.length??0,0);
 act(0);act(0,1);act(1);assert.equal(h.breaks,undefined);assert.equal(h.support?.care?.days.length,2);
 act(2);act(2,1);act(3);assert.equal(h.breaks,1);assert.equal(h.potions.wisdom,60);assert.equal(h.support?.pendingWisdom,2);
 petSkillUp(s,a,{...request(),petId:h.items[0].id,skill:'basic'},time+4*day);
 assert.equal(h.potions.wisdom,60);assert.equal(h.support?.pendingWisdom,1);
 petSkillUp(s,a,{...request(),petId:h.items[0].id,skill:'basic'},time+4*day);
 assert.equal(h.potions.wisdom,59);assert.equal(h.support?.pendingWisdom,undefined);
 const preview=supportView(s,h,time+7*day,petDay(time+7*day))!;
 assert.equal(preview.days,0);assert.equal(preview.paid,false);
 act(7);act(8);act(9);assert.equal(h.breaks,2);assert.equal(h.support?.care?.week,madridWeek(time+7*day));
 assert.equal(s.audits.filter(x=>x.action==='petSupportWeek').length,2);
});
test('绑定蛋只按五十羽币基础档随机，已有蛋和仓库计入，不能出售、喂掉或用于破境',()=>{
 const target=pet(1,{ascendedAt:undefined}),{s,h,a,p}=example(target);
 const c=request(),before=treasureBalance(s,p.id);
 assert.equal(petEggPrice,50);assert.equal(petSupportEggs(s,a,c,time,()=>.25),2);
 assert.equal(h.items.length,3);assert.equal(treasureBalance(s,p.id),before);
 assert.equal(petSupportEggs(s,a,c,time+1),2);assert.equal(h.items.length,3);
 assert.throws(()=>petSupportEggs(s,a,request(),time),/已经领过/);
 const eggs=h.items.slice(1);assert.ok(eggs.every(x=>x.kind==='fire'&&x.source==='support'&&!x.price));
 const egg=eggs[1];assert.equal(h.nest,eggs[0].id);
 const view=petView(s,a,[],time);
 assert.equal(view.items.length,1);assert.equal(view.eggs.length,2);
 assert.equal(view.eggs.find(x=>x.id===egg.id)!.sellPrice,undefined);
 assert.ok(view.storage.every(x=>x.bound));
 assert.deepEqual(view.items[0].foods,[]);
 assert.throws(()=>petEggSell(s,a,{...request(),petId:egg.id},time),/绑定/);
 assert.throws(()=>petFeed(s,a,{...request(),petId:target.id,foodId:egg.id},time),/绑定/);
 assert.throws(()=>petBreak(s,a,{...request(),petId:target.id,eggId:egg.id},time),/绑定/);
 h.nest=egg.id;egg.nestAt=time;
 h.quickenGifts=[{packId:'p',title:'测试',from:'owner',quantity:1,at:time,message:''}];
 petQuicken(s,a,{...request(),petId:egg.id,useHeld:true},time+500);
 petHatch(s,a,{petId:egg.id},time+550);
 assert.ok(egg.hatchedAt);assert.equal(egg.source,'support');
 assert.throws(()=>petFeed(s,a,{...request(),petId:target.id,foodId:egg.id},time+600),/绑定/);
 const other=example(pet(1),pet(1,{hatchedAt:undefined,storage:'stored'}));
 assert.equal(petSupportEggs(other.s,other.a,request(),time,()=>.999999),1);
 assert.equal(other.h.items.at(-1)?.kind,petEggOdds.at(-1)?.kind);
 assert.throws(()=>petSupportEggs(s,a,{...request(),egg:'kunlun'},time));
});
test('新人原有免费蛋与绑定补领相互独立，不能伪造价格和指定高档蛋',()=>{
 const {s,a,h}=example(pet(1));h.items=[];delete h.claimedAt;
 assert.equal(petSupportEggs(s,a,request(),time),2);
 petClaim(s,a,request(),time);assert.equal(h.items.length,3);
 assert.throws(()=>petEggBuy(s,a,{...request(),egg:'poke',expectedPrice:0},time));
});
test('落羽潭奖励只准宗主改，校验范围，保留前后值和配置版本',()=>{
 const {s}=example(pet(3));s.accounts[2].role='admin';
 const edit={...initialTarnRewards,base:[10,24,50],daily:10};
 assert.equal(petSelfActions.includes('petTarnRewards'),false);
 for(const a of s.accounts.slice(1,3))assert.throws(()=>changeTarnRewards(s,a,edit,time),/只有宗主/);
 for(const bad of [{daily:-1},{base:[1,2]},{lunaPity:0},{chance:[0,1,101]},{marks:[0,2,17]},{risk:1.5},{fee:0}]){
  assert.throws(()=>changeTarnRewards(s,s.accounts[0],{...edit,...bad},time));
 }
 assert.ok(!s.settings.tarnRewards);
 changeTarnRewards(s,s.accounts[0],edit,time);
 assert.deepEqual(s.settings.tarnRewards,{...edit,revision:1});
 assert.throws(()=>changeTarnRewards(s,s.accounts[0],edit,time),/已更新/);
 const last=s.audits.at(-1)!;assert.equal(last.action,'petTarnRewards');
 assert.deepEqual(last.changes,{before:initialTarnRewards,after:s.settings.tarnRewards});
});
