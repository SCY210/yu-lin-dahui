// node tests/club-refresh-benchmark.mjs [轮数] [活动数] [--strict] [--adult] [--score | --first | --after | --pets | --raid | --battle] [--recovery] [--owner] [--delta] [--replay-cpu]
// 用独立 SQLite 和相同虚构数据，光顾对比 514881b，--score 修正比分对比 3aad8da，--first 首次录分对比 3336a70。轮换先后顺序，固定时间和新增行 ID。
// 耗时扣除 SQLite 操作，保留垃圾回收。正文、校验码、写入响应和存储状态必须一致。
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {relative} from 'node:path';
import {createHash} from 'node:crypto';
import {sqliteD1} from './helpers/sqlite-d1.mjs';
import {execFileSync} from 'node:child_process';
// --after 依次测首次录分、改分、光顾和报名后第一个真实读请求，对照 f735f23，包含山海经灵宠。
const after=process.argv.includes('--after'),owner=process.argv.includes('--owner'),delta=process.argv.includes('--delta');
const first=after||process.argv.includes('--first'),score=first||process.argv.includes('--score');
const battle=process.argv.includes('--battle'),pets=process.argv.includes('--pets'),raid=process.argv.includes('--raid');
assert.ok(!battle||(!pets&&!raid&&!score),'斗法单独测试');
assert.ok(!raid||(!score&&!pets),'首领战单独测试');
assert.ok(!pets||!score,'灵宠与红包单独测试');
const recovery=process.argv.includes('--recovery');
assert.ok(!recovery||battle||raid,'恢复间隔测试配合斗法或首领战');
// --replay-cpu 仅替换 d9e75bf 的三个回放模块，不改变各场景、权限或时间窗口。
const replayCpu=process.argv.includes('--replay-cpu');
const base=replayCpu?'d9e75bf':recovery?'41bd24b':battle?'2d8b515':raid?'1678fe6':pets?'ecb3984':after?'f735f23':first?'3336a70':score?'3aad8da':'514881b';
const files=new Set((replayCpu?['domain/achievements','domain/ranking','domain/season-points']:recovery?['club-write-scope','club-write','domain/commands','domain/pet-battle','domain/pet-duel','domain/pet-raid']:battle?['club-write-scope','club-write','domain/pet-battle','domain/pet-duel','store']:raid?['club-read','club-read-cache','club-write-scope','club-write','domain/pet-raid','store']:pets?['club-read','club-maintenance','club-read-cache','club-write','domain/red-packets','store']:['domain/commands','domain/pets','domain/pet-battle','domain/social','domain/play','domain/achievements','domain/shared-rows','club-parts','domain/talismans','domain/season-points','domain/ranking','club-view-shared','club-maintenance','club-view','club-write','domain/automatic-coins','domain/pet-buffs','domain/realm-rating','history-key','incremental-store','store']).map(name=>'lib/'+name+'.ts'));
mkdirSync('.test-output',{recursive:true});
const count=Number(process.argv[2]||(first||pets||raid||battle?8:12)), size=Number(process.argv[3]||150), strict=process.argv.includes('--strict');
const hash=x=>createHash('sha256').update(x).digest('hex');
const contents=`export {save,load} from './lib/store';export {reconcileAutomaticCoins} from './lib/domain/automatic-coins';export {realmLedger} from './lib/domain/realm-rating'; export {clubWrite} from './lib/club-write';
export {largeClub} from './tests/helpers/large-club-fixture';export {emptyState,month} from './lib/domain/types';
export {petRaidStart,petRaidHit,petRaidView} from './lib/domain/pet-raid';export {clubFullRead,clubReadContext,clubNotModified} from './lib/club-read';export {clubPartsRequest} from './lib/client/club-parts';export {activityNoticeVersion} from './lib/activity-notice';
export {freezeSharedArrays,clearSharedClubValues} from './lib/club-view-shared';export {clearSharedClubStates} from './lib/club-maintenance';
${replayCpu?"export {clubLeaderboards} from './lib/domain/ranking'; export {achievementSnapshot} from './lib/domain/achievements';":""}`;
const sides=[];
for(const name of ['main','lab']){
 const d=sqliteD1();let sqlite=0;
 const timed=f=>async(...args)=>{const t=performance.now();try{return await f(...args)}finally{sqlite+=performance.now()-t}};
 const {prepare,batch}=d.db;d.db.batch=timed(batch);d.db.prepare=(...args)=>{const wrap=s=>({...s,bind:(...v)=>wrap(s.bind(...v)),first:timed(s.first),all:timed(s.all),run:timed(s.run)});return wrap(prepare(...args))};
 globalThis[name]={DB:d.db,CF_VERSION_METADATA:{id:'bench',timestamp:'2026-01-01T00:00:00Z'}};
 await build({stdin:{contents,resolveDir:process.cwd(),loader:'ts'},bundle:true,format:'esm',platform:'node',outfile:'.test-output/refresh-'+name+'.mjs',logLevel:'error',plugins:[{name:'bench',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'f'}));
 b.onLoad({filter:/.*/,namespace:'f'},()=>({contents:'export const env=globalThis.'+name+';export class DurableObject{}'}));
 if(name==='main')b.onLoad({filter:/\.ts$/},a=>{const file=relative(process.cwd(),a.path).replaceAll('\\','/'); if(files.has(file))return {loader:'ts',contents:execFileSync('git',['show',base+':'+file],{encoding:'utf8',windowsHide:true})}});
 }}]});
 const api=await import('../.test-output/refresh-'+name+'.mjs');api.freezeSharedArrays(strict);
 sides.push({name,api,d,held:new Map(),clock:()=>performance.now()-sqlite,seq:0});
}
assert.ok(Number.isInteger(count)&&count>0&&count<=70);
let now;Date.now=()=>now;
let current={seq:500000};crypto.randomUUID=()=> '10000000-0000-4000-8000-'+String(++current.seq).padStart(12,'0');
const {s,live,at}=sides[0].api.largeClub(size,80);now=at;
if(recovery)s.settings.petBattleLimits={sortieCap:5,sortieEvery:5,fullMinutes:20,challengedPerDay:20,restMinutes:1};
if(battle||raid||process.argv.includes('--adult'))for(const p of s.players)if(p.pets)for(const pet of p.pets.items)pet.grownAt=at-42*86400000;
if(battle){assert.ok(count<=17,'每次由新球友出战');Math.random=()=>0.419}
const packetId='31111111-0000-4111-8111-000000000001';
if(raid){
 assert.ok(count<=17,'每次由新球友出手');
 // 用六只灵宠的战报填充 80 个虚构回放。正式出手使用各自的真实测试阵容。
 const api=sides[0].api;
 api.petRaidStart(s,s.accounts[0],{endAt:at+3600000,price:5},at);
 const tmp=structuredClone(s);
 const log=api.petRaidHit(tmp,tmp.accounts.find(a=>a.id==='p4'),{petIds:['p4-pet0'],expectedPrice:5,requestId:crypto.randomUUID()},at,()=>0.4);
 for(const a of s.accounts){
  const playerId=a.playerId,petIds=Array.from({length:6},(_,k)=>playerId+'-pet'+k);
  s.settings.petRaid.logs[playerId]={...log,id:crypto.randomUUID(),playerId,petIds,team:petIds.map(petId=>({...log.team[0],petId})),at:at-120000,end:at-60000};
 }
 console.log('虚构设置字节数',Buffer.byteLength(JSON.stringify(s.settings)));
 Math.random=()=>0.37;
}
if(pets){
 assert.ok(count<=17,'每轮换一位有灵宠的球友，最多测 17 轮');
 s.settings.redPackets=[{id:packetId,from:'p0',at:at-10000,until:at+86400000-10000,title:'虚构红包',total:210,count:70,shares:Array(70).fill(3),grabs:[]}];
}
if(after){
 const kinds=['fuzhu','bifang','dijiang'];
 for(const [i,p] of s.players.entries())if(i<12&&p.pets?.items.length)p.pets.items[0].kind=kinds[i%3];
}
if(score){
 // 让同一份历史含有单双打，覆盖多个季度和不同月份。
 for(const [i,m] of s.matches.entries())if(i%7===1&&m.eventId!==live.id){m.a=m.a.slice(0,1);m.b=m.b.slice(0,1)}
}
if(first){
 // 本场十局未录分，两片场各五局，阵容分开以确保可以逐场推进。预热占用前两局。
 assert.ok(count<=8,'首次录分最多测 8 次');
 now=at+5*60000; // 前一轮在第 72 分钟结束，不能让尚未到时的比分占住场地。
 live.schedulingMode='planned';live.status='live';live.pointsSession={startedAt:live.start,playStartedAt:live.start,attendance:[],waiting:[]};
 const players=s.registrations.filter(r=>r.eventId===live.id).map(r=>r.playerId);
 const rounds=s.rounds.filter(r=>r.eventId===live.id);
 rounds.forEach((r,i)=>{
  r.pointsSlot=i+1;if(i<5)return;
  r.status=i===5?'playing':'published';
  s.matches.filter(m=>m.roundId===r.id).forEach((m,k)=>{
   m.a=players.slice(k*4,k*4+2);m.b=players.slice(k*4+2,k*4+4);
   m.status=r.status;m.start=i===5?now-60000:null;
  });
 });
}
const url='https://club.invalid/api/club';
const user=userId=>({userId,username:userId,displayName:userId,method:'password',email:''});
const rows=[];
async function read(side,viewer,scope=false){
 const key=viewer+(scope?'|activity':''),headers=delta?{'X-Club-Parts':side.api.clubPartsRequest(side.held.get(key)??null)}:{};
 const u=user(viewer),req=new Request(url+(scope?'?activity='+live.id:''),{headers}),ctx=await side.api.clubReadContext(req,u);
 const before=side.clock(),res=await side.api.clubFullRead(req,u,ctx),elapsed=side.clock()-before;
 assert.equal(res.status,200);const text=await res.text();
 if(raid)side.etag=res.headers.get('etag');
 if(delta)side.held.set(key,{shapes:JSON.parse(text).$parts});
 return [elapsed,hash(text+'|'+res.headers.get('etag'))];
}
for(const side of sides){
 current=side;
 const {api}=side;await api.save(structuredClone(s),'seed',api.emptyState());
 for(const key of ['owner-request:correct-thursday-oct8-date:v1','owner-request:thursday-six-equal-337:v1']){const prior=await api.load();await api.save(structuredClone(prior),key,prior)}
 for(let i=0;i<3;i++)await read(side,'p4');
}
let checks=0;
async function paired(label,i,fn){
 let ref;
 for(const side of i%2?[...sides].reverse():sides){
 current=side;const [ms,result]=await fn(side);if(ref!==undefined){assert.equal(result,ref,label+' '+i);checks++}ref=result;
 if(i>=0)rows.push({label,side:side.name,i,ms});
 }
}
async function sameDB(){
 const out=[];for(const side of sides)out.push(hash(JSON.stringify(await side.api.load())));
 assert.equal(out[0],out[1]);checks++;
}
await sameDB();
for(let i=-2;i<count;i++){
 now+=1000;
 if(raid){
  const actor='p'+(4*(i+3)),viewer=owner?'p0':'p4';
  const body={action:'petRaidHit',payload:{petIds:[actor+'-pet0'],expectedPrice:5},requestId:'21111111-0000-4111-8111-'+String(i+3).padStart(12,'0')};
  await paired('hit',i,async side=>{
   const t=side.clock(),r=await side.api.clubWrite(user(actor),body,url),ms=side.clock()-t;
   const reply=await r.text();assert.equal(r.status,200,reply);return [ms,reply];
  });
  await paired('firstRead',i,side=>read(side,viewer));
  await paired('raidView',i,async side=>{
   const state=await side.api.load(),a=state.accounts.find(x=>x.id===viewer);
   const t=side.clock();let result;
   for(let j=0;j<20;j++)result=side.api.petRaidView(state,a,now);
   return [(side.clock()-t)/20,hash(JSON.stringify(result))];
  });
  for(const expired of [false,true])await paired(expired?'expiredCheck':'unchangedCheck',i,async side=>{
   const u=user(viewer),token=expired?side.etag.replace(/club-[0-9a-z]+-/,'club-1-'):side.etag;
   const req=new Request(url,{headers:{'If-None-Match':token}}),ctx=await side.api.clubReadContext(req,u);
   const t=side.clock();let answer;
   for(let j=0;j<20;j++)answer=await side.api.clubNotModified(req,u,ctx);
   assert.equal(answer?.status,expired?undefined:304);
   return [(side.clock()-t)/20,answer?.headers.get('etag')??null];
  });
  await paired('otherRole',i,side=>read(side,owner?'p4':'p0'));
  await sameDB();
  continue;
 }
 if(pets||battle){
  const actor='p'+(4*(i+3)),petId=actor+'-pet0';
  const actions=battle?[['petBattle',{targetId:'p'+(4*(i+3)+1),petId}]]:[['petGuards',{petIds:[petId]}],['petRename',{petId,name:'白云'}],['petCare',{petId,tap:1}],['petBattleSeen',{}],['treasureRedPacketGrab',{packetId}]];
  for(const [index,[action,payload]] of actions.entries()){
   now+=100;
   const body={action,payload,requestId:'21111111-0000-4111-8111-'+String((i+2)*actions.length+index).padStart(12,'0')};
   await paired(action,i,async side=>{
    const t=side.clock(),res=await side.api.clubWrite(user(actor),body,url),ms=side.clock()-t;
    assert.equal(res.status,200,action);return [ms,await res.text()];
   });
   await paired(action+'Read',i,side=>read(side,owner?'p0':'p4'));
  }
  await paired('secondRole',i,side=>read(side,owner?'p4':'p0'));
  await sameDB();
  continue;
 }
 const id='p'+(10+i);
 let body={action:'petVisit',requestId:'bench-visit-'+(i+2),payload:{playerId:id}};
 if(score){
  const stored=await sides[0].api.load();
  const matches=first?stored.matches.filter(m=>m.eventId===live.id&&m.status==='playing').slice(0,1):stored.matches.filter(m=>m.status==='complete'&&(i%2===0?m.eventId===live.id:m.eventId===s.events[0].id));
  assert.ok(matches.length,'每次首次录分都必须有已开打的局');
  const m=matches[(i+2)%matches.length],a=m.scoreA===21?17:21,b=a===21?17:21;
  body={action:'score',requestId:'bench-score-'+(i+2),revision:stored.revision,
   payload:{matchId:m.id,expectedA:m.a,expectedB:m.b,expectedGames:m.games,a,b,games:[{a,b}],reason:first?'虚构首次录分':'虚构比分修正'}};
 }
 await paired('write',i,async side=>{const t=side.clock(),r=await side.api.clubWrite(user(score?'p0':'p4'),body,url),ms=side.clock()-t;assert.equal(r.status,200);return [ms,await r.text()]});
 if(first){
  const stored=await sides[0].api.load(),eventMatches=stored.matches.filter(m=>m.eventId===live.id);
  assert.equal(eventMatches.filter(m=>m.status==='complete').length,13+i);
  assert.equal(eventMatches.filter(m=>m.status==='playing').length,Math.min(2,7-i));
  await sameDB();
 }
 if(after){
  const firstViewer=owner?'p0':'p4';
  const refresh=async label=>{
   await paired(label,i,side=>read(side,firstViewer));
   await paired('otherMember',i,side=>read(side,'p6'));
   await paired('secondRole',i,side=>read(side,owner?'p4':'p0'));
   await paired('draftScope',i,side=>read(side,'p5',true));
  };
  await refresh('firstScore');
  const stored=await sides[0].api.load(),next=stored.events.find(e=>e.id==='e-next');
  const match=stored.matches.find(m=>m.id===body.payload.matchId);
  const target='p'+(32+i);
  for(const [label,actor,action,payload] of [
   ['correction','p0','score',{...body.payload,expectedGames:match.games,a:16,b:21,games:[{a:16,b:21}],reason:'虚构赛果修正'}],
   ['garden','p4','petVisit',{playerId:target}],
   ['signup','p0','register',{eventId:next.id,playerId:target,arrival:next.start,departure:next.end,note:'',noticeAccepted:true,noticeVersion:sides[0].api.activityNoticeVersion}],
  ]){
   now+=100;
   await paired(label+'Write',i,async side=>{
    const t=side.clock(),res=await side.api.clubWrite(user(actor),{action,payload,requestId:label+'-'+(i+2)},url);
    assert.equal(res.status,200);return [side.clock()-t,await res.text()];
   });
   await refresh(label);
  }
  await sameDB();
  continue;
 }
 await paired('afterWrite',i,side=>read(side,'p4'));
 for(const v of ['p6','p7','p8','p9'])await paired('warm',i,side=>read(side,v));
 if(i%3===0){await paired('owner',i,side=>read(side,'p0'));await paired('draft',i,side=>read(side,'p5',true));await sameDB()}
}
await sameDB();
if(!after&&!pets&&!raid&&!battle){
if(first){
 // 保持存储不变，跨过每个 15 秒实时窗口，各方仍需重建实时视图。
 for(let i=0;i<count;i++){now+=15000;await paired('expired',i,side=>read(side,'p4'))}
 // 单测已结算后不重复发放的核对过程。计算账本本身不计入。
 const settled=await sides[0].api.load();
 for(const side of sides){side.state=structuredClone(settled);side.ledger=side.api.realmLedger(side.state,now)}
 for(let i=-1;i<count;i++)await paired('coins',i,side=>{
  const t=side.clock(),changed=side.api.reconcileAutomaticCoins(side.state,now,side.ledger),ms=side.clock()-t;
  assert.equal(changed,false);return [ms,hash(JSON.stringify([side.state.treasureRewardClaims,side.state.treasureLedger]))];
 });
 if(replayCpu){
  // 独立重放成就和五张榜，不复用上一次的成就或灵符。计算账本、比对结果不计时。
  for(let i=-2;i<count;i++)for(const label of ['achievements','boards'])await paired(label,i,side=>{
   const {api,state}=side,period=api.month(now),year=Number(period.slice(0,4)),ledger={...side.ledger};
   const t=side.clock();
   const result=label==='boards'?api.clubLeaderboards(state,period,year,now,ledger):api.achievementSnapshot(state,now);
   return [side.clock()-t,hash(JSON.stringify(result))];
  });
 }
}
if(score){
 // 换掉绑定对象以丢弃增量快照，另清空所有共享状态和历史结果，模拟数据冷读。模块本身已加载。
 for(let i=0;i<count;i++){
  for(const {api,name,d} of sides){
   globalThis[name].DB={...d.db};api.clearSharedClubValues();api.clearSharedClubStates();
  }
  await paired('cold',i,side=>read(side,'p4'));
 }
}else for(let i=0;i<count;i++){now+=15000;await paired('expired',i,side=>read(side,'p4'))}
for(const phase of ['live','ended']){
 if(phase==='ended')now=live.end+86400000;
 for(let i=-1;i<Math.max(4,count/2);i++){
 for(const {api} of sides){api.clearSharedClubValues();api.clearSharedClubStates()}
 await paired('rebuild-'+phase,i,side=>read(side,'p4'));
 }
}
}
await sameDB();
for(const side of sides)side.d.close();
const summary={};
for(const label of new Set(rows.map(r=>r.label))){
 const info=summary[label]={};for(const side of sides){
 const times=rows.filter(r=>r.label===label&&r.side===side.name).map(r=>r.ms).sort((a,b)=>a-b),n=times.length;
 info.n=n;info[side.name]=+((times[(n-1)>>1]+times[n>>1])/2).toFixed(2);info[side.name+'Total']=+times.reduce((a,b)=>a+b).toFixed(1);
 }info.delta=info.main>0?Math.round((info.lab/info.main-1)*100)+'%':'低于计时精度';
}
console.table(summary);console.log({checks,strict,size,count});
const path=after||pets||raid||battle?'.test-output/'+(recovery?'recovery-':'')+(battle?'battle-':raid?'raid-':pets?'pets-':'after-')+size+(owner?'-owner':'-member')+(delta?'-delta':'')+(strict?'-strict':'')+'.json':undefined;
writeFileSync(path??(score?(first?'.test-output/first-':'.test-output/score-')+size+(strict?'-strict':'')+'.json':'.test-output/refresh-results.json'),JSON.stringify({base,after,pets,raid,battle,recovery,owner,delta,checks,strict,size,count,adult:battle||raid||process.argv.includes('--adult'),summary,rows},null,2));
