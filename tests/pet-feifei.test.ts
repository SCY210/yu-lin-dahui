import assert from 'node:assert/strict';
import test from 'node:test';
import {practiceFighter,practicePet,practiceSkills} from '../lib/client/pet-practice';
import {
 manualGiftKind,petDrawPool,petEggOdds,petGiftKinds,petGrade,petInfo,petKinds,
 petKunlunEggOdds,petPokeEggOdds,petRaidKinds,petRareKinds,petShanhaiEggOdds,type PetKind,
} from '../lib/domain/pet-catalog';
import {
 adjustSkill,artsFor,battleRulesVersion,choose,elementsOf,fight,moveElement,movesOf,side,
 type BattleHit,type FightStage,type SkillId,
} from '../lib/domain/pet-battle-rules';
import {applyDuelMove,duelHit,startDuel,type DuelFighter} from '../lib/domain/pet-duel-rules';
import {manualFight} from '../lib/domain/pet-manual-battle';
import {raidFight,bossFighter} from '../lib/domain/pet-raid-rules';
import {teamFight} from '../lib/domain/pet-team-battle';
import {
 castFeifei,feifeiSince,finishWorry,storeWorry,worryHint,worryStatus,type FeifeiMove,
} from '../lib/domain/pet-feifei';

const kind='feifei',v=feifeiSince;
const fighter=(species:PetKind=kind,stage:FightStage='ascend',id:string=species)=>
 practiceFighter(practicePet(species,stage,20),id);
const duel=(a:DuelFighter=fighter(),b:DuelFighter=fighter('tiger'))=>
 startDuel([{playerId:'a',pets:[a,fighter('water')]},{playerId:'b',pets:[b]}],1,v);
const use=(st:ReturnType<typeof duel>,skill:SkillId)=>applyDuelMove(st,st.turn,{type:'skill',skill})[0];

test('忘忧朏朏仅宗主可赠予，不在免费、扶持、首领或四种商店蛋池中',()=>{
 assert.deepEqual(petInfo(kind),{id:kind,label:'忘忧朏朏',name:'朏朏',element:'水风',pool:'gift'});
 assert.equal(petGrade[kind],'金');
 assert.equal(petKinds.filter(k=>k===kind).length,1);
 assert.ok(manualGiftKind(kind)&&petGiftKinds.includes(kind));
 for(const pool of [petDrawPool,petRareKinds,petRaidKinds])assert.ok(!pool.includes(kind));
 for(const pool of [petEggOdds,petKunlunEggOdds,petPokeEggOdds,petShanhaiEggOdds])assert.ok(!pool.some(o=>o.kind===kind));
});

test('逐阶解锁两到四招，普通攻击无属性，水、风、通用秘术可学',()=>{
 assert.ok(battleRulesVersion>=v);
 assert.deepEqual(elementsOf(kind),['水','风']);
 assert.deepEqual(artsFor(kind),['xuanbing','wanjian','pojun','scrollMountain','scrollHold','scrollJade','scrollWave','scrollGoose','scrollBell','stanceCut','stancePierce','stanceUnbind','stanceMirror','stanceBreath']);
 for(const [stage,n] of [['baby',2],['adult',3],['ascend',4]] as const){
  const f=fighter(kind,stage),skills=practiceSkills(practicePet(kind,stage,20));
  assert.deepEqual(skills.map(s=>s.name),['踏雪','藏忧','解忧','一梦无忧'].slice(0,n));
  assert.deepEqual(skills.map(s=>moveElement(f,s.id,v)),[undefined,'水','水','风'].slice(0,n));
  assert.equal(side(f,v).worry?.open,stage==='ascend');
  assert.equal(side(f,v-1).worry,undefined);
 }
 const noVeil:DuelFighter={...fighter(),arts:['pojun'],moves:['ffStep','ffEase','ffDream','pojun']};
 assert.equal(side(noVeil,v).worry?.open,false);
 assert.equal(side({...fighter(),sheet:{ffVeil:{replace:true,power:1}}},v).worry?.open,false);
 assert.equal(side(fighter('baize'),v).worry,undefined);
});

test('寄忧按实际直伤逐段折半并向下取整。破障、单点伤害和超出上限的伤害不减',()=>{
 const p=side({...fighter(),max:100,hp:100},v);
 assert.equal(storeWorry(p,32,true),32);
 assert.equal(storeWorry(p,1),1);
 assert.equal(storeWorry(p,17),9);
 assert.equal(storeWorry(p,93),83);
 assert.equal(storeWorry(p,82),82);
 assert.equal(worryStatus(p),'尾护 · 忧值 18/18');
 const step={note:'三连击'};finishWorry(p,0,step);
 assert.match(step.note,/三连击，尾护收下 18/);
 assert.equal(worryStatus(p),'忧值 18/18');
 assert.equal(storeWorry(p,18),18);
});

test('忧值在补血和追击之间只能花一次，免疫或失手不消耗，不重复吃自定义回血',()=>{
 const p=side({...fighter(),hp:40,max:100},v),other=side(fighter('turtle'),v);
 function cast(id:FeifeiMove,hit:BattleHit={damage:9}){
  let power=0;
  const step:{note?:string;heal?:number}={},hits:BattleHit[]=[];
  castFeifei(p,id,1,step,hits,k=>{power=k;return hit});
  assert.deepEqual(hits,[hit]);
  return {...step,power};
 }
 p.worry={open:false,saved:18};p.burn=2;p.burnBy='coil';
 assert.match(worryHint(p,other,'ffEase'),/可回复 24/);
 assert.match(worryHint(p,other,'ffDream'),/增伤 54%/);
 assert.equal(cast('ffEase',{damage:0,miss:true}).heal,undefined);
 cast('ffDream',{damage:0,immune:true});cast('ffVeil',{damage:0,miss:true});
 assert.equal(p.burn,2);assert.deepEqual(p.worry,{open:false,saved:18});
 assert.equal(cast('ffEase').heal,24);
 assert.equal(p.hp,64);assert.equal(p.burn,0);assert.equal(p.burnBy,undefined);
 assert.equal(cast('ffDream').power,1);
 cast('ffVeil');storeWorry(p,54);cast('ffVeil');
 assert.deepEqual(p.worry,{open:true,saved:18});
 assert.equal(cast('ffDream').power,1.54);
 assert.equal(p.worry.saved,0);p.worry.saved=18;
 assert.ok(Math.abs(cast('ffStep').power-1.36)<1e-10);
 p.hp=99;assert.equal(cast('ffEase').heal,1);
 p.hp=31;p.f.sheet={ffEase:{replace:false,heal:10}};p.worry.saved=14;
 assert.equal(cast('ffEase').heal,undefined);assert.equal(p.hp,31);
});

test('约战三击共用尾护。换宠不刷新，辅助招和落空可骗掉尾护，跳过回合则保留',()=>{
 const st=duel(),me=st.sides[0].pets[0];
 assert.equal(st.turn,0);use(st,'ffStep');
 const combo=use(st,'storm'),saved=me.worry!.saved;
 assert.equal(combo.hits?.length,3);assert.ok(saved>0&&saved<=Math.floor(.18*me.f.max));
 assert.equal(me.worry?.open,false);assert.match(combo.note!,/尾护收下/);
 applyDuelMove(st,0,{type:'switch',to:1});use(st,'swipe');applyDuelMove(st,0,{type:'switch',to:0});
 assert.deepEqual(me.worry,{open:false,saved});
 use(st,'swipe');assert.equal(me.worry?.saved,saved);
 for(const mode of ['辅助','落空','跳过']){
  const state=duel(),a=state.sides[0].pets[0],b=state.sides[1].pets[0];
  use(state,'ffStep');
  if(mode==='落空'){a.dodge=true;a.dodgeOdds=1}
  if(mode==='跳过')b.stunned=true;
  const step=use(state,mode==='辅助'?'crouch':'swipe');
  assert.equal(a.worry?.open,mode==='跳过');assert.equal(a.worry?.saved,0);
  if(mode!=='跳过')assert.match(step.note!,/尾护散去/);
 }
});

test('数值调校保留招式机制，整招替换不继承机制，演武回响不额外消耗尾护',()=>{
 const f=fighter(),moves=movesOf(f,v);
 for(const [id,note] of [['ffVeil','尾护'],['ffEase','解除灼烧'],['ffDream','54%'],['ffStep','36%']] as const){
  const m=moves.find(s=>s.id===id)!;
  const text=adjustSkill(m,{replace:false,power:1.75},3,f,v).effect;
  assert.ok(text.includes(note)&&text.includes('×1.75'));
  assert.ok(!adjustSkill(m,{replace:true,power:1},3,f,v).effect.includes(note));
 }
 const m=moves.find(s=>s.id==='ffEase')!;
 const changed=adjustSkill(m,{replace:false,heal:7},1,f,v).effect;
 assert.match(changed,/7%/);assert.doesNotMatch(changed,/6%|等量化为气血/);
 const st=duel(),a=st.sides[0].pets[0],b=st.sides[1].pets[0];
 assert.ok(duelHit(st,b,a,1,{},true).damage>0);
 assert.deepEqual(a.worry,{open:true,saved:0});
});

test('自动选招会保命和反打。秘术保留忧值，解忧对灼烧和中毒都生效',()=>{
 const a=side(fighter(),v),b=side(fighter('water'),v);
 a.worry={open:false,saved:11};a.hp=a.f.max;
 assert.equal(choose(a,b,()=>.5,v).id,'ffDream');
 a.hp=Math.round(a.f.max*.33);
 assert.equal(choose(a,b,()=>.5,v).id,'ffEase');
 const f:DuelFighter={...fighter(),arts:['pojun'],moves:['ffVeil','ffEase','ffDream','pojun']};
 assert.ok(movesOf(f,v).some(m=>m.id==='pojun'));
 const st=duel(f),p=st.sides[0].pets[0];
 p.worry!.saved=13;use(st,'pojun');assert.equal(p.worry?.saved,13);
 for(const cause of ['spark','coil'] as const){
  const s=duel(),me=s.sides[0].pets[0];me.hp=96;me.worry!.saved=12;me.burn=3;me.burnBy=cause;
  const step=use(s,'ffEase');
  assert.equal(step.heal,Math.round(me.f.max*.06)+12);
  assert.equal(me.burn,0);assert.equal(me.worry?.saved,0);
  assert.ok(!s.steps.some(x=>x.kind==='burn'));
 }
});

test('自动、手动、团体和首领群攻可重放，双方和多只朏朏分别算忧值，旧宠战报未变',()=>{
 const f=fighter(),other=fighter('tiger'),pet=fighter(kind,'ascend','f2');
 const single=()=>fight(f,other,103,v);
 assert.deepEqual(single(),single());assert.ok(single().steps.some(x=>x.note?.includes('尾护')));
 const manual=()=>manualFight([f],[other],1,v,[{type:'skill',skill:'ffStep'}],true);
 assert.deepEqual(manual(),manual());assert.equal(manual().steps[0].move,'ffStep');
 const team=()=>teamFight([f,other],[pet,fighter('water')],5,v);
 assert.ok(team().end);assert.deepEqual(team(),team());
 const boss=bossFighter({kind:'baize',level:25,name:'首领',max:10000,hp:10000,boost:3,guard:2});
 const raid=()=>raidFight([f,pet],{...boss,aoe:1},3,v);
 assert.deepEqual(raid(),raid());
 const first=raid().steps.find(x=>x.kind==='aoe')!;
 assert.deepEqual(first.targets,[0,1]);assert.equal(first.note?.match(/尾护/g)?.length,2);
 for(const k of ['baize','feiyue','arceus','turtle'] as const){
  assert.deepEqual(fight(fighter(k),other,39,v),fight(fighter(k),other,39,v-1));
 }
});
