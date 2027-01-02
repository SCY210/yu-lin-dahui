import assert from 'node:assert/strict';
import {test} from 'node:test';
import {coinFixture} from './helpers/automatic-coins-fixture';
import {publicApiError} from '../lib/api-error';
import {createReaderClient} from '../lib/club-services/client';
import {createClubHandler,createGameHandler,routeReader} from '../lib/club-services/http';
import {createGameReads,type GameQuery} from '../lib/club-services/games';
import {createClubReads,clubReadContext} from '../lib/club-services/views';
import {createClubWriter} from '../lib/club-services/commands';
import {runRewardSchedules} from '../lib/club-services/rewards';
import type {ClubActor,ClubStorage} from '../lib/club-services/storage';
import {kindHeader,userHeader} from '../lib/club-services/protocol';

// 直接在 Node 中运行真实业务模块。没有 Cloudflare 绑定、数据库或网络，也不替换任何业务规则。
const actor:ClubActor={userId:'member1',username:'member1',displayName:'测试',method:'password',email:''};
const error=(reason:unknown)=>{
 const safe=publicApiError(reason);
 return Response.json({error:safe.error},{status:safe.status});
};
const url='https://club.invalid/api/club';
const request=()=>new Request(url);
function memory(){
 let state=coinFixture();
 state.players[1].pets={items:[],carry:[]};
 const keys=new Set<string>();
 const store:ClubStorage={
  load:async()=>structuredClone(state),
  version:async id=>({revision:state.revision,settings:state.settings,account:state.accounts.find(a=>a.id===id)??null}),
  credentials:async id=>{assert.equal(id,actor.userId);return []},
  archivedAudits:async()=>assert.fail('正常请求不能导出'),
  forWrite:async()=>({state:structuredClone(state),previous:state}),
  committed:async key=>keys.has(key),
  accountRole:async id=>state.accounts.find(a=>a.id===id)?.role??null,
  reserveCreation:async()=>assert.fail('没有创建操作'),
  commit:async change=>{
   assert.equal(change.previous.revision,state.revision);
   assert.ok(!keys.has(change.key));
   change.state.revision++;keys.add(change.key);state=change.state;
  },
  conflict:()=>false,
 };
 return {store,keys};
}

test('游戏查询和俱乐部读写能在普通 Node 分开运行，保留权限、增量读取及幂等',async()=>{
 const {store,keys}=memory(),queries:GameQuery[]=[];
 const {clubFullRead,clubNotModified}=createClubReads(store,()=>'fixture');
 const club=createClubHandler({
  read:async(req,user)=>clubFullRead(req,user,await clubReadContext(req,user)),
  write:createClubWriter(store,async()=>false),
  sweep:now=>runRewardSchedules(store,now),error,
 });
 const games=createGameHandler(createGameReads({
  hasMember:async id=>!!(await store.version(id)).account,
  snapshot:q=>{queries.push(q);return store.load({incremental:true,shared:true})},
 }),error);
 let mainCalls=0,gameCalls=0;
 const client=createReaderClient({
  club:req=>{mainCalls++;return club(req)},
  games:req=>{
   gameCalls++;
   assert.equal(req.headers.get('Cookie'),null);
   assert.equal(req.headers.get('Authorization'),null);
   assert.deepEqual(JSON.parse(decodeURIComponent(req.headers.get(userHeader)!)),{userId:actor.userId});
   assert.ok(!req.url.includes('noticeExport'));
   return games(req);
  },
 });
 const garden=new Request('https://club.invalid/api/pet-garden?playerId=p2&noticeExport=all',{
  headers:{Cookie:'example=unused',Authorization:'unused',[userHeader]:'owner',[kindHeader]:'write'},
 });
 const visitor=await client.read('garden',garden,actor);
 assert.equal(visitor.status,200);assert.equal((await visitor.json() as {playerId:string}).playerId,'p2');
 assert.equal((await client.read('raid',request(),actor)).status,200);
 const denied=await client.duel(actor.userId,{duelId:'missing'});
 assert.ok(denied instanceof Response);assert.equal(denied.status,404);
 assert.deepEqual(queries.map(q=>q.kind),['garden','raid','duel']);
 assert.equal(mainCalls,0);assert.equal(gameCalls,3);
 const page=await client.read('club',request(),actor);
 assert.equal(page.status,200);
 const value=await page.json() as {me: {id:string};revision:number};
 assert.equal(value.me.id,actor.userId);
 const check=new Request(url,{headers:{'If-None-Match':page.headers.get('ETag')!}});
 const context=await clubReadContext(check,actor);
 assert.equal((await clubNotModified(check,actor,context))?.status,304);
 const body={action:'petGuards',payload:{petIds:[]},actor:actor.userId,requestId:crypto.randomUUID()};
 const saved=await client.write(actor,body,new Request(url,{headers:{'X-Club-Refresh':'month=2026-12&year=2026','X-Club-Parts':'1:'}}));
 assert.equal(saved?.status,200);
 const receipt=JSON.parse(decodeURIComponent(saved!.headers.get('X-Club-Receipt')!));
 assert.equal(receipt.revision,value.revision+1);
 assert.ok((await saved!.json() as {$parts:unknown}).$parts);
 assert.equal(await clubNotModified(check,actor,context),null);
 assert.deepEqual(await (await client.write(actor,body,request()))!.json(),{ok:true,duplicate:true});
 await client.sweep();
 assert.equal(keys.size,1);assert.equal(mainCalls,4);assert.equal(gameCalls,3);
 // 旧登录入口只提供账号、显示名和登录方式，仍然按当前账号加载。
 const legacy={userId:actor.userId,displayName:actor.displayName,method:actor.method};
 const oldPage=await client.read('club',request(),legacy);
 assert.equal(oldPage.status,200);assert.equal((await oldPage.json() as {me:{id:string}}).me.id,actor.userId);
 const both=routeReader(club,games);
 assert.equal((await both(new Request(url,{headers:{[kindHeader]:'club',[userHeader]:'%'}}))).status,400);
 assert.equal((await club(garden)).status,400);
 assert.equal((await games(new Request(url,{method:'POST',headers:{[kindHeader]:'reward-schedule-sweep'}}))).status,400);
 const exported=await client.read('club',new Request(url+'?export=1'),actor);
 assert.equal(exported.status,400);
});

test('游戏读取重新核对快照身份，账号撤销后不返回旧资料',async()=>{
 const s=coinFixture();let loads=0;
 const game=createGameReads({
  hasMember:async id=>id===actor.userId,
  snapshot:async()=>{loads++;return {...s,accounts:[]}},
 });
 await assert.rejects(game.raid('absent'),{status:403});
 await assert.rejects(game.garden(actor.userId,null),{status:400});
 assert.equal(loads,0);
 await assert.rejects(game.raid(actor.userId),{status:403});
 await assert.rejects(game.garden(actor.userId,'p2'),{status:403});
 assert.equal(loads,2);
});

test('发奖和写入共用队列，读取不排队，失败不阻塞下一项',async()=>{
 const sequence:string[]=[];
 let start!:()=>void,release!:()=>void;
 const started=new Promise<void>(r=>{start=r}),gate=new Promise<void>(r=>{release=r});
 const club=createClubHandler({
  read:async()=>{sequence.push('读');return Response.json({})},
  write:async(_,body)=>{
   sequence.push(body.action);
   if(body.action==='先写'){start();await gate;throw Error('模拟失败')}
   return Response.json({ok:true});
  },
  sweep:async()=>{sequence.push('发奖');return true},error,
 });
 const client=createReaderClient({club,games:async()=>assert.fail('不得进入游戏模块')});
 const send=(action:string)=>client.write(actor,{action,requestId:crypto.randomUUID()},request());
 const first=send('先写');await started;
 const sweep=client.sweep();
 assert.equal((await client.read('club',request(),actor)).status,200);
 assert.deepEqual(sequence,['先写','读']);release();
 assert.equal((await first)?.status,503);await sweep;
 assert.equal((await send('再写'))?.status,200);
 assert.deepEqual(sequence,['先写','读','发奖','再写']);
});

test('预热只在读取服务还没读过资料时读一次，不返回资料，也不接受没有身份的请求',async()=>{
 const seen:string[]=[];
 let fail=true;
 const build=()=>createClubHandler({
  read:async(req,user)=>{seen.push(user.userId+' '+new URL(req.url).search+' '+req.headers.get('X-Club-Parts'));if(fail)throw new Error('暂时读不到');return Response.json({secret:1})},
  write:async()=>assert.fail('预热不能写入'),sweep:async()=>assert.fail('预热不能发奖'),error,
 });
 const handler=build(),client=createReaderClient({club:handler,games:handler});
 await client.warm(actor);assert.equal(seen.length,1,'读取失败不影响打开网页');
 fail=false;await client.warm(actor);await client.warm(actor);
 assert.equal(seen.length,2,'读过一次就不再重复');assert.match(seen[1],/^member1 \?month=\d{4}-\d{2}&year=\d{4} 1:$/);
 const post=(headers:Record<string,string>)=>new Request('https://club-reader.internal/warm',{method:'POST',headers:{[kindHeader]:'warm',...headers}});
 const raw=await handler(post({[userHeader]:encodeURIComponent(JSON.stringify(actor))}));assert.equal(raw.status,204);assert.equal(await raw.text(),'');
 assert.equal((await handler(post({}))).status,400);
 const read=build();seen.length=0;
 await createReaderClient({club:read,games:read}).read('club',request(),actor);await createReaderClient({club:read,games:read}).warm(actor);
 assert.equal(seen.length,1,'已经有人正常读过就不用预热');
});
