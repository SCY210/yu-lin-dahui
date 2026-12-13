import {test} from 'node:test';
import assert from 'node:assert/strict';
import {battleRulesVersion,fight,moveElement,moveElementSince,petMaxHp,skillsAt,strikeSteps,type Fighter} from '../lib/domain/pet-battle-rules';
import type {PetKind} from '../lib/domain/pets';
import {duelBattleElement} from '../lib/domain/pet-duel-rules';

// 2026-12-13 宗主：技能也要分类，不能单单看灵宠的
const side=(kind:PetKind,arts?:Fighter['arts']):Fighter=>{const max=petMaxHp(kind,'ascend',20);return {kind,stage:'ascend',level:20,hp:max,max,...(arts?{arts}:{})}};
const f=(kind:PetKind)=>({kind,stage:'ascend' as const});

test('招式分属性 (v52)：普通攻击和通用秘术无属性，本命招式跟本系，双系每招固定一系，秘术按自己的属性',()=>{
 assert.ok(battleRulesVersion>=moveElementSince);assert.equal(moveElementSince,52);
 assert.equal(moveElement(f('fire'),'basic'),undefined,'普通攻击');
 assert.equal(moveElement(f('fire'),'spark'),'火');
 assert.equal(moveElement(f('tiger'),'swipe'),undefined,'第一招不用冷却的也是普通攻击');
 assert.equal(moveElement(f('fire'),'xuanbing'),'水','秘术按秘术自己的属性');
 assert.equal(moveElement(f('fire'),'pojun'),undefined,'通用秘术');
 assert.equal(moveElement(f('axolotl'),'bubbleshot'),undefined);
 assert.equal(moveElement(f('axolotl'),'heart'),'水');assert.equal(moveElement(f('axolotl'),'zap'),'雷');assert.equal(moveElement(f('axolotl'),'laser'),'雷');
 assert.equal(moveElement(f('feiyue'),'soar'),'风');assert.equal(moveElement(f('feiyue'),'tide'),'火');
});

test('克制按出手的那一招算：普通攻击打谁都不克不被克；旧版战报仍按灵宠算',()=>{
 let basic=0,own=0;
 for(let seed=1;seed<=40;seed++)for(const x of fight(side('fire'),side('qing'),seed).steps){
  if(x.by!==0||!x.hits?.some(h=>h.damage>0))continue;
  const landed=x.hits.filter(h=>h.damage>0);
  if(moveElement(f('fire'),x.move)===undefined){basic++;assert.ok(landed.every(h=>!h.strong&&!h.weak),`${x.name} 无属性`)}
  else{own++;assert.ok(landed.every(h=>h.strong),`${x.name} 火克风`)}
 }
 assert.ok(basic&&own,'两种招式都打出过');
 const old=fight(side('fire'),side('qing'),3,51).steps.filter(x=>x.by===0&&x.hits?.some(h=>h.damage>0));
 assert.ok(old.length&&old.every(x=>x.hits!.filter(h=>h.damage>0).every(h=>h.strong)),'v51：普通攻击也按灵宠克制');
 // 双系：雷招打雷龙不被克，水招被克
 let water=0,thunder=0;
 for(let seed=1;seed<=40;seed++)for(const x of fight(side('axolotl'),side('dragon'),seed).steps){
  if(x.by!==0)continue;const landed=(x.hits??[]).filter(h=>h.damage>0);if(!landed.length)continue;
  const e=moveElement(f('axolotl'),x.move);
  if(e==='水'){water++;assert.ok(landed.every(h=>h.weak),`${x.name}：水被雷克`)}
  if(e==='雷'){thunder++;assert.ok(landed.every(h=>!h.weak&&!h.strong),`${x.name}：同系不克`)}
 }
 assert.ok(water&&thunder);
 // 秘术按自己的属性：火系带玄冰封打火系，水克火
 const art=fight(side('fire',['xuanbing']),side('phoenix'),5).steps.filter(x=>x.by===0&&x.move==='xuanbing'&&x.hits?.some(h=>h.damage>0));
 for(const x of art)assert.ok(x.hits!.filter(h=>h.damage>0).every(h=>h.strong));
});

test('一击的克制 strikeSteps：约战和首领战同一套；阿尔宙斯举起石板后本命招式跟石板',()=>{
 const c=(kind:PetKind,plate?:'水'|'火')=>({f:side(kind),...(plate?{plate}:{})});
 assert.equal(strikeSteps(c('fire'),c('qing'),'spark',52),1);
 assert.equal(strikeSteps(c('fire'),c('qing'),'basic',52),0,'普通攻击');
 assert.equal(strikeSteps(c('fire'),c('qing'),undefined,52),0,'没给招式（顺风追击、首领群攻）算普通攻击');
 assert.equal(strikeSteps(c('fire'),c('qing'),'basic',51),1,'v51 仍按灵宠');
 const own=skillsAt('arceus','ascend')[1].id;
 assert.equal(strikeSteps(c('arceus'),c('fire'),own,52),1,'没举石板时本命招式是全系，能克火');
 assert.equal(strikeSteps(c('arceus','水'),c('fire'),own,52),1,'水滴石板：本命招式变水，克火');
 assert.equal(strikeSteps(c('arceus','水'),c('fire'),'budong',52),0,'秘术仍按秘术自己的属性');
 assert.ok(duelBattleElement(c('fire') as never,c('qing') as never,52,{id:'spark'})>1);
 assert.equal(duelBattleElement(c('fire') as never,c('qing') as never,52,{id:'basic'}),1);
 assert.ok(duelBattleElement(c('fire') as never,c('qing') as never,52)>1,'不传招式（房间提示）按灵宠');
});
