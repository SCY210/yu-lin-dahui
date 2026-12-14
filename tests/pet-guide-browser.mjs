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
let browser,ws,network=0;
const guide=await readFile(resolve('public'+path));
await build({entryPoints:{app:'tests/fixtures/pet-guide-browser.tsx'},outdir,bundle:true,platform:'browser',format:'esm',splitting:true,jsx:'automatic',
 plugins:[{name:'static-css-urls',setup(b){b.onResolve({filter:/^\//},a=>a.kind==='url-token'?{path:a.path,external:true}:null)}}]});
const files=await readdir(outdir);
const css=files.filter(f=>f.endsWith('.css')).map(f=>'<link rel="stylesheet" href="/bundle/'+f+'">').join('');
const html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+css+
 '<style>*{box-sizing:border-box}body{margin:0;color:#242324;--card:white;--border:#ccc;--muted-foreground:#555}main{max-width:760px;margin:auto;padding:12px}</style><div id="root"></div><script type="module" src="/bundle/app.js"></script>';
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname===path){network++;res.writeHead(200,{'content-type':'text/plain; charset=utf-8','cache-control':'no-store'});res.end(guide);return}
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
  await wait('document.querySelector(".pet-guide-article")?.textContent.includes("1500")');
  assert.equal(await js('document.documentElement.scrollWidth'),width);
  await click('返回灵宠园');
  await wait('!document.querySelector(".pet-guide-panel")');
  assert.equal(await js('document.querySelector("[role=tab][aria-selected=true]").textContent'),'图鉴');
  assert.equal(await js('document.activeElement?.textContent'),'灵宠新手教程');
  console.log('PASS actual PetHome browser at '+width+'px: lazy opening, chapters, table overflow, empty bag, return/focus');
 }
}finally{
 ws?.close();if(browser&&browser.exitCode===null&&browser.signalCode===null){browser.kill('SIGTERM');await once(browser,'exit').catch(()=>{})}
 server.close();await rm(working,{recursive:true,force:true,maxRetries:5});
}
