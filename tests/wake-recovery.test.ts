import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chunkUrls,fetchReadWithRetry,fetchWithWakeRetry,isChunkLoadError,reloadIfNewVersion,reloadOnceForNewVersion,retryAfterDelay,versionReplaced} from '../lib/client/wake-recovery';

const ok=new Response('{}',{status:200});
function memory(){const values=new Map<string,string>();return {getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v)}}}

test('唤醒后首个请求网络失败时重试一次，同一请求体保持同一 requestId',async()=>{
 const bodies:unknown[]=[];let calls=0;
 const fetcher=async(_url:string,init?:RequestInit)=>{calls++;bodies.push(init?.body);if(calls===1)throw new TypeError('Load failed');return ok};
 const init={method:'POST',body:JSON.stringify({requestId:'r-1'})};
 assert.equal(await fetchWithWakeRetry('/api/club',init,{fetcher,wait:async()=>{}}),ok);
 assert.equal(calls,2);assert.deepEqual(bodies,[init.body,init.body]);
});
test('HTTP 错误响应原样返回、不重试；持续断网时最多两次后抛出',async()=>{
 let calls=0;const conflict=new Response('{}',{status:409});
 assert.equal(await fetchWithWakeRetry('/api/club',undefined,{fetcher:async()=>{calls++;return conflict},wait:async()=>{}}),conflict);assert.equal(calls,1);
 calls=0;
 await assert.rejects(fetchWithWakeRetry('/api/club',undefined,{fetcher:async()=>{calls++;throw new TypeError('Load failed')},wait:async()=>{}}),/Load failed/);
 assert.equal(calls,2);
});
test('写入重试绑定发起账号：等待前或等待期间换号、退出或离开页面都不再重发',async()=>{
 const failing=()=>{let calls=0;return {fetcher:async()=>{calls++;throw new TypeError('Load failed')},get calls(){return calls}}};
 const before=failing();
 await assert.rejects(fetchWithWakeRetry('/api/club',{method:'POST'},{fetcher:before.fetcher,wait:async()=>{},canRetry:()=>false}),/Load failed/);
 assert.equal(before.calls,1);
 let sameAccount=true;const during=failing();
 await assert.rejects(fetchWithWakeRetry('/api/club',{method:'POST'},{fetcher:during.fetcher,wait:async()=>{sameAccount=false},canRetry:()=>sameAccount}),/Load failed/);
 assert.equal(during.calls,1);
 const controller=new AbortController(),aborted=failing();
 await assert.rejects(fetchWithWakeRetry('/api/club',{method:'POST',signal:controller.signal},{fetcher:aborted.fetcher,wait:async()=>{controller.abort()}}),/Load failed/);
 assert.equal(aborted.calls,1);
});
test('已取消的请求不再重试',async()=>{
 const controller=new AbortController();controller.abort();let calls=0;
 await assert.rejects(fetchWithWakeRetry('/api/club',{signal:controller.signal},{fetcher:async()=>{calls++;throw new DOMException('aborted','AbortError')},wait:async()=>{}}));
 assert.equal(calls,1);
});
test('识别各浏览器的新版本代码加载失败，其他错误不误判',()=>{
 for(const message of ['Failed to fetch dynamically imported module: https://x/assets/a.js','Importing a module script failed.','error loading dynamically imported module','Unable to preload CSS for /assets/a.css'])assert.ok(isChunkLoadError(new Error(message)));
 assert.equal(isChunkLoadError(new Error('数据已更新，请刷新后重试')),false);
 assert.equal(isChunkLoadError(null),false);
});
test('新版本自动刷新一分钟内最多一次，存储不可用时交给手动刷新',()=>{
 const storage=memory();let reloads=0;const reload=()=>{reloads++};
 assert.equal(reloadOnceForNewVersion(storage,reload,1_000_000),true);
 assert.equal(reloadOnceForNewVersion(storage,reload,1_030_000),false);
 assert.equal(reloadOnceForNewVersion(storage,reload,1_061_000),true);
 assert.equal(reloads,2);
 assert.equal(reloadOnceForNewVersion(null,reload),false);
 assert.equal(reloadOnceForNewVersion({getItem:()=>{throw new Error('blocked')},setItem:()=>{}},reload),false);
 assert.equal(reloads,2);
});

test('代码加载失败时先核对文件：真的 404 才算新版本，网络抖动和断网不整页刷新',async()=>{
 const doc={querySelectorAll:()=>[{src:'https://x/_next/static/chunks/app-A.js'},{href:'https://x/_next/static/chunks/index-B.js'},{src:'https://cdn/other.js'}]};
 assert.deepEqual(chunkUrls(new Error('Failed to fetch dynamically imported module: https://x/_next/static/chunks/lingxu-C.js'),doc),['https://x/_next/static/chunks/lingxu-C.js','https://x/_next/static/chunks/app-A.js','https://x/_next/static/chunks/index-B.js']);
 assert.deepEqual(chunkUrls(new Error('Unable to preload CSS for /_next/static/assets/a.css'),null),['/_next/static/assets/a.css']);
 assert.deepEqual(chunkUrls(new Error('Importing a module script failed.'),doc),['https://x/_next/static/chunks/app-A.js','https://x/_next/static/chunks/index-B.js']);
 const asked:string[]=[];
 assert.equal(await versionReplaced(['a.js','b.js'],async(url,init)=>{asked.push(url+' '+init?.method);return res(url==='b.js'?404:200)}),true);
 assert.deepEqual(asked,['a.js HEAD','b.js HEAD']);
 assert.equal(await versionReplaced(['a.js'],async()=>res(200)),false,'文件还在：只是网络抖动');
 assert.equal(await versionReplaced(['a.js'],async()=>{throw new TypeError('Load failed')}),false,'断网：不算新版本');
 assert.equal(await versionReplaced([],async()=>res(200)),true,'没有可核对的文件时沿用原来的做法');
 let reloads=0;const storage=memory(),error=new Error('Importing a module script failed.');
 assert.equal(await reloadIfNewVersion(error,storage,()=>reloads++,{doc,fetcher:async()=>res(200)}),false);
 assert.equal(reloads,0);
 assert.equal(await reloadIfNewVersion(error,storage,()=>reloads++,{doc,fetcher:async()=>res(404)}),true);
 assert.equal(await reloadIfNewVersion(error,storage,()=>reloads++,{doc,fetcher:async()=>res(404)}),true);
 assert.equal(reloads,1,'一分钟内最多自动刷新一次');
});

const res=(status:number,headers:Record<string,string>={})=>new Response(status===304?null:'{}',{status,headers});
const noWait=async()=>{};
test('后台读取：网络失败、502/503/504、429 先安静重试两次，随后成功',async()=>{
 for(const status of [429,502,503,504]){
  const queue:(Response|Error)[]=[new TypeError('Load failed'),res(status)];const good=res(200);queue.push(good);let calls=0;
  const got=await fetchReadWithRetry('/api/club',undefined,{fetcher:async()=>{calls++;const item=queue.shift()!;if(item instanceof Error)throw item;return item},wait:noWait,random:()=>0.5});
  assert.equal(got,good);assert.equal(calls,3);
 }
});
test('后台读取：重试用尽后返回最后的错误响应或抛出网络错误；普通 4xx 与 304 不重试',async()=>{
 let calls=0;const last=res(503);
 assert.equal(await fetchReadWithRetry('/api/club',undefined,{fetcher:async()=>{calls++;return calls<3?res(503):last},wait:noWait}),last);assert.equal(calls,3);
 calls=0;await assert.rejects(fetchReadWithRetry('/api/club',undefined,{fetcher:async()=>{calls++;throw new TypeError('Load failed')},wait:noWait}),/Load failed/);assert.equal(calls,3);
 for(const status of [200,304,401,403,404,500]){calls=0;const r=res(status);assert.equal(await fetchReadWithRetry('/api/club',undefined,{fetcher:async()=>{calls++;return r},wait:noWait}),r);assert.equal(calls,1,String(status))}
});
test('后台读取：退避带抖动并遵守 Retry-After（有上限）',async()=>{
 const waits:number[]=[];let calls=0;
 await fetchReadWithRetry('/api/club',undefined,{fetcher:async()=>++calls<3?res(503):res(200),wait:async(ms)=>{waits.push(ms)},random:()=>0.5});
 assert.deepEqual(waits,[500,1000]);
 waits.length=0;calls=0;
 await fetchReadWithRetry('/api/club',undefined,{fetcher:async()=>++calls<3?res(429,{'Retry-After':calls===1?'2':'600'}):res(200),wait:async(ms)=>{waits.push(ms)},random:()=>0});
 assert.deepEqual(waits,[2000,5000]);
 waits.length=0;calls=0;
 await fetchReadWithRetry('/api/club',undefined,{fetcher:async()=>++calls<2?res(503,{'Retry-After':'abc'}):res(200),wait:async(ms)=>{waits.push(ms)},random:()=>0.5});
 assert.deepEqual(waits,[500]);
 assert.equal(retryAfterDelay(res(503,{'Retry-After':new Date(10_000).toUTCString()}),60000,4000),6000);
});
test('后台读取：超时中止挂起的请求并重试，仍保留调用方的取消信号',async()=>{
 let calls=0;const hang=(_u:string,init?:RequestInit)=>new Promise<Response>((_,reject)=>{const stop=()=>reject(new DOMException('aborted','AbortError'));if(init!.signal!.aborted)stop();else init!.signal!.addEventListener('abort',stop)});
 const ok=res(200);
 assert.equal(await fetchReadWithRetry('/api/club',undefined,{timeout:10,fetcher:(u,i)=>++calls<2?hang(u,i):Promise.resolve(ok),wait:noWait}),ok);assert.equal(calls,2);
 calls=0;await assert.rejects(fetchReadWithRetry('/api/club',undefined,{timeout:5,fetcher:(u,i)=>{calls++;return hang(u,i)},wait:noWait}),/请求超时/);assert.equal(calls,3);
 const controller=new AbortController();calls=0;
 const pending=fetchReadWithRetry('/api/club',{signal:controller.signal},{timeout:1000,fetcher:(u,i)=>{calls++;return hang(u,i)},wait:noWait});
 controller.abort();await assert.rejects(pending,/aborted/);assert.equal(calls,1,'调用方取消后不再重试');
 calls=0;assert.ok(controller.signal.aborted);await assert.rejects(fetchReadWithRetry('/api/club',{signal:controller.signal},{fetcher:(u,i)=>{calls++;return hang(u,i)},wait:noWait}));assert.equal(calls,1);
});
test('后台读取：每次请求带自己的超时信号，写入请求不走读取重试',async()=>{
 const signals:(AbortSignal|null|undefined)[]=[];
 await fetchReadWithRetry('/api/club',{cache:'no-store'},{fetcher:async(_u,i)=>{signals.push(i?.signal);assert.equal(i?.cache,'no-store');return res(200)}});
 assert.ok(signals[0]&&!signals[0].aborted);
 let calls=0;
 assert.equal((await fetchReadWithRetry('/api/club',{method:'POST'},{fetcher:async()=>{calls++;return res(503)},wait:noWait})).status,503);assert.equal(calls,1,'POST 的 503 不重试');
 calls=0;await assert.rejects(fetchReadWithRetry('/api/club',{method:'POST'},{fetcher:async()=>{calls++;throw new TypeError('Load failed')},wait:noWait,}),/Load failed/);assert.equal(calls,2,'POST 仍只有原来的唤醒重试一次');
});
