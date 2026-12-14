import {test} from 'node:test';
import assert from 'node:assert/strict';
import {practiceOptions,practicePet} from '../lib/client/pet-practice';
import {adjustSkill,artEffect,battleRulesVersion,isArt,movesOf,petArts,skillsAt,snapshotSkills,usableMoves,type FightStage,type SkillId} from '../lib/domain/pet-battle-rules';
import {applyDuelMove,startDuel} from '../lib/domain/pet-duel-rules';
import type {PetKind} from '../lib/domain/pet-catalog';
import type {Design,Studio} from '../lib/domain/pet-design';

const studio:Studio={revision:1,arts:{},edits:{
 'dijiang/soar':{replace:false,power:1},
 'dijiang/swallow':{replace:false,power:1.5,cool:2},
 'dijiang/nine':{replace:false,power:1.8,power5:2.4,heal:5,heal5:15,cool:3},
}};
function effect(kind:PetKind,id:SkillId,edits:Partial<Design>,lv=1,stage:FightStage='ascend',v=battleRulesVersion){
 const s=isArt(id)?{id,...petArts[id],effect:artEffect(id,lv,v,kind,stage)!}:skillsAt(kind,stage,v).find(x=>x.id===id)!;
 return adjustSkill(s,{replace:false,...edits},lv,{kind,stage},v).effect;
}
test('帝江：调校只展示一份当级数值，背包、演武、约战读同一张技能表',()=>{
 const pet=practicePet('dijiang','ascend',12);
 const f={...pet,sheet:snapshotSkills(pet.kind,pet.stage,[],studio)};
 const current=movesOf(f);
 assert.deepEqual(current.slice(1).map(s=>[s.effect,s.cd]),[
  ['伤害 ×1，躲开对方下一次攻击',3],
  ['伤害 ×1.5，回复造成伤害一半的气血，冷却 2',2],
  ['伤害 ×1.8，回复气血上限的 5%，冷却 3',3],
 ]);
 assert.deepEqual(practiceOptions(pet,studio).slice(0,4),current);
 const trained={...f,skills:{nine:3}};
 assert.equal(movesOf(trained)[3].effect,'伤害 ×2.1，回复气血上限的 10%，冷却 3');
 assert.equal(effect('dijiang','swallow',{cool:0},3),'伤害 ×1.417，回复造成伤害一半的气血，无冷却');
 const st=startDuel([{playerId:'a',pets:[{...trained,petId:'a',name:'帝江',max:1000,hp:500}]},
  {playerId:'b',pets:[{petId:'b',kind:'turtle',stage:'ascend',level:12,name:'玄武',max:1500,hp:1500}]}],8);
 st.turn=0;
 const [step]=applyDuelMove(st,0,{type:'skill',skill:'nine'});
 assert.equal(step.heal,100);
 assert.equal(st.sides[0].pets[0].cd.nine,2);
});
test('覆盖、清零和保留分别作用于上限回复、按伤害吸血、九尾魅惑与复活',()=>{
 assert.equal(effect('dijiang','swallow',{drain:0,heal:6}),'伤害 ×1.3，回复气血上限的 6%');
 assert.equal(effect('axolotl','heart',{drain:25,heal:12}),'伤害 ×1.2，回复气血上限的 12%，吸取对手实际损失气血的 25%');
 assert.equal(effect('baize','siphon',{power:2},5),'伤害 ×2，吸取对手实际损失气血的 60%');
 assert.equal(effect('baize','siphon',{drain:0},5),'伤害 ×1.89');
 assert.match(effect('feiyue','basic',{power:1.2}),/打被魅惑的对方时吸取/);
 assert.equal(effect('feiyue','basic',{drain:0}),'伤害 ×1，普通攻击');
 assert.match(effect('feiyue','soar',{power:1.36,drain:0}),/^伤害 ×1.36，留下幻影.*30%.*5%/);
 assert.equal(effect('phoenix','rebirth',{heal:24}),'本场第一次倒下时以 24% 气血复活（自动）');
 assert.equal(effect('water','nourish',{heal:0}),'无主动效果');
 assert.equal(effect('fire','ember',{heal:0,power:1.4}),'伤害 ×1.4，下一击 ×2');
 assert.equal(effect('dragon','scale',{cool:1},2),'防御 +40% 三回合，回复气血上限的 12.48%，冷却 1');
 assert.equal(effect('tiger','crouch',{power:1.2},2,'ascend',62),'伤害 ×1.2，两回合受伤减半，下一击 ×1.6，回复气血上限的 1.05%');
 assert.equal(effect('tiger','crouch',{power:1.2},2),'伤害 ×1.2，减伤 20% 一回合，与护体、御势取高。下次出招首个命中段 ×1.5；整招落空、纯辅助或换宠则失效，回复气血上限的 1.05%');
 assert.match(effect('fuzhu','veil',{heal:0}),/霜镜.*25%.*15%/);
 assert.doesNotMatch(effect('fuzhu','veil',{heal:0},1,'adult'),/霜镜|抢先/);
});
test('多段、会心覆盖、条件伤害及不同形态秘术使用各自规则',()=>{
 assert.equal(effect('tiger','storm',{power:.85}),'连击 3 次，每次伤害 ×0.85');
 assert.equal(effect('dijiang','wanjian',{power:.55,power5:1.25,cool:2},4),'连击 4 次，每次伤害 ×1.075，冷却 2');
 assert.equal(effect('dijiang','wanjian',{heal:8},2),'连击 4 次，每次伤害 ×0.75，回复气血上限的 8%');
 assert.equal(effect('tiger','rend',{crit:0}),'伤害 ×1.2，基础会心 0%');
 assert.equal(effect('dijiang','pojun',{crit:35,power:2.6},5),'伤害 ×2.6，基础会心 35%');
 assert.match(effect('water','xuanbing',{power:1.25},4),/^伤害 ×1.25，70% 冰封/);
 assert.match(effect('duck','ambush',{power:2.25}),/落空时伤害 ×2.25，否则 ×1/);
 assert.match(effect('turtle','budong',{cool:2},3,'adult'),/受伤减半.*35%.*回复气血上限的 24%/);
 assert.match(effect('turtle','budong',{cool:2},3),/35%.*回复气血上限的 28%/);
 assert.equal(effect('turtle','budong',{heal:0},3),'受伤减半 1 回合。出招前气血不超过 35% 时改为 2 回合');
 assert.equal(effect('arceus','jade',{power:1.15}),'召唤石碑攻击一次，伤害 ×1.15，防御 +40% 三回合。先机转系不占出招');
 assert.match(effect('arceus','bliss',{heal:7}),/受伤减半.*攻击 \+20%.*上限的 7%/);
});
test('整招改写、旧版战报、未调校、普通攻击兜底及战报演练不串当前设置',()=>{
 assert.equal(effect('dijiang','soar',{replace:true,power:0,status:'guard',turns:2,heal:0,drain:0,cool:1}),'无直接伤害，出招时，受伤减半 2 回合，冷却 1');
 const f=practicePet('dijiang','ascend',12),s=skillsAt(f.kind,f.stage)[1];
 assert.equal(adjustSkill(s,undefined,3,f),s);
 const sheet=snapshotSkills(f.kind,f.stage,[],studio);
 assert.match(movesOf({...f,sheet},50)[3].effect,/第一回合抢先出手/);
 assert.doesNotMatch(movesOf({...f,sheet})[3].effect,/第一回合抢先出手/);
 assert.deepEqual(movesOf({...f,sheet},45),movesOf(f,45));
 const archived=practiceOptions({...f,archivedMoves:['soar','swallow'],history:{soar:{replace:false,power:2.63}}},studio);
 assert.equal(archived[1].effect,'伤害 ×2.63，躲开对方下一次攻击');
 assert.equal(archived[2].effect,'伤害 ×1.3，回复造成伤害一半的气血');
 const basic=usableMoves({...f,arts:['wanjian'],moves:['soar','swallow','nine','wanjian'],sheet:{flap:{replace:false,power:1.22}}},
  {soar:1,swallow:1,nine:1,wanjian:1},battleRulesVersion);
 assert.equal(basic[0].effect,'伤害 ×1.22，普通攻击');
});
