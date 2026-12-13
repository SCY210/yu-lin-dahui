import {test} from 'node:test';
import assert from 'node:assert/strict';
import {practiceFighter,practicePet,practiceLineups} from '../lib/client/pet-practice';
import {battleRulesVersion,fight,side,skillsAt,type SkillId,type FightStage,type BattleHit} from '../lib/domain/pet-battle-rules';
import {applyDuelMove,startDuel,type DuelFighter} from '../lib/domain/pet-duel-rules';
import {manualFight} from '../lib/domain/pet-manual-battle';
import {raidFight,bossFighter} from '../lib/domain/pet-raid-rules';
import {shanhaiWard,shanhaiWardSince,wardStatus} from '../lib/domain/pet-shanhai-ward';
import {isTrialKind,type BattleKind} from '../lib/domain/pet-trial';
import {petKinds} from '../lib/domain/pet-catalog';

const v=53;
function unit(kind:BattleKind,moves?:SkillId[],stage:FightStage='ascend',trial=isTrialKind(kind)){
 const p=practicePet(kind,stage,20,'calm',trial);
 if(moves)p.moves=moves;
 const f=practiceFighter(p,kind);
 return {...f,max:3000,hp:3000};
}
const kun=()=>unit('kun',['soar','swallow','wanjian','pojun']);
const play=(a:DuelFighter[],b:DuelFighter[],bv=v)=>startDuel([{playerId:'a',pets:a},{playerId:'b',pets:b}],31,bv);
const use=(st:ReturnType<typeof play>,i:0|1,skill:SkillId)=>applyDuelMove(st,i,{type:'skill',skill}).find(s=>s.move===skill)!;

test('护势只认化形实带本命技能，旧战报、同名试用、被完全替换的招式和首领战均不激活',()=>{
 assert.equal(shanhaiWardSince,v);assert.ok(battleRulesVersion>=v);
 for(const kind of ['taowu','fuzhu'] as const){
  const pet=unit(kind);
  assert.equal(side(pet,v).wardUses,0);
  assert.equal(side(pet,52).wardUses,undefined);
  assert.equal(side(pet,v,{raid:true}).wardUses,undefined);
  for(const stage of ['baby','adult'] as const)assert.equal(side(unit(kind,undefined,stage),v).wardUses,undefined);
 }
 for(const kind of ['dijiang','bifang','fuzhu','xiezhi','qiongqi','taotie','baize','feiyue'] as const)
  assert.equal(side(unit(kind,undefined,'ascend',kind==='fuzhu'||isTrialKind(kind)),v).wardUses,undefined);
 assert.ok(petKinds.includes('taowu'),'商店可获得但 V53 旧回放不变');
 assert.equal(side(unit('taowu',['twRush','twStand','pojun','budong']),v).wardUses,undefined);
 assert.equal(side(unit('taowu',['twStand','twLast','pojun','budong']),v).wardUses,undefined);
 assert.equal(side(unit('fuzhu',['basic','surge','nourish','xuanbing']),v).wardUses,undefined);
 assert.equal(side({...unit('fuzhu'),sheet:{veil:{replace:true,power:1}}},v).wardUses,undefined);
 const effect=(kind:BattleKind,bv:number)=>skillsAt(kind,'ascend',bv,isTrialKind(kind))[1].effect;
 assert.match(effect('taowu',v),/背水、万山不退/);assert.match(effect('fuzhu',v),/霜镜/);
 assert.doesNotMatch(effect('taowu',52)+effect('fuzhu',52)+effect('water',v),/霜镜|化形同带/);
});

test('实际演武场：逆骨只挡当前快方秘术，一次连击只扣一层，穿插犀冲后第二次衰减',()=>{
 const st=play([kun()],[unit('taowu')]),old=play([kun()],[unit('taowu')],52);
 const p=st.sides[1].pets[0];
 const a=use(st,0,'wanjian'),b=use(old,0,'wanjian');
 assert.equal(a.hits?.length,4);assert.match(a.note!,/逆骨.*60%.*1\/2/);
 assert.equal(p.wardUses,1);assert.match(wardStatus(p),/待犀冲/);
 for(const [i,h] of a.hits!.entries())assert.ok(Math.abs(h.damage-b.hits![i].damage*.4)<=1);
 use(st,1,'twRush');assert.ok(p.myth?.stake);assert.match(wardStatus(p),/余 1/);
 const second=use(st,0,'pojun');assert.match(second.note!,/逆骨.*25%.*2\/2/);
 assert.equal(p.wardUses,2);assert.equal(wardStatus(p),'');
 assert.equal(shanhaiWard(st.sides[0].pets[0],p,true,[],()=>({damage:8})),undefined);
 assert.equal(st.turn,1);
});

test('逆骨换宠不会刷新；没有犀冲代价、同速或慢速、普通攻击、已有护体均不触发',()=>{
 const st=play([kun(),unit('turtle')],[unit('taowu'),unit('fire')]);
 const me=st.sides[0].pets[0],p=st.sides[1].pets[0];
 const ready=()=>shanhaiWard(me,p,true,[],()=>({damage:7}));
 const speed=me.spd;me.spd=p.spd;assert.equal(ready(),undefined);
 me.spd=p.spd-1;assert.equal(ready(),undefined);me.spd=speed;
 assert.equal(shanhaiWard(me,p,false,[],()=>({damage:7})),undefined);
 p.guard=1;assert.equal(ready(),undefined);p.guard=0;
 use(st,0,'wanjian');assert.equal(p.wardUses,1);assert.equal(ready(),undefined);
 applyDuelMove(st,1,{type:'switch',to:1});use(st,0,'swallow');
 applyDuelMove(st,1,{type:'switch',to:0});assert.equal(p.wardUses,1);
 const free=use(st,0,'pojun');assert.ok(!free.note?.includes('逆骨'));assert.equal(p.wardUses,1);
 use(st,1,'twRush');assert.ok(ready());
 applyDuelMove(st,0,{type:'switch',to:1});
 assert.equal(shanhaiWard(st.sides[0].pets[1],p,true,[],()=>({damage:7})),undefined);
 use(st,1,'twStand');assert.equal(p.myth?.stake,0);assert.equal(ready(),undefined);
});

test('夫诸水镜：首次常规单击不挡，后段与穿防才挡；失手、免疫、破障不耗次，秘术只对后段衰减一次',()=>{
 const p=side(unit('fuzhu'),v),me=side(kun(),v);
 const dummy=(art:boolean,miss=false)=>{
  const hits:BattleHit[]=[],step:{note?:string}={};
  const w=shanhaiWard(me,p,art,hits,power=>miss?{damage:0,miss:true}:{damage:power})!;
  return {hit:(ignoreDef=false,breakWard=false)=>{const h=w.strike(100,{ignoreDef,breakWard});hits.push(h);return h.damage},end:()=>{w.finish(step);return step.note}};
 };
 let x=dummy(false,true);assert.equal(x.hit(true),0);assert.equal(x.end(),undefined);
 x=dummy(false);assert.equal(x.hit(true,true),100);assert.equal(x.end(),undefined);assert.equal(p.wardUses,0);
 const immune=shanhaiWard(me,p,true,[],()=>({damage:0,immune:true}))!;
 immune.strike(1,{ignoreDef:true});immune.finish({});assert.equal(p.wardUses,0);
 p.guard=1;assert.equal(shanhaiWard(me,p,false,[],()=>({damage:7})),undefined);p.guard=0;
 x=dummy(false);assert.equal(x.hit(true),75);assert.match(x.end()!,/霜镜.*25%/);
 x=dummy(true);assert.deepEqual([x.hit(),x.hit(),x.hit(),x.hit()],[100,70,70,70]);assert.match(x.end()!,/30%.*2\/2/);
 assert.equal(p.wardUses,2);
});

test('正式单挑、分步练习与托管均走同一版护势，首领和不涉及两只的对战保持原样',()=>{
 const target=unit('fuzhu'),attacker=kun();
 const next=play([attacker],[target]),old=play([attacker],[target],52);
 const a=use(next,0,'wanjian'),b=use(old,0,'wanjian');
 assert.match(a.note!,/霜镜.*50%/);assert.equal(a.hits![0].damage,b.hits![0].damage);
 for(let i=1;i<4;i++)assert.ok(Math.abs(a.hits![i].damage-b.hits![i].damage*.5)<=1);
 const team=practiceLineups([[practicePet('taowu','ascend',20)],[practicePet('tiger','ascend',20)]],1);
 let triggered=0;
 for(let seed=1;seed<=12;seed++){
  const move=[{type:'skill' as const,skill:'twRush' as const}];
  const partial=manualFight(...team,seed,v,move),whole=manualFight(...team,seed,v,move,true);
  assert.ok(whole.end);assert.deepEqual(whole.steps.slice(0,partial.steps.length),partial.steps);
  assert.deepEqual(fight(unit('dijiang'),unit('bifang'),seed,v),fight(unit('dijiang'),unit('bifang'),seed,52));
  const boss=bossFighter({kind:'tiger',level:20,name:'首领',max:2000,hp:2000,boost:2,guard:1});
  assert.deepEqual(raidFight([target],boss,seed,v),raidFight([target],boss,seed,52));
  const auto=fight(attacker,target,seed,v);
  assert.equal(fight(attacker,target,seed,52).steps.some(s=>s.note?.includes('霜镜')),false);
  triggered+=Number(auto.steps.some(s=>s.note?.includes('霜镜')));
 }
 assert.ok(triggered>0);
});
