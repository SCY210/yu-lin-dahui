import test from 'node:test';
import assert from 'node:assert/strict';
import {activateAutomaticCoins,reconcileAutomaticCoins} from '../lib/domain/automatic-coins';
import {realmLedger,type RatedGame} from '../lib/domain/realm-rating';
import {scoreSeasonGames,seasonGameScope} from '../lib/domain/season-points';
import {talismanEffects} from '../lib/domain/talismans';
import {bondPairs,bondRows} from '../lib/domain/bonds';
import {carriedAt} from '../lib/domain/pet-buffs';
import {petCarryDayGames,petDaysSince,petNestDayGames,petPlayCutoff} from '../lib/domain/pet-activity-shared';
import {companionGames,companionProgress,petHp} from '../lib/domain/pet-health';
import {canAscend,canGrow,hatchProgress,nextPetDayAt,petGrow,petHatch,petView} from '../lib/domain/pets';
import {hasSpirit} from '../lib/domain/pet-battle';
import {petGrowth,petHatchGames,type PetKind,type PetRecord} from '../lib/domain/pet-catalog';
import {clubViewValidUntil} from '../lib/club-read-cache';
import type {State} from '../lib/domain/types';
import {coinEvent,coinFixture,coinMatch,coinSignup} from './helpers/automatic-coins-fixture';

/** 打球和灵宠在 petPlayCutoff 分开（2026-12-18 00:00 马德里时间）。这里证明两件事：
 * 之前的奖励、积分、道缘和进度一分不动（不会倒扣）；之后开始的活动和对局不再影响灵宠。 */
const hour=3600000,day=24*hour;
/** 周三中午，在 2026-12-11、12-13 两次规则调整之后、分开之前。 */
const before=Date.UTC(2026,11,16,12);
/** 分开以后的第二天中午。 */
const after=petPlayCutoff+36*hour;

function give(s:State,playerId:string,kind:PetKind,stage:'baby'|'adult'|'ascend'){
 const p=s.players.find(x=>x.id===playerId)!,t=before-30*day;
 p.pets={items:[{id:playerId+'-pet',kind,at:t,source:'draw',affinity:0,hatchedAt:t,...(stage!=='baby'?{grownAt:t}:{}),...(stage==='ascend'?{ascendedAt:t}:{})}],carry:[{petId:playerId+'-pet',at:t}]};
 return p.pets.items[0];
}
/** One activity for p0–p3 ending at `end`; `results` are p0's games in order (true = p0 and p1 win). */
function activity(s:State,id:string,end:number,results:boolean[]){
 const e=coinEvent(s,id,end);for(const p of ['p0','p1','p2','p3'])coinSignup(s,e,p);
 results.forEach((won,i)=>{const start=e.start+60000+i*600000;coinMatch(s,e,id+'-m'+i,{start,end:start+300000,scoreA:won?21:15,scoreB:won?15:21,games:[{a:won?21:15,b:won?15:21}]})});
 return e;
}
const petClaims=(s:State)=>s.treasureRewardClaims.filter(r=>r.source==='pet').map(r=>({...r}));
const corrections=(s:State)=>s.treasureLedger.filter(r=>r.kind==='automatic_correction');
function season(s:State,playerId:string,now:number){
 const ledger=realmLedger(s,now),matches=new Map(s.matches.map(m=>[m.id,m]));
 const effects=talismanEffects(s,ledger.games,now);
 return {effects,rows:scoreSeasonGames(ledger.byPlayer.get(playerId)??[],g=>seasonGameScope(g,matches.get(g.matchId)!),()=>1,effects)};
}
const game=(start:number,end=start+10*60000)=>({start,end}) as RatedGame;

test('分开的时刻是马德里时间 2026-12-18 00:00',()=>{
 assert.equal(petPlayCutoff,Date.parse('2026-12-18T00:00:00+01:00'));
 assert.equal(new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',dateStyle:'short',timeStyle:'short'}).format(petPlayCutoff),'2026-12-18 00:00');
});

test('羽币不倒扣：分开前的活动照发陪伴羽币、天赋和战意，之后再核对多少次都不产生 automatic_correction',()=>{
 const s=coinFixture();give(s,'p0','fire','adult');give(s,'p2','water','adult');activateAutomaticCoins(s,before-hour);
 s.players[2].pets!.items[0].spirits=[before+hour];
 activity(s,'e0',before+hour/2,[true]);activity(s,'e1',before+3*hour,[true,false]);
 reconcileAutomaticCoins(s,before+12*hour);
 const paid=petClaims(s),ledger=structuredClone(s.treasureLedger);
 assert.deepEqual(paid.map(r=>[r.id,r.amount]),[
  [JSON.stringify(['pet_companion','e0','p0']),2],[JSON.stringify(['pet_talent','e0','p0']),1],
  [JSON.stringify(['pet_companion','e0','p2']),2],[JSON.stringify(['pet_talent','e0','p2']),1],
  [JSON.stringify(['pet_companion','e1','p0']),2],[JSON.stringify(['pet_talent','e1','p0']),1],
  // p2 带着战意：陪伴 ×2，润泽 ×1.5 后向上取整
  [JSON.stringify(['pet_companion','e1','p2']),4],[JSON.stringify(['pet_talent','e1','p2']),2],
 ],'旧规则的金额原样保留');
 // 过了分开的时刻再核对，又过一个月再核对
 for(const now of [petPlayCutoff+1,after,after+30*day]){
  assert.equal(reconcileAutomaticCoins(s,now),false,'没有任何变化');
  assert.deepEqual(petClaims(s),paid);assert.deepEqual(s.treasureLedger,ledger);
 }
 // 分开以后打了一场：照常有参与羽币和胜局羽币，没有灵宠羽币，旧的也不动
 s.players[0].pets!.items[0].spirits=[petPlayCutoff+hour];
 activity(s,'late',after,[true,true,true]);
 assert.equal(reconcileAutomaticCoins(s,after+hour),true);
 assert.deepEqual(petClaims(s),paid,'分开后的活动没有灵宠羽币，分开前的一条不少、金额不变');
 assert.ok(s.treasureRewardClaims.some(r=>r.eventId==='late'&&r.source==='participation'&&r.playerId==='p0'),'参与羽币照发');
 assert.ok(s.treasureRewardClaims.some(r=>r.eventId==='late'&&r.source==='match_win'&&r.playerId==='p0'),'胜局羽币照发');
 assert.equal(corrections(s).length,0,'从头到尾没有一笔倒扣');
});

test('跨过分开时刻的那一周：每周上限仍按分开前的活动算，分开后的活动不占也不发',()=>{
 const s=coinFixture();give(s,'p0','fire','adult');activateAutomaticCoins(s,before-hour);
 // 燃心每周 3 场：周三两场，分开后的周五、周六再打两场
 activity(s,'w0',before+2*hour,[true]);activity(s,'w1',before+6*hour,[true]);
 activity(s,'w2',petPlayCutoff+20*hour,[true]);activity(s,'w3',petPlayCutoff+44*hour,[true]);
 reconcileAutomaticCoins(s,petPlayCutoff+60*hour);
 assert.deepEqual(petClaims(s).map(r=>JSON.parse(r.id).slice(0,2)),[['pet_companion','w0'],['pet_talent','w0'],['pet_companion','w1'],['pet_talent','w1']]);
 assert.equal(corrections(s).length,0);
});

test('季度积分不变：分开前的战意、潜伏、月华、再生照旧，分开后开始的活动一概没有',()=>{
 const build=(pets:boolean)=>{
  const s=coinFixture();
  if(pets){give(s,'p0','duck','adult');give(s,'p2','moon','ascend').spirits=[before+hour];give(s,'p1','axolotl','ascend')}
  activity(s,'old',before+3*hour,[false,true,true,false,true]);
  return s;
 };
 const s=build(true),now=after+day,was=['p0','p1','p2','p3'].map(id=>season(s,id,now).rows.map(r=>r.points));
 // 旧规则的结果写死：p0 潜伏把第一次输球从 -1 变成 +1.5，p2 带战意每赢一局 +1、月华给输过之后的第一胜加一局，
 // p1 的再生在连赢两局后保住连胜（最后一局 3 + 2 连胜加分）
 assert.deepEqual(season(s,'p0',now).rows.map(r=>r.petLurkPoints),[2.5,0,0,0,0]);
 assert.deepEqual(season(s,'p2',now).rows.map(r=>r.petSpiritPoints),[1,0,0,1,0]);
 assert.deepEqual(season(s,'p2',now).rows.map(r=>r.petMoonPoints),[0,0,0,3,0]);
 assert.deepEqual(was,[[1.5,3,4,-1,3],[-1,3,4,-1,5],[4,-1,-1,7,-1],[3,-1,-1,3,-1]]);
 // 分开后同样的一场：有灵宠和没灵宠的积分完全一样
 const late=(st:State)=>{activity(st,'new',after,[false,true,true,false,true]);return st};
 late(s);const plain=late(build(false));
 for(const [i,id] of ['p0','p1','p2','p3'].entries()){
  const rows=season(s,id,now).rows,bare=season(plain,id,now).rows;
  assert.deepEqual(rows.slice(0,5).map(r=>r.points),was[i],id+' 分开前的每一局积分不变');
  assert.ok(rows.slice(5).every(r=>!r.petLurkPoints&&!r.petSpiritPoints&&!r.petMoonPoints),id+' 分开后没有灵宠加分');
  assert.deepEqual(rows.slice(5).map(r=>r.points),bare.slice(5).map(r=>r.points),id+' 分开后和没有灵宠一样');
 }
 const effects=season(s,'p0',now).effects,newGames=new Set(s.matches.filter(m=>m.eventId==='new').map(m=>m.id));
 for(const key of [...effects.spirited,...effects.lurked.keys(),...effects.moonlit.keys(),...effects.revived])assert.ok(!newGames.has(key.split(':')[0]),'分开后的局没有任何灵宠效果');
});

test('道缘不变：分开前双方带灵宠赢球的加成保留，分开后的对局只按普通搭档算',()=>{
 const pair=(st:State)=>bondPairs(st).find(p=>p.a==='p0'&&p.b==='p1')!.score;
 const old=(pets:boolean)=>{const s=coinFixture();activity(s,'a',before+2*hour,[true,true,true,true,false]);if(pets){give(s,'p0','qing','baby');give(s,'p1','fire','baby')}return s};
 const s=old(true),plain=old(false),was=pair(s);
 assert.equal(was,pair(plain)+3,'分开前：四胜，每场最多加 3');
 assert.deepEqual(bondRows(s,'p0').find(r=>r.playerId==='p1')!.score,was);
 for(const st of [s,plain])activity(st,'b',after,[true,true,true,true]);
 assert.equal(pair(s)-was,pair(plain)-pair(old(false)),'分开后的四胜：有没有灵宠加的道缘一样多');
 assert.equal(pair(s),pair(plain)+3,'之前的 3 点一直都在');
 assert.equal(bondRows(s,'p0').find(r=>r.playerId==='p1')!.score,pair(s),'两种算法仍然一致');
});

test('carriedAt 在分开的那一刻起一律算没带',()=>{
 const s=coinFixture(),pet=give(s,'p0','fire','adult'),h=s.players[0].pets;
 assert.equal(carriedAt(h,petPlayCutoff-1)?.pet,pet);
 assert.equal(carriedAt(h,petPlayCutoff),undefined);assert.equal(carriedAt(h,after),undefined);
});

test('气血：分开前带着打的局照旧回 1%，分开后的局不回；随时间回血不变',()=>{
 const s=coinFixture(),pet=give(s,'p0','fire','adult'),h=s.players[0].pets!;
 const at=petPlayCutoff-6*hour;pet.fight={hp:10,at};
 const quiet=petHp(pet,h,[],after,0),max=quiet.max;
 assert.equal(quiet.hp,10);
 const old=[game(petPlayCutoff-3*hour),game(petPlayCutoff-2*hour)],late=[game(petPlayCutoff),game(petPlayCutoff+hour),game(after-hour)];
 assert.equal(petHp(pet,h,old,after,0).hp,Math.floor(10+max*0.02),'分开前的两局各回 1%');
 assert.equal(petHp(pet,h,[...old,...late],after,0).hp,Math.floor(10+max*0.02),'分开后的三局不回');
 assert.ok(petHp(pet,h,late,after,0.04).hp>10,'随时间回血照旧');
 assert.equal(petHp(pet,h,late,after,0.04).hp,petHp(pet,h,[],after,0.04).hp);
});

test('孵蛋：分开前在巢里打完的局照算，分开后每在巢里满一天加 1、每天捂蛋加 0.5，进度只增不减',()=>{
 const nestAt=petPlayCutoff-3*day;
 const egg:PetRecord={id:'egg',kind:'fire',at:nestAt,source:'draw',affinity:0,nestAt,warmDays:['2026-12-16']};
 const games=[game(nestAt+hour),game(nestAt+2*hour),game(petPlayCutoff+2*hour),game(petPlayCutoff+26*hour)];
 assert.equal(hatchProgress(egg,games.slice(0,2),petPlayCutoff-1),2.5,'分开前：两局加一次捂蛋');
 assert.equal(hatchProgress(egg,games,petPlayCutoff+day-1),2.5,'分开后的局不算，不满一天不加');
 assert.equal(hatchProgress(egg,games,petPlayCutoff+day),2.5+petNestDayGames);
 assert.equal(hatchProgress(egg,games,petPlayCutoff+3*day+hour),5.5);
 assert.equal(hatchProgress({...egg,warmDays:['2026-12-16','2026-12-18','2026-12-19']},games,petPlayCutoff+2*day),5.5,'两天 + 三次捂蛋 + 旧的两局');
 assert.equal(hatchProgress(egg,games,petPlayCutoff+30*day),petHatchGames,'封顶');
 let last=0;for(let t=nestAt;t<petPlayCutoff+8*day;t+=5*hour){const now=hatchProgress(egg,games,t);assert.ok(now>=last,'进度不会变少');last=now}
 // 拿出来再放回去：各段在巢里的时间加在一起算整天，不在巢里的时间不算
 const swapped:PetRecord={...egg,warmDays:[],nestAt:petPlayCutoff+3*day,nestSpans:[[petPlayCutoff-day,petPlayCutoff+12*hour],[petPlayCutoff+day,petPlayCutoff+day+12*hour]]};
 assert.equal(hatchProgress(swapped,[],petPlayCutoff+3*day),1,'12 小时 + 12 小时 = 1 天');
 assert.equal(hatchProgress(swapped,[],petPlayCutoff+4*day),2);
 assert.equal(hatchProgress({...swapped,nestAt:undefined},[],petPlayCutoff+40*day),1,'不在巢里就停着');
 // 只靠天数也能破壳
 const s=coinFixture(),p=s.players[1],fresh:PetRecord={id:'fresh',kind:'water',at:petPlayCutoff,source:'draw',affinity:0,nestAt:petPlayCutoff,storage:'stored'};
 p.pets={items:[fresh],nest:'fresh'};
 assert.throws(()=>petHatch(s,s.accounts[1],{petId:'fresh'},petPlayCutoff+6*day-1),/还没孵好：孵化进度要满 6，蛋在孵化巢里每满一天加 1，每天捂蛋加 0\.5/);
 petHatch(s,s.accounts[1],{petId:'fresh'},petPlayCutoff+6*day);assert.equal(fresh.hatchedAt,petPlayCutoff+6*day);
});

test('长大和化形：分开前的陪伴局数照算，分开后每携带满一天算 2 局，亲密要求不变',()=>{
 const s=coinFixture(),m=s.accounts[1],p=s.players[1],born=petPlayCutoff-20*day;
 const pet:PetRecord={id:'kid',kind:'fire',at:born,source:'draw',affinity:0,hatchedAt:born},other:PetRecord={id:'other',kind:'water',at:born,source:'draw',affinity:0,hatchedAt:born};
 p.pets={items:[pet,other],carry:[{petId:'kid',at:born}]};
 // 例：分开前带着它打了 15 局，分开后又打了 9 局
 const games=[...Array.from({length:15},(_,i)=>game(petPlayCutoff-(i+2)*hour)),...Array.from({length:9},(_,i)=>game(petPlayCutoff+(i+1)*hour))];
 const at=(now:number)=>companionProgress(pet,p.pets!.carry,games,now).games;
 assert.equal(companionGames(pet,p.pets.carry,games),15,'分开后的 9 局不算');
 assert.equal(at(petPlayCutoff-1),15);assert.equal(at(petPlayCutoff+day-1),15,'不满一天不加');
 assert.equal(at(petPlayCutoff+3*day),15+3*petCarryDayGames,'15 局的幼崽分开后携带 3 天 = 21');
 assert.equal(at(petPlayCutoff+3*day),21);
 assert.equal(canGrow(pet,at(petPlayCutoff+7*day)),false,'29，还差一点');
 pet.affinity=1e6;
 assert.equal(canGrow(pet,at(petPlayCutoff+7*day)),false);
 assert.equal(at(petPlayCutoff+8*day),31);assert.equal(canGrow(pet,31),true,'第 8 天过了 30');
 let last=0;for(let t=born;t<petPlayCutoff+10*day;t+=7*hour){const now=at(t);assert.ok(now>=last,'进度不会变少');last=now}
 // 进度条、长大和化形用的是同一个数
 const view=(now:number)=>petView(s,m,[],now).items.find(x=>x.id==='kid')!;
 assert.equal(view(petPlayCutoff+3*day).games,6,'这位球友没有旧局数：3 天 = 6');
 assert.equal(view(petPlayCutoff+14*day).canGrow,false);assert.equal(view(petPlayCutoff+15*day).canGrow,true,'只靠天数：15 天');
 assert.throws(()=>petGrow(s,m,{petId:'kid'},petPlayCutoff+14*day),/还不能长大：陪伴进度要满 30（携带它每满一天加 2），亲密到 Lv\.3/);
 // 亲密不够，天数再多也不行
 pet.affinity=0;assert.equal(view(petPlayCutoff+40*day).canGrow,false,'亲密 Lv.3 的要求还在');pet.affinity=1e6;
 petGrow(s,m,{petId:'kid'},petPlayCutoff+15*day);assert.equal(pet.grownAt,petPlayCutoff+15*day);
 assert.equal(canAscend(pet,petGrowth.ascend.games-1),false);assert.equal(canAscend(pet,petGrowth.ascend.games),true);
 assert.equal(view(petPlayCutoff+74*day).canAscend,false);assert.equal(view(petPlayCutoff+75*day).canAscend,true,'150 = 75 天');
 // 换成携带别的：这只停着不涨，已有的保留；另一只从换上那一刻起算
 p.pets.carry=[...p.pets.carry!,{petId:'other',at:petPlayCutoff+20*day}];
 assert.equal(companionProgress(pet,p.pets.carry,[],petPlayCutoff+60*day).games,40);
 assert.equal(companionProgress(other,p.pets.carry,[],petPlayCutoff+22*day+hour).games,4);
 assert.equal(companionProgress(pet,p.pets.carry,[],petPlayCutoff+60*day).next,Infinity,'不在携带，没有下一次');
});

test('满一天的时刻是登记过的时钟边界：进度到点就变，不靠写入',()=>{
 assert.deepEqual(petDaysSince([[petPlayCutoff-5*day,Infinity]],petPlayCutoff-hour),{days:0,next:petPlayCutoff+day},'分开前就在巢里：从分开那一刻起算');
 assert.deepEqual(petDaysSince([[petPlayCutoff+hour,Infinity]],petPlayCutoff+2*day),{days:1,next:petPlayCutoff+hour+2*day});
 assert.deepEqual(petDaysSince([[petPlayCutoff,petPlayCutoff+12*hour],[petPlayCutoff+day,Infinity]],petPlayCutoff+day+hour),{days:0,next:petPlayCutoff+day+12*hour});
 assert.equal(petDaysSince([[petPlayCutoff,petPlayCutoff+12*hour]],petPlayCutoff+day).next,Infinity);
 const s=coinFixture(),a=s.accounts[1],p=s.players[1];
 const egg:PetRecord={id:'egg',kind:'fire',at:0,source:'draw',affinity:0,nestAt:petPlayCutoff+2*hour,storage:'stored'},pet:PetRecord={id:'kid',kind:'water',at:0,source:'draw',affinity:0,hatchedAt:1};
 const now=petPlayCutoff+3*day+2*hour-60000;
 p.pets={items:[egg],nest:'egg'};
 assert.equal(nextPetDayAt(p.pets,now),now+60000);assert.equal(clubViewValidUntil(s,a,now),now+60000,'蛋在巢里满三天的那一刻');
 p.pets={items:[pet],carry:[{petId:'kid',at:petPlayCutoff+2*hour+30000}]};
 assert.equal(clubViewValidUntil(s,a,now),now+90000,'随行满三天的那一刻');
 p.pets={items:[{...pet,ascendedAt:2,grownAt:2}],carry:[{petId:'kid',at:petPlayCutoff+2*hour+30000}]};
 assert.ok(clubViewValidUntil(s,a,now)>now+4*60000,'已经化形的不用再等');
 delete p.pets;
 assert.equal(clubViewValidUntil(s,a,petPlayCutoff-60000),petPlayCutoff,'分开的那一刻本身也是边界');
});

test('战意标记：分开以后不再显示「等着下一场活动」',()=>{
 const s=coinFixture(),pet=give(s,'p0','fire','adult');pet.spirits=[petPlayCutoff-2*hour];
 assert.equal(hasSpirit(s,'p0',pet,petPlayCutoff-hour),true);
 assert.equal(hasSpirit(s,'p0',pet,petPlayCutoff),false);
 pet.spirits.push(after);assert.equal(hasSpirit(s,'p0',pet,after+hour),false);
});
