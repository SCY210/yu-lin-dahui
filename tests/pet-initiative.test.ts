import {test} from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {chargeMultiplier,fight,isArt,petDefense,petMaxHp,puniPassivesAt,pvpInitiativeRoll,side,skillsAt,type SkillId} from '../lib/domain/pet-battle-rules';
import {applyDuelMove,duelWaitingFor,readySkills,startDuel,type DuelFighter} from '../lib/domain/pet-duel-rules';
import {manualFight} from '../lib/domain/pet-manual-battle';
import {teamFight} from '../lib/domain/pet-team-battle';
import {bossFighter,raidFight} from '../lib/domain/pet-raid-rules';
import {pvpInitiativeSince,speedUnits} from '../lib/domain/pet-initiative';

const v=pvpInitiativeSince,old=v-1;
const pet=(kind:DuelFighter['kind'],over:Partial<DuelFighter>={}):DuelFighter=>{
 const max=petMaxHp(kind,'ascend',20);
 return {kind,stage:'ascend',level:20,hp:max,max,name:kind,petId:kind,...over};
};
const team=(a:DuelFighter[],b:DuelFighter[])=>[{playerId:'attacker',pets:a},{playerId:'defender',pets:b}] as const;
const start=(a:DuelFighter[],b:DuelFighter[],seed:number,bv=v)=>
 startDuel([...team(a,b)],seed,bv);
const firstAuto=(a:DuelFighter,b:DuelFighter,seed:number,bv=v)=>fight(a,b,seed,bv).steps.find(s=>!s.passive&&s.burn===undefined)!.by;
const gap=(a:DuelFighter,b:DuelFighter)=>speedUnits(side(a,v).spd)-speedUnits(side(b,v).spd);

test('V51 快的首发必先：自动单挑、房间、团体和自己出招统一；护体仍生效，抢先文案只从新版本移除',()=>{
 const slow=pet('water',{moves:['veil','basic','surge','nourish']}),fast=pet('tiger');
 assert.ok(gap(fast,slow)>0);
 assert.match(skillsAt('water','ascend',old).find(s=>s.id==='veil')!.effect,/抢先/);
 assert.equal(skillsAt('water','ascend',v).find(s=>s.id==='veil')!.effect,'到下一招前受伤减半');
 let oldOverrides=0;
 for(let seed=1;seed<=32;seed++){
  assert.equal(firstAuto(slow,fast,seed),1);assert.equal(firstAuto(fast,slow,seed),0);
  oldOverrides+=Number(firstAuto(slow,fast,seed,old)===0);
  assert.equal(start([slow],[fast],seed).turn,1);
 }
 assert.ok(oldOverrides>0);
 const st=start([slow],[fast],2),first=readySkills(st,1)[0].id;
 applyDuelMove(st,1,{type:'skill',skill:first});
 applyDuelMove(st,0,{type:'skill',skill:'veil'});
 assert.equal(st.sides[0].pets[0].guard,1);
 const t=teamFight([slow,pet('panda')],[fast,pet('duck')],9,v);
 const replay=manualFight([slow,pet('panda')],[fast,pet('duck')],9,v,[],true);
 assert.equal(t.steps.find(s=>s.kind==='skill')!.by,1);
 assert.deepEqual(t,replay);
});
test('V51 同速按保存的种子一次公平抽，自动/手动重算一致；换边不偏向挑战方，也不消耗伤害随机数',()=>{
 const a=pet('wolf'),b=pet('dijiang');
 assert.equal(gap(a,b),0);
 const winners=[0,0];
 for(let i=1;i<=200;i++){
  const seed=Math.imul(i,0x9e3779b9)>>>0,w=pvpInitiativeRoll(seed)()<.5?0:1;
  const st=start([a],[b],seed);
  winners[w]++;
  assert.equal(st.turn,w);assert.equal(st.rng,seed);
  assert.equal(start([b],[a],seed).turn,w);
  assert.equal(firstAuto(a,b,seed),w);
  assert.equal(manualFight([a],[b],seed,v,[],true).steps.find(s=>s.kind==='skill')!.by,w);
 }
 assert.ok(winners.every(x=>x>=75&&x<=125),winners.join(','));
 assert.equal(start([a],[b],1,old).turn,1);
});
test('V51 主动换宠和击倒后补位不会重排；谱尼永恒不再翻回合，其他魂印仍存在',()=>{
 const fast=pet('tiger',{hp:10000,max:10000}),slow=pet('turtle',{hp:10000,max:10000});
 const st=start([fast,pet('panda')],[slow,pet('qing')],5);
 applyDuelMove(st,0,{type:'switch',to:1});assert.equal(st.turn,1);
 applyDuelMove(st,1,{type:'switch',to:1});assert.equal(st.turn,0);
 assert.ok(gap(pet('qing'),pet('panda'))>0);
 applyDuelMove(st,0,{type:'skill',skill:'slam'});assert.equal(st.turn,1);
 const forced=start([pet('tiger',{boost:1000})],[pet('turtle',{hp:1}),pet('qing')],5);
 applyDuelMove(forced,0,{type:'skill',skill:'swipe'});
 assert.equal(forced.replace,1);
 const before=forced.sides[1].moves;
 applyDuelMove(forced,1,{type:'switch',to:1});
 assert.equal(forced.sides[1].moves,before);assert.equal(duelWaitingFor(forced),1);
 applyDuelMove(forced,1,{type:'skill',skill:'basic'});assert.equal(forced.turn,0);
 const a=pet('puni',{hp:10000,max:10000,nature:'calm'}),b=pet('puni',{hp:8000,max:10000,nature:'swift',petId:'fast'});
 assert.ok(gap(b,a)>0);
 const current=start([a],[b],4),past=start([a],[b],4,old);
 assert.equal(past.turn,0);assert.equal(current.turn,1);
 const steps=[
  ...applyDuelMove(current,1,{type:'skill',skill:'basic'}),
  ...applyDuelMove(current,0,{type:'skill',skill:'basic'}),
 ];
 assert.equal(current.turn,1);assert.equal(steps.some(s=>s.move==='seal_eternal'),false);
 assert.ok(steps.some(s=>s.kind==='passive'));
 const r=fight(a,b,4,v);
 const bodies=r.steps.filter(s=>!s.passive&&s.burn===undefined);
 for(let i=0;i<bodies.length;i++)assert.equal(bodies[i].by,i%2===0?1:0);
 assert.ok(!r.steps.some(s=>s.move==='seal_eternal'));
 assert.match(puniPassivesAt(v).find(s=>s.id==='seal_eternal')!.effect,/不再改变/);
 assert.match(puniPassivesAt(old).find(s=>s.id==='seal_eternal')!.effect,/优先行动/);
});

test('V51 首领和护法战仍按旧版速度与随机数；同速的首领身边有高速护法也不改输出',()=>{
 const a=pet('puni'),ally=pet('water'),boss=bossFighter({kind:'water',name:'水首领',level:20,hp:5000,max:5000,boost:1,guard:3});
 for(const seed of [1,2,42,115]){
  const escort=pet('tiger',{hp:1600,max:1600,petId:'escort'});
  const aoe={...boss,aoe:2};
  for(const roster of [[a,ally],[ally,a]])assert.deepEqual(raidFight(roster,aoe,seed,v,[escort]),raidFight(roster,aoe,seed,old,[escort]));
 }
});

// Frozen directly from release main 60bbd08 (before the V51 rules and mobility change).
test('V50 自动、团体、手动战报与首领逐字重放；新首领仍是旧速度和结算',()=>{
 const full=(kind:DuelFighter['kind'],moves:SkillId[])=>{
  const stage='ascend' as const,level=20,max=petMaxHp(kind,stage,level);
  return {kind,stage,level,max,hp:max,defense:petDefense(kind,stage,level),name:kind,petId:kind,moves,arts:moves.filter(isArt),skills:Object.fromEntries(moves.map(x=>[x,5]))};
 };
 const tiger=full('tiger',['crouch','storm','shenlei','pojun']),baize=full('baize',['siphon','edict','sanmei','pojun']);
 const arceus=full('arceus',['jade','quake','bliss','pojun']),fox=full('feiyue',['soar','lull','tide','pojun']);
 const turtle=full('turtle',['shell','coil','mountain','pojun']),puni=full('puni',['roar','regen','thunder','pojun']);
 const boss=bossFighter({kind:'water',name:'水首领',level:20,hp:5000,max:5000,boost:1,guard:3});
 const sums=Array.from({length:5},()=>createHash('sha256'));
 for(const seed of [1,2,42,115]){
  const escorts=[{...arceus,petId:'escort'}];
  const outputs=[fight(tiger,baize,seed,50),teamFight([tiger,fox],[turtle,baize],seed,50),
   manualFight([tiger,fox],[turtle,baize],seed,50,[{type:'skill',skill:'crouch'}],true),
   raidFight([puni,tiger],boss,seed,50,escorts),raidFight([tiger,puni],{...boss,aoe:2},seed,v,escorts)];
  outputs.forEach((value,i)=>sums[i].update(JSON.stringify(value)));
 }
 assert.deepEqual(sums.map(x=>x.digest('hex')),[
  '152c3b747aa57db8c083845484753dedf5e6333e0940719e15ed6b6b28b4084e',
  'bfbaf47b1af7ab031e08f62d6f8951742ed56447795b376eb91ead5ac41395bb',
  '09e731010d9311361a8a697f3a87559aa307b27f0c509d9859b6730ef1d6cac3',
  '0e03b97679ec7b875a70d7bbc811322488076d398a4279a9542a490cc3d03132',
  '3761c4b2fdcf6af1d4e356de9b6f52ee958f265408270d4404f9d17d9c9a6b70',
 ]);
});

test('新白虎与白泽同速，不改虎踞、不改白泽图、旧房和首领仍用旧速度',()=>{
 const tiger=pet('tiger'),white=pet('baize');
 for(const stage of ['baby','adult','ascend'] as const){
  assert.equal(speedUnits(side({...tiger,stage},old).spd),108000);
  assert.equal(speedUnits(side({...tiger,stage},v).spd),103000);
  assert.equal(speedUnits(side({...tiger,stage},v,{raid:true}).spd),108000);
 }
 assert.equal(gap(tiger,white),0);
 assert.equal(speedUnits(side({...tiger,nature:'swift'},v).spd),113300);
 for(const seed of [0,1]){
  const expected=seed===0?0:1;
  assert.equal(start([tiger],[white],seed,old).turn,0);
  assert.equal(start([tiger],[white],seed,v).turn,expected);
  assert.equal(firstAuto(tiger,white,seed,v),expected);
 }
 assert.equal(chargeMultiplier('tiger',v),1.6);
 assert.equal(side(white,v).insight,1);
 assert.match(skillsAt('baize','ascend',v).find(s=>s.id==='siphon')!.effect,/60%/);
});
