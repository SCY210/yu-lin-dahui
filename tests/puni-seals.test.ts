import {test} from 'node:test';
import assert from 'node:assert/strict';
import {elementFactor,elementsOf,skillsAt,movesOf,canRebirth,petMaxHp,movePower,fight,type Fighter,type SkillId} from '../lib/domain/pet-battle-rules';
import {startDuel,applyDuelMove,type DuelFighter} from '../lib/domain/pet-duel-rules';
import {petLoadout,petSkillUp,loadoutChoices} from '../lib/domain/pet-skills';
import {coinFixture,coinEpoch} from './helpers/automatic-coins-fixture';
const ids=['seal_void','seal_element','seal_energy','seal_life','seal_cycle','seal_eternal','seal_purity'] as const;
function duel(chosen:SkillId[],hp=1000){const f:DuelFighter={kind:'puni',stage:'ascend',level:20,hp,max:1000,petId:'puni',name:'谱尼',moves:chosen},enemy:DuelFighter={...f,hp:100000,max:100000,petId:'enemy',name:'对手',moves:[]};const st=startDuel([{playerId:'a',pets:[f]},{playerId:'b',pets:[enemy]}],42,23);st.turn=0;return st}
test('七大封印全部可见并按品阶解锁；每场仍只带四技能，其他灵宠不能学',()=>{
 const all=skillsAt('puni','ascend');for(const id of ids)assert.equal(all.filter(s=>s.id===id).length,1);assert.equal(new Set(all.map(s=>s.id)).size,9);
 assert.equal(skillsAt('puni','baby').length,3);assert.equal(skillsAt('puni','adult').length,6);assert.equal(all.length,9);assert.deepEqual(elementsOf('puni'),['圣灵']);for(const kind of ['qing','fire','water','turtle','dragon'] as const){assert.equal(elementFactor('puni',kind),1);assert.equal(elementFactor(kind,'puni'),1)}
 const s=coinFixture(),a=s.accounts[1];s.players[1].pets={items:[{id:'puni',kind:'puni',at:coinEpoch,hatchedAt:coinEpoch,grownAt:coinEpoch,ascendedAt:coinEpoch,source:'gift',affinity:0}],potions:{wisdom:20}};
 const p=s.players[1].pets.items[0];assert.equal(loadoutChoices(p,'ascend').length,9,'v25: 普通攻击 too');
 petLoadout(s,a,{petId:p.id,moves:['seal_cycle','seal_purity','seal_eternal']});assert.deepEqual(movesOf({...p,stage:'ascend',moves:p.loadout}).map(x=>x.id),['basic','seal_eternal','seal_purity','seal_cycle']);
 assert.throws(()=>petLoadout(s,a,{petId:p.id,moves:ids.slice(0,5)}),'at most four (v25: 普通攻击 may be left out)');p.kind='qing' as typeof p.kind;assert.throws(()=>petSkillUp(s,a,{petId:p.id,skill:'seal_void',requestId:crypto.randomUUID()},coinEpoch),/技能/);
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
