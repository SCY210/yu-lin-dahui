// 灵兽世界 (app/pet-world.tsx) against a stand-in API and a stand-in 3D scene: the one entry in the 灵宠园, the rotate prompt on a
// phone held upright, the first-visit guide, the rules, the farm (plant, water, harvest, the well), a minigame that settles
// once, feeding, the map's fog, the house that leaves for the 灵宠园, and that only the owner's status shows the 宗主 button.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import {create} from 'react-test-renderer';

const common={bundle:true,platform:'node',format:'esm',jsx:'automatic',alias:{'@':resolve('.')},external:['react','react/*','react-dom','react-dom/*'],loader:{'.css':'empty'},banner:{js:"import {createRequire} from 'node:module';const require=createRequire(import.meta.url);"}};
await build({...common,stdin:{contents:"export {default,goFullscreen} from './app/pet-world.tsx';export {PetHome} from './app/pet-home.tsx';export {ClubNavigationContext} from './lib/client/club-navigation-react.tsx';export {defaultWorldRules,marks,forageOf} from './lib/domain/pet-world.ts';",resolveDir:resolve('.'),loader:'ts'},outfile:'.test-output/pet-world-ui.mjs'});
const {default:PetWorld,goFullscreen,PetHome,ClubNavigationContext,defaultWorldRules:rules,marks,forageOf}=await import(pathToFileURL(resolve('.test-output/pet-world-ui.mjs')).href);
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const store=new Map();
globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))};
const listeners={};let upright=false;const fired=[];
globalThis.addEventListener=(type,fn)=>{(listeners[type]??=new Set()).add(fn)};globalThis.removeEventListener=(type,fn)=>listeners[type]?.delete(fn);
globalThis.location={origin:'https://club.example'};
globalThis.window={matchMedia:()=>({get matches(){return upright},addEventListener:()=>{},removeEventListener:()=>{}}),screen:{},dispatchEvent:e=>fired.push(e.type),addEventListener:globalThis.addEventListener,removeEventListener:globalThis.removeEventListener};
globalThis.document={hidden:false,documentElement:{getAttribute:()=>null},fullscreenElement:null,addEventListener:()=>{},removeEventListener:()=>{}};
// timers run when the test says so
let queue=[];const realSet=globalThis.setTimeout;
globalThis.setTimeout=(f,ms)=>{const t={f,ms};queue.push(t);return t};globalThis.clearTimeout=t=>{queue=queue.filter(x=>x!==t)};
globalThis.setInterval=()=>({});globalThis.clearInterval=()=>{};
// toasts (3.2s) and place hints (7s) stay up; everything shorter runs
const flush=async()=>{for(let n=0;n<50&&queue.some(t=>!(t.ms>=3000));n++){const run=queue.filter(t=>!(t.ms>=3000));queue=queue.filter(t=>t.ms>=3000);await act(async()=>{run.forEach(t=>t.f())});await act(async()=>{await new Promise(r=>realSet(r,0))})}};
const text=n=>typeof n==='string'||typeof n==='number'?String(n):Array.isArray(n)?n.map(text).join(''):n?.children?.map(text).join('')??'';
/** what the 3D scene would say */
const scene=async data=>{await act(async()=>{for(const fn of listeners.message??[])fn({origin:location.origin,data})});await flush()};

const hour=3600000,now=Date.now();
const base=()=>({day:'2035-03-25',now,resetAt:now+5*hour,weekResetAt:now+50*hour,rules,balance:500,plots:[null,null,null,null,null,null],bag:{'s:zhuyan':2,zhuyan:3,chizhi:1},zones:[],marks:[],
 forage:forageOf('2035-03-25','me').filter(f=>f.zone!=='mist').map(f=>({...f,taken:false})),games:{fish:0,herb:0,bug:0,dig:0,hop:0,star:0},brewed:{heal:0,revive:0,wisdom:0,regen:0,raid:0},deco:{owned:[],placed:[]},
 potions:{heal:0,revive:0,wisdom:0,healMax:20,wisdomMax:60,regenUntil:0,raidUntil:0},petId:'pet-a',pets:[{id:'pet-a',kind:'fire',stage:'adult',name:'小火',level:12,elements:['火'],fed:0,capped:false}],log:[]});
let status=base();const calls=[];
const ev=(kind,textLine,more={})=>({id:'e'+calls.length,at:now,kind,text:textLine,...more});
globalThis.fetch=async(url,init)=>{
 assert.equal(url,'/api/pet-world');
 const c=init?.body?JSON.parse(init.body):null;calls.push(c??'GET');
 if(c){
  if(c.action!=='pet'&&c.action!=='rules')assert.match(c.requestId,/^[0-9a-f-]{36}$/,'every action that changes something carries a request id');
  let last;
  if(c.action==='plant'){status={...status,plots:status.plots.map((p,i)=>c.plots.includes(i)?{crop:c.crop,at:now,ready:now+4*hour}:p),bag:{...status.bag,['s:'+c.crop]:status.bag['s:'+c.crop]-c.plots.length}};last=ev('plant','种下了朱焰果。')}
  else if(c.action==='water'){status={...status,plots:status.plots.map((p,i)=>p&&c.plots.includes(i)?{...p,ready:now+3*hour,watered:true}:p)};last=ev('water','浇了水，快了 1 小时。')}
  else if(c.action==='harvest'){status={...status,plots:status.plots.map((p,i)=>c.plots.includes(i)?null:p),bag:{...status.bag,zhuyan:status.bag.zhuyan+2}};last=ev('harvest','收了 2 个朱焰果。',{gains:{zhuyan:2}})}
  else if(c.action==='game'){status={...status,games:{...status.games,[c.game]:status.games[c.game]+1},bag:{...status.bag,stone:1}};last=ev('game','古洞挖宝 '+c.score+' 分：得到灵石碎片 ×1。',{tier:1,gains:{stone:1}})}
  else if(c.action==='feed'){status={...status,bag:{...status.bag,zhuyan:status.bag.zhuyan-1},pets:status.pets.map(p=>({...p,fed:p.fed+1}))};last=ev('feed','小火吃了 1 个朱焰果，亲密 +12。',{affinity:12})}
  else if(c.action==='brew'){status={...status,potions:{...status.potions,[c.pill]:status.potions[c.pill]+c.count}};last=ev('brew','存好')}
  else if(c.action==='use'){status={...status,potions:{...status.potions,[c.pill]:status.potions[c.pill]-1}};last=ev('use','服好')}
  else if(c.action==='mark'){status={...status,marks:[...status.marks,c.mark]};last=ev('mark','发现了地标。',{gains:{'s:chizhi':2}})}
  else return new Response(JSON.stringify({error:'400: 不认识的动作'}),{status:400});
  return new Response(JSON.stringify({...status,last}),{status:200});
 }
 return new Response(JSON.stringify(status),{status:200});
};
let ui,exits=0;const went=[];
const page=()=>text(ui.toJSON());
const buttons=()=>ui.root.findAllByType('button');
const button=t=>buttons().find(b=>text(b)===t||String(b.props['aria-label']??'')===t)??buttons().find(b=>text(b).includes(t));
const tap=async t=>{const b=button(t);assert.ok(b,'button '+t);assert.ok(!b.props.disabled,t+' is enabled');await act(async()=>{b.props.onClick()});await flush()};
const has=cls=>ui.root.findAll(n=>typeof n.type==='string'&&String(n.props.className??'').split(' ').includes(cls)).length>0;
const mount=async(props={})=>{if(ui)await act(()=>ui.unmount());await act(async()=>{ui=create(React.createElement(PetWorld,{actor:'me',onExit:()=>exits++,onGo:to=>went.push(to),...props}))});await flush()};
try{
 // a phone held upright: the rotate prompt covers the world; the fallback button shows it sideways instead
 upright=true;await mount();
 assert.ok(has('pw-rotate')&&page().includes('把手机横过来')&&page().includes('自动旋转'));
 await tap('全屏横着显示');assert.ok(!has('pw-rotate')&&has('pw-forced'),'no fullscreen here: falls back to turning the page sideways');
 // real fullscreen hides the phone's clock and battery, then locks landscape. The page goes fullscreen, not the world's <dialog>
 // (Chrome refuses a dialog), and the world is shown again so it sits above the page; a refused lock or no fullscreen says false
 {
  const asked=[],root=document.documentElement,world={open:true,close:()=>asked.push('close'),showModal:()=>asked.push('show')};
  root.requestFullscreen=o=>{asked.push(['full',o?.navigationUI]);document.fullscreenElement=root;return Promise.resolve()};
  window.screen={orientation:{lock:d=>{asked.push(['lock',d]);return Promise.resolve()}}};
  assert.equal(await goFullscreen(world),true);assert.deepEqual(asked,[['full','hide'],'close','show',['lock','landscape']]);
  assert.equal(await goFullscreen(world),true,'already fullscreen: only locks again');assert.equal(asked.length,5);
  window.screen={orientation:{lock:()=>Promise.reject(new Error('no'))}};document.fullscreenElement=null;
  assert.equal(await goFullscreen(world),false,'fullscreen but the lock is refused');
  root.requestFullscreen=()=>Promise.reject(new Error('needs a tap'));document.fullscreenElement=null;
  assert.equal(await goFullscreen(world),false);assert.equal(await goFullscreen(null),false);
  delete root.requestFullscreen;assert.equal(await goFullscreen(world),false,'no fullscreen at all (iPhone)');
  window.screen={};document.fullscreenElement=null;
 }
 upright=false;await mount();assert.ok(!has('pw-rotate'));
 assert.deepEqual(calls,['GET','GET'],'read once on entry, no polling');

 // first visit: three pages, then never again for this account on this device
 assert.ok(page().includes('新玩法 · 1/3')&&page().includes('摇杆'));
 await tap('下一步');assert.ok(page().includes('2/3')&&page().includes('不能卖成灵兽币'));
 await tap('下一步');assert.ok(page().includes('3/3')&&page().includes('灵泉垂钓'));
 await tap('进入世界');assert.ok(!page().includes('新玩法 ·'));
 await mount();assert.ok(!page().includes('新玩法 ·'),'the guide shows once');

 // the top row: where, coins, tools; a member (and a deputy: the server sends no canEdit) has no 宗主 button
 assert.ok(page().includes('500 灵兽币'));assert.ok(button('地图')&&button('背包')&&button('规则')&&button('离开'));assert.ok(!button('宗主'),'no owner button without canEdit');
 await tap('规则');
 assert.ok(page().includes('世界里不产灵兽币')&&page().includes('不能卖，也不能送人')&&page().includes('每个小游戏每天前 5 次有奖励')&&page().includes('每周最多 14 颗')&&page().includes('300、600、1000、1500、2000、3000'));
 await tap('关闭');

 // the scene: entering a place gives its hint once; 「互动」 says what it will do
 await scene({type:'pw:ready'});
 await scene({type:'pw:zone',zone:'farm'});assert.ok(page().includes('自家灵田')&&has('pw-hint'));
 assert.equal(String(button('互动（走到东西旁边再按）').props.disabled),'true');
 await scene({type:'pw:near',target:{kind:'plot',id:0}});assert.ok(button('互动：种下'));
 await tap('互动：种下');assert.ok(page().includes('种什么')&&page().includes('种朱焰果'));
 await tap('种朱焰果');assert.deepEqual(calls.at(-1).plots,[0]);assert.equal(calls.at(-1).crop,'zhuyan');assert.ok(has('pw-toast')&&page().includes('种下了朱焰果'));
 assert.ok(button('互动：浇水'));await tap('互动：浇水');assert.equal(calls.at(-1).action,'water');
 assert.ok(button('互动：看看'));await tap('互动：看看');assert.ok(page().includes('已经浇过水了'));await tap('关闭');
 // ripe: harvest at the plot
 status={...status,plots:status.plots.map(p=>p&&{...p,ready:now-1})};await mount();await scene({type:'pw:ready'});
 assert.ok(page().includes('1 块熟了'));
 await scene({type:'pw:near',target:{kind:'plot',id:0}});await tap('互动：收获');assert.equal(calls.at(-1).action,'harvest');assert.equal(status.bag.zhuyan,5);
 // the 7th plot is the sign: buying it asks first
 await scene({type:'pw:near',target:{kind:'plot',id:6}});await tap('互动：开垦');assert.ok(page().includes('花 300 灵兽币开垦第 7 块灵田？'));await tap('取消');
 // the well with nothing to water says so without a request
 const before=calls.length;await scene({type:'pw:near',target:{kind:'site',id:'well'}});await tap('互动：给灵田浇水');assert.equal(calls.length,before);assert.ok(page().includes('没有要浇水的灵田'));

 // a minigame: start card with the first-time hint, play, one settle, the result card
 await scene({type:'pw:near',target:{kind:'site',id:'dig'}});await tap('互动：挖宝');
 assert.ok(page().includes('古洞挖宝')&&page().includes('第一次玩')&&page().includes('今天还有 5 次有奖励'));
 // three caves to choose from; the deeper one is a wider board
 assert.ok(button('浅洞')&&button('深洞')&&button('秘洞'));
 await tap('深洞');await tap('开始');
 const cells=()=>ui.root.findAll(n=>n.type==='button'&&String(n.props.className??'').includes('pw-dig-cell'));
 const is=(c,k)=>String(c.props.className).split(' ').includes(k);
 assert.equal(cells().length,96);assert.ok(button('收工结算').props.disabled,'nothing to settle before the first dig');
 assert.ok(button('退出')&&button('挖开'),'the game has its own bar');
 // the first dig is safe and opens an area with the numbers round it
 await act(async()=>{cells()[40].props.onClick()});
 const dug=()=>cells().filter(c=>is(c,'open')).length;
 assert.ok(dug()>=15&&dug()<=35,'the first dig opens '+dug()+' cells');assert.ok(!cells().some(c=>is(c,'trap')));
 assert.ok(cells().some(c=>is(c,'open')&&/^[1-8]$/.test(text(c))),'numbers at the edge of the opening');
 // flags: 插旗 mode, the right button, and a long press all plant one; a flagged cell is not dug
 const shut=()=>cells().findIndex(c=>!is(c,'open')&&!is(c,'flag'));
 const a=shut();await tap('挖开');assert.ok(button('插旗').props['aria-pressed']);
 await act(async()=>{cells()[a].props.onClick()});assert.ok(is(cells()[a],'flag'));assert.ok(page().includes('17'),'18 cave-ins less one flag');
 await tap('插旗');
 const was=dug();await act(async()=>{cells()[a].props.onClick()});assert.equal(dug(),was,'a tap on a flag does nothing');
 const b=shut();await act(async()=>{cells()[b].props.onContextMenu({preventDefault(){}})});assert.ok(is(cells()[b],'flag'));
 await act(async()=>{cells()[b].props.onContextMenu({preventDefault(){}})});assert.ok(!is(cells()[b],'flag'),'again takes it out');
 const c=shut();await act(async()=>{cells()[c].props.onPointerDown()});
 await act(async()=>{const hold=queue.filter(t=>t.ms===380);queue=queue.filter(t=>t.ms!==380);hold.forEach(t=>t.f())});
 assert.ok(is(cells()[c],'flag'),'a long press plants a flag');
 await act(async()=>{cells()[c].props.onClick()});assert.ok(is(cells()[c],'flag'),'the click that ends the long press does not dig');
 const games=()=>calls.filter(c=>c.action==='game');
 assert.equal(games().length,0);
 await tap('收工结算');
 // the count-up before settling lasts until a round's shortest time (3s for 深洞)
 await act(async()=>{const run=queue.filter(t=>t.ms<=3000);queue=queue.filter(t=>t.ms>3000);run.forEach(t=>t.f())});
 await flush();
 assert.equal(games()[0].level,'deep');
 assert.ok(page().includes('深洞')&&page().includes('用时')&&page().includes('今天还剩 4 次有奖励'));
 assert.equal(games().length,1,'the score is sent once');assert.equal(games()[0].game,'dig');assert.ok(games()[0].score>=0&&games()[0].score<=9);
 assert.ok(page().includes('灵石 ×1')&&page().includes('小有收获')&&button('再来一局'));
 await tap('回到世界');
 await scene({type:'pw:near',target:{kind:'site',id:'dig'}});await tap('互动：挖宝');assert.ok(!page().includes('第一次玩')&&page().includes('今天还有 4 次有奖励'));await tap('不玩了');

 // feeding the pet that follows: its own element is marked
 await scene({type:'pw:near',target:{kind:'pet',id:'pet-a'}});await tap('互动：喂灵宠');
 assert.ok(page().includes('今天吃了 0/6 个灵田果')&&page().includes('亲密 +12 · 爱吃'));
 assert.ok(button('喂 5 个'),'one request can feed as many as it has, up to what is left today');
 await tap('喂 1 个');assert.equal(calls.at(-1).action,'feed');assert.equal(calls.at(-1).crop,'zhuyan');assert.ok(page().includes('今天吃了 1/6'));
 await tap('喂 4 个');assert.equal(calls.at(-1).action,'feed');assert.equal(calls.at(-1).count,4);await tap('关闭');

 // a landmark: found once, then only its card
 await scene({type:'pw:near',target:{kind:'mark',id:marks[0].id}});await tap('互动：查看地标');
 assert.equal(calls.at(-1).mark,marks[0].id);assert.ok(page().includes('新发现')&&page().includes(marks[0].name));await tap('关闭');

 // the map: places never walked are grey (kept on this device by the scene); all walked, none is
 await tap('地图');const grey=()=>ui.root.findAll(n=>n.type==='g'&&n.props.className==='pw-map-fog')[0].findAllByType('rect').length;
 assert.equal(grey(),80,'nothing walked yet: every row of the 96×80 map is fog');await tap('关闭');
 store.set('yulin-world-fog-3:me',Buffer.from(new Uint8Array(96*80/8).fill(255)).toString('base64'));
 await tap('地图');assert.equal(grey(),0);await tap('关闭');

 // a house of the 灵宠园: leaves the world for that page; coin or pet actions wake the club refresh on the way out
 await scene({type:'pw:near',target:{kind:'site',id:'treasury'}});await tap(button('互动：去宝阁')?'互动：去宝阁':'互动');assert.deepEqual(went,['treasure']);
 await tap('离开');assert.equal(exits,1);
 await act(()=>ui.unmount());ui=null;assert.ok(fired.includes('yulin:club-stale'),'the 灵宠园 reads coins and pets again after feeding');

 // 练习局不发请求，选目标和换路线也不发请求。正式局保持原结算。
 status={...base(),basis:'1.0.2035-03-25',zones:['cave'],bag:{zhuyan:5,wudao:1,dust:1,rainbow:1,chizhi:12,yuehua:6,goldfish:4,iron:4},
  potions:{...base().potions,regen:2,raid:1}};
 await mount();await scene({type:'pw:ready'});
 const startN=calls.length;
 await tap('引路');await tap('炼悟道丹');assert.ok(has('pw-tracking')&&page().includes('花台')&&page().includes('蝶粉'));
 await tap('地图');assert.ok(page().includes('换个目标'));await tap('关闭');await tap('停止引路');
 await tap('背包');await tap('开启蝶光伴行');assert.ok(page().includes('收起蝶光伴行'));await tap('关闭');
 await scene({type:'pw:near',target:{kind:'site',id:'dig'}});await tap('互动：挖宝');await tap('先练一局');
 await act(async()=>{cells()[35].props.onClick()});assert.ok(cells().some(t=>/ open/.test(t.props.className)),'the practice round is the same minesweeper');
 await tap('收工结算');assert.ok(page().includes('练习')&&page().includes('本机显示'));await tap('回到世界');
 // 第三轮的两个小游戏：开局卡有玩法、第一次玩的提示和练习局；和山谷里的人说话不发请求
 await scene({type:'pw:near',target:{kind:'site',id:'hop'}});await tap('互动：踏波');
 assert.ok(page().includes('镜湖踏波')&&page().includes('第一次玩')&&page().includes('14 / 28 / 44')&&button('先练一局')&&button('开始'));await tap('不玩了');
 await scene({type:'pw:near',target:{kind:'site',id:'star'}});await tap('互动：观星');
 assert.ok(page().includes('雪岭观星')&&page().includes('第一次玩')&&page().includes('10 / 20 / 32')&&button('先练一局'));await tap('不玩了');
 await scene({type:'pw:near',target:{kind:'npc',id:'elder'}});await tap('互动：说话');
 await tap('规则');assert.match(page(),/每周最多/);await tap('关闭');
 assert.equal(calls.length,startN);
 await scene({type:'pw:near',target:{kind:'site',id:'alchemy'}});await tap('互动：炼丹');
 await tap('炼制上限回元丹');await tap('炼 5 颗入戒');assert.match(page(),/月华草 ×5/);await tap('确认');
 assert.equal(calls.at(-1).action,'brew');assert.equal(calls.at(-1).pill,'regen');assert.equal(calls.at(-1).count,5);
 assert.equal(calls.length,startN+1);assert.equal(status.potions.regen,7);
 await tap('背包');await tap('服用一颗');assert.match(page(),/不花灵兽币/);await tap('确认');assert.equal(calls.at(-1).action,'use');assert.equal(status.potions.regen,6);

 // 丢失响应自动重试沿用同一编号。重复点击时，页面仍只有一笔服药动作。
 const realFetch=globalThis.fetch,ids=[];
 let lose=true;
 globalThis.fetch=async (url,options)=>{
  if(options?.body){
   const cmd=JSON.parse(options.body);ids.push(cmd.requestId);
   if(lose){lose=false;throw new Error('test network')}
  }
  return realFetch(url,options);
 };
 try{
  await tap('背包');await tap('服用一颗');
  const confirm=button('确认');await act(async()=>{void confirm.props.onClick();void confirm.props.onClick()});await flush();
  assert.equal(ids.length,2);assert.equal(ids[0],ids[1]);assert.equal(status.potions.regen,5);
 }finally{globalThis.fetch=realFetch}
 // 切换到下一天时仅补读一回。相同的前台事件不能再发一次请求。
 const wall=Date.now;
 try{
  const prev=calls.length;
  Date.now=()=>now+7*hour;
  status={...status,now:Date.now(),resetAt:Date.now()+22*hour,day:'2035-03-26'};
  await act(async()=>{for(const handler of listeners.pageshow??[]){handler();handler()}});await flush();
  assert.equal(calls.length,prev+1);assert.equal(calls.at(-1),'GET');
  await act(async()=>{for(const handler of listeners.pageshow??[])handler()});await flush();
  assert.equal(calls.length,prev+1);
 }finally{Date.now=wall;status=base()}

 // only the owner's status carries canEdit
 status={...status,canEdit:true};await mount();assert.ok(button('宗主'));await tap('宗主');assert.ok(page().includes('每周炼丹上限')&&button('保存'));
 await act(()=>ui.unmount());ui=null;

 // the 灵宠园 has one entry
 const data={me:{id:'me'},treasureShop:{balance:0,petBalance:600,pets:{items:[],nest:null,pills:0,pillPrice:500,eggPrice:300,quicken:{name:'催灵火',price:200,held:0},holdLimit:26,storage:[],waiting:[],eggOdds:[{kind:'qing',chance:0.8},{kind:'dragon',chance:0.2}],canClaim:false,warmedToday:false,giftKinds:[]}}};
 await act(async()=>{ui=create(React.createElement(PetHome,{data,open:()=>{},run:async()=>{}}))});
 assert.equal(buttons().filter(b=>text(b).includes('进入灵兽世界')).length,1);
 assert.equal(ui.root.findAll(n=>n.type==='dialog').length,0,'nothing of the world is loaded before the entry is used');
 await act(async()=>{button('进入灵兽世界').props.onClick();await new Promise(r=>realSet(r,20))});await flush();
 assert.ok(ui.root.findAll(n=>n.type==='dialog'&&n.props['aria-label']==='灵兽世界').length===1);
 await tap('离开');assert.equal(ui.root.findAll(n=>n.type==='dialog').length,0);assert.ok(button('进入灵兽世界'));
 await act(()=>ui.unmount());

 // the phone's Back: in the world it only closes the world (the 灵宠园 stays); after walking into 藏书阁 it opens the world again
 const opened=[],dismissed=[],nav={openDialog:(id,close)=>opened.push({id,close}),dismissDialog:id=>dismissed.push(id)};
 const worldOpen=()=>ui.root.findAll(n=>n.type==='dialog'&&n.props['aria-label']==='灵兽世界').length===1;
 const enter=async()=>{await act(async()=>{button('进入灵兽世界').props.onClick();await new Promise(r=>realSet(r,20))});await flush()};
 await act(async()=>{ui=create(React.createElement(ClubNavigationContext.Provider,{value:nav},React.createElement(PetHome,{data,open:()=>{},run:async()=>{}})))});
 await enter();assert.ok(worldOpen());assert.equal(opened.length,1,'the world is one step in the history');
 await act(async()=>{opened[0].close()});await flush();assert.ok(!worldOpen()&&button('进入灵兽世界'),'Back closes the world and stays in the 灵宠园');
 await enter();assert.equal(opened.length,2);
 await scene({type:'pw:near',target:{kind:'site',id:'library'}});await tap(button('互动：看图鉴')?'互动：看图鉴':'互动');
 assert.ok(!worldOpen());assert.ok(dismissed.includes(opened[1].id),'leaving by a house drops the world step');
 assert.equal(opened.length,3,'the 图鉴 remembers the way back');
 assert.ok(button('回灵兽世界'),'a button on the page goes back too');
 await act(async()=>{opened[2].close();await new Promise(r=>realSet(r,20))});await flush();assert.ok(worldOpen(),'Back from the 图鉴 goes into the world again');
 assert.ok(!button('回灵兽世界'));
 // 宝阁 in the world is the 灵宠园 shop; the button takes you back
 await scene({type:'pw:near',target:{kind:'site',id:'treasury'}});await tap(button('互动：去宝阁')?'互动：去宝阁':'互动');
 assert.ok(!worldOpen()&&ui.root.findAll(n=>n.props?.['data-pet-tab']==='shop'&&n.props['aria-selected']===true).length===1,'the shop tab is shown');
 await tap('回灵兽世界');assert.ok(worldOpen());
 await act(()=>ui.unmount());
 console.log('PASS 灵兽世界 UI: rotate prompt and sideways fallback, one read on entry, guide once, rules, no 宗主 button without canEdit, zone hint, plant/water/harvest/expand/well by 互动, a minigame settles once, feeding, landmark card, map fog, house exit, club refresh on leaving, owner settings, the one entry in the 灵宠园');
}finally{globalThis.setTimeout=realSet}
