import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/domain/tarn';
import {affinityFor,type PetKind} from '../lib/domain/pet-catalog';
import {seededRandom} from '../lib/domain/pet-battle-rules';
import {changeTarnRewards} from '../lib/domain/tarn-admin';
import {fiveRewards,initialTarnRewards,rewardPreview} from '../lib/domain/tarn-rewards';
import {mirrorZone,shutMirror,starZone,strikeBonus,zoneNames} from '../lib/domain/tarn-depths';
import {tarnPet} from '../lib/tarn-roster';
import {club} from './helpers/performance-fixture';

const at=Date.parse('2026-12-14T12:00:00Z'),neutral=()=>.4;
const pet=(kind:PetKind)=>tarnPet({id:kind,kind,source:'gift',affinity:affinityFor(25,kind),at:1,hatchedAt:2,grownAt:3,ascendedAt:4,nature:'calm'})!;
const team={lead:pet('turtle'),ally:pet('water')};
function journey(equipped=[1,2]){
 const s=T.fresh();
 s.counts.fill(15);s.equipped=equipped;return s;
}
function boss(zone:number,risks=0){
 const r=T.start(journey(),team,zone,1,neutral);
 r.wave=2;r.risks=risks;T.openWave(r);
 return r;
}

test('落羽潭 · 旧三境胜场只补空位，试炼和失败不能跳境或重置原有进度',()=>{
 const s=journey();
 s.wins=[8,2,1];s.zone=4;s.team=team;s.balance=100;
 const raw=JSON.stringify(s);
 assert.deepEqual(T.zones.map(z=>z.name),zoneNames);
 assert.deepEqual(T.profile(s).wins,[8,2,1,0,0]);assert.equal(T.total(s),11);
 assert.ok(T.unlocked(s,3));assert.ok(!T.begin(s,1,at,neutral));
 const r=T.start(s,team,4,0,neutral);assert.ok(T.advance(r,T.suggest(r),neutral));
 assert.equal(JSON.stringify(s),raw);
 s.zone=3;assert.ok(T.begin(s,1,at,neutral));assert.deepEqual(s.wins,[8,2,1,0,0]);
 s.run!.phase='quit';assert.equal(T.finish(s,neutral,at)?.gain,0);
 assert.ok(!T.unlocked(s,4));assert.equal(s.balance,90);assert.equal(s.readyAt,at+900000);
 assert.ok(!T.finish(s,neutral,at));assert.equal(T.total(s),11);
});

test('星瀑 · 星雨蓄力、初浪回羽，叠浪满势截断；第二浪不能连续回羽或补领加伤',()=>{
 const r=boss(starZone);assert.equal(r.enemyMax,1030);
 assert.equal(T.intent(r).name,'星雨');assert.equal(T.action(r,'parry'),null);
 assert.ok(T.advance(r,'slam',neutral));assert.equal(r.energy,1);
 assert.equal(T.intent(r).name,'初浪');assert.equal(T.suggest(r),'parry');
 assert.ok(T.advance(r,'parry',neutral));assert.equal(r.energy,3);
 assert.equal(T.intent(r).name,'叠浪');assert.equal(T.action(r,'parry'),null);
 const a=T.action(r,'slam')!;
 assert.ok(a.block&&a.charged);assert.equal(a.incoming,0);
 assert.equal(a.damage-T.action({...r,parried:false},'slam')!.damage,64);
 assert.ok(T.advance(r,'slam',neutral));assert.match(r.latest,/截浪/);assert.equal(strikeBonus(r),0);
 const miss=boss(starZone);
 assert.ok(T.advance(miss,'aid',neutral));assert.ok(T.advance(miss,'parry',neutral));
 assert.equal(miss.energy,2);assert.ok(T.action(miss,'slam')!.incoming>0);
 assert.ok(T.advance(miss,'slam',neutral));assert.doesNotMatch(miss.latest,/截浪/);
 assert.equal(miss.energy,0);assert.equal(strikeBonus(miss),0);
});

test('归墟 · 重击开镜只持续下一招；闭镜直伤折半，反击和持续伤害不减，协战不算落羽',()=>{
 const r=boss(mirrorZone);assert.equal(r.enemyMax,1060);assert.ok(shutMirror(r));r.energy=1;
 assert.equal(T.intent(r).name,'震潮');assert.equal(T.action(r,'parry')!.damage,26);
 assert.ok(T.advance(r,'parry',neutral));assert.ok(!shutMirror(r));assert.equal(T.intent(r).name,'回澜');
 const closed={...r,parried:false,burn:1},open=T.action(r,'slam')!,half=T.action(closed,'slam')!;
 assert.equal(open.charged,true);assert.equal(half.damage,Math.floor((open.damage-88)/2));assert.equal(half.dot,6);
 const aid=structuredClone(r);
 assert.ok(T.advance(aid,'aid',neutral));assert.equal(aid.energy,3);assert.ok(shutMirror(aid));
 assert.doesNotMatch(aid.latest,/破镜/);assert.equal(strikeBonus(aid),0);
 assert.ok(T.advance(r,'slam',neutral));assert.match(r.latest,/破镜/);assert.ok(shutMirror(r));
 const low=boss(mirrorZone);assert.ok(T.advance(low,'parry',neutral));assert.equal(low.energy,2);
 assert.ok(!shutMirror(low));assert.ok(T.advance(low,'slam',neutral));assert.doesNotMatch(low.latest,/破镜/);
});

test('两境双引潮 · 蚀月螭也按节拍反制；第九回合击破计胜，仍有余血才判负',()=>{
 for(const z of [starZone,mirrorZone]){
  const r=boss(z,2);
  assert.equal(r.enemyMax,z===starZone?1140:1165);assert.equal(T.foeOf(r).name,'蚀月螭');
  if(z===starZone)assert.ok(T.advance(r,'aid',neutral));
  assert.ok(T.advance(r,'parry',neutral));assert.equal(r.energy,3);
  assert.equal(strikeBonus(r),z===starZone?104:128);
  const last=boss(z);last.turn=9;last.energy=3;
  const hit=T.action(last,'slam')!.damage;last.enemy=hit;
  const left={...structuredClone(last),enemy:hit+1};
  assert.ok(T.advance(last,'slam',neutral));assert.equal(last.phase,'won');
  assert.ok(T.advance(left,'slam',neutral));assert.equal(left.phase,'lost');
 }
});

test('五境奖励 · 兼容三项旧表，五项保存后不准降级覆盖，边界与宗主权限同旧表',()=>{
 const {s}=club(0,4);s.accounts[2].role='admin';
 const change=(e:unknown)=>changeTarnRewards(s,s.accounts[0],e,at);
 const old={...initialTarnRewards,base:[4,12,100]};change(old);
 const full=fiveRewards(s.settings.tarnRewards);
 assert.deepEqual(full.base,[4,12,100,33,36]);assert.deepEqual(full.marks,[1,2,3,3,3]);
 assert.deepEqual(full.chance,[0,35,70,70,70]);assert.equal(rewardPreview(full,4,true,2).moons,46);
 for(const a of s.accounts.slice(1,3))assert.throws(()=>changeTarnRewards(s,a,full,at),/只有宗主/);
 for(const edit of [{base:[4,12,30,1]},{base:[4,12,30]},{marks:[1,2,3,11,1]},{chance:[0,35,70,70,101]},
   {chance:[0,35,70,-1,100]},{marks:[1,2,3,4,2.5]},{base:[4,12,30,33,10000]},{coins:1}]){
  assert.throws(()=>change({...full,...edit}));
 }
 assert.equal(s.settings.tarnRewards?.revision,1);
 change({...full,base:[4,12,100,44,55]});
 assert.throws(()=>change({...old,revision:2}),/已更新/);
 assert.throws(()=>change(full),/已更新/);assert.equal(s.settings.tarnRewards?.base[4],55);
});

test('落羽潭 · 25 级普通性格、默认配招能过两境；同阵容只点第一招失败',()=>{
 const wins=(zone:number,blind=false,risk=false,lead=team.lead)=>{
  const s=journey(risk?[1,3]:[1,2]);
  let n=0;
  for(let i=1;i<=72;i++){
   const rand=seededRandom(i),r=T.start(s,{...team,lead},zone,i%3,rand);
   while(r.phase==='fight'||r.phase==='choice'){
    if(r.phase==='choice')assert.ok(T.choose(r,risk?'tide':T.recommend(r)));
    else assert.ok(T.advance(r,blind?T.available(r)[0].id:T.suggest(r),rand));
    assert.ok(r.spent<=240);
   }
   if(r.phase==='won')n++;
  }
  return n;
 };
 const moon=wins(2),star=wins(3),mirror=wins(4);
 assert.ok(moon>star&&star>mirror&&mirror>0);
 for(const z of [3,4]){
  assert.equal(wins(z,true),0);assert.ok(wins(z,false,true)>0);
  const ordinary=wins(z,false,false,pet('fire'));
  assert.ok(ordinary>0&&ordinary<72,'焰尾灵狸与沧澜灵鲤均是普通灵蛋能出的灵宠');
 }
});
