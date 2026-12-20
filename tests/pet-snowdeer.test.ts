import assert from 'node:assert/strict';
import test from 'node:test';
import {practiceFighter,practicePet} from '../lib/client/pet-practice';
import {petInfo,petKinds,sameElement,type PetKind} from '../lib/domain/pet-catalog';
import {artsFor,elementsOf,elementSteps,fight,moveElement,plateFor,snowElementSince,strikeSteps,movePower,movesOf,petArts,side,skillsAt,type BattleHit,type FightStage,type Side,type SkillId} from '../lib/domain/pet-battle-rules';
import {applyDuelMove,startDuel} from '../lib/domain/pet-duel-rules';
import {battleRulesVersion as v} from '../lib/domain/pet-battle-rules';
import {castSnow,isSnowMove,snow,snowChoice,snowHint,snowStatus,type SnowMove} from '../lib/domain/pet-snowdeer';

// 极夜驯鹿（2026-12-19 宗主）：独有的「雪」属性，四招都是圣诞主题。
const deer=(stage:FightStage='ascend')=>practiceFighter(practicePet('polardeer',stage,20),'deer');
const other=(kind:PetKind='tiger')=>practiceFighter(practicePet(kind,'ascend',20),kind);
const ok=(damage:number):BattleHit=>({damage} as BattleHit),miss=():BattleHit=>({damage:0,miss:true} as BattleHit);
function cast(id:SnowMove,me:Side,foe:Side,roll=0,hit:(m:number)=>BattleHit=m=>ok(Math.round(m*100))){
 const step:{note?:string;heal?:number}={},hits:BattleHit[]=[];castSnow(me,foe,id,1,step,hits,hit,()=>roll,1000);return {step,hits};
}

test('雪系只有极夜驯鹿：能学水系和通用秘术，灵蛋按水系喂',()=>{
 assert.equal(petInfo('polardeer')!.element,'雪');assert.deepEqual(petKinds.filter(k=>petInfo(k)!.element.includes('雪')),['polardeer']);
 const arts=artsFor('polardeer').map(id=>petArts[id as 'xuanbing'].element);assert.ok(arts.includes('水')&&arts.includes('通用'));assert.ok(arts.every(e=>e==='水'||e==='通用'));
 assert.ok(sameElement('snowpuff','polardeer'));assert.ok(!sameElement('fire','polardeer'));
});

test('雪系克制跟水走，还克水：克火、克水，被雷克；第 77 版和谁都不相克（2026-12-20 宗主）',()=>{
 const both=(k:PetKind,bv:number)=>[elementSteps('polardeer',k,bv),elementSteps(k,'polardeer',bv)];
 for(const k of petKinds){
  const els=elementsOf(k,v),n=both(k,v);
  assert.deepEqual(both(k,snowElementSince-1),k==='arceus'?both(k,77):[0,0],k);
  if(els.length===1&&k!=='arceus')assert.deepEqual(n,els[0]==='火'||els[0]==='水'?[1,-1]:els[0]==='雷'?[-1,1]:[0,0],k);
 }
 assert.deepEqual(both('axolotl',v),[0,1],'水雷：打它抵消，它用雷打过来算克制');
 const me=side(deer(),v),at=(k:PetKind)=>side(other(k),v);
 for(const id of ['xdBall','xdGift','xdSleigh'] as const){assert.equal(strikeSteps(me,at('fire'),id,v),1);assert.equal(strikeSteps(me,at('water'),id,v),1);assert.equal(strikeSteps(me,at('dragon'),id,v),-1);assert.equal(strikeSteps(me,at('qilin'),id,v),0);assert.equal(strikeSteps(me,at('water'),id,77),0)}
 assert.equal(strikeSteps(me,at('water'),'xdHorn',v),0,'普通攻击没有属性');
 assert.equal(strikeSteps(me,at('water'),'xuanbing',v),0,'水系秘术按水算，不克水');
});

test('阿尔宙斯遇到雪系唤雷电石板；第 77 版不定石板',()=>{
 const me=side(deer(),v);assert.equal(plateFor(me,v),'雷');assert.equal(plateFor(me,77),undefined);
});

test('四招逐阶解锁，都是雪系的圣诞招式，没有火系',()=>{
 const ids=(s:FightStage)=>skillsAt('polardeer',s,v).map(x=>x.id);
 assert.deepEqual(ids('baby'),['xdHorn','xdBall']);assert.deepEqual(ids('adult'),['xdHorn','xdBall','xdGift']);assert.deepEqual(ids('ascend'),['xdHorn','xdBall','xdGift','xdSleigh']);
 assert.deepEqual(movesOf(deer(),v).map(x=>x.name),['鹿角拱雪','雪球三连','圣诞礼盒','平安夜雪橇']);
 for(const id of ids('ascend')){assert.ok(isSnowMove(id));assert.notEqual(moveElement(deer(),id,v),'火');assert.ok(movePower(deer(),id,v)!>0)}
});

test('积雪：命中才叠，最多三层，越厚打得越疼；落空和免伤不叠',()=>{
 const me=side(deer(),v),foe=side(other(),v);
 cast('xdHorn',me,foe,0,miss);assert.equal(foe.snow,undefined);
 cast('xdHorn',me,foe,0,()=>({damage:0,immune:true} as BattleHit));assert.equal(foe.snow,undefined);
 assert.equal(cast('xdHorn',me,foe).hits[0].damage,100);assert.equal(foe.snow,1);assert.equal(snowStatus(foe),'积雪 1/3');
 const b=cast('xdBall',me,foe);assert.deepEqual(b.hits.map(h=>h.damage),[110,120,130]);assert.equal(foe.snow,snow.max);assert.equal(me.snow,undefined);
 assert.match(snowHint(me,foe,'xdSleigh'),/引爆 3 层.*冰封/);assert.equal(snowHint(foe,me,'xdSleigh'),'');
});

test('雪橇：引爆全部积雪，满三层才可能冰封；落空不浪费积雪',()=>{
 const me=side(deer(),v),foe=side(other(),v);foe.snow=3;
 cast('xdSleigh',me,foe,0,miss);assert.equal(foe.snow,3);
 const s=cast('xdSleigh',me,foe);assert.equal(s.hits[0].damage,Math.round(100*(1+3*snow.blast)));assert.equal(foe.snow,undefined);assert.ok(foe.stunned&&foe.iced);assert.match(s.step.note!,/引爆 3 层积雪，冰封/);
 const two=side(other(),v);two.snow=2;cast('xdSleigh',me,two);assert.equal(two.snow,undefined);assert.ok(!two.stunned);
 const unlucky=side(other(),v);unlucky.snow=3;cast('xdSleigh',me,unlucky,.99);assert.ok(!unlucky.stunned);
});

test('圣诞礼盒：四份礼物各有用处，落空拆不出来，热可可不会回过上限',()=>{
 const open=(roll:number,hit?:(m:number)=>BattleHit)=>{const me=side(deer(),v),foe=side(other(),v);me.hp=me.f.max-100;return {me,foe,...cast('xdGift',me,foe,roll,hit)}};
 const cocoa=open(0);assert.equal(cocoa.step.heal,100);assert.equal(cocoa.me.hp,cocoa.me.f.max);
 assert.ok(open(.3).me.charged);assert.equal(open(.6).me.guard,1);assert.equal(open(.9).foe.weak,3);
 const none=open(0,miss);assert.equal(none.step.note,undefined);assert.equal(none.step.heal,undefined);assert.equal(open(.9,miss).foe.weak,0);
});

test('自动出招：满三层开雪橇，没雪先扔雪球；对方透明时不浪费',()=>{
 const me=side(deer(),v),foe=side(other(),v),all=movesOf(me.f,v);
 assert.equal(snowChoice(me,foe,all)!.id,'xdBall');foe.snow=2;assert.equal(snowChoice(me,foe,all),undefined);foe.snow=3;assert.equal(snowChoice(me,foe,all)!.id,'xdSleigh');
 foe.clear=2;assert.equal(snowChoice(me,foe,all),undefined);
});

test('自动斗法和约战都能打出四招，同一个种子重放一致',()=>{
 const seen=new Set<SkillId>();
 for(let seed=1;seed<60;seed++){const r=fight(deer(),other('turtle'),seed,v);assert.deepEqual(r,fight(deer(),other('turtle'),seed,v));for(const s of r.steps)if(s.by===0&&s.move)seen.add(s.move)}
 for(const id of ['xdBall','xdGift','xdSleigh'] as const)assert.ok(seen.has(id),id);
 const st=startDuel([{playerId:'a',pets:[deer()]},{playerId:'b',pets:[other('turtle')]}],7,v),by=st.turn;
 if(by!==0)applyDuelMove(st,by,{type:'skill',skill:movesOf(other('turtle'),v)[0].id});
 const s=applyDuelMove(st,0,{type:'skill',skill:'xdBall'})[0];assert.equal(s.hits!.length,3);
});
