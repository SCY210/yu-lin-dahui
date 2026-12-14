// 本地浏览器回归：真实 ClubEntry、分包、舞台、路由、领域投影与接龙保存。只在内存中造虚构账号。
// YULIN_BROWSER_PATH=... YULIN_PLAYWRIGHT_MODULE=... node tests/club-sections-browser.mjs
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdir,readFile,readdir} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {Miniflare} from 'miniflare';
import {WebSocketServer} from 'ws';
const {chromium}=await import(process.env.YULIN_PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.YULIN_PLAYWRIGHT_MODULE)).href:'playwright');
const outdir=resolve('.test-output/club-sections');
await mkdir(outdir,{recursive:true});
await build({stdin:{contents:`
 export {emptyState} from './lib/domain/types';
 export {startDuel,forfeitDuel} from './lib/domain/pet-duel-rules';
 export {petMaxHp} from './lib/domain/pet-battle-rules';
 export {apply} from './lib/domain/commands';
 export {projectClubState} from './lib/club-view';
 export {activityNoticeVersion} from './lib/activity-notice';
 export {affinityFor} from './lib/domain/pet-catalog';
`,resolveDir:process.cwd()},bundle:true,format:'esm',platform:'node',outfile:outdir+'/fixture.mjs',
 banner:{js:"import {createRequire} from 'node:module';const require=createRequire(import.meta.url);"}});
const {emptyState,apply,projectClubState,activityNoticeVersion,affinityFor,startDuel,forfeitDuel,petMaxHp}=await import(pathToFileURL(outdir+'/fixture.mjs').href);
// 仅在本机运行 npm run build 之后：直接使用已有生产模块、样式与动态加载器，避免在测试里替换灵宠组件。
const client=resolve('dist/client');
const serverRoot=resolve('dist/server');
const modules=(await readdir(serverRoot,{recursive:true})).filter(s=>s.endsWith('.js'))
 .sort((a,b)=>Number(b==='index.js')-Number(a==='index.js')).map(s=>({type:'ESModule',path:resolve(serverRoot,s)}));
const mf=new Miniflare({modules,modulesRoot:serverRoot,d1Databases:['DB'],compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],
 outboundService:()=>new Response('仅本地测试',{status:403})});
await mf.ready;
// 部分站点在服务端绘制外观时也要核对账号及群组设置。仅在此进程的临时数据库中建立所需表。
const db=await mf.getD1Database('DB');
await db.exec('CREATE TABLE accounts (id TEXT PRIMARY KEY, player_id TEXT NOT NULL, role TEXT NOT NULL, email TEXT NOT NULL, payload TEXT NOT NULL);');
await db.exec('CREATE TABLE settings (id TEXT PRIMARY KEY, payload TEXT NOT NULL);');
const media={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'};
const hour=3600000,now=Date.now(),year=new Date(now).getUTCFullYear();
let s,viewer,authenticated=true,scenario='';
const posts=[],requests=[];
async function seed(owner){
 s=emptyState();s.settings.initialized=true;s.settings.ownerAccountId='fixture-owner';
 for(const [i,name] of ['青峦','知夏','南桥','青竹'].entries()){
  const id=['fixture-owner','fixture-member','fixture-admin','fixture-sport'][i],playerId='p'+i,petId='pet'+i;
  s.accounts.push({id,playerId,role:i%2?'member':'admin',email:''});
  s.players.push({id:playerId,name,ownerId:id,enabled:true,initialRating:1000,rating:1000,ratedGames:0,ratingReason:'',
   profile:{phone:'+34600000000',gender:'male',hand:'right',years:1,preference:'all',style:'',equipment:''},
   pets:{items:[{id:petId,kind:'feiyue',name:'绒绒',stage:'ascend',source:'gift',affinity:affinityFor(12,'feiyue'),at:now-hour*10,hatchedAt:now-hour*6,grownAt:now-hour*5,ascendedAt:now-hour*4}],
    claimedAt:now-hour*10,carry:[{petId,at:now-hour*5}],support:{ended:'graduate',endedAt:now-hour}}});
 }
 await db.batch([
  db.prepare("INSERT OR REPLACE INTO settings (id,payload) VALUES ('club',?)").bind(JSON.stringify(s.settings)),
  ...s.accounts.map(a=>db.prepare('INSERT OR REPLACE INTO accounts (id,player_id,role,email,payload) VALUES (?,?,?,?,?)')
   .bind(a.id,a.playerId,a.role,a.email,JSON.stringify(a))),
 ]);
 viewer=s.accounts[owner?0:1];
 const start=Math.floor(now/86400000)*86400000+86400000+13*hour;
 for(const [i,venue] of ['Pacífico','Hortaleza'].entries()){
  const eventId='e'+i,t=start+i*(86400000+hour*4);
  s.events.push({id:eventId,title:['午后双打','晚场自由练习'][i],creatorId:'fixture-owner',start:t,end:t+2*hour,venue,address:'',capacity:8,signupDeadline:t,cancelDeadline:t-hour,status:'open',note:'',attendanceMode:'automatic',courtMode:'interval',ballMode:'interval'});
  s.bookings.push({id:'c'+i,name:'一号场',eventId,start:t,end:t+2*hour,pricing:'total',cents:2000,signupCapacity:8});
  await apply(s,s.accounts[2],'courtRegister',{bookingId:'c'+i,playerId:'p2',arrival:t,departure:t+2*hour,note:'',noticeAccepted:true,noticeVersion:activityNoticeVersion},now);
 }
 posts.length=0;requests.length=0;
}
const roomId=()=>scenario==='manual'?'battle:manual-one':'duel-one';
const withNotices=()=>scenario==='duel'||scenario==='manual';
const tickets=[],connected=new Set(),socketLog=[],webSockets=[],errors=[];
function withAlerts(data){
 const b=data.treasureShop.pets.battle;
 if(withNotices()){
  data.redPackets=[{id:'sample-packet',title:'晚场小礼',count:1,total:8,grabs:[],left:1,at:now,until:now+hour,open:true,canGrab:true}];
  if(!posts.some(p=>p.action==='giftSeen'))data.me.giftNotices=[{id:'sample-gift',fromPlayerId:'p2',value:1,item:'灵果',at:now}];
  if(!posts.some(p=>p.action==='petBattleSeen'))Object.assign(b,{unseen:1,battles:[{id:'sample-defense',at:now,side:1,winner:0,defender:{name:'绒绒',kind:'feiyue'},attacker:{name:'拂晓',kind:'fire'},attackerName:'南桥'}]});
  b.raid={...b.raid,raid:{id:'sample-raid',asOf:now,price:8,on:true,stage:0,endAt:now+hour,live:[],bosses:[{kind:'baize',role:'首领',name:'白泽',max:100,hp:100}]}};
  if(scenario==='duel')b.duel={...b.duel,current:{id:roomId(),status:'accepted',mine:true,toName:'南桥'}};
  else b.manual={id:'manual-one',targetName:'南桥'};
 }
 if(scenario==='sports'){
  const e=data.events.find(x=>x.id==='e0'),a=['p0','p1'],b=['p2','p3'],start=now-120000;
  Object.assign(e,{status:'live',start,end:now+hour,duels:[{id:'court-duel',a,b,by:'p0',stake:1,accepted:a.concat(b),at:now-2*hour}]});
  Object.assign(data.bookings.find(x=>x.id==='c0'),{start,end:e.end});
  data.rounds.push({id:'r',eventId:'e0',status:'playing',number:1,start,end:null});
  data.matches.push({id:'m',eventId:'e0',status:'playing',roundId:'r',courtId:'c0',a,b,start,end:null,games:[],scoreA:null,scoreB:null});
  data.redPackets=[{id:'sports-packet',title:'测试红包',count:1,total:8,grabs:[],left:1,at:now,until:now+hour,open:true,canGrab:true}];
 }
}
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost'),path=url.pathname;
 const reply=(value,type='application/json',status=200)=>{res.writeHead(status,{'content-type':type,'cache-control':'no-store'});res.end(type==='application/json'?JSON.stringify(value):value)};
 requests.push(path);
 if(process.env.YULIN_TRACE&&(path==='/'||path.endsWith('.rsc')||path.startsWith('/api/')))console.log('REQ',req.method,path,url.searchParams.get('page'),req.headers.rsc);
 // 服务端返回的动态样式和页面共用测试身份，沿用站点自己的访问判断。
 const dynamicStyle=req.method==='GET'&&path.startsWith('/api/')&&req.headers['sec-fetch-dest']==='style';
 if(path==='/'||path.endsWith('.rsc')||dynamicStyle){
  // 仅本机 Miniflare 中的虚构测试身份，API 接口也只读写本进程中的内存对象。
  const headers=authenticated?{'oai-authenticated-user-id':viewer.id,'oai-authenticated-user-email':'fixture@example.invalid'}:{};
  for(const [k,v] of Object.entries(req.headers))if(/^(rsc$|accept$|next-|x-vinext-)/.test(k))headers[k]=v;
  const r=await mf.dispatchFetch('http://127.0.0.1:'+server.address().port+req.url,{headers});
  for(const [k,v] of r.headers)if(/^(x-vinext-|x-next-|vary$)/i.test(k))res.setHeader(k,v);
  if(process.env.YULIN_TRACE)console.log('SSR',r.status,r.headers.get('content-type'));
  return reply(await r.text(),r.headers.get('content-type')||media['.html'],r.status);
 }
 if(path.startsWith('/api/')){
  if(path==='/api/auth'&&req.method==='POST'){
   let body='';for await(const chunk of req)body+=chunk;
   const {action,username}=JSON.parse(body);
   if(action==='logout')authenticated=false;
   else if(action==='login'){
    const found=s.accounts.find(a=>a.id===username);
    if(!found)return reply({error:'虚构账号不存在'},'application/json',401);
    viewer=found;authenticated=true;
   }else return reply({error:'未知认证操作'},'application/json',400);
   return reply({ok:true});
  }
  if(path==='/api/notifications')return reply({accountId:viewer.id,unread:0,configured:false,publicKey:null,items:[]});
  if(path==='/api/pet-duel'&&withNotices()){
   let body='';for await(const chunk of req)body+=chunk;
   tickets.push(JSON.parse(body));return reply({url:'/test-room'});
  }
  if(path!=='/api/club')return reply({error:'未配置此测试接口'},'application/json',404);
  if(req.method==='POST'){
   let body='';for await(const chunk of req)body+=chunk;
   const {action,payload,requestId}=JSON.parse(body);posts.push({action,payload});
   // 和 club-write 一样，只有需扣丹的这两个操作需要把信封里的幂等键传进领域层。
   const input=action==='petSkillUp'||action==='petArtLearn'?{...payload,requestId}:payload;
   if(withNotices()&&['petBattleSeen','giftSeen'].includes(action))return reply({ok:true});
   try{await apply(s,viewer,action,input,Date.now());return reply({ok:true})}catch(e){console.error(action,e.message);return reply({error:e.message},'application/json',400)}
  }
  const data=structuredClone(projectClubState(s,viewer,url.searchParams.get('month')??new Date(now).toISOString().slice(0,7),year,Date.now(),{revision:posts.length+1,activityId:url.searchParams.get('activity')||undefined}));withAlerts(data);
  if(scenario==='eggs'&&data.me.isOwner)data.loginAccounts=s.accounts.map((a,i)=>({accountId:a.id,username:'member'+i,usernameChangedAt:null}));
  return reply({...data,accountNotice:{required:false,currentVersion:'local',receipts:[]},auth:{method:'password',username:viewer.id,passwordEnabled:true,isOwner:viewer.id==='fixture-owner'}});
 }
 if(path==='/sw.js'||path==='/offline.html'||path.startsWith('/_next/')||path.startsWith('/lingchong/')||/\.(?:png|webp|svg|woff2)$/.test(path)){
  try{return reply(await readFile(resolve(client+path)),media[extname(path)]??'application/octet-stream')}catch{/* not found */}
 }
 res.writeHead(204);res.end();
});
const ws=new WebSocketServer({noServer:true});
server.on('upgrade',(req,socket,head)=>{
 if(req.url!=='/test-room'||!withNotices()){socket.destroy();return}
 ws.handleUpgrade(req,socket,head,client=>{
  connected.add(client);socketLog.push('open');
  client.on('close',()=>{connected.delete(client);socketLog.push('closed')});
  client.send(JSON.stringify({t:'room',you:0,phase:'waiting',size:1,names:['知夏','南桥'],present:[true,false],absent:[null,null],deadline:null,roster:[],picked:[false,false],settled:false,coins:0,note:null,now:Date.now()}));
 });
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const root='http://127.0.0.1:'+server.address().port+'/';
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'],...(process.env.YULIN_BROWSER_PATH?{executablePath:process.env.YULIN_BROWSER_PATH}:{})});
let page;
const checkWidth=async w=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),w);
const shot=async label=>{if(process.env.YULIN_CAPTURE)await page.screenshot({path:outdir+'/'+label+'.png'})};
const setup=async(w,h,owner,kind='')=>{
 await page?.context().close();await seed(owner);scenario=kind;tickets.length=0;socketLog.length=0;webSockets.length=0;
 const ctx=await browser.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,locale:'zh-CN',timezoneId:'Europe/Madrid',deviceScaleFactor:1});
 await ctx.addInitScript(({id,room})=>{
  delete window.PushManager;if(window!==window.top)return;
  localStorage.setItem('lc-desk-pet','on');
  if(room){if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');sessionStorage.setItem('yulin-duel-room',room)}}
  else localStorage.setItem('yulin-tour:pet-duel-skills-1:'+id,'1');
 },{id:viewer.id,room:withNotices()?roomId():null});
 page=await ctx.newPage();page.setDefaultTimeout(18000);
 page.on('response',response=>{
  if(response.request().resourceType()==='stylesheet'&&response.status()>=400)errors.push('样式加载失败 '+response.status());
 });
 page.on('websocket',ws=>webSockets.push(new URL(ws.url()).pathname));
 page.on('console',m=>{if(m.type()==='error')console.error('浏览器',m.text().slice(0,200))});
 page.on('pageerror',e=>{errors.push(e.message);console.error('页面错误',e.message)});
 if(process.env.YULIN_TRACE)page.on('framenavigated',frame=>{if(frame===page.mainFrame())console.log('导航',page.url())});
 await page.route('**/*',route=>route.request().url().startsWith(root)?route.continue():route.abort());
};
const stage='.pet-stage iframe',petLink='button.club-switch[data-to=pets]',courtLink='button.club-switch[data-to=court]';
const preference=id=>page.evaluate(id=>localStorage.getItem('yulin-start-section:'+id),id);
const checkSwitch=async garden=>{
 const dest=garden?courtLink:petLink,control=page.locator(dest);
 await control.waitFor();
 assert.equal(await page.locator('button.club-switch').count(),1);
 assert.equal(await page.locator('nav[aria-label="切换约场与灵宠园"],.club-segments').count(),0);
 assert.ok((await control.innerText()).includes(garden?'切回约场':'切到灵宠园'));
 const hit=await control.evaluate(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))});
 assert.ok(hit,'单一切换入口需无遮挡且可点击');
};
const button=(name)=>page.getByRole('button',{name,exact:true});
const tab=(name)=>page.getByRole('tab',{name,exact:true});
const signIn=async id=>{
 // 登录页有服务器预渲染；等同页主题按钮启用后再填，避免在 React 接管前把账号写进静态输入框。
 await page.locator('.ui-theme-toolbar button[role=combobox]:enabled').waitFor();
 const user=page.locator('.auth-card input[autocomplete=username]');
 await user.fill(id);await page.locator('.auth-card input[type=password]').fill('not-a-real-password');
 assert.equal(await user.inputValue(),id);
 await button('登录').tap();await page.locator('.club-switch').waitFor();
 assert.equal(viewer.id,id);
};
const run=name=>!process.env.YULIN_SECTION_CASES||process.env.YULIN_SECTION_CASES.split(',').includes(name);
// 允许记分、球友资料、轻量未读判定确实共用的模块，不得加载专用交互包、舞台或请求游戏接口。
const gameResources=/lingchong\/(?!icons)|three.*js|(?:pet-(?:home|battle|duel|raid|garden|guide|story|news-popup|book-forms|tarn|weekly|egg-manager)|desk-pet|new-feature-tour|raid-banner|treasure-shop|talisman-cast|gift-popup)-.*js|\/api\/pet-/;
const noGames=()=>assert.deepEqual(requests.filter(p=>gameResources.test(p)),[]);
try{
 if(run('skills')){
  // 实际构建、两种角色及领域投影。修改只落在临时内存，不发到任何真实账号。
  const go=async()=>{
   page.setDefaultTimeout(45000);
   await page.goto(root+'?page=pets');await page.locator('.pet-info').waitFor();
   await tap(button('技能'));await page.locator('.pk-skills').waitFor();
   assert.ok(await page.locator('.pet-info').evaluate(el=>{
    const tabs=document.querySelector('.pet-portals'),r=el.getBoundingClientRect();
    return r.top>=tabs.getBoundingClientRect().bottom-1&&r.bottom<innerHeight;
   }),'自然打开时技能按钮与换技能均在吸顶栏下方');
  };
  const tap=async control=>{
   await control.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await control.tap({timeout:45000});
  };
  const check=async(label,w)=>{
   const pane=page.locator('.pk-skills');await pane.waitFor();
   await pane.evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
   await checkWidth(w);
   // 顶卡使用裁切的装饰环，测实际内容列而不是装饰层。
   const result=await pane.evaluate(el=>{
    const rect=e=>e.getBoundingClientRect(),header=document.querySelector('.pet-portals'),load=el.querySelector('.pk-loadhead');
    const control=el.querySelector('.pk-loadhead button')??el.querySelector('.pk-slots button');
    const r=rect(control);
    return {
     clear:(!header?.offsetHeight||rect(load).top>=rect(header).bottom-1)&&control.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),
     small:[...el.querySelectorAll('button,summary')].filter(x=>x.offsetHeight&&(rect(x).height<44||rect(x).width<44)).map(x=>x.innerText),
     overflow:[...el.querySelectorAll('.pk-row,.pk-title,.pk-slots,.pk-slots button,.pk-loadhead,.pk-groups,.pk-guide')].filter(x=>x.offsetHeight&&x.scrollWidth>x.clientWidth+1).map(x=>x.className)
    };
   });
   assert.deepEqual(result,{clear:true,small:[],overflow:[]},label+'：换技能不被顶栏挡住，触控区 ≥44px，内容不溢出');
   if(process.env.YULIN_CAPTURE)await page.waitForTimeout(480);
   await shot('skills-'+label+'-'+w);
  };
  const save=async()=>{
   await button('确认保存').tap();await page.locator('.app-dialog').waitFor({state:'detached'});
   assert.equal(new URL(page.url()).search,'?page=pets');
  };
  await setup(390,844,true,'skills');await page.emulateMedia({reducedMotion:'reduce'});
  const bag=s.players[0].pets,tiger=bag.items[0];
  bag.potions={wisdom:21};
  Object.assign(tiger,{kind:'tiger',name:'鸣霄',skills:{swipe:3,rend:4,crouch:2,storm:5,pojun:4,shenlei:2},arts:['shenlei','pojun'],loadout:['swipe','crouch','shenlei','pojun']});
  await go();
  const desk=page.locator('.pk-skills'),dialog=page.locator('.app-dialog');
  const row=id=>desk.locator('[data-skill="'+id+'"]'),spend=id=>row(id).locator('.pk-spend'),slot=name=>desk.locator('.pk-slots button').filter({hasText:name});
  const pills=n=>desk.locator('.pk-balance').getByText(String(n),{exact:true}).waitFor();
  const top=()=>desk.evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
  await check('tiger',390);
  assert.equal(await desk.locator('.pk-slots button').count(),4);
  assert.equal(await desk.locator('details[open]').count(),0);
  assert.equal(await spend('storm').count(),0);
  await tap(desk.locator('.pk-rules>summary'));await desk.getByText(/五行克制按出手/).waitFor();
  await tap(desk.locator('.pk-rules>summary'));await tap(slot('破军'));
  await row('pojun').waitFor();
  assert.ok(await row('pojun').evaluate(el=>el===document.activeElement&&el.getBoundingClientRect().top>=document.querySelector('.pet-portals').getBoundingClientRect().bottom));
  await tap(button('九卷秘术'));await check('nine',390);
  assert.equal(await desk.locator('[data-scroll=nine]').count(),5);
  assert.ok(await row('scrollRift').isVisible());assert.equal(await row('scrollAsh').count(),0);
  await tap(row('scrollWave').locator('.pk-preview>summary'));await row('scrollWave').locator('.pk-preview[open]').waitFor();
  await tap(button('本命招式'));await tap(spend('crouch'));
  await dialog.getByText(/用 2 颗悟道丹，把虎踞从 Lv.2 修炼到 Lv.3/).waitFor();
  await dialog.getByRole('button',{name:'关闭'}).tap();await dialog.waitFor({state:'detached'});
  assert.deepEqual(posts,[],'定位、说明和取消均不发写请求');
  await tap(spend('crouch'));await save();await pills(19);
  assert.equal(tiger.skills.crouch,3);assert.equal(posts.at(-1).action,'petSkillUp');
  assert.match(await slot('虎踞').innerText(),/Lv\.3/);
  await tap(button('九卷秘术'));await tap(spend('scrollWave'));
  await dialog.getByText(/用 3 颗悟道丹学会叠浪印/).waitFor();await save();await pills(16);
  assert.equal(tiger.skills.scrollWave,1);assert.equal(posts.at(-1).action,'petArtLearn');
  if(process.env.YULIN_CAPTURE)await page.getByText('已保存',{exact:true}).first().waitFor({state:'hidden'});
  await top();await button('换技能').tap();await dialog.waitFor();
  const choose=name=>dialog.locator('.form-checklist label').filter({hasText:name}).tap();
  assert.ok(await dialog.locator('.form-checklist label').evaluateAll(nodes=>nodes.length===7&&nodes.every(n=>n.getBoundingClientRect().height>=44)));
  await choose('九霄神雷');await choose('叠浪印');
  assert.match(await dialog.locator('.pk-pick').filter({hasText:'叠浪印'}).innerText(),/九卷 Lv\.1/);
  if(process.env.YULIN_CAPTURE)await page.waitForTimeout(500);
  await shot('skills-swap-390');await save();
  await slot('叠浪印').waitFor();await pills(16);
  assert.deepEqual(tiger.loadout,['swipe','crouch','pojun','scrollWave']);
  assert.deepEqual(posts.map(p=>p.action),['petSkillUp','petArtLearn','petLoadout']);
  await page.reload();await tap(button('技能'));await slot('叠浪印').waitFor();await pills(16);
  await tap(slot('叠浪印'));assert.ok(await row('scrollWave').evaluate(el=>el===document.activeElement));
  await tap(button('本命招式'));
  await page.setViewportSize({width:320,height:760});await check('compact',320);
  assert.equal(await desk.locator('.pk-slots button').evaluateAll(nodes=>new Set(nodes.map(n=>n.offsetTop)).size),1,'窄屏四格同排');
  await tap(button('九卷秘术'));await check('learned',320);await tap(button('本命招式'));
  await page.setViewportSize({width:844,height:390});await page.locator('html[data-pet-landscape]').waitFor();
  await check('landscape',844);await tap(slot('叠浪印'));await row('scrollWave').waitFor();
  assert.equal(posts.length,3,'切组、重载与旋转不能多扣悟道丹');
  await setup(320,760,false,'skills');await page.emulateMedia({reducedMotion:'reduce'});
  const member=s.players[1].pets,adult=member.items[0];
  Object.assign(adult,{kind:'turtle',name:'青岩',stage:'adult',affinity:affinityFor(6,'turtle'),skills:{coil:2,budong:3,pojun:2},arts:['budong','pojun'],artOn:'budong'});
  delete adult.ascendedAt;member.potions={wisdom:1};await go();await check('turtle',320);
  assert.ok(await page.locator('[data-skill="coil"] .pk-spend').isDisabled());
  assert.match(await page.locator('[data-skill="mountain"]').innerText(),/化形解锁/);
  assert.equal(await page.locator('[data-skill="mountain"] button').count(),0);
  await tap(button('常规秘术'));await tap(button('换成这个'));await save();
  assert.equal(adult.artOn,'pojun');assert.equal(member.potions.wisdom,1);
  assert.deepEqual(posts.map(p=>p.action),['petArtEquip']);
  await setup(390,844,false,'skills');await page.emulateMedia({reducedMotion:'reduce'});
  Object.assign(s.players[1].pets.items[0],{kind:'arceus',name:'天河',skills:{jade:2,bliss:4},arts:['pojun']});
  await page.addInitScript(()=>localStorage.setItem('yulin-ui-theme','classic'));
  await go();await page.locator('html.classic-theme').waitFor();await check('plates',390);
  await tap(page.locator('.pk-special>summary'));await page.locator('.pk-special [aria-label="五方创世碑"]').waitFor();
  assert.match(await page.locator('[data-skill="jade"]').innerText(),/全系/);
  await tap(button('九卷秘术'));assert.ok(await page.locator('[data-skill="scrollSand"]').isVisible());
  assert.deepEqual(posts,[]);
  console.log('PASS 真实技能页：两种角色、四格定位、三组、查看与取消、修炼、学卷、换技能、重载、成年换秘术、五方创世碑、320/390/844');
 }
 if(run('eggs')){
  await setup(390,844,true,'eggs');await page.emulateMedia({reducedMotion:'reduce'});
  for(let i=4;i<60;i++){
   const playerId='p'+i,id='fixture-'+i;
   s.accounts.push({id,playerId,role:'member',email:''});
   s.players.push({...s.players[3],id:playerId,ownerId:id,name:i===59?'云间试炼团第六十位很长很长的球友名字':'云间道友'+i,pets:undefined});
  }
  const writes=[];
  page.on('request',req=>{
   if(req.method()!=='POST'||new URL(req.url()).pathname!=='/api/club')return;
   const body=req.postDataJSON();if(body.action==='petGift'||body.action==='petGiftRevoke')writes.push(body);
  });
  const desk=page.locator('.egg-desk'),dialog=page.locator('.app-dialog');
  const search=label=>desk.getByRole('searchbox',{name:'搜索'+label});
  const select=label=>desk.getByRole('button',{name:label}).first();
  const tap=async control=>{
   await control.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await control.tap({timeout:45000});
  };
  const capture=async (label,w)=>{
   if(process.env.YULIN_CAPTURE)await page.waitForTimeout(2050);
   await desk.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
   await checkWidth(w);if(process.env.YULIN_CAPTURE)await page.waitForTimeout(540);await shot('egg-'+label+'-'+w);
  };
  const save=async()=>{
   await button('确认保存').tap();await dialog.waitFor({state:'detached'});
   assert.equal(new URL(page.url()).search,'?page=pets');await desk.waitFor();
  };
  const choosePerson=async (value,match)=>{
   await search('球友').fill(value);await tap(select(match));
  };
  const gift=async label=>{await search('要赠予的灵蛋').fill(label);await tap(select(label))};
  await page.goto(root+'?page=pets');
  assert.equal(await page.locator('.pp-card').count(),0);
  await tap(button('宗主工具'));await tap(button('灵蛋管理'));await desk.waitFor();
  assert.ok(await select(/更多选项/).count());await capture('roster',390);
  await search('球友').fill('无此道友');await desk.getByText(/没有匹配项/).waitFor();
  await choosePerson('member59',/云间试炼团/);await checkWidth(390);
  await tap(select(/重新选择球友/));await choosePerson('member2',/南桥/);
  await gift('玄曜九尾');await capture('gift',390);await tap(button('赠予灵蛋'));
  await dialog.getByText(/南桥.*@member2.*玄曜九尾/).waitFor();if(process.env.YULIN_CAPTURE)await page.waitForTimeout(550);await shot('egg-confirm-390');
  await dialog.getByRole('button',{name:'关闭'}).tap();await dialog.waitFor({state:'detached'});
  assert.equal(writes.length,0,'取消确认不发请求');
  await tap(button('赠予灵蛋'));
  const other=s.players[2];other.enabled=false;
  await button('确认保存').tap();await page.getByText(/只能赠予已启用的正式球友/).first().waitFor();
  assert.equal(other.pets.items.length,1);other.enabled=true;
  await button('知道了').tap();await page.locator('.error-dialog').waitFor({state:'detached'});
  await save();assert.equal(writes.length,2);assert.ok(writes[0].requestId);
  assert.equal(writes[1].requestId,writes[0].requestId,'同一确认在失败后重试仍沿用请求键');
  assert.equal(other.pets.items.length,2);
  await tap(button('赠予灵蛋'));await save();assert.notEqual(writes[2].requestId,writes[1].requestId);
  const two=other.pets.items.filter(p=>p.kind==='darkfox');assert.equal(two.length,2);
  await page.setViewportSize({width:320,height:760});
  await tap(button('回收'));await capture('eggs',320);
  await tap(select(/玄曜九尾.*第 2 颗/));await capture('revoke',320);await tap(button('收回灵蛋'));
  await dialog.getByText(/南桥.*玄曜九尾.*第 2 颗/).waitFor();await save();
  assert.deepEqual(writes.at(-1).payload,{playerId:'p2',petId:two[1].id});
  assert.deepEqual(other.pets.items.filter(p=>p.kind==='darkfox').map(p=>p.id),[two[0].id]);
  assert.ok(await button('收回灵蛋').isDisabled(),'不自动选中剩余的同种蛋');
  await page.setViewportSize({width:844,height:390});await page.locator('html[data-pet-landscape]').waitFor();
  await tap(select(/重新选择球友/));await choosePerson('自己',/青峦/);await gift('潮铃水豚');
  await capture('self',844);await tap(button('给自己赠蛋'));await save();
  assert.deepEqual(writes.at(-1).payload,{playerId:'p0',kind:'chaoling'});
  await page.setViewportSize({width:390,height:844});await tap(select(/重新选择要赠予/));
  await gift('忘忧朏朏');await tap(button('给自己赠蛋'));await save();
  assert.deepEqual(writes.at(-1).payload,{playerId:'p0',kind:'feifei'});
  assert.deepEqual(s.players[0].pets.items.slice(-2).map(p=>p.kind),['chaoling','feifei']);
  await tap(button('灵蛋管理'));await desk.waitFor({state:'detached'});
  await tap(tab('图鉴'));await page.locator('.pet-book-pages').waitFor();
  await page.locator(courtLink).tap();await page.locator('.event-card').first().waitFor();
  assert.equal(await page.locator('.egg-desk,.pb-owner-fold').count(),0);
  await setup(390,844,false);viewer=s.accounts[2];await page.goto(root+'?page=pets');await page.locator(stage).waitFor();
  assert.equal(await page.locator('.egg-desk,.pb-owner-fold').count(),0,'副宗主无入口');
  console.log('PASS 真实灵宠园：宗主 60 人搜索、取消与失败重试、重复赠送、按颗回收、横屏自赠、图鉴与约场、拒绝副宗主');
 }
 for(const [w,h,owner] of [[390,844,false],[320,760,true]]){
  if(!run(String(w)))continue;await setup(w,h,owner);await page.goto(root);await page.locator('.event-card').first().waitFor();
  await page.waitForTimeout(2800);await checkWidth(w);noGames();
  assert.equal(await page.locator('iframe,.club-switch i,[role=dialog][data-state=open]').count(),0);
  console.log('约场 JS',requests.filter(p=>/\/(pet-|desk-|raid-|[a-z]+-dungeon|.+three)/.test(p)),requests.filter(p=>p.startsWith('/api/')));
  assert.equal(await page.locator('.bottom-nav button').count(),4);
  await checkSwitch(false);assert.equal(await preference(viewer.id),null);
  const next=await page.locator('.event-card').first().boundingBox(),hero=await page.locator('.home-heading').boundingBox();
  assert.ok(next.y+next.height<=hero.y&&next.y+next.height<h-70,'近期真实球局在首屏，节日卡与球友圈保留在后');
  await shot('court-'+w);
  await page.locator('.event-card').first().tap();await page.locator('#court-c0').waitFor();
  await button('在此接龙').first().tap();await button('确认保存').waitFor();
  const note=page.locator('.app-dialog input[type=text],.app-dialog input:not([type])').last();
  await note.fill('保留备注');await page.evaluate(()=>window.dispatchEvent(new Event('yulin:club-stale')));
  await page.waitForTimeout(380);assert.equal(await note.inputValue(),'保留备注');
  await button('确认保存').tap();await button('修改我的接龙').first().waitFor();
  assert.equal(posts.find(p=>p.action==='courtRegister').payload.note,'保留备注');
  assert.ok(s.registrations.some(r=>r.playerId===viewer.playerId&&r.eventId==='e0'&&r.status==='confirmed'));
  await page.locator('.ev-roster-profile[aria-label*="南桥"]').first().tap();await page.locator('.pp-garden').first().waitFor();
  for(const name of ['赠予灵蛋','给自己赠蛋','收回灵蛋','灵蛋管理'])assert.equal(await button(name).count(),0,'球友档案中不再显示 '+name);
  await page.getByRole('button',{name:/返回活动|返回接龙/}).first().tap();await page.locator('#court-c0').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('event'),'e0');noGames();
  await page.locator(petLink).tap();await page.locator(stage).waitFor();
  await page.locator(courtLink).tap();await page.locator('#court-c0').waitFor();await button('修改我的接龙').first().waitFor();
  assert.equal(await page.locator('iframe').count(),0);
  await button('约场首页').tap();await page.locator('.event-card').first().waitFor();
  await page.locator(petLink).tap();await page.locator(stage).waitFor();
  await page.frameLocator(stage).getByText(/灵宠正踏云而来|灵宠孵化中/).waitFor({state:'hidden'});await page.waitForTimeout(3600);await checkWidth(w);await shot('garden-'+w);
  assert.equal(new URL(page.url()).search,'?page=pets');
  await checkSwitch(true);assert.equal(await preference(viewer.id),'pets');
  assert.equal(await page.locator('.bottom-nav').count(),0);
  assert.equal(await page.locator('.pet-dungeon-entry').count(),1);
  assert.equal(await page.getByText('宗主工具',{exact:true}).count()>0,owner);
  await button('副本').tap();await page.locator('dialog[open] .pet-hub-list').waitFor();
  await button('返回灵宠园').tap();await page.locator('dialog[open]').waitFor({state:'detached'});
  await tab('图鉴').tap();await page.locator('.pet-book-pages').waitFor();
  await tab('斗法').tap();await page.locator('.pb-section').first().waitFor();
  await button('宝阁').tap();await page.getByRole('heading',{name:'羽林宝阁'}).waitFor();
  await checkSwitch(true);await button('返回灵宠园').tap();await page.locator(stage).waitFor();
  assert.equal(await preference(viewer.id),'pets');
  await page.locator(courtLink).tap();await page.locator('.event-card').first().waitFor();
  assert.equal(await preference(viewer.id),'court');
  assert.equal(await page.locator('iframe,.pet-home').count(),0);
  await page.goForward();await page.locator(stage).waitFor();
  await page.reload();await page.locator(stage).waitFor();assert.equal(await preference(viewer.id),'court');
  await page.goBack();await page.locator('.event-card').first().waitFor();
  assert.equal(await page.locator('iframe').count(),0);
  console.log('PASS',w,owner?'宗主':'成员','首页、灵宠、权限、图鉴/斗法/副本/宝阁、刷新与返回');
 }
 if(run('login')){
  await setup(390,844,false);authenticated=false;await page.goto(root+'?page=pets');
  await signIn('fixture-member');await page.locator(stage).waitFor();
  assert.equal(new URL(page.url()).search,'?page=pets');
  await page.setViewportSize({width:844,height:390});
  await page.locator('html[data-pet-landscape] select.pet-section-picker').waitFor();
  assert.deepEqual(await page.locator('.pet-section-picker option').allTextContents().then(list=>list.filter(s=>s==='宝阁')),['宝阁']);
  assert.equal(await preference(viewer.id),null);
  for(const [width,height] of [[568,320],[640,360],[844,390]]){
   await page.setViewportSize({width,height});await checkSwitch(true);await checkWidth(width);
   const clear=await page.locator('.pet-guide-entry button,.pet-section-picker').evaluateAll(items=>items.every(el=>{
    const r=el.getBoundingClientRect();
    return r.width>=(el.tagName==='SELECT'?54:40)&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   }));
   assert.ok(clear,width+' 横屏下拉菜单与全部工具均无遮盖');
   await page.waitForTimeout(width===568?3600:500);await shot('garden-'+width);
  }
  await page.locator(courtLink).tap();await page.locator('.event-card').first().waitFor();
  assert.equal(await page.locator('iframe,html[data-pet-landscape]').count(),0);
  await page.setViewportSize({width:390,height:844});await page.goto(root+'?event=e0&tab=fees');await page.locator('.fee-guides').waitFor();
  await page.locator(petLink).tap();await page.locator(stage).waitFor();
  await page.locator(courtLink).tap();await page.locator('.fee-guides').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('tab'),'fees');assert.equal(new URL(page.url()).searchParams.get('event'),'e0');
  console.log('PASS 登录后仍停在独立深链；568/640/844 横屏、退回约场、历史活动费用深链');
 }
 if(run('preference')){
  await setup(390,844,false);await page.goto(root);await checkSwitch(false);
  const a='fixture-member',b='fixture-owner';
  const logout=async()=>{
   await page.goto(root+'?page=me');await page.locator('.me-sign-out').tap();
   await page.locator('.auth-card input[autocomplete=username]').waitFor();assert.equal(authenticated,false);
  };
  await page.locator(petLink).tap();await page.locator(stage).waitFor();assert.equal(await preference(a),'pets');
  await page.goBack();await checkSwitch(false);assert.equal(await preference(a),'pets');
  await page.goto(root);await page.locator(stage).waitFor();await checkSwitch(true);
  await logout();await signIn(b);await checkSwitch(false);assert.equal(await preference(b),null);
  assert.equal(await preference(a),'pets');assert.equal(await page.locator('iframe').count(),0);
  await logout();await signIn(a);await page.locator(stage).waitFor();await checkSwitch(true);
  assert.equal(new URL(page.url()).search,'?page=pets');
  console.log('PASS 同设备道友切到灵宠园，系统返回不改偏好，根地址和退出重登后仍进灵宠园，宗主首次登录仍为约场');
  await logout();requests.length=0;
  await page.goto(root+'?event=e0&tab=fees');await signIn(a);await page.locator('.fee-guides').waitFor();await checkSwitch(false);
  assert.equal(await preference(a),'pets');noGames();await page.reload();await page.locator('.fee-guides').waitFor();noGames();
  await page.goto(root+'?event=e0&tab=signup');await page.locator('#court-c0').waitFor();noGames();
  await page.goto(root+'?event=e0&tab=rounds&match=demo');await checkSwitch(false);noGames();
  assert.equal(await preference(a),'pets');await page.goto(root);await page.locator(stage).waitFor();
  await page.locator(courtLink).tap();await checkSwitch(false);assert.equal(await preference(a),'court');
  await page.goto(root+'?page=pets');await page.locator(stage).waitFor();assert.equal(await preference(a),'court');
  await page.goto(root);await checkSwitch(false);await logout();await signIn(a);await checkSwitch(false);
  assert.equal(await preference(a),'court');assert.equal(await preference(b),null);
  console.log('PASS 未登录费用链接、刷新、接龙与比分链接优先，业务跳转不改选择；主动切回约场后再登仍进约场');
 }
 if(run('sports')){
  await setup(390,844,true,'sports');await page.goto(root);
  await page.locator('.duel-spectacle').tap();await button('容我片刻再来').tap();
  await page.locator('.home-live-activity').waitFor();await page.locator('.bottom-nav button').nth(1).tap();
  await page.locator('.score-reminder-bar').waitFor();await button('前去录分').tap();
  await page.locator('.simple-score-dialog').waitFor();
  assert.equal(await page.locator('.rp-modal,.pet-news-popup,.pd-room').count(),0);noGames();
  console.log('PASS 红包待领时天机战帖仍正常提醒，活动待录比分可进入录分表单');
 }
 for(const type of ['duel','manual']){
  if(!run(type))continue;
  await setup(390,844,false,type);
  const checkCourt=async()=>{
   await page.locator('.club-switch i').waitFor();await page.waitForTimeout(2900);
   assert.equal(await page.locator('iframe,[role=dialog],.raid-banner,.desk-pet').count(),0);
   assert.equal(await page.evaluate(()=>sessionStorage.getItem('yulin-duel-room')),roomId());
   assert.equal(await page.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('yulin-tour:')||k.startsWith('yulin-raid-intro:'))),false);
   assert.deepEqual(posts,[]);assert.equal(connected.size,0);
  };
  await page.goto(root);await checkCourt();await checkSwitch(false);await shot('court-notice');
  await page.reload();await checkCourt();noGames();assert.deepEqual(socketLog,[]);assert.deepEqual(webSockets,[]);assert.deepEqual(tickets,[]);
  console.log('PASS',type,'冷开和刷新仅红点，不写已读，无游戏界面包、3D、游戏 API 或房间 WS。接口：',[...new Set(requests.filter(p=>p.startsWith('/api/')))]);
  const enter=async()=>{
   await page.locator(petLink).tap();await page.locator('.pd-room .pd-wait').waitFor();
   assert.equal(await page.locator('[role=dialog]').count(),1);assert.equal(connected.size,1);
   assert.deepEqual(tickets.at(-1),type==='duel'?{duelId:'duel-one'}:{battleId:'manual-one'});
  };
  await enter();await page.goBack();await page.locator('.club-switch i').waitFor();
  requests.length=0;await checkCourt();noGames();assert.equal(await preference(viewer.id),'pets');
  assert.deepEqual(socketLog,['open','closed']);assert.equal(tickets.length,1);
  await enter();
  // 使用真实战斗引擎构造交手状态，验证系统返回不会令正在交手的玩家无提示掉线判负。
  const team=(playerId,kind,name)=>{
   const max=petMaxHp(kind,'adult',5);
   return {playerId,pets:[{petId:kind,kind,name,stage:'adult',level:5,max,hp:max}]};
  };
  const fight=startDuel([team('p1','fire','小焰'),team('p2','water','小浪')],3);
  const peer=[...connected][0];
  const pushPhase=(phase,settled=false)=>peer.send(JSON.stringify({t:'room',you:0,phase,size:1,names:['知夏','南桥'],
   present:[true,true],absent:[null,null],deadline:null,roster:[],picked:[true,true],settled,coins:0,note:null,now:Date.now(),duel:{...fight,rng:0}}));
  const protectBack=async()=>{
   await page.waitForTimeout(330);await page.goBack();await page.waitForTimeout(550);
   assert.equal(new URL(page.url()).search,'?page=pets');
   assert.equal(await page.locator('.pd-room .pd-fight').count(),1);
   assert.equal(connected.size,1);assert.deepEqual(socketLog,['open','closed','open']);assert.deepEqual(posts,[]);
  };
  pushPhase('fighting');await page.locator('.pd-room .pd-fight').waitFor();await protectBack();
  forfeitDuel(fight,1,'forfeit');pushPhase('over');await page.getByText('正在记录结果……').waitFor();await protectBack();
  pushPhase('over',true);await page.getByText('正在记录结果……').waitFor({state:'hidden'});
  await page.waitForTimeout(350);await button('离开').tap();
  console.log('PASS',type,'交手、记录结果时系统返回均保持连接，回执到达后正常退出');
  const next=async(selector,name)=>{
   await page.locator(selector+'[data-state=open]').waitFor();await page.waitForTimeout(330);
   assert.equal(await page.locator('[role=dialog][data-state=open],.pd-room').count(),1);
   await page.locator(selector).getByRole('button',{name,exact:true}).tap();
  };
  await next('.gift-popup','笑纳礼物');await next('.rp-modal','稍后再抢');
  await next('.pet-news-popup','知道了');await next('.nf-tour','跳过');await next('.raid-intro-popup','知道了');
  await page.locator('.rp-corner').waitFor();await page.locator('.rp-corner').tap();await next('.rp-modal','稍后再抢');
  assert.deepEqual(posts.map(p=>p.action),['giftSeen','petBattleSeen']);
  await page.locator(courtLink).tap();await page.locator('.event-card').first().waitFor();
  assert.equal(await page.locator('iframe,.pd-room,.rp-corner,.raid-banner').count(),0);
  assert.deepEqual(socketLog,['open','closed','open','closed']);assert.deepEqual(webSockets,['/test-room','/test-room']);
  console.log('PASS',type,'进入恢复、离开停止，再进房间→礼物→红包→战报→导览→首领，红包可再点。WS：',socketLog);
 }
 assert.deepEqual(errors,[]);
} catch(e){
 console.error(e);console.error('当前页面',page.url(),(await page.locator('body').innerText()).slice(-540));await shot('failure');throw e;
} finally{await browser.close();ws.close();server.close();await mf.dispose()}
