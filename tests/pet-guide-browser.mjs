// Optional local smoke: CHROMIUM=/path/to/chromium node tests/pet-guide-browser.mjs
// Mounts the real PetHome and styles with a fictional, empty backpack. No game backend.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {build} from 'esbuild';

const working=await mkdtemp(join(tmpdir(),'yulin-pet-guide-'));
const profile=join(working,'profile'),outdir=join(working,'site');
const path='/guides/pet-beginner-v56.md';
let browser,ws,network=0,modelNetwork=0;
const modelPath="/models/star-deer-v1.html";
const guide=await readFile(resolve('public'+path));
await build({entryPoints:{app:'tests/fixtures/pet-guide-browser.tsx'},outdir,bundle:true,platform:'browser',format:'esm',splitting:true,jsx:'automatic',
 plugins:[{name:'static-css-urls',setup(b){b.onResolve({filter:/^\//},a=>a.kind==='url-token'?{path:a.path,external:true}:null)}}]});
const files=await readdir(outdir);
const css=files.filter(f=>f.endsWith('.css')).map(f=>'<link rel="stylesheet" href="/bundle/'+f+'">').join('');
const html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+css+
 '<style>*{box-sizing:border-box}body{margin:0;color:#242324;--card:white;--border:#ccc;--muted-foreground:#555}main{max-width:760px;margin:auto;padding:12px}</style><div id="root"></div><script type="module" src="/bundle/app.js"></script>';
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname===modelPath){modelNetwork++;res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});res.end(await readFile(resolve('public'+modelPath)));return}
 if(url.pathname===path){network++;res.writeHead(200,{'content-type':'text/plain; charset=utf-8','cache-control':'no-store'});res.end(guide);return}
 if(url.pathname.startsWith('/bundle/')&&files.includes(url.pathname.slice(8))){
  const file=url.pathname.slice(8);res.writeHead(200,{'content-type':file.endsWith('.css')?'text/css':'text/javascript'});res.end(await readFile(join(outdir,file)));return;
 }
 if(url.pathname==='/'){res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(html);return}
 res.writeHead(204);res.end();
});
try{
 server.listen(0,'127.0.0.1');await once(server,'listening');
 browser=spawn(process.env.CHROMIUM??'/usr/bin/chromium',['--headless=new','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox','--disable-dev-shm-usage','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
 let port;
 for(let i=0;i<100&&!port;i++){try{port=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]}catch{await delay(60)}}
 assert.ok(port,'Chromium exposes DevTools');
 const target=(await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(x=>x.type==='page');
 ws=new WebSocket(target.webSocketDebuggerUrl);
 await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});
 const ops=new Map();let id=0;
 ws.addEventListener('message',e=>{
  const parsed=JSON.parse(e.data),p=ops.get(parsed.id);
  if(!p)return;
  ops.delete(parsed.id);
  if(parsed.error)p.reject(parsed.error);
  else p.done(parsed.result);
 });
 const send=(method,params={})=>new Promise((done,reject)=>{ops.set(++id,{done,reject});ws.send(JSON.stringify({id,method,params}))});
 const js=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});assert.ok(!r.exceptionDetails,r.exceptionDetails?.exception?.description??expression);return r.result.value};
 const wait=async expression=>{for(let i=0;i<100;i++){if(await js(expression))return;await delay(40)}assert.fail(expression)};
 const click=label=>js('Array.from(document.querySelectorAll("button")).find(x=>!x.closest("[hidden]")&&x.textContent.trim()==='+JSON.stringify(label)+').click()');
 for(const width of [320,390]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:820,deviceScaleFactor:1,mobile:true});
  await send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port});
  const before=network;
  await wait('document.querySelector(".pet-guide-entry") && document.body.textContent.includes("孵化巢空着")');
  assert.equal(await js('innerWidth'),width);assert.equal(network,before,'initial render does not fetch tutorial');
  await click('图鉴');
  await wait('!!document.querySelector(".pet-book-pages")');
  const modelBefore=modelNetwork;
  await click('模型鉴赏');
  assert.equal(modelNetwork,modelBefore);
  assert.equal(await js('document.querySelector(".pet-model-gallery iframe")'),null);
  await click('打开模型');
  await wait('performance.getEntriesByType("resource").some(x=>x.name.endsWith("star-deer-v1.html?pose=Pose"))');
  assert.equal(modelNetwork,modelBefore+1);
  assert.equal(await js('document.querySelector(".pet-model-gallery iframe").getAttribute("sandbox")'),'allow-scripts');
  // Evaluate the rendering frame through CDP, not site JavaScript (opaque sandbox origin).
  const frames=(await send('Page.getFrameTree')).frameTree.childFrames??[];
  const modelFrame=frames.find(f=>f.frame.url.endsWith('star-deer-v1.html?pose=Pose'));
  assert.ok(modelFrame);
  const {executionContextId}=await send('Page.createIsolatedWorld',{frameId:modelFrame.frame.id,worldName:'gallery-test'});
  const modelEval=async expression=>(await send('Runtime.evaluate',{expression,contextId:executionContextId,returnByValue:true})).result.value;
  for(let i=0;i<100&&!(await modelEval('document.querySelector("#frame")?.dataset.ready==="true"'));i++)await delay(60);
  assert.ok(await modelEval('document.querySelector("#frame").dataset.ready==="true"'));
  assert.ok(await modelEval('document.querySelector("[data-pose=Pose]").getAttribute("aria-pressed")==="true"'));
  assert.ok(await modelEval('document.querySelector("#poses").getBoundingClientRect().right<=innerWidth'));
  assert.equal(await js('document.documentElement.scrollWidth'),width);
  await click('收藏图鉴');
  await wait('!document.querySelector(".pet-model-gallery iframe")');
  await click('灵宠新手教程');
  await wait('document.querySelector(".pet-guide-article h3")?.textContent.includes("10 分钟")');
  assert.equal(network,before+1);
  assert.equal(await js('document.activeElement?.id'),'pet-guide-title');
  assert.equal(await js('document.documentElement.scrollWidth'),width,'no page-level horizontal overflow');
  assert.ok(await js('document.querySelector(".pet-guide-table").scrollWidth>document.querySelector(".pet-guide-table").clientWidth'),'table scrolls inside its own visible region');
  await click('下一章');
  await wait('document.querySelector(".pet-guide-article h3")?.textContent.includes("第一天与首周")');
  assert.equal(await js('document.activeElement?.tagName'),'H3');
  await js('(()=>{const s=document.querySelector(".pet-guide-nav select");s.selectedIndex=[...s.options].findIndex(x=>x.textContent.includes("气血、守家"));s.dispatchEvent(new Event("change",{bubbles:true}));})()');
  await wait('document.querySelector(".pet-guide-article")?.textContent.includes("胜利羽币时段")');
  assert.ok(await js('!document.querySelector(".pet-guide-article").textContent.includes("1500")'));
  assert.equal(await js('document.documentElement.scrollWidth'),width);
  await click('返回灵宠园');
  await wait('!document.querySelector(".pet-guide-panel")');
  assert.equal(await js('document.querySelector("[role=tab][aria-selected=true]").textContent'),'图鉴');
  assert.equal(await js('document.activeElement?.textContent'),'灵宠新手教程');
  console.log('PASS actual PetHome browser at '+width+'px: lazy opening, chapters, table overflow, empty bag, return/focus');
 }
 // 真实响应式入口：界面切换只改布局，不得重挂主舞台或挤掉教程/页面切换。
 await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
 const size=(width,height)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
 const focused='document.documentElement.hasAttribute("data-pet-landscape")';
 const dock='getComputedStyle(document.querySelector(".bottom-nav")).display!=="none"';
 const picker='document.querySelector(".pet-section-picker")';
 const pageIs=name=>wait('document.querySelector(".pet-pane")?.getAttribute("aria-label")==='+JSON.stringify(name));
 const choose=value=>js('(()=>{const picker='+picker+';picker.value='+JSON.stringify(value)+';picker.dispatchEvent(new Event("change",{bubbles:true}))})()');
 await click('背包');
 await pageIs('背包');
 await js('window.originalStage=document.querySelector(".pet-stage");void 0');
 // 拒绝系统全屏或方向锁时，站内入口可以提示旋转，也可以立即取消。
 await js(`Object.defineProperty(document,"fullscreenEnabled",{value:true,configurable:true});
  document.documentElement.requestFullscreen=async()=>{throw Error("不支持全屏")};
  screen.orientation.lock=async()=>{throw Error("不支持锁定方向")};void 0`);
 await click('横屏模式');
 await wait('!!document.querySelector(".pet-guide-entry [role=status]")');
 assert.ok(await js(dock));
 await click('取消横屏');
 for(const [w,h] of [[640,360],[844,390]]){
  await js('document.querySelector(".pet-pane").style.paddingBottom="900px";document.querySelector("[role=tab][aria-selected=true]").focus();scrollTo(0,153)');
  await wait('scrollY===153');
  await js('new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))');
  await size(w,h);await wait(focused+'&&!!'+picker);
  assert.ok(await js('document.activeElement==='+picker),'旋转时保留分区选择焦点');
  assert.equal(await js(dock),false,'横屏不显示全站导航');
  assert.equal(await js('getComputedStyle(document.querySelector(".shell")).paddingBottom'),'0px');
  assert.equal(await js('document.querySelector(".pet-tabs")'),null);
  assert.equal(await js('document.documentElement.scrollWidth'),w);
  assert.ok(await js('window.originalStage && document.querySelector(".pet-stage")===window.originalStage'));
  assert.ok(await js('document.querySelector(".pet-stage").getBoundingClientRect().right<=document.querySelector(".pet-body").getBoundingClientRect().left'));
  assert.ok(await js('[...document.querySelectorAll(".pet-guide-entry>*")].every(e=>{const b=e.getBoundingClientRect();return b.width>40&&b.x>=0&&b.right<=innerWidth&&b.bottom<=innerHeight})'));
  // 斗法层覆盖时隐藏而非卸载互动舞台，交由既有的可见性检测停绘。
  await js('document.querySelector(".pet-pane").insertAdjacentHTML("beforeend","<div class=pb-replay></div>")');
  assert.ok(await js('window.originalStage.isConnected && !window.originalStage.getClientRects().length'));
  await js('document.querySelector(".pb-replay").remove()');
  assert.ok(await js('window.originalStage.getClientRects().length>0'));
  await choose('book');await pageIs('图鉴');
  await click('教程');await wait('!!document.querySelector(".pet-guide-article h3")');
  await click('返回灵宠园');await wait('!document.querySelector(".pet-guide-panel")');
  await pageIs('图鉴');assert.equal(await js('document.activeElement?.textContent'),'教程');
  await choose('pet');await pageIs('背包');
  await js('window.originalStage=document.querySelector(".pet-stage");void 0');
  if(w===640){
   await click('退出横屏');await wait('!'+focused);
   assert.ok(await js(dock));assert.equal(await js('document.activeElement?.textContent'),'横屏模式');
   await click('横屏模式');await wait(focused);
  }
  await js(picker+'.focus()');
  await size(390,844);await wait('!'+focused);
  assert.ok(await js('document.activeElement===document.querySelector("[role=tab][aria-selected=true]")'));
  assert.ok(await js(dock));
  if(w===844)assert.equal(await js('scrollY'),153,'往返旋转不累积滚动偏差');
  assert.ok(await js('document.querySelector("[role=tab][aria-selected=true]").textContent==="背包" && !'+picker));
  assert.ok(await js('document.querySelector(".pet-stage")===window.originalStage'));
  console.log('PASS '+w+'×'+h+'：横屏复用舞台、收起导航、切换分区、教程与方向切换');
 }
 await send('Emulation.setTouchEmulationEnabled',{enabled:false});
 await send('Emulation.setDeviceMetricsOverride',{width:1060,height:530,deviceScaleFactor:1,mobile:false});
 assert.ok(await js(dock+' && !'+focused),'桌面横向默认保留导航');
}finally{
 ws?.close();if(browser&&browser.exitCode===null&&browser.signalCode===null){browser.kill('SIGTERM');await once(browser,'exit').catch(()=>{})}
 server.close();await rm(working,{recursive:true,force:true,maxRetries:5});
}
