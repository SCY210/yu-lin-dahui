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
