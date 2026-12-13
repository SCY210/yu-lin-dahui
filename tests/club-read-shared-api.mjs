// The read route shares one maintained, read-only club state per revision within an isolate (lib/club-maintenance.ts).
// Real SQLite migrations, the incremental reader and the GET handler with mocked authentication; fictional data only.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sqliteD1} from './helpers/sqlite-d1.mjs';

mkdirSync('.test-output',{recursive:true});
const database=sqliteD1(),fixture=globalThis.__sharedRead={env:{DB:database.db},user:null};
const outfile=resolve('.test-output/club-read-shared-api.mjs');
await build({stdin:{contents:`export {GET} from './app/api/club/route';export {save,load,readClubSnapshot,clubReadVersion,notificationMember} from './lib/store';export {clubWrite} from './lib/club-write';export {historyKeyOf} from './lib/history-key';export {activityNoticeVersion} from './lib/activity-notice';export {loadClubStateForWrite,loadClubState,sharedClubStateRevisions,clearSharedClubStates} from './lib/club-maintenance';export {projectClubState} from './lib/club-view';export {clearSharedClubValues,freezeSharedArrays} from './lib/club-view-shared';export {largeClub} from './tests/helpers/large-club-fixture';export {emptyState,month} from './lib/domain/types';`,resolveDir:process.cwd(),loader:'ts'},
 bundle:true,platform:'node',format:'esm',outfile,plugins:[{name:'shared-read-fixture',setup(b){
  b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'fixture'}));
  b.onResolve({filter:/\/auth$/},()=>({path:'auth',namespace:'fixture'}));
  b.onLoad({filter:/.*/,namespace:'fixture'},a=>({loader:'js',contents:a.path==='env'?'export const env=globalThis.__sharedRead.env;':'export const getAppUser=async()=>globalThis.__sharedRead.user;'}));
 }}]});
const api=await import(pathToFileURL(outfile).href);
// Freeze shared lists too: any in-place change of a shared list (push, sort, splice) fails here.
api.freezeSharedArrays(true);
const realNow=Date.now;let now;Date.now=()=>now;
const write=async change=>{const before=await api.load(),after=structuredClone(before);change(after);await api.save(after,'fixture-write-'+crypto.randomUUID(),before)};
const read=()=>api.loadClubState({incremental:true,shared:true});
try{
 const {s,live,at}=api.largeClub(14,12);
 now=at;await api.save(s,'seed',api.emptyState());
 for(const key of ['owner-request:correct-thursday-oct8-date:v1','owner-request:thursday-six-equal-337:v1']){const prior=await api.load();await api.save(structuredClone(prior),key,prior)}
 await api.loadClubState();api.clearSharedClubStates();

 // 高频轮询仅取校验码所需的设置，仍检查数据格式和最新账号，不返回首领战或敏感设置。
 const viewer=s.accounts[1].id;
 const meta=await api.clubReadVersion(viewer);
 assert.deepEqual(meta.account,s.accounts[1]);
 assert.deepEqual(meta.settings,{initialized:true,ownerAccountId:s.settings.ownerAccountId});
 assert.equal((await api.clubReadVersion('not-a-member')).account,null);
 assert.equal((await api.notificationMember(viewer)).account.id,viewer);
 const settings=database.sql.prepare("SELECT payload FROM settings WHERE id='club'").get().payload;
 const replace=database.sql.prepare("UPDATE settings SET payload=? WHERE id='club'");
 try{
  for(const field of ['initialized','rules','name','inviteHash']){
   replace.run(JSON.stringify({...JSON.parse(settings),[field]:1}));
   await assert.rejects(api.clubReadVersion(viewer),/Invalid persisted payload: settings/);
   await assert.rejects(api.notificationMember(viewer),/Invalid persisted payload: settings/);
  }
  replace.run(JSON.stringify({...JSON.parse(settings),ownerAccountId:viewer,petRaid:{logs:{other:'x'.repeat(100000)}}}));
  const updated=await api.clubReadVersion(viewer);
  assert.deepEqual(updated.settings,{initialized:true,ownerAccountId:viewer});
 }finally{replace.run(settings)}
 // Requests arriving together decode and maintain the revision once and all read the same frozen state.
 const together=await Promise.all(Array.from({length:6},read));
 assert.ok(together.every(x=>x===together[0]),'one maintained state per revision');
 assert.ok(Object.isFrozen(together[0])&&Object.isFrozen(together[0].matches[0])&&Object.isFrozen(together[0].players[0]),'deep-frozen');
 assert.equal(await read(),together[0],'a later read of the same revision reuses it');
 assert.throws(()=>{together[0].players[0].name='changed'},TypeError,'callers cannot change it');
 // 明细等只读查询复用冻结行，独立列表、账号和可写还原不受影响。
 const aRead=(await api.readClubSnapshot()).forRead(),bRead=(await api.readClubSnapshot()).forRead();
 assert.ok(Object.getOwnPropertyDescriptor(aRead,'matches').get,'读账号不触碰历史表');
 assert.deepEqual(aRead.accounts,bRead.accounts);
 assert.ok(Object.getOwnPropertyDescriptor(aRead,'matches').get);
 assert.equal(aRead.matches[0],bRead.matches[0]);
 assert.equal(Object.getOwnPropertyDescriptor(aRead,'matches').get,undefined);
 assert.ok(Object.isFrozen(aRead.matches[0]));
 assert.notEqual(aRead.matches,bRead.matches);
 assert.notEqual(aRead.accounts[0],bRead.accounts[0]);
 assert.deepEqual(aRead,await api.load());
 // Writes and exports keep their own mutable state, equal to the shared one.
 const own=await api.loadClubState({incremental:true});
 assert.ok(own!==together[0]&&!Object.isFrozen(own));assert.deepEqual(JSON.parse(JSON.stringify(own)),JSON.parse(JSON.stringify(together[0])));

 // Every viewer's GET response equals a projection of a freshly loaded, unshared state at the same moment.
 const asUser=a=>({userId:a.id,method:'password',username:a.id,displayName:a.id,email:''});
 const get=async scope=>{const r=await api.GET(new Request('https://club.invalid/api/club?month='+api.month(now)+(scope?'&activity='+scope:'')));assert.equal(r.status,200);return r.json()};
 const check=async label=>{
  for(const id of ['p0','p1','p4','p5']){
   for(const scope of [undefined,live.id]){
    const account=own.accounts.find(a=>a.id===id);fixture.user=asUser(account);
    const body=await get(scope),fresh=await api.loadClubState({incremental:true}),period=api.month(now);
    for(const key of ['accountNotice','loginAccounts','auth'])delete body[key];
    const expected=JSON.parse(JSON.stringify(api.projectClubState(fresh,fresh.accounts.find(a=>a.id===id),period,Number(period.slice(0,4)),now,scope?{revision:fresh.revision,activityId:scope}:undefined)));
    assert.deepEqual(body,expected,label+': '+id+(scope?' activity':''));
   }
  }
 };
 await check('first revision');
 const first=await read();
 now+=10000;await check('later inside the window');

 // A write changes the revision: the next read shares a new state and the previous one is not served again.
 await write(next=>{const m=next.matches.find(m=>m.eventId===live.id&&m.status==='complete');m.scoreB=m.scoreB===15?16:15;m.games=[{a:m.scoreA,b:m.scoreB}]});
 const second=await read();assert.notEqual(second,first);assert.equal(second.revision,first.revision+1);
 assert.equal(second.matches[0],first.matches[0]);
 const index=first.matches.findIndex(m=>m.eventId===live.id&&m.status==='complete');
 assert.notEqual(second.matches[index],first.matches[index]);
 assert.notEqual(second.matches[index].scoreB,first.matches[index].scoreB);
 await check('after a write');
 // Only the latest revision is held.
 for(let i=0;i<3;i++){await write(next=>{next.audits.push({id:'fixture-audit-'+i,at:now,actor:'p0',action:'fixture',reason:'虚构'})});await read()}
 assert.deepEqual(api.sharedClubStateRevisions(),[(await api.load()).revision],'bounded');

 // Past the clock window the same revision is maintained again (a live activity: 15 seconds at most).
 const held=await read();now+=16000;const again=await read();
 assert.notEqual(again,held);assert.equal(again.revision,held.revision);
 assert.notEqual(again.matches,held.matches);
 assert.equal(again.matches[0],held.matches[0],'同表的只读对局不需要重复解码');
 assert.notEqual(again.players[0],held.players[0],'维护需要修改的球友行仍独立解码');
 assert.throws(()=>again.matches[0].a.push('changed'),TypeError);
 await check('after the clock window');

 // 直接 SQL 推进游标，未改 commits。相同 revision 也必须重新维护，且只换掉改过的表。
 const audit={id:'direct-audit',at:now,actor:'p0',action:'fixture',reason:'直接写入'};
 database.sql.prepare('INSERT INTO audits(id,payload) VALUES(?,?)').run(audit.id,JSON.stringify(audit));
 const direct=await read();
 assert.equal(direct.revision,again.revision);
 assert.ok(direct.audits.some(a=>a.id===audit.id)&&!again.audits.some(a=>a.id===audit.id));
 assert.equal(direct.matches[0],again.matches[0]);
 assert.notEqual(direct.audits,again.audits);
 assert.equal(direct.audits[0],again.audits[0],'同表中未改动的审计行仍可复用');
 database.sql.prepare('DELETE FROM audits WHERE id=?').run(audit.id);
 assert.ok(!(await read()).audits.some(a=>a.id===audit.id));

 // 访问过程中首领战可以同时结算。可写部分互不污染，其他写入仍有完整副本。
 const {state:visit,previous}=await api.loadClubStateForWrite('petVisit');
 const before=JSON.stringify(previous);
 assert.ok(Object.isFrozen(previous));
 assert.equal(visit.matches[0],previous.matches[0]);
 visit.audits.push(audit);visit.treasureLedger.push({...visit.treasureLedger[0]});
 visit.players[0].pets.items[0].wounds=[{at:now}];visit.settings.petRaid={live:[]};
 visit.treasureRewardClaims[0].amount++;
 assert.equal(JSON.stringify(previous),before);
 const full=await api.loadClubStateForWrite('score');
 full.state.matches[0].a.push('replacement');
 assert.equal(JSON.stringify(previous),before);
 // 修正只改一局和对应轮次，首次录分可以安全推进本活动，跨活动占场仍可见。
 const completed=previous.matches.find(m=>m.status==='complete');
 const {state:edit}=await api.loadClubStateForWrite('score',{matchId:completed.id});
 const target=edit.matches.find(m=>m.id===completed.id);
 target.games[0].a=99;
 edit.rounds.find(r=>r.id===completed.roundId).status='playing';
 const other=previous.matches.find(m=>m.id!==completed.id);
 assert.equal(edit.matches.find(m=>m.id===other.id),other);
 assert.equal(JSON.stringify(previous),before);
 const pending=previous.matches.find(m=>m.status==='published');
 assert.ok(pending);
 const {state:firstScore}=await api.loadClubStateForWrite('score',{matchId:pending.id});
 assert.ok(firstScore.matches.filter(m=>m.eventId===pending.eventId).every(m=>!Object.isFrozen(m)));
 assert.ok(firstScore.rounds.filter(r=>r.eventId===pending.eventId).every(r=>!Object.isFrozen(r)));
 assert.equal(firstScore.matches[0],previous.matches[0]);
 assert.equal(firstScore.matches.length,previous.matches.length);
 const active=firstScore.events.find(e=>e.id===pending.eventId);
 active.pointsSession={attendance:[],waiting:[]};
 firstScore.matches.find(m=>m.id===pending.id).status='complete';
 firstScore.rounds.find(r=>r.id===pending.roundId).status='complete';
 assert.equal(JSON.stringify(previous),before);
 await check('after direct SQL and isolated changes');

 // 普通报名和单场接龙只影响实时部分。验证报名取消、候补、跨窗口和隐私。
 const member=asUser(s.accounts.find(a=>a.id==='p4')),event=s.events.find(e=>e.id==='e-next');
 const send=async(action,payload)=>{
  const response=await api.clubWrite(member,{action,payload,requestId:crypto.randomUUID()},'https://club.invalid/api/club');
  assert.equal(response.status,200);
 };
 const join={playerId:'p4',arrival:event.start+60000,departure:event.end,note:'测试接龙',noticeAccepted:true,noticeVersion:api.activityNoticeVersion};
 const baseline=await read(),version=api.historyKeyOf(baseline);
 await send('register',{...join,eventId:event.id});
 const receipt=(await api.readClubSnapshot()).checked;
 assert.ok(receipt&&receipt.from===now&&receipt.until>now,'已提交且逐行一致的变更才携带核对结果');
 assert.equal((await api.readClubSnapshot()).checked,undefined,'回执只随本次增量出现');
 const signed=await read();
 assert.equal(api.historyKeyOf(signed),version);
 const findSignup=state=>state.registrations.find(r=>r.eventId===event.id&&r.playerId==='p4');
 assert.equal(findSignup(signed).arrival,join.arrival);
 assert.notEqual(findSignup(baseline).arrival,join.arrival);
 await check('报名后的授权视图、费用和实时状态');
 await send('cancel',{eventId:event.id,playerId:'p4',reason:'变更报名'});
 const cancelled=await read();assert.equal(findSignup(cancelled).status,'cancelled');
 await check('取消与候补');
 await send('courtRegister',{...join,bookingId:'b-next'});
 assert.equal(findSignup(await read()).bookingSignups[0].status,'confirmed');
 await send('courtCancel',{bookingId:'b-next',playerId:'p4',reason:'取消场地'});
 database.sql.prepare('INSERT INTO audits(id,payload) VALUES(?,?)').run(audit.id,JSON.stringify(audit));
 assert.equal((await api.readClubSnapshot()).checked,undefined,'并发直接写入会使回执无效');
 assert.equal(findSignup(await read()).status,'cancelled');
 await check('单场接龙与并发写入');
 // 依次更改费用、打球成绩、归属、盲盒和草稿范围，不得误用已结束的预览或其他人的成就。
 await write(next=>{next.bookings[0].cents+=1000;next.costs[0].used++;next.registrations[0].courtExempt={mode:'subsidy',reason:'测试'}});
 await check('已结束活动费用改变');
 await write(next=>{
  next.players[4].frameEmpty={at:[now-1],count:1};
  next.events.find(e=>e.status==='draft').creatorId='p4';
  next.matches[0].games=[{a:21,b:11},{a:17,b:21},{a:21,b:15}];
  next.matches[0].scoreA=2;next.matches[0].scoreB=1;
  next.players.find(p=>p.guestEventId).ownerId='p4';
 });
 await check('历史变动和草稿移交后');
 await write(next=>{next.matches[0].status='cancelled';next.players[1].enabled=false});
 await check('作废与停用后');

 // A pass that has to save is not shared: the reader gets the saved state, the next read shares the new revision.
 await write(next=>{delete next.settings.automaticCoins});
 const saved=await read();assert.ok(!Object.isFrozen(saved),'a saving pass is not shared');
 assert.ok(!Object.isFrozen(saved.matches[0])&&!Object.isFrozen(saved.matches[0].a),'维护写入后返回的行必须完全可写');
 const settled=await read();assert.ok(Object.isFrozen(settled));assert.equal(settled.revision,saved.revision);
 // 同版本跨多个实时窗口不发奖，活动结束立即入账，重复读取不会重发。
 now=live.end-31000;
 const waiting=await read();
 assert.ok(!waiting.treasureRewardClaims.some(row=>row.eventId===live.id));
 now+=16000;assert.equal((await read()).revision,waiting.revision);
 now=live.end;const finished=await read();
 assert.ok(finished.treasureRewardClaims.some(row=>row.eventId===live.id&&row.amount>0));
 now+=1000;const repeat=await read();
 assert.equal(repeat.revision,finished.revision);
 assert.deepEqual(repeat.treasureLedger,finished.treasureLedger);
 // 只有红包单独变化，且整份变更与 D1 逐行一致，才能复用这次核对。
 for(const fault of ['none','other','concurrent','oversize']){
  const before=await read(),after=structuredClone(before);
  assert.ok(Object.isFrozen(before));
  const packet={id:crypto.randomUUID(),title:'测试',at:now,until:now+86400000,total:1,count:1,shares:[1],grabs:[],from:'p0'};
  after.settings.redPackets=[packet];
  if(fault==='other')after.settings.name+='新';
  if(fault==='oversize')packet.title='测'.repeat(128*1024);
  const proof={from:now,until:now+1000};
  await api.save(after,crypto.randomUUID(),before,[],[],proof);
  if(fault==='concurrent')database.sql.prepare("UPDATE settings SET payload=? WHERE id='club'").run(JSON.stringify({...after.settings,name:'并发修改'}));
  const current=await api.readClubSnapshot();
  assert.deepEqual(current.checked,fault==='none'?proof:undefined,fault);
  assert.deepEqual(current.restore().settings,(await api.load()).settings);
 }
 console.log('PASS shared club read state: one maintenance per revision, bounded, identical responses');
}finally{Date.now=realNow;database.close();delete globalThis.__sharedRead}
