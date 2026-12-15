import assert from 'node:assert/strict';
import test from 'node:test';
import {practiceFighter,practicePet,practiceSkills} from '../lib/client/pet-practice';
import {
 isXiongshuiPet,manualGiftKind,petDrawPool,petEggOdds,petGiftKinds,petGrade,petInfo,petKinds,petKunlunEggOdds,
 petPokeEggOdds,petRaidKinds,petRareKinds,petRarity,petShanhaiEggOdds,type PetKind,
} from '../lib/domain/pet-catalog';
import {
 battleRulesVersion,elementsOf,fight,moveElement,movesOf,side,strikeSteps,type BattleHit,type FightStage,type Side,type SkillId,
} from '../lib/domain/pet-battle-rules';
import {applyDuelMove,startDuel,type DuelFighter} from '../lib/domain/pet-duel-rules';
import {teamFight} from '../lib/domain/pet-team-battle';
import {
 bind,castXiongshui,isBeast,isBound,xiongshui,xiongshuiAfter,xiongshuiBossKit,xiongshuiDefend,xiongshuiHealTax,xiongshuiKinds,
 xiongshuiLeave,xiongshuiSince,xiongshuiStart,xiongshuiStatus,xiongshuiTaken,xiongshuiUnload,type XiongshuiMove,
} from '../lib/domain/pet-xiongshui';

const v=xiongshuiSince;
const fighter=(kind:PetKind,stage:FightStage='ascend',id:string=kind)=>practiceFighter(practicePet(kind,stage,20),id);
const at=(kind:PetKind,stage:FightStage='ascend',hp?:number)=>{const p=side(fighter(kind,stage),v);if(hp!==undefined)p.hp=hp;return p};
/** 用固定的 strike 结算一招，看机制而不看随机伤害。 */
function cast(me:Side,foe:Side,id:XiongshuiMove,hit:BattleHit={damage:10},mult=1){
 const step:{note?:string;heal?:number}={},hits:BattleHit[]=[],powers:number[]=[],opts:unknown[]=[];
 castXiongshui(me,foe,id,mult,step,hits,(p,o)=>{powers.push(p);opts.push(o);if(hit.damage)foe.hp=Math.max(0,foe.hp-hit.damage);return hit});
 return {...step,hits,powers,opts};
}

test('凶水八宠登记：首领战奖励，宗主不能单独赠送，不进任何蛋池；第 70 版起',()=>{
 assert.equal(v,70);assert.ok(battleRulesVersion>=v);
 assert.deepEqual([...xiongshuiKinds],['fengxi','dafeng','xiushe','yayu','zaochi','jiuying','jinwu','tiangou']);
 const names={fengxi:['封豨','石墩','土'],dafeng:['大风','阿飙','风'],xiushe:['修蛇','巴巴','水'],yayu:['猰貐','赤面','火'],
  zaochi:['凿齿','阿凿','雷'],jiuying:['九婴','九九','水火'],jinwu:['金乌','阳阳','火'],tiangou:['天狗','月饼','风']} as const;
 for(const kind of xiongshuiKinds){
  const [label,name,element]=names[kind];
  assert.deepEqual(petInfo(kind),{id:kind,label,name,element,pool:'gift'});
  assert.ok(petKinds.includes(kind)&&petGiftKinds.includes(kind)&&isXiongshuiPet(kind));
  assert.ok(!manualGiftKind(kind),kind+' 宗主不能单独赠送');
  for(const pool of [petDrawPool,petRareKinds,petRaidKinds])assert.ok(!pool.includes(kind));
  for(const pool of [petEggOdds,petKunlunEggOdds,petPokeEggOdds,petShanhaiEggOdds])assert.ok(!pool.some(o=>o.kind===kind));
  assert.equal(petRarity[kind],kind==='jiuying'||kind==='jinwu'?'SP':'SR');
  assert.equal(petGrade[kind],kind==='jiuying'||kind==='jinwu'?'金':'红');
  // 新系数从第 70 版起，旧版本不会用到
  assert.equal(side(fighter(kind),v-1).xs,undefined);
  assert.ok(side(fighter(kind),v).xs);
 }
 assert.deepEqual(elementsOf('jiuying'),['水','火']);
});

test('逐阶解锁两到四招，第一招无属性；九婴两种吐息各固定一系，齐吐跟多数系',()=>{
 for(const kind of xiongshuiKinds)for(const [stage,n] of [['baby',2],['adult',3],['ascend',4]] as const){
  const skills=practiceSkills(practicePet(kind,stage,20));
  assert.equal(skills.length,n);assert.equal(skills[0].cd,0);
  assert.equal(moveElement(fighter(kind,stage),skills[0].id,v),undefined);
 }
 const jy=fighter('jiuying');
 assert.equal(moveElement(jy,'jyFrost',v),'水');assert.equal(moveElement(jy,'jyBlaze',v),'火');
 const p=side(jy,v),thunder=side(fighter('zaochi'),v),water=side(fighter('xiushe'),v);
 assert.deepEqual(p.xs,{water:5,fire:4,cut:0});
 assert.deepEqual(xiongshuiDefend(p),['水','火']);
 // 平衡时按水火双系挨打：水打它算同系不克；多数是火时才被水克
 assert.equal(strikeSteps(water,p,'xsCrush',v),0);
 assert.equal(strikeSteps(thunder,p,'zcSpear',v),1);
 p.xs!.water=7;p.xs!.fire=2;
 assert.deepEqual(xiongshuiDefend(p),['水']);
 assert.equal(strikeSteps(thunder,p,'zcSpear',v),1);
 assert.equal(strikeSteps(water,p,'xsCrush',v),0);
 assert.equal(strikeSteps(p,thunder,'jyNine',v),-1,'齐吐按多数系（水）出手，被雷克');
 p.xs!.water=2;p.xs!.fire=7;
 assert.deepEqual(xiongshuiDefend(p),['火']);
 assert.equal(strikeSteps(thunder,p,'zcSpear',v),0);
 assert.equal(strikeSteps(water,p,'xsCrush',v),1,'多数是火时被水克');
 assert.equal(strikeSteps(p,thunder,'jyNine',v),0);
});

test('封豨裂甲按形态封顶，撼地冲驱散防御提升叠两层，奔突引爆；岩鬃挨打碎层，碎完狂奔',()=>{
 const me=at('fengxi','adult'),foe=at('turtle');
 for(let k=0;k<4;k++)cast(me,foe,'fxTusk');
 assert.equal(foe.xsRend,3,'成年最多 3 层');
 assert.match(xiongshuiStatus(foe),/裂甲 3/);
 const big=at('fengxi'),tank=at('turtle');tank.armor=3;
 const quake=cast(big,tank,'fxQuake');
 assert.equal(tank.armor,0);assert.equal(tank.xsRend,2);assert.match(quake.note!,/驱散防御/);
 tank.xsRend=4;
 const rush=cast(big,tank,'fxRush');
 assert.ok(Math.abs(rush.powers[0]-(1+.12*4))<1e-9);assert.equal(tank.xsRend,0);
 xiongshuiLeave(foe);assert.equal(foe.xsRend,undefined,'换下场清空');
 // 岩鬃：化形 3 层，每层受伤 −10%
 const fx=at('fengxi'),other=at('dragon');
 assert.equal(fx.xs!.mane,3);
 xiongshuiStart(other,fx);assert.ok(Math.abs(xiongshuiTaken(fx,other,100,{})-70)<1e-9);
 for(let k=0;k<3;k++){xiongshuiStart(other,fx);xiongshuiAfter(other,fx,[{damage:5}],{})}
 assert.equal(fx.xs!.mane,0);assert.equal(fx.xs!.rage,true);
 assert.ok(Math.abs(cast(fx,other,'fxTusk').powers[0]-1.25)<1e-9);assert.equal(fx.xs!.rage,false);
});

test('大风逆风吃速度差，最多 +35%；每第三招摧屋穿过护体',()=>{
 const df=at('dafeng'),slow=at('turtle'),fast=at('fairy');
 assert.ok(fast.spd>df.spd&&slow.spd<df.spd*1.02);
 const step1=cast(df,fast,'dfBasic'),step2=cast(df,fast,'dfLift'),step3=cast(df,fast,'dfStorm');
 assert.deepEqual(step1.opts[0],{});assert.equal((step2.opts[0] as {xsPierce:number}).xsPierce,.3);
 assert.equal((step3.opts[0] as {breakWard:boolean}).breakWard,true);assert.match(step3.note!,/第三旋·摧屋/);
 assert.ok(Math.abs(step3.powers[0]-1.15)<1e-9);
 const turtle=fight(fighter('dafeng'),fighter('turtle'),7,v),fairy=fight(fighter('dafeng'),fighter('fairy'),7,v);
 assert.ok(turtle.steps.length&&fairy.steps.length);
});

test('修蛇缠身：闪避作废、回血减半，计两次实际出招；躲开修蛇的一方当场被缠',()=>{
 const st=startDuel([{playerId:'a',pets:[fighter('xiushe')]},{playerId:'b',pets:[fighter('kun'),fighter('water')]}],3,v);
 const xs=st.sides[0].pets[0],kun=st.sides[1].pets[0];
 bind(kun);assert.ok(isBound(kun));
 // 缠身时扶摇当场作废
 st.turn=1;const soar=applyDuelMove(st,1,{type:'skill',skill:'soar'})[0];
 assert.equal(kun.dodge,false);assert.match(soar.note!,/被缠住，躲不开/);assert.equal(kun.xsBound,1);
 // 回血减半
 const step={heal:40};kun.hp=100;xiongshuiHealTax(kun,xs,step);
 assert.equal(step.heal,20);assert.equal(kun.hp,80);assert.match(xiongshuiStatus(kun),/缠身 1/);
 // 换下场解开
 st.turn=1;applyDuelMove(st,1,{type:'switch',to:1});assert.equal(kun.xsBound,undefined);
 // 擦身即缠：自己躲开修蛇，被缠上，修蛇下一击 +30%
 const s2=startDuel([{playerId:'a',pets:[fighter('xiushe')]},{playerId:'b',pets:[fighter('kun')]}],5,v);
 const target=s2.sides[1].pets[0];target.dodge=true;target.dodgeOdds=1;s2.turn=0;
 const step2=applyDuelMove(s2,0,{type:'skill',skill:'xsFang'})[0];
 assert.equal(step2.hits?.[0].missReason,'dodge');assert.ok(isBound(target));assert.match(step2.note!,/擦身即缠/);
 assert.equal(s2.sides[0].pets[0].xs!.next,xiongshui.xiushe.caught);
 // 鳞甲：同一招第 2 段起 −35%
 const sn=at('xiushe'),tiger=at('tiger');
 xiongshuiStart(tiger,sn);
 assert.equal(xiongshuiTaken(sn,tiger,100,{}),100);assert.ok(Math.abs(xiongshuiTaken(sn,tiger,100,{})-65)<1e-9);
});

test('猰貐过半是人面，不过半是兽性：同一招换成吸血版本，伤害 +20%、受伤 +10%',()=>{
 const yy=at('yayu'),foe=at('qilin');
 assert.equal(isBeast(yy),false);
 const human=cast(yy,foe,'yyDevour',{damage:40},1.5);
 assert.ok(Math.abs(human.powers[0]-1.5)<1e-9);assert.match(human.note!,/人面/);
 yy.hp=Math.floor(yy.f.max/2);assert.equal(isBeast(yy),true);
 const before=yy.hp,beast=cast(yy,foe,'yyDevour',{damage:40},1.5);
 assert.ok(Math.abs(beast.powers[0]-2.2)<1e-9);assert.equal(yy.hp-before,16);assert.match(beast.note!,/兽性/);
 yy.hp=Math.floor(yy.f.max/2);xiongshuiStart(foe,yy);assert.ok(Math.abs(xiongshuiTaken(yy,foe,100,{})-110)<1e-9);
});

test('凿齿雷盾卸蓄力和会心、挡控，攒矛锋；矛锋凿穿护体；开场成年 1 次、化形 2 次',()=>{
 assert.equal(at('zaochi','baby').xs!.shield,0);assert.equal(at('zaochi','adult').xs!.shield,1);
 const zc=at('zaochi'),leo=at('leopard');
 assert.equal(zc.xs!.shield,2);
 xiongshuiStart(leo,zc);
 assert.equal(xiongshuiUnload(zc,2),1);assert.equal(xiongshuiUnload(zc,1.5),1);assert.equal(xiongshuiUnload(zc,1),1);
 assert.equal(zc.xs!.spear,2);
 assert.ok(Math.abs(xiongshuiTaken(zc,leo,100,{})-80)<1e-9);assert.equal(zc.xs!.spear,3,'挨打一次 +1，最多 3');
 zc.stunned=true;zc.iced=true;
 const step:{note?:string}={};xiongshuiAfter(leo,zc,[{damage:5}],step);
 assert.equal(zc.stunned,false);assert.match(step.note!,/雷盾卸力/);assert.match(step.note!,/挡下控制/);
 assert.equal(zc.xs!.shield,1);
 const spear=cast(zc,leo,'zcBolt');
 assert.ok(Math.abs(spear.powers[0]-1.75)<1e-9);assert.equal((spear.opts[0] as {breakWard:boolean}).breakWard,true);assert.equal(zc.xs!.spear,0);
 zc.xs!.shield=0;assert.equal(xiongshuiUnload(zc,2),2,'盾放下以后照常');
 // 约战里伏雪撞上雷盾：蓄力用掉，伤害按 ×1
 const st=startDuel([{playerId:'a',pets:[fighter('leopard')]},{playerId:'b',pets:[fighter('zaochi')]}],11,v);
 const L=st.sides[0].pets[0],Z=st.sides[1].pets[0];L.charged=true;st.turn=0;
 applyDuelMove(st,0,{type:'skill',skill:'swipe'});
 assert.equal(L.charged,false);assert.ok(Z.xs!.spear!>=1);
});

test('九婴：吐息染头，水火既济减伤；一招打太狠断首，超出部分只吃四成；首领不断首',()=>{
 const jy=at('jiuying'),foe=at('dragon');
 cast(jy,foe,'jyBlaze');assert.deepEqual([jy.xs!.water,jy.xs!.fire],[4,5]);assert.ok(foe.burn>=2);
 cast(jy,foe,'jyFrost');cast(jy,foe,'jyFrost');assert.deepEqual([jy.xs!.water,jy.xs!.fire],[6,3]);
 const nine=cast(jy,foe,'jyNine',{damage:10},1.2);assert.ok(Math.abs(nine.powers[0]-1.8)<1e-9);
 const max=jy.f.max,cap=max*.25;
 jy.xs!.water=5;jy.xs!.fire=4;
 xiongshuiStart(foe,jy);
 const got=xiongshuiTaken(jy,foe,cap*2,{});
 assert.ok(Math.abs(got-(cap+(cap*2*.85-cap)*.4))<1e-6);
 const step:{note?:string}={};xiongshuiAfter(foe,jy,[{damage:Math.round(got)}],step);
 assert.equal(jy.xs!.cut,1);assert.equal(jy.xs!.water+jy.xs!.fire!,8);assert.match(step.note!,/断首（剩 8 头）/);
 jy.xs!.cut=3;xiongshuiStart(foe,jy);assert.ok(Math.abs(xiongshuiTaken(jy,foe,cap*2,{})-cap*2*.85)<1e-6,'化形最多断 3 次');
 const boss=side({...fighter('jiuying'),petId:'boss',max:max*10,hp:max*10,bulk:10} as DuelFighter,v);
 xiongshuiStart(foe,boss);assert.ok(Math.abs(xiongshuiTaken(boss,foe,cap*2,{})-cap*2*.85)<1e-6);
});

test('金乌悬日灼烤，护体减半；被会心或连击第二段起命中落日；坠日按日数加成',()=>{
 const jw=at('jinwu'),foe=at('dragon');
 assert.equal(jw.xs!.suns,1);
 cast(jw,foe,'jwRise');cast(jw,foe,'jwRise');cast(jw,foe,'jwRise');assert.equal(jw.xs!.suns,3,'化形最多 3 轮');
 foe.hp=foe.f.max;const step:{note?:string}={};
 const burnt=xiongshuiAfter(jw,foe,[],step);
 assert.equal(burnt,Math.round(foe.f.max*.06));assert.match(step.note!,/悬日灼烤/);
 foe.guard=1;assert.equal(xiongshuiAfter(jw,foe,[],{}),Math.round(Math.round(foe.f.max*.06)/2));
 const fall=cast(jw,foe,'jwFall',{damage:10},1.5);assert.ok(Math.abs(fall.powers[0]-(1.5+.35*3))<1e-9);assert.equal(jw.xs!.suns,0);
 // 射日：三连击的第 2、3 段各落一轮
 const sun=at('jinwu'),tiger=at('tiger');sun.xs!.suns=3;
 const st=startDuel([{playerId:'a',pets:[fighter('tiger')]},{playerId:'b',pets:[fighter('jinwu')]}],2,v);
 st.sides[1].pets[0].xs!.suns=3;st.turn=0;
 const storm=applyDuelMove(st,0,{type:'skill',skill:'storm'})[0];
 const landed=storm.hits!.filter(h=>h.damage>0).length,crits=storm.hits!.filter((h,k)=>h.crit&&k===0).length;
 assert.equal(st.sides[1].pets[0].xs!.suns,Math.max(0,3-Math.max(0,landed-1)-crits));
 void tiger;
});

test('天狗食月吞走对方回血的 25%，攒成月食给天狗食月增伤，封顶 +40%',()=>{
 const tg=at('tiangou'),foe=at('qilin');
 tg.hp=50;foe.hp=100;
 const step:{heal?:number;note?:string}={heal:40};xiongshuiHealTax(foe,tg,step);
 assert.equal(step.heal,30);assert.equal(foe.hp,90);assert.equal(tg.hp,60);assert.equal(tg.xs!.eaten,10);assert.match(step.note!,/食月吞下 10/);
 tg.xs!.eaten=tg.f.max;
 const e=cast(tg,foe,'tgEclipse',{damage:10},1.6);assert.ok(Math.abs(e.powers[0]-1.6*1.4)<1e-9);assert.equal(tg.xs!.eaten,0);
 foe.guard=2;cast(tg,foe,'tgHowl');assert.equal(foe.guard,0);
});

test('自动斗法、团体斗法同种子结果相同；没有凶水灵宠的对局第 69、70 版逐步一致',()=>{
 for(const kind of xiongshuiKinds)for(const o of ['leopard','dijiang','baize','turtle'] as PetKind[]){
  const a=fight(fighter(kind),fighter(o),99,v),b=fight(fighter(kind),fighter(o),99,v);
  assert.deepEqual(a,b);
  const t1=teamFight([fighter(kind)],[fighter(o)],99),t2=teamFight([fighter(kind)],[fighter(o)],99);
  assert.deepEqual(t1.end,t2.end);
 }
 for(const [x,y] of [['leopard','tiger'],['baize','feiyue'],['dijiang','qilin'],['feifei','pearlcat']] as [PetKind,PetKind][])for(const seed of [1,2,3]){
  const old=fight(fighter(x),fighter(y),seed,69),now=fight(fighter(x),fighter(y),seed,70);
  assert.deepEqual(now,old,x+' 对 '+y+' 不受第 70 版影响');
 }
});

test('首领配招都是这只灵宠化形能带的招',()=>{
 for(const [kind,kit] of Object.entries(xiongshuiBossKit) as [PetKind,{moves:string[];arts:string[]}][]){
  assert.notEqual(kind,'tiangou');
  const f={...fighter(kind),moves:kit.moves as SkillId[],arts:kit.arts as never,skills:{}};
  const ids=movesOf(f,v).map(m=>m.id);
  for(const id of kit.moves)assert.ok(ids.includes(id as SkillId),kind+' '+id);
 }
 assert.equal(Object.keys(xiongshuiBossKit).length,7);
});
