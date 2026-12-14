import assert from 'node:assert/strict';
import test from 'node:test';
import {battleRulesVersion,fight,petMaxHp} from '../lib/domain/pet-battle-rules';
import {teamFight,teamPlayed} from '../lib/domain/pet-team-battle';
import {manualFight} from '../lib/domain/pet-manual-battle';
import {battleReview,teamBattleReview} from '../lib/client/pet-battle-review';
import {practiceFighter,practiceFromBattle,practiceOptions,selectionIssue} from '../lib/client/pet-practice';
import type {PetBattleLog,PetBattleSide} from '../lib/domain/pet-catalog';

const v=battleRulesVersion;
const pet=(kind:PetBattleSide['kind'],stage:PetBattleSide['stage']='ascend',owner='x'):PetBattleSide=>({
 playerId:'private-owner-'+owner,petId:'private-pet-'+owner+'-'+kind,name:'private-name-'+owner,kind,stage,level:12,hp:30,max:petMaxHp(kind,stage,12),nature:'swift',
});
const single=(a=pet('tiger'),b=pet('turtle','ascend','y'),version=v)=>{
 const r=fight(a,b,78,version,{explainMisses:true});
 const log:PetBattleLog={id:'x',at:10,v:version,seed:78,attacker:a,defender:b,winner:r.winner,knockout:r.knockout,coins:0};
 return {r,log};
};

test('单挑复盘使用历史版本、有证据的气血变化和日志，隐藏加成不写入说明',()=>{
 for(const version of [2,v]){
  const {r,log}=single(undefined,undefined,version);
  const review=battleReview(log,r)!;
  assert.ok(review.moments.length>=1&&review.moments.length<=3);
  assert.equal(new Set(review.moments.map(x=>x.at)).size,review.moments.length);
  for(const x of review.moments){
   assert.ok(r.steps.some(s=>s.by===x.who&&(s.name===x.what||s.burn&&x.what==='持续伤害')));
  }
  assert.equal(battleReview({...log,winner:log.winner===0?1:0},r),undefined);
  assert.equal(battleReview({...log,v:1},r),undefined);
  assert.equal(battleReview({...log,v:v+1},r),undefined);
 }
 const {log}=single();
 const facts=battleReview({...log,knockout:true,winner:0},{winner:0,rounds:2,knockout:true,hp:[23,0],steps:[
  {round:1,by:1,move:'basic',name:'甲',hp:[23,30],hits:[{damage:7,crit:true,strong:true},{damage:0,miss:true,missReason:'dodge'}],note:'hidden-extra-multiplier'},
  {round:2,by:0,move:'basic',name:'乙',hp:[23,0],hits:[{damage:80},{damage:0,immune:true}],down:true},
 ]})!.moments.flatMap(x=>x.facts);
 assert.ok(facts.includes('对手气血净减 30'));assert.ok(facts.includes('打出了会心'));assert.ok(facts.includes('有攻击被闪避'));assert.ok(facts.includes('有攻击被免伤'));
 assert.doesNotMatch(facts.join(),/80|hidden-extra/);
});

test('手动认输与团体真战报分别引用实际步数，结算不一致时不作复盘',()=>{
 const a=[pet('tiger'),pet('panda')],b=[pet('turtle','ascend','y'),pet('kun','ascend','y')];
 for(const moves of [undefined,[{type:'forfeit'}] as const]){
  const r=moves?manualFight(a,b,72,v,moves,true):teamFight(a,b,72,v);
  const ends=r.sides.map(s=>s.pets.map(p=>p.hp)) as [number[],number[]];
  const log:PetBattleLog={...single(a[0],b[0]).log,seed:72,winner:r.end!.winner,knockout:r.end!.reason==='knockout',
   team:{attackers:a,defenders:b,ends,played:[teamPlayed(r,0),teamPlayed(r,1)],...(moves?{moves:[...moves]}:{})}};
  const review=teamBattleReview(log,r)!;
  assert.ok(review.moments.length<=3&&review.moments.length>0);
  assert.ok(review.moments.every(m=>/^战报第 \d+ 步$/.test(m.at)));
  if(moves)assert.ok(review.moments.some(x=>x.what==='认输'));
  assert.equal(teamBattleReview({...log,team:{...log.team!,ends:[[999],ends[1]]}},r),undefined);
 }
});

test('守方翻边，保留实际登场及合法自制招，不拷贝未出场者和私有字段',()=>{
 const id='art_0123456789abcdef0123456789abcdef' as const;
 const [a,b]=[pet('tiger'),pet('turtle','ascend','y')];
 b.arts=[id];b.moves=['basic','shell','quake',id];b.skills={[id]:4};
 b.sheet={[id]:{replace:true,power:1.75,active:true,name:'存档水印',element:'通用'}};
 b.boost=100;b.defense=300;
 const log=single(a,b).log;
 log.team={attackers:[a,pet('panda')],defenders:[b,pet('arceus','ascend','y')],ends:[[30,0],[1,30]],played:[[true,true],[true,false]]};
 const preset=practiceFromBattle(log,1)!;
 assert.equal(preset.size,2);
 assert.equal(preset.teams[0][0]?.kind,'turtle');assert.equal(preset.teams[1][0]?.kind,'tiger');
 assert.equal(preset.teams[1][1]?.kind,'panda');assert.equal(preset.teams[0][1],undefined);
 assert.ok(preset.notes.some(n=>n.includes('演武替补')));
 const copy=preset.teams[0][0]!;
 assert.ok(practiceOptions(copy).some(x=>x.name==='存档水印'));
 assert.ok(copy.moves.includes(id));assert.equal(copy.skills[id],4);assert.equal(copy.nature,'swift');
 assert.equal(selectionIssue(copy),'');
 const training=practiceFighter(copy,'practice-side-0');
 assert.equal(training.hp,training.max);assert.equal(training.boost,undefined);assert.notEqual(training.defense,300);
 assert.doesNotMatch(JSON.stringify(preset),/private-owner|private-pet|private-name|"boost"|"defense"|"level":99|arceus/);
 assert.equal(practiceFromBattle({...log,v:v+1},0),undefined);
 const legacy=practiceFromBattle({...log,v:1,team:undefined,attacker:{...a,nature:undefined}},0)!;
 assert.equal(legacy.teams[0][0]?.nature,'calm');assert.ok(legacy.notes.some(n=>n.includes('当前规则')));
});

test('战报未记录的招式改动不会被后来的宗门调校覆盖',()=>{
 const {log}=single();
 const studio={revision:1,edits:{'tiger/swipe':{replace:true,power:4.7}},arts:{}};
 const preset=practiceFromBattle(log,0,studio)!;
 const copy=preset.teams[0][0]!;
 assert.ok(copy.moves.includes('swipe'));
 assert.equal(practiceFighter(copy,'practice-side-0',studio).sheet?.swipe,undefined);
});
