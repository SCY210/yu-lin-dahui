import {afterWards,skillDamageFactor,battleRulesVersion,skillsAt,petMaxHp,moveElement,strikeElements} from '../../../lib/domain/pet-battle-rules';
import {kit,config,zCast,shift,getOrder} from './design';
import assert from 'node:assert/strict';
const v=battleRulesVersion;
const base=()=>({f:{kind:'zhencang',stage:'ascend',max:285},hp:188,zt:{}});
const where=(k='ascend')=>({kind:'zhencang',stage:k});
const a=base();
assert.equal(v,77);assert.equal(skillDamageFactor(5,v,'zhencang'),1.18);assert.equal(petMaxHp('zhencang','ascend',20),285);
assert.deepEqual(['baby','adult','ascend'].map(s=>skillsAt('zhencang',s).length),[2,3,4]);
assert.equal(moveElement(where(),'zClaw'),undefined);assert.deepEqual(strikeElements(a,'zOrder',v),['雷']);
const hit=(a,id,d,scale=1)=>{
 const foe={hp:97},step={},hits=[];let m;
 zCast(a,foe,id,scale,hits,(mult,o)=>{m=[mult,o.xsPierce];foe.hp=Math.max(0,foe.hp-d);return {damage:d}},step);
 return {m,step};
}
hit(a,'zWind',0);hit(a,'zWind',1);assert.equal(getOrder(a.zt,'zOrder').n,1);
assert.deepEqual(strikeElements(a,'zOrder',v),['风']);hit(a,'zBolt',0);
assert.deepEqual(strikeElements(a,'zOrder',v),['雷']);assert.deepEqual(hit(a,'zOrder',0,1.18).m,[2.36,.40]);assert.equal(a.zt.last,null);
hit(a,'zBolt',1);hit(a,'zWind',1);
assert.equal(hit(a,'zOrder',400).step.heal,24);assert.equal(a.hp,212);
hit(a,'zWind',0);assert.deepEqual(hit(a,'zClaw',20).m,[1.2,0]);assert.equal(a.hp,217);
const guard=(id='zClaw',echo=false,breakWard=false)=>afterWards(100,a,v,breakWard,{move:id},echo);
assert.equal(guard('zClaw',true),100);assert.equal(guard('zClaw',false,true),100);
assert.equal(guard(),75);assert.equal(guard('pojun'),40);assert.equal(guard('zBolt'),75);assert.equal(guard(),100);
console.log('OK',v,kit.map(k=>k.name).join(' '))
