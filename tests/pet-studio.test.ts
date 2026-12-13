import {test} from 'node:test';
import assert from 'node:assert/strict';
import {coinFixture,coinEpoch} from './helpers/automatic-coins-fixture';
import {apply} from '../lib/domain/commands';
import {saveSkillDesign} from '../lib/domain/pet-studio';
import {battleSide} from '../lib/domain/pet-battle';
import {carriedMoves,petSkillView} from '../lib/domain/pet-skills';
import {duelRoster} from '../lib/domain/pet-duel';
import {startDuel,applyDuelMove} from '../lib/domain/pet-duel-rules';
import {bossFighter,raidFight} from '../lib/domain/pet-raid-rules';
import {atlasWard,clearHeal,fight,movesOf,rebirthFor,side,turnsClear,type SkillId} from '../lib/domain/pet-battle-rules';
import type {PetRecord} from '../lib/domain/pet-catalog';
import {atlasDefaults,type CraftedId} from '../lib/domain/pet-design';

const design={type:'create',revision:0,element:'火',active:true,name:'落霞印',
 rule:{replace:true,power:1,power5:3,hits:2,cool:4,trigger:'hit',chance:100,status:'weak',turns:3,heal:10,heal5:30}};
function fixture(){
 const s=coinFixture(),[owner,member,deputy]=s.accounts;
 deputy.role='admin';
 const pet:PetRecord={id:'fox',kind:'fire',source:'draw',affinity:1200,at:1,hatchedAt:2,grownAt:3,ascendedAt:4};
 const p=s.players[1];p.pets={items:[pet],potions:{wisdom:20}};
 const submit=(payload:unknown)=>saveSkillDesign(s,owner,payload,coinEpoch);
 const snapshot=()=>battleSide(p,pet,{hp:500,max:1000},s.settings.petStudio);
 return {s,owner,member,deputy,pet,submit,snapshot};
}
const target={kind:'turtle' as const,stage:'ascend' as const,hp:1500,max:1500,level:15,name:'玄武',petId:'t'};
function cast(f:ReturnType<ReturnType<typeof fixture>['snapshot']>,id:SkillId,seed=1){
 const st=startDuel([{playerId:'a',pets:[f]},{playerId:'b',pets:[target]}],seed);st.turn=0;
 const step=applyDuelMove(st,0,{type:'skill',skill:id})[0];
 return {step,p:st.sides[0].pets[0],q:st.sides[1].pets[0]};
}
test('技能工坊只允许已登记的宗主，拒绝副宗主、未知技能、越界值、脚本和陈旧修改',async()=>{
 const {s,member,deputy,submit}=fixture();
 for(const a of [member,deputy])await assert.rejects(apply(s,a,'petSkillDesign',design,coinEpoch),/403/);
 for(const bad of [{power:9},{heal:101},{hits:6},{status:'eval'},{chance:-1},{turns:0},{trigger:'full'},{cool:0},{code:'anything'}])
  assert.throws(()=>submit({...design,rule:{...design.rule,...bad}}));
 assert.throws(()=>submit({...design,id:'__proto__'}));
 assert.throws(()=>submit({type:'edit',revision:0,kind:'fire',skill:'edict',rule:{replace:false,power:1}}));
 assert.equal(s.settings.petStudio,undefined);
 submit(design);
 assert.throws(()=>submit(design),/409/);
 assert.equal(s.audits.filter(a=>a.action==='petSkillDesign').length,1);
});
test('自制秘术可学习、修炼、携带和出战，按五行和阶段准入，停用不抹等级，老战报不受更改影响',async()=>{
 const {s,member,pet,submit,snapshot}=fixture();
 submit(design);
 const id=Object.keys(s.settings.petStudio!.arts)[0] as CraftedId;
 const run=(action:string,data:object)=>apply(s,member,action,{petId:pet.id,...data},coinEpoch);
 const learn=()=>run('petArtLearn',{art:id,requestId:crypto.randomUUID()});
 pet.kind='water';await assert.rejects(learn(),/学不了/);
 pet.kind='fire';delete pet.ascendedAt;delete pet.grownAt;await assert.rejects(learn(),/成年/);
 pet.grownAt=3;await learn();await assert.rejects(learn(),/已经学会/);
 await run('petSkillUp',{skill:id,requestId:crypto.randomUUID()});
 await run('petArtEquip',{art:id});
 pet.ascendedAt=4;await run('petLoadout',{moves:['basic','foxfire','ember',id]});
 assert.equal(s.players[1].pets!.potions!.wisdom,15);
 const old=snapshot(),saved=structuredClone(old);
 assert.ok(carriedMoves(pet,'ascend',s.settings.petStudio).includes(id));
 assert.ok(movesOf(old).find(x=>x.id===id)?.effect.includes('×1.5'));
 assert.equal(duelRoster(s,s.players[1],coinEpoch)[0].sheet?.[id]?.power5,3);
 const {step,q,p}=cast(old,id);
 assert.equal(step.name,design.name);assert.equal(step.hits?.length,2);assert.equal(step.heal,150);assert.equal(q.weak,3);assert.equal(p.cd[id],3);
 const boss=bossFighter({kind:'baize',name:'白泽',level:20,max:9000,hp:9000,boost:.5,guard:3});
 const replay=raidFight([old],boss,1);
 const result=fight(old,target,51);
 assert.ok(Array.from({length:20},(_,seed)=>fight(old,target,seed)).some(x=>x.steps.some(m=>m.move===id&&m.name===design.name)));
 assert.ok(Array.from({length:20},(_,seed)=>raidFight([old],boss,seed)).some(x=>x.steps.some(m=>m.move===id)));
 submit({...design,id,revision:1,active:false});
 assert.ok(!movesOf(snapshot()).some(x=>x.id===id));
 await assert.rejects(run('petSkillUp',{skill:id,requestId:crypto.randomUUID()}),/没学会/);
 assert.equal(petSkillView(s,member).studio!.arts[id],undefined);
 assert.equal(pet.skills?.[id],2);
 submit({...design,id,revision:2,name:'星河引',rule:{...design.rule,power5:5}});
 assert.equal(movesOf(snapshot()).find(x=>x.id===id)?.name,'星河引');
 assert.equal(pet.skills?.[id],2);
 assert.deepEqual(old,saved);
 assert.deepEqual(fight(old,target,51),result);
 assert.deepEqual(raidFight([old],boss,1),replay);
});
test('数值调校、改写、触发边界和恢复原招。相同技能编号不串宠物',()=>{
 const {submit,snapshot,pet}=fixture();
 const edit=(revision:number,rule:unknown)=>submit({type:'edit',kind:'fire',skill:'foxfire',revision,rule});
 const original=cast(snapshot(),'foxfire').step;
 edit(0,{replace:false,power:3.2,cool:6,heal:10});
 const adjusted=cast(snapshot(),'foxfire');
 assert.ok(Math.abs(adjusted.step.hits![0].damage-original.hits![0].damage*2)<=1);
 assert.equal(adjusted.p.cd.foxfire,5);assert.equal(adjusted.step.heal,100);
 pet.kind='bifang';assert.equal(snapshot().sheet,undefined);pet.kind='fire';
 edit(1,{replace:true,trigger:'low',threshold:50,heal:25,status:'guard',turns:2,chance:100});
 const f=snapshot();assert.equal(cast(f,'foxfire').step.heal,250);assert.equal(cast(f,'foxfire').p.guard,2);
 assert.equal(cast({...f,hp:501},'foxfire').step.heal,undefined);
 edit(2,{replace:true,power:1,status:'ice',trigger:'hit',chance:0});
 assert.equal(cast(snapshot(),'foxfire').q.stunned,false);
 edit(3,{replace:true,power:1,trigger:'hit',bonus:.8,status:'ice',chance:100});
 const extra=cast(snapshot(),'foxfire');assert.equal(extra.step.hits?.length,2);assert.ok(extra.q.stunned);
 edit(4,null);assert.deepEqual(cast(snapshot(),'foxfire').step,original);
});
test('白泽、六角、灵凰被动与秘术数值按开战设置结算，首领不继承',()=>{
 const {submit,snapshot,pet}=fixture();
 submit({type:'atlas',revision:0,values:{...atlasDefaults,ward:23,opening:2}});
 pet.kind='baize';const white=side(snapshot(),46);
 assert.equal(white.insight,2);assert.equal(atlasWard(white,46),.46);
 assert.equal(side(bossFighter({kind:'baize',level:20,name:'首领',hp:5000,max:5000,guard:3,boost:1}),46).insight,undefined);
 submit({type:'skin',revision:1,values:{threshold:60,heal:25}});
 pet.kind='axolotl';const axo=side(snapshot(),46);
 assert.equal(turnsClear(axo,46),true);assert.equal(clearHeal(axo),250);
 submit({type:'edit',revision:2,kind:'phoenix',skill:'rebirth',rule:{replace:false,heal:65}});
 pet.kind='phoenix';assert.equal(rebirthFor(snapshot(),46),.65);
 submit({type:'edit',revision:3,kind:'art',skill:'budong',rule:{replace:false,heal:17}});
 pet.kind='turtle';pet.arts=['budong'];pet.loadout=['slam','shell','mountain','budong'];
 assert.equal(cast(snapshot(),'budong').step.heal,170);
});
