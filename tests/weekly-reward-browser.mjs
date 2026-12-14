// Optional local smoke: CHROMIUM=/path/to/chromium node tests/weekly-reward-browser.mjs
// Mounts the real battle section, its owner form and blank member fixture. No production backend.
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

const working=await mkdtemp(join(tmpdir(),'yulin-weekly-reward-'));
const profile=join(working,'profile'),outdir=join(working,'site');
let browser,ws;
await build({entryPoints:{app:'tests/fixtures/weekly-reward-browser.tsx'},alias:{'@':resolve('.')},outdir,bundle:true,platform:'browser',format:'esm',splitting:true,jsx:'automatic',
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
 const submit=()=>js('document.querySelector("form").requestSubmit()');
 for(const width of [320,390]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:820,deviceScaleFactor:1,mobile:true});
  await send('Page.navigate',{url:turf});
  await click('宗主工具',true);
  await click('山海试炼奖励');
  await wait('document.querySelector("form input[type=number]")?.value==="500"');
  assert.equal(await js('document.documentElement.scrollWidth'),width);
  await js('(()=>{const e=document.querySelector("form input[type=number]");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,"0");e.dispatchEvent(new Event("input",{bubbles:true}));})()');
  await submit();await wait('!document.querySelector("form")');
  await click('副本');await click('每周山海试炼',true);
  await wait('document.querySelector("dialog[open]")?.textContent.includes("无灵兽币奖励")');
  assert.equal(await js('document.documentElement.scrollWidth'),width);
  await send('Page.navigate',{url:turf+'/?member=1'});
  await click('副本');await click('每周山海试炼',true);
  await wait('document.querySelector("dialog[open]")?.textContent.includes("500 灵兽币")');
  assert.equal(await js('document.body?.textContent.includes("宗主工具")'),false);
  console.log('PASS '+width+'px 山海试炼：真实宗主工具、500默认、保存0以及普通球友入口');
 }
}finally{
 ws?.close();if(browser&&browser.exitCode===null&&browser.signalCode===null){browser.kill('SIGTERM');await once(browser,'exit').catch(()=>{})}
 server.close();await rm(working,{recursive:true,force:true,maxRetries:5});
}
