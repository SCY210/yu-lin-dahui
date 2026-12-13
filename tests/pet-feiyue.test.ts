import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fight,petMaxHp,moveBase,movesOf,skillsAt,powerOf,foxCharm,foxPhantom,isFeiyue,type Fighter,type FightStage} from '../lib/domain/pet-battle-rules';
import {startDuel,applyDuelMove} from '../lib/domain/pet-duel-rules';
import {raidFight,bossFighter} from '../lib/domain/pet-raid-rules';
import type {PetKind} from '../lib/domain/pet-catalog';

// 绯月九尾狐媚（v41，2026-12-13 宗主：九尾也要和白泽同一档，技能要有魅惑这类狐狸独有的）
const f=(kind:PetKind,stage:FightStage='ascend',extra:Partial<Fighter>={}):Fighter=>{const m=petMaxHp(kind,stage,20);return {kind,stage,level:20,hp:m,max:m,...extra}};
const pet=(kind:PetKind,extra:Partial<Fighter>={})=>({...f(kind,'ascend',extra),petId:kind,name:kind});
const room=(foe:PetKind='dragon',seed=1,v=41)=>startDuel([{playerId:'a',pets:[pet('feiyue')]},{playerId:'b',pets:[pet(foe)]}],seed,v);

test('第 40 版的九尾照旧：旧技能、旧倍数、旧攻击，战报原样回放',()=>{
 assert.equal(foxCharm.since,41);
 assert.deepEqual(skillsAt('feiyue','ascend',40).map(s=>s.effect),['普通攻击','伤害 ×0.6，躲开对方下一次攻击','伤害 ×0.8，对方攻击 −20% 三回合','伤害 ×1.8']);
 assert.equal(moveBase('tide',f('feiyue'),40),1.8);assert.equal(moveBase('soar',f('feiyue'),40),0.6);assert.equal(moveBase('lull',f('feiyue'),40),0.8);
 assert.equal(powerOf('feiyue','ascend',40),1.221);
 assert.ok(!isFeiyue(f('feiyue'),40));
 for(let seed=1;seed<40;seed++)for(const s of fight(f('feiyue'),f('dragon'),seed,40).steps)assert.ok(!s.charmed&&!/魅惑|幻影/.test(s.note??''),'no charm before v41');
});

test('第 41 版：新倍数和技能说明，首领不算九尾，别的灵宠的同名招不变',()=>{
 assert.equal(moveBase('tide',f('feiyue'),41),2);assert.equal(moveBase('soar',f('feiyue'),41),0.8);assert.equal(moveBase('lull',f('feiyue'),41),1);
 assert.equal(moveBase('soar',f('kun'),41),0.6);assert.equal(moveBase('lull',f('moon'),41),0.8);assert.equal(moveBase('tide',f('fairy'),41),1.8);
 assert.ok(!isFeiyue({...f('feiyue'),petId:'boss'} as Fighter,41));
 const text=movesOf(f('feiyue'),41).map(s=>s.effect).join('|');
 assert.match(text,/25% 魅惑/);assert.match(text,/中了幻影，被魅惑/);assert.match(text,/30% 神魂颠倒/);assert.match(text,/被魅惑的对方伤害 \+50%/);
});

test('回眸一笑打中必定魅惑；被魅惑的两次出招各 30% 神魂颠倒，被吸走 5% 气血，九尾回同样多',()=>{
 const st=room(),fox=st.sides[0].pets[0],foe=st.sides[1].pets[0];
 let charmed=false;
 for(let seed=1;seed<60&&!charmed;seed++){
  const d=room('dragon',seed),me=d.sides[0].pets[0],them=d.sides[1].pets[0];d.turn=0;
  const step=applyDuelMove(d,0,{type:'skill',skill:'lull'})[0];
  if(step.hits?.[0].miss)continue;
  charmed=true;assert.equal(them.charm,2);assert.equal(them.weak,3);assert.match(step.note!,/魅惑/);assert.ok(me.f.kind==='feiyue');
 }
 assert.ok(charmed);
 // 30% 发作：数一下 400 次被魅惑的出招
 let blank=0,drainOk=true;
 for(let seed=1;seed<=400;seed++){
  const d=room('dragon',seed),me=d.sides[0].pets[0],them=d.sides[1].pets[0];me.hp-=60;them.charm=2;d.turn=1;
  const hp=[me.hp,them.hp],step=applyDuelMove(d,1,{type:'skill',skill:'claw'})[0];
  if(step.charmed){blank++;const n=Math.round(them.f.max*foxCharm.drain);drainOk&&=step.kind==='skip'&&step.stunned===true&&them.hp===hp[1]-n&&me.hp===hp[0]+n&&step.note===`被魅惑，神魂颠倒，被吸走 ${n} 气血`}
  assert.equal(them.charm,1,'each move wears one off');
 }
 assert.ok(drainOk);assert.ok(blank>80&&blank<160,`${blank}/400`);
 void fox;void foe;
});

test('吸不死：被魅惑发作时最多吸到只剩 1 点',()=>{
 for(let seed=1;seed<200;seed++){
  const d=room('dragon',seed),them=d.sides[1].pets[0];them.hp=3;them.charm=1;d.turn=1;
  const step=applyDuelMove(d,1,{type:'skill',skill:'claw'})[0];
  if(step.charmed){assert.equal(them.hp,1);assert.ok(!step.down);return}
 }
 assert.fail('never charmed');
});

test('踏花无痕：躲开那一下，攻击的一方中了幻影被魅惑；白泽看穿幻影，首领和圣洁魂印不吃',()=>{
 const d=room(),them=d.sides[1].pets[0];d.turn=0;
 applyDuelMove(d,0,{type:'skill',skill:'soar'});
 const step=applyDuelMove(d,1,{type:'skill',skill:'claw'})[0];
 assert.ok(step.hits![0].miss&&step.hits![0].charm);assert.equal(them.charm,2);assert.match(step.note!,/扑中幻影，被魅惑/);
 // 白泽的洞悉万物：踏花无痕躲不开它，也就没有幻影
 const b=room('baize');b.turn=0;applyDuelMove(b,0,{type:'skill',skill:'soar'});
 const seen=applyDuelMove(b,1,{type:'skill',skill:'basic'})[0];
 assert.ok(!seen.hits![0].charm);assert.ok(!b.sides[1].pets[0].charm);
 // 谱尼化形有圣洁魂印
 const p=room('puni');p.turn=0;applyDuelMove(p,0,{type:'skill',skill:'soar'});
 const pure=applyDuelMove(p,1,{type:'skill',skill:'basic'}).find(s=>s.kind==='skill')!;
 assert.ok(pure.hits![0].miss);assert.ok(!pure.hits![0].charm);assert.ok(!p.sides[1].pets[0].charm);
 // 首领战：首领不吃魅惑，战报和第 40 版时一样只差九尾自己的招
 const boss={...bossFighter({kind:'tiger',name:'白虎',level:20,hp:5000,max:5000,boost:1,guard:3}),aoe:1};
 for(const s of raidFight([pet('feiyue')],boss,7,41).steps)assert.ok(!s.stunned||!/魅惑/.test(s.note??''));
});

test('九尾焚月打被魅惑的对方 ×1.5',()=>{
 const pair=(charm:number)=>{const d=room('turtle',5),them=d.sides[1].pets[0];them.charm=charm;d.turn=0;return applyDuelMove(d,0,{type:'skill',skill:'tide'})[0].hits![0]};
 for(let seed=1;seed<30;seed++){const a=pair(0),b=pair(2);if(a.miss||b.miss)continue;assert.ok(Math.abs(b.damage-a.damage*foxCharm.charmed)<=1,`${a.damage} ×1.5 ≈ ${b.damage}`);return}
});

test('第 41 版斗法：九尾会魅惑，战报可复现，对同档的胜率和白泽一档',()=>{
 let seen=0;
 for(let seed=1;seed<80;seed++){const r=fight(f('feiyue'),f('baize'),seed,41);assert.deepEqual(r,fight(f('feiyue'),f('baize'),seed,41));seen+=r.steps.filter(s=>s.charmed).length}
 assert.ok(seen>10,`${seen} charmed blanks`);
 const tier=['dragon','phoenix','qilin','tiger','turtle','kun','axolotl','moon','fairy','psyduck','pikachu','wolf','panda','leopard'] as const;
 const rate=(a:PetKind)=>{let w=0,c=0;for(const b of tier)for(let i=0;i<40;i++){const flip=i%2===1,seed=i*7919+13;const r=flip?fight(f(b),f(a),seed,41):fight(f(a),f(b),seed,41);if((r.winner===0)!==flip)w++;c++}return w/c};
 const fox=rate('feiyue'),baize=rate('baize');
 assert.ok(fox>0.8&&fox<0.97,`feiyue ${fox}`);assert.ok(Math.abs(fox-baize)<0.08,`feiyue ${fox} vs baize ${baize}`);
});

// 第 43 版（2026-12-13 宗主：九尾单挑白泽打不过，不单独削白泽，重新设计一套技能）
test('第 43 版：踏花无痕不再闪避，留下幻影受伤减半并必定魅惑，白泽也吃；第 41 版照旧',()=>{
 assert.equal(foxPhantom.since,43);
 const text=movesOf(f('feiyue'),43).map(s=>s.effect).join('|');
 assert.match(text,/吸取造成伤害一半/);assert.match(text,/留下幻影：到下一招前受伤减半，必定魅惑/);assert.doesNotMatch(text,/25% 魅惑|躲开/);
 assert.match(movesOf(f('feiyue'),41).map(s=>s.effect).join('|'),/25% 魅惑/,'v41 keeps its own text');
 assert.deepEqual(skillsAt('feiyue','ascend',40).map(s=>s.effect)[0],'普通攻击');
 for(const foe of ['dragon','baize'] as const){
  const d=room(foe,1,43),me=d.sides[0].pets[0],them=d.sides[1].pets[0];d.turn=0;
  const step=applyDuelMove(d,0,{type:'skill',skill:'soar'})[0];
  assert.equal(me.dodge,false);assert.equal(me.guard,1);assert.equal(them.charm,2,foe);assert.match(step.note!,/留下幻影，魅惑/);
 }
 // 第 41 版的踏花无痕还是闪避
 const old=room('dragon',1,41),oldMe=old.sides[0].pets[0];old.turn=0;applyDuelMove(old,0,{type:'skill',skill:'soar'});
 assert.equal(oldMe.dodge,true);assert.ok(!old.sides[1].pets[0].charm);
 // 谱尼的圣洁魂印照样免疫
 const p=room('puni',1,43);p.turn=0;const pure=applyDuelMove(p,0,{type:'skill',skill:'soar'})[0];
 assert.ok(!p.sides[1].pets[0].charm);assert.match(pure.note!,/圣洁魂印：免疫魅惑/);
});

test('第 43 版：拂尾打被魅惑的对方吸取造成伤害的一半，不再自己魅惑',()=>{
 let checked=0;
 for(let seed=1;seed<60;seed++){
  const d=room('turtle',seed,43),me=d.sides[0].pets[0],them=d.sides[1].pets[0];me.hp-=80;them.charm=2;d.turn=0;
  const before=me.hp,step=applyDuelMove(d,0,{type:'skill',skill:'basic'})[0],dealt=step.hits![0].damage;
  assert.equal(me.hp-before,Math.round(dealt*foxPhantom.steal));if(dealt)assert.equal(step.heal,Math.round(dealt*foxPhantom.steal));
  checked++;
 }
 assert.ok(checked>50);
 for(let seed=1;seed<200;seed++){
  const d=room('turtle',seed,43),me=d.sides[0].pets[0],them=d.sides[1].pets[0];me.hp-=80;d.turn=0;
  const before=me.hp,step=applyDuelMove(d,0,{type:'skill',skill:'basic'})[0];
  assert.equal(me.hp,before,'no steal without charm');assert.ok(!them.charm,'basic no longer charms');assert.ok(!/魅惑/.test(step.note??''));
 }
});

test('第 43 版：单挑白泽不再一边倒，对同档仍和白泽一档',()=>{
 const rate=(a:Fighter,b:Fighter)=>{let w=0;for(let i=0;i<300;i++){const flip=i%2===1,seed=i*7919+13;const r=flip?fight(b,a,seed,43):fight(a,b,seed,43);if((r.winner===0)!==flip)w++}return w/300};
 const v42=rate(f('feiyue'),f('baize'));
 assert.ok(v42>0.35&&v42<0.7,`feiyue vs baize ${v42}`);
});
