import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {arceusAllElementsSince,arceusPlateSince,arceusRenewalAttack,artsFor,battleElementLabel,battleElementSteps,choose,elementOf,elementFactor,fight,moveHealShare,movesOf,petMaxHp,plateFor,plateName,powerOf,skillsAt,type FightStage,type SkillId} from '../lib/domain/pet-battle-rules';
import {applyDuelMove,duelBattleElement,duelHit,startDuel,type DuelFighter,type DuelState} from '../lib/domain/pet-duel-rules';
import {manualFight} from '../lib/domain/pet-manual-battle';
import {teamFight} from '../lib/domain/pet-team-battle';
import {raidFight} from '../lib/domain/pet-raid-rules';
import {spiritFacts} from '../app/pet-arena';
import {hitMark} from '../lib/client/pet-hit';

const f=(kind:DuelFighter['kind'],stage:FightStage='ascend',add:Partial<DuelFighter>={}):DuelFighter=>({kind,stage,level:20,hp:420,max:420,petId:kind,name:kind,...add});
const room=(a=f('arceus'),b=f('baize'),seed=3,v=48)=>startDuel([{playerId:'a',pets:[a]},{playerId:'b',pets:[b]}],seed,v);
function cast(st:DuelState,skill:SkillId,i:0|1=0){
 st.turn=i;
 return applyDuelMove(st,i,{type:'skill',skill}).find(s=>s.move===skill)!;
}
const a=f('arceus'),b=f('baize'),c=f('axolotl'),d=f('turtle');

test('第 47 版单挑、团体、自己出招和首领战的完整历史战报与改动前逐字相同',()=>{
 // 指纹来自 1b9ce3d，包含全部技能、命中、随机状态、气血和胜负。
 const old=[fight(a,b,2035,47),teamFight([a,c],[b,d],13,47),
  manualFight([a],[b],3,47,[{type:'skill',skill:'jade'},{type:'skill',skill:'quake'}],true),
  raidFight([a,c],{...b,petId:'boss',bulk:2,noElement:true},7,47)];
 assert.deepEqual(old.map(x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')),[
  '3f0b05b5a27ea411273f8dbaee4c5ec6881922a1a8fb56bbf8f99134fb12f725',
  '9ec18ddb9c72dcf73c9923d6757cbfdf8a88f78a3dd1b2dc76426349d9cfd425',
  '4fd05fe0dc1e9072916a5e35bf9730e5f958de02dd0c70780f8d9d2014c63b04',
  '9f4232fa35e368b9fd3999f95ac9f4fc120c1330840fa1032270aee47697b9b0',
 ]);
 const oldRoom=room(a,b,3,47);assert.equal(cast(oldRoom,'jade').name,'宇宙力量');assert.ok(!('plate' in oldRoom.sides[0].pets[0]));
 assert.deepEqual(skillsAt('arceus','ascend',47).map(m=>m.id),skillsAt('arceus','ascend',48).map(m=>m.id));
 assert.equal(arceusPlateSince,48);
});

test('首次万象石板按对手选择五行，预览、克制、回放色彩一致，双系仍按同系不克',()=>{
 const before=structuredClone(a),arts=artsFor('arceus');
 for(const [kind,plate,code] of [['fire','水','w'],['water','雷','t'],['tiger','土','e'],['qilin','风','a'],['qing','火','f'],['axolotl','土','e'],['feiyue','水','w']] as const){
  const st=room(a,f(kind)),me=st.sides[0].pets[0],foe=st.sides[1].pets[0];
  assert.equal(plateFor(foe,48),plate);
  const step=cast(st,'jade');
  assert.equal(me.plate,plate);assert.ok(step.note?.includes(plateName[plate]));
  assert.equal(me.armor,3);assert.equal(spiritFacts(step,a,48).plate,code);
  assert.equal(battleElementSteps(me,foe,48),1);
  assert.equal(duelBattleElement(me,foe,48),1.3);
  assert.equal(duelBattleElement(foe,me,48),['axolotl','feiyue'].includes(kind)?1:.77);
  assert.equal(me.f.kind,'arceus');assert.equal(elementOf(me.f.kind),'土');
 }
 assert.deepEqual(a,before);assert.deepEqual(artsFor('arceus'),arts);
 const trial=room(a,f('qinglong'));cast(trial,'jade');
 assert.equal(duelBattleElement(trial.sides[0].pets[0],trial.sides[1].pets[0],48),1.1);
 const shared=room(f('qilin'));assert.equal(cast(shared,'jade').note,'防御上升');assert.equal(cast(shared,'quake').name,'地鸣');
});

test('圣灵和无五行首领只加防，不耗唤醒；换下再换回、重进房间和重施均不重选或新增破障',()=>{
 for(const neutral of [f('puni'),{...b,noElement:true,petId:'boss'}]){
  const st=room(a,neutral),me=st.sides[0].pets[0];
  assert.match(cast(st,'jade').note!,/未响应/);assert.equal(me.plate,undefined);assert.equal(me.armor,3);
  assert.equal(duelBattleElement(me,st.sides[1].pets[0],48),1);
 }
 const st=startDuel([{playerId:'a',pets:[a,c]},{playerId:'b',pets:[b,f('tiger')]}],3,48);
 cast(st,'jade');
 applyDuelMove(st,1,{type:'switch',to:1});applyDuelMove(st,0,{type:'switch',to:1});
 cast(st,'swipe',1);applyDuelMove(st,0,{type:'switch',to:0});
 const copy:DuelState=JSON.parse(JSON.stringify(st)),me=copy.sides[0].pets[0],other=copy.sides[1].pets[1];
 assert.equal(me.plate,'水');assert.equal(copy.sides[0].pets[1].plate,undefined);
 assert.equal(duelBattleElement(me,other,48),.77);
 assert.equal(duelHit(copy,other,me,3).plateGuard,undefined,'换上雷系后石板不护身');
 assert.ok(cast(copy,'quake').name?.startsWith('破障·水'));
 assert.equal(me.plateReady,undefined);assert.match(cast(copy,'jade').note!,/守住水滴石板/);
 assert.equal(me.plateReady,undefined);assert.equal(room().sides[0].pets[0].plate,undefined);
});

test('破障仅强化一次原生命中，保留对方护体和图层，不无视基础防御、闪避、免伤或失手',()=>{
 for(const [stage,burst] of [['baby',1.3],['adult',1.32],['ascend',1.5]] as const){
  const st=room(f('arceus',stage)),skill=stage==='baby'?'butt':'quake';
  cast(st,'jade');
  const trial=(guard:number,insight:number,ready:boolean,def?:number)=>{
   const copy=structuredClone(st),me=copy.sides[0].pets[0],foe=copy.sides[1].pets[0];
   foe.guard=guard;foe.insight=insight;if(def)foe.def=def;
   if(!ready)delete me.plateReady;
   const result=cast(copy,skill);
   assert.equal(foe.insight,insight);assert.equal(foe.guard,guard);assert.equal(!!me.plateReady,false);
   assert.equal(result.name!.startsWith('破障·'),ready);return result.hits![0].damage;
  };
  const full=trial(2,2,true),base=trial(0,0,false);
  assert.equal(full,trial(0,0,true));assert.ok(Math.abs(full-base*burst)<=1);
  assert.ok(full>trial(2,2,false));assert.ok(full>trial(0,0,true,500));
  for(const reason of ['失手','免疫','闪避','麻痹']){
   const copy=structuredClone(st),me=copy.sides[0].pets[0],foe=copy.sides[1].pets[0];
   if(reason==='失手')copy.rng=7;if(reason==='免疫')foe.clear=1;
   if(reason==='闪避')foe.dodge=true;if(reason==='麻痹')me.stunned=true;
   const result=cast(copy,skill);assert.ok(result.stunned||result.hits?.[0].damage===0);
   assert.ok(me.plateReady);assert.ok(!result.name?.startsWith('破障·'));
  }
 }
});

test('护身仅减免被克者的重击或破妄，逐击判定，不叠加、不免疫状态、不影响白泽原有被动',()=>{
 for(const [stage,factor] of [['baby',.87],['adult',.82],['ascend',.75]] as const){
  const st=room(f('arceus',stage));cast(st,'jade');
  const strike=(mult:number,plate:boolean,atlas=false)=>{
   const copy=structuredClone(st),me=copy.sides[0].pets[0],foe=copy.sides[1].pets[0];
   if(!plate)delete me.plate;
   return duelHit(copy,foe,me,mult,{atlas});
  };
  assert.deepEqual(strike(1.799,true),strike(1.799,false),'洞悉万物仍无视五行减伤');
  for(const [power,atlas] of [[1,true],[1.8,false],[3,false]] as const){
   const h=strike(power,true,atlas);assert.ok(h.plateGuard);assert.ok(!h.weak);
   assert.ok(Math.abs(h.damage-strike(power,false,atlas).damage*factor)<=1);
   assert.equal(hitMark(h,1).side,0);assert.match(hitMark(h,1).text,/护身/);
  }
 }
 const custom=room(a,{...b,sheet:{edict:{replace:true,power:2,hits:2,status:'stun'}}});
 cast(custom,'jade');const hits=cast(custom,'edict',1).hits!;
 assert.ok(hits.every(x=>x.plateGuard));assert.equal(custom.sides[0].pets[0].stunned,true);
 const st=room();cast(st,'jade');st.sides[1].pets[0].insight=2;
 assert.ok(cast(st,'basic',1).hits![0].plateGuard);assert.equal(st.sides[1].pets[0].insight,0);
});

test('石板不绕过招式携带、技能调校和冷却；秘术不会错误消耗破障',()=>{
 const chosen=room({...a,moves:['butt','bliss','quake','pojun'],arts:['pojun']});
 assert.throws(()=>cast(chosen,'jade'),/用不了/);
 const rewrite=room({...a,sheet:{jade:{replace:true,heal:5}}});cast(rewrite,'jade');assert.equal(rewrite.sides[0].pets[0].plate,undefined);
 const altered=room({...a,sheet:{quake:{replace:true,power:3}}});cast(altered,'jade');
 assert.equal(altered.sides[0].pets[0].plateReady,undefined);assert.equal(cast(altered,'quake').name,'制裁光砾');
 const st=room({...a,skills:{jade:4,quake:3},moves:['jade','quake','bliss','pojun'],arts:['pojun']});
 const me=st.sides[0].pets[0],foe=st.sides[1].pets[0];
 assert.equal(choose(me,foe,()=>.5,48).id,'jade');cast(st,'jade');
 assert.throws(()=>cast(structuredClone(st),'jade'),/用不了/);
 assert.equal(choose(me,foe,()=>.5,48).id,'quake');cast(st,'pojun');assert.ok(me.plateReady);
 assert.equal(movesOf(me.f,48).length,4);assert.deepEqual(me.f.skills,{jade:4,quake:3});
});

test('自动、手动、团体和首领战都可重放；未出战和已定系的灵宠互不串状态',()=>{
 const auto=fight(a,b,2035,48),again=fight(a,b,2035,48,{explainMisses:true});
 for(const step of again.steps)for(const h of step.hits??[])delete h.missReason;
 assert.deepEqual(auto,again);assert.equal(auto.steps.filter(x=>x.name.startsWith('破障·')).length,1);
 assert.ok(auto.steps.some(s=>s.hits?.some(h=>h.plateGuard)));
 const manual=manualFight([a],[b],3,48,[{type:'skill',skill:'jade'},{type:'skill',skill:'quake'}],true);
 assert.equal(manual.sides[0].pets[0].plate,'水');
 const team=teamFight([a,c],[b,d],13,48);assert.deepEqual(team,manualFight([a,c],[b,d],13,48,[],true));
 assert.equal(team.sides[0].pets[0].plate,'水');assert.equal(team.sides[0].pets[1].plate,undefined);
 const raid=raidFight([a],{...b,petId:'boss',bulk:2,noElement:true},7,48);
 assert.ok(raid.steps.every(s=>!s.plate&&!s.hits?.some(h=>h.plateGuard)));
 const escort=raidFight([a],{...d,petId:'boss',bulk:2},7,48);
 assert.ok(escort.steps.some(s=>s.plate==='风'));
 assert.deepEqual(escort,raidFight([a],{...d,petId:'boss',bulk:2},7,48));
});

test('第 48 版同级默认招式各阶段均增强，对白泽有优势但仍可被击败',()=>{
 for(const stage of ['baby','adult','ascend'] as const){
  assert.ok(powerOf('arceus',stage,48)>powerOf('arceus',stage,47));
  const unit=(kind:'arceus'|'baize')=>{const max=petMaxHp(kind,stage,20);return f(kind,stage,{max,hp:max})};
  const ours=unit('arceus'),theirs=unit('baize');let wins=0;
  for(let i=0;i<200;i++){
   const flip=i%2,seed=(Math.imul(i+1,0x9e3779b1)+371)>>>0;
   const r=flip?fight(theirs,ours,seed,48):fight(ours,theirs,seed,48);
   if(r.winner===flip)wins++;
  }
  assert.ok(wins>100&&wins<200,stage+' '+wins+'/200');
 }
});

test('全系只在第 50 版的新斗法生效，土系养成、石板反制和圣灵分类不变',()=>{
 const v=arceusAllElementsSince;
 assert.equal(v,50);
 assert.equal(battleElementLabel('arceus',v-1),'土系');
 assert.equal(battleElementLabel('arceus',v),'全系');assert.equal(elementOf('arceus'),'土');
 assert.deepEqual(artsFor('arceus'),['budong','pojun','scrollMountain','scrollHold','scrollSand','scrollWave','scrollBell','stanceShatter','stanceUnbind','stanceRecoil']);
 for(const [kind,plate] of [['tiger','土'],['baize','水'],['fire','水'],['qing','火'],['qilin','风'],['water','雷']] as const){
  const st=room(a,f(kind),3,v),me=st.sides[0].pets[0],foe=st.sides[1].pets[0];
  assert.equal(duelBattleElement(me,foe,v),1.3);
  assert.equal(elementFactor('arceus',kind,v),1.1);
  assert.equal(duelBattleElement(foe,me,v),1);
  assert.equal(plateFor(foe,v),plate);
  cast(st,'jade');assert.equal(me.plate,plate);
  assert.equal(duelBattleElement(foe,me,v),.77);
  assert.equal(duelHit(st,foe,me,3).plateGuard,true);
 }
 for(const immune of [f('puni'),f('arceus'),f('baize','ascend',{noElement:true,petId:'boss'})]){
  const st=room(a,immune,3,v),me=st.sides[0].pets[0],foe=st.sides[1].pets[0];
  assert.equal(plateFor(foe,v),undefined);assert.equal(duelBattleElement(me,foe,v),1);
  cast(st,'jade');assert.equal(me.plate,undefined);assert.equal(me.armor,3);
 }
 const old=room(a,f('tiger'),3,v-1);assert.equal(duelBattleElement(old.sides[1].pets[0],old.sides[0].pets[0],v-1),.77);
});

test('两种战斗中自我再生从基础回复 30% 起，保留减伤；旧房和同名共享招式仍按原规则',()=>{
 const v=arceusAllElementsSince;
 assert.equal(moveHealShare('bliss',1,v,'arceus'),.30);
 assert.ok(Math.abs(moveHealShare('bliss',5,v,'arceus')!-.339)<1e-12);
 assert.equal(moveHealShare('bliss',1,v-1,'arceus'),.15);
 assert.equal(moveHealShare('bliss',1,v,'qilin'),.15);
 assert.match(skillsAt('arceus','ascend',v).at(-1)!.effect,/30%.*20%/);
 assert.doesNotMatch(skillsAt('arceus','ascend',v-1).at(-1)!.effect,/30%|20%/);
 for(const [version,skill,expect] of [[v-1,1,63],[v,1,126],[v,5,142]] as const){
  const st=room({...a,hp:110,skills:{bliss:skill}},b,3,version),me=st.sides[0].pets[0];
  const move=cast(st,'bliss');assert.equal(move.heal,expect);assert.equal(me.hp,110+expect);
  assert.equal(me.guard,2);assert.equal(arceusRenewalAttack(me,version),version>=v?1.2:1);
  assert.equal(me.arceusRegenTurns,version>=v?3:undefined);
  const foe=f('fire','baby',{hp:1000,max:1000}),first=fight({...a,hp:130,skills:{bliss:skill}},foe,3,version).steps.find(s=>s.by===0&&s.move==='bliss');
  assert.equal(first?.heal,expect);
  if(version>=v)assert.match(first!.note!,/攻击 \+20%/);else assert.doesNotMatch(first!.note!,/攻击/);
 }
});

test('三次实际主动出招共享加攻，不叠加，换人及未出成招不消耗，宗主换招保留控制',()=>{
 const v=arceusAllElementsSince;
 const A=f('arceus','ascend',{max:5000,hp:2500}),B=f('baize','ascend',{max:5000,hp:5000});
 const st=startDuel([{playerId:'a',pets:[A,d]},{playerId:'b',pets:[B,f('puni')]}],3,v),me=st.sides[0].pets[0];
 const newRegen=()=>{me.cd.bliss=0;cast(st,'bliss');assert.equal(me.arceusRegenTurns,3);};
 newRegen();cast(st,'butt');assert.equal(me.arceusRegenTurns,2);newRegen();
 const boosted=structuredClone(st),plain=structuredClone(st);delete plain.sides[0].pets[0].arceusRegenTurns;
 const hit1=duelHit(boosted,boosted.sides[0].pets[0],boosted.sides[1].pets[0],1);
 const hit2=duelHit(plain,plain.sides[0].pets[0],plain.sides[1].pets[0],1);
 assert.ok(hit2.damage>0&&Math.abs(hit1.damage-hit2.damage*1.2)<=1);
 me.stunned=true;cast(st,'butt');assert.equal(me.arceusRegenTurns,3);
 st.turn=0;applyDuelMove(st,0,{type:'switch',to:1});st.turn=0;applyDuelMove(st,0,{type:'switch',to:0});
 assert.equal(me.arceusRegenTurns,3);assert.equal(st.sides[0].pets[1].arceusRegenTurns,undefined);
 for(const left of [2,1,undefined]){cast(st,'butt');assert.equal(me.arceusRegenTurns,left);}
 assert.equal(arceusRenewalAttack(me,v),1);
 newRegen();st.turn=1;applyDuelMove(st,1,{type:'switch',to:1});
 assert.equal(me.arceusRegenTurns,undefined,'谱尼入场元素魂印清除回合增益');
 const edited=room({...a,sheet:{bliss:{replace:true,heal:10}}},b,3,v);
 assert.equal(cast(edited,'bliss').note,undefined);
 assert.equal(edited.sides[0].pets[0].arceusRegenTurns,undefined);
});

test('第 49 版阿尔宙斯旧战报和已开战的手动出招重建与发布前逐字一致',()=>{
 const oldMe={...a,hp:180};
 const old=[fight(oldMe,b,2035,49),teamFight([oldMe,c],[b,d],13,49),
  manualFight([oldMe],[b],3,49,[{type:'skill',skill:'bliss'},{type:'skill',skill:'jade'},{type:'skill',skill:'quake'}],true),
  raidFight([oldMe,c],{...b,petId:'boss',bulk:2,noElement:true},7,49)];
 // 第 49 版原始指纹取自 111cfd93 未修改的规则。
 assert.deepEqual(old.map(x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')),[
  'f21f437368d5a5a310fc1af6b5b3ee3fc419f1b21ee97c2f506e747b8701c8dc',
  'b60e38c99e88613e12f40b77e31422ba7cbec882d46c4499b863fd84a3cbde3f',
  'f757c6a86847d853b8fb2f05f91ce0abdcbc3c085f36df5b0191d60e037c1ae4',
  '62eb45e7cba4af9da32003356cd202a62cd96fc62cc4fcacb5fa84f9d8948be7',
 ]);
});

test('第 56 版阿尔宙斯先机不依赖配招或速度，先于双方出招且不改变先后',()=>{
 const naked={...a,moves:['butt','quake','bliss','pojun'] as SkillId[],arts:['pojun' as const]};
 const fast=f('tiger','ascend',{arts:['shenlei'],moves:['swipe','rend','storm','shenlei'],skills:{shenlei:5}});
 const st=room(naked,fast,3,56),prev=room(naked,fast,3,55);
 assert.equal(st.turn,1);assert.equal(prev.turn,st.turn);
 assert.equal(st.rng,prev.rng);assert.deepEqual(st.sides.map(s=>s.moves),[0,0]);
 const me=st.sides[0].pets[0];
 assert.equal(me.plate,'土');assert.equal(me.plateReady,true);assert.equal(me.armor,0);
 assert.equal(st.steps[0].kind,'passive');assert.equal(st.steps[0].name,'先机·五方创世碑');
 assert.equal(st.steps[0].hits,undefined);
 assert.ok(!movesOf(naked,56).some(m=>m.id==='jade'));
 assert.equal(applyDuelMove(st,1,{type:'skill',skill:'shenlei'})[0].hits![0].plateGuard,true);
 const auto=fight(naked,fast,3,56);
 assert.equal(auto.steps[0].round,0);assert.equal(auto.steps[0].plate,'土');
 assert.equal(auto.steps.find(x=>!x.passive)!.by,1);
 const manual=manualFight([naked],[fast],3,56,[]);
 assert.equal(manual.steps[0].plate,'土');assert.equal(manual.steps[1].by,1);
 const team=teamFight([naked,c],[fast,d],3,56);
 assert.deepEqual(team,manualFight([naked,c],[fast,d],3,56,[],true));
 for(const foe of [f('puni'),a,{...b,noElement:true}])assert.equal(room(a,foe,3,56).sides[0].pets[0].plate,undefined);
});

test('第 56 版万象石板攻击一次并保留加防，破障只给原本的制裁光砾',()=>{
 for(const stage of ['baby','adult','ascend'] as const){
  const st=room(f('arceus',stage),b,3,56),me=st.sides[0].pets[0];
  const stone=cast(st,'jade');
  assert.match(stone.note!,/水滴石板砸向对手/);
  assert.equal(stone.plate,'水');assert.equal(stone.hits!.length,1);assert.ok(stone.hits![0].damage>0);
  assert.equal(me.armor,3);assert.equal(me.plateReady,true);
  assert.equal(movesOf(me.f,56).find(s=>s.id==='jade')?.effect.includes('×0.85'),true);
  assert.equal(cast(room(f('arceus',stage),b,3,55),'jade').hits,undefined);
 }
 const other=cast(room(f('qilin'),b,3,56),'jade');assert.equal(other.hits,undefined);
 const mirror=room(a,a,3,56);assert.equal(mirror.steps.length,0);assert.ok(cast(mirror,'jade').hits?.length);
 const raid=raidFight([c,a],{...b,petId:'boss',bulk:2},3,56);
 assert.equal(raid.steps[0].round,0);assert.equal(raid.steps[0].pet,1);assert.equal(raid.steps[0].plate,'水');
 const neutral=raidFight([a],{...b,noElement:true,petId:'boss',bulk:2},3,56);
 assert.equal(neutral.steps.some(step=>step.round===0),false);
});
