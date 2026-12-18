import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const src=resolve(process.env.A1_PUBLIC||'pet-refresh-dec18/run/public');
const pw=process.env.A1_PLAYWRIGHT||resolve('yl-mobile-check/node_modules/playwright/index.mjs');
const binary=process.env.A1_CHROMIUM||resolve('yl-mobile-check/runtime/chromium');
const {chromium}=await import(pathToFileURL(pw));
const resultDir=resolve(process.env.A1_OUT||'a1-web-dec18/results');await mkdir(resultDir,{recursive:true});
const arena=await readFile(src+'/lingchong/arena.html','utf8');
const gitsha=buf=>createHash('sha1').update('blob '+Buffer.byteLength(buf)+'\0').update(buf).digest('hex');
assert.equal(gitsha(arena),'80c3dfae8ea589a656b1521014b3a306ff48a5cd');
assert.equal(gitsha(await readFile(src+'/lingchong/motion.js')),'ddd1ea5db3743b6f118914af55bb32370d8e8a77');
const moves=[{by:0,move:'tide',hit:true,crit:true,outcomes:['hit']},{by:1,move:'jyNine',hit:true,outcomes:['hit','hit','hit']},{by:0,move:'soar',hit:true,charmSide:1,outcomes:['hit']},{by:1,move:'jyFrost',hit:true,outcomes:['hit']}];
function instrument(fps,lite){
 let s=arena;
 const sub=(a,b)=>{assert.equal(s.split(a).length,2,a);s=s.replace(a,b);};
 if(lite)sub('<script src="shanhai.js','<script data-compact="true" src="shanhai.js');
 sub("  let idle = 0;",`  let idleMs = 0;
  const bench=window.__a1={frames:[],moves:[],raf:[],first:null,canvas:null};
  const probe=t=>{if(bench.raf.length<1600){bench.raf.push(t);requestAnimationFrame(probe);}};
  requestAnimationFrame(probe);
  window.addEventListener('message', e=>{if(e.source===parent&&e.origin===location.origin&&e.data?.type==='arena:step')bench.moves.push([e.data.move,performance.now()]);});
  const gl=renderer.getContext(),dbg=gl.getExtension('WEBGL_debug_renderer_info');
  bench.renderer=dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);`);
 sub("    renderer.render(scene, camera);",`    const renderStart=performance.now();
    renderer.render(scene, camera);
    const renderEnd=performance.now(), ri=renderer.info.render;
    if(bench.first===null){bench.first=renderEnd;bench.canvas=[canvas.width,canvas.height];}
    bench.frames.push([renderStart,renderEnd-renderStart,ri.triangles,ri.calls,Boolean(busy||held||cues.length)]);`);
 sub("    idle = busy || held || cues.length ? 0 : idle + 1;\n    return idle > 30 ? (window.LingMotion.mobile ? 10 : 12) : 30;",
     `    idleMs = busy || held || cues.length ? 0 : idleMs + elapsed*1000;
    return idleMs > 1000 ? (window.LingMotion.mobile ? 10 : 12) : ${fps};`);
 return s;
}
const variants=new Map([30,60].flatMap(f=>[false,true].map(l=>[`${f}-${Number(l)}`,Buffer.from(instrument(f,l))])));
const pocket=new Map(), types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.json':'application/json','.gz':'application/gzip'};
const server=createServer(async (req,res)=>{
 try{
 const u=new URL(req.url,'http://127.0.0.1');
 if(req.method!=='GET'||(!u.pathname.startsWith('/lingchong/')&&u.pathname!=='/')){res.writeHead(404);res.end();return;}
 if(u.pathname==='/'){res.writeHead(200,{'content-type':types['.html'],'cache-control':'no-store'});res.end('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0}iframe{display:block;width:100vw;height:100dvh;border:0}</style><body></body>');return;}
 if(u.pathname==='/lingchong/arena.html'){
  const b=variants.get(u.searchParams.get('a1'));assert.ok(b);
  res.writeHead(200,{'content-type':types['.html'],'content-length':b.length,'cache-control':'no-store'});res.end(b);return;
 }
 const file=resolve(src,'.'+decodeURIComponent(u.pathname));assert.ok(file.startsWith(src+'/'));
 const key=file;
 if(!pocket.has(key))pocket.set(key,await readFile(key));
 const b=pocket.get(key);res.writeHead(200,{'content-type':types[extname(file)]||'application/octet-stream','content-length':b.length,'cache-control':'public, max-age=3600'});res.end(b);
 }catch(e){if(!res.headersSent)res.writeHead(404);res.end();console.error(String(e));}
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const root='http://127.0.0.1:'+server.address().port;
const percentile=(v,p)=>[...v].sort((a,b)=>a-b)[Math.min(v.length-1,Math.max(0,Math.ceil(v.length*p)-1))]??null;
const gaps=ts=>ts.slice(1).map((t,i)=>t-ts[i]);
const rounds=Number(process.env.A1_ROUNDS||3), profiles=(process.env.A1_PROFILES||'desktop,touch').split(',');
const rows=[];let browser;
try{
 browser=await chromium.launch({executablePath:binary,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking']});
 for(const profile of profiles)for(let round=0;round<rounds;round++){
  const order=[...(round%2===0?['30-0','60-1','60-0','30-1']:['30-1','60-0','60-1','30-0'])];
  if(process.env.A1_VARIANT)order.splice(0,order.length,process.env.A1_VARIANT);
  for(const key of order){
   const touch=profile==='touch';
   const context=await browser.newContext({viewport:touch?{width:390,height:540}:{width:640,height:360},deviceScaleFactor:1,hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
   await context.addInitScript(()=>{if(location.pathname==='/lingchong/arena.html'){let rng=2537;Math.random=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);}});
   const page=await context.newPage();const errors=[];const outside=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',req=>{if(!req.url().startsWith(root+'/')&&!req.url().startsWith('data:')&&!req.url().startsWith('blob:'))outside.push(req.url());});
   await page.goto(root+'/');
   try{
    const open=()=>page.evaluate(async ({key})=>{
     const prior=document.querySelector('iframe');if(prior)prior.remove();
     const el=document.createElement('iframe'), start=performance.now();
     const ready=new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{window.removeEventListener('message',on);reject(Error('arena timeout '+key));},30000);
      function on(e){if(e.source!==el.contentWindow||e.origin!==location.origin||!e.data?.type?.startsWith('arena:'))return;
       if(e.data.type==='arena:ready'){clearTimeout(timer);window.removeEventListener('message',on);resolve(performance.now()-start);}
       else if(e.data.type==='arena:error'||e.data.type==='arena:nowebgl'){clearTimeout(timer);window.removeEventListener('message',on);reject(Error(e.data.type));}
      }
      window.addEventListener('message',on);
     });
     el.src='/lingchong/arena.html?a=feiyue&as=ascend&b=jiuying&bs=ascend&a1='+key;document.body.appendChild(el);
     const readyMs=await ready;const until=performance.now()+12000;
     while(el.contentWindow.__a1.first===null){if(performance.now()>until)throw Error('no draw');await new Promise(r=>setTimeout(r,25));}
     const win=el.contentWindow;
     const resources=win.performance.getEntriesByType('resource').map(e=>({path:new URL(e.name).pathname,transfer:e.transferSize,compressed:e.encodedBodySize,decoded:e.decodedBodySize}));
     return {readyMs,firstMs:win.__a1.first,firstFromMountMs:win.performance.timeOrigin+win.__a1.first-(performance.timeOrigin+start),resources,renderer:win.__a1.renderer,canvas:win.__a1.canvas};
    },{key});
    const cold=await open();
    const recorded=await page.evaluate(async ({moves})=>{
     const win=document.querySelector('iframe').contentWindow;const b=win.__a1;
     const sleep=ms=>new Promise(r=>setTimeout(r,ms));
     await sleep(900);
     const begin=win.performance.now();
     for(const m of moves){win.postMessage({type:'arena:step',...m},location.origin);await sleep(850);}
     await sleep(500);
     const finish=win.performance.now();
     await sleep(2200);
     return {begin,finish,frames:b.frames,raf:b.raf,moves:b.moves};
    },{moves});
    if(round===0&&profile==='desktop'&&process.env.A1_SHOTS==='1')await page.screenshot({path:resultDir+'/arena-'+key+'.png',timeout:15000});
    const warm=await open();
    await page.evaluate(()=>document.querySelector('iframe').remove());
    assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
    const lite=key.endsWith('-1');const modelRx=lite?/jiuying-ascend-regalia1-lite\.glb\.gz$/:/jiuying-ascend-regalia1\.glb\.gz$/;
    assert.equal(cold.resources.filter(x=>modelRx.test(x.path)).length,1);assert.equal(cold.resources.filter(x=>/jiuying-ascend.*\.glb(?:\.gz)?$/.test(x.path)).length,1);
    assert.deepEqual(recorded.moves.map(x=>x[0]),moves.map(x=>x.move));
    const active=recorded.frames.filter(x=>x[0]>=recorded.begin&&x[0]<=recorded.finish);
    assert.ok(active.length>=6);
    const delta=gaps(active.map(x=>x[0])), raf=gaps(recorded.raf.filter(t=>t>=recorded.begin&&t<=recorded.finish)), td=recorded.frames.filter(x=>x[0]>recorded.finish+1300).map(x=>x[0]);
    const sum=(m,f)=>m.resources.reduce((v,r)=>v+r[f],0);
    const row={variant:key,profile,round:round+1,renderer:cold.renderer,canvas:cold.canvas,
     activeFps:1000*(active.length-1)/(active.at(-1)[0]-active[0][0]),frameP50:percentile(delta,.5),frameP95:percentile(delta,.95),frameP99:percentile(delta,.99),
     rafP50:percentile(raf,.5),rafP95:percentile(raf,.95),submitP95:percentile(active.map(x=>x[1]),.95),triangles:percentile(active.map(x=>x[2]),.5),calls:percentile(active.map(x=>x[3]),.5),
     tailInterval:percentile(gaps(td),.5),coldReady:cold.readyMs,coldFirst:cold.firstFromMountMs,warmReady:warm.readyMs,warmFirst:warm.firstFromMountMs,
     coldBytes:sum(cold,'transfer'),coldPayloadBytes:sum(cold,'compressed'),warmBytes:sum(warm,'transfer'),coldResources:cold.resources.length,warmResources:warm.resources.length,model:cold.resources.find(x=>modelRx.test(x.path))};
    rows.push(row);
    await writeFile(resultDir+'/raw-'+profile+'-'+(round+1)+'-'+key+'.json',JSON.stringify({row,cold,warm,recorded},null,2));
    await writeFile(resultDir+'/rows.json',JSON.stringify(rows,null,2));
    console.log(JSON.stringify(row));
   }finally{await context.close();}
  }
 }
}finally{await browser?.close();server.close();}
