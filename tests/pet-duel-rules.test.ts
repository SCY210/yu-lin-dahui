import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {PetKind} from '../lib/domain/pet-catalog';
import {petMaxHp,side,type FightStage} from '../lib/domain/pet-battle-rules';
import {pvpInitiativeSince} from '../lib/domain/pet-initiative';
import {applyDuelMove,duelElement,duelMovesAt,duelOutcome,duelWaitingFor,forfeitDuel,readySkills,startDuel,timeoutMove,type DuelFighter,type DuelState} from '../lib/domain/pet-duel-rules';

const f=(kind:PetKind,stage:FightStage='adult',extra:Partial<DuelFighter>={}):DuelFighter=>{const max=petMaxHp(kind,stage,5);return {kind,stage,level:5,hp:max,max,petId:kind+'-'+stage,name:kind,...extra}};
const duel=(a:DuelFighter[],b:DuelFighter[],seed=7,bv?:number)=>startDuel([{playerId:'A',pets:a},{playerId:'B',pets:b}],seed,bv);
const play=(st:DuelState,i:0|1,skill:string)=>applyDuelMove(st,i,{type:'skill',skill:skill as never});

test('约战: the faster lead moves first, then the two sides take turns; out of turn is refused',()=>{
 const st=duel([f('qing')],[f('turtle')]);
 assert.ok(side(f('qing'),5).spd>side(f('turtle'),5).spd);assert.equal(st.turn,0);
 assert.throws(()=>play(st,1,'slam'),/还没轮到你/);
 play(st,0,'basic');assert.equal(st.turn,1);assert.equal(duelWaitingFor(st),1);
 play(st,1,'slam');assert.equal(st.turn,0);
 assert.throws(()=>play(st,0,'tailwind'),/用不了/,'a 化形 skill of a 成年 pet');
});

test('约战同速：旧房保留被挑战方先手；V51 按保存种子决定，双方都可能先手',()=>{
 const a=[f('fire')],b=[f('fire')];
 for(const seed of [0,1])assert.equal(duel(a,b,seed,pvpInitiativeSince-1).turn,1);
 for(const [seed,lead] of [[0,0],[1,1]] as const){
  const first=duel(a,b,seed,pvpInitiativeSince);
  assert.equal(first.turn,lead);
  assert.deepEqual(duel(a,b,seed,pvpInitiativeSince),first);
  play(first,lead,'basic');assert.equal(first.turn,1-lead);
 }
});
test('克制 counts for more: ×1.3 and ×0.77',()=>{
 assert.deepEqual([duelElement('water','fire'),duelElement('fire','water'),duelElement('fire','fire')],[1.3,0.77,1]);
});

test('cooldowns count its own moves: a cooldown-3 skill is ready again on the third move after',()=>{
 const st=duel([f('fire')],[f('turtle')],3);st.turn=0;
 const turn=(skill:string)=>{play(st,0,skill);if(!st.end)play(st,1,'slam')};
 turn('spark');assert.ok(!readySkills(st,0).some(s=>s.id==='spark'));
 turn('basic');assert.ok(!readySkills(st,0).some(s=>s.id==='spark'));
 turn('basic');assert.ok(readySkills(st,0).some(s=>s.id==='spark'),'like the auto battle: two moves in between');
});

test('switching costs the move and the new pet takes the next hit; 偷袭 hits a fresh one ×1.8',()=>{
 const st=duel([f('duck'),f('fire')],[f('water'),f('qing')],11);st.turn=1;
 applyDuelMove(st,1,{type:'switch',to:1});
 assert.equal(st.sides[1].active,1);assert.equal(st.turn,0);assert.equal(st.steps.at(-1)!.kind,'switch');
 assert.throws(()=>applyDuelMove(st,0,{type:'switch',to:0}),/后备/,'not to the one already in');
 const before=st.sides[1].pets[1].hp;play(st,0,'ambush');const h=st.steps.at(-1)!.hits![0];
 if(!h.miss)assert.ok(before-st.sides[1].pets[1].hp>0);
 assert.equal(st.sides[1].pets[1].fresh,true,'fresh until it moves');
 if(!st.end&&st.replace===undefined){play(st,1,'basic');assert.equal(st.sides[1].pets[1].fresh,false)}
});

test('水幕 halves the damage of the other side\'s next move, not the one after',()=>{
 const guarded=duel([f('water')],[f('tiger')],5);guarded.turn=0;
 play(guarded,0,'veil');assert.equal(guarded.sides[0].pets[0].guard,1);
 play(guarded,1,'swipe');assert.equal(guarded.sides[0].pets[0].guard,1,'still on during their move');
 play(guarded,0,'basic');assert.equal(guarded.sides[0].pets[0].guard,0,'gone once it moves again');
});

test('泡泡 adds one to every cooling skill of the other pet (rules v7, before 樱冠六角 changed its moves)',()=>{
 const st=duel([f('axolotl')],[f('fire')],9,7);st.turn=0;
 play(st,0,'bubble');
 if(!st.steps.at(-1)!.hits![0].miss)assert.deepEqual([st.sides[1].pets[0].cd.spark,st.sides[1].pets[0].cd.foxfire],[1,1]);
});

test('樱冠六角 from rules v8: 爱心光波 draws back half the damage, 樱花激光 ignores defence, the old moves are gone',()=>{
 const st=duel([f('axolotl','ascend',{hp:50})],[f('turtle','ascend')],3);st.turn=0;
 assert.deepEqual(readySkills(st,0).map(s=>s.id),['bubbleshot','heart','zap','laser']);
 assert.throws(()=>play(st,0,'bubble'),/用不了/);
 play(st,0,'heart');const hit=st.steps.at(-1)!;
 if(!hit.hits![0].miss)assert.equal(hit.heal,Math.round(hit.hits![0].damage/2));
 const laser=(defense:number)=>{const d=duel([f('axolotl','ascend')],[f('turtle','ascend',{defense})],4);d.turn=0;play(d,0,'laser');return d.steps.at(-1)!.hits![0].damage};
 assert.equal(laser(5),laser(500),'樱花激光 ignores defence');
 // 变透明 (v9): below half 气血 for the first time, a grown one is guarded, once; a baby, or under v8, is not
 const clear=(stage:FightStage,bv?:number)=>{const d=duel([f('axolotl',stage,{hp:60})],[f('tiger','ascend')],5,bv);d.turn=1;
  for(let k=0;k<30&&!d.end&&d.steps.every(x=>x.clear===undefined);k++){if(d.replace!==undefined)break;play(d,1,'swipe');if(!d.end&&d.replace===undefined)play(d,0,'bubbleshot')}
  return d};
 const grown=clear('adult'),mark=grown.steps.find(x=>x.clear!==undefined);
 assert.ok(mark,'turns clear');assert.equal(mark!.clear,0);assert.ok(grown.sides[0].pets[0].cleared);
 assert.ok(!clear('baby').steps.some(x=>x.clear!==undefined),'not as a baby');
 assert.ok(!clear('adult',8).steps.some(x=>x.clear!==undefined),'not under rules v8');
 // v12: the other side's next two moves do no harm, and its own two moves in that time each bring back 10%
 {const d=grown,k=d.steps.indexOf(mark!),max=d.sides[0].pets[0].f.max;
  for(let n=0;n<4&&!d.end&&d.replace===undefined;n++){if(d.turn===1)play(d,1,'swipe');else play(d,0,'bubbleshot')}
  const after=d.steps.slice(k+1).filter(x=>x.kind==='skill');
  const theirs=after.filter(x=>x.by===1).slice(0,2),mine=after.filter(x=>x.by===0).slice(0,2);
  for(const x of theirs)assert.ok(x.hits!.every(h=>h.immune&&h.damage===0),'immune');
  for(const x of mine)assert.ok(x.clearHeal!>0&&x.clearHeal!<=Math.round(max*0.1),'透明回血');
  assert.equal(mine.length,2);assert.ok(!d.sides[0].pets[0].clear,'worn off after its own two moves');}
 const old=duel([f('axolotl')],[f('fire')],9,7);assert.deepEqual(readySkills(old,0).map(s=>s.id),['pat','bubble','regen']);
});

test('约战每边最多 50 招（规则 v15 起），之前 40 招',()=>{assert.equal(duelMovesAt(15),50);assert.equal(duelMovesAt(14),40)});

test('樱冠六角残血开局 (v17): already below half when it comes on, it turns clear at the next move; v16 waited for a hit',()=>{
 const low=(bv?:number)=>{const max=petMaxHp('axolotl','adult',5);return duel([f('axolotl','adult',{hp:Math.floor(max*0.4)})],[f('tiger','adult')],3,bv)};
 const d=low();d.turn=1;play(d,1,'swipe');
 const first=d.steps.at(-1)!;assert.equal(first.clear,0,'shown on the first move');assert.ok(first.hits!.every(h=>h.immune&&h.damage===0),'and the hit does nothing');
 play(d,0,'bubbleshot');assert.ok(d.steps.at(-1)!.clearHeal!>0,'透明回血 on its own move');
 const old=low(16);old.turn=1;play(old,1,'swipe');assert.equal(old.steps.at(-1)!.clear===0&&old.steps.at(-1)!.hits!.some(h=>h.immune),false,'v16: not before a hit');
 // switched in below half: the same
 const max=petMaxHp('axolotl','adult',5),sw=duel([f('fire','adult'),f('axolotl','adult',{hp:Math.floor(max*0.3),petId:'ax'})],[f('tiger','adult')],4);sw.turn=0;
 applyDuelMove(sw,0,{type:'switch',to:1});play(sw,1,'swipe');
 assert.ok(sw.steps.some(x=>x.clear===0),'turns clear once on the field');assert.ok(sw.steps.at(-1)!.hits!.every(h=>h.immune));
});

test('a fallen pet: its side picks the next before anyone moves; the last one down ends it',()=>{
 const st=duel([f('tiger','ascend')],[f('qing','baby',{hp:1}),f('fire','baby',{hp:1})],2);st.turn=0;
 for(let k=0;k<20&&st.replace===undefined&&!st.end;k++){play(st,0,'swipe');if(st.replace===undefined&&!st.end)play(st,1,'basic')}
 assert.equal(st.replace,1);assert.equal(duelWaitingFor(st),1);
 assert.throws(()=>play(st,1,'basic'));assert.throws(()=>applyDuelMove(st,1,{type:'switch',to:0}),/还没倒下/);
 assert.deepEqual(timeoutMove(st,1),{type:'switch',to:1});
 applyDuelMove(st,1,timeoutMove(st,1));assert.equal(st.replace,undefined);assert.equal(st.turn,1,'the side whose turn it was moves');
 for(let k=0;k<20&&!st.end;k++){if(st.turn===1)play(st,1,'basic');else play(st,0,'swipe')}
 assert.deepEqual(st.end,{winner:0,reason:'knockout'});
 const out=duelOutcome(st);assert.deepEqual(out[1].pets.map(p=>[p.down,p.played]),[[true,true],[true,true]]);assert.equal(out[0].pets[0].played,true);
 assert.throws(()=>play(st,0,'swipe'),/结束/);
});

test('timing out plays the plain attack; giving up or leaving hands the win over',()=>{
 const st=duel([f('fire')],[f('water')],4);
 assert.deepEqual(timeoutMove(st,st.turn),{type:'skill',skill:st.turn===0?'basic':'basic'});
 forfeitDuel(st,0,'left');assert.deepEqual(st.end,{winner:1,reason:'left'});assert.deepEqual(forfeitDuel(st,1,'forfeit'),[]);
});

test('any duel ends: knocked out, or after 40 moves a side by the share of 气血 left; the same seed plays the same',()=>{
 const kinds:PetKind[]=['qing','fire','water','dragon','phoenix','qilin','tiger','turtle','kun','axolotl','fairy','psyduck','arceus','pikachu','duck','moon'];
 let limits=0;
 for(let seed=1;seed<200;seed++){
  const pick=(k:number,n:number)=>Array.from({length:n},(_,j)=>f(kinds[(seed*3+k*5+j*7)%kinds.length],(['baby','adult','ascend'] as const)[(seed+j)%3]));
  const n=1+seed%3,st=duel(pick(0,n),pick(1,n),seed),again=duel(pick(0,n),pick(1,n),seed);
  for(let k=0;k<500&&!st.end;k++){
   const who=duelWaitingFor(st)!,ready=readySkills(st,who),bench=st.sides[who].pets.findIndex((p,j)=>p.hp>0&&j!==st.sides[who].active);
   const move=st.replace===who?timeoutMove(st,who):k%7===3&&bench>=0?{type:'switch' as const,to:bench}:{type:'skill' as const,skill:ready[k%ready.length].id};
   applyDuelMove(st,who,move);applyDuelMove(again,who,move);
  }
  assert.ok(st.end,`seed ${seed} ends`);assert.deepEqual(st,again);
  if(st.end!.reason==='limit'){limits++;assert.ok(st.sides.every(s=>s.moves===duelMovesAt(st.bv)))}
  else assert.ok(st.sides[1-st.end!.winner].pets.every(p=>p.hp<=0));
 }
 assert.ok(limits<100,'most end by a knockout');
});
