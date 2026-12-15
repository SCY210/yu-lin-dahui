import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,type State} from '../lib/domain/types';
import {affinityFor} from '../lib/domain/pet-catalog';
import {battleRulesVersion,choose,seededRandom} from '../lib/domain/pet-battle-rules';
import {applyDuelMove,cupFieldAt,cupRound,duelWaitingFor,startDuel,type DuelState} from '../lib/domain/pet-duel-rules';
import {practiceFighter,practicePet} from '../lib/client/pet-practice';
import {fieldIds,type FieldId} from '../lib/domain/pet-fields';
import {advancePetCup,applyPetCup,autoCupGame,cupGameResult,cupGameSetup,cupTitles,gameFields,gameStage,gameTimes,petCupView,seedSlots,wins,cupRules,type PetCup} from '../lib/domain/pet-cup';
import {openRealm,realmAct,realmMap,realmStanding,advanceRealm,collapseTime,type RealmContext} from '../lib/domain/pet-cup-realm';
import {apply,authorized} from '../lib/domain/commands';
import {petSelfActions} from '../lib/domain/pets';
import type {PetKind} from '../lib/domain/pets';
import {acted,realmStep,type RealmSnap} from '../lib/client/pet-cup-realm-events';

const H=3600000,now=Date.parse('2026-12-15T08:00:00Z');
const team=(kinds:PetKind[],tag:string)=>kinds.map((k,i)=>practiceFighter(practicePet(k,'ascend',20,'calm',false),tag+i));
const six:PetKind[]=['fire','water','qing','tiger','turtle','fire'];

/** 两边都按自动出招，一直打到结束。 */
function play(st:DuelState){
 const pick=seededRandom(9);
 for(let n=0;n<5000&&!st.end;n++){
  const i=duelWaitingFor(st)!,side=st.sides[i];
  if(st.replace===i){applyDuelMove(st,i,{type:'switch',to:side.pets.findIndex(p=>p.hp>0)});continue}
  applyDuelMove(st,i,{type:'skill',skill:choose(side.pets[side.active],st.sides[1-i].pets[st.sides[1-i].active],pick,st.bv).id});
 }
 return st;
}

test('大赛场地每 5 回合换一块：从第 6、11 回合起换，换的时候记一步「场地变换」',()=>{
 const cup={fields:['lava','tide','gale','mist'] as FieldId[],every:5,limit:200};
 assert.equal(cupFieldAt(cup,1),'lava');assert.equal(cupFieldAt(cup,5),'lava');assert.equal(cupFieldAt(cup,6),'tide');assert.equal(cupFieldAt(cup,11),'gale');assert.equal(cupFieldAt(cup,99),'mist');
 const st=play(startDuel([{playerId:'a',pets:team(six,'a')},{playerId:'b',pets:team(six,'b')}],77,battleRulesVersion,{cup}));
 assert.ok(st.end);
 const shifts=st.steps.filter(x=>x.shift);
 assert.ok(shifts.length>=1,'打了这么多回合，至少换过一次场地');
 assert.equal(shifts[0].shift,'tide');assert.equal(shifts[0].name,'场地变换');
 assert.deepEqual(shifts.map(x=>x.shift),cup.fields.slice(1,1+shifts.length));
});

test('不是大赛的约战不换场地；大赛按这一届的回合上限按气血判胜负',()=>{
 const plain=play(startDuel([{playerId:'a',pets:team(six,'a')},{playerId:'b',pets:team(six,'b')}],77,battleRulesVersion,{field:'lava'}));
 assert.ok(!plain.steps.some(x=>x.shift));
 const short=play(startDuel([{playerId:'a',pets:team(six,'a')},{playerId:'b',pets:team(six,'b')}],77,battleRulesVersion,{cup:{fields:['plain'],every:5,limit:6}}));
 assert.equal(short.end?.reason,'limit');
 assert.ok(Math.min(short.sides[0].moves,short.sides[1].moves)<=6);
 assert.equal(cupRound(short),Math.min(short.sides[0].moves,short.sides[1].moves)+1);
});

test('同一局的种子和场地安排一样；禁掉的两块不会出现，换场地不会和当前一样',()=>{
 const c={seed:12345,limit:80} as PetCup,m={id:'r0m0'} as never;
 for(let n=1;n<=40;n++){
  const g={n,start:now,bans:[{field:'lava',at:now},{field:'tide',at:now}],orders:[null,null]} as never;
  const plan=gameFields(c,m,g);
  assert.deepEqual(plan,gameFields(c,m,g));
  assert.equal(plan.length,Math.ceil(80/cupRules.every)+1);
  assert.ok(!plan.includes('lava')&&!plan.includes('tide'));
  for(let i=1;i<plan.length;i++)assert.notEqual(plan[i],plan[i-1]);
 }
});

test('种子位置：1 号和 2 号在两个半区，16 强对阵是 1-16、8-9……',()=>{
 assert.deepEqual(seedSlots(2),[0,1]);
 assert.deepEqual(seedSlots(4),[0,3,1,2]);
 const s16=seedSlots(16);assert.equal(s16[0],0);assert.equal(s16[1],15);assert.ok(s16.indexOf(1)>=8);
});

// ---------- 秘境 ----------
const ctx=(teams:Record<string,ReturnType<typeof team>>):RealmContext=>({bv:battleRulesVersion,name:x=>x,team:x=>teams[x]??[],order:x=>(teams[x]??[]).map(f=>f.petId)});
test('秘境：只能走相邻地点，行动力每 2 小时回 1 点，花不起就不动',()=>{
 const teams={a:team(six,'a'),b:team(six,'b')},c=ctx(teams);
 const r=openRealm(['a','b'],now,now+72*H,c,seededRandom(1));
 const a=r.players.a,from=a.node,far=realmMap.findIndex((n,i)=>i!==from&&!realmMap[from].links.includes(i));
 assert.throws(()=>realmAct(r,'a',{type:'move',to:far},now+1,c,seededRandom(2)),/相邻/);
 const to=realmMap[from].links[0];
 realmAct(r,'a',{type:'move',to},now+1,c,seededRandom(2));
 assert.equal(a.node,to);assert.equal(a.ap,2);
 realmAct(r,'a',{type:'ambush'},now+2,c,seededRandom(2));realmAct(r,'a',{type:'explore'},now+3,c,seededRandom(2));
 assert.equal(a.ap,0);
 assert.throws(()=>realmAct(r,'a',{type:'explore'},now+4,c,seededRandom(2)),/行动力不够/);
 realmAct(r,'a',{type:'explore'},now+2*H+5,c,seededRandom(2));
 assert.equal(a.ap,0);
});

test('秘境：埋伏的人等到别人走进来就先打一场，输的掉一条命；潜行进来不会被埋伏',()=>{
 const teams={a:team(six,'a'),b:team(['fire','fire','fire'],'b')},c=ctx(teams);
 const r=openRealm(['a','b'],now,now+72*H,c,seededRandom(1));
 r.players.a.node=0;r.players.b.node=1;
 realmAct(r,'a',{type:'ambush'},now+1,c,seededRandom(3));
 realmAct(r,'b',{type:'sneak',to:0},now+2,c,seededRandom(3));
 assert.equal(r.players.a.lives+r.players.b.lives,6,'潜行没有触发埋伏');
 r.players.b.node=1;r.players.a.ambush=true;
 realmAct(r,'b',{type:'move',to:0},now+3,c,seededRandom(3));
 assert.equal(r.players.a.lives+r.players.b.lives,5,'走进埋伏打了一场');
 assert.ok(r.log.some(l=>l.text.includes('埋伏')));
});

test('秘境：到点外圈崩塌，里面的人掉一条命并被甩进去；活着的排在出局的前面',()=>{
 const teams={a:team(six,'a'),b:team(six,'b'),d:team(six,'d')},c=ctx(teams);
 const r=openRealm(['a','b','d'],now,now+72*H,c,seededRandom(1));
 r.players.a.node=0;r.players.b.node=8;r.players.d.node=1;r.players.d.lives=1;
 advanceRealm(r,collapseTime(r,0),c);
 assert.equal(r.collapsed,1);
 assert.equal(r.players.a.lives,2);assert.ok(realmMap[r.players.a.node].ring>=1);
 assert.equal(r.players.b.lives,3);
 assert.ok(r.players.d.outAt!==undefined);
 r.players.a.points=500;
 assert.deepEqual(realmStanding(r,x=>['a','b','d'].indexOf(x)),['a','b','d']);
 assert.throws(()=>realmAct(r,'d',{type:'explore'},collapseTime(r,0)+1,c,seededRandom(3)),/出局/);
});

// ---------- 整届 ----------
function fixture(players=5){
 const s=emptyState();s.settings.initialized=true;s.settings.ownerAccountId='a0';
 for(let i=0;i<players;i++){
  const id='p'+i;s.accounts.push({id:'a'+i,email:'',playerId:id,role:i===1?'admin':'member'});
  s.players.push({id,name:'球友'+i,ownerId:'a'+i,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:'',
   pets:{items:[0,1,2,3].map(k=>({id:`${id}-${k}`,kind:(['fire','qing','water','tiger'] as const)[k],source:'draw' as const,at:now-86400000,hatchedAt:now-86400000,grownAt:now-3600000,affinity:affinityFor(40,'fire'),curve:3}))}});
 }
 return s;
}
const times=(at:number)=>({signupEnd:at+24*H,realmStart:at+24*H,realmEnd:at+96*H,knockoutStart:at+120*H,roundGapHours:24,slotHours:2,limit:80,moveSec:15});
const act=(s:State,i:number,action:string,payload:unknown,at:number)=>applyPetCup(s,s.accounts[i],action,payload,at,seededRandom(i+1));

test('只有宗主能开大赛，副宗主不行；报名 3–6 只自己的已破壳灵宠',()=>{
 const s=fixture();
 assert.throws(()=>act(s,1,'petCupStart',times(now),now),/只有宗主/);
 act(s,0,'petCupStart',times(now),now);
 assert.equal(s.settings.petCup?.bv,battleRulesVersion);
 assert.throws(()=>act(s,0,'petCupStart',times(now),now),/还没结束/);
 assert.throws(()=>act(s,2,'petCupJoin',{pets:['p2-0','p2-1']},now),/./);
 assert.throws(()=>act(s,2,'petCupJoin',{pets:['p2-0','p2-1','p3-0']},now),/自己的灵宠/);
 act(s,2,'petCupJoin',{pets:['p2-0','p2-1','p2-2']},now);
 assert.equal(s.settings.petCup!.entries.length,1);
 act(s,2,'petCupJoin',{pets:['p2-3','p2-1','p2-2']},now+1);
 assert.deepEqual(s.settings.petCup!.entries[0].pets,['p2-3','p2-1','p2-2']);
 assert.ok(s.audits.some(x=>x.action==='petCupStart'));
 assert.throws(()=>act(s,1,'petCupStop',{reason:'x'},now),/只有宗主/);
});

test('球友的大赛操作在最新数据上重新校验，可以重放；宗主的开、改、停不重放',()=>{
 for(const a of ['petCupJoin','petCupRealm','petCupBan','petCupOrder','petCupReady','petCupLineup'])assert.ok(petSelfActions.includes(a),a);
 for(const a of ['petCupStart','petCupEdit','petCupStop'])assert.ok(!petSelfActions.includes(a),a);
 const s=fixture();
 assert.doesNotThrow(()=>authorized(s.accounts[2],'petCupJoin'));
});

test('一整届：报名 → 秘境 → 淘汰赛（禁场、排阵、开打、BO5）→ 灵宠王',async()=>{
 const s=fixture(5);
 act(s,0,'petCupStart',times(now),now);
 for(let i=0;i<5;i++)act(s,i,'petCupJoin',{pets:[`p${i}-0`,`p${i}-1`,`p${i}-2`]},now+i);
 const c=s.settings.petCup!;
 advancePetCup(s,c.realmStart);
 assert.ok(c.realm);assert.equal(Object.keys(c.realm.players).length,5);
 act(s,2,'petCupRealm',{action:{type:'explore'}},c.realmStart+1);
 assert.equal(c.realm.players.p2.acts,1);
 // 别人看不到秘境里的位置和种子
 const view=petCupView(s,s.accounts[3],c.realmStart+2);
 assert.ok(!JSON.stringify(view).includes('"seed"'));
 assert.ok(view.cup?.realm?.me);assert.equal((view.cup!.realm!.me as {node:number}).node,c.realm.players.p3.node);
 advancePetCup(s,c.realmEnd);
 assert.equal(c.qualifiers?.length,5);
 // 5 人进 8 强签：前 3 号种子轮空
 const r0=c.matches!.filter(m=>m.round===0);
 assert.equal(r0.filter(m=>m.how==='bye').length,3);
 // 换宠窗口：可以从所有灵宠里换
 const q=c.qualifiers!;
 const pi=(id:string)=>Number(id.slice(1));
 const playable=()=>c.matches!.find(m=>m.winner===undefined&&m.sides[0]&&m.sides[1])!;
 let m=playable();
 act(s,pi(m.sides[0]!),'petCupLineup',{pets:[`${m.sides[0]}-3`,`${m.sides[0]}-0`,`${m.sides[0]}-1`,`${m.sides[0]}-2`]},c.knockoutStart-1);
 assert.equal(c.lineups[m.sides[0]!].pets.length,4);
 let at=c.knockoutStart+60000;
 // 打完全部比赛：每局都禁场、排阵，然后自动打完记结果
 for(let guard=0;guard<40&&!c.doneAt;guard++){
  m=playable();
  const slot=c.knockoutStart+m.round*24*H+60000;at=Math.max(at,slot);
  const [a,b]=m.sides as [string,string];
  act(s,pi(a),'petCupReady',{matchId:m.id},at);act(s,pi(b),'petCupReady',{matchId:m.id},at);
  while(m.winner===undefined){
   const g=m.games[m.games.length-1];at=Math.max(at,g.start);
   assert.equal(gameStage(g,at),'ban');
   act(s,pi(a),'petCupBan',{matchId:m.id,n:g.n,field:'lava'},at);
   assert.throws(()=>act(s,pi(a),'petCupBan',{matchId:m.id,n:g.n,field:'tide'},at),/禁过/);
   act(s,pi(b),'petCupBan',{matchId:m.id,n:g.n,field:null},at+1);
   assert.equal(gameStage(g,at+1),'order');
   // 对手看不到我的排阵
   act(s,pi(a),'petCupOrder',{matchId:m.id,n:g.n,pets:[...c.lineups[a].pets].reverse()},at+2);
   const seen=petCupView(s,s.accounts[pi(b)],at+3).cup!.matches.find(x=>x.id===m.id)!.games.find(x=>x.n===g.n)!;
   assert.equal(seen.orders,null);assert.equal(seen.myOrder,null);assert.notEqual(seen.field,null);
   at=gameTimes(g).orderEnd;
   assert.equal(gameStage(g,at),'fight');
   const setup=cupGameSetup(s,c,m.id,g.n,at)!;
   assert.equal(setup.teams[0][0].petId,[...c.lineups[a].pets].reverse()[0]);
   assert.ok(!setup.cup.fields.includes('lava'));
   const st=autoCupGame(setup);
   assert.ok(typeof st!=='number'&&st.end);
   assert.ok(cupGameResult(c,m.id,g.n,st,at+60000));
   assert.equal(cupGameResult(c,m.id,g.n,st,at+60001),false,'同一局不会记两次');
   at+=60000;
  }
  const w=wins(m);assert.equal(Math.max(...w),3);
 }
 assert.ok(c.doneAt);assert.ok(c.champion&&q.includes(c.champion));
 advancePetCup(s,at+1);
 assert.equal(s.settings.petCupHall?.[0]?.champion,c.champion);
 assert.equal(cupTitles(s,c.champion!)[0].title,'灵宠王');
});

test('时段结束还没开打：只到了一方的，那一方晋级；都没来，种子高的晋级',()=>{
 const s=fixture(4);
 act(s,0,'petCupStart',times(now),now);
 for(let i=0;i<4;i++)act(s,i,'petCupJoin',{pets:[`p${i}-0`,`p${i}-1`,`p${i}-2`]},now+i);
 const c=s.settings.petCup!;
 advancePetCup(s,c.realmEnd);
 const [m1,m2]=c.matches!.filter(m=>m.round===0);
 const pi=(id:string)=>Number(id.slice(1));
 act(s,pi(m1.sides[1]!),'petCupReady',{matchId:m1.id},c.knockoutStart+1);
 advancePetCup(s,c.knockoutStart+2*H);
 assert.equal(m1.winner,1);assert.equal(m1.how,'absent');
 assert.equal(m2.winner,0);assert.equal(m2.how,'seed');
 const final=c.matches!.find(m=>m.round===1)!;
 assert.deepEqual(final.sides,[m1.sides[1],m2.sides[0]]);
});

test('排阵结束一小时还没人开房间打：按双方阵容自动打完',()=>{
 const s=fixture(2);
 act(s,0,'petCupStart',times(now),now);
 for(let i=0;i<2;i++)act(s,i,'petCupJoin',{pets:[`p${i}-0`,`p${i}-1`,`p${i}-2`]},now+i);
 const c=s.settings.petCup!;
 advancePetCup(s,c.realmEnd);
 const m=c.matches![0],at=c.knockoutStart+1;
 act(s,0,'petCupReady',{matchId:m.id},at);act(s,1,'petCupReady',{matchId:m.id},at);
 const g=m.games[0];
 advancePetCup(s,gameTimes(g).orderEnd+cupRules.autoAfterMs-1);
 assert.equal(g.result,undefined);
 advancePetCup(s,gameTimes(g).orderEnd+cupRules.autoAfterMs);
 assert.equal(m.games[0].result?.reason,'auto');
 assert.equal(m.games.length,2);
});

test('报名不到 2 人，到了秘境开启就自动收场',()=>{
 const s=fixture(2);
 act(s,0,'petCupStart',times(now),now);
 act(s,1,'petCupJoin',{pets:['p1-0','p1-1','p1-2']},now);
 advancePetCup(s,now+24*H);
 assert.ok(s.settings.petCup!.stoppedAt);
});

test('通过俱乐部命令入口也走得通（apply）',async()=>{
 const s=fixture(3);
 await apply(s,s.accounts[0],'petCupStart',times(now),now);
 await apply(s,s.accounts[2],'petCupJoin',{pets:['p2-0','p2-1','p2-2']},now+1);
 assert.equal(s.settings.petCup!.entries.length,1);
 assert.ok(fieldIds.length>2);
});

test('秘境战报带种类，3D 场景按它演：埋伏、妖兽（带妖兽长什么样）、崩塌',()=>{
 const teams={a:team(six,'a'),b:team(['fire','fire','fire'],'b')},c=ctx(teams);
 const r=openRealm(['a','b'],now,now+72*H,c,seededRandom(1));
 r.players.a.node=0;r.players.b.node=1;r.players.a.ambush=true;
 realmAct(r,'b',{type:'move',to:0},now+3,c,seededRandom(3));
 assert.ok(r.log.some(l=>l.kind==='ambush'&&l.node===0),'埋伏的一场记成 ambush');
 assert.ok(r.log.some(l=>l.kind==='life'||l.kind==='decoy'),'掉命也有种类');
 let beast=null;
 for(let i=0;i<40&&!beast;i++){r.players.a.ap=6;realmAct(r,'a',{type:'explore'},now+10+i,c,seededRandom(100+i));beast=r.log.find(l=>l.kind==='beast'||l.kind==='beastLost')}
 assert.ok(beast&&typeof beast.beast==='string'&&/^[a-z]+$/.test(beast.beast),'撞上妖兽会记下是哪种');
 advanceRealm(r,collapseTime(r,0),c);
 assert.ok(r.log.some(l=>l.kind==='collapse'));
});

test('3D 秘境的动画：走路（被埋伏就接着打一场）、妖兽、普通探索、挑战输了用掉替身木偶；没真做成的不演',()=>{
 const b:RealmSnap={node:0,lives:3,points:40,ap:3,focus:false,decoy:true,items:{}};
 const walk=realmStep({type:'move',to:1},b,{...b,node:1,ap:2,lives:2},[{at:1,text:'甲在古战场埋伏得手，击败了乙',kind:'ambush',node:1}],[0,2]);
 assert.deepEqual([walk?.kind,walk?.from,walk?.to,walk?.then?.kind,walk?.then?.ambush,walk?.then?.win],['walk',0,1,'fight',true,false]);
 const beast=realmStep({type:'explore'},b,{...b,ap:2,points:60},[{at:1,text:'乙斩杀妖兽',kind:'beast',beast:'tiger'}],[]);
 assert.deepEqual([beast?.kind,beast?.beast,beast?.win],['fight','tiger',true]);
 const find=realmStep({type:'explore'},b,{...b,ap:2,points:50,items:{hide:1}},[],[]);
 assert.equal(find?.kind,'find');assert.match(find?.text??'',/10 秘境积分.*隐身符/);
 const lost=realmStep({type:'challenge',target:'x'},b,{...b,ap:2,decoy:false},[{at:1,text:'乙挑战甲，甲胜',kind:'clash'}],[]);
 assert.deepEqual([lost?.kind,lost?.win],['fight',false],'替身木偶碎了也算输');
 const thunder=realmStep({type:'item',item:'thunder'},b,{...b,items:{}},[],[2,3]);
 assert.deepEqual(thunder?.nodes,[2,3]);
 assert.equal(acted(b,{...b}),false,'什么都没变就不演');
 assert.equal(acted(b,{...b,ap:2}),true);
 assert.equal(acted(b,{...b,focus:true}),true);
});
