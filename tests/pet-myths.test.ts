import test from 'node:test';
import assert from 'node:assert/strict';
import {battleRulesVersion,carrySkillLevels,choose,currentStudio,fight,movesOf,petMaxHp,side,skillsAt,snapshotSkills,type BattleHit,type BattleStep,type Side,type SkillId} from '../lib/domain/pet-battle-rules';
import {applyDuelMove,duelElement,startDuel} from '../lib/domain/pet-duel-rules';
import {fightLearning} from '../lib/domain/pet-skills';
import {teamFight} from '../lib/domain/pet-team-battle';
import {manualFight} from '../lib/domain/pet-manual-battle';
import {bossFighter,raidFight} from '../lib/domain/pet-raid-rules';
import {castMyth,isMythMove,mythChoice,mythDefense,mythFactor,mythHint,mythPower,mythSince,mythSkills,mythStatus,observeMyth,type MythKind,type MythMove} from '../lib/domain/pet-myths';
import type {PetKind,PetRecord} from '../lib/domain/pet-catalog';

const kinds=Object.keys(mythSkills) as MythKind[];
const fighter=(kind:PetKind,max=petMaxHp(kind,'ascend',20))=>({kind,stage:'ascend' as const,hp:max,max,level:20,name:kind,petId:kind});
const unit=(kind:PetKind)=>side(fighter(kind,1000),mythSince);
function cast(me:Side,id:MythMove,foe=unit('tiger'),damage=10){
 const step:Pick<BattleStep,'note'|'heal'>={},hits:BattleHit[]=[],factors:number[]=[];
 castMyth(me,foe,id,1,step,hits,n=>{factors.push(n);foe.hp=Math.max(0,foe.hp-damage);return {damage,...(!damage?{immune:true}:{})}});
 return {...step,hits,factors};
}
const observe=(me:Side,id:SkillId,cd:number,before=me.hp)=>observeMyth(me,{id,cd},before,{});
const hint=(me:Side,foe:Side,id:SkillId)=>mythHint(me,foe,movesOf(me.f).find(s=>s.id===id)!);

test('十一只山海灵宠各有四个独立招式，失手或被免疫时不消耗本命状态',()=>{
 assert.ok(battleRulesVersion>=mythSince);assert.equal(kinds.length,11);
 assert.equal(new Set(Object.values(mythSkills).flat().map(x=>x.id)).size,44);
 for(const kind of kinds){
  const me=unit(kind),foe=unit('baize');
  assert.equal(me.myth?.phase,0);
  me.hp=400;me.myth!.phase=kind==='fuzhu'?800:1;
  for(const s of movesOf(me.f)){
   assert.ok(isMythMove(s.id)&&mythPower[s.id]>0);
   const before=structuredClone(me);
   const step=cast(me,s.id,foe,0);
   assert.equal(step.hits.length,1);assert.equal(step.heal,undefined);assert.deepEqual(me,before);
  }
  assert.equal(skillsAt(kind,'baby').length,2);assert.equal(skillsAt(kind,'adult').length,3);
  assert.ok(mythStatus(me).length>0);
 }
});

const old={
 dijiang:['flap','soar','swallow','nine'],
 bifang:['basic','spark','foxfire','ember'],
 fuzhu:['basic','veil','surge','nourish']
} as const;
test('旧三灵的技能等级和自选配招按槽位承接，旧战报保留旧技能，其他同名招式不受影响',()=>{
 for(const kind of Object.keys(old) as (keyof typeof old)[]){
  const ids=old[kind],next=mythSkills[kind].map(s=>s.id);
  const skills=Object.fromEntries(ids.map((id,i)=>[id,i+2]));
  const moves=[ids[3],ids[0],ids[2],'pojun'] as SkillId[];
  const p:PetRecord={id:kind,source:'gift',kind,at:1,affinity:0,skills,loadout:moves,arts:['pojun']};
  const learned=fightLearning(p,'ascend');
  assert.deepEqual(learned.moves,[next[3],next[0],next[2],'pojun']);
  assert.deepEqual(next.map(id=>learned.skills![id]),[2,3,4,5]);
  assert.equal(carrySkillLevels(kind,{...skills,[next[0]]:4})![next[0]],4);
  assert.equal((p.skills as Record<string,number>)[next[0]],undefined);
  const prev={...fighter(kind),skills,moves,arts:p.arts};
  assert.deepEqual(skillsAt(kind,'ascend',47).map(x=>x.id),ids);
  assert.equal(side(prev,47).myth,undefined);
  assert.deepEqual(new Set(movesOf(prev,47).map(x=>x.id)),new Set(moves));
  const trace=fight(prev,fighter('wolf'),73,47);
  assert.ok(trace.steps.some(x=>x.by===0));
  assert.ok(trace.steps.every(x=>x.by!==0||!isMythMove(x.move)));
  assert.deepEqual(trace,fight(prev,fighter('wolf'),73,47));
  const studio={revision:3,edits:{[kind+'/'+ids[1]]:{replace:false,power:1.55}},arts:{}};
  const sw=currentStudio(studio)!;
  assert.ok(studio.edits[kind+'/'+ids[1]]);
  assert.ok(!sw.edits[kind+'/'+ids[1]]);
  assert.equal(snapshotSkills(kind,'ascend',[],studio)?.[next[1]]?.power,1.55);
 }
 assert.deepEqual(carrySkillLevels('kun',{swallow:4}),{swallow:4});
 assert.deepEqual(carrySkillLevels('fire',{spark:3}),{spark:3});
 assert.equal(duelElement('bifang','qing',48),duelElement('bifang','qing',47));
});

test('帝江只在落点给奖励，越拍不补发；秘术不走拍，无法偷用未带的技能',()=>{
 const me=unit('dijiang'),foe=unit('tiger');me.hp=560;
 cast(me,'djPair');assert.equal(me.myth!.phase,2);
 assert.match(hint(me,foe,'djDrum'),/第六拍/);
 assert.equal(mythChoice(me,foe,movesOf(me.f))?.id,'djDrum');
 assert.equal(cast(me,'djTap').heal,90);
 const hit=cast(me,'djTrio');
 assert.equal(hit.factors[0],1.38);assert.equal(me.myth!.phase,0);
 cast(me,'djDrum');assert.equal(me.myth!.phase,4);
 assert.equal(cast(me,'djTrio').factors[0],1);assert.equal(me.myth!.phase,1);assert.equal(me.hp,650);
 me.f.arts=['pojun','wanjian'];me.f.moves=['djPair','djTap','pojun','wanjian'];me.myth!.phase=2;
 assert.ok(!movesOf(me.f).some(x=>x.id==='djDrum'));
 assert.equal(choose(me,foe,()=>.6,48).id,'djTap');
 me.f.sheet={djTap:{replace:true,power:1.02}};
 assert.equal(mythChoice(me,foe,movesOf(me.f)),undefined);assert.equal(hint(me,foe,'djTap'),'');
});

test('毕方火线只看对方下一招，零冷却灭火，已燃火兆可以引爆或饮烬，不能重复结算',()=>{
 const me=unit('bifang'),foe=unit('fire');me.hp=400;
 cast(me,'bfWarn');assert.match(hint(foe,me,'basic'),/灭火/);
 assert.match(hint(foe,me,'spark'),/越线/);
 observe(me,'basic',0);observe(me,'spark',3);
 assert.equal(cast(me,'bfSky').factors[0],1);
 cast(me,'bfWarn');observe(me,'pojun',4);
 assert.equal(me.myth!.phase,2);assert.equal(cast(me,'bfSky',foe,0).hits.length,1);
 assert.equal(me.myth!.phase,2);assert.equal(cast(me,'bfSky',foe).factors[0],1.48);
 assert.equal(cast(me,'bfCinder').heal,undefined);
 cast(me,'bfWarn');observe(me,'veil',3);
 assert.equal(cast(me,'bfCinder').heal,120);assert.equal(cast(me,'bfBeak').factors[0],1);
});

test('夫诸的水位按净损失计算，保留、回气、决堤各不相同，回复和伤害均有上限',()=>{
 const me=unit('fuzhu'),foe=unit('tiger');cast(me,'fzMark');
 me.hp=690;assert.equal(cast(me,'fzFord').factors[0],1.2);
 me.hp=880;assert.equal(mythFactor(me,foe,'fzFlood'),1.18);
 assert.match(hint(me,foe,'fzReturn'),/60/);
 assert.equal(cast(me,'fzReturn').heal,60);assert.equal(cast(me,'fzFlood').factors[0],1);
 me.hp=990;cast(me,'fzMark');me.hp=300;
 assert.equal(cast(me,'fzFlood').factors[0],1.45);assert.equal(cast(me,'fzReturn').heal,undefined);
 me.hp=970;cast(me,'fzMark');me.hp=400;assert.equal(cast(me,'fzReturn').heal,160);
 cast(me,'fzMark');me.hp=900;assert.equal(cast(me,'fzReturn').heal,undefined);
});

test('潮位、回羽和昼夜均只由本命命中推进，回羽走第二次命中判定且不鞭尸',()=>{
 const q=unit('qinglong'),z=unit('zhuque'),d=unit('zhulong');
 cast(q,'qlRise');assert.equal(cast(q,'qlSea').factors[0],1.42);assert.equal(q.myth!.phase,0);
 q.hp=300;cast(q,'qlRipple');assert.equal(cast(q,'qlReef').heal,60);assert.equal(q.myth!.phase,0);
 cast(z,'zqSend');assert.equal(cast(z,'zqSpark').hits.length,1);
 assert.deepEqual(cast(z,'zqSpark').factors,[1,.68]);
 cast(z,'zqSend');assert.deepEqual(cast(z,'zqSky').factors,[1,1.05]);
 const foe=unit('tiger');foe.hp=1;cast(z,'zqSend');assert.equal(cast(z,'zqCall',foe).hits.length,1);
 d.hp=550;assert.equal(mythDefense(d),1);assert.equal(cast(d,'zlNight').factors[0],1.18);
 assert.equal(mythDefense(d),.82);assert.equal(cast(d,'zlEclipse').heal,90);assert.equal(mythDefense(d),1);
});

test('穷奇、梼杌、饕餮、獬豸、貔貅的资源都有限制，不能借出招刷无限收益',()=>{
 const q=unit('qiongqi'),w=unit('taowu'),t=unit('taotie'),x=unit('xiezhi'),p=unit('pixiu');
 q.hp=450;observe(q,'storm',3,1000);assert.equal(q.myth!.phase,40);
 assert.equal(cast(q,'qqWing').heal,80);assert.equal(q.myth!.phase,0);
 w.hp=34;cast(w,'twRush');assert.equal(w.hp,1);
 assert.equal(cast(w,'twStand').heal,33);assert.equal(cast(w,'twStand').heal,undefined);
 w.cd={twFang:0,twRush:2,twLast:3};assert.equal(cast(t,'ttFeast',w).factors[0],1.42);
 assert.equal(w.cd.twLast,1);assert.equal(w.cd.twRush,2);
 t.hp=730;assert.equal(cast(t,'ttMeal',w).heal,100);assert.equal(w.cd.twRush,1);
 observe(x,'basic',0);observe(x,'spark',3);observe(x,'ember',4);
 cast(x,'xzAsk');observe(x,'basic',0);assert.equal(cast(x,'xzJudge').factors[0],1.55);
 assert.equal(cast(x,'xzTap').factors[0],1);
 p.hp=530;cast(p,'pxStore');cast(p,'pxStore');assert.equal(p.myth!.phase,3);
 assert.equal(cast(p,'pxVault').factors[0],1.6);assert.equal(cast(p,'pxHeal').heal,undefined);
 cast(p,'pxCoin');assert.equal(cast(p,'pxHeal').heal,50);
});

test('真实约战里秘术不走拍，技能免疫不走拍，切换和跳过不会自行激活火兆',()=>{
 const me=fighter('dijiang',3000),enemy=fighter('bifang',3000);
 const st=startDuel([{playerId:'A',pets:[{...me,arts:['pojun'],moves:['pojun','djDrum','djTrio','djTap']},fighter('wolf')]},{playerId:'B',pets:[enemy]}],10,48);
 const a=st.sides[0].pets[0],b=st.sides[1].pets[0];
 st.turn=0;
 applyDuelMove(st,0,{type:'skill',skill:'pojun'});assert.equal(a.myth!.phase,0);
 applyDuelMove(st,1,{type:'skill',skill:'bfBeak'});
 b.clear=2;applyDuelMove(st,0,{type:'skill',skill:'djTrio'});assert.equal(a.myth!.phase,0);
 b.clear=0;b.myth!.phase=1;st.turn=0;a.stunned=true;
 applyDuelMove(st,0,{type:'skill',skill:'djTap'});assert.equal(b.myth!.phase,1);
 st.turn=0;applyDuelMove(st,0,{type:'switch',to:1});assert.equal(b.myth!.phase,1);
});

test('两套引擎、自动托管、三对三、首领战可确定性回放，状态不能串到下一场',()=>{
 const opponents=[fighter('baize'),fighter('feiyue'),fighter('turtle')];
 for(const [i,kind] of kinds.entries()){
  const hero=fighter(kind),foe=opponents[i%3];
  const result=fight(hero,foe,113,48);assert.deepEqual(result,fight(hero,foe,113,48));
  assert.ok(result.steps.some(x=>x.by===0&&isMythMove(x.move)));
  const manual=manualFight([hero],[foe],356,48,[],true);
  assert.deepEqual(manual,manualFight([hero],[foe],356,48,[{type:'auto'}],true));
  assert.ok(manual.end&&manual.steps.some(x=>x.by===0&&x.kind==='skill'&&x.move&&isMythMove(x.move)));
  const trio=[hero,fighter(kinds[(i+1)%kinds.length]),fighter(kinds[(i+2)%kinds.length])];
  const team=teamFight(trio,opponents,118,48);
  assert.deepEqual(team,teamFight(trio,opponents,118,48));
  for(const p of team.sides.flatMap(s=>s.pets))assert.ok(Number.isInteger(p.hp)&&p.hp>=0&&p.hp<=p.f.max);
  const boss=bossFighter({kind:'baize',name:'白泽',level:20,max:15000,hp:15000,boost:1,guard:1});
  const raid=raidFight(trio,boss,645,48);
  assert.deepEqual(raid,raidFight(trio,boss,645,48));
  assert.ok(raid.damage>0&&raid.boss>=0);
  assert.equal(unit(kind).myth!.phase,0);
 }
});
