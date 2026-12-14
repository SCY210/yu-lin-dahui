import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spiritFacts} from '../app/pet-arena';
import {arceusOpeningSince,fight,petMaxHp} from '../lib/domain/pet-battle-rules';
import {applyDuelMove,startDuel,type DuelFighter} from '../lib/domain/pet-duel-rules';
import {manualFight} from '../lib/domain/pet-manual-battle';
const v=arceusOpeningSince;
const f=(kind:DuelFighter['kind'],over:Partial<DuelFighter>={}):DuelFighter=>{
 const max=petMaxHp(kind,'ascend',25);
 return {kind,stage:'ascend',level:25,hp:max,max,name:kind,petId:kind,...over};
};
const a=f('arceus'),b=f('turtle');
function cast(seed:number,version:number,c=a,foe=b){
 const st=startDuel([{playerId:'a',pets:[c]},{playerId:'b',pets:[foe]}],seed,version);
 if(st.turn===1)applyDuelMove(st,1,{type:'skill',skill:'cry'});
 return applyDuelMove(st,0,{type:'skill',skill:'jade'}).find(x=>x.move==='jade')!;
}

test('原生石板命中、失手和涅槃都发石碑动画；保留真实效果',()=>{
 const hit=cast(3,v),miss=cast(7,v),rise=cast(3,v,a,f('phoenix',{hp:1}));
 assert.ok(hit.hits?.[0]?.damage);assert.equal(spiritFacts(hit,a,v).stone,true);
 assert.equal(miss.hits?.[0]?.miss,true);assert.equal(spiritFacts(miss,a,v).stone,true);
 assert.equal(rise.note,'涅槃重生');assert.equal(rise.rise,true);
 assert.equal(spiritFacts(rise,a,v).stone,true);
});

test('开场先机、V55、麒麟同名槽、自定替换都不发原生石碑',()=>{
 const prime=startDuel([{playerId:'a',pets:[a]},{playerId:'b',pets:[b]}],3,v).steps[0];
 assert.equal(prime.kind,'passive');assert.equal(spiritFacts(prime,a,v).stone,undefined);
 assert.equal(spiritFacts(cast(3,v-1),a,v-1).stone,undefined);
 const replaced=f('arceus',{sheet:{jade:{replace:true,power:1.35}}});
 const artificial=cast(3,v,replaced);assert.ok(artificial.hits?.length);
 assert.equal(spiritFacts(artificial,replaced,v).stone,undefined);
 assert.equal(spiritFacts(artificial,f('qilin'),v).stone,undefined);
});

test('同一标记同时适用于正式自动斗法回放和自己出招',()=>{
 const auto=fight(a,b,12,v).steps.find(s=>s.move==='jade'&&!s.passive)!;
 const manual=manualFight([a],[b],3,v,[{type:'skill',skill:'jade'}]).steps.find(s=>s.move==='jade'&&s.kind==='skill')!;
 for(const p of [auto,manual])assert.equal(spiritFacts(p,a,v).stone,true);
});
