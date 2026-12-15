import assert from 'node:assert/strict';
import test from 'node:test';
import {battleRulesVersion as bv,seededRandom} from '../lib/domain/pet-battle-rules';
import {startDuel,duelHit} from '../lib/domain/pet-duel-rules';
import {bossFighter,raidFight,raidProject,raidTimeline,timelineOf,type RaidFighter,type RaidBossFighter,type RaidStep} from '../lib/domain/pet-raid-rules';

const cat=(opts:Partial<RaidFighter>={}):RaidFighter=>({kind:'pearlcat',stage:'ascend',level:25,hp:200,max:200,name:'珍珠灵猫',petId:'cat',...opts});
const boss=(x:Partial<RaidBossFighter>={}):RaidBossFighter=>({...bossFighter({kind:'tiger',level:25,max:50000,hp:50000,boost:.6,guard:1,name:'测试'}),...x});
const claws=(s:RaidStep)=>s.move==='pearlCounter';
const first=(s:RaidStep)=>s.round===1;
const damage=(s:RaidStep)=>s.hits?.map(h=>h.damage);
const skills=(steps:RaidStep[])=>steps.filter(s=>s.by===0&&s.kind==='skill');
const pair=()=>cat({moves:['basic','pearlTwins','pearlTide','pojun'],arts:['pojun']});

test('新版首领战三种形态各自增伤 30%，和已有加成、潮汐相乘；仅化形有被动',()=>{
 for(const stage of ['baby','adult','ascend'] as const){
  const p=cat({stage,boost:2}),b=boss({mech:{kind:'fengxi',tide:'水',tideMult:1.5}});
  const expected=raidFight([{...p,boost:2*1.3}],b,5,bv,[],4);
  const current=raidFight([p],b,5);
  assert.deepEqual(skills(current.steps).filter(first).map(damage),skills(expected.steps).filter(first).map(damage));
  assert.equal(current.steps.some(claws),stage==='ascend');assert.equal(p.boost,2);
 }
 const mates=[cat(),cat({kind:'water',petId:'fish'})],b=boss({aoe:1,boost:.2});
 const replay=(version:number)=>raidFight(mates,b,5,bv,[],version).steps;
 const peer=(s:RaidStep)=>s.by===0&&s.pet===1;
 assert.deepEqual(replay(5).filter(peer).map(damage),replay(4).filter(peer).map(damage));
 assert.deepEqual(raidFight([mates[1]],b,8),raidFight([mates[1]],b,8,bv,[],4));
});

test('雷霆虎魄逐段反击：不占行动、不转冷却、不扰乱下一段和后续选招，回爪 ×0.60 也增伤 30%',()=>{
 const p=cat(),b=boss(),steps=raidFight([p],b,5).steps,old=raidFight([p],b,5,bv,[],4).steps;
 assert.deepEqual(steps.filter(first).map(s=>s.move),['storm','pearlCounter','storm','pearlCounter','storm','pearlTide']);
 assert.deepEqual(steps.filter(first).map(damage),[[19],[28],[12],[30],[16],[62]]);
 assert.deepEqual(skills(steps).map(s=>[s.round,s.move]),skills(old).map(s=>[s.round,s.move]));
 const received=(xs:RaidStep[])=>xs.filter(s=>s.by===1).flatMap(s=>s.hits??[]);
 assert.deepEqual(received(steps),received(old));
 // 以独立的固定随机流、正常 duelHit 的 1.30 倍初始攻击作对照，避免只检查文案/概率。
 const st=startDuel([{playerId:'cat',pets:[{...p,boost:1.30}]},{playerId:'boss',pets:[b]}],5,bv,{raid:true});
 const key=5^0x51ed270b^0x85ebca6b^0xc2b2ae35^0x8ea4ad51^0x9e3779b1^0x9216d5d9;
 const replies=steps.filter(first).filter(claws);
 for(let i=0;i<3;i++){
  const claw=seededRandom((key^Math.imul(i,0x7f4a7c15))>>>0);
  assert.equal(claw()<.4,i<2);
  if(i<2)assert.deepEqual(replies[i].hits,[duelHit(st,st.sides[0].pets[0],st.sides[1].pets[0],.60,{move:'pearlCounter',claw},true)]);
 }
});

test('回爪反杀打断剩余段，护法反杀不扣主将；空招、致死、反伤和怒极天倾不回爪',()=>{
 const cut=raidFight([cat()],boss({hp:10}),5);
 assert.deepEqual(cut.steps.map(s=>s.move),['storm','pearlCounter']);assert.equal(cut.damage,10);
 assert.ok(cut.steps[1].bossDown);assert.ok(cut.won);
 const e=boss({hp:10}),b=boss({aoe:1}),guard=raidFight([cat({hp:500,max:500})],b,5,bv,[e]);
 const f=guard.steps.find(s=>s.foeDown===1)!;assert.ok(claws(f));assert.equal(f.target,1);
 const line=raidTimeline(guard.steps,0,b.hp,[e.hp]);
 assert.deepEqual(line.events[f.n].esc,[10]);assert.equal(line.events[f.n].delta,0);
 assert.ok(!guard.steps.slice(f.n+1).some(s=>s.foe===1));
 assert.deepEqual(raidFight([cat({hp:1})],boss(),5).steps.map(s=>s.move),['storm']);
 const blank=raidFight([cat()],b,7).steps;assert.equal(blank[0].hits![0].damage,0);assert.ok(!claws(blank[1]));
 const spear=raidFight([cat()],boss({mech:{kind:'zaochi',phase:'spear',spearCounter:.5},rounds:1}),5);
 for(const name of ['挺矛反击','怒极天倾']){
  const hits=spear.steps.filter(s=>s.name===name);assert.ok(hits.length>0);
  assert.ok(hits.every(s=>spear.steps[s.n+1]?.move!=='pearlCounter'));
 }
});

test('群攻先同时结算再按阵位回爪。逆潮珠独立存放，大风不漏记打乱，首领倒地后停手',()=>{
 const team=[cat(),cat({name:'珠二',petId:'b'}),cat({name:'珠三',petId:'c'})];
 const b=boss({boost:4,aoe:1,mech:{kind:'dafeng'},rounds:1});
 const xs=raidFight(team,b,5).steps;
 assert.deepEqual(damage(xs[0]),[90,90,90]);assert.deepEqual(xs[0].hp.team,[110,110,110]);
 assert.match(xs[0].note!,/存入 90.*存入 36.*存入 90.*打乱/);
 assert.deepEqual(xs[0].hits!.map(h=>h.pearlStored),[90,36,90]);
 assert.deepEqual(xs.slice(1,4).map(s=>[s.move,s.pet,s.hits![0].damage]),[['pearlCounter',0,28],['pearlCounter',1,25],['pearlCounter',2,39]]);
 assert.deepEqual(xs.slice(4,7).map(s=>s.note),['逆潮珠·放珠 +90','逆潮珠·放珠 +36','逆潮珠·放珠 +90']);
 const cut=raidFight(team,{...b,hp:1},5);assert.deepEqual(cut.steps.map(s=>s.move),['aoe','pearlCounter']);
 assert.deepEqual(cut.steps[0].targets,[0,1,2]);assert.equal(cut.damage,1);
 const mixed=raidFight(team,boss({aoe:1}),3).steps.filter(first).filter(claws);
 assert.ok(mixed.length&&mixed.length<3);
});

test('逆潮珠不能重复挡，首领留 1 血只花实伤额度；非三本命仍能回爪但不能开珠',()=>{
 const b=boss({boost:6}),xs=raidFight([cat()],b,5).steps;
 assert.deepEqual(xs.filter(first).filter(s=>s.by===1).flatMap(s=>damage(s)),[90,109,0]);
 assert.equal(xs.filter(s=>s.note?.includes('挡下重击')).length,1);assert.equal(xs.filter(first).filter(claws).length,2);
 for(const p of [pair(),cat({sheet:{pearlTide:{replace:true,power:1}}})]){
  const rounds=raidFight([p],boss({boost:4,aoe:1}),5).steps;
  assert.ok(rounds.some(claws));assert.ok(!rounds.some(s=>s.note?.includes('逆潮珠')));
  assert.ok(rounds[0].hits![0].damage>90);
 }
});

test('醒珠只在残血即将丢行动时发动一次，包括修蛇缠绕；少带一招不解控',()=>{
 const ice=boss({sheet:{swipe:{replace:true,power:.1,status:'ice'}}});
 const xs=raidFight([cat({hp:90})],ice,10).steps;
 assert.equal(xs.filter(s=>s.note?.includes('醒珠')).length,1);
 assert.ok(xs.some(s=>s.kind==='skip'&&s.note?.includes('冰封')));
 assert.ok(!raidFight([{...pair(),hp:90}],ice,10).steps.some(s=>s.note?.includes('醒珠')));
 const bind=boss({mech:{kind:'xiushe',bindEvery:1,bindRescue:5},boost:.1});
 const bound=raidFight([cat({hp:90}),cat({hp:85,petId:'b'})],bind,3).steps;
 assert.deepEqual(bound.filter(s=>s.name==='醒珠').map(s=>s.pet),[1,0]);
 assert.ok(bound.some(s=>s.kind==='skip'&&s.note?.includes('被缠住')));
});

test('同一战报编号按版本和跳过时间隔离：旧版无加成和被动，实时血量、回放、跳过一致',()=>{
 const f={id:'pearl-replay',playerId:'p1',at:10,seed:5,bv,team:[cat()],boss:boss(),done:0};
 const old=timelineOf({...f,v:4}),live=timelineOf({...f,v:5}),skip=timelineOf({...f,v:5,skip:2000});
 assert.deepEqual(timelineOf(f),old);assert.ok(!old.steps.some(claws));assert.ok(live.steps.some(claws));
 assert.deepEqual(old.steps,raidFight(f.team,f.boss,f.seed,bv,[],4).steps);
 assert.deepEqual(skip.steps,live.steps);assert.ok(skip.events.every(e=>e.t<=2000));
 for(const line of [live,skip]){
  const o={...f,v:5,...(line===skip?{skip:2000}:{})};
  assert.equal(raidProject(f.boss.hp,f.boss.max,[o],line.end).hp,line.steps.at(-1)!.hp.boss);
 }
});
