import {test} from 'node:test';
import assert from 'node:assert/strict';
import {practiceFighter,practicePet} from '../lib/client/pet-practice';
import {artIds,artsFor,battleRulesVersion as v,critRule,fight,side,type ArtId} from '../lib/domain/pet-battle-rules';
import {applyDuelMove,startDuel,type DuelFighter,type DuelState,type PetState} from '../lib/domain/pet-duel-rules';
import {interceptScroll,isScroll,scrollSince,stanceArtsSince,takeRecoil,type ScrollSide} from '../lib/domain/pet-practice-books';
import {stanceBeats,stanceBurn,stanceCounter,stanceOf,stanceSince,stanceState,stanceTaken} from '../lib/domain/pet-stances';
import type {PetKind} from '../lib/domain/pet-catalog';

const fresh:ArtId[]=['stanceShatter','stanceCut','stanceBolt','stancePierce','stanceUnbind','stanceCorrode','stanceRecoil','stanceMirror','stanceBreath'];
const pet=(kind:PetKind,books:ArtId[]=[],level=5)=>{
 const p=practicePet(kind,'ascend',25,'calm',false);
 p.moves=[...p.moves.slice(0,4-books.length),...books];
 for(const b of books)p.skills[b]=level;
 return practiceFighter(p,kind);
};
const begin=(a:DuelFighter,b:DuelFighter,bv=v)=>startDuel([{playerId:'a',pets:[a]},{playerId:'b',pets:[b]}],3,bv);
const states=(st:DuelState)=>st.sides.map(s=>s.pets[s.active]) as [PetState,PetState];
const use=(st:DuelState,skill:ArtId|string)=>{st.turn=0;return applyDuelMove(st,0,{type:'skill',skill:skill as ArtId}).find(s=>s.kind==='skill'&&s.by===0)!};
const lone=(kind:PetKind='qing'):ScrollSide=>side(pet(kind),v);
const dealt=(s:{hits?:{damage:number}[]})=>(s.hits??[]).reduce((n,h)=>n+h.damage,0);

test('三势：第 67 版起，二十四本系统秘术各属刚、巧、守，刚克巧、巧克守、守克刚；自制秘术不分势',()=>{
 assert.equal(stanceSince,stanceArtsSince);assert.ok(v>=stanceSince);
 assert.equal(artIds.length,24);
 for(const id of artIds)assert.ok(stanceOf(id),id);
 assert.equal(stanceOf('art_abcdefabcdefabcdefabcdefabcdefab'),undefined);
 assert.deepEqual(stanceBeats,{gang:'qiao',qiao:'shou',shou:'gang'});
 assert.deepEqual(Object.fromEntries((['gang','qiao','shou'] as const).map(s=>[s,artIds.filter(id=>stanceOf(id)===s).length])),{gang:8,qiao:9,shou:7});
 for(const id of fresh){
  assert.ok(isScroll(id));assert.equal(scrollSince(id),stanceSince);
  assert.ok(!artsFor('qing',undefined,{v:stanceSince-1}).includes(id));
 }
 assert.deepEqual(stanceState({guard:1,armor:0,charged:false}),{shou:true,qiao:false,gang:false});
 assert.deepEqual(stanceState({guard:0,armor:0,charged:true}),{shou:false,qiao:true,gang:false});
 assert.deepEqual(stanceState({guard:0,armor:0,charged:false,stanceHeavy:true}),{shou:false,qiao:false,gang:true});
 const foe={guard:1,armor:0,charged:false};
 assert.equal(stanceCounter('scrollWave',foe,v),'qiao');
 assert.equal(stanceCounter('scrollWave',foe,stanceSince-1),undefined);
 assert.equal(stanceCounter('scrollWave',foe,v,true),undefined,'首领战不判定');
 assert.equal(stanceCounter('pojun',foe,v),undefined);
 assert.equal(stanceCounter('basic',foe,v),undefined);
});

test('刚势克：伤害 ×1.15，击散伏印与蓄力',()=>{
 const plain=begin(pet('qing',['pojun']),pet('fire'));
 const countered=begin(pet('qing',['pojun']),pet('fire'));
 states(countered)[1].stanceTrick=true;
 const a=use(plain,'pojun'),b=use(countered,'pojun');
 assert.ok(Math.abs(dealt(b)/dealt(a)-1.15)<.02,`${dealt(a)} → ${dealt(b)}`);
 assert.match(b.note!,/势克/);assert.doesNotMatch(a.note??'',/势克/);
 const marked=begin(pet('qing',['pojun']),pet('fire'));
 const foe=states(marked)[1];foe.scrollMark={id:'scrollWave',level:1,factor:1};foe.charged=true;
 assert.match(use(marked,'pojun').note!,/击散伏印蓄力/);
 assert.equal(foe.scrollMark,undefined);assert.equal(foe.charged,false);
 assert.ok(!marked.steps.some(s=>s.name?.includes('回响')));
});

test('巧势克：出手前拆一层，再按 ×1.15 结算；第 66 版不拆',()=>{
 const st=begin(pet('qing',['scrollWave']),pet('fire'));
 const foe=states(st)[1];foe.guard=2;
 const step=use(st,'scrollWave');
 assert.match(step.note!,/势克·拆去护体/);assert.equal(foe.guard,0);
 const old=begin(pet('qing',['scrollWave']),pet('fire'),stanceSince-1);
 states(old)[1].guard=2;
 assert.doesNotMatch(use(old,'scrollWave').note??'',/势克/);
 assert.equal(states(old)[1].guard,2);
});

test('守势克：把对方上一手伤害的三成反震回去，最多自身上限 12%',()=>{
 const st=begin(pet('qilin',['budong']),pet('fire'));
 const [me,foe]=states(st);me.hp=Math.round(me.f.max/2);
 foe.stanceHeavy=true;foe.stanceDealt=100;
 const before=foe.hp,step=use(st,'budong');
 assert.match(step.note!,/势克·反震 30/);assert.equal(foe.hp,before-30);
 const big=begin(pet('qilin',['budong']),pet('fire'));
 const [me2,foe2]=states(big);foe2.stanceHeavy=true;foe2.stanceDealt=1e6;
 const hp=foe2.hp;use(big,'budong');assert.equal(hp-foe2.hp,Math.floor(me2.f.max*.12));
});

test('上一手决定自己的势：重击算刚，巧势或控住对方算巧；换宠和倒下清空',()=>{
 const st=begin(pet('qing',['pojun','scrollWave']),pet('fire'));
 const [me]=states(st);
 use(st,'pojun');assert.equal(me.stanceHeavy,true);assert.ok((me.stanceDealt??0)>0);
 me.cd={};use(st,'scrollWave');assert.equal(me.stanceTrick,true);assert.equal(me.stanceHeavy,undefined);
});

test('新书：碎印拳、断流斩、雷殛',()=>{
 const st=begin(pet('qilin',['stanceShatter']),pet('fire',['sanmei']));
 const foe=states(st)[1];foe.charged=true;
 const step=use(st,'stanceShatter');
 assert.ok(dealt(step)>0);assert.equal(foe.charged,false);assert.match(step.note!,/击散|碎印/);
 const cut=begin(pet('water',['stanceCut']),pet('fire',['sanmei']));
 states(cut)[1].cd.sanmei=2;
 assert.match(use(cut,'stanceCut').note!,/断流/);assert.equal(states(cut)[1].cd.sanmei,3);
 const bolt=begin(pet('dragon',['stanceBolt']),pet('fire'));
 use(bolt,'stanceBolt');assert.equal(states(bolt)[0].stanceExposed,true);
 const p=lone();p.stanceExposed=true;assert.equal(stanceTaken(p,100,false,critRule.mult),115);
});

test('新书：透甲针穿护体，卸力诀拆层并减伤，火蚀在护体时灼烧翻倍',()=>{
 const base=begin(pet('qing',['stancePierce']),pet('fire'));
 const guarded=begin(pet('qing',['stancePierce']),pet('fire'));
 const g=states(guarded)[1];g.guard=2;g.scrollGuard={id:'scrollHold',left:999,turns:2,sum:0,saved:0,used:false};
 const a=use(base,'stancePierce'),b=use(guarded,'stancePierce');
 assert.equal(b.hits!.length,3);assert.equal(g.scrollGuard,undefined,'势克先拆御势');assert.equal(g.guard,2,'护体还在，但透甲针穿过');
 assert.ok(Math.abs(dealt(b)/dealt(a)-1.15)<.03,`${dealt(a)} → ${dealt(b)}`);
 const un=begin(pet('qing',['stanceUnbind']),pet('fire'));
 const f=states(un)[1];f.guard=1;f.armor=3;
 const step=use(un,'stanceUnbind');
 assert.equal(f.guard,0);assert.equal(f.armor,0);assert.match(step.note!,/卸去对方加防/);
 assert.equal(states(un)[0].stanceSoft,true);
 const p=lone();p.stanceSoft=true;assert.equal(stanceTaken(p,100,false,critRule.mult),80);
 const fire=begin(pet('fire',['stanceCorrode']),pet('qing'));
 const target=states(fire)[1];
 if(dealt(use(fire,'stanceCorrode'))>0){assert.equal(target.burn,3);assert.equal(target.stanceCorroded,true)}
 const q=lone();q.burn=3;q.stanceCorroded=true;
 assert.equal(stanceBurn(q,10),10);q.guard=1;assert.equal(stanceBurn(q,10),20);
 q.burn=1;stanceBurn(q,10);assert.equal(q.stanceCorroded,undefined);
});

test('新书：反震甲、镜花水月、风息',()=>{
 const st=begin(pet('qilin',['stanceRecoil']),pet('fire'));
 use(st,'stanceRecoil');
 const me=states(st)[0];assert.equal(me.scrollGuard?.id,'stanceRecoil');assert.equal(me.scrollGuard?.left,Math.floor(me.f.max*.2));
 const big=Math.ceil(me.f.max*.25);
 assert.equal(interceptScroll(me,big,{},big),big-Math.round(big*.5));
 assert.equal(takeRecoil(me),Math.round(Math.round(big*.5)*.4));assert.equal(takeRecoil(me),0);
 const m=lone('water');m.hp=Math.round(m.f.max/2);
 m.scrollGuard={id:'stanceMirror',left:m.f.max,turns:2,sum:0,saved:0,used:false};
 assert.equal(interceptScroll(m,50,{},50,1.2),50,'轻击不触发');
 const hp=m.hp;assert.equal(interceptScroll(m,80,{},80,2),0);assert.equal(m.hp,hp+Math.round(m.f.max*.08));
 assert.equal(interceptScroll(m,80,{},80,2),80,'只挡一次');
 const br=begin(pet('qing',['stanceBreath']),pet('fire'));
 const b=states(br)[0];b.hp=Math.round(b.f.max/2);
 const step=use(br,'stanceBreath');
 assert.ok((step.heal??0)>=Math.round(b.f.max*.24*.98));assert.equal(b.stanceCritWard,true);
 assert.equal(stanceTaken(b,150,true,critRule.mult),100);assert.equal(b.stanceCritWard,undefined);
});

test('自动斗法：第 67 版会出现势克且可重放；第 66 版的战报不变',()=>{
 const a=pet('qing',['pojun','scrollWave']),b=pet('fire',['scrollHold','sanmei']);
 let seen=0;
 for(let seed=1;seed<=40;seed++){
  const r=fight(a,b,seed);assert.deepEqual(r,fight(a,b,seed));
  seen+=r.steps.filter(s=>s.note?.includes('势克')).length;
  assert.ok(!fight(a,b,seed,stanceSince-1).steps.some(s=>s.note?.includes('势克')));
 }
 assert.ok(seen>0);
});
