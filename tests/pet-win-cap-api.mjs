// Actual club GET/POST and migrated SQLite, synthetic identities and a controlled clock.
import assert from 'node:assert/strict';
import {AsyncLocalStorage} from 'node:async_hooks';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sqliteD1} from './helpers/sqlite-d1.mjs';

mkdirSync('.test-output',{recursive:true});
const fixture=globalThis.__petWinCap={env:{},identity:new AsyncLocalStorage()};
await build({stdin:{contents:`export {GET,POST} from './app/api/club/route';export {load,save} from './lib/store';export {appendTreasureLedger} from './lib/domain/treasure-ledger';export {emptyState} from './lib/domain/types';export {coinEpoch,coinFixture} from './tests/helpers/automatic-coins-fixture';export {affinityFor} from './lib/domain/pet-catalog';export {petMaxHp,fight} from './lib/domain/pet-battle-rules';export {manualOpenMs} from './lib/domain/pet-manual-battle';`,resolveDir:process.cwd(),loader:'ts'},outfile:'.test-output/pet-win-cap-api.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'isolated-win-cap',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'win-cap'}));
 b.onResolve({filter:/(?:^|\/)auth$/},()=>({path:'auth',namespace:'win-cap'}));
 b.onLoad({filter:/.*/,namespace:'win-cap'},a=>({loader:'js',contents:a.path==='env'?'export const env=globalThis.__petWinCap.env;':'export const getAppUser=async()=>globalThis.__petWinCap.identity.getStore()??null;export const passwordEnabled=async()=>true;'}));
}}]});
const db=sqliteD1();fixture.env.DB=db.db;
const api=await import(pathToFileURL(resolve('.test-output/pet-win-cap-api.mjs')).href);
const origin='https://club.example',originalNow=Date.now,hour=3600000;
let clock=api.coinEpoch;Date.now=()=>clock;
const member=i=>({userId:i?'member'+i:'owner',method:'password',displayName:'Fictional '+i});
const get=(i,headers={})=>fixture.identity.run(member(i),()=>api.GET(new Request(origin+'/api/club',{headers})));
const post=async(i,action,payload,key=crypto.randomUUID(),revision)=>{
 revision??=(await api.load()).revision;
 return fixture.identity.run(member(i),()=>api.POST(new Request(origin+'/api/club',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({action,payload,requestId:key,revision,actor:member(i).userId})})));
};
const tryBattle=(i,target,payload={},key,revision)=>post(i,'petBattle',{targetId:'p'+target,petId:'pet'+i,...payload},key,revision);
const checkOK=async p=>{const r=await p;assert.equal(r.status,200,await r.clone().text());return r};
const checkFail=async(p,re,status=400)=>{const r=await p;assert.equal(r.status,status,await r.clone().text());assert.match((await r.json()).error,re)};
const view=async i=>(await (await get(i)).json()).treasureShop.pets.battle;
const h=(s,i)=>s.players[i].pets;
function equip(s,i,kind,level,extra={}){
 const at=api.coinEpoch-3600000,record={id:'pet'+i,kind,at,hatchedAt:at,grownAt:at,ascendedAt:at,source:'draw',affinity:api.affinityFor(level,kind),curve:3,nature:'steady',levelBaseline:{version:1,at,affinity:0,offset:0},...extra};
 s.players[i].pets={items:[record],carry:[{petId:record.id,at}],guards:[record.id]};
 return record;
}
async function setup(name,equipScenario){
 const previous=await api.load(),next=api.coinFixture();next.revision=previous.revision;equipScenario(next);
 // 固定种子对应的结局按平地算；斗法场地另有测试（tests/pet-fields.test.ts）
 next.settings.petFields={off:true};
 await api.save(next,'fictional-win-'+name,previous);await checkOK(get(1));
}
async function seeded(seed,f){
 const real=Math.random;Math.random=()=>seed/4294967296;
 try{return await f()}finally{Math.random=real}
}
try{
 // Wednesday 2035-01-03, 21:00 Madrid (UTC+1). Tests use only the isolated SQLite fixture.
 const start=api.coinEpoch+8*hour,minute=60000,reward={knockout:30,affinity:5,fine:5};
 const winWindows=[{days:[1,3,5],start:'21:00',end:'21:02'},{days:[3],start:'22:00',end:'22:03'}];
 const winAwards=state=>state.treasureLedger.filter(x=>x.playerId==='p1'&&x.requestId?.startsWith('pet-battle:')&&!x.requestId.includes(':earlier-'));
 const setHours=rows=>checkOK(post(0,'petBattleRewards',{...reward,winWindows:rows}));
 clock=start-1;
 await setup('weekly-rewards',s=>{
  equip(s,1,'puni',25);
  for(const i of [2,3,4,5,6]){const pet=equip(s,i,'fire',25);pet.fight={hp:Math.ceil(api.petMaxHp('fire','ascend',25)*.25),at:clock}}
  s.accounts.find(a=>a.id==='member6').role='admin';
  s.settings.petBattleRewards={...reward,dailyWinCap:1500}; // old saved state never opens a window
  api.appendTreasureLedger(s,{currency:'pet',playerId:'p1',delta:1800,kind:'prize',reason:'斗法击倒对方',actor:'member1',at:clock,requestId:'pet-battle:earlier-that-day'});
  api.appendTreasureLedger(s,{currency:'pet',playerId:'p1',delta:500,kind:'prize',reason:'约战击倒对方',actor:'member1',at:clock,requestId:'pet-duel:excluded'});
  api.appendTreasureLedger(s,{currency:'pet',playerId:'p4',delta:10,kind:'grant',reason:'测试',actor:'owner',at:clock,requestId:'synthetic-credit'});
 });
 assert.deepEqual((await view(1)).rewards,{...reward,winWindows:[]});
 await seeded(2172,()=>checkOK(tryBattle(5,1)));
 assert.equal(h(await api.load(),1).battles[0].outsideWinWindow,true);
 assert.equal(winAwards(await api.load()).length,0);
 for(const actor of [6,2])await checkFail(post(actor,'petBattleRewards',{...reward,winWindows}),/只有宗主/,403);
 const period=winWindows[0];
 for(const invalid of [
  [{...period,days:[]}],[{...period,days:[1,1]}],[{...period,days:[8]}],[{...period,end:'24:01'}],
  [{...period,start:'21:03'}],[period,{...period,days:[3],start:'21:01'}],[{...period,start:'21:60'}],
  [{...period,everyDay:true}],null,
 ])await checkFail(post(0,'petBattleRewards',{...reward,winWindows:invalid}),/./);
 const oldTag=(await get(1)).headers.get('etag');
 assert.ok(oldTag);
 await setHours(winWindows);
 assert.equal((await get(1,{'if-none-match':oldTag})).status,200,'schedule changes invalidate a conditional GET');
 await checkOK(post(0,'petBattleRewards',{...reward,dailyWinCap:0,affinity:6}));
 await checkOK(post(0,'petBattleRewards',reward));
 assert.deepEqual((await view(1)).rewards,{...reward,winWindows},'older forms without a schedule preserve it');
 clock=start;
 const startRevision=(await api.load()).revision,k1=crypto.randomUUID(),k2=crypto.randomUUID();
 await seeded(2172,async()=>{const res=await Promise.all([tryBattle(2,1,{},k1,startRevision),tryBattle(3,1,{},k2,startRevision)]);for(const r of res)await checkOK(r)});
 let snapshot=await api.load();
 const victories=h(snapshot,1).battles.filter(b=>[k1,k2].includes(b.id));
 assert.equal(victories.length,2);assert.ok(victories.every(b=>b.winner===1&&b.knockout&&b.coins===30&&!b.outsideWinWindow&&!b.coinsLimited));
 assert.deepEqual(winAwards(snapshot).map(r=>r.delta),[30,30],'both defensive wins pay in full even above 1500');
 await checkOK(tryBattle(2,1,{},k1));
 assert.equal(winAwards(await api.load()).length,2,'retry cannot pay twice');
 clock=start+2*minute;
 await seeded(2172,()=>checkOK(tryBattle(4,1)));
 snapshot=await api.load();
 const loss=h(snapshot,4).battles[0];
 assert.equal(loss.winner,1);assert.equal(loss.coins,0);assert.equal(loss.outsideWinWindow,true);assert.equal(loss.fine,5);
 assert.equal(snapshot.treasureLedger.find(row=>row.requestId==='pet-battle-fine:'+loss.id).delta,-5);
 assert.deepEqual(winAwards(snapshot).map(r=>r.delta),[30,30]);

 // A team retains its all-standing flag even when the window is closed.
 const teamAndManual=s=>{
  for(const [i,kind] of [[1,'puni'],[2,'fire'],[3,'fire']]){
   const main=equip(s,i,kind,25);
   if(i!==3){const reserve={...main,id:'reserve'+i};h(s,i).items.push(reserve);h(s,i).guards.push(reserve.id)}
  }
  api.appendTreasureLedger(s,{currency:'pet',playerId:'p1',delta:1800,kind:'prize',reason:'斗法击倒对方',actor:'member1',at:clock,requestId:'pet-battle:earlier-before-team'});
 };
 clock=start+hour;
 for(const open of [false,true]){
  await setup('team-'+open,teamAndManual);
  await setHours(open?winWindows:[]);
  const key=crypto.randomUUID(),team=()=>tryBattle(1,2,{team:['pet1','reserve1']},key);
  if(open){
   const before=await api.load();
   db.injectFailure(q=>q.startsWith('INSERT INTO pet_attack_inbox'));
   try{assert.equal((await seeded(2172,team)).status,503)}finally{db.injectFailure(null)}
   const aborted=await api.load();
   assert.equal(aborted.revision,before.revision);assert.equal(winAwards(aborted).length,0);
   assert.deepEqual(h(aborted,1),h(before,1),'wallet, combat and attack notification roll back together');
  }
  await seeded(2172,()=>checkOK(team()));
  const log=h(await api.load(),1).battles[0];
  assert.equal(log.winner,0);
  if(open){
   assert.ok(log.team.sweep>0);assert.equal(log.coins,60+log.team.sweep);
   assert.deepEqual(winAwards(await api.load()).map(r=>r.delta),[log.coins]);
  }else{
   assert.equal(log.team.sweep,undefined);assert.equal(log.team.cleanWin,true);assert.equal(log.coins,0);assert.equal(log.outsideWinWindow,true);
   assert.equal(winAwards(await api.load()).length,0);
  }
 }
 // Manual play: cross the end, reconfigure in either direction, and replay an old active room without a stored flag.
 for(const mode of ['opened','closed','legacy']){
  clock=start+hour+2*minute;
  await setup('manual-'+mode,teamAndManual);
  await setHours(mode==='closed'?[]:winWindows);
  await seeded(2172,()=>checkOK(tryBattle(1,3,{manual:true})));
  const current=await api.load(),manual=h(current,1).manual;
  assert.equal(manual.winOpenAtStart,mode!=='closed');
  if(mode==='legacy'){
   const old=structuredClone(current);delete h(old,1).manual.winOpenAtStart;
   await api.save(old,'synthetic-legacy-room',current);
  }else await setHours(mode==='opened'?[]:[{days:[3],start:'00:00',end:'24:00'}]);
  assert.equal((await view(1)).manual.winOpenAtStart,mode==='legacy'?undefined:mode==='opened');
  clock=manual.at+api.manualOpenMs+1;
  await checkFail(tryBattle(1,2),/喘口气/);
  const settled=await api.load(),log=h(settled,1).battles[0];
  assert.equal(log.id,manual.id);assert.equal(log.winner,0);assert.ok(log.team.moves.length);
  assert.equal(log.coins,mode==='closed'?0:30);assert.equal(!!log.outsideWinWindow,mode==='closed');
  assert.equal(h(settled,1).manual,undefined);
  await checkFail(tryBattle(1,2),/喘口气/);
  assert.deepEqual(winAwards(await api.load()).map(r=>r.delta),mode==='closed'?[]:[30]);
 }
 // 出征只改胜利羽币等级折扣，隔离账户、时钟、SQLite 读写和实际入账一起核对。
 clock=start;
 const scaled={knockout:45,affinity:10,fine:10,winWindows};
 const fund=s=>api.appendTreasureLedger(s,{currency:'pet',playerId:'p1',delta:200,kind:'grant',reason:'测试',actor:'owner',at:clock,requestId:'synthetic-credit'});
 for(const [gap,coins,affinity] of [[2,45,10],[3,32,10],[5,32,10],[6,18,10],[8,18,10],[9,5,10],[11,5,8],[12,0,7],[19,0,0]]){
  await setup('stride-'+gap,s=>{
   equip(s,1,'puni',22);equip(s,2,'fire',22-gap);s.settings.petBattleRewards=scaled;
  });
  const key=crypto.randomUUID();
  await seeded(2172,()=>checkOK(tryBattle(1,2,{},key)));
  await checkOK(tryBattle(1,2,{},key));
  const result=await api.load(),winner=h(result,1),log=winner.battles[0];
  assert.ok(log.v>=61);assert.deepEqual([log.winner,log.knockout,log.coins,log.outsideWinWindow],[0,true,coins,undefined]);
  assert.equal(winner.items[0].affinity-api.affinityFor(22,'puni'),affinity);
  assert.equal(winner.items[0].spirits?.length??0,gap>=19?0:1);
  assert.deepEqual(winAwards(result).map(x=>x.delta),coins?[coins]:[]);
 }
 for(const [kind,seed,ko,gap,coins,affinity] of [['fire',0,true,3,32,10],['puni',67,false,3,0,10],['fire',0,true,12,0,7]]){
  await setup('stride-heal-'+kind+'-'+gap,s=>{
   const player=equip(s,1,kind,18);equip(s,2,ko?'qing':'puni',18-gap);s.settings.petBattleRewards=scaled;
   if(gap===12)player.fight={hp:Math.ceil(api.petMaxHp(kind,'ascend',18)*.4),at:clock};
  });
  await seeded(seed,()=>checkOK(tryBattle(1,2)));
  const result=await api.load(),winner=h(result,1),log=winner.battles[0];
  assert.deepEqual([log.winner,log.knockout,log.coins],[0,ko,coins]);
  const after=api.fight(log.attacker,log.defender,log.seed,log.v,{field:log.field}).hp[0];
  assert.equal(winner.items[0].fight.hp,Math.min(log.attacker.max,after+Math.round(log.attacker.max*.5*(affinity/10))));
  if(gap===12)assert.ok(after<winner.items[0].fight.hp&&winner.items[0].fight.hp<log.attacker.max);
  assert.equal(winner.items[0].affinity-api.affinityFor(18,kind),affinity);
  assert.equal(winner.items[0].spirits.length,1);
 }
 // 两只全胜：击倒基数和全胜加奖各算一次；比例 0 时是全胜，但不是时段外。
 for(const [gap,coins,bonus] of [[3,95,32],[12,0,undefined]]){
  await setup('stride-sweep-'+gap,s=>{
   for(const i of [1,2]){
    const main=equip(s,i,i===1?'puni':'fire',i===1?22:22-gap),reserve={...main,id:'reserve'+i};
    h(s,i).items.push(reserve);h(s,i).guards.push(reserve.id);
   }
   s.settings.petBattleRewards=scaled;
  });
  await seeded(2172,()=>checkOK(tryBattle(1,2,{team:['pet1','reserve1']})));
  const result=await api.load(),log=h(result,1).battles[0];
  assert.deepEqual([log.winner,log.coins,log.team.sweep,log.team.cleanWin,log.outsideWinWindow],[0,coins,bonus,gap===12?true:undefined,undefined]);
  assert.equal(log.team.healed,gap===3?true:undefined);
  assert.equal(h(result,1).items[1].fight,undefined,'未上场的替补不回血');
 }
 // 净击倒 3−1=2：先乘只数后取整，不能先把每只 31.5 取成 32。
 // 新虎踞让原种子 10 变成净击倒 1 只。保留这场核对 31.5→32，另用种子 2 核对 63。
 for(const [seed,fallen,coins] of [[2,1,63],[10,2,32]]){
  await setup('stride-net-'+seed,s=>{
   for(const i of [1,2]){
    const level=i===1?18:15,lead=equip(s,i,'tiger',level);
    for(const kind of ['qilin','dragon']){
     const pet={...lead,id:kind+i,kind,affinity:api.affinityFor(level,kind)};
     h(s,i).items.push(pet);h(s,i).guards.push(pet.id);
    }
   }
   s.settings.petBattleRewards=scaled;
  });
  await seeded(seed,()=>checkOK(tryBattle(1,2,{team:['pet1','qilin1','dragon1']})));
  {
   const result=await api.load(),log=h(result,1).battles[0],t=log.team;
   assert.deepEqual(t.ends.map(xs=>xs.filter(hp=>hp<=0).length),[fallen,3]);
   assert.deepEqual([log.winner,log.coins,t.sweep,t.cleanWin],[0,coins,undefined,undefined]);
   assert.equal(h(result,1).items[0].fight.hp,t.attackers[0].max);
  }
 }
 // 手动房间跨版本、跨时段：按开局的房间等级与开关，连攻方败扣也不借用新规则。
 for(const legacy of [false,true])for(const lose of [false,true])for(const gap of [3,12]){
  clock=start;
  await setup('stride-room-'+legacy+'-'+lose+'-'+gap,s=>{
   equip(s,lose?2:1,'puni',22);equip(s,lose?1:2,'fire',22-gap);equip(s,3,'qing',19);
   s.settings.petBattleRewards=scaled;fund(s);
  });
  await seeded(2172,()=>checkOK(tryBattle(1,2,{manual:true})));
  const original=await api.load(),next=structuredClone(original),room=h(next,1).manual;
  assert.equal(room.winOpenAtStart,true);assert.ok(room.v>=61);
  if(legacy)room.v=60;
  next.settings.petBattleRewards={...scaled,winWindows:[]};
  await api.save(next,'synthetic-stride-room-'+legacy+'-'+lose+'-'+gap,original);
  clock=room.at+api.manualOpenMs+1;
  await checkFail(tryBattle(1,3),/喘口气/);
  const state=await api.load(),log=h(state,1).battles[0],expected=gap===3?(legacy?45:32):(legacy?Math.round(45*.7):0),fine=gap===3?10:7;
  assert.deepEqual([log.v,log.winner,log.coins,log.fine,log.outsideWinWindow],[room.v,lose?1:0,expected,lose?fine:undefined,undefined]);
  assert.equal(log.team.sweep,undefined);assert.equal(log.team.cleanWin,undefined);
  assert.equal(state.treasureLedger.find(row=>row.requestId==='pet-battle-fine:'+room.id)?.delta,lose?-fine:undefined);
 }
 console.log('PASS 三级三成仅胜利羽币：单挑击倒及未击倒、原亲密战意回血、重复请求、净击倒、全胜加奖、跨版本与开场时段、败扣');
 console.log('PASS weekly pet win windows: owner/roles, old settings, multi-day, ETag, start/end, concurrent defense above 1500, retry, fines, sweep, atomic rollback, manual freeze and legacy fallback');
}finally{Date.now=originalNow;db.close();delete globalThis.__petWinCap}
