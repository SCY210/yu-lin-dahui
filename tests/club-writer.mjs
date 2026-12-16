// 写入转交 (lib/club-reader.ts writeViaClubReader, 2026-12-12): POST /api/club hands the write to the club's one warm
// ClubReader, which changes a copy of its decoded state instead of reading and decoding the whole club again. The saved
// club and the answers must be exactly what the Worker writes by itself; a failing Object falls back, a write it already
// saved answers as a duplicate, and the shared read-only state is never changed in place.
// Fictional club, local SQLite, a fake Durable Object namespace; no remote bindings or production records.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sqliteD1} from './helpers/sqlite-d1.mjs';
mkdirSync('.test-output',{recursive:true});
const fixture=globalThis.__clubWriter={env:{CF_VERSION_METADATA:{id:'test-build',timestamp:''}},user:null};
await build({stdin:{contents:`export {mergeClubParts,clubPartsRequest} from './lib/client/club-parts';export {GET,POST} from './app/api/club/route';export {ClubReader} from './lib/club-reader-object';export {save,load,readClubSnapshot} from './lib/store';export {clearSharedClubStates,loadClubStateForWrite} from './lib/club-maintenance';export {clearSharedClubValues,freezeSharedArrays} from './lib/club-view-shared';export {club} from './tests/helpers/performance-fixture';export {emptyState,month} from './lib/domain/types';export {affinityFor} from './lib/domain/pet-catalog';export {appendTreasureLedger} from './lib/domain/treasure-ledger';`,resolveDir:process.cwd(),loader:'ts'},
 bundle:true,platform:'node',format:'esm',outfile:'.test-output/club-writer.mjs',alias:{'@':resolve('.')},external:['react','react-dom'],logLevel:'error',plugins:[{name:'f',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'fixture'}));
 b.onResolve({filter:/(?:^|\/)auth$/},()=>({path:'auth',namespace:'fixture'}));
 b.onLoad({filter:/.*/,namespace:'fixture'},a=>({loader:'js',contents:a.path==='env'?'export const env=globalThis.__clubWriter.env;export class DurableObject{constructor(ctx,env){this.ctx=ctx;this.env=env}}':'export const getAppUser=async()=>globalThis.__clubWriter.user;export const getAppCredential=async()=>null;export const passwordEnabled=async()=>true;'}));
}}]});
const api=await import(pathToFileURL(resolve('.test-output/club-writer.mjs')).href);
const realNow=Date.now;let now;Date.now=()=>now;
const origin='https://club.invalid';
const asUser=a=>({userId:a.id,method:'password',username:a.id,displayName:'道友'+a.id,email:'',fullName:null});
const kinds=['fire','qing','water','dragon','turtle','qilin','phoenix','kun','tiger','duck'];
// count the whole-table reads (the full load a write used to do every time)
const databases=[];
function database(){const d=sqliteD1(),{prepare}=d.db;d.fullReads=0;d.db.prepare=(sql,...a)=>{if(/^SELECT id,payload FROM /.test(sql))d.fullReads++;return prepare(sql,...a)};databases.push(d);return d}
// a fake namespace: one ClubReader per database; `broken` fails the call, `lost` saves and then loses the answer
let calls=0,broken=false,lost=false;
function binding(env){const reader=new api.ClubReader({},env);return {idFromName:name=>{assert.equal(name,'club');return name},get:()=>({fetch:async request=>{calls++;if(broken)throw new Error('Durable Object reset');
 for(const v of request.headers.values())assert.ok(/^[ -~]*$/.test(v),'ASCII header values only');
 const r=await reader.fetch(request);if(lost)throw new Error('connection lost after the write');
 const h=r.headers;Object.defineProperty(r,'headers',{value:new Proxy(h,{get(t,k){if(k==='set'||k==='append'||k==='delete')return()=>{throw new TypeError("Can't modify immutable headers.")};const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v}})});return r}})}}
const forget=()=>{api.clearSharedClubValues();api.clearSharedClubStates()};
try{
 const {s}=api.club(14,16);now=s.events.at(-1).end+86400000;
 let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
 s.players.forEach(p=>{p.pets={items:Array.from({length:3},(_,k)=>({id:`${p.id}-${k}`,kind:kinds[Math.floor(rnd()*10)],source:'draw',at:now-40*86400000,hatchedAt:now-40*86400000,grownAt:now-30*86400000,affinity:api.affinityFor(12,'fire'),curve:3})),carry:[{petId:`${p.id}-0`,at:now-30*86400000}]};
  api.appendTreasureLedger(s,{playerId:p.id,delta:500,kind:'grant',reason:'b',actor:'p0',at:now-1000,requestId:crypto.randomUUID()});api.appendTreasureLedger(s,{playerId:p.id,delta:500,kind:'grant',currency:'pet',reason:'b',actor:'p0',at:now-1000,requestId:crypto.randomUUID()})});
 const member=s.accounts[3],other=s.accounts[4];
 const here=database(),there=database();
 for(const d of [here,there]){fixture.env.DB=d.db;await api.save(structuredClone(s),'seed',api.emptyState());for(const key of ['owner-request:correct-thursday-oct8-date:v1','owner-request:thursday-six-equal-337:v1']){const prior=await api.load();await api.save(structuredClone(prior),key,prior)}}
 const post=async(account,action,payload,requestId=crypto.randomUUID(),revision)=>{fixture.user=asUser(account);const r=await api.POST(new Request(origin+'/api/club',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({action,payload,revision,requestId,actor:account.id})}));return {status:r.status,body:await r.json()}};
 const read=async account=>{fixture.user=asUser(account);const r=await api.GET(new Request(origin+'/api/club?month='+api.month(now)));assert.equal(r.status,200);return r.text()};
 const pid=a=>s.players.find(p=>p.id===a.playerId);
 const writes=[[member,'petGuards',{petIds:[`${pid(member).id}-1`,`${pid(member).id}-0`]}],[other,'petVisit',{playerId:pid(member).id}],[member,'petGuards',{petIds:[]}],[member,'petGuards',{petIds:['nope']}]];
 const run=async()=>{const out=[];for(const [a,action,payload] of writes){now+=60000;await read(a);out.push(await post(a,action,payload))}return out};
 // in the Worker alone
 forget();delete fixture.env.CLUB_READER;fixture.env.DB=here.db;const alone=await run();
 assert.deepEqual(alone.map(x=>x.status),[200,200,200,400]);
 // through the Object, its shared arrays frozen so any in-place change of the read-only state fails loudly
 api.freezeSharedArrays(true);
 forget();now-=60000*writes.length;fixture.env.DB=there.db;fixture.env.CLUB_READER=binding(fixture.env);calls=0;there.fullReads=0;
 const handed=await run();
 assert.deepEqual(handed,alone,'the same answers through the ClubReader');
 assert.equal(calls,writes.length*2,'every read and write went to the ClubReader');
 fixture.env.DB=here.db;const a=await api.load();fixture.env.DB=there.db;const b=await api.load();
 // new audit and ledger rows get fresh random ids; everything else must match
 const plain=x=>JSON.parse(JSON.stringify(x).replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g,'id'));
 assert.deepEqual(plain(b),plain(a),'the same club saved');
 // warm: a write right after a read decodes nothing again
 now+=60000;await read(member);there.fullReads=0;
 assert.equal((await post(member,'petGuards',{petIds:[`${pid(member).id}-2`]})).status,200);
 assert.equal(there.fullReads,0,'no whole-table read for a write on the warm state');
 api.freezeSharedArrays(false);
 // the Object failing: the Worker writes by itself
 broken=true;calls=0;now+=60000;assert.equal((await post(member,'petGuards',{petIds:[]})).status,200);assert.equal(calls,1);broken=false;
 // the Object saved but its answer was lost: sent again by the Worker, the same request answers as a duplicate
 lost=true;const id=crypto.randomUUID();now+=60000;const resent=await post(member,'petGuards',{petIds:[`${pid(member).id}-0`]},id);lost=false;
 assert.deepEqual(resent,{status:200,body:{ok:true,duplicate:true}});
 assert.deepEqual((await api.load()).players.find(p=>p.id===pid(member).id).pets.guards,[`${pid(member).id}-0`],'saved once');
 // an older Object (during a deploy) answers 400 to a write without saving it: the Worker writes itself
 const handing=fixture.env.CLUB_READER;fixture.env.CLUB_READER={idFromName:n=>n,get:()=>({fetch:async()=>new Response('bad request',{status:400})})};
 now+=60000;assert.equal((await post(member,'petGuards',{petIds:[`${pid(member).id}-1`]})).status,200);
 assert.deepEqual((await api.load()).players.find(p=>p.id===pid(member).id).pets.guards,[`${pid(member).id}-1`]);
 fixture.env.CLUB_READER=handing;
 // writes sent together run one after another in the Object: both save, neither is refused as stale
 now+=60000;// (one account: the test's sign-in is global)
 const both=await Promise.all([post(member,'petGuards',{petIds:[`${pid(member).id}-2`]}),post(member,'petGuards',{petIds:[`${pid(member).id}-0`]})]);assert.deepEqual(both.map(x=>x.status),[200,200]);assert.equal(Math.abs(both[1].body.revision-both[0].body.revision),1);
 // 第一次光顾空园，失败回滚和重复请求都不能改坏共享状态或重复记账。
 const prior=await api.load(),empty=structuredClone(prior),target=empty.players[7].id;
 delete empty.players[7].pets;await api.save(empty,'empty-garden',prior);
 await read(member);const requestId=crypto.randomUUID(),visit=()=>post(member,'petVisit',{playerId:target},requestId);
 const starting=await api.load();
 there.injectFailure(q=>q.startsWith('INSERT INTO players'));
 try{assert.notEqual((await visit()).status,200)}finally{there.injectFailure(null)}
 assert.deepEqual(await api.load(),starting);
 assert.equal((await visit()).status,200);
 assert.equal((await visit()).body.duplicate,true);
 const after=await api.load();
 assert.deepEqual(after.players.find(p=>p.id===target).pets,{items:[],visits:[{by:member.playerId,at:now}]});
 assert.equal(after.revision,starting.revision+1);
 assert.deepEqual(after.treasureRewardClaims,starting.treasureRewardClaims);
 assert.deepEqual(after.matches,starting.matches);
 // 小操作只改独立副本，历史行保持只读。红包事务失败时份额和钱包一起回滚。
 api.freezeSharedArrays(true);
 await read(member);
 for(const action of ['petStorage','petPracticeStart','petBattle','petDuelInvite','petDuelAnswer','petDuelCancel','petDuelMatch','petDuelSettle','petRaidHit','petCare','petRename','petGuards','petBattleSeen','treasureRedPacket','treasureRedPacketGrab']){
  const {state,previous}=await api.loadClubStateForWrite(action);
  assert.equal(state.matches[0],previous.matches[0],action);
  assert.notEqual(state.settings,previous.settings);
  assert.notEqual(state.players[0],previous.players[0]);
  assert.notEqual(state.treasureLedger,previous.treasureLedger);
  assert.notEqual(state.audits,previous.audits);
 }
 const petId=pid(member).id+'-0';
 for(const [action,payload] of [['petCare',{petId,tap:1}],['petRename',{petId,name:'白云'}],['petBattleSeen',{}]]){
  assert.equal((await post(member,action,payload)).status,200);
 }
 // 练习扣次失败可安全重试。
 const practiceId=crypto.randomUUID(),practice=()=>post(member,'petPracticeStart',{},practiceId);
 const beforePractice=await api.load();
 there.injectFailure(q=>q.startsWith('INSERT INTO players'));
 try{assert.notEqual((await practice()).status,200)}finally{there.injectFailure(null)}
 assert.deepEqual(await api.load(),beforePractice);
 const receipt=await practice();assert.equal(receipt.status,200);
 assert.ok(receipt.body.practiceFullAt>receipt.body.serverNow);
 assert.equal((await practice()).body.duplicate,true);
 // 斗法提交失败不能改变共享状态。重试同一请求只能记一场。
 const fightId=crypto.randomUUID(),fight=()=>post(member,'petBattle',{targetId:other.playerId,petId:pid(member).id+'-1'},fightId);
 const beforeBattle=await api.load();
 there.injectFailure(q=>q.startsWith('INSERT INTO players'));
 try{assert.notEqual((await fight()).status,200)}finally{there.injectFailure(null)}
 assert.deepEqual(await api.load(),beforeBattle);
 const fought=await fight();assert.equal(fought.status,200,JSON.stringify(fought.body));
 assert.equal((await fight()).body.duplicate,true);
 const afterBattle=await api.load();
 assert.equal(afterBattle.audits.filter(a=>a.action==='petBattle'&&a.changes?.battleId===fightId).length,1);
 for(const id of [member.playerId,other.playerId])assert.equal(afterBattle.players.find(p=>p.id===id).pets.battles.filter(b=>b.id===fightId).length,1);
 assert.deepEqual(afterBattle.matches,beforeBattle.matches);
 // 出手失败时既不扣羽币也不留战斗，成功后重发只扣一次。
 const started=await post(s.accounts[0],'petRaidStart',{price:5,endAt:now+3600000},crypto.randomUUID(),(await api.load()).revision);
 assert.equal(started.status,200,JSON.stringify(started.body));
 await read(member);
 const beforeHit=await api.load(),hitId=crypto.randomUUID(),hit=()=>post(member,'petRaidHit',{petIds:[petId],expectedPrice:5},hitId);
 there.injectFailure(q=>q.startsWith('INSERT INTO treasureLedger'));
 try{assert.notEqual((await hit()).status,200)}finally{there.injectFailure(null)}
 assert.deepEqual(await api.load(),beforeHit);
 const sentHit=await hit();assert.equal(sentHit.status,200,JSON.stringify(sentHit.body));
 assert.ok((await api.readClubSnapshot()).checked,'单独出手后仅复用精确匹配的羽币核对');
 assert.equal((await hit()).body.duplicate,true);
 const afterHit=await api.load();
 assert.equal(afterHit.treasureLedger.length,beforeHit.treasureLedger.length+1);
 assert.equal(afterHit.treasureLedger.at(-1).delta,-5);
 assert.equal(afterHit.settings.petRaid.live.length,1);
 assert.equal(afterHit.settings.petRaid.live[0].id,hitId);
 assert.deepEqual(afterHit.matches,beforeHit.matches);
 assert.deepEqual(afterHit.treasureRewardClaims,beforeHit.treasureRewardClaims);
 const sendPacket=async()=>{
  const packetId=crypto.randomUUID(),version=(await api.load()).revision;
  const sent=await post(s.accounts[0],'treasureRedPacket',{total:9,count:1},packetId,version);
  assert.equal(sent.status,200,JSON.stringify(sent.body));
  return packetId;
 };
 const packetId=await sendPacket(),grabId=crypto.randomUUID(),grab=()=>post(member,'treasureRedPacketGrab',{packetId},grabId);
 assert.ok((await api.readClubSnapshot()).checked,'单独发红包可复用羽币核对');
 const visible=JSON.parse(await read(member)).redPackets[0];assert.equal(visible.canGrab,true);assert.ok(!('shares' in visible));
 const preGrab=await api.load();
 there.injectFailure(q=>q.startsWith('INSERT INTO treasureLedger'));
 try{assert.notEqual((await grab()).status,200)}finally{there.injectFailure(null)}
 assert.deepEqual(await api.load(),preGrab);
 assert.equal((await grab()).status,200);
 assert.ok((await api.readClubSnapshot()).checked,'失败回滚后首次成功领取可复用核对');
 assert.equal((await api.readClubSnapshot()).checked,undefined);
 assert.equal((await grab()).body.duplicate,true);
 assert.equal((await post(member,'treasureRedPacketGrab',{packetId})).status,200);
 const postGrab=await api.load();
 assert.equal(postGrab.treasureLedger.length,preGrab.treasureLedger.length+1);
 assert.equal(postGrab.settings.redPackets.at(-1).grabs.length,1);
 assert.equal(JSON.parse(await read(member)).redPackets[0].mine,9);
 assert.deepEqual(postGrab.matches,preGrab.matches);
 assert.deepEqual(postGrab.treasureRewardClaims,preGrab.treasureRewardClaims);
 // 两个账号同时领取最后一份，直接走对象队列，避免测试登录桩的全局身份互相覆盖。
 const last=await sendPacket(),race=new api.ClubReader({},fixture.env),preRace=await api.load();
 const compete=account=>race.fetch(new Request(origin+'/api/club',{method:'POST',
  headers:{'X-Club-Reader-Kind':'write','X-Club-Reader-User':encodeURIComponent(JSON.stringify(asUser(account)))},
  body:JSON.stringify({action:'treasureRedPacketGrab',payload:{packetId:last},requestId:crypto.randomUUID()})}));
 const responses=await Promise.all([compete(member),compete(other)]);
 assert.deepEqual(responses.map(r=>r.status).sort(),[200,400]);
 const final=await api.load(),won=final.settings.redPackets.at(-1).grabs;
 assert.equal(won.length,1);assert.equal(final.treasureLedger.length,preRace.treasureLedger.length+1);
 assert.equal(final.treasureLedger.at(-1).playerId,won[0].playerId);
 assert.equal(final.treasureLedger.at(-1).delta,9);
 // 即使首领战与红包各自允许，也不能把同时修改两者的设置行当作单项回执。
 const frozen=await api.loadClubStateForWrite('petRaidHit');
 frozen.state.settings.petRaid.price++;
 frozen.state.settings.redPackets.at(-1).title+='混改';
 await api.save(frozen.state,crypto.randomUUID(),frozen.previous,[],[],{from:now,until:now+1000});
 assert.equal((await api.readClubSnapshot()).checked,undefined);
 // the Object takes writes only by POST, and only what the Worker names
 const reader=new api.ClubReader({},fixture.env),user=encodeURIComponent(JSON.stringify(asUser(member)));
 assert.equal((await reader.fetch(new Request(origin+'/api/club',{headers:{'X-Club-Reader-Kind':'write','X-Club-Reader-User':user}}))).status,400);
 assert.equal((await reader.fetch(new Request(origin+'/api/club',{method:'POST',body:'{}',headers:{'X-Club-Reader-Kind':'write'}}))).status,400);
 // 一次提交取回同一账号、同一页面的增量视图。核对浏览器合并结果、权限及下一次条件读取。
 const month=api.month(now),year=month.slice(0,4),scope='month='+month+'&year='+year;
 fixture.user=asUser(member);
 const getPage=async(query,headers={})=>api.GET(new Request(origin+'/api/club?'+query,{headers}));
 const initial=api.mergeClubParts(await (await getPage(scope,{'X-Club-Parts':'1:'})).json(),null);
 const savePage=async(query,id=crypto.randomUUID(),actor=member.id)=>api.POST(new Request(origin+'/api/club?export=1',{method:'POST',
  headers:{origin,'content-type':'application/json','X-Club-Refresh':query,'X-Club-Parts':api.clubPartsRequest(initial)},
  body:JSON.stringify({action:'petGuards',payload:{petIds:[]},actor,requestId:id})}));
 const baseline=calls;
 await post(member,'petGuards',{petIds:[]});await read(member);
 assert.equal(calls-baseline,2);
 for(const q of [scope,scope+'&activity='+encodeURIComponent(s.events[0].id)]){
  const n=calls,id=crypto.randomUUID(),r=await savePage(q,id);
  assert.equal(calls-n,1);assert.equal(r.status,200);
  assert.equal(r.headers.get('Cache-Control'),'no-store');
  const saved=JSON.parse(decodeURIComponent(r.headers.get('X-Club-Receipt')));
  assert.equal(saved.ok,true);
  const merged=api.mergeClubParts(await r.json(),initial);
  assert.equal(merged.data.me.id,member.id);
  assert.equal(merged.data.revision,saved.revision);
  assert.deepEqual(merged.data,await (await getPage(q)).json(),'写后视图应与相同范围的独立 GET 完全相同');
  const count=calls;
  assert.ok(r.headers.has('ETag'));
  assert.equal((await getPage(q,{'If-None-Match':r.headers.get('ETag')})).status,304);
  assert.equal(calls,count,'下一次未变化的轮询也不应进入对象');
  const duplicate=await savePage(q,id);
  assert.equal(duplicate.headers.has('X-Club-Receipt'),false);
  assert.deepEqual(await duplicate.json(),{ok:true,duplicate:true});
 }
 for(const q of [scope+'&export=1',scope+'&noticeExport=all',scope+'&month=2026-01','month=bad&year=2026']){
  const r=await savePage(q);
  assert.equal(r.headers.has('X-Club-Receipt'),false);
  const value=await r.json();assert.equal(value.ok,true);assert.ok(!value.me&&!value.$parts);
 }
 const mismatch=await savePage(scope,crypto.randomUUID(),other.id);
 assert.equal(mismatch.status,409);assert.ok(!mismatch.headers.has('X-Club-Receipt'));
 // 切换登录后只能交付写入回执。即使投影视图失败也不能重复提交。
 const initialBinding=fixture.env.CLUB_READER;
 fixture.env.CLUB_READER={...initialBinding,get:id=>({fetch:async req=>{
  const r=await initialBinding.get(id).fetch(req);fixture.user=asUser(other);return r;
 }})};
 const switched=await savePage(scope);assert.ok(!switched.headers.has('X-Club-Receipt'));
 const confirmed=await switched.json();assert.equal(confirmed.ok,true);assert.ok(!confirmed.me&&!confirmed.$parts);
 fixture.env.CLUB_READER=initialBinding;fixture.user=asUser(member);
 const savedId=crypto.randomUUID(),beforeError=calls;
 there.injectFailure(q=>q.includes('FROM password_credentials'));
 try{
  const fallback=await savePage(scope,savedId);
  assert.ok(!fallback.headers.has('X-Club-Receipt'));assert.equal((await fallback.json()).ok,true);
  assert.equal(calls-beforeError,1);
 }finally{there.injectFailure(null)}
 assert.equal((await (await savePage(scope,savedId)).json()).duplicate,true);
 console.log('PASS 写后刷新：两次调用合并为一次，分块还原、活动范围、缓存标记、会话复核和读取失败回退通过');
 console.log('PASS club writer: writes through the one ClubReader save and answer exactly as the Worker does, decode nothing on the warm state and never change it in place; a failing Object falls back, a lost answer resends as a duplicate');
}finally{Date.now=realNow;for(const d of databases)d.close();delete globalThis.__clubWriter}
