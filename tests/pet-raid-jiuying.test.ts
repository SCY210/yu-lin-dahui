import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {emptyState,type State} from '../lib/domain/types';
import {affinityFor} from '../lib/domain/pet-catalog';
import {appendPetLedger,petCoinBalance} from '../lib/domain/treasure-ledger';
import {kunlunEggOpen} from '../lib/domain/pets';
import {advancePetRaid,advanceRaid,fengxiGuard,meritFloors,petRaidEdit,petRaidHit,petRaidStart,petRaidStop,petRaidView,raidDue,raidRanking,type PetRaid} from '../lib/domain/pet-raid';
import {bossFighter,raidFight,raidRulesVersion,raidTimeline,timelineOf,type RaidBossFighter,type RaidFighter} from '../lib/domain/pet-raid-rules';
import {breathOf,edgeByRank,headSegment,headsOf,jiuyingHeads,jiuyingKind,jiuyingStandIns,jiuyingStages,meritOf,raidClockAt,rosterPower,raidDay,raidHour,seedOf,teamPower,tideAt,tuneOf,weightedDraw,zaochiPhase} from '../lib/domain/pet-raid-events';
import {petDefense,petMaxHp} from '../lib/domain/pet-battle-rules';

// 凶水 · 九婴（docs/PET_RAID.md，2026-12-15 宗主）。新灵宠还没进图鉴，首领和灵蛋都是占位灵宠（jiuyingStandIns）。
const now=Date.parse('2026-12-11T15:00:00Z'),end=now+6*86400000,minute=60000,hour=3600000;
type Level={level:number;stage:'baby'|'adult'|'ascend'};
function fixture(players=8,levels:(i:number)=>Level=()=>({level:60,stage:'adult'})){
 const s=emptyState();s.settings.initialized=true;s.settings.ownerAccountId='a0';
 for(let i=0;i<players;i++){
  const id='p'+i,l=levels(i);s.accounts.push({id:'a'+i,email:'',playerId:id,role:'member'});
  s.players.push({id,name:'球友'+i,ownerId:'a'+i,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:'',
   pets:{items:[0,1,2].map(k=>({id:`${id}-${k}`,kind:(['fire','qing','water'] as const)[k],source:'draw' as const,at:now-86400000,hatchedAt:now-86400000,
    ...(l.stage!=='baby'?{grownAt:now-3600000}:{}),...(l.stage==='ascend'?{ascendedAt:now-1800000}:{}),affinity:affinityFor(l.level,'fire'),curve:3}))}});
  appendPetLedger(s,{playerId:id,delta:500,kind:'grant',reason:'test',actor:'a0',at:now-1000,requestId:crypto.randomUUID()});
 }
 return s;
}
const acct=(s:State,i:number)=>s.accounts[i];
/** 每日特攻默认关掉，免得别的测试的倍数被它带偏；专门的测试里再打开 */
const start=(s:State,at=now)=>{const r=petRaidStart(s,acct(s,0),{event:'jiuying',endAt:end},at);r.seed=12345;r.tune={featCount:0};return r};
const hit=(s:State,i:number,at=now,petIds=[`p${i}-0`,`p${i}-1`,`p${i}-2`])=>petRaidHit(s,acct(s,i),{petIds,expectedPrice:s.settings.petRaid!.price,requestId:crypto.randomUUID()},at,()=>0.37);
/** 射金乌（和九婴同时出场） */
const sunHit=(s:State,i:number,at=now)=>petRaidHit(s,acct(s,i),{petIds:[`p${i}-0`,`p${i}-1`,`p${i}-2`],expectedPrice:s.settings.petRaid!.price,requestId:crypto.randomUUID(),sun:true},at,()=>0.37);
const heal=(s:State,i:number)=>s.players[i].pets!.items.forEach(p=>{delete p.fight;delete p.wounds;delete p.raidUntil});
/** 把前几关都放倒，直接打第 stage 关（和昆仑的测试一样直接改存档） */
function skipTo(r:PetRaid,stage:number,at:number){r.stage=stage;r.bosses.slice(0,stage).forEach((b,i)=>{b.hp=0;b.downAt=at-(stage-i)})}
const team=(kinds:readonly string[],level=60,boost?:number):RaidFighter[]=>kinds.map((k,i)=>{const max=petMaxHp(k as never,'ascend',level);return {kind:k as never,stage:'ascend' as const,level,hp:max,max,defense:petDefense(k as never,'ascend',level),petId:'t'+i,name:k,...(boost?{boost}:{})}});
const boss=(kind:string,mech:RaidBossFighter['mech'],extra:Partial<RaidBossFighter>={},hp=1000000):RaidBossFighter=>({...bossFighter({kind:kind as never,name:kind,level:100,max:1000000,hp,boost:0.7,guard:1}),mech,...extra});

test('九婴出手→回放→结算：猫咪回爪计入共享伤害和功勋各一次，跳过结果一致',()=>{
 const play=(skip:boolean)=>{
  const s=fixture(3,()=>({level:25,stage:'ascend'}));
  for(const p of s.players[1].pets!.items){p.kind='pearlcat';p.affinity=affinityFor(25,'pearlcat')}
  const r=start(s);hit(s,1);
  const f=r.live[0],line=timelineOf(f),hp=r.bosses[0].hp;
  assert.equal(f.v,5);assert.equal(f.team.length,3);
  assert.ok(line.events.some(e=>line.steps[e.i].move==='pearlCounter'&&e.delta>0));
  assert.deepEqual(timelineOf({...JSON.parse(JSON.stringify(f)),id:'replay-'+f.id}),line);
  const expected=line.events.reduce((sum,e)=>sum+Math.max(0,e.delta),0);
  if(skip)f.skip=now+1000;
  advanceRaid(s,r,skip?now+1000:line.end,'a1');
  const log=r.logs.p1;
  assert.equal(log.dealt,expected);assert.equal(r.damage.p1.d,expected);
  assert.equal(hp-r.bosses[0].hp,expected);
  assert.equal(log.merit,meritOf(expected,true,tuneOf(r)));
  advanceRaid(s,r,line.end+1,'a1');assert.equal(r.merit!.p1.m,log.merit);
  return [log.dealt,log.merit,log.done];
 };
 assert.deepEqual(play(true),play(false));
});

test('只有宗主能开凶水 · 九婴、调整、改规则、取消资格和结束；副宗主不行',()=>{
 const s=fixture();s.accounts[1].role='admin';
 assert.throws(()=>petRaidStart(s,acct(s,1),{event:'jiuying',endAt:end},now),/只有宗主/);
 const view=petRaidView(s,acct(s,1),now);assert.equal(view.canStartJiuying,false,'副宗主看不到开启按钮');assert.equal(petRaidView(s,acct(s,0),now).canStartJiuying,true);
 const r=start(s);hit(s,2);
 for(const input of [{price:3},{tune:{bowNeed:2}},{reward:{coins:[1],rest:0,eggs:[2,2] as [number,number]}},{exclude:{playerId:'p2',on:true}},{endAt:end-hour}])
  assert.throws(()=>petRaidEdit(s,acct(s,1),input,now+1),/只有宗主/,JSON.stringify(input));
 assert.throws(()=>petRaidStop(s,acct(s,1),{},now+1),/只有宗主/);
 assert.deepEqual(r.tune,{featCount:0});assert.equal(r.price,5);
 petRaidEdit(s,acct(s,0),{tune:{bowNeed:2}},now+1);assert.equal(tuneOf(r).bowNeed,2);
 assert.throws(()=>petRaidEdit(s,acct(s,0),{tune:{milestones:[5000,1000]}},now+1),/从小到大/);
});

test('开启：五害、九婴、金乌按顺序，首领和灵蛋就是八只凶水灵宠（不再占位）；各关默认气血不同；射日没有血条；昆仑灵蛋照常上架',()=>{
 const s=fixture(),r=petRaidStart(s,acct(s,0),{event:'jiuying',endAt:end,guardianHp:1200000,bossHp:540000},now);
 assert.equal(r.event,'jiuying');assert.equal(typeof r.seed,'number');
 assert.deepEqual(r.bosses.map(b=>[b.id,b.name,b.role,b.kind]),[['fengxi','封豨','五害','fengxi'],['dafeng','大风','五害','dafeng'],['xiushe','修蛇','五害','xiushe'],['yayu','猰貐','五害','yayu'],['zaochi','凿齿','五害','zaochi'],['jiuying','九婴','首领','jiuying'],['jinwu','金乌','射日','jinwu']]);
 assert.deepEqual(r.bosses.map(b=>b.max).slice(0,6),[1200000,1200000,1200000,1200000,1200000,540000]);assert.equal(r.bosses[6].endless,true);
 assert.deepEqual(jiuyingStandIns,{});assert.equal(jiuyingKind('tiangou'),'tiangou');assert.equal(jiuyingKind('wolf'),'wolf','已有的灵宠照原样');
 assert.deepEqual(petRaidStart(fixture(),acct(fixture(),0),{event:'jiuying',endAt:end},now).bosses.map(b=>b.max).slice(0,6),jiuyingStages.slice(0,6).map(x=>x.hp),'不填就按各关默认');
 assert.equal(kunlunEggOpen(s,now),true,'昆仑那场之后的活动不收回昆仑灵蛋');
 assert.throws(()=>petRaidStart(s,acct(s,0),{endAt:end},now),/已经有一场/);
 assert.throws(()=>petRaidStart(fixture(),acct(s,0),{event:'jiuying',endAt:now+8*86400000},now),/最长 7 天/);
});

test('昆仑照旧：存档没有九婴字段，出手不带机制，旧的出手回放一模一样（和改版前同一份战报）',()=>{
 const s=fixture(),r=petRaidStart(s,acct(s,0),{endAt:end},now,[{kind:'tiger',role:'护法'},{kind:'turtle',role:'护法'},{kind:'qilin',role:'护法'},{kind:'dragon',role:'首领'}]);
 for(const k of ['event','seed','merit','daily','power','stageHits','bow','jy'] as const)assert.equal(r[k],undefined,k);
 const go=hit(s,1);assert.equal(go.v,raidRulesVersion);assert.equal(go.boss.mech,undefined);assert.equal(go.edge,undefined);
 const v=petRaidView(s,acct(s,1),now).raid!;assert.equal(v.event,'kunlun');assert.equal(v.jiuying,null);assert.equal(v.board.length,0);
 // 改版前（规则 2）同样的输入打出的战报：哈希是改版前的代码算的
 const lead={...bossFighter({kind:'baize',name:'白泽',level:100,max:100000,hp:100000,boost:0.9,guard:3}),aoe:3,aoeName:'万象天辉',noElement:true};
 const esc=(['wolf','panda','leopard'] as const).map(k=>bossFighter({kind:k,name:k,level:100,max:10000,hp:10000,boost:0.7,guard:1}));
 const old=raidFight(team(['fire','qing','water','tiger'],80,3),lead,987654321,58,esc);
 assert.equal(createHash('sha1').update(JSON.stringify(old)).digest('hex'),KUNLUN_V2);
 assert.equal(advanceRaid(s,r,go.end,'a0'),true);assert.equal(r.merit,undefined,'昆仑没有功勋');
});
const KUNLUN_V2='a8ecd124a83835b5926b58982095dad3882da3f0';

test('封豨破甲：全宗每多一个出过手的人防御降 0.1，有下限；出手时按破甲后的防御存进这一场',()=>{
 const s=fixture(10),r=start(s);
 assert.equal(fengxiGuard(r),4);
 const g1=hit(s,1);assert.ok(Math.abs(g1.boss.defense!-petDefense('fengxi','ascend',100)*4)<1e-6,'第一位出手时还没人出过手');
 hit(s,2,now+1000);assert.equal(fengxiGuard(r),3.8);
 const g3=hit(s,3,now+2000);assert.ok(Math.abs(g3.boss.defense!-petDefense('fengxi','ascend',100)*3.8)<1e-6);
 petRaidEdit(s,acct(s,0),{tune:{fengxiPer:1,fengxiFloor:2}},now+3000);assert.equal(fengxiGuard(r),2,'降到下限为止');
 assert.equal(petRaidView(s,acct(s,4),now+3000).raid!.bosses[0].guard,2,'页面上的防御是破甲以后的');
});

test('大风：每 3 招摧屋狂风打到全队，并打乱我方出手顺序',()=>{
 let shuffled=0,gales=0;
 for(let seed=1;seed<=20;seed++){
  const res=raidFight(team(['fire','qing','water','tiger'],70),boss('kun',{kind:'dafeng'},{aoe:3,aoeName:'摧屋狂风'}),seed);
  const gale=res.steps.filter(x=>x.kind==='aoe');gales+=gale.length;
  assert.ok(gale.every(x=>x.note?.includes('我方出手顺序被打乱')));
  const order=(round:number)=>res.steps.filter(x=>x.round===round&&x.by===0&&x.kind==='skill').map(x=>x.pet).join();
  const first=order(1),after=gale[0]?.round;
  if(after!==undefined&&[after+1,after+2].some(k=>order(k)&&order(k).split(',').length===first.split(',').length&&order(k)!==first))shuffled++;
 }
 assert.ok(gales>0);assert.ok(shuffled>0,'狂风以后出手顺序和按速度的不一样');
 const plain=raidFight(team(['fire','qing','water','tiger'],70),boss('kun',undefined,{aoe:3,aoeName:'摧屋狂风'}),3);
 assert.ok(plain.steps.every(x=>!x.note?.includes('打乱')),'没有机制就照旧');
});

test('修蛇缠绕：缠住的灵宠动不了，同伴打修蛇累计到一定伤害就把它救出来',()=>{
 let bound=0,freed=0,stuck=0;
 for(let seed=1;seed<=15;seed++){
  const res=raidFight(team(['fire','qing','water','tiger'],80,3),boss('water',{kind:'xiushe',bindEvery:2,bindRescue:0.3}),seed);
  for(const [i,x] of res.steps.entries()){
   if(x.name!=='缠绕')continue;bound++;const t=x.targets![0];
   const rest=res.steps.slice(i+1),out=rest.findIndex(y=>y.name==='挣脱缠绕'&&y.pet===t);
   const held=out<0?rest:rest.slice(0,out);
   assert.ok(held.every(y=>!(y.by===0&&y.pet===t&&y.kind==='skill')),'缠住的时候不出招');
   if(out>=0&&rest[out].note==='被同伴救了出来')freed++;
  }
  stuck+=res.steps.filter(y=>y.kind==='skip'&&y.note==='被缠住，动弹不得').length;
 }
 assert.ok(bound>0,'会缠人');assert.ok(stuck>0,'缠住的轮到时动不了');assert.ok(freed>0,'同伴能救出来');
});

test('猰貐：吸血让共享气血回升（时间轴上是负的伤害），气血不到一半进入噬人',()=>{
 let drained=0,frenzied=0;
 for(let seed=1;seed<=10;seed++){
  const b=boss('fire',{kind:'yayu',drain:0.3,frenzyAt:0.5,frenzyHit:1.5,frenzyTaken:1.3},{},520000);
  const res=raidFight(team(['qing','water','tiger','kun'],90,8),b,seed);
  const heals=res.steps.filter(x=>x.name==='吸血');drained+=heals.length;
  assert.ok(heals.every(x=>x.by===1&&x.heal!>0));
  frenzied+=res.steps.filter(x=>x.name==='噬人').length;assert.ok(res.steps.filter(x=>x.name==='噬人').length<=1,'只提示一次');
  if(heals.length){const line=raidTimeline(res.steps,now,b.hp);assert.ok(line.events.some(e=>e.delta<0),'吸血在时间轴上是回血')}
 }
 assert.ok(drained>0);assert.ok(frenzied>0);
});

test('凿齿：按出场时间举盾、挺矛轮换；举盾时伤害大减，挺矛时打它会被反击',()=>{
 const s=fixture(),r=start(s),t0=now+hour;skipTo(r,4,t0);
 assert.deepEqual(zaochiPhase(t0,t0+minute,20),{phase:'shield',next:t0+20*minute});assert.equal(zaochiPhase(t0,t0+21*minute,20).phase,'spear');
 const shield=hit(s,1,t0+minute),spear=hit(s,2,t0+21*minute);
 assert.equal(shield.boss.mech!.phase,'shield');assert.equal(spear.boss.mech!.phase,'spear');assert.equal(shield.boss.mech!.spearCounter,undefined);
 const dealt=(b:RaidBossFighter,go=shield)=>raidFight(go.team,b,go.seed,go.bv).steps.reduce((n,x)=>Math.max(n,b.hp-x.hp.boss),0);
 assert.ok(dealt(shield.boss)<dealt({...shield.boss,mech:{...shield.boss.mech!,phase:undefined,shieldTaken:undefined}}),'举盾减伤');
 const steps=raidFight(team(['fire','qing','water'],80,3),boss('tiger',{kind:'zaochi',phase:'spear',spearCounter:0.3}),4).steps;
 const counters=steps.filter(x=>x.name==='挺矛反击');assert.ok(counters.length>0);
 assert.ok(counters.every(x=>x.by===1&&x.hits![0].damage>0&&x.targets!.length===1));
 const view=petRaidView(s,acct(s,3),t0+21*minute).raid!.jiuying!;assert.equal(view.zaochi!.phase,'spear');assert.equal(view.zaochi!.next,r.bosses[3].downAt!+40*minute,'从凿齿出场（上一位倒下）算起');
});

test('九婴九首：九段血条，水火两系；吐息按剩下的头多数那一系，斩头有提示',()=>{
 const heads=jiuyingHeads(12345);assert.equal(heads.length,9);
 const w=heads.filter(x=>x==='水').length;assert.equal(w,5,'总是五水四火，和模型对得上');assert.deepEqual(jiuyingHeads(12345),heads,'同一个种子一样');
 assert.equal(breathOf(['水','水','火'],3),'水');assert.equal(breathOf(['水','火','火'],3),'火');assert.equal(breathOf(['水','火','火'],2),'火','一样多看最外面那个');assert.equal(breathOf(['水','火','火'],1),'水');
 assert.equal(headsOf(900,900),9);assert.equal(headsOf(801,900),9);assert.equal(headsOf(800,900),8);assert.equal(headsOf(1,900),1);assert.equal(headsOf(0,900),0);
 const max=900000,b=boss('baize',{kind:'jiuying',heads},{aoe:3,aoeName:'九首吐息',max},max);b.max=max;
 let cut=0,breaths=0;
 for(let seed=1;seed<=8;seed++){
  const res=raidFight(team(['fire','qing','water','tiger'],100,40),{...b,hp:headSegment(max)*8+500},seed);
  for(const x of res.steps){
   if(x.kind==='aoe'){breaths++;const before=res.steps[x.n-1]?.hp.boss??b.hp;assert.equal(x.name,`九首吐息（${breathOf(heads,headsOf(before,max))}）`)}
   if(x.note?.includes('斩下'))cut++;
  }
 }
 assert.ok(cut>0,'斩头有提示');assert.ok(breaths>0);
});

test('九婴不再长头（2026-12-15 用户）：多久没人斩头也不回血；raidDue 不为长头存档；页面没有长头倒计时',()=>{
 const s=fixture(),r=start(s),t0=now+2*hour;skipTo(r,5,t0);r.jy={mark:t0};
 const b=r.bosses[5],seg=headSegment(b.max);b.hp=b.max-2*seg-100;const before=b.hp;
 assert.equal(raidDue(r,t0+5*hour),false,'没人在打：不用存');
 advancePetRaid(s,t0+5*hour);assert.equal(b.hp,before,'五个小时也不长头');
 assert.deepEqual(raidClockAt(r,t0+hour).length,2,'只剩结束时间和潮汐两个时刻');
 const v=petRaidView(s,acct(s,2),t0+5*hour).raid!.jiuying!;assert.equal(v.heads!.alive,headsOf(before,b.max));
 assert.equal('regrow' in v,false);assert.equal('regrowAt' in v.heads!,false);
});

test('凶水潮汐：每小时换一次弱点属性，和上一小时不同；那一系的招式伤害 ×1.5，记在这一场上',()=>{
 const seen=new Set<string>();let prev='';
 for(let h=0;h<48;h++){const x=tideAt(777,now,now+h*hour+5*minute);assert.notEqual(x.element,prev);assert.equal(x.next,now+(h+1)*hour);seen.add(x.element);prev=x.element;
  assert.deepEqual(tideAt(777,now,now+h*hour+50*minute),x,'同一小时不变')}
 assert.equal(seen.size,5);
 const s=fixture(),r=start(s),go=hit(s,1,now+3*hour);
 assert.equal(go.boss.mech!.tide,tideAt(r.seed!,r.at,now+3*hour).element);assert.equal(go.boss.mech!.tideMult,1.5);
 // 火系招式在火潮里有提示，打得也比没有潮汐的多
 const fire=boss('turtle',{kind:'fengxi',tide:'火',tideMult:1.5}),dry=boss('turtle',{kind:'fengxi'});
 const ts=team(['fire','fire','fire'],60);let more=0;
 for(let seed=1;seed<=6;seed++){const a=raidFight(ts,fire,seed),b=raidFight(ts,dry,seed);if(a.steps.some(x=>x.note?.includes('潮汐弱点火')))more++;assert.ok(b.steps.every(x=>!x.note?.includes('潮汐')))}
 assert.ok(more>0);
 assert.ok(raidClockAt(r,now+3*hour+minute).includes(now+4*hour),'换属性的时间登记成实时读取的边界');
});

test('羿弓：按参战人数蓄满（不按伤害），之后 10 分钟全员伤害 ×2；窗口里不再蓄，过了重新蓄',()=>{
 const s=fixture(8),r=start(s);petRaidEdit(s,acct(s,0),{tune:{bowNeed:3,edgeMax:1}},now);
 const a=hit(s,1,now+1000),b=hit(s,2,now+2000);assert.ok(!a.bow&&!b.bow);assert.equal(r.bow!.by.length,2);
 const c=hit(s,3,now+3000);assert.equal(c.bow,true);assert.ok(c.team.every(x=>x.boost===2),'蓄满的这一场也算');
 assert.equal(s.audits.filter(x=>x.action==='petRaidBow').length,1);
 const d=hit(s,4,now+9*minute);assert.equal(d.bow,true);assert.ok(d.team.every(x=>x.boost===2));assert.equal(r.bow!.by.length,0,'窗口里不蓄');
 const view=petRaidView(s,acct(s,5),now+9*minute).raid!.jiuying!.bow;assert.equal(view.until,now+3000+10*minute);
 const e=hit(s,5,now+11*minute);assert.ok(!e.bow);assert.ok(e.team.every(x=>x.boost===undefined));assert.deepEqual(r.bow!.by,['p5']);
});

test('大羿加持按功勋名次（2026-12-15 宗主）：第 1 名没有，从第 2 名起越往后越高，还没上榜的按最后一名之后',()=>{
 const s=fixture(4),r=start(s);
 const first=hit(s,1,now);assert.equal(first.edge,1,'榜上没人，自己就是第 1');
 advanceRaid(s,r,first.end+1,'a0');
 const second=hit(s,2,first.end+2);assert.equal(second.edge,3,'还没上榜，排在最后');assert.ok(second.team.every(x=>x.boost===3));
 advanceRaid(s,r,second.end+1,'a0');
 const top=raidRanking(r)[0].playerId,other=top==='p1'?2:1,lead=top==='p1'?1:2;
 assert.equal(petRaidView(s,acct(s,lead),second.end+2).raid!.jiuying!.mine.edgeNow,1,'第 1 名没有');
 assert.equal(petRaidView(s,acct(s,other),second.end+2).raid!.jiuying!.mine.edgeNow,3,'最后一名最高');
 assert.equal(edgeByRank(1,10,3),1);assert.equal(edgeByRank(10,10,3),3);assert.equal(edgeByRank(2,10,3),1.22);
 assert.equal(edgeByRank(2,100,1.5),1.01,'第 2 名起至少有一点');assert.equal(edgeByRank(11,10,3),3);
 assert.equal(teamPower([{kind:'fire',stage:'adult',level:10}]),10);assert.equal(teamPower([{kind:'dragon',stage:'ascend',level:10}]),Math.round(10*1.4*1.2**4*10)/10,'红品 ×1.2⁴');
 assert.equal(rosterPower(Array.from({length:8},(_,i)=>({kind:'fire',stage:'adult' as const,level:i+1}))),3+4+5+6+7+8,'只算最强 6 只');
});

test('功勋：500 + 40×√(加成后伤害)，排名按功勋；每人每天（马德里日界线）前 8 次全额，之后减半',()=>{
 assert.equal(raidDay(Date.parse('2026-12-11T22:30:00Z')),'2026-12-11');assert.equal(raidDay(Date.parse('2026-12-11T23:30:00Z')),'2026-12-12','马德里零点');
 assert.equal(meritOf(10000,true,tuneOf({})),4500);assert.equal(meritOf(10000,false,tuneOf({})),2250);
 const s=fixture(3),r=start(s);let t=now;
 for(let k=1;k<=9;k++){const go=hit(s,1,t);assert.equal(go.full,k<=8,`第 ${k} 次`);t=go.end+1;advanceRaid(s,r,t,'a0');heal(s,1);
  const log=r.logs.p1;assert.equal(log.merit,meritOf(log.dealt,k<=8,tuneOf(r)))}
 const sum=r.feed.filter(x=>x.playerId==='p1').reduce((n,x)=>n+(x.merit??0),0);assert.equal(r.merit!.p1.m,sum);
 hit(s,2,t);advanceRaid(s,r,t+10*minute,'a0');
 const rank=raidRanking(r);assert.equal(rank[0].playerId,'p1');assert.ok(rank.every(x=>x.merit!>0&&x.damage>=0));
 const view=petRaidView(s,acct(s,1),t+10*minute).raid!;assert.equal(view.board[0].merit,r.merit!.p1.m);assert.equal(view.jiuying!.mine.merit,r.merit!.p1.m);
 const late=hit(s,1,Date.parse('2026-12-11T23:30:00Z'));assert.equal(late.full,true,'第二天重新算');
});

test('阶段奖励：一害倒下，这一关出过手的人各得灵兽币；两颗灵蛋按这一关的出手次数加权抽签，存档相同结果相同',()=>{
 assert.deepEqual(weightedDraw([{id:'b',w:1},{id:'a',w:1}],5,1),weightedDraw([{id:'a',w:1},{id:'b',w:1}],5,1),'顺序无关');
 let heavy=0;for(let seed=1;seed<=200;seed++)if(weightedDraw([{id:'a',w:9},{id:'b',w:1}],1,seed)[0]==='a')heavy++;assert.ok(heavy>150,`出手多的更容易中（${heavy}/200）`);
 const s=fixture(6),r=start(s);let t=now;
 for(const i of [1,2,3,1,4]){hit(s,i,t+=1000);advanceRaid(s,r,t+=5*minute,'a0');heal(s,i)}
 assert.deepEqual(r.stageHits!['0'],{p1:2,p2:1,p3:1,p4:1});
 r.bosses[0].hp=1;const last=hit(s,5,t+=1000),fell=timelineOf(last).events.find(e=>e.delta>0)!.t;
 const copy=structuredClone(s),coins=new Map(s.players.map(p=>[p.id,petCoinBalance(s,p.id)]));
 advancePetRaid(s,fell);advancePetRaid(copy,fell);
 assert.equal(r.stage,1);const got=r.stageRewards![0];
 assert.deepEqual(got.players,['p1','p2','p3','p4','p5']);assert.equal(got.coins,300,'灵兽币是昆仑的 10 倍');
 for(const id of got.players)assert.equal(petCoinBalance(s,id),coins.get(id)!+300);
 assert.equal(got.eggs.length,2);assert.equal(new Set(got.eggs.map(x=>x.playerId)).size,2,'一人最多一颗');assert.ok(got.eggs.every(x=>x.kind==='fengxi'));
 assert.deepEqual(copy.settings.petRaid!.stageRewards![0].eggs.map(x=>x.playerId),got.eggs.map(x=>x.playerId),'可复现');
 for(const e of got.eggs)assert.ok(s.players.find(p=>p.id===e.playerId)!.pets!.items.some(p=>p.id===e.petId&&p.source==='raid'&&p.kind==='fengxi'));
 assert.equal(s.audits.filter(x=>x.action==='petRaidStage').length,1);
 assert.equal(petRaidView(s,acct(s,1),fell).raid!.jiuying!.stageRewards[0].name,'封豨');
});

test('功勋里程碑：每个只发一次，第一个另发天狗灵蛋（占位）',()=>{
 const s=fixture(3),r=start(s);petRaidEdit(s,acct(s,0),{tune:{milestones:[100,1100,99999999],milestoneCoins:[5,7,9]}},now);
 const tiangou=()=>s.players[1].pets!.items.filter(p=>p.kind===jiuyingKind('tiangou')&&p.source==='raid').length;
 let t=now;const coins=petCoinBalance(s,'p1');
 for(let k=0;k<3;k++){const go=hit(s,1,t);t=go.end+1;advanceRaid(s,r,t,'a0');heal(s,1)}
 assert.equal(r.milestones!.p1,2);assert.equal(tiangou(),1,'天狗灵蛋只一颗');
 assert.equal(petCoinBalance(s,'p1'),coins-15+5+7);
 advanceRaid(s,r,t+hour,'a0');assert.equal(s.audits.filter(x=>x.action==='petRaidMilestone').length,2,'不重复发');
 assert.deepEqual(petRaidView(s,acct(s,1),t).raid!.jiuying!.mine.milestones.map(x=>x.got),[true,true,false]);
});

test('射日（2026-12-15 用户：同时打，九婴没了就结束）：九婴在场时能选射金乌；金乌不扣气血、不扣九婴；九婴倒下马上结算，射金乌的一起收尾',()=>{
 const s=fixture(9),r=start(s),t0=now+hour;
 // 五害那几关还不能射日
 assert.throws(()=>sunHit(s,1,now),/一起出场/);
 skipTo(r,5,t0);r.jy={mark:t0};
 // 先有功勋：每人打几场九婴
 let t=t0;for(let i=1;i<9;i++){r.bosses[5].hp=r.bosses[5].max;const go=hit(s,i,t);t=go.end+1;advancePetRaid(s,t);heal(s,i)}
 assert.equal(petRaidView(s,acct(s,2),t).raid!.jiuying!.sunOpen,true);
 // 射金乌：打的是金乌这一关，金乌不扣气血，九婴的气血也不动
 r.bosses[5].hp=r.bosses[5].max;const sunMax=r.bosses[6].hp,leadHp=r.bosses[5].hp;let u=t;
 for(const i of [2,3]){const go=sunHit(s,i,u);assert.equal(go.stage,6);u=go.end+1;advancePetRaid(s,u);heal(s,i)}
 assert.equal(r.bosses[6].hp,sunMax,'金乌不扣气血');assert.equal(r.bosses[5].hp,leadHp,'射日不扣九婴');assert.equal(Object.keys(r.sun!).length,2);
 assert.ok(r.damage.p2.d>0,'射日也算伤害和功勋');
 // 一个人在射日、另一个人斩下最后一首：九婴倒下，活动马上结束
 const shooting=sunHit(s,4,u);
 r.bosses[5].hp=1;const kill=hit(s,1,u+1000),fell=timelineOf(kill).events.find(e=>e.delta>0)!.t;
 assert.ok(fell<timelineOf(shooting).end,'射日这一场还没打完');
 const copy=structuredClone(s);
 assert.equal(advancePetRaid(s,fell),true);advancePetRaid(copy,fell);
 assert.equal(r.wonAt,fell,'九婴倒下就结束，不等结束时间');assert.equal(r.stage,5);assert.equal(r.live.length,0,'射日那一场一起收尾');
 assert.ok(r.sun!.p4,'收尾前射到的照算');assert.equal(r.stageRewards!.at(-1)!.stage,5);
 const prizes=r.prizes!;
 assert.equal(prizes[0].egg!.kind,'jiuying','功勋第 1 名九婴灵蛋');
 for(const x of prizes.filter(x=>x.rank>=2&&x.rank<=6))assert.ok(['fengxi','dafeng','xiushe','yayu','zaochi'].includes(x.egg!.kind),'第 2–6 名五害灵蛋');
 assert.ok(prizes.filter(x=>x.rank>6).every(x=>!x.egg));
 const sunTop=Object.entries(r.sun!).sort(([,a],[,b])=>b.d-a.d)[0][0];
 assert.ok(r.lottery!.some(x=>x.playerId===sunTop&&x.kind==='jinwu'&&x.why==='射日伤害第 1 名'));
 assert.equal(r.lottery!.filter(x=>x.kind==='jinwu').length,2,'金乌灵蛋第 1 名 + 抽 1 颗');
 const leadLottery=r.lottery!.filter(x=>x.kind==='jiuying');assert.ok(leadLottery.every(x=>x.playerId!==prizes[0].playerId));
 assert.deepEqual(copy.settings.petRaid!.lottery!.map(x=>[x.playerId,x.kind,x.why]),r.lottery!.map(x=>[x.playerId,x.kind,x.why]),'可复现');
 assert.deepEqual(copy.settings.petRaid!.prizes!.map(x=>x.egg?.kind),prizes.map(x=>x.egg?.kind));
 assert.equal(advancePetRaid(s,end),false);assert.equal(s.audits.filter(x=>x.action==='petRaidWin').length,1,'只结算一次');
 assert.throws(()=>hit(s,5,fell+hour),/结束/);assert.throws(()=>sunHit(s,5,fell+hour),/结束/);
 const v=petRaidView(s,acct(s,1),fell+hour).raid!;assert.ok(v.jiuying!.lottery.length>=2);assert.ok(v.prizes!.length>0);assert.equal(v.jiuying!.sunOpen,false);
});

test('宗主也不领金乌灵蛋（2026-12-16 用户）：宗主射日伤害第 1 也照样上射日榜，金乌灵蛋顺延给后面的人，抽签也不抽宗主',()=>{
 const s=fixture(4),r=start(s),t0=now+hour;skipTo(r,5,t0);r.jy={mark:t0};
 let u=t0;for(const i of [0,1,2]){const go=sunHit(s,i,u);u=go.end+1;advancePetRaid(s,u);heal(s,i)}
 r.sun!.p0.d=10_000_000;r.sun!.p1.d=2000;r.sun!.p2.d=1000;
 const v=petRaidView(s,acct(s,1),u).raid!;assert.equal(v.jiuying!.sun.board[0].playerId,'p0','宗主照样在射日榜首');
 r.bosses[5].hp=1;const kill=hit(s,3,u),fell=timelineOf(kill).events.find(e=>e.delta>0)!.t;advancePetRaid(s,fell);
 assert.equal(r.wonAt,fell);
 const sun=r.lottery!.filter(x=>x.kind==='jinwu');
 assert.ok(sun.some(x=>x.playerId==='p1'&&x.why==='射日伤害第 1 名'),'第 1 名的金乌灵蛋顺延给 p1');
 assert.ok(sun.every(x=>x.playerId!=='p0'),'宗主不领、也不抽金乌灵蛋');
 assert.ok(r.lottery!.every(x=>x.playerId!=='p0'),'宗主什么灵蛋都不领');
});

test('九婴没倒、时间到了：没有最终奖励；阶段奖励和里程碑已经发的照旧',()=>{
 const s=fixture(3),r=start(s);petRaidEdit(s,acct(s,0),{tune:{milestones:[100]}},now);const go=hit(s,1);advancePetRaid(s,go.end+1);
 assert.ok(r.milestones?.p1,'第一个里程碑已经领了');
 assert.equal(raidDue(r,end),false,'没人在打、九婴没倒：不用存');advancePetRaid(s,end+1);
 assert.equal(r.prizes,undefined);assert.equal(r.wonAt,undefined);
});

test('页面数据：机制状态、潮汐、羿弓、九首、功勋和里程碑都在 jiuying 里；别人的队伍强度只给中位数',()=>{
 const s=fixture(4),r=start(s);hit(s,1);hit(s,2,now+1000);
 const v=petRaidView(s,acct(s,3),now+2000).raid!,j=v.jiuying!;
 assert.equal(v.event,'jiuying');assert.equal(v.eventName,'凶水 · 九婴');
 assert.equal(j.tide.element,tideAt(r.seed!,r.at,now+2000).element);assert.equal(j.bow.charge,2);assert.equal(j.bow.need,8);
 assert.equal(j.fengxi.players,2);assert.equal(j.heads!.alive,9);assert.equal(j.heads!.list.length,9);assert.equal(j.zaochi,null);
 assert.equal(j.mine.merit,0);assert.equal(j.mine.milestones[0].egg,jiuyingKind('tiangou'));assert.equal(typeof j.mine.power,'number','实力按自己最强 6 只，没出手也有');
 assert.equal(typeof j.median,'number');assert.ok(!JSON.stringify(j).includes('"p1":'),'不按人给强度');
 assert.deepEqual(jiuyingStages.map(x=>x.id),['fengxi','dafeng','xiushe','yayu','zaochi','jiuying','jinwu']);
 assert.ok(seedOf(1,'a')!==seedOf(1,'b'));
});

test('特攻：每小时抽三种（只抽宗里孵出来的，不抽谱尼和凶水八宠），同一小时不变、整点重抽、只留最近 48 个；带上阵的那只攻击、防御各 ×1.5，强度按加成前算',()=>{
 const s=fixture(4);start(s);const r=s.settings.petRaid!;r.tune={};
 const v=petRaidView(s,acct(s,1),now).raid!.jiuying!;
 assert.deepEqual([...v.featured.kinds].sort(),['fire','qing','water']);
 assert.equal(v.featured.atk,1.5);assert.equal(v.featured.guard,1.5);
 assert.equal(r.featured,undefined,'看一眼不存档');
 const log=hit(s,1),day=raidHour(now);assert.equal(day,'2026-12-11T16');
 assert.deepEqual(r.featured?.[day],v.featured.kinds);
 assert.equal(log.feat,3);
 const plain=petDefense('fire','adult',60);
 const f=log.team.find(x=>x.kind==='fire')!;
 assert.ok(Math.abs((f.defense??0)-plain*1.5)<1e-9,'防御 ×1.5');
 assert.ok(Math.abs((f.boost??1)-(log.edge??1)*1.5)<1e-9,'攻击 = 逆势加成 × 1.5');
 // 只抽一种：同一小时结果不变，存档以后改规则也不变
 const s2=fixture(4);start(s2);const r2=s2.settings.petRaid!;r2.tune={featCount:1};
 hit(s2,1);const one=r2.featured![day];assert.equal(one.length,1);
 heal(s2,2);const log2=hit(s2,2,now+20*minute);assert.deepEqual(r2.featured![day],one);assert.equal(log2.feat,1);
 assert.equal(log2.team.filter(x=>(x.boost??1)!==(log2.edge??1)).length,1,'只有特攻那只多乘');
 // 下一个整点重抽、另存一个键；只留最近 48 个小时
 heal(s2,3);hit(s2,3,now+hour);assert.ok(r2.featured![raidHour(now+hour)]&&raidHour(now+hour)!==day);
 for(let i=0;i<60;i++)r2.featured![`2026-12-0${1+Math.floor(i/24)}T${String(i%24).padStart(2,'0')}`]=['qing'];
 heal(s2,1);hit(s2,1,now+2*hour);assert.equal(Object.keys(r2.featured!).length,48);assert.ok(r2.featured![raidHour(now+2*hour)]);
 // 关掉：featCount 0 就没有特攻
 const s3=fixture(4);start(s3);assert.equal(hit(s3,1).feat,undefined);
});

test('每个首领都有群攻；每次出手最多 20 回合，到了收兵；宗主能改首领的伤害倍数',()=>{
 const s=fixture(4);start(s);const r=s.settings.petRaid!;
 for(const b of r.bosses)assert.ok(b.aoe&&b.aoeName,b.name+' 有群攻');
 // 开得早、存档里没有群攻的，出手时按默认补上
 delete r.bosses[0].aoe;delete r.bosses[0].aoeName;
 const go=hit(s,1);assert.equal(go.boss.aoe,4);assert.equal(go.boss.rounds,20);assert.equal(go.boss.roundHit,0.5);
 const tough=boss('fengxi',undefined,{rounds:2},100000000),res=raidFight(team(['fire','qing','water']),tough,7);
 // 每 2 回合放一次大招，每只站着的灵宠掉当前一半气血（打不死）；不收兵，打到全队倒下
 const big=res.steps.filter(x=>x.name==='怒极天倾');assert.ok(big.length>=1);assert.ok(big.every(x=>x.round%2===0&&!x.down));
 assert.ok(res.rounds>2,'不再到回合就收兵');assert.equal(res.team.filter(h=>h>0).length,0);
 assert.ok(!raidFight(team(['fire','qing','water']),boss('fengxi',undefined,{},100000000),7).steps.some(x=>x.name==='怒极天倾'),'昆仑和旧战报没有大招');
 // v3 的旧战报：rounds 是回合上限，回放照旧到了收兵（页面认版本，不拿新规则乱播）
 const v3=raidFight(team(['fire','qing','water']),boss('fengxi',undefined,{rounds:2},100000000),7,undefined,[],3);
 assert.ok(v3.rounds<=2&&v3.steps.some(x=>x.name==='回合用尽')&&!v3.steps.some(x=>x.name==='怒极天倾'));
 petRaidEdit(s,acct(s,0),{bossHit:1.6},now+1);
 for(const b of r.bosses)if(b.downAt===undefined)assert.equal(b.boost,1.6);
 assert.throws(()=>petRaidEdit(s,acct(s,1),{bossHit:2},now+1));
});

test('九婴每次出征要带上背包里所有能出战的灵宠；宗主收回保底功勋，打伤害得来的不动，再点只收新拿的',()=>{
 const s=fixture(4),r=start(s);
 assert.throws(()=>hit(s,1,now,['p1-0']),/背包里所有能出战的灵宠/);
 const go=hit(s,1,now);assert.equal(go.petIds.length,3);
 advanceRaid(s,r,go.end+1,'a0');
 const t=tuneOf(r),before=r.merit!.p1.m,floor=t.meritBase;
 assert.equal(meritFloors(s,r).get('p1'),floor);
 petRaidEdit(s,acct(s,0),{floorBack:true},go.end+2);
 assert.equal(r.merit!.p1.m,before-floor,'只减保底');assert.equal(r.floorBack!.p1,floor);
 assert.throws(()=>petRaidEdit(s,acct(s,0),{floorBack:true},go.end+3),/没有可以收回/,'再点没有新拿的');
 assert.throws(()=>petRaidEdit(s,acct(s,1),{floorBack:true},go.end+3));
 // 2026-12-15 宗主：首领战没有次数限制，不占斗法的出征次数
 s.settings.petBattleLimits={...s.settings.petBattleLimits,sortieCap:1,sortieEvery:60};heal(s,2);const g2=hit(s,2,go.end+2);advanceRaid(s,r,g2.end+1,'a0');heal(s,2);
 hit(s,2,g2.end+2);assert.equal(s.players[2].pets!.sorties,undefined,'不用掉出征次数');
 s.settings.petBattleLimits={...s.settings.petBattleLimits,sortieCap:20,sortieEvery:1};advanceRaid(s,r,g2.end+600000,'a0');heal(s,2);
 // 改过保底以后的出手按当时的保底算
 petRaidEdit(s,acct(s,0),{tune:{meritBase:0}},g2.end+4);heal(s,1);
 hit(s,1,g2.end+5);assert.equal(meritFloors(s,r).get('p1'),floor,'保底 0 的出手不算');
});

test('功勋的伤害次方宗主可调：默认 0.5（√），0.75 更看重伤害',()=>{
 const t={meritBase:0,meritPer:10,dailyLate:0.5};
 assert.equal(meritOf(10000,true,t),1000);assert.equal(meritOf(10000,true,{...t,meritPow:0.75}),10000);
 const s=fixture(2),r=start(s);petRaidEdit(s,acct(s,0),{tune:{meritPow:0.75}},now);assert.equal(tuneOf(r).meritPow,0.75);
 assert.throws(()=>petRaidEdit(s,acct(s,0),{tune:{meritPow:2}},now));
});

test('宗主可调每人每天出手上限：默认不限，设了以后当天满了就不能再打，第二天重置',()=>{
 const s=fixture(2),r=start(s);assert.equal(tuneOf(r).dailyCap,0);
 petRaidEdit(s,acct(s,0),{tune:{dailyCap:1}},now);
 const a=hit(s,1,now);advanceRaid(s,r,a.end+1,'a0');heal(s,1);
 assert.equal(petRaidView(s,acct(s,1),a.end+2).raid!.jiuying!.mine.dailyCap,1);
 assert.throws(()=>hit(s,1,a.end+2),/到上限了/);
 hit(s,1,a.end+86400000);
 petRaidEdit(s,acct(s,0),{tune:{dailyCap:0}},a.end+86400000+1);
});

test('宗主可开关「出手次数和斗法共用」：默认关、不占出征次数；开了每次出手用掉一次，用完不能打',()=>{
 const s=fixture(2),r=start(s);assert.equal(tuneOf(r).shareSorties,0);
 s.settings.petBattleLimits={...s.settings.petBattleLimits,sortieCap:1,sortieEvery:60};
 const a=hit(s,1,now);assert.equal(s.players[1].pets!.sorties,undefined,'关着不占');
 assert.equal(petRaidView(s,acct(s,1),now).raid!.jiuying!.mine.sortie,null);
 advanceRaid(s,r,a.end+1,'a0');heal(s,1);
 petRaidEdit(s,acct(s,0),{tune:{shareSorties:1}},a.end+2);
 const b=hit(s,1,a.end+3);assert.equal(s.players[1].pets!.sorties!.length,1,'开了用掉一次');
 assert.equal(petRaidView(s,acct(s,1),a.end+4).raid!.jiuying!.mine.sortie!.left,0);
 advanceRaid(s,r,b.end+1,'a0');heal(s,1);
 assert.throws(()=>hit(s,1,b.end+2),/出征次数（和斗法共用）用完了/);
 assert.throws(()=>petRaidEdit(s,acct(s,0),{tune:{shareSorties:2}},b.end+3));
});

test('宗主改首领气血上限：没开打的换成新满血，正在打的保留已打掉的；倒下的和射日不能改；防御倍数能调到 20',()=>{
 const s=fixture(2),r=start(s);r.bosses[0].hp=r.bosses[0].max-1000;
 petRaidEdit(s,acct(s,0),{maxHp:{'0':2000000,'3':2400000}},now);
 assert.equal(r.bosses[0].max,2000000);assert.equal(r.bosses[0].hp,1999000,'保留已经打掉的 1000');
 assert.equal(r.bosses[3].max,2400000);assert.equal(r.bosses[3].hp,2400000);
 assert.throws(()=>petRaidEdit(s,acct(s,0),{maxHp:{'6':5}},now),/不能改气血上限/);
 assert.throws(()=>petRaidEdit(s,acct(s,1),{maxHp:{'3':5}},now));
 petRaidEdit(s,acct(s,0),{guardianGuard:15},now);assert.equal(r.bosses[1].guard,15);
 assert.equal(jiuyingStages.find(x=>x.id==='yayu')!.hp,2400000);
});

test('九婴、金乌不吃控制、不受五行克制（2026-12-15 宗主）：冰封、麻痹落在身上当场作废，首领照常出招；五害照旧；开打时存在这一场上',()=>{
 const icers=(n:number)=>team(Array(n).fill('leopard'),90,3).map(f=>({...f,arts:['xuanbing'],skills:{xuanbing:5},moves:['swipe','xuanbing'],iceOdds:1} as RaidFighter));
 const count=(steady:boolean)=>{let held=0,shrug=0,moves=0;
  for(let seed=1;seed<=8;seed++){
   const res=raidFight(icers(4),boss('water',{kind:'jiuying',heads:jiuyingHeads(seed),...(steady?{steady:true as const}:{})}),seed);
   held+=res.steps.filter(x=>x.by===1&&x.kind==='skip'&&x.stunned).length;
   shrug+=res.steps.filter(x=>x.by===0&&x.note?.includes('不吃控制')).length;
   moves+=res.steps.filter(x=>x.by===1&&(x.kind==='skill'||x.kind==='aoe')).length;
  }
  return {held,shrug,moves};
 };
 const before=count(false),after=count(true);
 assert.ok(before.held>0,'没有这条规则时首领会被冰封');
 assert.equal(after.held,0,'不吃控制：首领从不因冰封跳过');
 assert.ok(after.shrug>0,'战报写「不吃控制」');
 assert.ok(after.moves>before.moves,'首领照常出招');
 // 服务器：九婴和金乌开打时带上 steady，五害不带
 const s=fixture(3);const r=start(s);
 const mechAt=(stage:number)=>{skipTo(r,stage,now);heal(s,1);hit(s,1,now+stage*hour);const go=r.live!.at(-1)!;return {...go.boss.mech,noElement:(go.boss as RaidBossFighter).noElement}};
 {const m=mechAt(0);assert.equal(m.steady,undefined,'封豨吃控制');assert.equal(m.noElement,undefined,'封豨吃克制')}
 const lead=jiuyingStages.findIndex(x=>x.mech==='jiuying'),sun=jiuyingStages.findIndex(x=>x.mech==='sun');
 for(const [k,name] of [[lead,'九婴'],[sun,'金乌']] as const){const m=mechAt(k);assert.equal(m.steady,true,name+'不吃控制');assert.equal(m.noElement,true,name+'不受五行克制')}
});
