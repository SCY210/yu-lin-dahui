import {test} from 'node:test';
import assert from 'node:assert/strict';
import {practiceFighter,practicePet,practiceTrialOptions,selectionIssue} from '../lib/client/pet-practice';
import {artIds,artKindFactor,artsFor,battleRulesVersion as v,fight,isArt,movesOf,moveElement,side,type SkillId} from '../lib/domain/pet-battle-rules';
import {applyDuelMove,duelHit,readySkills,startDuel,type DuelFighter,type DuelState} from '../lib/domain/pet-duel-rules';
import {bossFighter,raidFight} from '../lib/domain/pet-raid-rules';
import {teamFight} from '../lib/domain/pet-team-battle';
import {manualFight} from '../lib/domain/pet-manual-battle';
import {petKinds} from '../lib/domain/pet-catalog';
import {castScroll,doubleProtection,finishScrollAction,interceptScroll,isScroll,leaveScrollField,openScrolls,scrollPower,scrollSkill,scrollStatus,scrollTrial,type ScrollId,type ScrollSide} from '../lib/domain/pet-practice-books';

const all:ScrollId[]=['scrollMountain','scrollHold','scrollWave','scrollAsh','scrollRift','scrollSand','scrollJade','scrollGoose','scrollBell'];
const pet=(kind:Parameters<typeof practicePet>[0],book?:ScrollId,level=5)=>{
 const p=practicePet(kind,'ascend',25,'calm',false);
 if(book){p.moves=[...p.moves.slice(1),book];p.skills[book]=level}
 return practiceFighter(p,kind);
};
const teams=(a:DuelFighter[],b:DuelFighter[]):Parameters<typeof startDuel>[0]=>[{playerId:'a',pets:a},{playerId:'b',pets:b}];
const begin=(a:DuelFighter,b:DuelFighter,reserves=false)=>startDuel(teams(reserves?[a,pet('kun')]:[a],reserves?[b,pet('dragon')]:[b]),3,v,{scrolls:scrollTrial});
const use=(st:DuelState,skill:SkillId)=>applyDuelMove(st,st.turn,{type:'skill',skill});
const states=(st:DuelState)=>st.sides.map(s=>s.pets[s.active]);
const simple=(max=250):ScrollSide=>{const p=side(pet('tiger'),v);p.hp=p.f.hp=p.f.max=max;return p};

test('九卷：正式种类的秘术表与演武三卷分离，未开放的六卷也不能手填或伪造',()=>{
 assert.deepEqual(openScrolls,['scrollMountain','scrollHold','scrollWave']);
 assert.equal(artIds.length,6);
 for(const id of all){
  assert.equal(isArt(id),false);
  for(const kind of petKinds)assert.ok(!artsFor(kind).some(x=>String(x)===id));
 }
 for(const kind of petKinds)for(const stage of ['baby','adult','ascend'] as const){
  const p=practicePet(kind,stage,25);
  assert.deepEqual(practiceTrialOptions(p).map(s=>s.id).filter(isScroll),stage==='baby'?[]:openScrolls);
 }
 const p=practicePet('qilin','ascend',25);
 for(const id of all.slice(3)){
  const changed={...p,moves:[...p.moves.slice(1),id]};
  assert.match(selectionIssue(changed),/变更/);
  assert.throws(()=>practiceFighter(changed,'x'));
  assert.throws(()=>begin({...pet('qilin'),moves:changed.moves},pet('kun')),/尚未开放/);
 }
 assert.throws(()=>begin({...pet('qilin','scrollHold'),arts:['budong'],moves:['jade','quake','budong','scrollHold']},pet('tiger')),/只能选一本/);
 assert.equal(selectionIssue({...p,moves:['jade','quake','budong','pojun']}),'');
 for(const id of ['scrollHold','scrollSand','scrollJade'])assert.ok(doubleProtection(['budong',id]));
 assert.ok(doubleProtection(['scrollSand','scrollJade']));
 assert.equal(selectionIssue({...p,moves:['jade','quake','scrollHold','scrollWave']}),'');
 assert.match(selectionIssue({...p,moves:['jade','quake','scrollHold','budong']}),/只能选一本/);
 assert.match(selectionIssue({...p,stage:'adult',moves:['butt','jade','scrollHold','scrollWave']}),/上限/);
 assert.match(selectionIssue({...p,stage:'baby',moves:['butt','scrollMountain']}),/上限/);
});

test('正式和历史路径：名字、练习物种、伪造快照和演武对象都不能给正式对局加书',()=>{
 const a=pet('tiger','scrollWave'),b=pet('qilin');
 a.petId='practice-0-0';a.sheet={scrollWave:{replace:true,power:8}};
 const roster=teams([a],[b]);
 const local=begin(a,b);
 assert.ok(readySkills(local,0).some(m=>m.id==='scrollWave'));
 assert.ok(!movesOf(a).some(m=>isScroll(m.id)));
 const copy=JSON.parse(JSON.stringify(local)) as DuelState;
 assert.ok(!readySkills(copy,0).some(m=>isScroll(m.id)));
 for(const st of [copy,startDuel(roster,3,v),startDuel(roster,3,v-1,{scrolls:scrollTrial}),startDuel(roster,3,v,{raid:true,scrolls:scrollTrial}),startDuel(roster,3,v,{scrolls:true as never})]){
  const before=JSON.stringify(st);
  assert.ok(!readySkills(st,0).some(m=>isScroll(m.id)));
  assert.throws(()=>applyDuelMove(st,st.turn,{type:'skill',skill:'scrollWave'}));
  assert.equal(JSON.stringify(st),before);
 }
 assert.throws(()=>manualFight([a],[b],3,v,[{type:'skill',skill:'scrollWave'}]));
 const marked=states(local)[0].f as DuelFighter;
 const boss=bossFighter({kind:'baize',name:'首领',level:25,max:5000,hp:5000,boost:1.5,guard:1});
 for(const x of [a,marked]){
  assert.ok(!fight(x,b,3,v).steps.some(s=>isScroll(s.move)));
  assert.ok(!teamFight([x,b],[b,pet('dragon')],3,v).steps.some(s=>s.move&&isScroll(s.move)));
  assert.ok(!raidFight([x],boss,3,v).steps.some(s=>s.move&&isScroll(s.move)));
 }
});

test('演武自动、分步和手动共用规则；白虎蓄力只结算一次，定山击无基础会心',()=>{
 for(const id of openScrolls){
  const a=pet('tiger',id),b=pet('qilin','scrollHold');
  const st=begin(a,b);
  assert.equal(st.turn,0);
  const [me]=states(st);me.charged=true;
  const hit=use(st,id).find(s=>s.kind==='skill')!.hits![0];
  assert.ok(hit.damage>0);assert.equal(me.charged,false);
  assert.equal(me.cd[id],3);
  assert.ok(!readySkills(st,0).some(s=>s.id===id));
  for(let seed=1;seed<=12;seed++){
   const full=manualFight([a],[b],seed,v,[],true,scrollTrial);
   assert.deepEqual(full,manualFight([a],[b],seed,v,[{type:'auto'}],true,scrollTrial));
   assert.ok(full.end);
  }
 }
 for(let n=1;n<=64;n++){
  const st=begin(pet('tiger','scrollMountain'),pet('qilin'));
  st.rng=n;
  assert.ok(!use(st,'scrollMountain')[0].hits![0].crit);
 }
 const charged=begin(pet('tiger','scrollMountain'),pet('qilin'));
 states(charged)[0].charged=true;
 const plain=begin(pet('tiger','scrollMountain'),pet('qilin'));
 const ratio=use(charged,'scrollMountain')[0].hits![0].damage/use(plain,'scrollMountain')[0].hits![0].damage;
 assert.ok(Math.abs(ratio-1.6)<.03);
});

test('伏印：单段压响，纯辅助、硬控、原护体、换宠、死亡和重生的时序',()=>{
 const example=begin(pet('tiger','scrollWave'),pet('qilin','scrollMountain'),true);
 const [caster,target]=states(example);
 const first=use(example,'scrollWave')[0];assert.match(first.note!,/伏印/);assert.match(scrollStatus(caster),/待回响/);
 const reply=use(example,'scrollMountain');
 assert.ok(reply[0].hits![0].damage>=caster.f.max*.3);
 assert.equal(reply[1].kind,'passive');assert.match(reply[1].note!,/三成/);
 assert.equal(caster.scrollMark,undefined);assert.equal(caster.cd.scrollWave,3);
 assert.equal(target.hp,reply[1].hp[1][0]);
 const change=begin(pet('tiger','scrollWave'),pet('qilin'),true);
 use(change,'scrollWave');applyDuelMove(change,1,{type:'switch',to:1});
 assert.ok(!states(change)[0].scrollMark);assert.ok(!change.steps.some(s=>s.name?.includes('回响')));
 const lethal=begin(pet('tiger','scrollWave'),pet('qilin','scrollMountain'),true);
 use(lethal,'scrollWave');states(lethal)[0].hp=1;
 use(lethal,'scrollMountain');
 assert.equal(lethal.replace,0);assert.ok(!lethal.steps.some(s=>s.name?.includes('回响')));
 applyDuelMove(lethal,0,{type:'switch',to:1});assert.equal(lethal.turn,0);
 const skipped=begin(pet('tiger','scrollWave'),pet('qilin'));
 use(skipped,'scrollWave');states(skipped)[1].stunned=true;
 const steps=use(skipped,'quake');assert.equal(steps[0].kind,'skip');assert.match(steps[1].note!,/三成/);
 const dodge=begin(pet('tiger','scrollWave'),pet('qilin'));
 states(dodge)[1].dodge=true;use(dodge,'scrollWave');assert.ok(!states(dodge)[0].scrollMark);
 const echoKill=begin(pet('tiger','scrollWave'),pet('qilin'),true);
 use(echoKill,'scrollWave');states(echoKill)[1].hp=1;
 const ending=use(echoKill,'jade');assert.ok(ending.at(-1)?.down);assert.equal(echoKill.replace,1);
 applyDuelMove(echoKill,1,{type:'switch',to:1});assert.equal(echoKill.turn,0);
 const reborn=begin(pet('tiger','scrollWave'),pet('phoenix'));
 reborn.turn=0;
 const [sender,bird]=states(reborn);bird.hp=1;use(reborn,'scrollWave');
 assert.ok(bird.reborn);assert.equal(sender.scrollMark,undefined);
});

test('护体与伏印：防护按单段或整招阈值扣一次，回响不叠加，双侧同挂的印不串宠物',()=>{
 const me=simple(),foe=simple();
 const arm=(id:ScrollId)=>castScroll(me,foe,id,5,1,[],{},()=>({damage:1}));
 arm('scrollHold');
 assert.equal(interceptScroll(me,74,{}),74);
 assert.equal(interceptScroll(me,100,{}),55);
 assert.equal(interceptScroll(me,80,{}),80);
 finishScrollAction(foe,me,[{kind:'skill'}]);assert.ok(!me.scrollGuard);
 arm('scrollHold');me.guard=1;
 assert.equal(interceptScroll(me,80,{}),80);me.guard=0;
 assert.equal(interceptScroll(me,80,{breakWard:true}),80);
 finishScrollAction(foe,me,[{kind:'skill'}]);finishScrollAction(foe,me,[{kind:'skip'}]);assert.ok(!me.scrollGuard);
 arm('scrollSand');assert.equal(interceptScroll(me,40,{}),40);assert.equal(interceptScroll(me,30,{}),18);
 assert.equal(interceptScroll(me,100,{}),75);
 finishScrollAction(foe,me,[{kind:'skill'}]);assert.ok(!me.scrollGuard);
 arm('scrollJade');assert.equal(interceptScroll(me,100,{}),70);
 arm('scrollWave');
 const multi=finishScrollAction(foe,me,[{kind:'skill',hits:[{damage:40},{damage:40}]}]);
 assert.equal(multi?.mult,2.2);arm('scrollWave');
 assert.equal(finishScrollAction(foe,me,[{kind:'skill',hits:[{damage:75}]}])?.mult,.66);
 const both=begin(pet('tiger','scrollWave'),pet('qilin','scrollWave'));
 use(both,'scrollWave');use(both,'scrollWave');
 assert.ok(!states(both)[0].scrollMark);assert.ok(states(both)[1].scrollMark);
 assert.equal(both.steps.filter(s=>s.kind==='passive'&&s.move==='scrollWave').length,1);
 const [a,b]=states(both);leaveScrollField(a,b,true);assert.ok(!b.scrollMark);
});

test('六本未开放秘术：独立结算测试，验证种类系数、倍率、元素、触发与代价',()=>{
 const me=simple(),foe=simple();
 const cast=(id:ScrollId,level=5)=>{
  const powers:number[]=[];
  castScroll(me,foe,id,level,1,[],{},n=>{powers.push(n);return {damage:1}});
  return powers;
 };
 assert.equal(scrollPower('scrollMountain',5,artKindFactor.phoenix!).power,2.04);
 assert.equal(scrollPower('scrollWave',1,artKindFactor.axolotl!).power,1.38);
 assert.deepEqual(all.map(id=>moveElement(me.f,id,v)),[undefined,undefined,undefined,'火','雷','土','水','风',undefined]);
 assert.ok(all.every(id=>scrollSkill(id,1,1).cd===4&&scrollPower(id,1,1).power<scrollPower(id,5,1).power));
 assert.deepEqual(cast('scrollAsh'),[2.9]);finishScrollAction(foe,me,[{kind:'skill',heal:15}]);
 assert.deepEqual(cast('scrollAsh'),[3.5]);finishScrollAction(foe,me,[{kind:'skill',heal:0}]);assert.deepEqual(cast('scrollAsh'),[2.9]);
 foe.guard=1;assert.deepEqual(cast('scrollRift'),[3.5]);assert.equal(foe.guard,1);
 foe.guard=0;foe.armor=1;assert.deepEqual(cast('scrollRift'),[3.5]);foe.armor=0;assert.deepEqual(cast('scrollRift'),[2.9]);
 me.burn=2;me.weak=2;me.stunned=true;cast('scrollJade');assert.equal(me.burn,1);assert.equal(me.weak,2);assert.equal(me.stunned,true);
 me.burn=0;cast('scrollJade');assert.equal(me.weak,1);
 assert.deepEqual(cast('scrollGoose'),[.9,.9]);
 assert.equal(finishScrollAction(foe,me,[{kind:'skill'}])?.mult,1.9);
 cast('scrollBell');assert.equal(finishScrollAction(foe,me,[{kind:'skill'}])?.mult,2.35);
 cast('scrollBell');assert.equal(finishScrollAction(foe,me,[{kind:'skill',hits:[{damage:0,miss:true}]}])?.mult,1.75);
 cast('scrollBell');assert.equal(finishScrollAction(foe,me,[{kind:'skip'}])?.mult,.53);
});

test('白泽只按施放积图，石板不改通用属性，六角按现行半血阈值免疫回响',()=>{
 const atlas=begin(pet('baize','scrollWave'),pet('turtle'));
 atlas.turn=0;const [seer]=states(atlas);seer.insight=2;
 use(atlas,'scrollWave');assert.equal(seer.insight,2);
 use(atlas,'shell');assert.equal(seer.insight,2);assert.equal(seer.cd.scrollWave,3);
 const plate=begin(pet('arceus','scrollMountain'),pet('qilin'));
 plate.turn=0;const [god]=states(plate);assert.ok(god.plateReady);
 assert.equal(moveElement(god.f,'scrollMountain',v),undefined);
 use(plate,'scrollMountain');assert.ok(god.plateReady);
 const clear=begin(pet('tiger','scrollWave'),pet('axolotl'));
 clear.turn=0;const [,ax]=states(clear);ax.hp=Math.ceil(ax.f.max/2);
 use(clear,'scrollWave');assert.ok(ax.clear);assert.ok(ax.cleared);
 const echo=use(clear,'bubbleshot').find(x=>x.kind==='passive'&&x.move==='scrollWave');
 assert.ok(echo?.hits?.[0].immune);assert.equal(echo.hits[0].damage,0);
 const protection=begin(pet('tiger','scrollHold'),pet('qilin','scrollMountain'));
 use(protection,'scrollHold');
 const [defender,attacker]=states(protection);const guardBefore=defender.scrollGuard;
 duelHit(protection,attacker,defender,4,{move:'scrollWave'},true);
 assert.equal(guardBefore?.saved,0);
});
