// Optional local smoke: CHROMIUM=/path/to/chromium node tests/random-packet-browser.mjs
// Mounts the real treasure shop and owner form with a fictional group. No production backend.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {build} from 'esbuild';
import postcss from 'postcss';
import tailwind from '@tailwindcss/postcss';

const working=await mkdtemp(join(tmpdir(),'yulin-random-packet-'));
const profile=join(working,'profile'),outdir=join(working,'site');
let browser,ws;
await build({entryPoints:{app:'tests/fixtures/random-packet-browser.tsx'},alias:{'@':resolve('.')},outdir,bundle:true,platform:'browser',format:'esm',splitting:true,jsx:'automatic',
 plugins:[{name:'test-browser-deps',setup(b){
 b.onResolve({filter:/^\//},a=>a.kind==='url-token'?{path:a.path,external:true}:null);
 b.onResolve({filter:/^(tailwindcss|tw-animate-css)$/},a=>({path:a.path,namespace:'browser-fixture'}));
 b.onResolve({filter:/^node:crypto$/},a=>({path:a.path,namespace:'browser-fixture'}));
 b.onLoad({filter:/.*/,namespace:'browser-fixture'},a=>a.path==='node:crypto'?{loader:'js',contents:'export const createHash=()=>{throw Error("Server-only digest in browser fixture")};'}:{loader:'css',contents:''});
}}]});
const globalCss=resolve('app/globals.css');
const rendered=await postcss([tailwind()]).process(await readFile(globalCss,'utf8'),{from:globalCss});
await writeFile(join(outdir,'globals.css'),rendered.css);
const files=await readdir(outdir);
const css=files.filter(f=>f.endsWith('.css')).map(f=>'<link rel="stylesheet" href="/bundle/'+f+'">').join('');
const html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+css+
 '<style>*{box-sizing:border-box}body{margin:0;color:#242324;--card:white;--border:#ccc;--muted-foreground:#555}main{max-width:760px;margin:auto;padding:12px}</style><div id="root"></div><script type="module" src="/bundle/app.js"></script>';
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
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
 const wait=async expression=>{for(let i=0;i<100;i++){if(await js('Boolean('+expression+')'))return;await delay(40)}assert.fail(expression)};
 const matching=(label,prefix=false)=>'Array.from(document.querySelectorAll("button,summary")).find(x=>!x.closest("[hidden]")&&'+(prefix?'x.textContent.trim().startsWith('+JSON.stringify(label)+')':'x.textContent.trim()==='+JSON.stringify(label))+')';
 const click=async(label,prefix=false)=>{const find=matching(label,prefix);await wait(find+'!=null');await js(find+'.click()')};
 const turf='http://127.0.0.1:'+server.address().port;
 const choose=value=>js('(()=>{const s=document.querySelector("select[aria-label=发放方式]");Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value").set.call(s,'+JSON.stringify(value)+');s.dispatchEvent(new Event("change",{bubbles:true}));})()');
 const findField=prefix=>'Array.from(document.querySelectorAll("form label")).find(l=>l.textContent.startsWith('+JSON.stringify(prefix)+'))';
 const setField=(prefix,value)=>js('(()=>{const e='+findField(prefix)+'.querySelector("input");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,'+JSON.stringify(value)+');e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}));})()');
 const submit=()=>js('document.querySelector("form").requestSubmit()');
 for(const width of [320,390]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:820,deviceScaleFactor:1,mobile:true});
  await send('Page.navigate',{url:turf});
  await wait('document.body?.textContent.includes("羽林宝阁")');
  await click('宗主管理',true);
  await click('发红包');
  await wait('document.querySelector("select[aria-label=发放方式]")?.value==="now"');
  await choose('once');
  await wait('document.querySelector("input[type=datetime-local]")');
  await choose('random');
  await wait('document.querySelector("fieldset legend")?.textContent.includes("星期几") && document.querySelectorAll("input[type=time]").length===2');
  assert.equal(await js('document.querySelector("input[type=datetime-local]")===null'),true);
  assert.deepEqual(await js('Array.from(document.querySelectorAll("input[type=time]")).map(x=>x.value)'),['18:00','22:00']);
  assert.equal(await js('document.querySelectorAll("fieldset input:checked").length'),7);
  for(const day of ['周二','周三','周四','周五','周日'])await js('Array.from(document.querySelectorAll("fieldset label")).find(l=>l.textContent==='+JSON.stringify(day)+').querySelector("input").click()');
  await setField('当天发几个','2');
  await setField('最早发放','17:20');
  await setField('最晚时限','20:10');
  assert.equal(await js('document.documentElement.scrollWidth'),width);
  assert.equal(await js('document.querySelector("form").scrollWidth<=document.querySelector("form").clientWidth'),true);
  await submit();
  await wait('document.querySelector("[role=status]")?.textContent.includes("虚构操作已保存")');
  await click('定时发放 · 1 个待处理');
  await wait('document.body?.textContent.includes("每日随机 · 周一、周六 · 17:20–20:10 · 每天 2 个")');
  await click('暂停');
  await wait('document.querySelector("form")');
  await submit();
  await wait('document.body?.textContent.includes("暂停前待发")');
  await click('恢复');
  await wait('document.querySelector("form")');
  await submit();
  await wait('document.body?.textContent.includes("下次计划")');
  await click('取消');
  await wait('document.querySelector("form")');
  await submit();
  await wait('document.body?.textContent.includes("已取消")');
  await click('发赏赐');
  await wait('document.querySelector("select[aria-label=发放方式]")');
  assert.equal(await js('Array.from(document.querySelector("select[aria-label=发放方式]").options).some(o=>o.value==="random")'),false);
  await send('Page.navigate',{url:turf+'/?member=1'});
  await wait('document.body?.textContent.includes("羽林宝阁")');
  assert.equal(await js('document.body?.textContent.includes("宗主管理")'),false);
  console.log('PASS '+width+'px 宝阁宗主管理：随机方案、星期与时段、保存、暂停恢复取消、赏赐及普通球友不暴露入口');
 }
}finally{
 ws?.close();if(browser&&browser.exitCode===null&&browser.signalCode===null){browser.kill('SIGTERM');await once(browser,'exit').catch(()=>{})}
 server.close();await rm(working,{recursive:true,force:true,maxRetries:5});
}
