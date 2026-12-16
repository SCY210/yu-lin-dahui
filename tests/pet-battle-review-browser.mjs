import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
const {chromium}=await import(process.env.YULIN_PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.YULIN_PLAYWRIGHT_MODULE)).href:'playwright');
const {outputFiles}=await build({
 stdin:{contents:`
import React from 'react';
import {createRoot} from 'react-dom/client';
import {PetBattleSection} from './app/pet-battle';
import {battleRulesVersion} from './lib/domain/pet-battle-rules';
import {teamFight,teamPlayed} from './lib/domain/pet-team-battle';
const mk=(kind,n)=>({kind,name:'private-name-'+n,playerId:'private-owner-'+n,petId:'private-pet-'+n,stage:'ascend',level:12,hp:100,max:180,nature:'swift'});
const a=[mk('tiger',0),mk('panda',2)],b=[mk('turtle',1),mk('kun',3)];
const seed=19,v=battleRulesVersion,result=teamFight(a,b,seed,v);
const log={id:'battle-fixture',at:10,v,seed,attacker:a[0],defender:b[0],attackerName:'道友甲',defenderName:'道友乙',side:1,winner:result.end.winner,knockout:result.end.reason==='knockout',coins:0,team:{attackers:a,defenders:b,ends:result.sides.map(s=>s.pets.map(p=>p.hp)),played:[teamPlayed(result,0),teamPlayed(result,1)]}};
const owned={id:'fixture-owned',kind:'turtle',stage:'ascend',name:'练习号',level:12,carried:true};
const battle={pets:{[owned.id]:{hp:100,max:180,wins:0,losses:0}},battles:[log],opponents:[],sorties:{left:3,cap:5,next:null},limits:{fullMinutes:60,challengedPerDay:2},practice:{fullAt:0},learning:{pets:{}}};
const data={treasureShop:{pets:{items:[owned],battle}}};
const run=async(action,input)=>{const r=await fetch('/api/club',{method:'POST',body:JSON.stringify({action,input})});return r.json()};
createRoot(document.getElementById('root')).render(<PetBattleSection data={data} busy={false} open={()=>{}} run={run}/>);
`,resolveDir:process.cwd(),loader:'tsx'},
 outfile:'fixture.js',bundle:true,format:'esm',jsx:'automatic',write:false,define:{'process.env.NODE_ENV':'"production"'},
 alias:{'@':resolve('.')},loader:{'.webp':'empty','.png':'empty'},plugins:[{name:'fixture-assets',setup(b){b.onResolve({filter:/^\//},args=>args.kind==='url-token'?{path:args.path,external:true}:null)}}],logLevel:'error'
});
const posts=[];
const html='<!doctype html><html lang="zh-CN"><meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;--card:white;--foreground:#111;--border:#ccc}</style><link rel="stylesheet" href="/fixture.css"><div id="root"></div><script type="module" src="/fixture.js"></script></html>';
const files=new Map(outputFiles.map(f=>['/'+f.path.split('/').at(-1),f.contents]));
const server=createServer(async(req,res)=>{
 if(req.url==='/api/club'&&req.method==='POST'){
  let body='';for await(const chunk of req)body+=chunk;
  posts.push(JSON.parse(body));
  res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({ok:true,practiceFullAt:Date.now()+600000,serverNow:Date.now()}));return;
 }
 if(files.has(req.url)){
  res.writeHead(200,{'content-type':req.url.endsWith('.css')?'text/css':'text/javascript'});res.end(files.get(req.url));return;
 }
 if(req.url.startsWith('/lingchong/')){
  res.setHeader('content-type','text/html');
  res.end('<script>parent.postMessage({type:"arena:nowebgl"},location.origin)</script>');return;
 }
 res.setHeader('content-type','text/html');res.end(html);
});
server.listen(0,'127.0.0.1');await once(server,'listening');
let browser;
try{
 browser=await chromium.launch({headless:true,...(process.env.YULIN_BROWSER_PATH?{executablePath:process.env.YULIN_BROWSER_PATH}:{})});
 for(const width of [320,390]){
  const context=await browser.newContext({viewport:{width,height:800},hasTouch:true,isMobile:true});
  const page=await context.newPage();page.setDefaultTimeout(7500);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const before=posts.length;
  await page.goto('http://127.0.0.1:'+server.address().port);
  assert.match(await page.getByText('还能出征', {exact:false}).first().textContent(),/3\/5/);
  await page.getByRole('button',{name:'回放',exact:true}).tap();
  const review=page.getByRole('region',{name:'战报复盘'});
  // 竖屏播的时候只留舞台，复盘播完（或跳过）才出来
  await page.getByRole('button',{name:'跳过',exact:true}).tap();
  await review.waitFor();
  assert.ok(await review.isVisible());
  assert.ok(await review.locator('li').count()>=1);
  await review.getByRole('button',{name:'原阵容去演武'}).tap();
  const practice=page.getByRole('dialog',{name:'原阵容演武'});
  assert.ok(await practice.isVisible());
  await practice.getByRole('button',{name:'我方第1位 镇岳玄武',exact:true}).tap();
  assert.equal(await practice.getByRole('button',{name:'2v2',exact:true}).getAttribute('aria-pressed'),'true');
  assert.match(await practice.getByRole('note').textContent(),/双方满血/);
  assert.match(await practice.textContent(),/速度/);
  assert.equal(posts.length,before);
  assert.doesNotMatch(await practice.innerHTML(),/private-owner|private-pet|private-name/);
  assert.equal(await page.evaluate(()=>location.pathname+location.search),'/' );
  assert.equal(await practice.evaluate(el=>el.scrollWidth<=el.clientWidth),true);
  await practice.getByRole('button',{name:'开始练习 · 2v2'}).tap();
  const match=page.getByRole('dialog',{name:'练习对战'});
  await match.getByRole('button',{name:'返回配招'}).waitFor();
  assert.match(await match.textContent(),/练习模式 · 2v2/);
  await match.getByRole('button',{name:'返回配招'}).tap();
  await practice.getByRole('button',{name:'返回战报'}).tap();
  await review.getByRole('button',{name:'原阵容去演武'}).waitFor();
  assert.deepEqual(posts.slice(before),[{action:'petPracticeStart',input:{}}]);
  assert.match(await page.getByText('还能出征', {exact:false}).first().textContent(),/3\/5/);
  assert.deepEqual(errors,[]);
  console.log('通过：'+width+' 像素触屏，守方翻边、原阵容演武，未消耗出征。');
  await context.close();
 }
}finally{await browser?.close();server.close()}
