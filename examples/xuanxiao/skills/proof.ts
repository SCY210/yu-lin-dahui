import {water,tide,state,earn,catchArt,zCast,yCast,oceanWard} from './design';
import {petCatalog,isExclusivePet} from '../../../lib/domain/pet-catalog';
import {battleRulesVersion,skillsAt,afterWards,artsFor,petMaxHp} from '../../../lib/domain/pet-battle-rules';
import assert from 'node:assert/strict';
const X='xuanxiao',Z='zhencang';
const unit=(kind,stage='ascend',hp=50)=>({f:{kind,stage,max:100},hp});
function cast(actor,foe,id,damage=20){
 const hits=[],step={},calls=[];
 (actor.f.kind===X?yCast:zCast)(actor,foe,id,1,hits,(amount,info)=>{calls.push({amount,info});foe.hp-=damage;return {damage}},step);
 return {hits,calls,step}
}
assert.equal(petCatalog.filter(q=>!isExclusivePet(q.id)).length,68);
assert.equal(battleRulesVersion,77);
for(const [i,s] of ['baby','adult','ascend'].entries())assert.deepEqual(skillsAt(X,s).map(x=>x.id),water.slice(0,i+2).map(x=>x.id));
for(const [stage,victim,expected] of [['baby','ascend',false],['ascend','baby',false],['adult','adult',false],['ascend','ascend',true]]){
 const z=unit(Z,stage),x=unit(X,victim);
 cast(z,x,'zWind',0);cast(z,x,'zBolt',0);
 const move=cast(z,x,'zOrder');
 assert.equal(move.calls.length,expected?0:1);
 assert.equal(state(x).n,expected?4:0);assert.equal(x.hp,expected?70:30);
 assert.equal(z.zt.r,false);assert.equal(z.zt.w,false);
 cast(z,x,'zWind',0);cast(z,x,'zBolt',0);
 assert.equal(cast(z,x,'zOrder').calls.length,1);
}
for(const a of ['pojun','wanjian','shenlei']){
 const z=unit(Z),x=unit(X,'ascend',99);
 earn(x,7);
 const hits=[],step={};
 assert.equal(catchArt(z,x,a,hits,step),true);assert.equal(hits[0].immune,true);
 assert.equal(x.hp,100);assert.equal(state(x).n,8);assert.equal(catchArt(z,x,a,[],{}),false);
 cast(z,x,'zBolt',0);cast(z,x,'zWind',0);assert.equal(cast(z,x,'zOrder').calls.length,1);
 assert.equal(catchArt(unit(Z,'adult'),unit(X),a,[],{}),false);
 assert.equal(catchArt(unit(Z),unit(X,'adult'),a,[],{}),false);
}
for(const c of petCatalog){
 if(c.id!==Z)assert.equal(catchArt(unit(c.id),unit(X),'pojun',[],{}),false);
 if(c.id!==X)assert.equal(catchArt(unit(Z),unit(c.id),'pojun',[],{}),false);
}
{
 const z=unit(Z),x=unit(X);assert.equal(catchArt(z,x,'budong',[],{}),false);
 cast(z,x,'zWind',0);assert.equal(cast(z,x,'zClaw').calls.length,1);
 cast(z,x,'zBolt',0);assert.equal(cast(z,x,'zOrder').calls.length,0);
 assert.equal(catchArt(z,x,'pojun',[],{}),false);
}
{
 const x=unit(X),z=unit(Z);earn(x,8);
 const r=cast(x,z,'ySea').calls[0];assert.equal(r.amount,2.36);assert.equal(r.info.xsPierce,.33);assert.equal(state(x).n,0);
 cast(x,z,'yRain',0);assert.equal(state(x).n,3);
 cast(x,z,'yTap',0);assert.equal(state(x).n,3);cast(x,z,'yTap');assert.equal(state(x).n,0);
 cast(x,z,'yTap');assert.equal(state(x).n,1);
 cast(x,z,'yWing');assert.equal(x.hp,50);assert.equal(state(x).veil,false);
 earn(x,3);cast(x,z,'yWing');assert.equal(x.hp,60);assert.equal(state(x).n,2);
 assert.equal(oceanWard(x,true),.615);assert.equal(state(x).veil,false);
 assert.equal(oceanWard(x,false),.23);assert.equal(oceanWard(x,true),0);assert.equal(state(x).n,5)
}
{
 const x=unit(X);
 assert.equal(afterWards(100,x,77,false,{move:'zClaw'},true),100);
 assert.equal(afterWards(100,x,77,false,{move:'zClaw',claw:()=>1}),100);
 assert.equal(afterWards(100,x,77,true,{move:'zClaw'}),100);
 assert.equal(state(x).n,0);assert.equal(state(x).absorbed,0);
 assert.equal(afterWards(100,x,77,false,{move:'zClaw'}),77);assert.equal(state(x).n,1);
}
console.log('机制断言通过', artsFor(X),artsFor(Z));
for(const stage of ['baby','adult','ascend'])console.log(stage,[X,Z].map(id=>petMaxHp(id,stage,stage==='baby'?5:20)));
