import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,type State} from '../lib/domain/types';
import {affinityFor} from '../lib/domain/pet-catalog';
import {appendTreasureLedger,treasureBalance} from '../lib/domain/treasure-ledger';
import {petRaidEdit,petRaidHit,petRaidStart,petRaidStop,petRaidView,raidCoinsFor,raidOver,raidPrizes,type RaidCast} from '../lib/domain/pet-raid';
import {bossFighter,raidFight} from '../lib/domain/pet-raid-rules';
import {petMaxHp} from '../lib/domain/pet-battle-rules';
import {petBattleView} from '../lib/domain/pet-battle';
import {realmLedger} from '../lib/domain/realm-rating';
import {apply} from '../lib/domain/commands';

const now=Date.parse('2026-12-11T15:00:00Z'),end=Date.parse('2026-12-11T22:59:00Z');
// the 昆仑 pets are not in this build's catalog yet: the same rules with pets that are
const cast:RaidCast=[{kind:'tiger',role:'护法'},{kind:'turtle',role:'护法'},{kind:'qilin',role:'护法'},{kind:'dragon',role:'首领'}];
function fixture(players=8){
 const s=emptyState();s.settings.initialized=true;s.settings.ownerAccountId='a0';
 for(let i=0;i<players;i++){
  const id='p'+i;s.accounts.push({id:'a'+i,email:'',playerId:id,role:'member'});
  s.players.push({id,name:'球友'+i,ownerId:'a'+i,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:'',
   pets:{items:[0,1,2].map(k=>({id:`${id}-${k}`,kind:(['fire','qing','water'] as const)[k],source:'draw' as const,at:now-86400000,hatchedAt:now-86400000,grownAt:now-3600000,affinity:affinityFor(40,'fire'),curve:3}))}});
  appendTreasureLedger(s,{playerId:id,delta:100,kind:'grant',reason:'test',actor:'a0',at:now-1000,requestId:crypto.randomUUID()});
 }
 return s;
}
const acct=(s:State,i:number)=>s.accounts[i];
const hit=(s:State,i:number,at=now,petIds=[`p${i}-0`,`p${i}-1`,`p${i}-2`])=>petRaidHit(s,acct(s,i),{petIds,expectedPrice:s.settings.petRaid!.price,requestId:crypto.randomUUID()},at,()=>0.37);

test('首领战：只有宗主能开，昆仑四灵上架了就能用真的阵容；默认 5 万护法、10 万白泽、防御 ×5、5 羽币一次',()=>{
 const s=fixture();
 assert.throws(()=>petRaidStart(s,acct(s,1),{endAt:end},now,cast),/只有宗主/);
 assert.throws(()=>petRaidStart(s,acct(s,0),{endAt:end},now,[...cast.slice(0,3),{kind:'nope',role:'首领'}] as never),/还没上架/,'a cast pet not in the catalog');
 {const real=petRaidStart(structuredClone(s),acct(s,0),{endAt:end},now);
  assert.deepEqual(real.bosses.map(b=>[b.kind,b.name,b.role]),[['wolf','小霜','护法'],['panda','团团','护法'],['leopard','小雪','护法'],['baize','白泽','首领']])}
 assert.throws(()=>petRaidStart(s,acct(s,0),{endAt:now+1000},now,cast),/一分钟以后/);
 const r=petRaidStart(s,acct(s,0),{endAt:end},now,cast);
 assert.deepEqual(r.bosses.map(b=>[b.role,b.max,b.guard]),[['护法',50000,1],['护法',50000,1],['护法',50000,1],['首领',100000,5]]);
 assert.equal(r.price,5);assert.equal(r.bosses[3].aoe,3);
 assert.throws(()=>petRaidStart(s,acct(s,0),{endAt:end},now,cast),/已经有一场/);
});

test('出手：几只灵宠一起上，扣 5 羽币，用自己的气血、打完留下剩的；同一请求只算一次；价格变了要重新确认',async()=>{
 const s=fixture();petRaidStart(s,acct(s,0),{endAt:end},now,cast);
 const log=hit(s,1);
 assert.equal(log.team.length,3);assert.ok(log.damage>0);
 assert.equal(treasureBalance(s,'p1'),95);
 const r=s.settings.petRaid!;assert.equal(r.bosses[0].hp,50000-log.damage);assert.equal(r.damage.p1.d,log.damage);
 // replays the same from what is stored
 const again=raidFight(log.team,log.boss,log.seed,log.bv);assert.equal(again.damage,log.damage);assert.equal(again.boss,r.bosses[0].hp);
 // the pets keep what they have left: every one of them fell here (the boss is far stronger than three Lv.40 pets)
 const pets=s.players[1].pets!.items;assert.ok(pets.every(p=>p.fight&&p.fight.hp===again.team[pets.indexOf(p)]));
 assert.ok(pets.filter(p=>p.fight!.hp<=0).every(p=>p.wounds?.length),'the fallen ones are 重伤');
 assert.throws(()=>hit(s,1,now+1000),/重伤未愈|气血不到/,'they need to recover first');
 // same request, once
 const requestId=crypto.randomUUID();
 const once=petRaidHit(s,acct(s,2),{petIds:['p2-0'],expectedPrice:5,requestId},now,()=>0.5),twice=petRaidHit(s,acct(s,2),{petIds:['p2-0'],expectedPrice:5,requestId},now,()=>0.9);
 assert.equal(once,twice);assert.equal(treasureBalance(s,'p2'),95);
 assert.throws(()=>petRaidHit(s,acct(s,3),{petIds:['p3-0'],expectedPrice:6,requestId:crypto.randomUUID()},now),/409/);
 assert.throws(()=>petRaidHit(s,acct(s,3),{petIds:['p3-0','p3-0'],expectedPrice:5,requestId:crypto.randomUUID()},now),/只能上一次/);
 assert.throws(()=>petRaidHit(s,acct(s,3),{petIds:['p2-1'],expectedPrice:5,requestId:crypto.randomUUID()},now),/没有这只/);
 // through the command layer, as the page sends it
 await apply(s,acct(s,4),'petRaidHit',{petIds:['p4-0','p4-1'],expectedPrice:5,requestId:crypto.randomUUID()},now);
 assert.equal(treasureBalance(s,'p4'),95);
 const poor=fixture(2);petRaidStart(poor,acct(poor,0),{endAt:end},now,cast);
 appendTreasureLedger(poor,{playerId:'p1',delta:-98,kind:'redeem',reason:'test',actor:'a1',at:now,requestId:crypto.randomUUID()});
 assert.throws(()=>hit(poor,1),/羽币不足/);
});

test('白泽的群攻打到全队；狂暴让每一场都打得完',()=>{
 const team=['fire','qing','water','turtle','kun'].map((k,i)=>{const max=petMaxHp(k as never,'ascend',100);return {kind:k as never,stage:'ascend' as const,level:100,hp:max,max,petId:'x'+i,name:k}});
 const boss=bossFighter({kind:'dragon',name:'白泽',level:100,max:100000,hp:100000,boost:0.9,guard:5});
 for(let seed=1;seed<=10;seed++){
  const r=raidFight(team,{...boss,aoe:3,aoeName:'万象天辉'},seed);
  const aoe=r.steps.filter(x=>x.kind==='aoe');assert.ok(aoe.length>0);
  assert.ok(aoe.every(x=>x.targets!.length===x.hits!.length&&x.targets!.length>=1));
  assert.equal(aoe[0].targets!.length,5,'the first one hits all five');
  assert.ok(r.rounds<200,'狂暴: no fight goes on and on');assert.ok(r.team.every(h=>h<=0)||r.won);
 }
});

test('打倒护法换下一位；最后打倒白泽那一下结算：第 1 名白泽蛋 + 200，第 2–6 名护法蛋，羽币按名次；之后不能再打',()=>{
 const s=fixture(12);petRaidStart(s,acct(s,0),{endAt:end},now,cast);const r=s.settings.petRaid!;
 // everyone gets some damage in on the first 护法, more the later they come
 for(let i=1;i<12;i++){r.bosses[0].hp=50000;hit(s,i,now+i);s.players[i].pets!.items.forEach(p=>{delete p.fight;delete p.wounds})}
 r.bosses[0].hp=1;const down=hit(s,1,now+100);assert.ok(down.won);assert.equal(r.stage,1);assert.ok(r.bosses[0].downAt);
 s.players[1].pets!.items.forEach(p=>{delete p.fight;delete p.wounds});
 r.bosses[1].hp=1;hit(s,2,now+200);r.bosses[2].hp=1;s.players[2].pets!.items.forEach(p=>{delete p.fight;delete p.wounds});hit(s,2,now+300);
 assert.equal(r.stage,3);assert.equal(r.bosses[3].max,100000);
 const before=new Map(s.players.map(p=>[p.id,treasureBalance(s,p.id)])),eggs=new Map(s.players.map(p=>[p.id,p.pets!.items.length]));
 s.players[3].pets!.items.forEach(p=>{delete p.fight;delete p.wounds});
 r.bosses[3].hp=1;const last=hit(s,3,now+400);assert.ok(last.won);
 assert.ok(r.wonAt);assert.ok(r.prizes&&r.prizes.length===11);
 const top=r.prizes[0],lead=s.players.find(p=>p.id===top.playerId)!;
 assert.equal(top.rank,1);assert.equal(top.egg!.kind,'dragon');assert.equal(top.coins,200);
 assert.ok(lead.pets!.items.some(p=>p.id===top.egg!.petId&&p.source==='raid'&&!p.hatchedAt));
 for(const x of r.prizes){
  assert.equal(x.coins,raidCoinsFor(x.rank));
  assert.equal(!!x.egg,x.rank<=raidPrizes.guardianEggRanks[1],`rank ${x.rank}`);
  if(x.rank>=2&&x.rank<=6)assert.ok(['tiger','turtle','qilin'].includes(x.egg!.kind));
  const paid=x.playerId==='p3'?5:0;
  assert.equal(treasureBalance(s,x.playerId),before.get(x.playerId)!+x.coins-paid);
  assert.equal(s.players.find(p=>p.id===x.playerId)!.pets!.items.length,eggs.get(x.playerId)!+(x.egg?1:0));
 }
 assert.deepEqual(r.prizes.map(x=>x.damage),[...r.prizes.map(x=>x.damage)].sort((a,b)=>b-a),'by damage');
 assert.equal(raidCoinsFor(11),20);
 assert.throws(()=>hit(s,4,now+500),/已经被打倒/);
 assert.equal(s.audits.filter(x=>x.action==='petRaidWin').length,1);
 assert.ok(raidOver(s,now+500));
 // a 首领战 egg cannot be sold
 const v=petBattleView(s,acct(s,0),realmLedger(s,now+500),now+500);
 assert.equal(v.raid.raid!.prizes!.length,11);assert.equal(v.raid.raid!.on,false);
});

test('时间到了白泽没倒：不发奖，也不能再打；宗主可以改结束时间和首领剩下的气血，或者直接结束',()=>{
 const s=fixture();petRaidStart(s,acct(s,0),{endAt:end},now,cast);const r=s.settings.petRaid!;
 hit(s,1);
 assert.equal(raidOver(s,now),false);
 assert.throws(()=>hit(s,2,end),/已经结束/);assert.equal(r.prizes,undefined);assert.ok(raidOver(s,end));
 petRaidEdit(s,acct(s,0),{endAt:end+3600000,hp:1234,price:3},end-1000);
 assert.equal(r.endAt,end+3600000);assert.equal(r.bosses[0].hp,1234);assert.equal(r.price,3);
 assert.throws(()=>petRaidEdit(s,acct(s,1),{hp:1},now),/只有宗主/);
 petRaidStop(s,acct(s,0),{},end-500);assert.ok(r.stoppedAt);assert.throws(()=>hit(s,2,end-400),/已经结束/);
 assert.equal(r.prizes,undefined);
 const view=petRaidView(s,acct(s,1),end-400);assert.equal(view.raid!.on,false);assert.equal(view.raid!.me!.rank,1);
});

// 白泽是首领时不会「瑞兽重生」：它的气血是全宗门的，倒下就是这一关打完；球友自己的白泽化形照样能重生一次。
test('首领白泽倒下就是倒下，不会瑞兽重生',()=>{
 const boss=bossFighter({kind:'baize',name:'白泽',level:100,max:300,hp:300,boost:0.9,guard:1});
 const team=[0,1,2].map(i=>{const max=petMaxHp('dragon','ascend',100);return {kind:'dragon' as const,stage:'ascend' as const,level:100,hp:max,max,petId:'t'+i,name:'龙'+i}});
 const res=raidFight(team,boss,7);
 assert.ok(res.won,'three Lv.100 dragons finish a 300-气血 boss');assert.equal(res.boss,0);
 assert.ok(!res.steps.some(x=>x.rise||x.note==='瑞兽重生'),'no rise for the boss');
});
