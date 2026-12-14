import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,type Match,type State} from '../lib/domain/types';
import {apply} from '../lib/domain/commands';
import {countedGames,petDay,type PetKind,type PetRecord} from '../lib/domain/pets';
import {guardOf,petBattle,petBattleView,petManualStart,petManualSettle,teamGuards} from '../lib/domain/pet-battle';
import {realmLedger} from '../lib/domain/realm-rating';
import {madridWeek} from '../lib/domain/pet-buffs';
import {hpRate,petHp} from '../lib/domain/pet-health';

// 防守阵容（2026-12-12 宗主）：自己排守家的先后，最多 3 只；不设就和以前一样
const t0=Date.parse('2026-10-05T08:00:00Z'),day=86400000;
function fixture(){
 const s=emptyState();
 for(const id of ['A','B','C']){s.players.push({id,name:id,ownerId:id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''});s.accounts.push({id,email:'',role:id==='A'?'admin':'member',playerId:id})}
 s.settings.ownerAccountId='A';
 const at=t0-60*day;s.matches.push({id:'m0',eventId:'e0',roundId:'r0',courtId:'court',a:['B'],b:['C'],status:'complete',start:at,end:at+20*60000,scoreA:21,scoreB:10,games:[{a:21,b:10}],monthly:true,elo:true,locked:false,enteredBy:'A'} as Match);
 return s;
}
const acct=(s:State,id:string)=>s.accounts.find(a=>a.id===id)!;
const player=(s:State,id:string)=>s.players.find(p=>p.id===id)!;
function give(s:State,id:string,kind:PetKind,stage:'egg'|'baby'|'adult'|'ascend'='ascend',extra:Partial<PetRecord>={}){
 const pet:PetRecord={id:id+'-'+kind,kind,at:t0-30*day,source:'draw',affinity:0,...(stage!=='egg'?{hatchedAt:t0-20*day}:{}),...(stage==='adult'||stage==='ascend'?{grownAt:t0-10*day}:{}),...(stage==='ascend'?{ascendedAt:t0-5*day}:{}),...extra};
 const p=player(s,id);p.pets=p.pets??{items:[]};p.pets.items.push(pet);if(!p.pets.carry&&stage!=='egg')p.pets.carry=[{petId:pet.id,at:t0-20*day}];
 return pet;
}
const uuid=()=>crypto.randomUUID();
const hurt=(p:PetRecord,now:number)=>{p.fight={hp:0,at:now};p.wounds=[{at:now,heals:now+day}]};

test('防守阵容：只能放自己已破壳的灵宠，最多 3 只、不重复；一只都不选就是取消',async()=>{
 const s=fixture();
 const [fire,water,qing,tiger]=[give(s,'B','fire'),give(s,'B','water'),give(s,'B','qing'),give(s,'B','tiger')],egg=give(s,'B','dragon','egg'),theirs=give(s,'C','qilin');
 await assert.rejects(apply(s,acct(s,'B'),'petGuards',{petIds:[egg.id]},t0),/灵蛋/);
 await assert.rejects(apply(s,acct(s,'B'),'petGuards',{petIds:[theirs.id]},t0));
 await assert.rejects(apply(s,acct(s,'B'),'petGuards',{petIds:[water.id,water.id]},t0),/只能放一次/);
 await assert.rejects(apply(s,acct(s,'B'),'petGuards',{petIds:[fire.id,water.id,qing.id,tiger.id]},t0));
 await apply(s,acct(s,'B'),'petGuards',{petIds:[water.id,qing.id]},t0);
 assert.deepEqual(player(s,'B').pets!.guards,[water.id,qing.id]);
 assert.deepEqual(petBattleView(s,acct(s,'B'),realmLedger(s,t0),t0).guards,[water.id,qing.id]);
 await apply(s,acct(s,'B'),'petGuards',{petIds:[]},t0);
 assert.equal(player(s,'B').pets!.guards,undefined);
});

test('防守阵容：单挑由阵容里第一只能打的守家，重伤的跳过；都守不了照原来由带着的那只或替补守',()=>{
 const s=fixture(),now=t0;
 const mine=give(s,'A','qilin','adult',{affinity:200});
 const fire=give(s,'B','fire','baby',{affinity:50}),water=give(s,'B','water','baby',{affinity:300}),qing=give(s,'B','qing','baby',{affinity:100});
 const q=player(s,'B'),guard=()=>guardOf(s,q,[],now)!;
 assert.equal(guard().pet.id,fire.id,'none set: the carried one');
 q.pets!.guards=[qing.id,water.id];
 assert.deepEqual([guard().pet.id,guard().standIn],[qing.id,false],'the first of the lineup, not a stand-in');
 const seen=()=>petBattleView(s,acct(s,'A'),realmLedger(s,now),now).opponents.find(o=>o.playerId==='B')!;
 assert.equal(seen().kind,'qing');
 const log=petBattle(s,acct(s,'A'),{targetId:'B',petId:mine.id,requestId:uuid()},now,()=>0.5);
 assert.equal(log.defender.petId,qing.id,'and it is the one fought');
 hurt(qing,now);assert.equal(guard().pet.id,water.id,'重伤: the next in the lineup');
 hurt(water,now);assert.deepEqual([guard().pet.id,guard().standIn],[fire.id,false],'all of it hurt: the carried one as before');
 hurt(fire,now);assert.equal(guard().pet.id,fire.id,'none fit at all: still the carried one, 重伤');
 // a pet fed away or no longer there is left out
 q.pets!.guards=['gone',fire.id];const fresh=give(s,'B','tiger','baby');q.pets!.guards=['gone',fresh.id];
 assert.equal(guard().pet.id,fresh.id);
});

// 2026-12-13 宗主：防守有个 bug，满血了没上场。同日改规则：不限每天被挑战次数，出征或守家打完守家不用喘口气
test('防守阵容：被挑战多少次、刚打完都照样守；只有正在斗法或气血见底才轮到后面能打的',()=>{
 const s=fixture(),now=t0+3*3600000;
 const mine=give(s,'A','qilin','adult',{affinity:200});
 give(s,'B','fire','baby');const water=give(s,'B','water','baby'),qing=give(s,'B','qing','baby');
 const q=player(s,'B'),guard=(at=now)=>guardOf(s,q,[],at)!.pet.id;q.pets!.guards=[qing.id,water.id];
 qing.challenged=Array.from({length:20},(_,i)=>now-i*60000);
 assert.equal(guard(),qing.id,'challenged 20 times today: still defends');
 const log=petBattle(s,acct(s,'A'),{targetId:'B',petId:mine.id,requestId:uuid()},now,()=>0.5);
 assert.equal(log.defender.petId,qing.id,'and the challenge goes ahead against it');
 qing.fight=undefined;qing.wounds=[];
 assert.equal(guard(now+1),qing.id,'just defended: no rest needed');
 qing.fought=now;assert.equal(guard(now+1),qing.id,'just set out itself: no rest needed either');
 qing.battleUntil=now+60000;assert.equal(guard(now+1),water.id,'in a fight of its own right now: water');
 assert.equal(guard(now+60000),qing.id,'that fight over: qing again');
});

test('防守阵容：团体战按阵容的先后上场，不够的照原来补上',()=>{
 const s=fixture(),now=t0;
 const fire=give(s,'C','fire','baby'),water=give(s,'C','water','baby',{affinity:50}),qing=give(s,'C','qing','baby',{affinity:10});
 const q=player(s,'C'),order=()=>teamGuards(s,q,[],now).map(x=>x.pet.id);
 assert.deepEqual(order(),[fire.id,water.id,qing.id],'none set: the carried one, then by 亲密');
 q.pets!.guards=[qing.id,water.id];
 assert.deepEqual(order(),[qing.id,water.id,fire.id]);
 q.pets!.guards=[qing.id];
 assert.deepEqual(order(),[qing.id,fire.id,water.id],'the rest as before: the carried one, then by 亲密');
 hurt(qing,now);
 assert.deepEqual(order(),[fire.id,water.id],'one hurt is left out');
 // 团战阵容 (宗主 2026-12-13): the others see the same order, without the names
 fire.nature='nimble';water.nature='steady';
 const seen=petBattleView(s,acct(s,'A'),realmLedger(s,now),now).opponents.find(o=>o.playerId==='C')!;
 assert.deepEqual(seen.lineup.map(x=>x.kind),[fire.kind,water.kind]);assert.equal(seen.team,2);
 assert.ok(seen.lineup.every(x=>x.stage==='baby'&&x.max>0&&!('name' in x)&&!('id' in x)));
 assert.deepEqual(seen.lineup.map(x=>x.speed),[11.76,9.118]);
 assert.equal(seen.speed,11.76,'实际替补守方，不是重伤的原首发');
 assert.ok([seen,...seen.lineup].every(x=>!('nature' in x)&&!('petId' in x)),'只公开已出场的速度');
});

test('自己出招期间临时换守，归队只按当前阵容，不覆盖中途换人或取消',async()=>{
 const s=fixture(),defender=acct(s,'B'),q=player(s,'B');
 const carried=give(s,'B','fire','baby'),lead=give(s,'B','tiger','ascend',{affinity:10000}),reserve=give(s,'B','water','baby');
 give(s,'C','qing','baby');
 const order=[lead.id,reserve.id],id=uuid();
 await apply(s,defender,'petGuards',{petIds:order},t0);
 petManualStart(s,defender,{targetId:'C',petId:lead.id,requestId:id,manual:true},t0,()=>0.5);
 assert.equal(guardOf(s,q,[],t0)!.pet.id,reserve.id);
 assert.deepEqual(petBattleView(s,defender,realmLedger(s,t0),t0).guards,order,'出征不抹掉设置');
 const settled=t0+20000;
 for(const [edit,expected] of [[undefined,lead.id],[[reserve.id],reserve.id],[[],carried.id]] as const){
  const copy=structuredClone(s),p=player(copy,'B');
  if(edit)await apply(copy,acct(copy,'B'),'petGuards',{petIds:edit},t0+10000);
  const result=petManualSettle(copy,'B',id,[],settled)!;
  assert.equal(result.winner,0);
  assert.ok(teamGuards(copy,p,[],settled+1).some(x=>x.pet.id===lead.id),'back from its sortie: defends at once (2026-12-13)');
  assert.equal(guardOf(copy,p,[],settled+1)!.pet.id,expected);
  assert.equal(teamGuards(copy,p,[],settled+1)[0].pet.id,expected);
  assert.deepEqual(p.pets!.guards??[],edit??order);
 }
});

test('出征和被挑战按马德里当地日期、周一累计，跨夏冬令时和午夜仍与逐条换算相同',()=>{
 const s=fixture(),pet=give(s,'A','fire'),other=give(s,'A','water'),h=player(s,'A').pets!;
 for(const [start,midnight] of [
  ['2026-03-29T01:00:00Z','2026-03-29T22:00:00Z'], // 春季跳过一小时，周日 23 小时
  ['2026-10-25T01:00:00Z','2026-10-25T23:00:00Z'], // 秋季回拨一小时，周日 25 小时
 ]){
  const shift=Date.parse(start),monday=Date.parse(midnight);
  const records=[monday+1,monday,monday-1,shift+3599999,shift+1,shift,shift-1,shift-1,shift-day,shift-7*day];
  for(const now of [shift-1,shift,shift+3600000,monday-1,monday,monday+1]){
   const times=records.filter(t=>t<=now);
   h.sorties=times;pet.challenged=times.slice(0,3);other.challenged=times.slice(3);
   const v=petBattleView(s,acct(s,'A'),realmLedger(s,now),now),row=v.overview!.members.find(x=>x.playerId==='A')!;
   const today=times.filter(t=>petDay(t)===petDay(now)).length,week=times.filter(t=>madridWeek(t)===madridWeek(now)).length;
   assert.deepEqual([v.sortiesToday,v.sortiesWeek,row.sortiesToday,row.sortiesWeek,row.challengedToday,row.challengedWeek],[today,week,today,week,today,week]);
  }
 }
});

test('斗法读取只在一次请求中共用名单，宗主与副宗主、来宾、停用和无宠成员范围不变',()=>{
 const s=fixture();acct(s,'B').role='admin';
 give(s,'B','fire');give(s,'C','water');
 const guest={...player(s,'C'),id:'guest',ownerId:'A',guestEventId:'e0'};
 s.players.push(guest);
 const read=(id:string)=>petBattleView(s,acct(s,id),realmLedger(s,t0),t0);
 const owner=read('A');
 assert.deepEqual(Object.keys(owner.pets),[]);
 assert.deepEqual(owner.overview!.members.map(x=>x.playerId).sort(),['A','B','C']);
 assert.deepEqual(owner.boostTargets.map(x=>x.playerId).sort(),['B','C']);
 const deputy=read('B');
 assert.equal(deputy.overview,null);assert.deepEqual(deputy.reviveTargets,[]);assert.deepEqual(deputy.boostTargets,[]);
 player(s,'C').enabled=false;
 const next=read('A');
 assert.deepEqual(next.reviveTargets.map(x=>x.playerId),['B']);
 assert.deepEqual(next.boostTargets.map(x=>x.playerId),['B']);
 assert.deepEqual(next.opponents.map(x=>x.playerId),['B']);
});

test('斗法视图不重排共享战绩，活动不计分时仍从守家气血中排除其对局',()=>{
 const s=fixture(),pet=give(s,'B','water','adult'),q=player(s,'B');
 pet.fight={hp:1,at:t0-10*60000};
 const e={id:'training',title:'练球',creatorId:'A',start:t0-day,end:t0-1,venue:'',address:'',capacity:8,signupDeadline:t0-day,cancelDeadline:t0-day,note:'',status:'ended',courtMode:'equal',ballMode:'equal'} as const;
 s.events.push({...e});
 for(let i=0;i<4;i++)s.matches.push({...s.matches[0],id:'game-'+i,eventId:i%2?'training':'e0',start:t0-(9-2*i)*60000,end:t0-(8-2*i)*60000});
 const ledger=realmLedger(s,t0),games=ledger.byPlayer.get('B')!,before=structuredClone(games);
 Object.freeze(games);
 const read=()=>petBattleView(s,acct(s,'A'),ledger,t0).opponents.find(x=>x.playerId==='B')!;
 const full=read().hp;
 s.events[0].ranked=false;
 const filtered=countedGames(s,games);
 assert.ok(filtered.length<games.length);
 assert.equal(read().hp,petHp(pet,q.pets,filtered,t0,hpRate(s)).hp);
 assert.ok(read().hp<full);
 assert.deepEqual(games,before);
});
