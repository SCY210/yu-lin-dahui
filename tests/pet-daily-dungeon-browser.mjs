// Optional local smoke: CHROMIUM=/path/to/chromium node tests/pet-daily-dungeon-browser.mjs
// Mounts the real PetHome with a fictional empty backpack and a controlled route fixture.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {build} from 'esbuild';

const working=await mkdtemp(join(tmpdir(),'yulin-pet-guide-'));
const profile=join(working,'profile'),outdir=join(working,'site');
const path='/api/pet-daily-dungeon';
let browser,ws,network=0,mode='failure',posts=0,active=false;
const now=Date.now();
const base={day:'2026-12-14',now,open:true,resetAt:now+86400000,windows:[{days:[1,2,3,4,5,6,7],start:'12:00',end:'14:00'}],close:now+3600000,next:now+3600000,ticket:null,last:null,won:null};
const scripted={id:'46c3cf0f-5744-46da-89a8-6dda388d41d1',day:base.day,scenario:'mist',expires:now+720000,seed:63,version:56,
 ally:{petId:'loan',name:'沧澜灵鲤',kind:'water',stage:'adult',level:12,hp:120,max:120},
 enemy:{petId:'enemy',name:'雾灯妖',kind:'fire',stage:'adult',level:9,hp:84,max:114}};

await build({entryPoints:{app:'tests/fixtures/pet-guide-browser.tsx'},outdir,bundle:true,platform:'browser',format:'esm',splitting:true,jsx:'automatic',
 plugins:[{name:'static-css-urls',setup(b){b.onResolve({filter:/^\//},a=>a.kind==='url-token'?{path:a.path,external:true}:null)}}]});
const files=await readdir(outdir);
const css=files.filter(f=>f.endsWith('.css')).map(f=>'<link rel="stylesheet" href="/bundle/'+f+'">').join('');
const html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+css+
 '<style>*{box-sizing:border-box}body{margin:0;color:#242324;--card:white;--border:#ccc;--muted-foreground:#555}main{max-width:760px;margin:auto;padding:12px}</style><div id="root"></div><script type="module" src="/bundle/app.js"></script>';
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname===path){
  network++;
  if(req.method==='POST')posts++;
  const post=req.method==='POST';
  let input;
  if(post){const parts=[];for await(const chunk of req)parts.push(chunk);input=JSON.parse(Buffer.concat(parts))}
  const fail=mode==='failure';res.writeHead(fail?503:200,{'content-type':'application/json','cache-control':'no-store'});
  if(fail){res.end(JSON.stringify({error:'模拟的临时断线'}));return}
  if(mode==='closed'){res.end(JSON.stringify({...base,open:false,close:null}));return}
  if(mode==='paused'){res.end(JSON.stringify({...base,open:false,windows:[],close:null,next:null}));return}
  if(mode==='always'){res.end(JSON.stringify({...base,windows:[{...base.windows[0],start:'00:00',end:'24:00'}],close:null,next:null}));return}
  if(input?.action==='enter'){
   assert.equal(input.scenario,'mist');active=true;res.end(JSON.stringify({...base,ticket:scripted}));return;
  }
  if(input?.action==='finish'){
   assert.equal(input.ticket,scripted.id);assert.equal(input.moves.at(-1).type,'forfeit');active=false;
   res.end(JSON.stringify({...base,last:{id:scripted.id,won:false,reward:0}}));return;
  }
  res.end(JSON.stringify(active?{...base,ticket:scripted}:base));return;
 }
 if(url.pathname.startsWith('/bundle/')&&files.includes(url.pathname.slice(8))){
  const file=url.pathname.slice(8);res.writeHead(200,{'content-type':file.endsWith('.css')?'text/css':'text/javascript'});res.end(await readFile(join(outdir,file)));return;
 }
 if(url.pathname==='/'){res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(html);return}
 res.writeHead(204);res.end();
});
try{
 server.listen(0,'127.0.0.1');await once(server,'listening');
 browser=spawn(process.env.CHROMIUM??'/usr/bin/chromium',['--headless=new','--disable-gpu','--no-sandbox','--disable-dev-shm-usage','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
 let port;
 for(let i=0;i<100&&!port;i++){try{port=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]}catch{await delay(60)}}
 assert.ok(port,'Chromium exposes DevTools');
 const target=(await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(x=>x.type==='page');
 ws=new WebSocket(target.webSocketDebuggerUrl);
 await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});
 const ops=new Map();let id=0;
 ws.addEventListener('message',e=>{const parsed=JSON.parse(e.data),p=ops.get(parsed.id);if(p){ops.delete(parsed.id);if(parsed.error)p.reject(parsed.error);else p.done(parsed.result)}});
 const send=(method,params={})=>new Promise((done,reject)=>{ops.set(++id,{done,reject});ws.send(JSON.stringify({id,method,params}))});
 const js=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});assert.ok(!r.exceptionDetails,r.exceptionDetails?.exception?.description??expression);return r.result.value};
 const wait=async expression=>{for(let i=0;i<100;i++){if(await js(expression))return;await delay(40)}assert.fail(expression)};
 const click=label=>js('Array.from(document.querySelectorAll("button")).find(x=>!x.closest("[hidden]")&&(x.getAttribute("aria-label")||x.textContent.trim())==='+JSON.stringify(label)+').click()');
 for(const width of [320,390]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:820,deviceScaleFactor:1,mobile:true});
  await send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port});

  const before=network,beforePosts=posts;
  mode='failure';active=false;
  await wait('document.querySelector(".pet-dungeon-entry") && document.body.textContent.includes("孵化巢空着")');
  assert.equal(await js('innerWidth'),width);assert.equal(network,before,'initial render does not fetch dungeon');
  await click('副本');
  await wait('!!document.querySelector("dialog[open] .pet-hub-list")');
  assert.equal(await js('document.querySelectorAll("dialog[open] [data-dungeon]").length'),4);
  assert.equal(await js('document.querySelectorAll("dialog[open] [data-dungeon]:disabled").length'),2,'没有斗法权限时不开放试炼和落羽潭');
  assert.equal(await js('document.querySelectorAll("canvas, iframe").length'),0);
  assert.equal(network,before,'副本目录不请求暮羽');
  await click('暮羽异闻');
  await wait('document.querySelector("[role=alert]")?.textContent.includes("模拟的临时断线")');
  assert.equal(posts,beforePosts);
  mode='closed';
  await click('重新读取副本');
  await wait('document.body.textContent.includes("下次开放")');
  assert.equal(await js('[...document.querySelectorAll(".pet-dungeon-choices button")].every(x=>x.disabled)'),true);
  assert.equal(await js('document.documentElement.scrollWidth'),width,'no page overflow in closed preview');
  const help='document.querySelector(".pet-dungeon .pet-playbook")';
  assert.equal(await js(help+'.open'),false);
  await js(help+'.querySelector("summary").click()');
  assert.equal(await js(help+'.open'),true);
  assert.match(await js(help+'.innerText'),/沿用原回执.*从头出招/);
  assert.equal(await js('document.documentElement.scrollWidth'),width,'no page overflow in dungeon help');
  assert.equal(posts,beforePosts,'reading the rules does not enter a dungeon');
  await js(help+'.querySelector("summary").click()');
  mode='paused';await click('刷新时段');
  await wait('document.querySelector(".pet-dungeon-state")?.textContent.includes("已暂停入场")');
  assert.equal(await js('document.querySelector(".pet-dungeon-state").textContent.includes("下次开放")'),false);
  assert.equal(await js('[...document.querySelectorAll(".pet-dungeon-choices button")].every(x=>x.disabled)'),true);
  mode='always';await click('刷新时段');
  await wait('document.querySelector(".pet-dungeon-state")?.textContent.includes("全天开放")');
  assert.equal(await js('[...document.querySelectorAll(".pet-dungeon-choices button")].every(x=>!x.disabled)'),true);
  assert.equal(posts,beforePosts);
  await click('返回副本');
  assert.equal(await js('document.activeElement?.getAttribute("aria-label")'),'暮羽异闻');
  mode='open';
  await click('暮羽异闻');
  await wait('document.body.textContent.includes("开放中")');
  const startPosts=posts;
  await click('挑战雾渡灯影');
  await wait('document.querySelector(".pet-dungeon-combat")?.textContent.includes("沧澜灵鲤")');
  await click('水幕');
  await wait('document.querySelector(".pet-dungeon-log")?.textContent.includes("水幕")');
  const beforeRotate=network;
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
  await send('Emulation.setDeviceMetricsOverride',{width:640,height:360,deviceScaleFactor:1,mobile:true});
  await wait('document.documentElement.hasAttribute("data-pet-landscape")');
  assert.equal(await js('document.querySelectorAll("dialog[open] .pet-dungeon-combat").length'),1);
  assert.ok(await js('document.querySelector(".pet-dungeon-log")?.textContent.includes("水幕")'));
  await send('Emulation.setDeviceMetricsOverride',{width,height:820,deviceScaleFactor:1,mobile:true});
  await wait('!document.documentElement.hasAttribute("data-pet-landscape")');
  assert.equal(network,beforeRotate,'旋转不重载或另开一场');
  await click('返回副本');
  await click('暮羽异闻');
  await wait('document.querySelector(".pet-dungeon-log")?.textContent.includes("水幕")');
  await send('Page.reload');
  await wait('document.querySelector(".pet-dungeon-entry") && !document.querySelector(".pet-dungeon-combat")');
  await click('副本');await click('暮羽异闻');
  await wait('document.querySelector(".pet-dungeon-log")?.textContent.includes("水幕")');
  assert.equal(posts,startPosts+1,'reopening or reloading the same tab reuses the active ticket and local moves');
  await click('放弃本场');
  await click('结算挑战');
  await wait('document.body.textContent.includes("上一场未通过")');
  assert.equal(posts,startPosts+2,'entry and settlement only; selecting moves is local');
  assert.equal(await js('document.documentElement.scrollWidth'),width,'no page overflow while playing');
  await click('返回副本');
  assert.equal(await js('document.activeElement?.getAttribute("aria-label")'),'暮羽异闻');
  await click('返回灵宠园');
  await wait('document.activeElement?.textContent==="副本" && !document.querySelector("dialog[open]")');
  console.log('PASS actual PetHome browser at '+width+'px: lazy opening, empty bag, offline retry, closed preview, open and finish, focus');
 }
}finally{
 ws?.close();if(browser&&browser.exitCode===null&&browser.signalCode===null){browser.kill('SIGTERM');await once(browser,'exit').catch(()=>{})}
 server.close();await rm(working,{recursive:true,force:true,maxRetries:5});
}
