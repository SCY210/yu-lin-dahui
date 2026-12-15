import assert from 'node:assert/strict';
import test from 'node:test';
import {practiceFighter,practiceOptions,practicePet,selectionIssue} from '../lib/client/pet-practice';
import {battleRulesVersion as v,adjustSkill,artsFor,fight,moveBase,movePower,moveElement,moveHealShare,powerOf,skillLevelOf,skillsAt,type FightStage,type SkillId} from '../lib/domain/pet-battle-rules';
import {isShanhaiKind,manualGiftKind,petDrawPool,petEggOdds,petGiftKinds,petGrade,petInfo,petKunlunEggOdds,petPokeEggOdds,petRareKinds,petRarity,petShanhaiEggOdds,type PetKind} from '../lib/domain/pet-catalog';
import {applyDuelMove,duelHit,duelMovesAt,duelWaitingFor,startDuel,type DuelFighter,type DuelState,type DuelStep} from '../lib/domain/pet-duel-rules';
import {manualFight} from '../lib/domain/pet-manual-battle';
import {pearl} from '../lib/domain/pet-pearlcat';
import {scrollTrial} from '../lib/domain/pet-practice-books';
import {tarnPet} from '../lib/tarn-roster';
import {bossFighter,raidFight} from '../lib/domain/pet-raid-rules';
import {teamFight} from '../lib/domain/pet-team-battle';

const cat='pearlcat',claw='pearlCounter';
function pet(kind:PetKind=cat,stage:FightStage='ascend',moves?:SkillId[]){
 const p=practicePet(kind,stage,25,'calm');
 if(moves)p.moves=moves;
 p.skills=Object.fromEntries(p.moves.filter(id=>id!=='pearlWall').map(id=>[id,5]));
 assert.equal(selectionIssue(p),'');
 return practiceFighter(p,kind);
}
function room(a:DuelFighter|DuelFighter[]=pet('tiger'),b:DuelFighter|DuelFighter[]=pet(),seed=29,bv:number=pearl.since,raid=false){
 const pack=(p:DuelFighter|DuelFighter[])=>Array.isArray(p)?p:[p];
 const st=startDuel([{playerId:'甲',pets:pack(a)},{playerId:'乙',pets:pack(b)}],seed,bv,raid?{raid:true}:undefined);
 st.turn=0;return st;
}
const front=(st:DuelState,i:0|1=1)=>st.sides[i].pets[st.sides[i].active];
const play=(st:DuelState,skill:SkillId='storm',i:0|1=0)=>applyDuelMove(st,i,{type:'skill',skill});
const replies=(xs:DuelStep[])=>xs.filter(s=>s.move===claw);
const damage=(x:DuelStep)=>x.hits![0].damage;

test('珍珠灵猫仅宗主赠蛋，红品与 SP 稀有度分开；化形被动不挤掉四个招式位',()=>{
 assert.ok(v>=pearl.since);assert.equal(pearl.since,66);
 assert.deepEqual(petInfo(cat),{id:cat,label:'珍珠灵猫',name:'珠珠',pool:'gift',element:'水'});
 assert.equal(petGrade[cat],'红');assert.equal(petRarity[cat],'SP');
 assert.ok(manualGiftKind(cat)&&petGiftKinds.includes(cat)&&!isShanhaiKind(cat));
 assert.ok(!petDrawPool.includes(cat)&&!petRareKinds.includes(cat));
 for(const pool of [petEggOdds,petPokeEggOdds,petKunlunEggOdds,petShanhaiEggOdds])assert.ok(!pool.some(x=>x.kind===cat));
 const active=[['软垫轻拍',0],['双珠戏浪',3],['抱珠护身',4],['碎月潮',4]];
 for(const [stage,n] of [['baby',2],['adult',3],['ascend',4]] as const){
  const p=practicePet(cat,stage,25);
  assert.deepEqual(skillsAt(cat,stage).map(s=>[s.name,s.cd]),active.slice(0,n));
  assert.equal(practiceOptions(p).length,n+(stage==='baby'?0:artsFor(cat).length));
  assert.ok(!practiceOptions(p).some(s=>s.id===claw));
 }
 assert.deepEqual((['baby','adult','ascend'] as const).map(stage=>powerOf(cat,stage,pearl.since)),[.88,1.33,1.43]);
 assert.equal(powerOf(cat,'ascend',65),1);
 const f=pet();
 assert.equal(moveElement(f,'basic'),undefined);assert.equal(moveElement(f,claw),undefined);
 assert.equal(moveElement(f,'pearlTwins'),'水');assert.equal(moveElement(f,'pearlTide'),'水');
 const [basic,,,tide]=skillsAt(cat,'ascend');
 const override={replace:false,power:1.5};
 assert.equal(adjustSkill(basic,override,5,f).effect,'伤害 ×1.5，无属性普通攻击');
 assert.equal(adjustSkill(tide,override,5,f).effect,'伤害 ×1.5');
 assert.equal(moveHealShare('pearlWall',5,v,cat),undefined);
 assert.equal(skillLevelOf({skills:{pearlWall:5}},'pearlWall',v),1);
});

test('三段三次回爪，段间气血按序留档；同一主动行动、冷却和普通随机流只走一次',()=>{
 assert.equal(pearl.chance,.40);assert.equal(pearl.counter,.60);
 const st=room(),copy=structuredClone(st);
 assert.equal(st.pearlSeed,29);delete copy.pearlSeed;
 const xs=play(st),ys=play(copy);
 assert.deepEqual(xs.map(s=>s.move),['storm',claw,'storm',claw,'storm',claw]);
 assert.deepEqual(xs.map(s=>s.n),[0,1,2,3,4,5]);
 assert.deepEqual(xs.map(damage),[24,25,28,21,27,27]);
 assert.deepEqual(xs.map(s=>s.hp.flat()),[[237,225],[212,225],[212,197],[191,197],[191,170],[164,170]]);
 assert.ok(replies(xs).every(s=>s.kind==='passive'&&s.by===1&&!s.hits![0].crit&&!s.hits![0].strong&&!s.hits![0].weak));
 assert.deepEqual(xs.filter(s=>!s.by).flatMap(s=>s.hits),ys[0].hits);
 assert.equal(st.rng,copy.rng);assert.deepEqual(st.sides.map(s=>s.moves),[1,0]);
 assert.equal(front(st,0).cd.storm,3);assert.equal(st.turn,1);assert.deepEqual(front(st).cd,{});
 const resumed=JSON.parse(JSON.stringify(st));
 assert.deepEqual(play(resumed,'pearlTide',1),play(st,'pearlTide',1));
 const blocked=room(),p=front(blocked);
 Object.assign(p,{cd:{pearlWall:3},charged:true,stunned:true,weak:2,burn:2});
 assert.equal(replies(play(blocked)).length,3);assert.deepEqual([p.cd.pearlWall,p.weak,p.burn,p.stunned,p.charged],[3,2,2,true,true]);
 assert.equal(play(blocked,'basic',1)[0].kind,'skip');assert.equal(p.cd.pearlWall,2);
});

test('无伤、已倒下、未化形、旧版本和旧首领战不回爪；闪掉一段仍可按剩下两段反击',()=>{
 for(const st of [room(undefined,pet(cat,'baby')),room(undefined,pet(cat,'adult')),room(undefined,undefined,29,65),room(undefined,undefined,29,v,true)]){
  assert.equal(st.pearlSeed,undefined);assert.equal(replies(play(st)).length,0);
 }
 const avoid=room();Object.assign(front(avoid),{dodge:true,dodgeOdds:1});
 const xs=play(avoid);assert.ok(xs[0].hits![0].miss);assert.equal(replies(xs).length,2);
 const clear=room();front(clear).clear=2;assert.equal(replies(play(clear)).length,0);
 const fatal=room();front(fatal).hp=1;assert.equal(replies(play(fatal)).length,0);assert.equal(fatal.end?.winner,0);
 const low=room();front(low).hp=25;assert.deepEqual(play(low).map(s=>s.move),['storm',claw,'storm']);assert.equal(low.end?.winner,0);
 const blank=room();front(blank,0).burn=2;const dot=play(blank,'crouch');
 assert.ok(dot.some(s=>s.kind==='burn'));assert.equal(replies(dot).length,0);
 const boss=bossFighter({kind:'baize',name:'首领',level:25,hp:1e4,max:1e4,boost:1,guard:1});
 const raid=raidFight([pet()],{...boss,aoe:2},29,v,[],4);
 assert.ok(!raid.steps.some(s=>s.name==='珠影回爪'));
});

test('反杀立刻打断余段，不打替补和下一条命；反击能被闪避、护体和透明化解',()=>{
 const st=room([pet('tiger'),pet('dragon')],[pet(),pet('phoenix')]);
 front(st,0).hp=1;
 const xs=play(st);assert.deepEqual(xs.map(s=>s.move),['storm',claw]);assert.ok(xs[1].down);
 assert.equal(duelWaitingFor(st),0);
 assert.equal(applyDuelMove(st,0,{type:'switch',to:1})[0].kind,'replace');
 assert.equal(front(st,0).hp,front(st,0).f.max);assert.equal(duelWaitingFor(st),1);
 const fire=room(pet('phoenix'));front(fire,0).hp=1;
 front(fire,0).f.sheet={basic:{replace:true,power:.45,hits:3}};
 const rise=play(fire,'basic');
 assert.deepEqual(rise.map(s=>s.move),['basic',claw]);assert.ok(rise[1].rise);assert.ok(front(fire,0).hp>0);
 const dodge=room();Object.assign(front(dodge,0),{hp:1,dodge:true,dodgeOdds:1});
 const back=replies(play(dodge));assert.ok(back[0].hits![0].miss&&back[1].down);assert.equal(back.length,2);
 const guarded=room();front(guarded,0).guard=2;
 assert.ok(Math.abs(2*damage(replies(play(guarded))[0])-25)<=1);
 const transparent=room();front(transparent,0).clear=2;assert.deepEqual(replies(play(transparent)).map(damage),[0,0,0]);
});

test('反击不互触；只计主动攻击段，不把回响、镜返和顺风追击当成新一次施放',()=>{
 const both=room(pet(),pet());
 assert.deepEqual(play(both,'pearlTwins').map(s=>s.move),['pearlTwins',claw,'pearlTwins',claw]);
 const wind=room(pet('qing'));
 assert.deepEqual(play(wind,'tailwind').map(s=>s.name),['顺风','珠影回爪','顺风追击']);
 const fox=room(pet(),pet('darkfox'));
 front(fox).mirror={mark:{id:'pearlTwins',turns:2,name:'双珠戏浪'}};
 const mirror=play(fox,'pearlTwins');
 assert.ok(mirror.some(s=>s.kind==='passive'&&s.move==='ninefoldMirror'));assert.equal(replies(mirror).length,0);
 const wave=room(pet(cat,'ascend',['basic','pearlTwins','scrollWave','pearlTide']),pet());
 play(wave,'scrollWave');
 const echo=play(wave,'pearlWall',1);
 assert.ok(echo.some(s=>s.kind==='passive'&&s.move==='scrollWave'));assert.equal(replies(echo).length,0);
 const art=room(pet('qing','ascend',['basic','tailwind','pojun','wanjian']));
 const hits=play(art,'wanjian');assert.equal(replies(hits).length,3);
 assert.equal(hits.filter(s=>s.kind==='skill').flatMap(s=>s.hits).length,4);
});

test('抱珠护身只护至下一次行动；取较强减伤，不补血也不挡破障。碎月潮含半血，调校优先',()=>{
 const a=room(),b=room();
 front(a).pearlWall=true;
 const d=damage(play(a)[0]),base=damage(play(b)[0]);assert.ok(Math.abs(.75*base-d)<1);
 const guard=room(),plain=room();front(guard).guard=front(plain).guard=1;front(guard).pearlWall=true;
 assert.deepEqual(play(guard),play(plain));
 const hit=(s:DuelState)=>duelHit(s,front(s,0),front(s),3,{breakWard:true});
 const broken=room();front(broken).pearlWall=true;assert.deepEqual(hit(broken),hit(room()));
 const live=room([pet(),pet('fire')],pet('dragon'));const p=front(live,0);p.hp=100;
 play(live,'pearlWall');assert.equal(p.hp,100);assert.ok(p.pearlWall);
 play(live,'claw',1);assert.ok(p.pearlWall);
 applyDuelMove(live,0,{type:'switch',to:1});assert.equal(p.pearlWall,undefined);
 function tide(hp:number,custom=false){
  const st=room(pet(),pet('dragon')),me=front(st,0);me.hp=hp;me.f.max=200;
  if(custom)me.f.sheet={pearlTide:{replace:false,power:1.20}};
  return damage(play(st,'pearlTide')[0]);
 }
 assert.ok(tide(100)>tide(101)&&Math.abs(tide(100)-tide(101)*1.65/1.30)<1.5);
 assert.equal(tide(100,true),tide(101,true));
});

test('自动、手动和团体重放稳定；反击不是额外回合，团体首段反杀不会再结算余段',()=>{
 const a=pet('tiger'),b=pet();
 const auto=fight(a,b,29,pearl.since);
 assert.deepEqual(auto.steps.slice(0,3).map(s=>[s.by,s.move,s.round]),[[0,'rend',1],[1,claw,1],[1,'basic',1]]);
 const killed=teamFight([a],[b],99,pearl.since);
 assert.deepEqual(killed.steps.slice(-2).map(s=>[s.move,s.hp.flat()]),[['storm',[3,36]],[claw,[0,36]]]);
 assert.equal(killed.end?.winner,1);
 for(const seed of [0,29,99,176]){
  const manual=()=>manualFight([a],[b],seed,pearl.since,[{type:'skill',skill:'storm'}],true);
  assert.deepEqual(manual(),manual());assert.ok(manual().end);
  const team=()=>teamFight([b,a,pet('moon')],[pet('kun'),{...b,petId:'乙猫'},pet('dragon')],seed,pearl.since);
  assert.deepEqual(team(),team());assert.ok(team().end);
 }
 const safe={...b,hp:1e7,max:1e7};
 const limit=manualFight([safe],[{...safe,petId:'乙猫'}],29,pearl.since,[],true);
 assert.equal(limit.end?.reason,'limit');assert.ok(limit.sides.every(s=>s.moves===duelMovesAt(pearl.since)));
});

test('珍珠灵猫 V69：旧约战续打、自动、团体和演武按开局版结算；三招数值增强，逐段反击不变',()=>{
 assert.ok(v>=69);assert.equal(pearl.upgrade,69);
 const a=pet(),b=pet('dragon'),seed=29;
 for(const [bv,twins,tide,low,wall,taken,first,auto] of [
  [66,.65,1.30,1.65,25,18,[18,21],[23,25]],
  [67,.65,1.30,1.65,25,18,[18,21],[23,25]],
  [68,.65,1.30,1.65,25,18,[18,21],[23,25]],
  [69,.75,1.55,1.90,35,15,[21,25],[27,29]],
 ] as const){
  assert.equal(moveBase('pearlTwins',a,bv),twins);assert.equal(moveBase('pearlTide',a,bv),tide);
  assert.ok(Math.abs(movePower(a,'pearlTwins',bv)!-2*twins*1.16)<1e-10);
  assert.ok(Math.abs(movePower({},'pearlTwins',bv)!-2*twins)<1e-10);
  assert.deepEqual(fight(a,b,seed,bv).steps[0].hits?.map(h=>h.damage),auto);
  assert.deepEqual(teamFight([a],[b],seed,bv).steps[0].hits?.map(h=>h.damage),first);
  const input=[{type:'skill',skill:'pearlTwins'}] as const;
  for(const mode of [undefined,scrollTrial] as const){
   assert.deepEqual(manualFight([a],[b],seed,bv,[...input],true,mode).steps[0].hits?.map(h=>h.damage),first);
  }
  const st=room(a,b,seed,bv);
  assert.equal(play(st,'pearlWall')[0].note,'抱珠护身·直击减伤 '+wall+'%');
  const restore=JSON.parse(JSON.stringify(st)) as DuelState;
  assert.equal(damage(play(restore,'claw',1)[0]),taken);
  assert.deepEqual(play(room(a,b,seed,bv),'pearlTwins')[0].hits?.map(h=>h.damage),first);
  const attack=(hp:number,power?:number)=>{
   const duel=room({...a},b,seed,bv),me=front(duel,0);me.f.max=200;me.hp=hp;
   if(power!==undefined)me.f.sheet={pearlTide:{replace:false,power}};
   return damage(play(duel,'pearlTide')[0]);
  };
  assert.deepEqual([attack(101),attack(100),attack(99)],bv<69?[36,46,46]:[43,53,53]);
  assert.equal(attack(100,1.2),attack(101,1.2));
  const current=skillsAt(cat,'ascend',bv)[3];
  assert.ok(adjustSkill(current,{replace:false,cool:3},5,a,bv).effect.includes('基础 ×'+low.toFixed(2)));
  assert.deepEqual(replies(play(room(pet('tiger'),a,seed,bv))).map(damage),[25,21,27]);
 }
});

test('旧首领战和落羽潭保持珍珠灵猫原数值，不跟随 V69 斗法强化',()=>{
 const a=pet(),boss=bossFighter({kind:'baize',name:'首领',level:25,hp:1e4,max:1e4,boost:1,guard:1});
 for(const seed of [0,29,99,228]){
  assert.deepEqual(raidFight([a],boss,seed,69,[],4),raidFight([a],boss,seed,66,[],4));
 }
 const st=room(a,pet('dragon'),29,69,true);
 assert.equal(play(st,'pearlWall')[0].note,'抱珠护身·直击减伤 25%');
 assert.equal(damage(play(st,'claw',1)[0]),18);
 const record=tarnPet({id:'cat',kind:cat,source:'gift',affinity:1200,at:1,hatchedAt:2,grownAt:3,ascendedAt:4});
 assert.deepEqual(record!.moves.map(m=>[m.id,m.power]),[['basic',1],['pearlTwins',1.3],['pearlWall',0],['pearlTide',1.3]]);
});

const currentRoom=(a=pet('tiger'),b=pet(),seed=29)=>room(a,b,seed,pearl.upgrade);
const restore=(s:DuelState):DuelState=>JSON.parse(JSON.stringify(s));
test('逆潮珠、醒珠只认实装三本命，换轻拍带一本书可用；回爪独立，旧房和副本不开珠',()=>{
 const trio=pet(cat,'ascend',['pearlWall','pearlTide','pearlTwins','pojun']);
 const pair=pet(cat,'ascend',['pearlTwins','pearlTide','pojun','xuanbing']);
 assert.deepEqual(front(currentRoom()).pearls,{});
 assert.deepEqual(front(currentRoom(undefined,trio)).pearls,{});
 for(const s of [currentRoom(undefined,pair),currentRoom(undefined,pet(cat,'adult')),currentRoom(undefined,pet(cat,'baby')),
  currentRoom(undefined,{...trio,sheet:{pearlTide:{replace:true,power:1.8}}}),room(pet('tiger'),trio,29,68),room(pet('tiger'),trio,29,69,true)])
  assert.equal(front(s).pearls,undefined);
 assert.equal(replies(play(currentRoom(undefined,pair))).length,3);
});

test('逆潮珠：只看更快对手的单段直伤，护体、三势均先结算；超过部分乘三，封顶 45%，每战仅一次',()=>{
 const sample=(power=4,opts:Parameters<typeof duelHit>[4]={move:'rend'},echo=false,speed=1,guard=false,exposed=false)=>{
  const st=currentRoom(),actor=front(st,0),p=front(st);
  p.hp=p.f.max=200;actor.spd=p.spd+speed;
  if(guard)p.guard=2;if(exposed)p.stanceExposed=true;
  const h=duelHit(st,actor,p,power,opts,echo);
  return [h.damage,p.pearls?.stored];
 };
 assert.deepEqual(sample(),[90,90]);assert.deepEqual(sample(3),[90,45]);
 assert.deepEqual(sample(2.57),[90,undefined]);
 assert.deepEqual(sample(4,undefined,false,1,true),[70,undefined]);
 assert.deepEqual(sample(2.4,undefined,false,1,false,true),[90,21]);
 for(const speed of [0,-1])assert.deepEqual(sample(4,undefined,false,speed),[140,undefined]);
 assert.deepEqual(sample(4,{move:'rend',breakWard:true}),[140,undefined]);
 assert.deepEqual(sample(4,{move:'scrollWave'},true),[108,undefined]);
 assert.deepEqual(sample(4,{}),[108,undefined]);
 const st=currentRoom(),p=front(st),actor=front(st,0);
 p.hp=p.f.max=200;
 assert.equal(duelHit(st,actor,p,20,{move:'rend'}).damage,90);
 assert.ok(duelHit(st,actor,p,20,{move:'rend'}).damage>90);assert.equal(p.hp,0);
});

test('存珠不被秘术、回爪、追击或落空消耗；双珠只加给首个命中段，对方护体仍生效',()=>{
 const st=currentRoom(pet(),pet('tiger')),p=front(st,0),foe=front(st);
 p.pearls={caught:true,stored:60};
 for(const id of ['pojun',claw,undefined] as const){
  const trial=restore(st),me=front(trial,0);
  duelHit(trial,me,front(trial),1,{move:id},id===claw);assert.equal(me.pearls?.stored,60);
 }
 foe.dodge=true;foe.dodgeOdds=1;foe.guard=2;
 const miss=restore(st);
 assert.ok(play(miss,'pearlTide')[0].hits?.[0].miss);assert.equal(front(miss,0).pearls?.stored,60);
 const restored=restore(st),hit=play(restored,'pearlTwins')[0];
 assert.deepEqual(hit.hits?.map(h=>h.damage),[0,41]);
 assert.match(hit.note??'',/逆潮珠·放珠 \+60/);
 assert.deepEqual(front(restored,0).pearls,{caught:true});
 assert.deepEqual(play(st,'pearlTwins')[0],hit);
 const clean=currentRoom(pet(),pet('tiger'));front(clean).guard=2;front(clean).dodge=true;front(clean).dodgeOdds=1;
 assert.deepEqual(play(clean,'pearlTwins')[0].hits?.map(h=>h.damage),[0,11]);
});

test('醒珠：45% 含边界，抵消一次失去行动；未发作的魅惑不浪费，发作当次不抽血',()=>{
 for(const key of ['stunned','foiled','puniBlocked'] as const){
  const st=currentRoom(pet(),pet('baize')),p=front(st,0);
  p.f.max=200;p.hp=90;p[key]=true;
  const [cast]=play(st,'pearlWall');
  assert.equal(cast.kind,'skill');assert.match(cast.note??'',/抱珠护身.*醒珠/);assert.deepEqual(p.pearls,{awake:true});
  assert.ok(p.cd.pearlWall);
  st.turn=0;p[key]=true;assert.equal(play(st,'basic')[0].kind,'skip');
 }
 const safe=currentRoom(pet(),pet('feiyue'));front(safe,0).hp=113;front(safe,0).stunned=true;
 assert.equal(play(safe,'basic')[0].kind,'skip');assert.deepEqual(front(safe,0).pearls,{});
 for(const seed of [0,1]){
  const st=currentRoom(pet(),pet('feiyue'),seed),p=front(st,0);p.hp=112;p.charm=2;
  const [cast]=play(st,'basic');assert.equal(cast.kind,'skill');assert.equal(p.charm,1);assert.equal(p.hp,112);
  assert.equal(!!p.pearls?.awake,seed===0);assert.equal(!!cast.note?.includes('醒珠'),seed===0);
 }
});

test('自动、自己出招和团体均能接珠与放珠；六角锁血优先，换下重连不重置',()=>{
 const a=pet(),b=pet('baize'),rules=pearl.upgrade;
 for(const r of [fight(b,a,1,rules),teamFight([b],[a],2,rules),manualFight([a],[b],0,rules,[],true)]){
  const notes=r.steps.map(step=>step.note??'');
  assert.equal(notes.filter(x=>x.includes('挡下重击')).length,1);assert.equal(notes.filter(x=>x.includes('放珠')).length,1);
 }
 const ax=currentRoom(pet(),pet('axolotl')),victim=front(ax);
 front(ax,0).pearls={caught:true,stored:100};victim.hp=Math.ceil(victim.f.max/2)+1;
 const [first]=play(ax,'pearlTwins');assert.equal(first.clear,1);
 assert.deepEqual(first.hits?.map(h=>h.damage),[1,0]);
 const st=room([a,pet('turtle')],b,29,rules);
 const saved={awake:true,caught:true,stored:60} as const;front(st,0).pearls=saved;
 applyDuelMove(st,0,{type:'switch',to:1});const next=restore(st);next.turn=0;
 applyDuelMove(next,0,{type:'switch',to:0});assert.deepEqual(front(next,0).pearls,saved);
});
