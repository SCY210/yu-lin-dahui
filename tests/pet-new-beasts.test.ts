import test from 'node:test';
import assert from 'node:assert/strict';
import {battleRulesVersion,fight,movesOf,petMaxHp,side,type BattleHit,type BattleStep,type Side} from '../lib/domain/pet-battle-rules';
import {applyDuelMove,startDuel} from '../lib/domain/pet-duel-rules';
import {castMyth,mythAfter,mythBegin,mythDefense,mythHint,mythOpening,mythSkills,mythStance,mythStatus,mythStrip,observeMyth,type MythMove} from '../lib/domain/pet-myths';
import {stanceState,stanceHelp,stanceBonus} from '../lib/domain/pet-stances';
import {designBeasts,manualGiftKind,petCatalog,petEggOdds,petKunlunEggOdds,petPokeEggOdds,petRarity,petShanhaiEggOdds} from '../lib/domain/pet-catalog';
import {isTrialKind,type BattleKind as PetKind} from '../lib/domain/pet-trial';

const kinds=designBeasts.map(p=>p.id);
const fighter=(kind:PetKind,max=petMaxHp(kind,'ascend',20))=>({kind,stage:'ascend' as const,hp:max,max,level:20,name:kind,petId:kind});
const unit=(kind:PetKind)=>side(fighter(kind,1000),battleRulesVersion);
function cast(me:Side,id:MythMove,foe=unit('tiger'),damage=10,opts:{breakWard?:boolean}[]=[]){
 const step:Pick<BattleStep,'note'|'heal'>={},hits:BattleHit[]=[];
 castMyth(me,foe,id,1,step,hits,(_n,o)=>{opts.push(o??{});foe.hp=Math.max(0,foe.hp-damage);return {damage}});
 return {...step,hits};
}
const move=(me:Side,id:string)=>mythSkills[me.f.kind as keyof typeof mythSkills].find(s=>s.id===id)!;

test('五只新灵宠只能宗主赠蛋，不进任何灵蛋池，正式斗法直接走本命机制',()=>{
 assert.deepEqual(kinds,['huodou','wenyao','feilian','dangkang','kui']);
 const pooled=new Set([...petEggOdds,...petPokeEggOdds,...petKunlunEggOdds,...petShanhaiEggOdds].map(o=>o.kind));
 for(const kind of kinds){
  assert.equal(petCatalog.find(p=>p.id===kind)?.pool,'gift');
  assert.ok(manualGiftKind(kind));assert.ok(!pooled.has(kind));
  assert.equal(petRarity[kind],'SP');assert.ok(isTrialKind(kind));
  assert.ok(unit(kind).myth,kind);assert.equal(unit(kind).myth!.phase,mythOpening(kind));
  assert.ok(mythStatus(unit(kind)).length>0);
 }
 assert.equal(mythOpening('kui'),3);
});

test('祸斗：吞焰把对方的灼烧换成火囊和气血，别人烧它当场吞下，燎天花光火囊',()=>{
 const me=unit('huodou'),foe=unit('tiger');
 foe.burn=2;foe.burnBy='spark';me.hp=500;
 const gulp=cast(me,'hdGulp',foe);
 assert.equal(foe.burn,0);assert.equal(me.myth!.phase,2);assert.equal(gulp.heal,80);
 assert.equal(mythStance(me),'qiao','两个火囊算蓄力');
 me.burn=3;me.burnBy='spark';observeMyth(me,{id:'spark',cd:3},me.hp,{});
 assert.equal(me.burn,0);assert.equal(me.myth!.phase,3);
 assert.match(mythHint(me,foe,move(me,'hdBite')),/喷三个火囊/);
 cast(me,'hdBlaze',foe);assert.equal(me.myth!.phase,0);
 assert.match(mythHint(me,foe,move(me,'hdGulp')),/无火可吞/);
});

test('文鳐：夜跃腾空减伤，腾空时穿浪越过护体，下一手出完落回水里',()=>{
 const me=unit('wenyao'),foe=unit('turtle');
 cast(me,'wyLeap',foe);assert.equal(me.myth!.phase,1);assert.equal(mythDefense(me),.8);assert.equal(mythStance(me),'qiao');
 const opts:{breakWard?:boolean}[]=[];
 cast(me,'wyDive',foe,10,opts);assert.equal(opts[0].breakWard,true);
 mythAfter(me,'wyDive',[{damage:10}],false,{});assert.equal(me.myth!.phase,0);assert.equal(mythDefense(me),1);
 const ground:{breakWard?:boolean}[]=[];cast(me,'wyDive',foe,10,ground);assert.equal(ground[0].breakWard,undefined);
});

test('飞廉：换招打中涨风势，重复同招或整招落空就散，势克直接满三层',()=>{
 const me=unit('feilian'),step={note:''};
 const turn=(id:string,hits=[{damage:5}],counter=false)=>{mythBegin(me);mythAfter(me,id,hits,counter,step)};
 turn('flPeck');turn('flGale');assert.equal(me.myth!.phase,2);
 turn('flGale');assert.equal(me.myth!.phase,0,'重复同一招');
 turn('flPeck');turn('pojun',[{damage:0,miss:true}] as never);assert.equal(me.myth!.phase,0,'整招落空');
 turn('wanjian',[{damage:9}],true);assert.equal(me.myth!.phase,3,'势克');
 mythBegin(me);mythBegin(me);assert.equal(me.myth!.phase,0,'被控住没出成招');
});

test('当康：重击和伏垄期间挨打囤谷，谷越多越硬；巧势克先拆伏垄',()=>{
 const me=unit('dangkang');
 me.hp=900;observeMyth(me,{id:'basic',cd:0},950,{});assert.equal(me.myth!.phase,0,'小伤不囤');
 observeMyth(me,{id:'pojun',cd:3},1100,{});assert.equal(me.myth!.phase,1);
 cast(me,'dkBrace');assert.ok(me.myth!.brace);assert.equal(mythStance(me),'shou');
 assert.ok(stanceState(me as never).shou);
 assert.ok(Math.abs(mythDefense(me)-.96*.8)<1e-9);
 observeMyth(me,{id:'basic',cd:0},me.hp+5,{});assert.equal(me.myth!.phase,2,'伏垄期间挨打必囤');
 assert.equal(mythStrip(me),'伏垄');assert.equal(me.myth!.brace,undefined);
 me.hp=500;const feast=cast(me,'dkFeast');assert.equal(feast.heal,120);assert.equal(me.myth!.phase,0);
});

test('夔牛：开场满鼓，独足踏回气，出入风雨耗两点，雷音震散对方的蓄力',()=>{
 const me=unit('kui'),foe=unit('tiger');
 assert.match(mythHint(me,foe,move(me,'kuStep')),/鼓气已满/);
 cast(me,'kuStorm',foe);assert.equal(me.myth!.phase,1);
 foe.charged=true;cast(me,'kuRoar',foe);assert.equal(foe.charged,false);assert.equal(me.myth!.phase,0);
 assert.match(mythHint(me,foe,move(me,'kuDrum')),/鼓气已竭/);
 cast(me,'kuStep',foe);assert.equal(me.myth!.phase,1);
});

test('首领战不判三势，新五只自己的计数照常走；自动斗法能打完且可重放',()=>{
 const st=startDuel([{playerId:'A',pets:[fighter('feilian')]},{playerId:'B',pets:[fighter('tiger')]}],7,battleRulesVersion,{raid:true});
 const fl=st.sides[0].pets[0];let peak=0;
 for(let i=0;i<12&&!st.end;i++){
  const who=st.turn as 0|1,me=st.sides[who].pets[0];
  if(who===1){applyDuelMove(st,1,{type:'skill',skill:movesOf(me.f).find(s=>!me.cd[s.id])!.id});continue}
  const id=(['flGale','flEight','flCalm','flPeck'] as const).find(x=>!me.cd[x]&&x!==me.myth?.own)!;
  applyDuelMove(st,0,{type:'skill',skill:id});
  peak=Math.max(peak,fl.myth?.phase??0);
 }
 assert.ok(peak>=2,'首领战里风势也会涨');
 for(const a of kinds)for(const b of kinds){
  const x=fight(fighter(a),fighter(b),3,battleRulesVersion),y=fight(fighter(a),fighter(b),3,battleRulesVersion);
  assert.deepEqual(x,y);assert.ok(x.steps.length>0);
 }
});

test('三势说明里的倍率和实际一致',()=>{
 assert.equal(stanceBonus,1.15);
 assert.match(stanceHelp,/这招伤害 ×1\.15/);
});
