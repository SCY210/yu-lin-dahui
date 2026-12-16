import test from 'node:test';
import assert from 'node:assert/strict';
import {lingxuBeasts,lingxuBeastTuning,lingxuEncounter} from '../lib/domain/lingxu-beasts';
import {freshRecord,lingxuRoll} from '../lib/domain/lingxu-play';
import {teamFight} from '../lib/domain/pet-team-battle';
import {petMaxHp,seededRandom,type FightStage} from '../lib/domain/pet-battle-rules';
import {petDefenseOf} from '../lib/domain/pet-defense';
import {fightLearning} from '../lib/domain/pet-skills';
import {petNatures} from '../lib/domain/pet-natures';
import {affinityFor,type PetKind,type PetRecord} from '../lib/domain/pet-catalog';
import type {DuelFighter} from '../lib/domain/pet-duel-rules';
import {coinEpoch,coinFixture} from './helpers/automatic-coins-fixture';

/** 灵墟寻宝的妖兽（docs/LINGXU.md，2026-12-16 宗主）：一只大妖或一群三只小妖，分种类、有名字，难度按地方递增。 */
test('灵墟妖兽：同一种子同一批，一只或三只不重样，名字来自这一段的图鉴，品阶跟带去的灵宠，等级和气血按地方调',()=>{
 let packs=0;
 for(let region=0;region<3;region++)for(let seed=1;seed<300;seed++){
  const mine={stage:(['baby','adult','ascend'] as const)[seed%3],level:12};
  const foes=lingxuEncounter(seed,region,mine);
  assert.deepEqual(lingxuEncounter(seed,region,mine),foes,'the same seed, the same monsters');
  assert.ok(foes.length===1||foes.length===3);if(foes.length===3)packs++;
  assert.equal(new Set(foes.map(f=>f.name)).size,foes.length,'a pack has three different monsters');
  const t=lingxuBeastTuning[region][foes.length>1?'pack':'lone'];
  for(const f of foes){
   const b=lingxuBeasts[region].find(x=>x.name===f.name);
   assert.ok(b,`${f.name} belongs to region ${region}`);assert.equal(f.kind,b.kind);
   assert.equal(f.stage,mine.stage);assert.equal(f.level,mine.level+t.levelGap);
   assert.equal(f.max,Math.round(petMaxHp(f.kind,f.stage,f.level)*t.hp));assert.equal(f.hp,f.max);
  }
 }
 assert.ok(packs>3*300*.3&&packs<3*300*.5,`packs ${packs}`);
 // every monster has its own name
 const names=lingxuBeasts.flat().map(b=>b.name);
 assert.equal(new Set(names).size,names.length);
});

test('灵墟妖兽的难度：越往深处越难，山门外大多能赢，灵墟深处约一半',()=>{
 const kinds:PetKind[]=['qing','fire','water','mink','pangolin','dragon','phoenix','qilin','tiger','turtle','kun','wolf','panda','leopard'];
 const stages:FightStage[]=['baby','adult','ascend'],natures=Object.keys(petNatures),r=seededRandom(77),n=300,rate:number[]=[];
 for(let region=0;region<3;region++){
  let wins=0;
  for(let i=0;i<n;i++){
   const kind=kinds[i%kinds.length],stage=stages[Math.floor(i/kinds.length)%3],level=3+Math.floor(r()*23),max=petMaxHp(kind,stage,level);
   const nature=natures[Math.floor(r()*natures.length)];
   const mine={petId:'me',name:'我的',kind,stage,level,hp:max,max,defense:petDefenseOf(kind,stage,level),nature,...fightLearning({id:'me',kind} as unknown as PetRecord,stage)} as DuelFighter;
   const st=teamFight([mine],lingxuEncounter(Math.floor(r()*2**32),region,{stage,level}),Math.floor(r()*2**32));
   if(st.end?.winner===0)wins++;
  }
  rate.push(wins/n);
 }
 assert.ok(rate[0]>.78,`山门外 ${rate[0]}`);assert.ok(rate[1]>.6&&rate[1]<.85,`古墓 ${rate[1]}`);assert.ok(rate[2]>.4&&rate[2]<.7,`灵墟深处 ${rate[2]}`);
 assert.ok(rate[0]>rate[1]&&rate[1]>rate[2],rate.join(' '));
});

test('落在妖兽格：真的打一场，存下双方阵容和种子能原样重播；只有最新一条留着回放数据',()=>{
 const s=coinFixture(),p=s.players[1];
 p.pets={items:[{id:'lx',kind:'fire',at:coinEpoch-86400000,source:'draw',hatchedAt:coinEpoch-86400000,grownAt:coinEpoch-3600000,affinity:affinityFor(14,'fire'),curve:3}]};
 const random=seededRandom(9);
 let rec=freshRecord(random,'d'),fights=0,packs=0;
 for(let n=0;n<1500&&fights<40;n++){
  rec={...rec,dice:50};
  const out=lingxuRoll(s,p,'member1',rec,'r'+n,coinEpoch+n,random);rec=out.rec;
  const f=out.ev.fight;if(!f)continue;
  fights++;if((f.foes?.length??1)>1)packs++;
  assert.ok(f.replay,'the newest fight carries what the page needs to play it');
  const again=teamFight([f.replay.mine],f.replay.foes,f.replay.seed,f.replay.v);
  assert.equal(again.end?.winner===0,f.won,'the page plays the same fight');
  assert.equal(f.foes?.length,f.replay.foes.length);assert.equal(f.foe.name,f.replay.foes[0].name);
  assert.match(out.ev.text,f.foes!.length>1?/一群妖兽/:/妖兽「/);
  if(f.won)assert.ok(out.ev.coins!>0);else assert.equal(out.ev.coins,undefined);
  assert.equal(rec.log[0].fight?.replay!==undefined,true);
  assert.ok(rec.log.slice(1).every(e=>!e.fight?.replay),'older entries keep only the result');
 }
 assert.ok(fights>=40&&packs>4,`fights ${fights}, packs ${packs}`);
});
