import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {puniPassives,hasPuniSeal,puniFirst,elementFactor,elementsOf,skillsAt,movesOf,canRebirth,petMaxHp,movePower,fight,type Fighter,type FightStage,type SkillId} from '../lib/domain/pet-battle-rules';
import {startDuel,applyDuelMove,type DuelFighter} from '../lib/domain/pet-duel-rules';
import {petLoadout,petSkillUp,loadoutChoices} from '../lib/domain/pet-skills';
import {coinFixture,coinEpoch} from './helpers/automatic-coins-fixture';
import {refundPuniSealTraining} from '../lib/domain/pet-puni-migration';
import {raidFight,bossFighter} from '../lib/domain/pet-raid-rules';
const ids=['seal_void','seal_element','seal_energy','seal_life','seal_cycle','seal_eternal','seal_purity'] as const;
function duel(chosen:SkillId[],hp=1000){const f:DuelFighter={kind:'puni',stage:'ascend',level:20,hp,max:1000,petId:'puni',name:'谱尼',moves:chosen},enemy:DuelFighter={...f,hp:100000,max:100000,petId:'enemy',name:'对手',moves:[]};const st=startDuel([{playerId:'a',pets:[f]},{playerId:'b',pets:[enemy]}],42,23);st.turn=0;return st}
test('v23 旧战报保留选装七封印、三阶段与四技能槽',()=>{
 const all=skillsAt('puni','ascend',23);for(const id of ids)assert.equal(all.filter(s=>s.id===id).length,1);assert.equal(new Set(all.map(s=>s.id)).size,9);
 assert.equal(skillsAt('puni','baby',23).length,3);assert.equal(skillsAt('puni','adult',23).length,6);assert.equal(all.length,9);assert.deepEqual(elementsOf('puni'),['圣灵']);for(const kind of ['qing','fire','water','turtle','dragon'] as const){assert.equal(elementFactor('puni',kind),1);assert.equal(elementFactor(kind,'puni'),1)}
 assert.deepEqual(movesOf({kind:'puni',stage:'ascend',moves:['seal_cycle','seal_purity','seal_eternal']},23).map(x=>x.id),['basic','seal_eternal','seal_purity','seal_cycle']);
});
test('v23 至 v26 的已结算战报逐步结果与主线冻结样本完全一致',()=>{
 const hash=createHash('sha256');
 for(const v of [23,24,25,26])for(const stage of ['baby','adult','ascend'] as const)for(let seed=1;seed<=8;seed++){
  const a:Fighter={kind:'puni',stage,level:20,hp:stage==='ascend'?1:1700,max:2000,skills:{seal_energy:3,seal_life:4,thunder:3,pojun:5},arts:['pojun'],moves:['seal_cycle','seal_energy','pojun']};
  const b:Fighter={kind:'dragon',stage:'ascend',level:20,hp:5000,max:5000,boost:25,defense:50,skills:{thunder:5,pojun:5},arts:['pojun'],moves:['thunder','pojun','scale']};
  hash.update(JSON.stringify(fight(a,b,seed,v)));
 }
 assert.equal(hash.digest('hex'),'e8dc0f5827209c85ce7155ff5c834d39ae6b89b367b9b9aa16e4c05449ddee3d');
});
function soulDuel(stage:FightStage='ascend',hp=1000,enemy:Partial<DuelFighter>={}){
 const f:DuelFighter={kind:'puni',stage,level:20,hp,max:1000,petId:'puni',name:'谱尼'},foe:DuelFighter={kind:'dragon',stage:'ascend',level:20,hp:100000,max:100000,boost:.2,petId:'foe',name:'对手',...enemy};
 const st=startDuel([{playerId:'a',pets:[f]},{playerId:'b',pets:[foe]}],42,27);st.turn=0;return st;
}
test('v27 七印是随成长自动解锁的被动，不占技能槽，也不能选装或消耗丹药修炼',()=>{
 assert.equal(puniPassives.length,7);assert.equal(ids.filter(id=>hasPuniSeal({kind:'puni',stage:'baby'},id)).length,2);assert.equal(ids.filter(id=>hasPuniSeal({kind:'puni',stage:'adult'},id)).length,5);
 for(const id of ids){assert.equal(hasPuniSeal({kind:'puni',stage:'ascend'},id),true);assert.equal(hasPuniSeal({kind:'qing',stage:'ascend'},id),false)}
 const s=coinFixture(),a=s.accounts[1];s.players[1].pets={items:[{id:'puni',kind:'puni',at:coinEpoch,hatchedAt:coinEpoch,grownAt:coinEpoch,ascendedAt:coinEpoch,source:'gift',affinity:0}],potions:{wisdom:20}};
 const p=s.players[1].pets.items[0];assert.equal(loadoutChoices(p,'ascend').some(x=>ids.includes(x.id as never)),false);
 assert.equal(movesOf({kind:'puni',stage:'ascend',moves:[...ids]}).length,4);
 for(const id of ids){assert.throws(()=>petLoadout(s,a,{petId:p.id,moves:[id]}),/技能/);assert.throws(()=>petSkillUp(s,a,{petId:p.id,skill:id,requestId:crypto.randomUUID()},coinEpoch),/技能/)}
 assert.equal(s.players[1].pets.potions!.wisdom,20);
 assert.deepEqual(skillsAt('puni','ascend').map(x=>x.id),['basic','roar','regen','thunder']);assert.equal(skillsAt('puni','baby').length,2);assert.equal(skillsAt('puni','adult').length,3);
 petLoadout(s,a,{petId:p.id,moves:['roar','regen','thunder']});petSkillUp(s,a,{petId:p.id,skill:'roar',requestId:crypto.randomUUID()},coinEpoch);assert.equal(p.skills!.roar,2);assert.equal(s.players[1].pets.potions!.wisdom,19);
});
test('虚无受伤后自动挡下一击；元素登场消除回合增益后封下一次技能',()=>{
 const st=soulDuel('baby');st.turn=1;const first=applyDuelMove(st,1,{type:'skill',skill:'claw'});assert.ok(first[0].hits![0].damage>0);const hp=st.sides[0].pets[0].hp;
 st.turn=1;const second=applyDuelMove(st,1,{type:'skill',skill:'claw'});assert.equal(second[0].hits![0].seal,'seal_void');assert.equal(st.sides[0].pets[0].hp,hp);assert.ok(second.some(x=>x.kind==='passive'&&x.move==='seal_void'));
 const element=soulDuel('baby');element.sides[1].pets[0].guard=3;applyDuelMove(element,0,{type:'skill',skill:'basic'});assert.equal(element.sides[1].pets[0].guard,0);const before=element.sides[0].pets[0].hp;
 element.turn=1;const blocked=applyDuelMove(element,1,{type:'skill',skill:'claw'});assert.equal(blocked[0].foiled,true);assert.match(blocked[0].note!,/元素/);assert.equal(element.sides[0].pets[0].hp,before);
});
test('能量和生命在行动结束自动触发固定伤害、回血与两技能减冷却',()=>{
 const st=soulDuel('adult',200),p=st.sides[0].pets[0];p.cd.roar=4;p.cd.regen=3;
 const steps=applyDuelMove(st,0,{type:'skill',skill:'basic'});const energy=steps.find(x=>x.kind==='passive'&&x.move==='seal_energy'),life=steps.find(x=>x.kind==='passive'&&x.move==='seal_life');
 assert.equal(energy?.hits?.[0].damage,400);assert.equal(life?.heal,250);assert.equal(p.hp,450);assert.equal(p.cd.roar,2);assert.equal(p.cd.regen,1);
});
test('圣洁自动免疫异常与能力下降，对手撒娇不能留下弱化',()=>{
 const st=soulDuel(),p=st.sides[0].pets[0];Object.assign(p,{burn:3,weak:3,slow:3,stunned:true,foiled:true});const steps=applyDuelMove(st,0,{type:'skill',skill:'basic'});
 assert.ok(steps.some(x=>x.move==='seal_purity'&&x.kind==='passive'));assert.equal(p.burn+p.weak+p.slow,0);assert.equal(p.stunned||p.foiled,false);assert.ok(steps.some(x=>x.kind==='skill'));
 const weak=soulDuel('ascend',1000,{kind:'fairy'}),q=weak.sides[0].pets[0];weak.turn=1;const response=applyDuelMove(weak,1,{type:'skill',skill:'cry'});assert.equal(q.weak,0);assert.ok(response.some(x=>x.kind==='passive'&&x.move==='seal_purity'));
});
test('轮回无须携带且仅回溯一次；永恒不额外增加行动次数；对首领遵守魂印豁免',()=>{
 const st=soulDuel('ascend',1000,{boost:1000000}),p=st.sides[0].pets[0];p.hp=1;st.turn=1;
 const first=applyDuelMove(st,1,{type:'skill',skill:'claw'});assert.equal(first[0].rise,true);assert.equal(p.hp,1000);assert.match(first[0].note!,/回溯/);
 for(let i=0;i<10&&!st.end;i++){st.turn=1;applyDuelMove(st,1,{type:'skill',skill:'claw'})}assert.equal(st.end?.winner,1);assert.equal(st.steps.filter(x=>x.rise).length,1);
 const boss=soulDuel('ascend',1,{boost:1000000,bulk:50});boss.turn=1;assert.equal(applyDuelMove(boss,1,{type:'skill',skill:'claw'})[0].rise,undefined);assert.equal(boss.end?.winner,1);
 const order=soulDuel('adult',1000,{hp:10,max:100000});assert.equal(puniFirst(order.sides[0].pets[0],order.sides[1].pets[0],27),true);assert.equal(puniFirst(order.sides[0].pets[0],{...order.sides[1].pets[0],f:{...order.sides[1].pets[0].f,bulk:2}},27),false);
 const priority=soulDuel('adult',1000,{hp:900,max:100000,boost:0,defense:100000000});priority.sides[0].pets[0].spd=1;priority.sides[1].pets[0].spd=10000;
 const fast=applyDuelMove(priority,0,{type:'skill',skill:'basic'});assert.ok(fast.some(x=>x.kind==='passive'&&x.move==='seal_eternal'));assert.equal(priority.turn,1);
 applyDuelMove(priority,1,{type:'skill',skill:'claw'});assert.equal(priority.turn,0);assert.deepEqual(priority.sides.map(x=>x.moves),[1,1]);
});
test('旧封印修炼消耗完整退回且幂等，保留主动招式、秘术等级与其他宠物',()=>{
 const s=coinFixture();s.players[1].pets={items:[{id:'puni',kind:'puni',at:coinEpoch,source:'gift',affinity:0,skills:{seal_void:5,seal_life:3,thunder:4,pojun:3},loadout:['seal_void','thunder','pojun']}],potions:{wisdom:59}};
 assert.equal(refundPuniSealTraining(s,coinEpoch),true);const h=s.players[1].pets;assert.equal(h.potions!.wisdom,72);assert.deepEqual(h.items[0].skills,{thunder:4,pojun:3});assert.deepEqual(h.items[0].loadout,['thunder','pojun']);assert.equal(refundPuniSealTraining(s,coinEpoch),false);assert.equal(h.potions!.wisdom,72);
});
test('自动斗法与首领战使用同一被动规则，确定性回放不把魂印当主动技能',()=>{
 const f:DuelFighter={kind:'puni',stage:'ascend',level:20,hp:200,max:1000,petId:'puni',name:'谱尼'},foe:Fighter={kind:'dragon',stage:'ascend',level:20,hp:100000,max:100000,boost:.1};
 const a=fight(f,foe,42,27);assert.ok(a.steps.some(s=>s.passive&&s.move==='seal_life'));assert.deepEqual(a,fight(f,foe,42,27));assert.equal(a.steps.some(s=>ids.includes(s.move as never)&&!s.passive),false);
 const boss=bossFighter({kind:'baize',name:'白泽',level:100,max:100000,hp:100000,boost:2,guard:3});const raid=raidFight([f],boss,42,27);
 assert.ok(raid.steps.some(s=>s.kind==='passive'&&s.move==='seal_life'));assert.deepEqual(raid,raidFight([f],boss,42,27));
});
test('虚无必闪下一次攻击，元素有伤害，能量护体并蓄力，生命恢复气血',()=>{
 const st=duel(['seal_void','seal_element','seal_energy']);applyDuelMove(st,0,{type:'skill',skill:'seal_void'});assert.equal(st.sides[0].pets[0].dodgeOdds,1);const hit=applyDuelMove(st,1,{type:'skill',skill:'basic'});assert.equal(hit[0].hits![0].miss,true);assert.equal(st.sides[0].pets[0].hp,1000);
 const energy=duel(['seal_energy']);applyDuelMove(energy,0,{type:'skill',skill:'seal_energy'});assert.equal(energy.sides[0].pets[0].charged,true);assert.ok(energy.sides[0].pets[0].guard>0);
 const element=duel(['seal_element']);const result=applyDuelMove(element,0,{type:'skill',skill:'seal_element'});assert.ok(result[0].hits?.length);assert.equal(movePower({},'seal_element'),1.5);
 const life=duel(['seal_life'],200),steps=applyDuelMove(life,0,{type:'skill',skill:'seal_life'});assert.equal(steps[0].heal,300);assert.equal(life.sides[0].pets[0].hp,500);
});
test('永恒重置其他技能冷却，圣洁净化负面状态并恢复护体',()=>{
 const eternal=duel(['seal_eternal','seal_void','seal_life']),p=eternal.sides[0].pets[0];p.cd.seal_void=3;p.cd.seal_life=4;applyDuelMove(eternal,0,{type:'skill',skill:'seal_eternal'});assert.equal(p.cd.seal_void,0);assert.equal(p.cd.seal_life,0);assert.ok(p.cd.seal_eternal!>0);
 const purity=duel(['seal_purity'],200),q=purity.sides[0].pets[0];q.burn=3;q.weak=3;q.slow=3;const steps=applyDuelMove(purity,0,{type:'skill',skill:'seal_purity'});assert.equal(q.burn+q.weak+q.slow,0);assert.ok(q.guard>0);assert.equal(steps[0].heal,150);assert.match(steps[0].note!,/圣洁/);
});
test('轮回必须携带且只复活一次；自动斗法与约战都实际生效并可确定性回放',()=>{
 const st=duel(['seal_cycle'],1);st.turn=1;st.sides[1].pets[0].f.boost=100;const first=applyDuelMove(st,1,{type:'skill',skill:'basic'});assert.equal(first[0].rise,true);assert.equal(st.sides[0].pets[0].hp,400);assert.match(first[0].note!,/轮回/);applyDuelMove(st,0,{type:'skill',skill:'basic'});applyDuelMove(st,1,{type:'skill',skill:'basic'});assert.equal(st.end?.winner,1);assert.equal(st.steps.filter(x=>x.rise).length,1);
 const f:Fighter={kind:'puni',stage:'ascend',level:20,hp:1,max:1000,moves:['seal_cycle']};assert.equal(canRebirth(f,23),true);assert.equal(canRebirth({...f,moves:['seal_void']},23),false);
 const foe:Fighter={kind:'dragon',stage:'ascend',level:100,hp:100000,max:100000,boost:100};const a=fight(f,foe,42,23);assert.equal(a.steps.filter(x=>x.rise).length,1);assert.deepEqual(a,fight(f,foe,42,23));
 assert.ok(petMaxHp('puni','ascend',20)>0);
});
