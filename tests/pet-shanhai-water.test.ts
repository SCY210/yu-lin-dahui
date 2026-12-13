import assert from 'node:assert/strict';
import test from 'node:test';
import {arenaSrc} from '../app/pet-arena';
import {practiceFighter,practiceOptions,practicePet,selectionIssue} from '../lib/client/pet-practice';
import {artsFor,battleElementLabel,battleRulesVersion,elementSteps,fight,moveElement,movesOf,plateFor,shanhaiCollectionSince,shanhaiWaterSince,side,strikeSteps} from '../lib/domain/pet-battle-rules';
import {petCatalog,petInfo,petShanhaiEggOdds,petShanhaiEggPrice,type PetKind} from '../lib/domain/pet-catalog';
import type {Studio} from '../lib/domain/pet-design';
import {applyDuelMove,duelBattleElement,startDuel,type DuelFighter} from '../lib/domain/pet-duel-rules';
import {manualFight} from '../lib/domain/pet-manual-battle';
import {raidFight} from '../lib/domain/pet-raid-rules';
import {teamFight} from '../lib/domain/pet-team-battle';
import {practiceBeasts} from '../lib/domain/pet-trial';
import {canFeedOn} from '../lib/domain/pets';

const v=shanhaiWaterSince,old=shanhaiCollectionSince;
const unit=(kind:PetKind,trial=false)=>practiceFighter(practicePet(kind,'ascend',20,'calm',trial),kind);

test('山海灵蛋仍卖 200，烛龙 9% 不变。水系共 25%，同属性喂蛋使用正式名录',()=>{
 assert.ok(battleRulesVersion>=v&&v>old);
 const water=petShanhaiEggOdds.filter(p=>petInfo(p.kind)?.element==='水');
 assert.equal(petShanhaiEggPrice,200);
 assert.deepEqual(water.map(p=>[p.kind,p.chance]),[['qinglong',.09],['zhulong',.09],['fuzhu',.07]]);
 assert.equal(water.reduce((s,p)=>s+p.chance,0),.25);
 assert.equal(petCatalog.filter(p=>p.id==='zhulong').length,1);
 assert.equal(practiceBeasts.find(p=>p.id==='zhulong')?.element,'火');
 for(const kind of ['qinglong','fuzhu','axolotl'] as const){
  assert.ok(canFeedOn({kind},{kind:'zhulong'})&&canFeedOn({kind:'zhulong'},{kind}));
  assert.ok(!canFeedOn({kind,hatchedAt:1},{kind:'zhulong'}));
 }
 assert.ok(!canFeedOn({kind:'zhuque'},{kind:'zhulong'}));
 assert.ok(!canFeedOn({kind:'zhulong'},{kind:'bifang'}));
});

test('开战版本与试用身份一起决定攻守、石板、克制提示与舞台，普通攻击和秘术各算自己的属性',()=>{
 const formal=unit('zhulong'),trial=unit('zhulong',true);
 assert.equal(battleElementLabel('zhulong',v),'水系');
 assert.equal(battleElementLabel('zhulong',v,true),'火系');
 assert.equal(battleElementLabel('zhulong',v-1),'火系');
 assert.equal(elementSteps('zhulong','zhuque',v),1);
 assert.equal(elementSteps('tiger','zhulong',v),1);
 assert.match(arenaSrc(formal,trial,v),/ea=w&eb=f&trial=shanhai/);
 assert.match(arenaSrc(formal,trial,old),/ea=f&eb=f&trial=shanhai/);
 for(const [pet,bv,element] of [[formal,v,'水'],[formal,v-1,'火'],[trial,v,'火']] as const){
  const me=side(pet,bv),fire=side(unit('zhuque'),bv),thunder=side(unit('dragon'),bv);
  assert.equal(plateFor(me,bv),element==='水'?'雷':'水');
  assert.equal(moveElement(pet,'zlHour',bv),undefined);
  for(const id of ['zlDay','zlNight','zlEclipse'] as const){
   assert.equal(moveElement(pet,id,bv),element);
   assert.equal(strikeSteps(me,fire,id,bv),element==='水'?1:0);
   assert.equal(duelBattleElement(me,fire,bv,{id}),element==='水'?1.1:1);
  }
  assert.equal(strikeSteps(thunder,me,'thunder',bv),element==='水'?1:0);
  assert.equal(strikeSteps(me,fire,'zlHour',bv),0);
  assert.equal(strikeSteps(me,fire,'pojun',bv),0);
  assert.equal(moveElement(pet,'sanmei',bv),'火');
  assert.equal(moveElement(pet,'xuanbing',bv),'水');
 }
 const st=startDuel([{playerId:'甲',pets:[formal]},{playerId:'乙',pets:[trial]}],1,v);
 const me=st.sides[st.turn].pets[0],foe=st.sides[1-st.turn].pets[0];
 const preview=duelBattleElement(me,foe,v,{id:'zlDay'});
 const hit=applyDuelMove(st,st.turn,{type:'skill',skill:'zlDay'})[0].hits![0];
 assert.ok(hit.damage>0);assert.equal(!!hit.strong,preview>1);assert.equal(!!hit.weak,preview<1);
});

test('演武场：火系试用与正式水系不串招，复制本人旧配招可保留三昧与启用的自制火系秘术',()=>{
 const own=practicePet('zhulong','ascend',20,'calm',false),trial=practicePet('zhulong','ascend',20,'calm',true);
 const art='art_abcdeabcdeabcdeabcdeabcdeabcdeab';
 const studio:Studio={revision:1,edits:{},arts:{[art]:{name:'焰汐',element:'火',active:true,replace:true,power:1.5,cool:4}}};
 const options=(p:typeof own)=>practiceOptions(p,studio).map(m=>m.id).slice(4);
 assert.deepEqual(options(own),['xuanbing','pojun']);
 assert.deepEqual(options(trial),['sanmei','pojun',art]);
 assert.deepEqual(artsFor('zhulong',studio,{v:old}),['sanmei','pojun',art]);
 assert.deepEqual(artsFor('water',studio,{learned:['sanmei',art]}),['xuanbing','pojun']);
 own.moves=['zlNight','zlEclipse','sanmei',art];
 assert.match(selectionIssue(own,studio),/变更/);
 own.learned=['sanmei',art];
 assert.equal(selectionIssue(own,studio),'');
 const copied=practiceFighter(own,'复制',studio);
 assert.equal(moveElement(copied,art,v),'火');assert.deepEqual(movesOf(copied,v).map(x=>x.id),own.moves);
 studio.arts[art].active=false;
 assert.match(selectionIssue(own,studio),/变更/);
 assert.equal(moveElement(copied,art,v),'火','已开战的自制秘术以快照为准');
});

test('第 54 版已保存的火系烛龙带三昧：自动、手动、团体、首领重放原结算',()=>{
 // 由第 54 版实际战斗入口取得；不按新名录重算历史配招或面板。
 const base={stage:'ascend' as const,level:20,nature:'calm' as const};
 const a:DuelFighter={...base,kind:'zhulong',petId:'a',name:'衔晷烛龙',hp:234,max:234,defense:16.394399999999997,moves:['zlHour','zlDay','zlEclipse','sanmei'],skills:{zlHour:5,zlDay:5,zlEclipse:5,sanmei:5},arts:['sanmei']};
 const b:DuelFighter={...base,kind:'kun',petId:'b',name:'北冥鲲鹏',hp:228,max:228,defense:16.56,skills:{flap:5,soar:5,swallow:5,nine:5}};
 const c:DuelFighter={...base,kind:'tiger',petId:'c',name:'雷纹白虎',hp:221,max:221,defense:15.731999999999998,skills:{swipe:5,rend:5,crouch:5,storm:5}};
 const e:DuelFighter={...base,kind:'qinglong',petId:'e',name:'沧渊青龙',hp:232,max:232,defense:16.891199999999998,skills:{qlRipple:5,qlRise:5,qlReef:5,qlSea:5}};
 const boss:DuelFighter={kind:'baize',stage:'ascend',level:20,hp:10000,max:10000,defense:48.1896,boost:1,bulk:43.85964912280702,petId:'boss',name:'首领'};
 const auto=fight(a,b,1,old),manual=manualFight([a],[b],1,old,[{type:'skill',skill:'sanmei'}],true);
 const team=teamFight([c,a],[b,e],1,old),raid=raidFight([a],boss,1,old);
 assert.deepEqual([auto.winner,auto.steps.length,auto.hp],[1,14,[0,1]]);
 assert.deepEqual([manual.end?.winner,manual.steps.length,manual.steps.at(-1)?.hp],[0,13,[[77],[0]]]);
 assert.deepEqual([team.end?.winner,team.steps.length,team.steps.at(-1)?.hp],[1,25,[[0,0],[0,169]]]);
 assert.deepEqual([raid.steps.length,raid.boss,raid.team],[19,9789,[0]]);
});
