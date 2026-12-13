import {test} from 'node:test';
import assert from 'node:assert/strict';
import {practiceFighter,practiceLineups,practiceOptions,practicePet,selectionIssue,type PracticeTeams} from '../lib/client/pet-practice';
import {petKinds} from '../lib/domain/pet-catalog';
import {battleRulesVersion,artSlots,isArt,movesOf,petMaxHp,skillsAt} from '../lib/domain/pet-battle-rules';
import {manualFight} from '../lib/domain/pet-manual-battle';
import {readySkills} from '../lib/domain/pet-duel-rules';
import type {Studio,CraftedId} from '../lib/domain/pet-design';

test('练习：全图鉴三种形态用正式招式表，满血且不复用真实的灵宠身份',()=>{
 for(const kind of petKinds)for(const stage of ['baby','adult','ascend'] as const){
  const p=practicePet(kind,stage,10),options=practiceOptions(p);
  assert.deepEqual(options.filter(x=>!isArt(x.id)).map(x=>x.id),skillsAt(kind,stage).map(x=>x.id));
  assert.equal(options.some(x=>isArt(x.id)),!!artSlots[stage]);
  const f=practiceFighter(p,'practice');
  assert.equal(f.hp,petMaxHp(kind,stage,10));
  assert.equal(f.hp,f.max);assert.deepEqual(movesOf(f).map(s=>s.id),p.moves);
 }
});

test('练习：限制形态、五行、等级和技能数量，拒绝无效配招，不能暗中补招',()=>{
 const p=practicePet('tiger','adult',10);
 assert.ok(selectionIssue({...p,moves:['swipe','rend','storm']}));
 assert.ok(selectionIssue({...p,moves:['swipe','rend','budong']}));
 assert.ok(selectionIssue({...p,moves:['swipe','rend','shenlei','pojun']}));
 assert.ok(selectionIssue({...p,moves:['swipe','crouch','crouch']}));
 assert.ok(selectionIssue({...p,moves:['swipe','rend','shenlei']}));
 assert.equal(selectionIssue({...p,moves:[...p.moves,'shenlei']}),'');
 for(const level of [0,1.25,101,NaN])assert.throws(()=>practiceFighter({...p,level},'x'));
 const egg=practicePet('water','baby',1);
 assert.ok(selectionIssue({...egg,moves:[...egg.moves,'pojun']}));
 assert.throws(()=>practiceLineups([[p],[p]],3));
});

test('练习：自制秘术和宗主调校按开战时快照生效，换配招不改原阵容',()=>{
 const id:CraftedId='art_0123456789abcdef0123456789abcdef';
 const studio:Studio={revision:1,edits:{'tiger/rend':{replace:true,power:1.75}},arts:{
  [id]:{replace:true,name:'落霞印',element:'雷',active:true,power:1,power5:3,cool:4}}};
 const p=practicePet('tiger','ascend',20,'brave');
 p.moves=['crouch','rend','shenlei',id];p.skills[id]=5;
 const f=practiceFighter(p,'test',studio);
 assert.equal(f.nature,'brave');assert.equal(f.sheet?.rend?.power,1.75);
 assert.equal(movesOf(f).find(m=>m.id===id)?.name,'落霞印');
 assert.deepEqual(movesOf(f).map(x=>x.id).sort(),[...p.moves].sort());
 studio.arts[id].active=false;studio.arts[id].name='修改后';p.skills[id]=1;p.moves.pop();
 assert.equal(movesOf(f).find(m=>m.id===id)?.name,'落霞印');
 assert.equal(f.skills?.[id],5);
 assert.ok(!practiceOptions(p,studio).some(m=>m.id===id));
});

test('练习：三种规模均可自己选招、换宠或自动结束，双方独立且可用相同种类',()=>{
 const teams:PracticeTeams=[
  [practicePet('tiger','ascend',20),practicePet('baize','adult',30),practicePet('fire','adult',15)],
  [practicePet('turtle','adult',6),practicePet('feiyue','ascend',20),practicePet('tiger','ascend',10)]];
 const copy=structuredClone(teams);
 for(const size of [1,2,3] as const){
  const [ours,theirs]=practiceLineups(teams,size),seed=371;
  assert.equal(new Set([...ours,...theirs].map(f=>f.petId)).size,2*size);
  const initial=manualFight(ours,theirs,seed,battleRulesVersion,[]);
  const skill=readySkills(initial,0)[0].id;
  const after=manualFight(ours,theirs,seed,battleRulesVersion,[{type:'skill',skill}]);
  assert.ok(after.steps.some(s=>s.by===0&&s.move===skill));
  if(size>1){
   const switched=manualFight(ours,theirs,seed,battleRulesVersion,[{type:'switch',to:1}]);
   assert.equal(switched.sides[0].active,1);
  }
  const done=manualFight(ours,theirs,seed,battleRulesVersion,[],true);
  assert.ok(done.end);assert.deepEqual(done,manualFight(ours,theirs,seed,battleRulesVersion,[],true));
  assert.deepEqual(teams,copy);
 }
});
