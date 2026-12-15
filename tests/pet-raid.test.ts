import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,type State} from '../lib/domain/types';
import {affinityFor} from '../lib/domain/pet-catalog';
import {appendPetLedger,petCoinBalance} from '../lib/domain/treasure-ledger';
import {advancePetRaid,advanceRaid,raidDue,petRaidEdit,petRaidHit,petRaidSkip,petRaidStart,petRaidStop,petRaidView,raidCoinsFor,raidOver,raidPrizes,type RaidCast} from '../lib/domain/pet-raid';
import {bossFighter,raidFight,raidProject,raidRewardOf,raidSurvive,rewardEgg,timelineOf,raidTiming,type RaidGo} from '../lib/domain/pet-raid-rules';
import {movesOf,petDefense,petMaxHp,restingUntil} from '../lib/domain/pet-battle-rules';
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
   pets:{items:[0,1,2].map(k=>({id:`${id}-${k}`,kind:(['fire','qing','water'] as const)[k],source:'draw' as const,at:now-86400000,hatchedAt:now-86400000,grownAt:now-3600000,affinity:affinityFor(60,'fire'),curve:3}))}});
  appendPetLedger(s,{playerId:id,delta:100,kind:'grant',reason:'test',actor:'a0',at:now-1000,requestId:crypto.randomUUID()});
 }
 return s;
}
const acct=(s:State,i:number)=>s.accounts[i];
const hit=(s:State,i:number,at=now,petIds=[`p${i}-0`,`p${i}-1`,`p${i}-2`])=>petRaidHit(s,acct(s,i),{petIds,expectedPrice:s.settings.petRaid!.price,requestId:crypto.randomUUID()},at,()=>0.37);
const heal=(s:State,i:number)=>s.players[i].pets!.items.forEach(p=>{delete p.fight;delete p.wounds;delete p.raidUntil});

test('首领战不带九卷；快照保留已选旧秘术和等级，用本命补位，不卸真实配招',()=>{
 const s=fixture(),first=s.players[1].pets!.items[0],second=s.players[1].pets!.items[1];
 first.ascendedAt=now-30000;first.arts=['pojun','scrollWave'];first.skills={pojun:4,scrollWave:5};
 first.loadout=['foxfire','ember','pojun','scrollWave'];
 second.arts=['scrollHold'];second.loadout=['scrollHold'];
 const before=structuredClone(first.loadout);
 petRaidStart(s,acct(s,0),{endAt:end},now,cast);
 const go=hit(s,1);
 assert.ok(!JSON.stringify(go.team).includes('scroll'));
 assert.equal(go.team[0].skills?.pojun,4);assert.deepEqual(go.team[0].arts,['pojun']);
 assert.deepEqual(movesOf(go.team[0]).map(m=>m.id),['basic','foxfire','ember','pojun']);
 assert.equal(movesOf(go.team[1]).length,3);
 assert.deepEqual(first.loadout,before);assert.equal(first.skills.scrollWave,5);assert.deepEqual(second.loadout,['scrollHold']);
});

test('首领战读取只复制本人的回放，演算不会污染共享战报或提前结算',()=>{
 const s=fixture(),r=petRaidStart(s,acct(s,0),{endAt:end},now,cast);
 const go=hit(s,1),before=structuredClone(r);
 const simulated=petRaidView(s,acct(s,1),go.end+1).raid!;
 assert.equal(simulated.last?.id,go.id);
 assert.equal(petRaidView(s,acct(s,2),go.end+1).raid!.last,null);
 assert.deepEqual(r,before);
 advanceRaid(s,r,go.end+1,'a0');
 const saved=structuredClone(r.logs.p1);
 Object.defineProperty(r.logs,'p2',{enumerable:true,get(){throw Error('读取了其他人的历史回放')}});
 const mine=petRaidView(s,acct(s,1),go.end+2).raid!.last!;
 assert.deepEqual(mine,saved);
 mine.team[0].name='改动副本';
 assert.deepEqual(r.logs.p1,saved);
 assert.equal(petRaidView(s,acct(s,0),go.end+2).raid!.last,null);
});

test('首领战：只有宗主能开，昆仑四灵上架了就能用真的阵容；四位首领都是 Lv.100，白泽防御 ×3；5 羽币一次',()=>{
 const s=fixture();
 assert.throws(()=>petRaidStart(s,acct(s,1),{endAt:end},now,cast),/只有宗主/);
 assert.throws(()=>petRaidStart(s,acct(s,0),{endAt:end},now,[...cast.slice(0,3),{kind:'nope',role:'首领'}] as never),/还没上架/,'a cast pet not in the catalog');
 {const real=petRaidStart(structuredClone(s),acct(s,0),{endAt:end},now);
  assert.deepEqual(real.bosses.map(b=>[b.kind,b.name,b.role,b.level,b.guard]),[['wolf','小霜','护法',100,1],['panda','团团','护法',100,1],['leopard','小雪','护法',100,1],['baize','白泽','首领',100,3]])}
 assert.throws(()=>petRaidStart(s,acct(s,0),{endAt:now+1000},now,cast),/一分钟以后/);
 const r=petRaidStart(s,acct(s,0),{endAt:end},now,cast);
 assert.deepEqual(r.bosses.map(b=>[b.role,b.level,b.max,b.guard]),[['护法',100,50000,1],['护法',100,50000,1],['护法',100,50000,1],['首领',100,100000,3]]);
 assert.equal(r.price,5);assert.equal(r.bosses[3].aoe,3);
 assert.throws(()=>petRaidStart(s,acct(s,0),{endAt:end},now,cast),/已经有一场/);
});

test('出手按时间实时打：开打扣 5 羽币，灵宠这一场打完才结算气血；没打完不能再出手，也不能被挑战',async()=>{
 const s=fixture();petRaidStart(s,acct(s,0),{endAt:end},now,cast);const r=s.settings.petRaid!;
 const go=hit(s,1),line=timelineOf(go);
 assert.equal(petCoinBalance(s,'p1'),95);assert.equal(r.bosses[0].hp,50000,'nothing has landed yet');
 assert.equal(line.events[0].t,now+raidTiming.lead);assert.equal(go.end,line.end);
 const pets=s.players[1].pets!.items;assert.ok(pets.every(p=>p.raidUntil===go.end&&restingUntil(p)>=go.end),'busy until it is over');
 assert.throws(()=>hit(s,1,now+1000),/还在打/);
 // halfway: the page and the server agree, and nothing needs saving yet
 const mid=line.events[Math.floor(line.events.length/2)].t;
 assert.equal(advancePetRaid(s,mid),false,'a go part way through needs no save');
 const view=petRaidView(s,acct(s,2),mid).raid!,proj=raidProject(50000,50000,r.live as RaidGo[],mid);
 assert.equal(view.bosses[0].hp,proj.hp);assert.ok(proj.hp<50000);assert.equal(view.live.length,1);
 assert.equal(view.live[0].team[0].name,'','others do not see the pets\' names');
 // over: the pets keep what they had left, the fallen ones 重伤
 assert.equal(advancePetRaid(s,go.end),true);
 const dealt=line.events.reduce((n,e)=>n+Math.max(0,e.delta),0)-line.events.reduce((n,e)=>n+Math.max(0,-e.delta),0);
 assert.equal(r.bosses[0].hp,50000-dealt);assert.equal(r.live.length,0);assert.equal(r.logs.p1.done,line.events.length);
 const left=line.steps.at(-1)!.hp.team;
 pets.forEach((p,i)=>{assert.equal(p.fight!.hp,Math.max(0,left[i]));assert.equal(p.raidUntil,undefined);if(left[i]<=0)assert.ok(p.wounds?.length)});
 assert.equal(r.damage.p1.d,line.events.reduce((n,e)=>n+Math.max(0,e.delta),0));
 // same request, once; a changed price must be confirmed
 const requestId=crypto.randomUUID();
 const once=petRaidHit(s,acct(s,2),{petIds:['p2-0'],expectedPrice:5,requestId},go.end,()=>0.5),twice=petRaidHit(s,acct(s,2),{petIds:['p2-0'],expectedPrice:5,requestId},go.end,()=>0.9);
 assert.equal(once,twice);assert.equal(petCoinBalance(s,'p2'),95);
 assert.throws(()=>petRaidHit(s,acct(s,3),{petIds:['p3-0'],expectedPrice:6,requestId:crypto.randomUUID()},go.end),/409/);
 assert.throws(()=>petRaidHit(s,acct(s,3),{petIds:['p3-0','p3-0'],expectedPrice:5,requestId:crypto.randomUUID()},go.end),/只能上一次/);
 assert.throws(()=>petRaidHit(s,acct(s,3),{petIds:['p2-1'],expectedPrice:5,requestId:crypto.randomUUID()},go.end),/没有这只/);
 // through the command layer, as the page sends it
 await apply(s,acct(s,4),'petRaidHit',{petIds:['p4-0','p4-1'],expectedPrice:5,requestId:crypto.randomUUID()},go.end);
 assert.equal(petCoinBalance(s,'p4'),95);assert.equal(r.live.length,2);
 const poor=fixture(2);petRaidStart(poor,acct(poor,0),{endAt:end},now,cast);
 appendPetLedger(poor,{playerId:'p1',delta:-98,kind:'redeem',reason:'test',actor:'a1',at:now,requestId:crypto.randomUUID()});
 assert.throws(()=>hit(poor,1),/灵兽币不足/);
});

test('实时共享气血：一边把首领打倒，另一边正在打的那一场当场停下，气血按那一刻算；下一位首领出场',()=>{
 const s=fixture();petRaidStart(s,acct(s,0),{endAt:end},now,cast);const r=s.settings.petRaid!;
 const a=hit(s,1,now),b=hit(s,2,now+700),la=timelineOf(a),lb=timelineOf(b);
 // leave the boss just enough 气血 to fall a little after both have started hitting
 const merged=[...la.events.map(e=>({...e,who:'a'})),...lb.events.map(e=>({...e,who:'b'}))].sort((x,y)=>x.t-y.t||(x.who<y.who?-1:1));
 let need=0,kill:typeof merged[number]|undefined;for(const e of merged){if(e.t<now+5000)continue;need+=Math.max(0,e.delta);if(e.delta>0&&need>300){kill=e;break}}
 assert.ok(kill,'both goes reach that far');
 const before=merged.filter(e=>e.t<kill!.t||e===kill).reduce((n,e)=>n+e.delta,0);
 r.bosses[0].hp=before;
 assert.equal(advancePetRaid(s,kill!.t-1),false);
 const p=raidProject(before,50000,r.live as RaidGo[],kill!.t);assert.equal(p.hp,0);assert.equal(p.fell!.t,kill!.t);
 assert.equal(advancePetRaid(s,kill!.t),true);
 assert.equal(r.stage,1);assert.equal(r.bosses[0].hp,0);assert.equal(r.bosses[0].downAt,kill!.t);assert.equal(r.bosses[0].downBy,kill!.who==='a'?'p1':'p2');
 assert.equal(r.live.length,0,'both goes stop at that moment');
 for(const [go,line,pid,i] of [[a,la,'p1',1],[b,lb,'p2',2]] as const){
  const log=r.logs[pid];assert.ok(log.done<line.events.length,'cut short');assert.ok(log.cut);
  assert.ok(line.events.slice(0,log.done).every(e=>e.t<=kill!.t));
  const left=log.done?line.steps[log.done-1].hp.team:go.team.map(x=>x.hp);
  s.players[i].pets!.items.forEach((x,k)=>{assert.equal(x.fight!.hp,Math.max(0,left[k]));assert.equal(x.fight!.at,kill!.t)});
 }
 assert.equal(r.damage.p1.d+r.damage.p2.d,before,'every point of 气血 counted to someone, none twice');
 // the next one starts fresh
 heal(s,1);const next=hit(s,1,kill!.t+10);assert.equal(next.stage,1);assert.equal(next.boss.kind,'turtle');assert.equal(next.boss.hp,50000);
});

test('白泽的群攻打到全队；狂暴让每一场都打得完',()=>{
 const team=['fire','qing','water','turtle','kun'].map((k,i)=>{const max=petMaxHp(k as never,'ascend',100);return {kind:k as never,stage:'ascend' as const,level:100,hp:max,max,petId:'x'+i,name:k}});
 const boss=bossFighter({kind:'dragon',name:'白泽',level:100,max:100000,hp:100000,boost:0.9,guard:1});
 for(let seed=1;seed<=10;seed++){
  const r=raidFight(team,{...boss,aoe:3,aoeName:'万象天辉'},seed);
  const aoe=r.steps.filter(x=>x.kind==='aoe');assert.ok(aoe.length>0);
  assert.ok(aoe.every(x=>x.targets!.length===x.hits!.length&&x.targets!.length>=1));
  assert.equal(aoe[0].targets!.length,5,'the first one hits all five');
  assert.ok(r.rounds<200,'狂暴: no fight goes on and on');assert.ok(r.team.every(h=>h<=0)||r.won);
 }
});

test('打倒白泽的那一下结算：第 1 名白泽蛋 + 200，第 2–6 名护法蛋，羽币按名次；只发一次，之后不能再打',()=>{
 const s=fixture(12);petRaidStart(s,acct(s,0),{endAt:end},now,cast);const r=s.settings.petRaid!;
 r.stage=3;r.bosses.slice(0,3).forEach(b=>{b.hp=0;b.downAt=now});
 // everyone gets some damage in: one go each, one after another
 let t=now;
 for(let i=1;i<12;i++){r.bosses[3].hp=100000;const go=hit(s,i,t);t=go.end;advancePetRaid(s,t);heal(s,i)}
 assert.ok(Object.keys(r.damage).length>=10);
 const before=new Map(s.players.map(p=>[p.id,petCoinBalance(s,p.id)])),eggs=new Map(s.players.map(p=>[p.id,p.pets!.items.length]));
 r.bosses[3].hp=1;const last=hit(s,3,t);
 const first=timelineOf(last).events.find(e=>e.delta>0)!;
 advancePetRaid(s,first.t);
 assert.equal(r.wonAt,first.t);assert.ok(r.prizes&&r.prizes.length>=10);
 const top=r.prizes[0],lead=s.players.find(p=>p.id===top.playerId)!;
 assert.equal(top.rank,1);assert.equal(top.egg!.kind,'dragon');assert.equal(top.coins,200);
 assert.ok(lead.pets!.items.some(p=>p.id===top.egg!.petId&&p.source==='raid'&&!p.hatchedAt));
 for(const x of r.prizes){
  assert.equal(x.coins,raidCoinsFor(x.rank));
  assert.equal(!!x.egg,x.rank<=raidPrizes.guardianEggRanks[1],`rank ${x.rank}`);
  if(x.rank>=2&&x.rank<=6)assert.ok(['tiger','turtle','qilin'].includes(x.egg!.kind));
  const paid=x.playerId==='p3'?5:0;
  assert.equal(petCoinBalance(s,x.playerId),before.get(x.playerId)!+x.coins-paid);
  assert.equal(s.players.find(p=>p.id===x.playerId)!.pets!.items.length,eggs.get(x.playerId)!+(x.egg?1:0));
 }
 assert.deepEqual(r.prizes.map(x=>x.damage),[...r.prizes.map(x=>x.damage)].sort((a,b)=>b-a),'by damage');
 assert.equal(raidCoinsFor(11),20);
 heal(s,4);assert.throws(()=>hit(s,4,first.t+10),/已经被打倒/);
 assert.throws(()=>petRaidEdit(s,acct(s,0),{endAt:end+3600000},first.t+10),/已经被打倒/);
 assert.equal(advancePetRaid(s,first.t+20),false);
 assert.equal(s.audits.filter(x=>x.action==='petRaidWin').length,1,'once');
 assert.ok(raidOver(s,first.t+20));
 const v=petBattleView(s,acct(s,0),realmLedger(s,first.t+20),first.t+20);
 assert.equal(v.raid.raid!.prizes!.length,r.prizes.length);assert.equal(v.raid.raid!.on,false);
});

test('时间到了白泽没倒：正在打的停在结束时间，不发奖，也不能再打；宗主可以改结束时间和首领剩下的气血，或者直接结束',()=>{
 const s=fixture();petRaidStart(s,acct(s,0),{endAt:end},now,cast);const r=s.settings.petRaid!;
 const go=hit(s,1,end-3000);
 assert.equal(raidOver(s,now),false);
 assert.throws(()=>hit(s,2,end),/已经结束/);
 assert.equal(r.live.length,0);assert.ok(r.logs.p1.done<timelineOf(go).events.length);assert.ok(timelineOf(go).events.slice(0,r.logs.p1.done).every(e=>e.t<=end));
 assert.equal(r.prizes,undefined);assert.ok(raidOver(s,end));
 // the owner may still move the end later: it opens again; an earlier one too, while it is on
 assert.throws(()=>petRaidEdit(s,acct(s,0),{},end+1000),/没有改动/);
 petRaidEdit(s,acct(s,0),{endAt:end+7200000},end+1000);assert.equal(r.endAt,end+7200000);assert.equal(raidOver(s,end+2000),false);
 heal(s,2);const again=hit(s,2,end+2000);assert.equal(again.stage,0);
 petRaidEdit(s,acct(s,0),{endAt:end+3600000},end+3000);assert.equal(r.endAt,end+3600000);
 assert.equal(r.bosses[0].hp,50000-r.logs.p1.dealt,'an end-time change leaves the 气血 alone');
 const t=fixture();petRaidStart(t,acct(t,0),{endAt:end},now,cast);const q=t.settings.petRaid!;
 petRaidEdit(t,acct(t,0),{endAt:end+3600000,hp:1234,price:3},now);
 assert.equal(q.endAt,end+3600000);assert.equal(q.bosses[0].hp,1234);assert.equal(q.price,3);
 assert.throws(()=>petRaidEdit(t,acct(t,1),{hp:1},now),/只有宗主/);
 hit(t,2,now+10);
 petRaidStop(t,acct(t,0),{},now+20);assert.ok(q.stoppedAt);assert.equal(q.live.length,0);assert.throws(()=>hit(t,3,now+30),/已经结束/);
 assert.equal(q.prizes,undefined);
 const view=petRaidView(t,acct(t,2),now+40);assert.equal(view.raid!.on,false);
 // a dry run on a copy changes nothing
 const copy=structuredClone(q);advanceRaid(t,copy,now+50,'a0',Math.random,true);assert.deepEqual(copy.bosses,q.bosses);
});

// 白泽是首领时不会「瑞兽重生」：它的气血是全宗门的，倒下就是这一关打完；第 44 版及以前球友自己的白泽化形能重生一次。
test('首领白泽倒下就是倒下，不会瑞兽重生',()=>{
 const boss=bossFighter({kind:'baize',name:'白泽',level:100,max:300,hp:300,boost:0.9,guard:1});
 const team=[0,1,2].map(i=>{const max=petMaxHp('dragon','ascend',100);return {kind:'dragon' as const,stage:'ascend' as const,level:100,hp:max,max,petId:'t'+i,name:'龙'+i}});
 const res=raidFight(team,boss,7);
 assert.ok(res.won,'three Lv.100 dragons finish a 300-气血 boss');assert.equal(res.boss,0);
 assert.ok(!res.steps.some(x=>x.rise||x.note==='瑞兽重生'),'no rise for the boss');
});

// 不能秒杀：气血还有一半以上的灵宠一招打不倒（最少留 1 点），大伤害照样有
test('首领一招打不倒还有一半以上气血的灵宠，但大伤害照样打得出来',()=>{
 let moves=0,late=0,big=0;
 for(const [kind,boost,guard,aoe] of [['wolf',0.7,1,0],['leopard',0.7,1,0],['baize',0.9,3,3]] as const)for(let seed=1;seed<=25;seed++){
  // weak ones fall early; strong Lv.100 ones last into 狂暴
  const strong=seed%2===0,stage=strong?'ascend' as const:'adult' as const,level=strong?100:30;
  const team=(['fire','qing','turtle'] as const).map((k,i)=>{const max=petMaxHp(k,stage,level);return {kind:k,stage,level,hp:max,max,petId:'t'+i,name:k}});
  const boss={...bossFighter({kind,name:'首领',level:100,max:100000,hp:100000,boost,guard}),...(aoe?{aoe,aoeName:'群攻'}:{})};
  const r=raidFight(team,boss,seed);let hp=team.map(t=>t.max);
  for(const x of r.steps){
   if(x.by===1&&x.hits?.length)(x.targets??[]).forEach((t,i)=>{const d=x.kind==='aoe'?x.hits![i].damage:x.hits!.reduce((n,h)=>n+h.damage,0);moves++;if(x.round>=30)late++;
    if(d>=team[t].max*0.4)big++;
    if(hp[t]>=team[t].max*raidSurvive)assert.ok(x.hp.team[t]>=1,`${kind} seed ${seed} round ${x.round}: ${hp[t]} of ${team[t].max} fell to one move`)});
   hp=x.hp.team.slice();
  }
 }
 assert.ok(moves>500&&late>0,'enough moves, some under 狂暴');
 assert.ok(big>0,'big hits still land');
});

// 每次读取都先用 raidDue 粗判：它说"没事"的时候，完整试跑也一定没有要保存的结果；大多数读取可以直接跳过
test('raidDue 只在可能有结果时才放行完整试跑，从不漏掉一场打完、首领倒下或时间到',()=>{
 const s=fixture(6);petRaidStart(s,acct(s,0),{endAt:now+40*60000},now,cast);const r=s.settings.petRaid!;
 for(const b of r.bosses)b.hp=b.max=6000;
 let t=now,skipped=0,checked=0,decided=0;
 for(let i=1;i<6;i++)hit(s,i,now+i*2000);
 const last=now+30*60000;
 for(;t<=last;t+=1500){
  // someone comes back for more as soon as their go is settled
  for(let i=1;i<6;i++)if(!r.live.some(f=>f.playerId==='p'+i)&&!r.wonAt&&t<last-120000){heal(s,i);try{hit(s,i,t)}catch{/* 首领战已结束 */}}
  const due=raidDue(r,t),trial=structuredClone(r),decisive=advanceRaid(s,trial,t,'x',Math.random,true);
  checked++;if(!due)skipped++;
  assert.ok(due||!decisive,`at +${t-now} ms raidDue said no, but the clock decided something`);
  if(advancePetRaid(s,t))decided++;
 }
 assert.ok(decided>3&&r.stage>0,`goes ended and bosses fell along the way (${decided}, stage ${r.stage})`);
 assert.ok(skipped>checked/2,`most reads skip the trial (${skipped}/${checked})`);
 // the end time always lets it through while anyone is still fighting
 heal(s,1);appendPetLedger(s,{playerId:'p1',delta:100,kind:'grant',reason:'test',actor:'a0',at:last-1,requestId:crypto.randomUUID()});if(!r.wonAt){hit(s,1,last);assert.equal(raidDue(r,r.endAt),true)}
});

// 2026-12-11 宗主：护法和白泽的防御倍数可以实时调；正在打的那一场照开打时的打完，下一场起按新的
test('宗主实时调护法和白泽的防御倍数：只管没倒下的，已经开打的那一场不变；只有宗主能调，范围 0.5–20（2026-12-15 宗主从 10 放宽）',()=>{
 const s=fixture();petRaidStart(s,acct(s,0),{endAt:end},now,cast);const r=s.settings.petRaid!;
 const before=hit(s,1,now),defBefore=before.boss.defense!;
 assert.throws(()=>petRaidEdit(s,acct(s,2),{bossGuard:5},now+1000));
 assert.throws(()=>petRaidEdit(s,acct(s,0),{guardianGuard:0.2},now+1000));
 assert.throws(()=>petRaidEdit(s,acct(s,0),{bossGuard:21},now+1000));
 petRaidEdit(s,acct(s,0),{guardianGuard:2.04,bossGuard:5},now+1000);
 assert.deepEqual(r.bosses.map(b=>b.guard),[2,2,2,5],'rounded to one decimal');
 assert.equal(r.live[0].boss.defense,defBefore,'the go already on keeps its defence');
 const next=hit(s,2,now+2000);assert.ok(Math.abs(next.boss.defense!-defBefore*2)<1e-6,'the next go fights the new defence');
 // a fallen guardian keeps what it fell with
 r.bosses[0].downAt=now+3000;petRaidEdit(s,acct(s,0),{guardianGuard:4},now+4000);
 assert.deepEqual(r.bosses.map(b=>b.guard),[2,4,4,5]);
 assert.equal(s.audits.filter(x=>x.action==='petRaidEdit').length,2);
});

// 2026-12-11 宗主：球友攻击加成也可以实时调；下一场出手起，每只出战灵宠的伤害 ×这个
test('宗主调球友攻击加成：下一场出手的灵宠都带上加成，同一场打得比不加成多；调回 1 就去掉',()=>{
 const s=fixture();petRaidStart(s,acct(s,0),{endAt:end},now,cast);const r=s.settings.petRaid!;
 assert.equal(petRaidView(s,acct(s,1),now).raid!.atk,1);
 assert.throws(()=>petRaidEdit(s,acct(s,1),{atk:2},now+1));
 petRaidEdit(s,acct(s,0),{atk:2},now+1);assert.equal(r.atk,2);
 const go=hit(s,1,now+2);assert.ok(go.team.every(x=>x.boost===2));
 const fight=(team:typeof go.team)=>raidFight(team,go.boss,go.seed,go.bv).steps.reduce((n,x)=>Math.max(n,go.boss.hp-x.hp.boss),0);
 assert.ok(fight(go.team)>fight(go.team.map(x=>({...x,boost:undefined}))),'boosted pets take more off the boss');
 assert.equal(petRaidView(s,acct(s,2),now+3).raid!.atk,2);
 petRaidEdit(s,acct(s,0),{atk:1},now+4);assert.equal(r.atk,undefined);
 assert.ok(hit(s,2,now+5).team.every(x=>x.boost===undefined));
});

// 2026-12-11 宗主：首领战奖励也可以改；打倒白泽那一刻按改过的发（白泽灵蛋的名次见下一项）
test('宗主改首领战奖励：只有宗主能改，名次和灵蛋范围要合理，打倒白泽时按改过的发',()=>{
 const s=fixture();petRaidStart(s,acct(s,0),{endAt:end},now,cast);const r=s.settings.petRaid!;
 assert.deepEqual(petRaidView(s,acct(s,1),now).raid!.reward,{coins:[...raidPrizes.coins],rest:raidPrizes.rest,eggs:[...raidPrizes.guardianEggRanks],lead:[1,1]});
 const reward={coins:[500,300],rest:0,eggs:[2,2] as [number,number]};
 assert.throws(()=>petRaidEdit(s,acct(s,1),{reward},now+1));
 assert.throws(()=>petRaidEdit(s,acct(s,0),{reward:{...reward,eggs:[1,3]}},now+1),/不能重叠/);
 assert.throws(()=>petRaidEdit(s,acct(s,0),{reward:{...reward,eggs:[4,3]}},now+1));
 assert.throws(()=>petRaidEdit(s,acct(s,0),{reward:{...reward,coins:[]}},now+1));
 assert.throws(()=>petRaidEdit(s,acct(s,0),{reward:{...reward,coins:[Number.NaN]}},now+1));
 petRaidEdit(s,acct(s,0),{reward},now+1);assert.deepEqual(r.reward,{...reward,lead:[1,1]},'a page without the 白泽 ranks keeps them');
 assert.deepEqual(petRaidView(s,acct(s,1),now+2).raid!.reward,{...reward,lead:[1,1]});
 assert.equal(raidCoinsFor(1,r.reward),500);assert.equal(raidCoinsFor(3,r.reward),0);
 // three members hit 白泽 in turn; the third brings it down
 r.stage=3;r.bosses.slice(0,3).forEach(b=>{b.hp=0;b.downAt=now});
 let t=now+3;for(const i of [1,2]){r.bosses[3].hp=100000;const go=hit(s,i,t);t=go.end;advancePetRaid(s,t);heal(s,i)}
 r.bosses[3].hp=1;const last=hit(s,3,t),first=timelineOf(last).events.find(e=>e.delta>0)!;advancePetRaid(s,first.t);
 assert.ok(r.prizes&&r.prizes.length===3);
 for(const x of r.prizes){
  assert.equal(x.coins,[500,300,0][x.rank-1]);
  if(x.rank===1)assert.equal(x.egg!.kind,'dragon');else if(x.rank===2)assert.ok(['tiger','turtle','qilin'].includes(x.egg!.kind));else assert.equal(x.egg,undefined);
 }
});

// 2026-12-12 宗主：白泽灵蛋给第几名到第几名也能改，和护法灵蛋一样；不发就都填 0
test('宗主改白泽灵蛋的名次：可以给多个名次或不发，和护法灵蛋不能重叠，旧的奖励照第 1 名',()=>{
 const s=fixture();petRaidStart(s,acct(s,0),{endAt:end},now,cast);const r=s.settings.petRaid!;
 const reward={coins:[100],rest:10,eggs:[3,3] as [number,number],lead:[1,2] as [number,number]};
 assert.throws(()=>petRaidEdit(s,acct(s,0),{reward:{...reward,lead:[2,3]}},now+1),/不能重叠/);
 assert.throws(()=>petRaidEdit(s,acct(s,0),{reward:{...reward,lead:[2,1]}},now+1),/前小后大/);
 assert.throws(()=>petRaidEdit(s,acct(s,0),{reward:{...reward,lead:[0,2]}},now+1),/前小后大/);
 petRaidEdit(s,acct(s,0),{reward},now+1);assert.deepEqual(r.reward,reward);
 assert.deepEqual([1,2,3,4].map(k=>rewardEgg(r.reward!,k)),['lead','lead','guardian',null]);
 assert.deepEqual([1,2].map(k=>rewardEgg({...reward,lead:[0,0]},k)),[null,null],'none');
 assert.deepEqual([1,2].map(k=>rewardEgg({coins:[1],rest:0,eggs:[2,2]},k)),['lead','guardian'],'saved before: the 1st');
 assert.deepEqual(raidRewardOf({reward:{coins:[1],rest:0,eggs:[2,2]}}).lead,[1,1]);
 // the 1st and 2nd both get a 白泽 egg, the 3rd a 护法 one
 r.stage=3;r.bosses.slice(0,3).forEach(b=>{b.hp=0;b.downAt=now});
 let t=now+3;for(const i of [1,2]){r.bosses[3].hp=100000;const go=hit(s,i,t);t=go.end;advancePetRaid(s,t);heal(s,i)}
 r.bosses[3].hp=1;const last=hit(s,3,t),first=timelineOf(last).events.find(e=>e.delta>0)!;advancePetRaid(s,first.t);
 assert.deepEqual(r.prizes!.map(x=>[x.rank,x.egg?.kind==='dragon'?'lead':x.egg?'guardian':null,x.coins]),[[1,'lead',100],[2,'lead',10],[3,'guardian',10]]);
});

test('白泽（首领）不受五行克制：只有首领那一场带标记，两边都按 ×1；护法照旧克制；旧出手照原样回放',()=>{
 const s=fixture(),r=petRaidStart(s,acct(s,0),{endAt:end},now,cast);
 const guardGo=hit(s,1);assert.equal(guardGo.boss.noElement,undefined,'a 护法 keeps the elements');
 r.stage=3;const leadGo=hit(s,2,now+1000);assert.equal(leadGo.boss.noElement,true,'the 首领 does not');
 const flagged=(f:typeof leadGo)=>raidFight(f.team,f.boss,f.seed,f.bv).steps.flatMap(x=>x.hits??[]).filter(h=>h.strong||h.weak).length;
 assert.equal(flagged(leadGo),0,'no hit on or from the 首领 is strong or weak');
 const withElements={...leadGo,boss:{...leadGo.boss,noElement:undefined}};
 assert.ok(flagged(withElements)>0,'the same go with the elements: 雷 beats 水, 水 is weak against it');
 assert.deepEqual(petRaidView(s,acct(s,2),now+1000).raid!.live.find(x=>x.id===leadGo.id)!.boss.noElement,true,'the page replays it the same way');
});

test('宗主取消排名资格：伤害照样打在首领身上，但不进榜、不领奖，名次往前补；可以恢复；只有宗主能改；谱尼不能出战',()=>{
 const s=fixture(),r=petRaidStart(s,acct(s,0),{endAt:end},now,cast);
 for(const i of [1,2,3])hit(s,i,now+i*1000);
 const later=now+600000;advanceRaid(s,r,later,'a0');
 const before=petRaidView(s,acct(s,0),later).raid!,hpBefore=r.bosses[r.stage].hp,cheat=before.board[0].playerId;
 assert.equal(before.entrants!.length,3,'the owner sees everyone who took part');assert.equal(petRaidView(s,acct(s,2),later).raid!.entrants,null,'members do not');
 assert.throws(()=>petRaidEdit(s,acct(s,1),{exclude:{playerId:cheat,on:true}},later),/只有宗主/);
 assert.throws(()=>petRaidEdit(s,acct(s,0),{exclude:{playerId:'p7',on:true}},later),/没有参加/);
 petRaidEdit(s,acct(s,0),{exclude:{playerId:cheat,on:true}},later);
 assert.deepEqual(r.excluded,[cheat]);assert.equal(r.bosses[r.stage].hp,hpBefore,'the damage stays on the boss');
 const after=petRaidView(s,acct(s,0),later).raid!;
 assert.ok(!after.board.some(x=>x.playerId===cheat));assert.equal(after.board[0].playerId,before.board[1].playerId,'the next one moves up');assert.equal(after.players,2);
 const own=petRaidView(s,s.accounts.find(x=>x.playerId===cheat)!,later).raid!;assert.equal(own.me,null);assert.equal(own.excludedMe,true);
 {const i=Number(cheat.slice(1));heal(s,i);assert.throws(()=>hit(s,i,later),/取消了你这次首领战的资格/,'no more goes');}
 assert.equal(after.entrants!.find(x=>x.playerId===cheat)!.excluded,true);
 petRaidEdit(s,acct(s,0),{exclude:{playerId:cheat,on:false}},later);assert.equal(r.excluded,undefined,'restored');
 petRaidEdit(s,acct(s,0),{exclude:{playerId:cheat,on:true}},later);
 // prizes skip them: knock everything down with the remaining players
 r.stage=r.bosses.length-1;for(const b of r.bosses)b.hp=b===r.bosses[r.stage]?1:0;
 const other=[1,2,3].find(i=>'p'+i!==cheat)!;heal(s,other);hit(s,other,later+1000);advanceRaid(s,r,later+3600000,'a0');
 assert.ok(r.wonAt,'白泽 down');assert.ok(!r.prizes!.some(x=>x.playerId===cheat),'no prize for them');assert.equal(r.prizes![0].rank,1);
 // 谱尼 cannot join a go
 const s2=fixture(),r2=petRaidStart(s2,acct(s2,0),{endAt:end},now,cast);s2.players[1].pets!.items[0].kind='puni';
 assert.throws(()=>hit(s2,1),/谱尼不能参加首领战/);assert.equal(r2.live.length,0);
});

test('宗主撤回伤害：现在这位首领加回气血，那位球友的伤害扣掉；不能超过他打的、不能超过首领上限；只有宗主',()=>{
 const s=fixture(),r=petRaidStart(s,acct(s,0),{endAt:end},now,cast);
 hit(s,1);hit(s,2,now+500);const later=now+600000;advanceRaid(s,r,later,'a0');
 const b=r.bosses[r.stage],hp0=b.hp,d1=r.damage.p1.d,entry=petRaidView(s,acct(s,0),later).raid!.entrants!.find(x=>x.playerId==='p1')!;
 assert.equal(entry.onBoss,d1,'what p1 dealt on the boss now, from the feed');
 assert.throws(()=>petRaidEdit(s,acct(s,1),{revoke:{playerId:'p1',amount:1}},later),/只有宗主/);
 assert.throws(()=>petRaidEdit(s,acct(s,0),{revoke:{playerId:'p1',amount:d1+1}},later),/一共只打了/);
 assert.throws(()=>petRaidEdit(s,acct(s,0),{revoke:{playerId:'p5',amount:1}},later),/没有参加/);
 petRaidEdit(s,acct(s,0),{revoke:{playerId:'p1',amount:d1}},later);
 assert.equal(b.hp,hp0+d1);assert.equal(r.damage.p1.d,0);assert.equal(r.damage.p1.hits,1,'the go still counts as made');
 assert.ok(!petRaidView(s,acct(s,0),later).raid!.board.some(x=>x.playerId==='p1'),'no damage left: off the board');
 b.hp=b.max-10;assert.throws(()=>petRaidEdit(s,acct(s,0),{revoke:{playerId:'p2',amount:Math.min(11,r.damage.p2.d)}},later),/最多加回到/);
 assert.equal(s.audits.at(-1)!.action,'petRaidEdit');
});

test('每次出手最多派 6 只灵宠（宗主 2026-12-11，原来 20 只）',()=>{
 const s=fixture(2),p=s.players[1];
 p.pets!.items.push(...[3,4,5,6].map(k=>({...structuredClone(p.pets!.items[k%3]),id:`p1-${k}`})));
 petRaidStart(s,acct(s,0),{endAt:end},now,cast);
 const seven=p.pets!.items.map(x=>x.id);assert.equal(seven.length,7);
 assert.throws(()=>hit(s,1,now,seven),/每次最多派 6 只灵宠/);
 assert.equal(s.settings.petRaid!.live.length,0,'nothing was sent');
 const go=hit(s,1,now,seven.slice(0,6));assert.equal(go.team.length,6);
});

test('小雪带满级玄冰封（首领战专属）：会冰封灵宠，冰住的那只少动一回合，战报写「被冰封」',()=>{
 const snow=bossFighter({kind:'leopard',name:'小雪',level:100,max:50000,hp:50000,boost:0.7,guard:0.5});
 assert.deepEqual(snow.arts,['xuanbing']);assert.equal(snow.skills!.xuanbing,5);assert.equal(snow.iceOdds,0.9,'90%, above the Lv.5 80%');assert.deepEqual(snow.moves,['swipe','rend','crouch','xuanbing']);
 assert.equal(bossFighter({kind:'panda',name:'团团',level:100,max:50000,hp:50000,boost:0.7,guard:0.5}).arts,undefined,'the others are as they were');
 const team=(['tiger','qilin','kun'] as const).map(kind=>{const m=petMaxHp(kind,'ascend',20);return {kind,stage:'ascend' as const,level:20,hp:m,max:m,defense:petDefense(kind,'ascend',20),petId:kind,name:kind}});
 let froze=0,iced=0;
 for(let seed=1;seed<30;seed++){const r=raidFight(team,snow,seed);froze+=r.steps.filter(x=>x.by===1&&x.note==='冰封').length;iced+=r.steps.filter(x=>x.by===0&&x.stunned&&x.note==='被冰封，动弹不得').length}
 assert.ok(froze>0,'it freezes');assert.ok(iced>0,'a frozen pet loses its move');
});

test('白泽带三护法（宗主 2026-12-11）：护法每场 1 万满血重来，灵宠随机打白泽或护法，四个都会出手；只有打在白泽身上的扣它气血',()=>{
 const team=(['tiger','qilin','kun','turtle'] as const).map(kind=>{const m=petMaxHp(kind,'ascend',80);return {kind,stage:'ascend' as const,level:80,hp:m,max:m,defense:petDefense(kind,'ascend',80),boost:3,petId:kind,name:kind}});
 const lead={...bossFighter({kind:'dragon',name:'白泽',level:100,max:100000,hp:100000,boost:0.9,guard:1}),aoe:3,aoeName:'万象天辉',noElement:true};
 const esc=(['wolf','panda','leopard'] as const).map(kind=>bossFighter({kind,name:kind,level:100,max:10000,hp:10000,boost:0.7,guard:0.5}));
 const plain=raidFight(team,lead,5);assert.equal(plain.escorts,undefined,'without escorts as before');assert.ok(plain.steps.every(x=>x.target===undefined&&x.hp.escorts===undefined));
 const targets=new Set<number>(),movers=new Set<number>();
 for(let seed=1;seed<=12;seed++){
  const r=raidFight(team,lead,seed,undefined,esc);
  assert.equal(r.escorts!.length,3);
  for(const x of r.steps){
   assert.equal(x.hp.escorts!.length,3);
   if(x.by===0&&x.target!==undefined)targets.add(x.target);
   if(x.by===1&&x.foe!==undefined)movers.add(x.foe);
   if(x.by===0&&x.hits?.length&&x.target!==0)assert.ok(!x.bossDown,'a hit on an escort never brings 白泽 down');
  }
  // 白泽 only loses 气血 to hits on it (and its own burns)
  let prev=lead.hp;for(const x of r.steps){if(x.hp.boss<prev)assert.ok(x.target===0||x.kind==='burn'&&x.foe===0,`step ${x.n}`);prev=x.hp.boss}
  // a fallen escort is never picked again
  const fell=new Map<number,number>();r.steps.forEach(x=>{if(x.foeDown!==undefined)fell.set(x.foeDown,x.n)});
  for(const [k,n] of fell)assert.ok(r.steps.every(x=>x.n<=n||x.target!==k&&x.foe!==k),'down stays down');
 }
 assert.deepEqual([...targets].sort(),[0,1,2,3],'pets go for 白泽 and each escort');assert.deepEqual([...movers].sort(),[0,1,2,3],'all four move');
});

test('白泽这一关出手：护法气血全宗共享（各 1 万），打掉的算进排名，倒下就没了；白泽只扣打在它身上的',()=>{
 const s=fixture(4);petRaidStart(s,acct(s,0),{endAt:end},now,cast);const r=s.settings.petRaid!;
 const g0=hit(s,1);assert.equal(g0.escorts,undefined,'a 护法 stage has none');assert.equal(r.escorts,undefined);
 advanceRaid(s,r,g0.end+1,'x');heal(s,1);
 r.stage=3;const v0=petRaidView(s,acct(s,2),g0.end+1).raid!;assert.deepEqual(v0.escorts.map(x=>[x.kind,x.hp]),[['tiger',10000],['turtle',10000],['qilin',10000]],'shown full before anyone goes');
 const before=r.bosses[3].hp,had=r.damage.p2?.d??0;
 const go=hit(s,2,g0.end+2);
 assert.deepEqual(go.escorts!.map(x=>[x.kind,x.hp,x.max]),[['tiger',10000,10000],['turtle',10000,10000],['qilin',10000,10000]]);
 assert.equal(go.escorts![0].defense,bossFighter({...r.bosses[0],max:10000,hp:10000}).defense,'the 护法 settings');
 const line=timelineOf(go),onBoss=line.events.reduce((n,e)=>n+Math.max(0,e.delta),0);
 advanceRaid(s,r,go.end+1,'x');
 assert.ok(before-r.bosses[3].hp<=onBoss,'only hits on 白泽 come off it');
 const lost=r.escorts!.reduce((n,e)=>n+e.max-e.hp,0);assert.ok(lost>0,'the escorts kept what they lost');
 assert.equal(r.damage.p2.d-had,r.logs.p2.dealt,'what the go dealt is on the board');
 assert.equal(r.logs.p2.dealt,Math.min(onBoss,before)+lost);
 // the next go meets them as they are now
 heal(s,3);const next=hit(s,3,go.end+2);assert.deepEqual(next.escorts!.map(x=>x.hp),r.escorts!.map(x=>x.hp));
 advanceRaid(s,r,next.end+1,'x');
 // one brought down stays down: it never moves or gets picked again, and nothing more counts on it
 r.escorts![1].hp=0;heal(s,1);const after=hit(s,1,next.end+2);assert.equal(after.escorts![1].hp,0);
 const steps=timelineOf(after).steps;assert.ok(steps.every(x=>x.target!==2&&x.foe!==2),'the fallen one sits it out');
 const v=petRaidView(s,acct(s,1),after.end+1).raid!;assert.equal(v.escorts[1].hp,0);assert.equal(v.last!.escorts!.length,3);
});

test('伏魔丹：服下后 1 小时内开打的首领战，灵宠伤害 ×2，和宗主的攻击加成相乘；过了时间照旧',()=>{
 const s=fixture(3);petRaidStart(s,acct(s,0),{endAt:end},now,cast);const r=s.settings.petRaid!;
 s.players[1].pets!.buffs={raid:[{from:now-1,until:now+3600000}]};
 const g=hit(s,1);assert.ok(g.team.every(x=>x.boost===2));
 r.atk=3;const g2=hit(s,2);assert.ok(g2.team.every(x=>x.boost===3),'no pill, the owner\'s ×3 only');
 advanceRaid(s,r,g.end+1,'x');heal(s,1);
 const g3=hit(s,1,g.end+2);assert.ok(g3.team.every(x=>x.boost===6),'×3 and ×2');
 advanceRaid(s,r,g3.end+1,'x');heal(s,1);
 const g4=hit(s,1,now+3600000);assert.ok(g4.team.every(x=>x.boost===3),'the hour is over');
});

test('跳过（宗主 2026-12-15）：剩下的招马上一起落下，伤害和不跳过一样，灵宠马上回来；只能跳过自己的',()=>{
 const s=fixture(),r=petRaidStart(s,acct(s,0),{endAt:end},now,cast);
 const go=hit(s,1),slow=structuredClone(s);
 const full=timelineOf(go).end;assert.ok(full>now+5000,'a go takes a while');
 assert.throws(()=>petRaidSkip(s,acct(s,2),{goId:go.id},now+2000),/只能跳过自己的/);
 petRaidSkip(s,acct(s,1),{goId:go.id},now+2000);
 assert.equal(r.live.length,0,'settled at once');
 assert.equal(r.logs.p1.skip,now+2000);assert.equal(r.logs.p1.end,now+2000);
 assert.ok(s.players[1].pets!.items.every(p=>p.raidUntil===undefined),'the pets are back');
 // the same moves and the same damage as playing it out
 const q=slow.settings.petRaid!;advanceRaid(slow,q,full+1,'a0');
 assert.equal(r.logs.p1.dealt,q.logs.p1.dealt);assert.ok(r.logs.p1.dealt>0);
 assert.equal(r.damage.p1.d,q.damage.p1.d);
 assert.equal(r.bosses[r.stage].hp,q.bosses[q.stage].hp);
 // again: nothing left to skip
 petRaidSkip(s,acct(s,1),{goId:go.id},now+3000);assert.equal(r.logs.p1.dealt,q.logs.p1.dealt);
 // and another go right away
 heal(s,1);const next=hit(s,1,now+4000);assert.equal(r.live[0].id,next.id);
 const view=apply(s,acct(s,1),'petRaidSkip',{goId:next.id},now+5000);assert.equal(r.live.length,0);void view;
});

test('宗主可以上去打，也上榜，但不领名次奖励：排在宗主后面的人往前顶一位领奖（2026-12-15）',()=>{
 const s=fixture(6);petRaidStart(s,acct(s,0),{endAt:end},now,cast);const r=s.settings.petRaid!;
 r.stage=3;r.bosses.slice(0,3).forEach(b=>{b.hp=0;b.downAt=now});
 let t=now;
 for(let i=0;i<6;i++){r.bosses[3].hp=100000;const go=hit(s,i,t);t=go.end;advancePetRaid(s,t);heal(s,i)}
 assert.ok(r.damage.p0.d>0,'宗主能出手');
 r.damage.p0.d=10_000_000;   // 宗主打得最多
 const v=petRaidView(s,acct(s,2),t).raid!;
 assert.equal(v.host,'p0');assert.equal(v.hostMe,false);
 assert.equal(v.board[0].playerId,'p0');assert.equal(v.board[0].rank,1);assert.equal(v.board[0].paid,null,'宗主在榜首但不领奖');
 assert.equal(v.board[1].rank,2);assert.equal(v.board[1].paid,1,'第 2 名按第 1 名领');
 assert.equal(petRaidView(s,acct(s,0),t).raid!.hostMe,true);
 const ownerCoins=petCoinBalance(s,'p0');
 r.bosses[3].hp=1;const last=hit(s,3,t);advancePetRaid(s,timelineOf(last).events.find(e=>e.delta>0)!.t);
 assert.ok(r.wonAt&&r.prizes);
 assert.ok(!r.prizes.some(x=>x.playerId==='p0'),'宗主没有名次奖励');
 assert.equal(r.prizes[0].rank,2);assert.equal(r.prizes[0].egg?.kind,'dragon');assert.equal(r.prizes[0].coins,raidCoinsFor(1,raidRewardOf(r)));
 assert.equal(petCoinBalance(s,'p0'),ownerCoins,'宗主的灵兽币没有变');
});
