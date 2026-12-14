import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {manualFight} from '../lib/domain/pet-manual-battle';
import {teamFight} from '../lib/domain/pet-team-battle';
import {raidFight,bossFighter} from '../lib/domain/pet-raid-rules';
import {applies} from '../lib/domain/pet-design';
import {interceptScroll,scrollTrial} from '../lib/domain/pet-practice-books';
import {afterWards,critRule,side,supportMove,tigerCrouch,type SkillId,artPower,battleRulesVersion,chargeMultiplier,fight,movesOf,skillsAt} from '../lib/domain/pet-battle-rules';
import {applyDuelMove,duelHit,startDuel,type DuelFighter,type DuelState} from '../lib/domain/pet-duel-rules';

const pet=(kind:DuelFighter['kind']):DuelFighter=>({kind,stage:'ascend',level:20,hp:500,max:500,name:kind,petId:kind});
const tiger:DuelFighter={...pet('tiger'),arts:['shenlei'],skills:{shenlei:5},moves:['crouch','storm','shenlei','swipe']};

test('第 36 版只调白虎的虎踞和九霄神雷，原有等级、冷却、其他种类及旧版技能不变',()=>{
 assert.ok(battleRulesVersion>=49);
 assert.equal(skillsAt('tiger','adult',9)[2].id,'howl');
 assert.match(skillsAt('tiger','adult',35)[2].effect,/下一击 ×2$/);
 assert.match(skillsAt('tiger','adult',36)[2].effect,/下一击 ×1\.6$/);
 assert.deepEqual(skillsAt('tiger','baby',35),skillsAt('tiger','baby'));
 assert.deepEqual(movesOf(tiger,35).map(s=>[s.id,s.cd]),movesOf(tiger).map(s=>[s.id,s.cd]));
 for(const kind of ['leopard','puni','fire','bifang'] as const)assert.equal(chargeMultiplier(kind,36),2);
 for(const lv of [1,2,3,4,5]){
  assert.equal(artPower('shenlei',lv,35,'tiger').mult,[2,2.2,2.4,2.6,2.8][lv-1]);
  assert.equal(artPower('shenlei',lv,36,'tiger').mult,[1.7,1.87,2.04,2.21,2.38][lv-1]);
  assert.deepEqual(artPower('pojun',lv,35,'tiger'),artPower('pojun',lv,36,'tiger'));
  for(const kind of ['dragon','pikachu','axolotl'] as const)
   assert.deepEqual(artPower('shenlei',lv,35,kind),artPower('shenlei',lv,36,kind));
 }
});

test('自动斗法虎踞接神雷按开战版本计算伤害和提示，旧战报原样回放',()=>{
 for(const v of [35,36]){
  const steps=fight(tiger,pet('fire'),72,v).steps.filter(x=>x.by===0&&!x.burn);
  assert.deepEqual(steps.slice(0,2).map(s=>s.move),['crouch','shenlei']);
  assert.equal(steps[0].note,v===35?'虎踞蓄势，下一击 ×2':'虎踞蓄势，下一击 ×1.6');
  assert.equal(steps[1].hits![0].damage,v===35?292:198);
 }
});

test('约战保留虎踞两回合减伤，蓄力仅改变三连击的首次命中',()=>{
 for(const v of [35,36]){
  const st=startDuel([{playerId:'a',pets:[tiger]},{playerId:'b',pets:[pet('fire')]}],1,v);
  st.turn=0;
  const me=st.sides[0].pets[0];
  const [pose]=applyDuelMove(st,0,{type:'skill',skill:'crouch'});
  assert.equal(pose.note,v===35?'虎踞蓄势，下一击 ×2':'虎踞蓄势，下一击 ×1.6');
  assert.equal(me.guard,2);
  applyDuelMove(st,1,{type:'skill',skill:'basic'});
  const [strike]=applyDuelMove(st,0,{type:'skill',skill:'storm'});
  assert.equal(me.guard,1);
  assert.deepEqual(strike.hits!.map(h=>h.damage),[v===35?50:40,22,19]);
  assert.equal(me.charged,false);
 }
});

const modern=tigerCrouch.since;
function match(v:number=modern,mine:DuelFighter=tiger,raid=false){
 const st=startDuel([{playerId:'a',pets:[mine]},{playerId:'b',pets:[pet('fire')]}],1,v,raid?{raid:true}:undefined);
 st.turn=0;return st;
}
const cast=(st:DuelState,skill:SkillId)=>applyDuelMove(st,st.turn,{type:'skill',skill})[0];
function pose(v:number=modern){
 const st=match(v);cast(st,'crouch');cast(st,'basic');return st;
}
const manualMoves=[{type:'skill',skill:'crouch'},{type:'skill',skill:'storm'}] as const;

test('新版虎踞：只改白虎成年起的原招，保留冷却、三连、共用技能和首领',()=>{
 assert.ok(battleRulesVersion>=modern);
 const old=skillsAt('tiger','ascend',62),now=skillsAt('tiger','ascend',modern);
 assert.deepEqual(now,old.map(s=>s.id==='crouch'?{...s,effect:now[2].effect}:s));
 assert.match(now[2].effect,/20%.*首个命中段 ×1\.5/);
 assert.match(old[2].effect,/两回合受伤减半，下一击 ×1\.6/);
 assert.deepEqual(skillsAt('tiger','baby',modern),skillsAt('tiger','baby',62));
 assert.equal(chargeMultiplier('tiger',modern),1.5);
 assert.equal(chargeMultiplier('tiger',modern,true),1.6);
 for(const kind of ['leopard','puni'] as const){
  const me=side(pet(kind),modern),step:{note?:string}={};
  supportMove('crouch',me,step,modern);
  assert.deepEqual([me.guard,me.charged,me.tiger],[2,true,undefined]);assert.match(step.note!,/下一击 ×2/);
 }
 const raid=match(modern,tiger,true);
 assert.match(cast(raid,'crouch').note!,/下一击 ×1\.6/);
 assert.equal(raid.sides[0].pets[0].guard,2);assert.equal(raid.sides[0].pets[0].tiger,undefined);
 const boss=bossFighter({kind:'leopard',name:'雪',level:25,hp:2000,max:2000,boost:1,guard:2});
 for(const seed of [1,8,9,26])assert.deepEqual(raidFight([tiger,pet('water')],boss,seed,modern),raidFight([tiger,pet('water')],boss,seed,62));
});

test('满修破军仍按原倍率和会心；三连全中、首段失手和被闪避都只增幅第一个命中段',()=>{
 const expected=[38,22,19];
 const st=pose();
 assert.deepEqual(cast(st,'storm').hits!.map(h=>h.damage),expected);
 assert.equal(st.sides[0].pets[0].tiger,undefined);
 for(const dodge of [false,true]){
  const s=pose(),plain=structuredClone(s);
  delete plain.sides[0].pets[0].tiger;
  for(const z of [s,plain]){
   if(dodge)z.sides[1].pets[0].dodge=true;
   else z.rng=7; // 此种子第一段失手，第二、三段命中。
  }
  const boosted=cast(s,'storm').hits!,base=cast(plain,'storm').hits!;
  assert.equal(boosted[0].miss,true);assert.equal(boosted[0].missReason,dodge?'dodge':'accuracy');
  assert.ok(base[1].damage>0);assert.ok(Math.abs(boosted[1].damage-base[1].damage*1.5)<=1);
  assert.ok(base[2].damage>0);assert.deepEqual(boosted[2],base[2]);
 }
 const power=artPower('pojun',5,modern,'tiger');
 assert.deepEqual(power,{mult:2.9,crit:.45});
 assert.equal((power.mult!*tigerCrouch.power*critRule.mult).toFixed(3),'6.525');
});

test('整招全空、免疫、纯辅助和换宠不把蓄力带给下一招，跳过行动只到期护体',()=>{
 for(const event of ['miss','immune','support']){
  const s=pose(),me=s.sides[0].pets[0],other=s.sides[1].pets[0];
  if(event==='miss')other.dodge=true;
  if(event==='immune')other.clear=2;
  if(event==='support')me.f={...me.f,sheet:{swipe:{replace:true,status:'armor',turns:2}}};
  assert.match(cast(s,'swipe').note!,/蓄力消散/);
  assert.equal(me.tiger,undefined);assert.equal(me.charged,false);
 }
 const switched=pose();switched.sides[0].pets.push(match(modern,pet('dragon')).sides[0].pets[0]);
 applyDuelMove(switched,0,{type:'switch',to:1});
 assert.equal(switched.sides[0].pets[0].tiger,undefined);
 const stunned=pose(),me=stunned.sides[0].pets[0];me.stunned=true;
 assert.equal(cast(stunned,'storm').kind,'skip');
 assert.equal(me.tiger,'ready');assert.equal(afterWards(100,me,modern),100);
 cast(stunned,'basic');assert.match(cast(stunned,'storm').note!,/首个命中段/);assert.equal(me.tiger,undefined);
});

test('虎踞不叠半伤护体和御势，不削已有护体，破障照常穿，防护反制仍识别',()=>{
 const st=match(),me=st.sides[0].pets[0],foe=st.sides[1].pets[0];
 me.guard=3;cast(st,'crouch');assert.equal(me.guard,2);assert.equal(afterWards(100,me,modern),50);
 assert.equal(afterWards(100,me,modern,true),100);
 me.guard=0;assert.equal(afterWards(100,me,modern),80);
 assert.ok(applies({replace:true,trigger:'guarded'},foe,me,me.hp,[],()=>0));
 const shield=()=>({id:'scrollHold' as const,left:90,turns:2,sum:0,saved:0,used:false});
 for(const [raw,expected] of [[100,80],[160,80],[300,210],[500,400]]){
  me.scrollGuard=shield();
  assert.equal(interceptScroll(me,raw*.8,{},raw),expected);
  assert.equal(interceptScroll(me,raw,{breakWard:true},raw),raw);
 }
 me.scrollGuard=shield();me.guard=1;
 assert.equal(interceptScroll(me,100,{},200),100);assert.equal(me.scrollGuard.used,false);
 // 带真实揽岳进入约战：先起御势，再用虎踞，第二次对方行动时正好重叠。
 const both=match(modern,{...tiger,arts:['scrollHold'],skills:{scrollHold:5},moves:['crouch','storm','scrollHold','swipe']});
 both.rng=0;
 cast(both,'scrollHold');cast(both,'basic');cast(both,'crouch');
 assert.equal(both.sides[0].pets[0].scrollGuard?.id,'scrollHold');
 const hit=(power:number,breakWard=false)=>{
  const s=structuredClone(both);
  return duelHit(s,s.sides[1].pets[0],s.sides[0].pets[0],power,{breakWard}).damage;
 };
 assert.equal(hit(1,true),29);assert.equal(hit(1),23); // 小伤只吃虎踞。
 assert.equal(hit(10,true),292);assert.equal(hit(10),202); // 大伤由揽岳抵 90，不能再乘 0.8。
});

test('宗主只调冷却和治疗时仍有虎踞，整招替换不赠护体或蓄力',()=>{
 const kept=match(modern,{...tiger,hp:300,sheet:{crouch:{replace:false,cool:5,heal:10}}});
 const [m]=movesOf(kept.sides[0].pets[0].f,modern).filter(s=>s.id==='crouch');
 assert.match(m.effect,/首个命中段/);assert.equal(m.cd,5);
 assert.equal(cast(kept,'crouch').heal,50);assert.equal(kept.sides[0].pets[0].tiger,'guard');
 const edited=match(modern,{...tiger,sheet:{crouch:{replace:true,power:1,cool:4}}});
 assert.ok(cast(edited,'crouch').hits![0].damage>0);
 assert.equal(edited.sides[0].pets[0].tiger,undefined);
 assert.doesNotMatch(movesOf(edited.sides[0].pets[0].f,modern).find(s=>s.id==='crouch')!.effect,/虎踞|减伤|蓄力/);
});

test('自动、手动、团体、演武、已开局房间同一版本；旧战报的完整输出保持不动',()=>{
 const fire=pet('fire'),water=pet('water'),turtle=pet('turtle');
 const team=(v:number)=>teamFight([tiger,water],[fire,turtle],8,v);
 const auto=(v:number)=>fight(tiger,fire,9,v);
 const manual=(v:number)=>manualFight([tiger],[fire],1,v,manualMoves);
 const training=manualFight([tiger],[fire],1,modern,manualMoves,false,scrollTrial);
 const result=manual(modern);assert.deepEqual(training.steps,result.steps);
 assert.deepEqual(result.steps.filter(x=>x.by===0&&x.move==='storm')[0].hits!.map(h=>h.damage),[33,19,19]);
 assert.deepEqual(result.steps.filter(x=>x.by===1).map(s=>s.hits?.[0].damage),[30,25,40]);
 assert.equal(auto(modern).steps.find(s=>s.move==='shenlei')!.hits![0].damage,218);
 assert.equal(team(modern).steps.find(s=>s.move==='shenlei')!.hits![0].damage,177);
 const room=JSON.parse(JSON.stringify(pose(62))) as DuelState;
 assert.deepEqual(cast(room,'storm').hits!.map(h=>h.damage),[40,22,19]);assert.equal(room.sides[0].pets[0].guard,1);
 for(const [v,expect] of [
  [35,'4c9d7cd357b210ca2f0e8993b039c78e2f6a3e0566445ba67a1fb28b2ef5ce4b'],
  [36,'fd601d65350856a133c5af3f82a5bacd9026b1585541fe965a023aa79360f6a0'],
  [61,'ec62af88001bbfd7b7ee2ecea021369f52cff482faef63d2d10694a63bc94f09'],
  [62,'84fd463b24db4832e138095e1c27508bd2201182cd3472919cadeea92ffc535b']
 ] as const){
  const s=pose(v);cast(s,'storm');
  assert.equal(createHash('sha256').update(JSON.stringify([auto(v),s,manual(v),team(v)])).digest('hex'),expect);
 }
});
