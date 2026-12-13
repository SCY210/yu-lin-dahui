import {test} from 'node:test';
import assert from 'node:assert/strict';
import {artPower,fight,petDefense,petMaxHp,skillsAt,wiltHeal,wiltRule,wilts,type Fighter} from '../lib/domain/pet-battle-rules';
import type {PetKind} from '../lib/domain/pet-catalog';

function pet(kind:PetKind,stage:'adult'|'ascend',arts:Fighter['arts']):Fighter{
 const max=petMaxHp(kind,stage,20),own=skillsAt(kind,stage).map(s=>s.id),skills:Fighter['skills']={};
 for(const id of [...own,...arts!])skills[id]=5;
 return {kind,stage,level:20,hp:max,max,defense:petDefense(kind,stage,20),skills,arts,moves:[...arts!,...own.slice(1)].slice(0,3)};
}
const budongHeals=(v:number,stage:'adult'|'ascend')=>{
 const heals:number[]=[];
 for(let seed=1;seed<=60;seed++){
  const r=fight(pet('axolotl',stage,['pojun','xuanbing']),pet('qilin','ascend',['pojun','budong']),seed,v);
  for(const s of r.steps)if(s.by===1&&s.move==='budong'&&s.heal!==undefined)heals.push(s.heal);
 }
 return heals;
};

test('樱华蚀愈 (v35–v36): only an ascended 樱冠六角 had it, it cut 秘术 healing to three tenths, and v37 took it away',()=>{
 assert.equal(wilts({kind:'axolotl',stage:'ascend'},35),true);assert.equal(wilts({kind:'axolotl',stage:'ascend'},36),true);
 assert.equal(wilts({kind:'axolotl',stage:'ascend'},37),false,'宗主 2026-12-13: no buff for 六角 alone');
 assert.equal(wilts({kind:'axolotl',stage:'adult'},35),false);
 assert.equal(wilts({kind:'axolotl',stage:'ascend'},34),false,'older battles replay as they were');
 assert.equal(wilts({kind:'qilin',stage:'ascend'},35),false);
 assert.equal(wiltHeal({wilt:1},100),100*wiltRule.share);assert.equal(wiltHeal({},100),100);
});

test('樱华蚀愈 (v35–v36): a 麒麟 hit by an ascended 六角 healed far less with 不动明王; v34, v37 and an adult 六角 do not',()=>{
 const full=Math.round(petMaxHp('qilin','ascend',20)*artPower('budong',5,35,'qilin','ascend').heal!);
 const now=budongHeals(35,'ascend'),before=budongHeals(34,'ascend'),adult=budongHeals(35,'adult'),after=budongHeals(37,'ascend');
 assert.ok(now.length>10&&before.length>10&&adult.length>10&&after.length>10);
 assert.ok(after.some(x=>x>Math.round(full*wiltRule.share)+1),'v37 heals in full again');
 const most=(xs:number[])=>Math.max(...xs);
 assert.ok(most(now)<=Math.round(full*wiltRule.share)+1,`every 不动明王 heal is cut: ${most(now)} vs ${full}`);
 assert.ok(before.some(x=>x>Math.round(full*wiltRule.share)+1),'v34 heals in full');
 assert.ok(adult.some(x=>x>Math.round(full*wiltRule.share)+1),'an adult 六角 has no 樱华蚀愈');
});
