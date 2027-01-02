import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {clubReadUrl,earlyReadMaxAge,earlyReadScript,takeEarlyRead} from '../lib/client/early-read';
import {readClubRoute} from '../lib/client/club-navigation';
import {requestedActivity} from '../lib/client/club-scope';
import {clubPartsRequest} from '../lib/client/club-parts';

// 网页开头的脚本先发第一次读取，应用启动后接手（lib/client/early-read.ts）。
type Early={url:string;parts:string;at:number;response:Promise<Response|null>};
const holder=globalThis as {__yulinEarlyRead?:Early};
function run(search:string,saved:string|null=null,fetcher?:(url:string,init:RequestInit)=>Promise<Response>){
 const calls:{url:string;init:RequestInit}[]=[],window:{__yulinEarlyRead?:Early}={};
 runInNewContext(earlyReadScript('2027-01'),{window,URLSearchParams,Date,JSON,encodeURIComponent,location:{search},
  localStorage:{getItem:(key:string)=>{assert.equal(key,'yulin-club-held');return saved}},
  fetch:(url:string,init:RequestInit)=>{calls.push({url,init});return fetcher?fetcher(url,init):Promise.resolve(new Response('{}'))}});
 return {calls,early:window.__yulinEarlyRead};
}
test('脚本要的资料和应用自己会要的完全一样',()=>{
 for(const search of ['','?page=home','?page=events','?page=events&event=e1','?event=e 1%26x&tab=rounds','?page=ranking','?page=ranking&event=e1','?page=social&player=p1','?page=nope','?page=events&event='+'x'.repeat(151)]){
  const route=readClubRoute('https://club.example/'+search),{calls}=run(search);
  assert.equal(calls.length,1,search);assert.equal(calls[0].url,clubReadUrl('2027-01',2027,requestedActivity(route.page,route.eventId)),search);
  assert.equal(calls[0].init.cache,'no-store');assert.equal((calls[0].init.headers as Record<string,string>)['X-Club-Parts'],'1:');
 }
 assert.equal(run('?page=simulation').calls.length,0,'模拟页不读资料');
});
test('本机底稿对得上时只要变动的部分，坏数据当作没有',()=>{
 const url=clubReadUrl('2027-01',2027,''),parts=(saved:unknown)=>run('',typeof saved==='string'?saved:JSON.stringify(saved)).early!.parts;
 assert.equal(parts({url,parts:'1:abc'}),'1:abc');assert.equal(parts({url:clubReadUrl('2026-12',2026,''),parts:'1:abc'}),'1:');
 for(const bad of ['{','null',{url},{url,parts:7}])assert.equal(parts(bad),'1:');
});
test('回答只用一次；网址、底稿对不上，太久或服务器暂时答不上来时由应用自己读',async()=>{
 const url=clubReadUrl('2027-01',2027,''),now=1_000_000,put=(over:Partial<Early>={})=>{holder.__yulinEarlyRead={url,parts:clubPartsRequest(null),at:now-500,response:Promise.resolve(new Response('好')),...over}};
 put();assert.equal(await (await takeEarlyRead(url,null,now))!.text(),'好');assert.equal(await takeEarlyRead(url,null,now),null,'只用一次');
 const held={data:{},shapes:{me:'0123456789abcdef'}} as unknown as Parameters<typeof takeEarlyRead>[1];
 for(const over of [{url:url+'&activity=e'},{parts:'1:zzz'},{at:now-earlyReadMaxAge},{response:Promise.resolve(null)},{response:Promise.resolve(new Response('',{status:503}))},{response:Promise.resolve(new Response('',{status:429}))}]){
  put(over);assert.equal(await takeEarlyRead(url,null,now),null);assert.equal(holder.__yulinEarlyRead,undefined);
 }
 if(clubPartsRequest(held)!==clubPartsRequest(null)){put();assert.equal(await takeEarlyRead(url,held,now),null,'底稿不同，片段补不齐')}
 put({response:Promise.resolve(new Response('',{status:401}))});assert.equal((await takeEarlyRead(url,null,now))!.status,401,'登录失效照常交给应用处理');
 put({at:now-earlyReadMaxAge+30,response:new Promise(()=>{})});assert.equal(await takeEarlyRead(url,null,now),null,'一直没回音就放手');
});
