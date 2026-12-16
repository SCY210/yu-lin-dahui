import test from 'node:test';
import assert from 'node:assert/strict';
import {affinityFor,isCrystalLion,manualGiftKind,petBeastEggOdds,petDrawPool,petEggOdds,petGiftKinds,petGrade,petInfo,petKunlunEggOdds,petPokeEggOdds,petRarity,petShanhaiEggOdds,petXiongshuiEggOdds,petZodiacEggOdds,type PetKind} from '../lib/domain/pet-catalog';
import {practiceFighter,practicePet,selectionIssue} from '../lib/client/pet-practice';
import {artsFor,battleRulesVersion,fight,moveElement,moveHealShare,movePower,petSkills,powerOf,side,skillLevelNote,skillLevelOf,type FightStage,type SkillId} from '../lib/domain/pet-battle-rules';
import {applyDuelMove,duelHit,startDuel,type DuelState} from '../lib/domain/pet-duel-rules';
import {manualFight} from '../lib/domain/pet-manual-battle';
import {teamFight} from '../lib/domain/pet-team-battle';
import {bossFighter,raidFight} from '../lib/domain/pet-raid-rules';
import {interceptWing,lion} from '../lib/domain/pet-crystallion';
import {interceptScroll} from '../lib/domain/pet-practice-books';
import {stanceCounter} from '../lib/domain/pet-stances';
import {tarnPet} from '../lib/tarn-roster';
import * as T from '../lib/domain/tarn';

const v=lion.since;
function pet(kind:PetKind='crystallion',stage:FightStage='ascend',moves?:SkillId[]){
 const p=practicePet(kind,stage,25,'calm');
 if(moves)p.moves=moves;
 p.skills=Object.fromEntries(p.moves.filter(id=>id!=='lionWing').map(id=>[id,5]));
 assert.equal(selectionIssue(p),'');return practiceFighter(p,kind);
}
function room(b=pet('tiger'),a=pet(),seed=29,raid=false){
 const st=startDuel([{playerId:'甲',pets:[a]},{playerId:'乙',pets:[b]}],seed,v,raid?{raid:true}:undefined);
 st.turn=0;return st;
}
const front=(s:DuelState,i:0|1=0)=>s.sides[i].pets[s.sides[i].active];
const play=(s:DuelState,skill:SkillId)=>applyDuelMove(s,s.turn,{type:'skill',skill})[0];
const resume=(s:DuelState):DuelState=>JSON.parse(JSON.stringify(s));
const damage=(s:DuelState,skill:SkillId)=>play(s,skill).hits?.map(h=>h.damage);

test('天狮兽三阶本命、土系秘术、固定折光与满修倍率',()=>{
 assert.equal(v,71);assert.ok(battleRulesVersion>=v);
 const a=pet();assert.equal(side(a,v).spd,9.7);
 assert.deepEqual((['baby','adult','ascend'] as const).map(s=>powerOf(a.kind,s,v)),[.95,1.08,1.3]);
 assert.deepEqual(petSkills.crystallion.map(m=>m.cd),[0,3,3,4]);
 assert.deepEqual(petSkills.crystallion.map(m=>Number(movePower(a,m.id,v)?.toFixed(4))),[1.14,1,1.482,1.767]);
 assert.equal(moveElement(a,'lionClaw',v),undefined);assert.equal(moveElement(a,'lionWing',v),'土');
 const arts=artsFor('crystallion');assert.ok(arts.includes('budong')&&arts.includes('scrollSand')&&arts.includes('pojun')&&!arts.includes('xuanbing'));
 assert.equal(skillLevelOf({skills:{lionWing:5}},'lionWing',v),1);
 assert.equal(skillLevelNote(5,'lionWing',3,a.kind),'');assert.equal(moveHealShare('lionWing',5,v,a.kind),undefined);
});

test('粉晶天狮兽是独立的宗主赠蛋款，不出现在免费领取或任何随机蛋池',()=>{
 const kind='roselion';
 assert.deepEqual(petInfo(kind),{id:kind,label:'粉晶天狮兽',name:'玫晶',element:'土雷',pool:'gift'});
 assert.equal(petRarity[kind],'SP');assert.equal(petGrade[kind],petGrade.crystallion);
 assert.ok(isCrystalLion(kind)&&isCrystalLion('crystallion')&&manualGiftKind(kind)&&petGiftKinds.includes(kind));
 assert.ok(!petDrawPool.includes(kind));
 for(const pool of [petEggOdds,petPokeEggOdds,petKunlunEggOdds,petShanhaiEggOdds,petXiongshuiEggOdds,petBeastEggOdds,petZodiacEggOdds])assert.ok(!pool.some(x=>x.kind===kind));
 for(const lv of [1,8,18,25])assert.equal(affinityFor(lv,kind),affinityFor(lv,'crystallion'));
});

test('两款天狮兽保留各自的种类，技能土雷、属性、斗法与托管结算相同',()=>{
 const ver=battleRulesVersion;
 assert.deepEqual(artsFor('roselion'),artsFor('crystallion'));
 for(const stage of ['baby','adult','ascend'] as const){
  const blue={...pet('crystallion',stage),name:'天狮',petId:'lion'};
  const rose={...pet('roselion',stage),name:'天狮',petId:'lion'};
  assert.equal(rose.kind,'roselion');
  const a=side(blue,ver),b=side(rose,ver);
  assert.deepEqual([a.hp,a.atk,a.def,a.spd],[b.hp,b.atk,b.def,b.spd]);
  assert.deepEqual(blue.moves,rose.moves);
  assert.equal(moveElement(rose,'lionWing',ver),'土');assert.equal(moveElement(rose,'lionPounce',ver),'雷');
  for(const enemy of ['tiger','fuzhu','chaoling','jinwu'] as const)for(const seed of [0,11,45,177]){
   const foe=pet(enemy,stage);
   const lhs=fight(blue,foe,seed,ver),rhs=fight(rose,foe,seed,ver);
   assert.deepEqual(rhs,lhs);
   const left=manualFight([blue],[foe],seed,ver,[],true),right=manualFight([rose],[foe],seed,ver,[],true);
   assert.deepEqual([right.steps,right.end],[left.steps,left.end]);
  }
 }
 const turn=room(pet('tiger'),pet('roselion'));
 play(turn,'lionWing');assert.match(play(turn,'storm').note??'',/晶核点亮/);
 assert.match(play(turn,'lionBreak').note??'',/晶核·破晶/);
});

test('折光先打再护：白虎三连只挡首个命中段；晶核只加强下一次破晶，存房重连逐步一致',()=>{
 const s=room();assert.deepEqual(damage(s,'lionWing'),[38]);assert.equal(front(s).cd.lionWing,2);
 const unguarded=resume(s);delete front(unguarded).crystal;
 assert.deepEqual(damage(unguarded,'storm'),[17,16,0]);
 const restored=resume(s),hit=play(s,'storm');
 assert.deepEqual(play(restored,'storm'),hit);assert.deepEqual(hit.hits?.map(h=>h.damage),[11,16,0]);
 assert.match(hit.note??'',/晶翼减伤 6，晶核点亮/);assert.equal(front(s).crystal,'core');
 const base=resume(s);delete front(base).crystal;assert.deepEqual(damage(base,'lionBreak'),[60]);
 const charged=resume(s);front(charged).charged=true;
 const plain=resume(charged);delete front(plain).crystal;
 assert.deepEqual(damage(charged,'lionBreak'),damage(plain,'lionBreak'));
 const lit=play(s,'lionBreak');assert.deepEqual(lit,play(resume(restored),'lionBreak'));
 assert.match(lit.note??'',/晶核·破晶 ×1\.85/);assert.equal(lit.hits?.[0].damage,71);
 assert.equal(front(s).crystal,undefined);
 const dodged=room(pet('tiger'),pet(),0);play(dodged,'lionWing');front(dodged).dodge=true;
 const no=resume(dodged);delete front(no).crystal;
 assert.deepEqual(damage(dodged,'storm'),[0,11,19]);assert.deepEqual(damage(no,'storm'),[0,17,19]);
});

test('轻击落空也有盾；辅助、全空、控制跳过或换宠都不能留盾或存核',()=>{
 const s=room(pet('qilin'),pet(),8);front(s,1).dodge=true;
 assert.equal(play(s,'lionWing').hits?.[0].miss,true);assert.deepEqual(front(s).crystal,{linked:true});
 for(const mode of ['辅助','全空','跳过','换宠']){
  const t=resume(s);
  if(mode==='换宠'){
   t.sides[1].pets.push(front(room(pet('tiger')),1));applyDuelMove(t,1,{type:'switch',to:1});
  }else{
   if(mode==='全空')front(t).dodge=true;
   if(mode==='跳过')front(t,1).stunned=true;
   play(t,mode==='辅助'?'jade':'butt');
  }
  assert.equal(front(t).crystal,undefined,mode);
 }
 const b=room(pet('kun'));play(b,'lionWing');play(b,'soar');assert.equal(front(b).crystal,'core');
 for(const mode of ['破晶打空','换招','跳过','换宠']){
  const t=resume(b);
  if(mode==='换宠'){
   t.sides[0].pets.push(front(room(pet('tiger')),1));applyDuelMove(t,0,{type:'switch',to:1});
  }else{
   if(mode==='跳过')front(t).stunned=true;
   const step=play(t,mode==='换招'?'lionClaw':'lionBreak');
   if(mode==='破晶打空')assert.equal(step.hits?.[0].miss,true);else assert.doesNotMatch(step.note??'',/晶核/);
  }
  assert.equal(t.sides[0].pets[0].crystal,undefined,mode);
 }
});

test('幼崽、成年、卸下天翼或已设破晶倍率只挡伤；玄武中毒不重复亮核',()=>{
 for(const a of [pet('crystallion','baby'),pet('crystallion','adult'),
  pet('crystallion','ascend',['lionClaw','lionWing','lionPounce','pojun']),{...pet(),sheet:{lionBreak:{replace:false,power:2}}}]){
  const t=room(pet('turtle'),a);play(t,'lionWing');
  assert.deepEqual(front(t).crystal,{linked:false});
  const hit=play(t,'coil');assert.match(hit.note??'',/晶翼减伤/);assert.doesNotMatch(hit.note??'',/晶核/);
  assert.equal(front(t).crystal,undefined);
 }
 const t=room(pet('turtle'));play(t,'lionWing');assert.match(play(t,'coil').note??'',/中毒，晶翼减伤 11，晶核点亮/);
 play(t,'lionClaw');assert.equal(front(t).crystal,undefined);assert.equal(t.steps.filter(s=>s.note?.includes('晶核点亮')).length,1);
});

test('巧势拆盾、破障穿盾；回响、反击、零伤不触发；护体与御势只取更高减伤',()=>{
 const t=room(pet('tiger','ascend',['swipe','rend','storm','scrollWave']));play(t,'lionWing');
 assert.equal(stanceCounter('scrollWave',front(t),v),'qiao');
 const s=resume(t),p=front(s);
 assert.ok(duelHit(s,front(s,1),p,1,{move:'scrollWave'},true).damage>0);
 assert.equal(interceptWing(p,100,100,{claw:()=>.5}),100);assert.equal(interceptWing(p,100,0,{}),0);
 assert.deepEqual(p.crystal,{linked:true});
 assert.equal(interceptWing(p,100,100,{breakWard:true}),100);assert.deepEqual(p.crystal,{linked:true,saved:0});
 assert.equal(interceptWing(p,100,100,{}),100);
 const guarded=front(resume(t));assert.equal(interceptWing(guarded,100,50,{}),50);
 assert.deepEqual(guarded.crystal,{linked:true,saved:0});
 const g=front(resume(t));g.scrollGuard={id:'scrollHold',left:80,turns:2,sum:0,saved:0,used:false};
 assert.equal(interceptWing(g,100,interceptScroll(g,100,{}),{}),50);assert.deepEqual(g.crystal,{linked:true,saved:0});
 const wave=play(t,'scrollWave');assert.doesNotMatch(wave.note??'',/晶翼减伤/);assert.equal(front(t).crystal,undefined);
});

test('自动、托管、团体按第 71 版重放；旧宠对战不因新招改变',()=>{
 const a=pet(),b=pet('tiger'),c=pet('turtle');
 const all=(p:typeof a,bv:number,seed:number)=>[fight(p,b,seed,bv),manualFight([p],[b],seed,bv,[],true),teamFight([p],[b],seed,bv)];
 const reports=all(a,v,46);assert.deepEqual(all(a,v,46),reports);
 for(const r of reports){
  assert.ok(r.steps.some(s=>s.note?.includes('晶核点亮')));
  assert.ok(r.steps.some(s=>s.note?.includes('晶核·破晶 ×1.85')));
 }
 for(let seed=0;seed<8;seed++){
  assert.deepEqual(all(c,69,seed).map(r=>r.steps),all(c,v,seed).map(r=>r.steps));
  for(const kind of ['fengxi','dafeng','xiushe','yayu','zaochi','jiuying','jinwu','tiangou'] as const){
   const f=pet(kind);assert.deepEqual(all(f,70,seed).map(r=>r.steps),all(f,v,seed).map(r=>r.steps));
  }
 }
});

test('首领群攻分开结算且不重复吃保命上限；落羽潭只减这一拍，无亮核',()=>{
 const t=room(pet('tiger'),pet(),29,true);play(t,'lionWing');front(t).capLeft=1;
 const hit=play(t,'storm');assert.equal(hit.hits?.reduce((n,h)=>n+h.damage,0),1);assert.equal(front(t).crystal,undefined);
 const boss={...bossFighter({kind:'tiger',max:1900,hp:1900,boost:1,guard:1,level:25,name:'虎'}),aoe:1};
 const raid=raidFight([pet()],boss,1,v);assert.ok(raid.steps.some(s=>s.kind==='aoe'&&s.note?.includes('晶核点亮')));
 assert.deepEqual(raidFight([pet('turtle')],boss,1,69),raidFight([pet('turtle')],boss,1,v));
 const lead=tarnPet({id:'狮',kind:'crystallion',at:1,source:'gift',affinity:1200,hatchedAt:2,grownAt:3,ascendedAt:4,nature:'calm'})!;
 const r=T.start(T.fresh(),{lead},0,1),en=T.intent(r),action=T.action(r,'lionWing')!;
 assert.equal(action.incoming,Math.max(en.floor,Math.round(en.damage*.65)));assert.ok(action.damage>0);
 assert.equal(action.guard,0);assert.equal(action.heal,0);assert.ok(!('crystal' in r));
});

test('九婴秘术已开启时，晶翼与低剩余御势只取更高减伤',()=>{
 const s=room(pet('tiger'),pet(),29,true);
 s.raidScrolls=true;s.books=true;
 const p=front(s);p.crystal={linked:true};
 p.scrollGuard={id:'scrollJade',left:2,turns:2,sum:0,saved:0,used:false};
 const baseline=resume(s);delete front(baseline).crystal;
 const noWing=duelHit(baseline,front(baseline,1),front(baseline),3,{crit:0});
 const withWing=duelHit(s,front(s,1),p,3,{crit:0});
 assert.ok(withWing.damage<noWing.damage);
 assert.equal(p.scrollGuard.saved,2);
 assert.equal(p.scrollGuard.covered,2);
});
