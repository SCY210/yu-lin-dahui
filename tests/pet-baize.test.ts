import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolveBook,moveBase,bookBurst,fight,petMaxHp,baizeMight,baizeSince,movesOf,type Fighter,type FightStage} from '../lib/domain/pet-battle-rules';
import {startDuel,applyDuelMove} from '../lib/domain/pet-duel-rules';
import {raidFight,bossFighter} from '../lib/domain/pet-raid-rules';
import type {PetKind} from '../lib/domain/pet-catalog';

// 白泽的机制（v29，2026-12-12 宗主：白泽太弱了，加点机制）：洞悉万物、昆仑神火会心翻倍、瑞兽不灭后神威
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

test('白泽 v29：昆仑神火会心几率翻倍；瑞兽不灭复活后神威（攻击 +20%）',()=>{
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
 const text=movesOf(f('baize'),32).map(m=>m.effect).join('；');assert.match(text,/×1\.6，会心几率 40%/);assert.doesNotMatch(text,/越级/);
 // 同级打踏雪灵豹比 v31 赢得多
 const rate=(v:number)=>{let w=0;for(let i=0;i<600;i++){const flip=i%2===1,a=f('baize'),t=f('leopard');const r=flip?fight(t,a,i*7919+1,v):fight(a,t,i*7919+1,v);if(r.winner===(flip?1:0))w++}return w/600};
 const before=rate(31),after=rate(32);assert.ok(after>before+0.08,`${before} → ${after}`);
});

const pet=(kind:PetKind)=>({...f(kind),petId:kind,name:kind});
const room=(seed=1,v=33)=>startDuel([{playerId:'a',pets:[pet('baize')]},{playerId:'b',pets:[pet('turtle')]}],seed,v);
function play(st:ReturnType<typeof room>,skill:'basic'|'cry'|'plume'|'pojun'){
 st.turn=0;
 return applyDuelMove(st,0,{type:'skill',skill})[0];
}

test('白泽图按招积层，满图可留层、破妄或回春，约战存档保留选择',()=>{
 const st=room(),me=st.sides[0].pets[0];
 assert.equal(me.insight,0);
 assert.match(play(st,'basic').note!,/白泽图 1\/2/);
 assert.equal(play(st,'basic').note,'白泽图 2/2');
 play(st,'basic');assert.equal(me.insight,2);
 const copy=():typeof st=>JSON.parse(JSON.stringify(st));
 const fire=copy(),base=copy();base.sides[0].pets[0].insight=0;
 const burst=play(fire,'plume'),normal=play(base,'plume');
 assert.equal(burst.name,'破妄·昆仑神火');
 assert.ok(Math.abs(burst.hits![0].damage-normal.hits![0].damage*1.25)<=1);
 assert.equal(fire.sides[0].pets[0].insight,0);
 me.hp-=50;
 const heal=play(st,'cry');
 assert.equal(heal.name,'回春·知万物');assert.equal(heal.heal,Math.round(me.f.max*0.1));
 assert.equal(me.insight,0);assert.equal(st.sides[1].pets[0].weak,3);
});

test('白泽图不因免疫、失手和控制消耗，多段秘术只积一层',()=>{
 const st=room(),me=st.sides[0].pets[0],foe=st.sides[1].pets[0];
 me.insight=2;me.hp-=40;foe.clear=1;
 const blocked=play(st,'cry');
 assert.ok(blocked.hits![0].immune);assert.equal(me.insight,2);assert.equal(blocked.heal,undefined);assert.equal(foe.weak,0);
 me.stunned=true;play(st,'plume');assert.equal(me.insight,2);
 let missed=false;
 for(let seed=1;seed<100&&!missed;seed++){
  const duel=room(seed),p=duel.sides[0].pets[0];p.insight=2;
  if(play(duel,'plume').hits![0].miss){missed=true;assert.equal(p.insight,2)}
 }
 assert.ok(missed);
 const multi=room(),p=multi.sides[0].pets[0];p.f.arts=['pojun'];p.f.moves=['basic','plume','cry','pojun'];
 const hits=play(multi,'pojun').hits!;
 assert.ok(hits[0].damage>0);assert.equal(p.insight,1);
 p.insight=0;resolveBook(p,'pojun',{hits:[{damage:2},{damage:4}]});assert.equal(p.insight,1);
});

test('重生只补满白泽图并重置神火，首领群攻和普通攻击都能触发',()=>{
 const st=room(),me=st.sides[0].pets[0],atk=me.atk;
 me.hp=1;me.cd.plume=2;st.turn=1;
 const hit=applyDuelMove(st,1,{type:'skill',skill:'slam'})[0];
 assert.ok(hit.rise);assert.equal(me.hp,Math.round(me.f.max*0.4));assert.equal(me.atk,atk);
 assert.equal(me.insight,2);assert.equal(me.cd.plume,0);
 const boss={...bossFighter({kind:'baize',name:'白泽',level:20,hp:5000,max:5000,boost:1,guard:3}),aoe:1};
 const raid=raidFight([{...pet('baize'),hp:1}],boss,1,33);
 assert.equal(raid.steps[1].kind,'aoe');assert.equal(raid.steps[2].name,'回春·知万物');
 assert.deepEqual(raidFight([pet('tiger')],boss,1,33),raidFight([pet('tiger')],boss,1,32));
});

test('第 32 版旧战报和约战保留原有技能，白泽图只在新版玩家白泽上启用',()=>{
 const before=fight(f('baize'),f('leopard'),3,32);
 assert.deepEqual(before.steps.map(x=>x.hp),[[228,195],[205,195],[205,144],[140,144],[140,115],[140,115],[140,105],[84,105],[84,90],[41,90],[41,42],[91,42],[91,9],[91,9],[91,0]]);
 assert.equal(room(1,32).sides[0].pets[0].insight,undefined);
 assert.ok(fight(f('baize'),f('leopard'),3,33).steps.some(s=>s.name.startsWith('破妄·')));
 assert.deepEqual(movesOf(f('baize'),33).map(x=>x.id),movesOf(f('baize'),32).map(x=>x.id));
 assert.match(movesOf(f('baize'),39)[1].effect,/×1\.7，会心几率 30%/);
});

test('v39 白泽倍率调高：昆仑神火 ×1.7、知万物 ×0.85、破妄 +30%，第 38 版战报照旧，首领不变',()=>{
 assert.equal(moveBase('plume',f('baize'),38),1.45);assert.equal(moveBase('plume',f('baize'),39),1.7);
 assert.equal(moveBase('cry',f('baize'),38),0.7);assert.equal(moveBase('cry',f('baize'),39),0.85);
 assert.equal(bookBurst({insight:2},'plume',38),1.25);assert.equal(bookBurst({insight:2},'plume',39),1.3);assert.equal(bookBurst({insight:1},'plume',39),1);
 const avg=(v:number)=>{const xs=hitsBy(f('baize'),f('leopard'),v).filter(h=>h.move==='plume'&&h.damage>0);return xs.reduce((s,h)=>s+h.damage,0)/xs.length};
 assert.ok(avg(39)>avg(38)*1.1,`神火平均伤害 v38 ${avg(38)} → v39 ${avg(39)}`);
 const boss=bossFighter({kind:'baize',name:'白泽',level:20,hp:5000,max:5000,boost:1,guard:3});
 assert.equal(moveBase('plume',boss,39),moveBase('plume',boss,38),'首领不变');
});

test('v40 知万物 ×1.2，神火和破妄照 v39，第 39 版战报照旧，首领不变',()=>{
 assert.equal(moveBase('cry',f('baize'),39),0.85);assert.equal(moveBase('cry',f('baize'),40),1.2);
 assert.equal(moveBase('plume',f('baize'),40),1.7);assert.equal(bookBurst({insight:2},'plume',40),1.3);
 assert.match(movesOf(f('baize'),40)[2].effect,/×1\.2，命中/);
 const boss=bossFighter({kind:'baize',name:'白泽',level:20,hp:5000,max:5000,boost:1,guard:3});
 assert.equal(moveBase('cry',boss,40),moveBase('cry',boss,39),'首领不变');
});

test('第 49 版只有玩家白泽恢复五行减伤，保留看穿闪避、克制加伤和旧回放',async()=>{
 const {duelHit}=await import('../lib/domain/pet-duel-rules');
 const a=f('baize','baby',{moves:['basic']}),water=f('psyduck','baby',{moves:['basic']});
 const old=hitsBy(a,water,48,30),current=hitsBy(a,water,49,30);
 assert.ok(old.some(h=>h.damage>0)&&old.every(h=>!h.weak));
 assert.ok(current.filter(h=>h.damage>0).every(h=>h.weak));
 assert.ok(current.some(h=>h.weak&&h.damage>0));
 assert.deepEqual(fight(a,f('qing'),29,49),fight(a,f('qing'),29,48),'火克风的加伤不变');
 const make=(v:number,kind:PetKind='baize',noElement=false)=>startDuel(
  [{playerId:'a',pets:[{...f(kind,'baby'),name:'白泽',petId:noElement?'boss':'p1',...(noElement?{noElement:true}:{})}]},
   {playerId:'b',pets:[{...water,name:'水系',petId:'p2'}]}],3,v);
 const strike=(v:number,dodge:boolean,noElement=false)=>{const s=make(v,'baize',noElement);const from=s.sides[0].pets[0],to=s.sides[1].pets[0];to.dodge=dodge;return duelHit(s,from,to,1)};
 const before=strike(48,false),after=strike(49,true);
 assert.ok(before.damage>after.damage&&after.damage>0,'闪避仍被看穿，但受到水系克制减伤');
 assert.equal(before.weak,undefined);assert.equal(after.weak,true);
 assert.deepEqual(strike(49,false),after,'闪避标记不改变实际命中');
 assert.deepEqual(strike(49,false,true),strike(48,false,true),'无五行的首领仍按原规则');
 const incoming=(kind:PetKind,v:number)=>{
  const s=startDuel([{playerId:'a',pets:[{...f(kind,'baby'),name:'攻方',petId:'a'}]},
   {playerId:'b',pets:[{...a,name:'白泽',petId:'b'}]}],3,v);
  return duelHit(s,s.sides[0].pets[0],s.sides[1].pets[0],1);
 };
 assert.equal(incoming('psyduck',49).strong,true,'水系攻击火系白泽应有克制加成');
 assert.equal(incoming('qing',49).weak,true,'风系攻击火系白泽应受反向克制');
 assert.deepEqual(incoming('psyduck',49),incoming('psyduck',48));
 assert.deepEqual(incoming('qing',49),incoming('qing',48));
 assert.ok(hitsBy(water,a,49,20).some(h=>h.damage>0)&&fight(water,a,27,49).steps.some(s=>s.by===0&&s.hits?.some(h=>h.strong)),'自动斗法也有水克火');

});
