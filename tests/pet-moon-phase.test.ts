import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {test} from 'node:test';
import {battleRulesVersion,fight,movesOf,side,skillDamageFactor,type SkillId} from '../lib/domain/pet-battle-rules';
import {applyDuelMove,duelHit,startDuel,type DuelFighter,type DuelState} from '../lib/domain/pet-duel-rules';
import {manualFight} from '../lib/domain/pet-manual-battle';
import {moonHint,moonPhase,moonStatus} from '../lib/domain/pet-moon-phase';
import {scrollTrial} from '../lib/domain/pet-practice-books';
import {teamFight} from '../lib/domain/pet-team-battle';

const v=moonPhase.since;
const pet=(kind:DuelFighter['kind']):DuelFighter=>({kind,level:25,stage:'ascend',hp:1200,max:2000,name:kind,petId:kind});
const moon=pet('moon'),dragon=pet('dragon');
const fullBook:DuelFighter={...moon,arts:['scrollHold'],moves:['lull','mend','fullmoon','scrollHold']};
const room=(foe=dragon,own=moon,version:number=v)=>{
 const st=startDuel([{playerId:'m',pets:[own,pet('fire')]},{playerId:'d',pets:[foe,pet('water')]}],0,version);
 st.turn=0;return st;
};
const mine=(st:DuelState)=>st.sides[0].pets[0];
const enemy=(st:DuelState)=>st.sides[1].pets[0];
const cast=(st:DuelState,skill:SkillId)=>applyDuelMove(st,st.turn,{type:'skill',skill});
const ready=()=>({qinghui:true,yuehua:true} as const);
const combo=(['lull','mend','fullmoon'] as const).map(skill=>({type:'skill' as const,skill}));
const digest=(obj:unknown)=>createHash('sha256').update(JSON.stringify(obj)).digest('hex');

test('月相：只给化形三招齐全的月兔；可以换软拍，不能用替换招、两本秘术或非本场技能绕过',()=>{
 assert.ok(battleRulesVersion>=v);
 for(const f of [moon,fullBook])assert.deepEqual(side(f,v).moon,{});
 for(const stage of ['baby','adult'] as const)assert.equal(side({...moon,stage},v).moon,undefined);
 for(const kind of ['feiyue','baize','dragon'] as const)assert.equal(side(pet(kind),v).moon,undefined);
 for(const dropped of ['lull','mend','fullmoon'] as const){
  assert.equal(side({...fullBook,moves:['basic',...fullBook.moves!.filter(x=>x!==dropped)]},v).moon,undefined);
  assert.equal(side({...moon,sheet:{[dropped]:{replace:true,power:1.2}}},v).moon,undefined);
 }
 assert.equal(side({...moon,arts:['scrollHold','pojun'],moves:['lull','fullmoon','scrollHold','pojun']},v).moon,undefined);
 for(const power of [0,1.25,2.5])assert.equal(side({...moon,sheet:{fullmoon:{replace:false,power}}},v).moon,undefined);
 assert.deepEqual(side({...moon,sheet:{fullmoon:{replace:false,cool:4},mend:{replace:false,heal:15}}},v).moon,{});
 assert.equal(side(moon,v-1).moon,undefined);
 assert.equal(side(moon,v,{raid:true}).moon,undefined);
 assert.equal(side({...moon,bulk:2},v).moon,undefined);
});

test('清辉只有造成正伤且成功施加或刷新削攻才得印；落空原先仍减攻的行为、透明和圣洁魂印保留',()=>{
 const st=room();enemy(st).weak=1;cast(st,'lull');assert.equal(enemy(st).weak,3);
 assert.deepEqual(mine(st).moon,{qinghui:true});
 cast(st,'claw');mine(st).cd={};cast(st,'lull');
 assert.deepEqual(mine(st).moon,{qinghui:true});assert.equal(st.steps.filter(x=>x.note?.includes('获得清辉印')).length,1);
 for(const which of ['miss','immune','purity','down']){
  const s=room(which==='purity'?pet('puni'):dragon);
  if(which==='miss')enemy(s).dodge=true;
  if(which==='immune')enemy(s).clear=1;
  if(which==='down')enemy(s).hp=1;
  const hit=cast(s,'lull')[0].hits![0];
  if(which==='miss'){assert.equal(hit.miss,true);assert.equal(enemy(s).weak,3)}
  if(which==='immune')assert.equal(hit.immune,true);
  if(which==='purity'){assert.ok(hit.damage>0);assert.equal(enemy(s).weak,0)}
  if(which==='down')assert.equal(enemy(s).hp,0);
  assert.deepEqual(mine(s).moon,{});
 }
});

test('月华印只认本招挡下的有效直击；不是每段一印，不认空转、别的护体、近零伤害、破障或免疫',()=>{
 const st=room(pet('tiger'));cast(st,'mend');
 assert.deepEqual(mine(st).moon,{watching:true});
 const action=cast(st,'storm')[0];
 assert.equal(action.hits!.length,3);assert.equal(action.note?.match(/月华印/g)?.length,1);
 assert.deepEqual(mine(st).moon,{yuehua:true});
 for(const which of ['support','guard','small','breakWard','immune','dodge','echo']){
  const s=room(),p=mine(s);
  if(which==='guard')p.guard=2;
  cast(s,'mend');
  if(which==='support')cast(s,'scale');
  else if(which==='breakWard'||which==='echo'||which==='small'){
   const hit=duelHit(s,enemy(s),p,which==='small'?.00001:1,{breakWard:which==='breakWard'},which==='echo');
   assert.ok(hit.damage>0);
  }else{
   if(which==='immune')p.clear=1;
   if(which==='dodge')p.dodge=true;
   cast(s,'claw');
  }
  assert.equal(p.moon?.yuehua,undefined,which);
  if(which==='support'){
   cast(s,'basic');assert.deepEqual(p.moon,{});cast(s,'claw');assert.deepEqual(p.moon,{});
  }
 }
});

test('月华与揽岳按原护体优先；揽岳独挡不送印，伏印回响、中毒及镜影反伤不算直击',()=>{
 const s=room(dragon,{...fullBook,max:200,hp:200});
 cast(s,'scrollHold');enemy(s).atk*=3;
 const strike=cast(s,'claw')[0];assert.match(strike.note!,/揽岳减伤/);assert.deepEqual(mine(s).moon,{});
 const guarded=room(dragon,fullBook);cast(guarded,'scrollHold');cast(guarded,'scale');
 assert.ok(mine(guarded).scrollGuard);
 cast(guarded,'mend');const hit=cast(guarded,'claw')[0];assert.match(hit.note!,/获得月华印/);assert.doesNotMatch(hit.note!,/揽岳减伤/);
 const echo=room({...dragon,arts:['scrollWave'],moves:['claw','scale','thunder','scrollWave']});echo.turn=1;
 cast(echo,'scrollWave');mine(echo).burn=1;mine(echo).burnBy='coil';
 const turn=cast(echo,'mend');
 assert.ok(turn.some(x=>x.name?.includes('回响')&&x.hits?.[0].damage));assert.ok(turn.some(x=>x.name==='中毒'&&x.burn));
 assert.equal(mine(echo).moon?.yuehua,undefined);
 const mirror=room(pet('darkfox'),{...moon,sheet:{mend:{replace:false,power:1}}});
 enemy(mirror).mirror={mark:{id:'mend',name:'月华',turns:2}};
 const reply=cast(mirror,'mend');
 assert.ok(reply.some(x=>x.kind==='passive'&&x.hits?.[0].damage));assert.equal(mine(mirror).moon?.yuehua,undefined);
});

test('双印先后不限，满月只替换基础倍率并按原修炼计算；不改先手、冷却、护体、段数和伤害随机序列',()=>{
 const st=room();cast(st,'mend');cast(st,'claw');cast(st,'lull');cast(st,'scale');
 assert.deepEqual(mine(st).moon,ready());assert.match(moonStatus(mine(st)),/下次满月强化/);
 assert.match(moonHint(mine(st),'fullmoon'),/1\.85/);
 assert.match(moonHint(mine(st),'fullmoon',1.15),/修炼后 ×2\.1275/);
 const a={...moon,skills:{fullmoon:5}},m=room(dragon,a),o=room(dragon,a,62);
 mine(m).moon=ready();enemy(m).guard=enemy(o).guard=1;
 assert.equal(skillDamageFactor(5,v,'moon'),1.15);
 assert.deepEqual(movesOf(a,v).map(x=>x.cd),movesOf(a,62).map(x=>x.cd));
 assert.equal(mine(m).spd,mine(o).spd);
 const ref=structuredClone(m);
 const hit=duelHit(ref,mine(ref),enemy(ref),2.1275,{move:'fullmoon'});
 const empowered=cast(m,'fullmoon')[0],plain=cast(o,'fullmoon')[0];
 assert.deepEqual(empowered.hits,[hit]);assert.ok(hit.damage>plain.hits![0].damage);
 assert.equal(m.rng,o.rng);assert.deepEqual(mine(m).cd,mine(o).cd);
 assert.deepEqual(mine(m).moon,{});assert.match(empowered.note!,/消耗双印/);
 assert.equal(enemy(m).guard,1);
 // 涅槃、轮回等复活会覆盖本招备注，不能覆盖强化满月的显示名。
 const rise=room(pet('phoenix'));mine(rise).moon=ready();enemy(rise).hp=1;
 const both=cast(rise,'fullmoon')[0];
 assert.equal(both.name,'满月·双印');assert.ok(both.rise);assert.equal(both.note,'涅槃重生');
 assert.deepEqual(mine(rise).moon,{});
});

test('没有实际行动不耗印，放出满月后即便落空或免疫仍耗双印；单印不消耗，主动换下才清空',()=>{
 for(const skipped of ['stunned','foiled','puniBlocked'] as const){
  const st=room();mine(st).moon=ready();mine(st)[skipped]=true;
  cast(st,'fullmoon');assert.deepEqual(mine(st).moon,ready());assert.equal(mine(st).cd.fullmoon,undefined);
 }
 for(const miss of ['dodge','immune']){
  const st=room();mine(st).moon=ready();if(miss==='dodge')enemy(st).dodge=true;else enemy(st).clear=1;
  const step=cast(st,'fullmoon')[0];assert.equal(step.hits![0].damage,0);assert.deepEqual(mine(st).moon,{});
  assert.match(step.note!,/消耗双印/);
 }
 const st=room();mine(st).moon={qinghui:true};cast(st,'fullmoon');assert.deepEqual(mine(st).moon,{qinghui:true});
 applyDuelMove(st,1,{type:'switch',to:1});assert.deepEqual(mine(st).moon,{qinghui:true});
 applyDuelMove(st,0,{type:'switch',to:1});assert.deepEqual(mine(st).moon,{});
});

test('自动、团体、自己出招、演武共用月相；已开局房间和旧战报按第 62 版逐字复演',()=>{
 const old=fight(moon,dragon,0,62),cur=fight(moon,dragon,0,v);
 assert.equal(digest(old),'177c0597c4f04490b1d911e9a4c18251249a1bb80d0163fc22e46d40548ba6c5');
 assert.equal(digest(teamFight([moon],[dragon],0,62)),'c91768be25146b9fc577d27b500d07174032fa1164b785c42ae0ff09ce73842e');
 assert.equal(digest(manualFight([moon],[dragon],0,62,combo)),'b11158af4836a4cdb9bfcea808dea71cea32e238126227ecc2ae24dcc84a3e56');
 assert.equal(cur.steps[4].hits![0].damage,60);assert.equal(old.steps[4].hits![0].damage,49);
 assert.match(cur.steps[4].note!,/满月基础 ×1\.85/);
 assert.ok(teamFight([moon],[dragon],0,v).steps.some(x=>x.note?.includes('消耗双印')));
 for(const trial of [undefined,scrollTrial] as const){
  const manual=manualFight([moon],[dragon],0,v,combo,false,trial);
  assert.equal(manual.steps[4].hits![0].damage,71);assert.deepEqual(mine(manual).moon,{});
  assert.deepEqual(manual,manualFight([moon],[dragon],0,v,combo,false,trial));
 }
 const st=room(dragon,moon,62);cast(st,'lull');cast(st,'claw');cast(st,'mend');
 const saved=JSON.parse(JSON.stringify(st)) as DuelState;
 cast(saved,'roar');cast(saved,'fullmoon');assert.equal(mine(saved).moon,undefined);
 assert.ok(!saved.steps.some(x=>/双印|月华印|清辉印/.test(x.note??'')));
});

test('旧房按第 64 版同场复演；月华能挡住虎踞三连击，双方只各触发一次且不更改前四步实际伤害',()=>{
 const old=room(pet('tiger'),moon,64),cur=room(pet('tiger'));
 const run=(s:DuelState)=>{
  cast(s,'lull');cast(s,'crouch');cast(s,'mend');
  const resumed=JSON.parse(JSON.stringify(s)) as DuelState;
  assert.equal(enemy(resumed).tiger,'guard');
  const strike=cast(resumed,'storm')[0];
  assert.match(strike.note!,/首个命中段 ×1\.5/);assert.equal(strike.hits!.length,3);
  assert.equal(enemy(resumed).tiger,undefined);return resumed;
 };
 const a=run(old),b=run(cur);
 assert.deepEqual(a.steps.map(s=>s.hits),b.steps.map(s=>s.hits));assert.equal(a.rng,b.rng);
 assert.equal(mine(a).moon,undefined);assert.deepEqual(mine(b).moon,ready());
 assert.equal(b.steps.at(-1)!.note!.match(/获得月华印/g)?.length,1);
 const plain=cast(a,'fullmoon')[0],charged=cast(b,'fullmoon')[0];
 assert.equal(plain.name,'满月');assert.equal(charged.name,'满月·双印');
 assert.ok(charged.hits![0].damage>plain.hits![0].damage);assert.equal(a.rng,b.rng);
});
