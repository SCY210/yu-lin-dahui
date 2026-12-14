import assert from 'node:assert/strict';
import test from 'node:test';
import {hitFacts,moonFacts} from '../app/pet-arena';
import {hitMark,hitNotice,hitOutcome} from '../lib/client/pet-hit';
import {baseMissChance,battleRulesVersion,fight,petMaxHp,seededRandom,type BattleHit} from '../lib/domain/pet-battle-rules';
import type {PetKind} from '../lib/domain/pet-catalog';
import {duelHit,startDuel} from '../lib/domain/pet-duel-rules';

const pet=(kind:PetKind)=>{
 const max=petMaxHp(kind,'ascend',20);
 return {kind,stage:'ascend' as const,level:20,hp:max,max,petId:kind,name:kind};
};
function strike(kind:PetKind,seed:number,odds?:number,target:PetKind='kun',v=46,clear=0){
 const st=startDuel([{playerId:'a',pets:[pet(kind)]},{playerId:'b',pets:[pet(target)]}],seed,v);
 const me=st.sides[0].pets[0],foe=st.sides[1].pets[0];
 foe.clear=clear;
 if(odds!==undefined){foe.dodge=true;foe.dodgeOdds=odds}
 const hit=duelHit(st,me,foe,1);
 return {hit,rng:st.rng};
}

test('新战斗逐击按 4% 判失手，旧战报保留 7%，技能闪避和透明免伤优先',()=>{
 assert.equal(baseMissChance(),.04);
 assert.equal(baseMissChance(46),.07);
 let changed=0;
 for(let seed=1;seed<=500;seed++){
  const roll=seededRandom(seed)();
  for(const kind of ['baize','axolotl'] as const){
   const current=strike(kind,seed,undefined,'kun',battleRulesVersion);
   assert.equal(hitOutcome(current.hit),roll<.04?'accuracy':'hit');
   assert.equal(hitOutcome(strike(kind,seed,undefined,'kun',46).hit),roll<.07?'accuracy':'hit');
   if(kind==='baize')assert.deepEqual(strike(kind,seed,1,'kun',battleRulesVersion),current);
  }
  if(roll>=.04&&roll<.07)changed++;
 }
 assert.ok(changed>0);
 assert.equal(hitOutcome(strike('tiger',7,1,'kun',battleRulesVersion).hit),'dodge');
 assert.equal(hitOutcome(strike('tiger',7,1,'axolotl',battleRulesVersion,1).hit),'immune');
});

test('第 46 版白泽无视必闪，仍按每击 7% 判定失手。白虎遇到必闪时先结算技能闪避',()=>{
 for(let seed=1;seed<=100;seed++){
  const normal=strike('baize',seed);
  assert.deepEqual(strike('baize',seed,1),normal);
  assert.equal(hitOutcome(normal.hit),seededRandom(seed)()<.07?'accuracy':'hit');
  assert.deepEqual(strike('tiger',seed,1),{hit:{damage:0,miss:true,missReason:'dodge'},rng:seed});
 }
 // 先尝试闪避，未触发时再按第二个随机数决定是否失手。
 assert.equal(strike('tiger',3,.5).hit.missReason,'accuracy');
 assert.equal(strike('tiger',7,.5).hit.missReason,'dodge');
 assert.equal(strike('tiger',7).hit.missReason,'accuracy');
});

test('自动斗法同一种子在第 46 版失手，第 47 版命中，旧战报不变',()=>{
 const first=(v:number)=>fight(pet('axolotl'),pet('baize'),38,v,{explainMisses:true}).steps.flatMap(s=>s.hits??[])[0];
 assert.equal(hitOutcome(first(46)),'accuracy');
 assert.equal(hitOutcome(first(47)),'hit');
});

test('同一场自动斗法逐段区分闪避、命中和失手，保持连击次序',()=>{
 const attacks=fight(pet('tiger'),pet('kun'),8,46,{explainMisses:true}).steps.filter(s=>s.by===0&&s.move==='storm');
 const combos=attacks.map(s=>hitFacts(s.hits));
 assert.deepEqual(combos.map(c=>c.outcomes),[['dodge','hit','hit'],['hit','accuracy','hit']]);
 assert.ok(combos.every(c=>c.n===2&&!c.miss));
 const baize=fight(pet('baize'),pet('kun'),2,46,{explainMisses:true}).steps.filter(s=>s.by===0).flatMap(s=>s.hits??[]);
 assert.deepEqual(baize.filter(h=>h.miss).map(h=>h.missReason),['accuracy']);
});

test('自动斗法只为回放附上原因，结算和回放的每一击均保持一致',()=>{
 for(const v of [2,5,23,26,41,46,47]){
  const a=pet('tiger'),b=pet('kun'),settled=fight(a,b,8,v);
  const replay=fight(a,b,8,v,{explainMisses:true});
  const hits=replay.steps.flatMap(s=>s.hits??[]);
  assert.ok(hits.some(h=>h.miss));
  for(const h of hits){
   assert.equal(!!h.missReason,!!h.miss);
   delete h.missReason;
  }
  assert.deepEqual(replay,settled);
 }
});

test('失手标在出招方，闪避标在防守方，交换左右站位后仍然正确',()=>{
 const miss=strike('baize',7,1).hit,dodge=strike('tiger',7,1).hit;
 assert.equal(hitNotice(miss),'失手');
 assert.equal(hitNotice(dodge,'鲲鹏'),'鲲鹏闪避');
 assert.equal(hitFacts([miss,dodge]).miss,true);
 for(const by of [0,1] as const){
  assert.deepEqual(hitMark(miss,by),{side:by,text:'失手',tone:'miss'});
  assert.deepEqual(hitMark(dodge,by),{side:1-by,text:'闪避',tone:'miss'});
  assert.deepEqual(hitMark({damage:27,crit:true},by),{side:1-by,text:'-27',tone:'crit'});
 }
});

test('免伤不算闪避。旧房间缺少原因时用中性提示，旧版踏花无痕保留真实闪避',()=>{
 const clear=strike('tiger',7,1,'axolotl',46,1).hit;
 const legacy:BattleHit={damage:0,miss:true},fox=strike('tiger',7,1,'feiyue',41).hit;
 assert.deepEqual(clear,{damage:0,immune:true});
 assert.equal(hitNotice(clear),'透明免伤');
 assert.equal(hitNotice({...clear,seal:'seal_void'}),'虚无免伤');
 assert.equal(hitNotice(legacy),'未命中');
 assert.equal(fox.charm,true);
 assert.equal(fox.missReason,'dodge');
 assert.equal(hitOutcome({...legacy,charm:true}),'dodge');
 assert.deepEqual(hitFacts([clear,legacy,fox]).outcomes,['immune','unknown','dodge']);
});

test('月兔特效只绑定本命；削攻标记按战报，不按命中猜测',()=>{
 const moon=pet('moon');
 for(const move of ['basic','lull','mend','fullmoon'] as const)assert.deepEqual(
  moonFacts(moon,{move},battleRulesVersion),{moon:true,moonWeak:false});
 assert.deepEqual(moonFacts(moon,{move:'lull',note:'对方攻击下降，失手'},battleRulesVersion),{moon:true,moonWeak:true});
 assert.deepEqual(moonFacts(pet('feiyue'),{move:'lull',note:'对方攻击下降'},battleRulesVersion),{});
 assert.deepEqual(moonFacts({...moon,sheet:{lull:{replace:true}}},{move:'lull'},battleRulesVersion),{});
 assert.deepEqual(moonFacts(moon,{move:'heart'},battleRulesVersion),{});
});
