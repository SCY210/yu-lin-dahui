// 本地可选回归。只监听 127.0.0.1，假角色，不访问任何服务器。
// CHROMIUM=... PLAYWRIGHT_MODULE=... WORLD_BASE=... node tests/pet-world-jiuying-browser.mjs
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {gunzipSync,gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {followModel} from '../public/lingchong/pets/world-jiuying-unpack-v1.js';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const sourceRepo=resolve(process.env.YULIN_REPO||'.'), assetDir=resolve(sourceRepo,'public/lingchong');
const moduleRoot=resolve(process.env.WORLD_MAP_REPO||sourceRepo);
const {zones,sites,plotSpots,marks,decos,forageOf,mapSize}=await import(resolve(moduleRoot,'lib/domain/pet-world.ts'));
const csp=readFileSync(resolve(sourceRepo,'lib/security-headers.ts'),'utf8').match(/'Content-Security-Policy',value:"([^"]+)"/)[1];
const state={type:'pw:state',now:Date.UTC(2026,11,16,12),zones:['mist','cave'],marks:[],plots:Array(6).fill(null),deco:[],
  forage:forageOf('2026-12-16','qa').map(f=>({...f,taken:false})),pet:{id:'qa-a',name:'九婴随行校验',kind:'jiuying',stage:'ascend'}};
const sceneMap={w:mapSize.w,h:mapSize.h,zones,sites,plots:plotSpots,marks:marks.map(({id,name,zone,x,y,shape})=>({id,name,zone,x,y,shape})),decos};
const worldFile='/world.html', gz='/models/'+followModel.source+'.gz', raw='/models/'+followModel.source,
  packed='/models/'+followModel.packed, worker='/pets/world-jiuying-unpack-v1.js', adult='/models/jiuying-adult-regalia1-lite.glb.gz';
const packedBytes=readFileSync('public/lingchong'+packed), original=readFileSync(assetDir+raw), originalGz=readFileSync(assetDir+gz);
assert.equal(createHash('sha256').update(original).digest('hex'), followModel.sha256);
const corrupt=gunzipSync(packedBytes);corrupt[corrupt.length-1]^=1;const corruptGz=gzipSync(corrupt);
const baseFile=resolve(process.env.WORLD_BASE||'world-base.html');
const variants=[...['public/lingchong/world.html',baseFile].map(f=>readFileSync(f,'utf8').replace(
  'const kick = LingMotion.loop(canvas, (t, elapsed) => {', 'const kick = () => {}; const drawQA = (t, elapsed) => {').replace(
  '}, () => !hidden && (!paused || !panelDrawn));','};').replace("toParent({ type: 'pw:ready' });",
  "window.qa={scene,renderer,me,camAt,drawQA,pet:()=>pet,liveId:()=>petThing.id,retry:retryAfter}; toParent({ type:'pw:ready' });"))];
assert.ok(variants.every(s=>s.includes('const drawQA')&&s.includes('window.qa=')));
let mode='baseline', allRequests=[];
const body='<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0}iframe{display:block;width:100vw;height:100dvh;border:0}</style><iframe src="/lingchong/world.html"></iframe>';
const srv=createServer((req,res)=>{
  const path=new URL(req.url,'http://127.0.0.1').pathname;
  const entry={path,status:0,bytes:0};allRequests.push(entry);
  res.setHeader('content-security-policy',csp+(mode==='blocked'?"; worker-src 'none'":''));
  res.setHeader('x-content-type-options','nosniff');
  const staticFile=(data,type,status=200,cache)=>{entry.status=status;entry.bytes=Buffer.byteLength(data);if(cache)res.setHeader('cache-control',cache);
    res.writeHead(status,{'content-type':type,'content-length':entry.bytes});res.end(data);};
  if (path==='/') return staticFile(body,'text/html; charset=utf-8');
  if (path==='/favicon.ico') {entry.status=204;res.writeHead(204);res.end();return;}
  if (!path.startsWith('/lingchong/')) return staticFile('not allowed','text/plain',404);
  const local=path.slice('/lingchong'.length);
  if (local===worldFile) return staticFile(variants[mode==='baseline'?1:0],'text/html; charset=utf-8',200,'no-cache');
  const ttl=local.startsWith('/models/')||local.startsWith('/pets/')?'public, max-age=3600, stale-while-revalidate=604800':'public, max-age=604800';
  if (local===worker) return staticFile(readFileSync('public/lingchong'+worker),'application/javascript',200,ttl);
  if (local===packed) {
    if (mode==='gone' || mode==='raw' || mode==='negative') return staticFile('not in rollout','text/plain',404);
    if (mode==='hang') { req.on('close',()=>{entry.closed=true;}); return; }
    if (mode==='encoded') res.setHeader('content-encoding','gzip');
    if (mode==='corrupt') return staticFile(corruptGz,'application/gzip',200,ttl);
    if (mode==='race') {setTimeout(()=>{if(!res.destroyed)staticFile(packedBytes,'application/gzip',200,ttl);},600);return;}
    return staticFile(packedBytes,'application/gzip',200,ttl);
  }
  if (local===gz && (mode==='raw'||mode==='negative')) return staticFile('old gzip unavailable','text/plain',503);
  if (local===raw && mode==='negative') return staticFile('old GLB unavailable','text/plain',404);
  const f=assetDir+local;
  if (!/^\/(?:[a-z0-9._-]+|(?:pets|vendor|models)\/[a-z0-9._-]+)$/i.test(local)||!existsSync(f)) return staticFile('missing','text/plain',404);
  return staticFile(readFileSync(f),f.endsWith('.js')?'application/javascript':f.endsWith('.gz')?'application/gzip':'model/gltf-binary',200,ttl);
});
srv.listen(0,'127.0.0.1');await once(srv,'listening');
const origin='http://127.0.0.1:'+srv.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader',
  '--use-gl=angle','--use-angle=swiftshader','--renderer-process-limit=1','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--num-raster-threads=1','--no-sandbox']});
const report={browser:browser.version()};
const counts=(entries)=>{
  const count=path=>entries.filter(e=>e.path==='/lingchong'+path).length;
  return {packed:count(packed),gzip:count(gz),plain:count(raw),worker:count(worker),adult:count(adult),requests:entries.length,
    modelBytes:entries.filter(e=>e.path.includes('/models/')&&e.status===200).reduce((a,e)=>a+e.bytes,0),
    wireBytes:entries.filter(e=>e.status===200).reduce((a,e)=>a+e.bytes,0),api:entries.filter(e=>e.path.startsWith('/api/')).length};
};
const setup=async (ctx,type,device)=>{
  const page=await ctx.newPage(),errors=[],outside=[];
  page.on('pageerror',e=>errors.push(String(e)));ctx.on('request',req=>{if(!req.url().startsWith(origin+'/'))outside.push(req.url());});
  if (device.slow) {
    const cdp=await ctx.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  }
  await page.addInitScript(({type})=>{
    let seed=1;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    Date.now=()=>Date.UTC(2026,11,16,12);
    localStorage.setItem('yulin-world-fog-1:qa',btoa('\xff'.repeat(320)));
    window.workers={started:0,closed:0,bytes:[],time:[]};
    const Base=window.Worker;
    if(type==='unsupported') {window.Worker=undefined;return;}
    if(type==='hang'){
      const native=window.setTimeout;
      window.setTimeout=function(fn,ms,...a){return native(fn,ms===25000?1250:ms,...a);};
    }
    window.Worker=class extends Base {
      constructor(...a){
        super(...a);
        if(String(a[0]).includes('world-jiuying-unpack')) {
          this.watched=true;this.started=performance.now();window.workers.started++;
          this.addEventListener('message',({data})=>{window.workers.bytes.push(data?.byteLength||0);window.workers.time.push(performance.now()-this.started);});
        }
      }
      terminate(){if(this.watched)window.workers.closed++;return super.terminate();}
    };
  },{type});
  return {page,errors,outside};
};
const mount=async page=>{
  await page.goto(origin+'/');
  const f=page.frames().find(frame=>frame.url().endsWith(worldFile));
  assert(f,'no world frame');
  assert(await f.evaluate(()=>!!window.qa),'world did not boot');
  await page.evaluate(map=>document.querySelector('iframe').contentWindow.postMessage({type:'pw:init',actor:'qa',map},location.origin),sceneMap);
  return f;
};
const send=async (page,p=state.pet)=>page.evaluate(data=>document.querySelector('iframe').contentWindow.postMessage(data,location.origin),{...state,pet:p});
const ready=async (frame,id)=>frame.waitForFunction(id=>window.qa.liveId()===id && !!window.qa.pet(),id,{timeout:15000});
const metrics=async (f,visual)=>f.evaluate(async visual=>{
  const {scene,renderer,me,camAt,pet,drawQA}=window.qa;
  const p=pet(), mesh=[], skeletons=new Set(), sha=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('');
  p.B.g.traverse(m=>{if(m.isSkinnedMesh){skeletons.add(m.skeleton.bones.length);mesh.push({m,name:m.name,mat:m.material.name,vertices:m.geometry.attributes.position.count,triangles:m.geometry.index.count/3});}});
  const model=await Promise.all(mesh.map(async({m,...d})=>({...d,position:await sha(m.geometry.attributes.position.array),idx:await sha(m.geometry.index.array)})));
  const out={model,bones:[...skeletons],triangles:mesh.reduce((n,m)=>n+m.triangles,0),workers:window.workers,shape:window.LingMotion.mobile,frames:[]};
  if(!visual)return out;
  const gl=renderer.getContext();
  for(const [x,z,t,hop] of [[32,21.6,.33,false],[14,23,.71,true],[53,7,1.52,false]]){
    me.root.position.set(x,0,z);camAt.set(x,0,z);p.root.position.set(x-.9,0,z+1.1);p.hopT=hop?t-.3:-9;
    drawQA(t,1/30);
    const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,r=new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,r);
    if (gl.getError()!==gl.NO_ERROR || !r.some(v=>v)) throw Error('missing frame');
    out.frames.push({sha:await sha(r),draws:renderer.info.render.calls,triangles:renderer.info.render.triangles});
  }
  return out;
}, visual);
const mobile={width:844,height:390,mobile:true,dpr:1.25};
const desktop={width:960,height:540,mobile:false,dpr:1};
async function run(type,d,{visual=false,warm=false,p=state.pet}={}) {
  mode=type;allRequests=[];
  const ctx=await browser.newContext({viewport:{width:d.width,height:d.height},hasTouch:d.mobile,isMobile:d.mobile,deviceScaleFactor:d.dpr,serviceWorkers:'block'});
  try {
    const {page,errors,outside}=await setup(ctx,type,d);
    let frame=await mount(page);
    const t=performance.now();await send(page,p);
    if(type==='race'){
      await Promise.race([page.waitForFunction(()=>window.frames[0].workers.started>0,null,{timeout:3000}),delay(3000).then(()=>{throw Error('race did not start worker')})]);
      await send(page,{...p,id:'qa-b',stage:'adult'});
      await send(page,{...p,id:'qa-c'});
      p={...p,id:'qa-c'};
    }
    const beforeReady=performance.now();
    let loadedMs, scene;
    if(type==='negative'){
      await frame.waitForFunction(()=>qa.retry.has('jiuying'),null,{timeout:12000});
      for(let i=0;i<3;i++){
        await send(page,null);
        // 不等五秒真实消息冷却，直接验证即使越过冷却也不再发下载。
        await frame.evaluate(()=>qa.retry.delete('jiuying'));
        await send(page,{...p,id:'qa-fail-'+i});
        await frame.waitForFunction(()=>qa.retry.has('jiuying'),null,{timeout:5000});
      }
      scene={negative:true,workers:await frame.evaluate(()=>window.workers)};
    }else{
      await ready(frame,p.id);
      loadedMs=Math.round(performance.now()-beforeReady);
      scene=await metrics(frame,visual);
    }
    const first=counts(allRequests);
    assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);assert.equal(first.api,0);
    const result={first,scene,loadedMs,suiteMs:Math.round(performance.now()-t)};
    if(warm){
      let mark=allRequests.length;
      await send(page,null);
      await frame.waitForFunction(()=>!qa.pet());
      await send(page,{...p,id:'qa-warm'});await ready(frame,'qa-warm');
      result.samePage=counts(allRequests.slice(mark));
      result.samePageWorkers=await frame.evaluate(()=>window.workers);
      assert.equal(result.samePage.packed+result.samePage.gzip+result.samePage.plain+result.samePage.worker,0);
      assert.equal(result.samePageWorkers.started,scene.workers.started);
      result.freshFrameSameContext=[];
      for(let i=0;i<2;i++){
        mark=allRequests.length;
        frame=await mount(page);await send(page,p);await ready(frame,p.id);
        const sent=counts(allRequests.slice(mark)), workers=await frame.evaluate(()=>window.workers);
        assert.equal(sent.packed+sent.gzip+sent.plain+sent.worker,0);
        const expected=type==='good'?1:0; // 同页复用模型；重开 iframe 时 Worker 重新实例化，但文件走 HTTP 缓存。
        assert.equal(workers.started,expected); assert.equal(workers.closed,expected);
        result.freshFrameSameContext.push({sent,workers});
      }
    }
    return result;
  } finally {await ctx.close();}
}
function check(r,expected) {for(const [k,v] of Object.entries(expected))assert.equal(r.first[k],v,k);}
const print=(name,r)=>console.log(name,JSON.stringify({...r,scene:{triangles:r.scene.triangles,bones:r.scene.bones,negative:r.scene.negative,frames:r.scene.frames?.map(f=>f.sha.slice(0,8)),worker:r.scene.workers}}));
try {
  for(const [name,d] of [['touch',mobile],['desktop',desktop]]){
    const base=await run('baseline',d,{visual:true,warm:true});print(name+' baseline',base);
    const good=await run('good',d,{visual:true,warm:true});print(name+' good',good);
    assert.deepEqual(base.scene.frames,good.scene.frames,name+' exact pixels');
    assert.deepEqual(base.scene.model,good.scene.model,name+' exact geometry');
    assert.deepEqual(good.scene.bones,[94]);assert.equal(good.scene.triangles,132662);
    check(base,{packed:0,worker:0,gzip:1,plain:0});check(good,{packed:1,worker:1,gzip:0,plain:0});
    assert.deepEqual(good.scene.workers.bytes,[4020516]);assert.equal(good.scene.workers.closed,1);
    report[name]={base,good};
  }
  for(const [name,expected] of [
    ['encoded',{packed:1,worker:1,gzip:0,plain:0}], ['gone',{packed:1,worker:1,gzip:1,plain:0}], ['corrupt',{packed:1,worker:1,gzip:1,plain:0}],
    ['unsupported',{packed:0,worker:0,gzip:1,plain:0}],['blocked',{packed:0,worker:0,gzip:1,plain:0}],
    ['hang',{packed:1,worker:1,gzip:1,plain:0}],['raw',{packed:1,worker:1,gzip:1,plain:1}], ['negative',{packed:1,worker:1,gzip:1,plain:1}],
    ['race',{packed:1,worker:1,gzip:0,plain:0}],['adult',{packed:0,worker:0,gzip:0,plain:0,adult:1}]
  ]){
    const r=await run(name,mobile,name==='adult'?{p:{...state.pet,stage:'adult'}}:name==='gone'?{warm:true}:{});
    print(name,r);check(r,expected);report[name]=r;
    if(!['adult','negative'].includes(name)){assert.deepEqual(r.scene.bones,[94]);assert.deepEqual(r.scene.model,report.touch.base.scene.model);}
    if(name==='hang'){assert.equal(r.scene.workers.closed,1);assert.equal(allRequests.find(e=>e.path.endsWith(packed)).closed,true);}
  }
  const slowBase=await run('baseline',{...mobile,slow:true});print('slow baseline 4x main-thread CPU',slowBase);
  const slow=await run('good',{...mobile,slow:true});print('slow candidate 4x main-thread CPU',slow);check(slow,{packed:1,worker:1,gzip:0,plain:0});
  assert.deepEqual(slow.scene.model,slowBase.scene.model);
  report.slow={base:slowBase,good:slow};
  if(process.env.QA_REPORT) await import('node:fs').then(fs=>fs.writeFileSync(process.env.QA_REPORT,JSON.stringify(report,null,2)));
  console.log('PASS 九婴随行 HTTP 缓存、真实 WebGL、兼容及回退');
} finally {await browser.close();srv.closeAllConnections();await new Promise(r=>srv.close(r));}
