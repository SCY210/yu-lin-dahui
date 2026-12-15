import assert from 'node:assert/strict';
import {AsyncLocalStorage} from 'node:async_hooks';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {seedAccountNoticeFixture} from './helpers/account-notice.mjs';
import {sqliteD1} from './helpers/sqlite-d1.mjs';

mkdirSync('.test-output',{recursive:true});
const fixture=globalThis.__dungeons={env:{},identity:new AsyncLocalStorage()};
await build({stdin:{contents:`export {GET,POST} from './app/api/pet-daily-dungeon/route';export {GET as clubGet,POST as clubPost} from './app/api/club/route';export {load,save} from './lib/store';export {emptyState} from './lib/domain/types';export {coinFixture} from './tests/helpers/automatic-coins-fixture';export {dungeonClock} from './lib/domain/pet-daily-dungeon';export {manualFight} from './lib/domain/pet-manual-battle';export {readySkills} from './lib/domain/pet-duel-rules';export {choose} from './lib/domain/pet-battle-rules';`,resolveDir:process.cwd(),loader:'ts'},outfile:'.test-output/pet-daily-dungeon-api.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'dungeon-test',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'dungeon'}));
 b.onResolve({filter:/(?:^|\/)auth$/},()=>({path:'auth',namespace:'dungeon'}));
 b.onLoad({filter:/.*/,namespace:'dungeon'},a=>({loader:'js',contents:a.path==='env'?'export const env=globalThis.__dungeons.env;':'export const getAppUser=async()=>globalThis.__dungeons.identity.getStore()??null;export const passwordEnabled=async()=>true;'}));
}}]});
const db=sqliteD1();fixture.env.DB=db.db;
const api=await import(pathToFileURL(resolve('.test-output/pet-daily-dungeon-api.mjs')).href);
const origin='https://club.example',url=origin+'/api/pet-daily-dungeon',realNow=Date.now,realRandom=crypto.getRandomValues;
let now=Date.parse('2035-03-25T10:00:00Z');Date.now=()=>now;
const at=v=>{now=Date.parse(v)};
const user=i=>i===null?null:{userId:i?'member'+i:'owner',method:'password',displayName:'Fictional'};
const get=i=>fixture.identity.run(user(i),()=>api.GET());
const send=(i,body,from=origin)=>fixture.identity.run(user(i),()=>api.POST(new Request(url,{method:'POST',headers:{origin:from,'content-type':'application/json'},body:JSON.stringify(body)})));
const clubRead=i=>fixture.identity.run(user(i),()=>api.clubGet(new Request(origin+'/api/club')));
const clubWrite=async(i,action,payload)=>{
 const revision=(await api.load()).revision;
 return fixture.identity.run(user(i),()=>api.clubPost(new Request(origin+'/api/club',{method:'POST',headers:{origin,'content-type':'application/json'},
  body:JSON.stringify({action,payload,requestId:crypto.randomUUID(),revision,actor:user(i).userId})})));
};
const hours=(i,revision,windows)=>clubWrite(i,'petDungeonHours',{revision,windows});
const check=async(res,expected=200)=>{const r=await res;assert.equal(r.status,expected,await r.clone().text());return r.json()};
function win(t){
 let moves=[];
 for(let i=0;i<55;i++){
  const fight=api.manualFight([t.ally],[t.enemy],t.seed,t.version,moves);
  if(fight.end){assert.equal(fight.end.winner,0,'synthetic scenario '+t.scenario+' is winnable by the strategic preset');return moves}
  const a=fight.sides[0].pets[0],b=fight.sides[1].pets[0];
  const move=api.choose(a,b,()=>.45,t.version);
  assert.ok(api.readySkills(fight,0).some(m=>m.id===move.id));
  moves.push({type:'skill',skill:move.id});
 }
 assert.fail('challenge never finished');
}
const awards=async()=> (await api.load()).treasureLedger.filter(r=>r.reason==='暮羽异闻首通');
try{
 const s=api.coinFixture();s.players[7].enabled=false;s.accounts[6].role='admin';await seedAccountNoticeFixture(s);
 await api.save(s,'fictitious-dungeons',api.emptyState());
 // Exact window and DST at the same local times on both clocks.
 for(const [stamp,first,last] of [
  ['2026-03-29T09:59:59Z','2026-03-29T10:00:00Z','2026-03-29T12:00:00Z'],
  ['2026-10-25T10:59:59Z','2026-10-25T11:00:00Z','2026-10-25T13:00:00Z'],
  ['2026-03-29T17:59:59Z','2026-03-29T18:00:00Z','2026-03-29T20:00:00Z'],
  ['2026-10-25T18:59:59Z','2026-10-25T19:00:00Z','2026-10-25T21:00:00Z'],
 ]){
  assert.equal(api.dungeonClock(Date.parse(stamp)).close,null);
  assert.equal(api.dungeonClock(Date.parse(stamp)).next,Date.parse(first));
  assert.equal(api.dungeonClock(Date.parse(first)).close,Date.parse(last));
  assert.equal(api.dungeonClock(Date.parse(last)).close,null);
 }
 at('2035-01-03T10:59:59Z');
 await check(get(null),401);await check(get(7),403);await check(send(1,{action:'enter',scenario:'mist'},'https://cross.example'),403);
 await check(send(1,{action:'enter',scenario:'mist',actor:'member2'}),409);
 await check(send(1,{action:'enter',scenario:'mist'}),409);
 assert.equal((await check(get(1))).ticket,null);
 assert.deepEqual(await awards(),[]);
 // Near closing, real SQLite preserves the ticket on both simultaneous entries, across refresh and into the grace interval.
 at('2035-01-03T12:59:59Z');
 crypto.getRandomValues=(a)=>{a[0]=63;return a};
 const [l,r]=await Promise.all([check(send(1,{action:'enter',scenario:'mist'})),check(send(1,{action:'enter',scenario:'mist'}))]);
 assert.equal(l.ticket.id,r.ticket.id);
 assert.equal(l.ticket.expires,Date.parse('2035-01-03T13:08:00Z'),'late entry has no more than eight minutes after closure');
 assert.equal((await check(get(1))).ticket.id,l.ticket.id);
 await check(send(2,{action:'finish',ticket:l.ticket.id,moves:[{type:'forfeit'}]}),409);
 const moves=win(l.ticket);
 await check(send(1,{action:'finish',ticket:l.ticket.id,moves:[moves[0]],reward:990}),400);
 await check(send(1,{action:'finish',ticket:l.ticket.id,moves:[moves[0]]}),409);
 at('2035-01-03T13:07:59Z');
 const done=await Promise.all(Array.from({length:3},()=>check(send(1,{action:'finish',ticket:l.ticket.id,moves}))));
 assert.ok(done.every(x=>x.won.reward===50));assert.equal((await awards()).length,1);
 at('2035-01-03T19:00:00Z');
 // 同一地点当天重打不再发奖；另一处地点仍有自己的首通。
 const replay=await check(send(1,{action:'enter',scenario:'mist'}));
 assert.equal((await check(send(1,{action:'finish',ticket:replay.ticket.id,moves:win(replay.ticket)}))).last.reward,0);
 await check(send(1,{action:'finish',ticket:l.ticket.id,moves}));
 assert.equal((await awards()).length,1);
 const second=await check(send(1,{action:'enter',scenario:'tower'}));
 const towerDone=await check(send(1,{action:'finish',ticket:second.ticket.id,moves:win(second.ticket)}));
 assert.equal(towerDone.last.reward,50);assert.equal(towerDone.won.id,l.ticket.id);assert.deepEqual(towerDone.cleared,['mist','tower']);
 await check(send(1,{action:'finish',ticket:second.ticket.id,moves:win(second.ticket)}));
 const again=await check(send(1,{action:'enter',scenario:'tower'}));
 assert.equal((await check(send(1,{action:'finish',ticket:again.ticket.id,moves:win(again.ticket)}))).last.reward,0);
 assert.equal((await awards()).length,2);
 // Second and third dungeons can complete in real API even for players who own no pets.
 for(const [i,scenario] of [[2,'tower'],[3,'woods']]){
  const row=await check(send(i,{action:'enter',scenario}));
  assert.equal(row.ticket.scenario,scenario);
  assert.ok((await check(send(i,{action:'finish',ticket:row.ticket.id,moves:win(row.ticket)}))).won);
 }
 assert.equal((await awards()).length,4);assert.ok((await awards()).every(x=>x.delta===50&&!x.requestId.startsWith('pet-battle:')));
 // A fresh start after timeout consumes the earlier attempt and cannot settle a stale receipt.
 at('2035-01-03T20:59:59Z');
 let late=await check(send(4,{action:'enter',scenario:'mist'}));
 at('2035-01-03T21:08:00Z');
 await check(send(4,{action:'finish',ticket:late.ticket.id,moves:[{type:'forfeit'}]}),409);
 at('2035-01-04T12:00:00Z');
 await check(send(4,{action:'finish',ticket:late.ticket.id,moves:[{type:'forfeit'}]}),409);
 late=await check(send(4,{action:'enter',scenario:'mist'}));
 // Repeated noon losses do not prevent competing for the first clear in the evening.
 for(let i=0;i<3;i++){
  if(i)late=await check(send(4,{action:'enter',scenario:'mist'}));
  const result=await check(send(4,{action:'finish',ticket:late.ticket.id,moves:[{type:'forfeit'}]}));
  assert.equal(result.last.won,false);assert.equal(result.last.reward,0);
 }
 at('2035-01-04T19:00:00Z');
 const evening=await check(send(4,{action:'enter',scenario:'mist'}));
 assert.equal((await check(send(4,{action:'finish',ticket:evening.ticket.id,moves:win(evening.ticket)}))).won.reward,50);
 const records=await api.load();
 assert.ok(records.players.every(p=>!p.pets?.items.length&&!p.pets?.sorties?.length));
 assert.equal((await awards()).length,5);
 // The owner form uses the real club write and saved settings. Member 6 is an admin, not the owner.
 const period={days:[1,2,3,4,5,6,7],start:'10:00',end:'11:00'};
 const original=(await check(get(1))).windows;
 assert.deepEqual(original.map(r=>[r.start,r.end]),[['12:00','14:00'],['20:00','22:00']]);
 for(const i of [1,6])await check(hours(i,0,[period]),403);
 for(const windows of [[period,period],[{...period,days:[]}],[{...period,start:'24:00'}],[{...period,start:'12:00'}],
  [{...period,days:[1,1]}],[{...period,bonus:3}],Array(29).fill(period),undefined])await check(hours(0,0,windows),400);
 assert.equal((await api.load()).settings.petDungeonHours,undefined);
 const pvp={knockout:30,affinity:5,fine:5,winWindows:[{days:[3],start:'04:00',end:'05:00'}]};
 await check(clubWrite(0,'petBattleRewards',pvp));
 at('2035-01-05T11:00:00Z');
 const existing=await check(send(5,{action:'enter',scenario:'mist'}));
 assert.equal(existing.ticket.expires,now+720000);
 await check(hours(0,0,[]));
 await check(hours(0,0,[period]),409);
 assert.deepEqual((await api.load()).settings.petBattleRewards,pvp);
 const paused=await check(get(1));assert.deepEqual(paused.windows,[]);assert.ok(!paused.open);assert.equal(paused.next,null);
 await check(send(1,{action:'enter',scenario:'mist'}),409);
 const pending=await check(send(5,{action:'enter',scenario:'woods'}));
 assert.deepEqual(pending.ticket,existing.ticket,'a reopened tab must resume the original ticket, not reroll after a settings change');
 at('2035-01-05T11:11:59Z');
 assert.equal((await check(send(5,{action:'finish',ticket:pending.ticket.id,moves:win(pending.ticket)}))).won.reward,50);
 assert.equal((await awards()).length,6);
 const adjacent=[period,{...period,start:'11:00',end:'11:30'}];
 await check(hours(0,1,adjacent));
 const owner=(await check(clubRead(0))).treasureShop.pets,member=(await check(clubRead(1))).treasureShop.pets;
 assert.deepEqual(owner.dungeonHours,{revision:2,windows:adjacent});
 assert.equal(member.dungeonRevision,2);assert.equal(member.dungeonHours,undefined);
 assert.ok(!(await check(get(2))).open);
 await check(clubWrite(0,'petBattleRewards',{...pvp,winWindows:[]}));
 assert.deepEqual((await check(get(1))).windows,adjacent);
 at('2035-01-06T09:59:59Z');
 const continuous=await check(send(2,{action:'enter',scenario:'mist'}));
 assert.equal(continuous.close,Date.parse('2035-01-06T10:30:00Z'));assert.equal(continuous.ticket.expires,now+720000);
 await check(hours(0,2,[{...period,start:'00:00',end:'24:00'}]));
 at('2035-01-06T22:59:30Z');
 const all=await check(send(1,{action:'enter',scenario:'mist'}));
 assert.ok(all.open);assert.equal(all.close,null);assert.equal(all.next,null);
 assert.equal(all.ticket.expires,Date.parse('2035-01-06T23:00:00Z'));
 at('2035-01-06T23:00:00Z');
 await check(send(1,{action:'finish',ticket:all.ticket.id,moves:win(all.ticket)}),409);
 const fresh=await check(send(1,{action:'enter',scenario:'mist'}));assert.equal(fresh.day,'2035-01-07');
 assert.equal(fresh.ticket.expires,now+720000);assert.notEqual(fresh.ticket.id,all.ticket.id);
 await check(hours(0,3,null));
 assert.deepEqual((await api.load()).settings.petDungeonHours,{revision:4});
 assert.deepEqual((await check(get(1))).windows,original);
 assert.equal((await check(send(1,{action:'finish',ticket:fresh.ticket.id,moves:win(fresh.ticket)}))).won.reward,50);
 assert.equal((await awards()).length,7);
 assert.equal((await api.load()).audits.filter(x=>x.action==='petDungeonHours').length,4);
 console.log('PASS owner schedule: admin denied, interleaved PvP updates, revisions, adjacent, pause, original ticket, full week, midnight and reset');
 console.log('PASS timed dungeons: Madrid DST and bounds, no-pet loans, all three clear, immutable prize, concurrent retry, cross-window and date, expiration and free failure');
}finally{Date.now=realNow;crypto.getRandomValues=realRandom;db.close();delete globalThis.__dungeons}
