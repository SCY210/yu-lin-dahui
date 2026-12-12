import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fight,petMaxHp,baizeMight,baizeSince,movesOf,type Fighter,type FightStage} from '../lib/domain/pet-battle-rules';
import type {PetKind} from '../lib/domain/pet-catalog';

// 白泽的机制（v29，2026-12-12 宗主：白泽太弱了，加点机制）：洞悉万物、昆仑神火暴击翻倍、瑞兽不灭后神威
const f=(kind:PetKind,stage:FightStage='ascend',extra:Partial<Fighter>={}):Fighter=>{const m=petMaxHp(kind,stage,20);return {kind,stage,level:20,hp:m,max:m,...extra}};
const hitsBy=(a:Fighter,b:Fighter,v:number,n=200)=>{const out:{damage:number;crit?:boolean;miss?:boolean;weak?:boolean;move:string}[]=[];
 for(let i=0;i<n;i++)for(const s of fight(a,b,i*7919+3,v).steps)if(s.by===0&&!s.passive&&!s.burn)for(const h of s.hits??[])out.push({...h,move:s.move});return out};

test('白泽 v29：洞悉万物，打水系不再被克制减伤；对方闪避对它无效',()=>{
 assert.equal(baizeSince,29);
 assert.ok(hitsBy(f('baize'),f('psyduck'),28).some(h=>h.weak),'v28: the water one takes less');
 assert.ok(!hitsBy(f('baize'),f('psyduck'),29).some(h=>h.weak),'v29: never');
 // 鲲鹏的扶摇是必闪；v29 白泽打它只剩 7% 的普通失手
 const miss=(v:number)=>{const h=hitsBy(f('baize'),f('kun'),v,400);return h.filter(x=>x.miss).length/h.length};
 assert.ok(miss(28)>miss(29)+0.02,`${miss(28)} > ${miss(29)}`);assert.ok(miss(29)<0.1);
});

test('白泽 v29：昆仑神火暴击率翻倍；瑞兽不灭复活后神威（攻击 +20%）',()=>{
 const plume=(v:number)=>{const h=hitsBy(f('baize'),f('turtle'),v,600).filter(x=>x.move==='plume'&&!x.miss);return h.filter(x=>x.crit).length/h.length};
 assert.ok(plume(28)<0.25&&plume(29)>0.3,`${plume(28)} → ${plume(29)}`);assert.equal(baizeMight.crit,0.36);
 let rose=0;for(let i=0;i<300;i++)for(const s of fight(f('leopard'),f('baize'),i*31+7,29).steps)if(s.rise){rose++;assert.match(s.note!,/^瑞兽重生，神威大振（攻击 \+20%）$/)}
 assert.ok(rose>0,'it rose at least once');
 assert.match(movesOf(f('baize'),29).map(m=>m.effect).join(''),/洞悉万物/);
});

test('首领战的白泽首领不算：照旧被克制、照旧会被闪开',()=>{
 const boss=f('baize','ascend',{petId:'boss'} as Partial<Fighter>);
 assert.ok(hitsBy(boss,f('psyduck'),29).some(h=>h.weak));
 for(let i=0;i<200;i++)for(const s of fight(f('leopard'),boss,i*31+7,29).steps)if(s.rise)assert.doesNotMatch(s.note??'',/神威/);
});

// 玄武有点强（v30，2026-12-12 宗主）：成年玄武、竹灵熊猫带不动明王，玄甲和它轮着放太耐打；成年时它们的不动明王回血少一些
test('v30：成年玄武和竹灵熊猫的不动明王回血少一些，化形和别的灵宠不变',async()=>{
 const {artPower,artEffect,budongTune}=await import('../lib/domain/pet-battle-rules');
 assert.equal(budongTune.since,30);
 for(const kind of ['turtle','panda'] as const){
  assert.ok(artPower('budong',5,30,kind,'adult').heal!<artPower('budong',5,29,kind,'adult').heal!,kind);
  assert.equal(artPower('budong',5,30,kind,'ascend').heal,artPower('budong',5,29,kind,'ascend').heal,kind+' ascended');
 }
 assert.equal(artPower('budong',5,30,'qilin','adult').heal,artPower('budong',5,29,'qilin','adult').heal);
 assert.equal(artPower('budong',5,30,'turtle','adult').heal,0.3);assert.match(artEffect('budong',5,30,'turtle','adult'),/回复 30% 气血/);
});

// 越级（v31，2026-12-12 宗主：让白泽越级打 2～3 级都没事，偶尔 5～6 级也能赢）
test('v31 白泽越级：对手高 3 级以内按同级算，再高的只差超出的部分；首领和别的灵宠不算',async()=>{
 const {baizeLevel,liftFactor,baizeLift}=await import('../lib/domain/pet-battle-rules');
 assert.deepEqual([baizeLift.since,baizeLift.levels],[31,3]);
 const b={kind:'baize' as const,level:3};
 assert.deepEqual([2,3,5,6,8].map(l=>baizeLevel(b,{level:l},31)),[3,3,5,6,6]);
 assert.equal(baizeLevel(b,{level:8},30),3,'older battles replay as they were');
 assert.equal(baizeLevel({kind:'tiger',level:3},{level:8},31),3);assert.equal(baizeLevel({...b,petId:'boss'} as typeof b,{level:8},31),3);
 assert.equal(liftFactor(b,{level:2},31),1);assert.ok(liftFactor(b,{level:8},31)>1);
 // 低 5 级打雷纹白虎：改前约两成，越级以后四成多
 const rate=(v:number)=>{let w=0;for(let i=0;i<600;i++){const flip=i%2===1,a=f('baize','ascend',{level:3,hp:petMaxHp('baize','ascend',3),max:petMaxHp('baize','ascend',3)}),t=f('tiger','ascend',{level:8,hp:petMaxHp('tiger','ascend',8),max:petMaxHp('tiger','ascend',8)});
  const r=flip?fight(t,a,i*7919+1,v):fight(a,t,i*7919+1,v);if(r.winner===(flip?1:0))w++}return w/600};
 const before=rate(30),after=rate(31);assert.ok(before<0.3&&after>0.38,`${before} → ${after}`);
});

// v32（2026-12-12 宗主：去掉白泽越级，把它技能倍数和数值提升）
test('v32 白泽：越级去掉，第 31 版战报照旧；昆仑神火、知万物和神威都更高，首领和灵凰不变',async()=>{
 const {baizeLevel,liftFactor,baizePower,moveBase,baizeMightOf}=await import('../lib/domain/pet-battle-rules');
 const b={kind:'baize' as const,level:3};
 assert.equal(baizeLevel(b,{level:8},32),3);assert.equal(liftFactor(b,{level:8},32),1);assert.equal(baizeLevel(b,{level:8},31),6,'v31 replays keep it');
 assert.equal(baizePower.since,32);
 assert.deepEqual([moveBase('plume',b,31),moveBase('plume',b,32),moveBase('cry',b,32),moveBase('basic',b,32)],[1.4,1.6,0.8,1]);
 assert.equal(moveBase('plume',{kind:'phoenix'},32),1.4);assert.equal(moveBase('plume',{...b,petId:'boss'} as typeof b,32),1.4);
 assert.deepEqual(baizeMightOf(b,32),{crit:0.4,rebirthAtk:1.25});assert.deepEqual(baizeMightOf(b,31),{crit:0.36,rebirthAtk:1.2});
 let rose=0;for(let i=0;i<300;i++)for(const s of fight(f('leopard'),f('baize'),i*31+7,32).steps)if(s.rise){rose++;assert.match(s.note!,/^瑞兽重生，神威大振（攻击 \+25%）$/)}
 assert.ok(rose>0);
 const text=movesOf(f('baize'),32).map(m=>m.effect).join('；');assert.match(text,/×1\.6，暴击率 40%/);assert.doesNotMatch(text,/越级/);
 // 同级打踏雪灵豹比 v31 赢得多
 const rate=(v:number)=>{let w=0;for(let i=0;i<600;i++){const flip=i%2===1,a=f('baize'),t=f('leopard');const r=flip?fight(t,a,i*7919+1,v):fight(a,t,i*7919+1,v);if(r.winner===(flip?1:0))w++}return w/600};
 const before=rate(31),after=rate(32);assert.ok(after>before+0.08,`${before} → ${after}`);
});
