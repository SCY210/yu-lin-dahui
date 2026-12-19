import {test} from 'node:test';
import assert from 'node:assert/strict';
import {practiceFighter,practicePet,practiceTrialOptions,selectionIssue} from '../lib/client/pet-practice';
import {artIds,artKindFactor,artPower,artsFor,battleRulesVersion,elementsOf,clearStopSince,fight,isArt,movesOf,moveElement,side,type SkillId} from '../lib/domain/pet-battle-rules';
import {lionDualSince} from '../lib/domain/pet-trial';
import {applyDuelMove,duelHit,readySkills,startDuel,type DuelFighter,type DuelState} from '../lib/domain/pet-duel-rules';
import {bossFighter,raidFight} from '../lib/domain/pet-raid-rules';
import {teamFight} from '../lib/domain/pet-team-battle';
import {manualFight} from '../lib/domain/pet-manual-battle';
import {petKinds} from '../lib/domain/pet-catalog';
import {scrollSince,castScroll,doubleProtection,finishScrollAction,interceptScroll,isScroll,leaveScrollField,nineArtsSince,openScrolls,scrollElement,withoutScrolls,scrollPower,scrollSkill,scrollStatus,scrollTrial,type ScrollId,type ScrollSide} from '../lib/domain/pet-practice-books';

/** 九卷的时序按第 66 版验证；三势（第 67 版）另见 tests/pet-stances.test.ts。 */
const v=66;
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

test('九卷：正式学习、演武和战斗许可同源，改系前旧火系烛龙不因此增发烬痕',()=>{
 assert.deepEqual([...openScrolls].filter(id=>scrollSince(id)===nineArtsSince).sort(),[...all].sort());
 assert.equal(artIds.length,24);assert.ok(v>=nineArtsSince);
 for(const id of all){
  assert.ok(isArt(id));
  for(const kind of petKinds){
   const el=scrollElement(id);
   // 回放和当前学习各用本版属性，避免把后来新增的属性带回旧战斗。
   for(const version of [v,battleRulesVersion]){
    assert.equal(artsFor(kind,undefined,{v:version}).includes(id),el==='通用'||elementsOf(kind,version).some(e=>e===el||e==='雪'&&el==='水'),kind+' '+id+' v'+version);
   }
   assert.ok(!artsFor(kind,undefined,{v:nineArtsSince-1}).includes(id));
  }
 }
 for(const kind of petKinds)for(const stage of ['baby','adult','ascend'] as const){
  const p=practicePet(kind,stage,25);
  assert.deepEqual(practiceTrialOptions(p).map(s=>s.id).filter(isScroll),stage==='baby'?[]:artsFor(kind,undefined,p).filter(isScroll));
 }
 assert.ok(!artsFor('crystallion',undefined,{v:lionDualSince-1}).includes('scrollRift'));
 assert.ok(artsFor('crystallion',undefined,{v:lionDualSince}).includes('scrollRift'));
 const p=practicePet('qilin','ascend',25);
 for(const id of ['scrollAsh','scrollRift','scrollGoose','scrollJade'] as const){
  const changed={...p,moves:[...p.moves.slice(1),id]};
  assert.match(selectionIssue(changed),/变更/);
  assert.throws(()=>practiceFighter(changed,'x'));
 }
 assert.ok(!artsFor('zhulong',undefined,{learned:['scrollAsh','sanmei']}).includes('scrollAsh'));
 assert.match(selectionIssue({...p,moves:['jade','quake','scrollSand','scrollHold']}),/只能选一本/);
 assert.equal(selectionIssue({...p,moves:['jade','quake','budong','pojun']}),'');
 for(const id of ['scrollHold','scrollSand','scrollJade'])assert.ok(doubleProtection(['budong',id]));
 assert.ok(doubleProtection(['scrollSand','scrollJade']));
 assert.equal(selectionIssue({...p,moves:['jade','quake','scrollHold','scrollWave']}),'');
 assert.match(selectionIssue({...p,moves:['jade','quake','scrollHold','budong']}),/只能选一本/);
 assert.match(selectionIssue({...p,stage:'adult',moves:['butt','jade','scrollHold','scrollWave']}),/上限/);
 assert.match(selectionIssue({...p,stage:'baby',moves:['butt','scrollMountain']}),/上限/);
});

test('正式房间只看合法技能快照，跨 JSON 可重放；未携带、旧房、首领、伪造配置不放行',()=>{
 const a=pet('tiger','scrollWave'),b=pet('qilin'),original=structuredClone(a);
 a.petId='practice-0-0';a.sheet={scrollWave:{replace:true,power:8}};
 const roster=teams([a],[b]);
 const local=begin(a,b);
 assert.ok(readySkills(local,0).some(m=>m.id==='scrollWave'));
 assert.ok(movesOf(a).some(m=>isScroll(m.id)));
 const copy=JSON.parse(JSON.stringify(local)) as DuelState;
 assert.ok(readySkills(copy,0).some(m=>m.id==='scrollWave'));
 assert.deepEqual(use(copy,'scrollWave'),use(begin(original,b),'scrollWave'));
 assert.ok(!readySkills(copy,0).some(m=>m.id==='scrollWave'));
 const saved=JSON.parse(JSON.stringify(copy)) as DuelState;
 assert.deepEqual(use(copy,'jade'),use(saved,'jade'));
 assert.ok(copy.steps.some(s=>s.move==='scrollWave'&&s.kind==='passive'));
 const unlearned={...a,arts:[]};
 for(const st of [startDuel(teams([unlearned],[b]),3,v),startDuel(roster,3,nineArtsSince-1,{scrolls:scrollTrial}),startDuel(roster,3,v,{raid:true,scrolls:scrollTrial}),startDuel(teams([unlearned],[b]),3,v,{scrolls:true as never})]){
  const before=JSON.stringify(st);
  assert.ok(!readySkills(st,0).some(m=>isScroll(m.id)));
  assert.throws(()=>applyDuelMove(st,st.turn,{type:'skill',skill:'scrollWave'}));
  assert.equal(JSON.stringify(st),before);
 }
 assert.throws(()=>manualFight([unlearned],[b],3,v,[{type:'skill',skill:'scrollWave'}]));
 const marked=states(local)[0].f as DuelFighter;
 const boss=bossFighter({kind:'baize',name:'首领',level:25,max:5000,hp:5000,boost:1.5,guard:1});
 for(const x of [a,marked]){
  assert.ok(!fight(x,b,3,nineArtsSince-1).steps.some(s=>isScroll(s.move)));
  assert.ok(!teamFight([x,b],[b,pet('dragon')],3,nineArtsSince-1).steps.some(s=>s.move&&isScroll(s.move)));
  assert.ok(!raidFight([x],boss,3,v).steps.some(s=>s.move&&isScroll(s.move)));
  assert.deepEqual(raidFight([x],boss,3,v),raidFight([withoutScrolls(x)],boss,3,nineArtsSince-1));
 }
 // 九婴活动（2026-12-15 宗主）：首领带 scrolls 的那一场，九卷秘术照常出
 assert.ok([1,2,3,4,5,6,7,8].some(seed=>raidFight([a],{...boss,scrolls:true},seed,v).steps.some(s=>s.move&&isScroll(s.move))),'九婴活动里能出九卷');
 const mixed={...a,arts:['shenlei','scrollWave'],moves:['swipe','rend','shenlei','scrollWave']} as DuelFighter;
 const before=structuredClone(mixed),replaced=withoutScrolls(mixed);
 assert.deepEqual(movesOf(replaced).map(x=>x.id),['swipe','rend','crouch','shenlei']);
 assert.ok(!JSON.stringify(replaced).includes('scrollWave'));assert.deepEqual(mixed,before);
});

test('所有九卷皆能用于自动、手动、双宠和三宠，回放一致，天然能力系数只算一次',()=>{
 const kinds={scrollAsh:'fire',scrollGoose:'kun',scrollRift:'tiger',scrollSand:'qilin',scrollJade:'axolotl'} as const;
 for(const id of all){
  const kind=id in kinds?kinds[id as keyof typeof kinds]:'tiger';
  const a=pet(kind,id),b=pet('turtle');
  const power=scrollPower(id,5,artKindFactor[kind]??1);
  assert.equal(artPower(id,5,v,kind,'ascend').mult,power.power);
  assert.equal(artPower(id,5,v,kind,'ascend').hits,power.hits);
  const steps=Array.from({length:16},(_,n)=>fight(a,b,n+1,v).steps).flat();
  assert.ok(steps.some(s=>s.by===0&&s.move===id&&s.hits?.length),id);
  if(['scrollWave','scrollGoose','scrollBell'].includes(id))assert.ok(steps.some(s=>s.move===id&&s.name.includes('回响')),id);
  const direct=manualFight([a],[b],13,v,[{type:'skill',skill:id}],true);
  assert.ok(direct.steps.some(s=>s.by===0&&s.move===id));
  for(const n of [2,3]){
   const left=[a,pet('dragon'),pet('tiger','scrollMountain')].slice(0,n);
   const right=[b,pet('phoenix'),pet('fire','scrollAsh')].slice(0,n);
   const match=teamFight(left,right,9,v);assert.ok(match.end);
   assert.deepEqual(match,manualFight(left,right,9,v,[],true));
  }
 }
});

test('演武自动、分步和手动共用规则；白虎蓄力只结算一次，定山击无基础会心',()=>{
 for(const id of openScrolls.filter(id=>artsFor('tiger',undefined,{v}).includes(id))){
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

test('原先未试用的六本秘术：独立结算测试，验证种类系数、倍率、元素、触发与代价',()=>{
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

test('六角锁血只按实伤结算三势和伏印，旧 67 版仍按原样回响',()=>{
 for(const [version,above] of [[67,0],[clearStopSince,0],[clearStopSince,1]] as const){
  const room=startDuel(teams([pet('tiger','scrollWave')],[pet('axolotl')]),3,version,{scrolls:scrollTrial});
  room.turn=0;
  const [caster,target]=states(room),half=Math.ceil(target.f.max/2);
  target.hp=half+above;target.guard=2;
  const [wave]=use(room,'scrollWave');
  assert.match(wave.note??'',/势克/);assert.equal(target.guard,0);
  assert.ok(target.clear);assert.equal(wave.clear,1);
  if(version===67){assert.ok(target.hp<half);assert.ok((wave.hits?.[0].damage??0)>0)}
  else{assert.equal(target.hp,half);assert.equal(wave.hits?.[0].damage,above);assert.equal(caster.stanceDealt,above)}
  const placed=version===67||above>0;
  assert.equal(!!caster.scrollMark,placed);
  const echo=use(room,'bubbleshot').find(x=>x.kind==='passive'&&x.move==='scrollWave');
  if(placed){assert.ok(echo?.hits?.[0].immune);assert.equal(echo.hits[0].damage,0)}
  else assert.equal(echo,undefined);
 }
});
