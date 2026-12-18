import assert from 'node:assert/strict';
import {build} from 'esbuild';import {mkdirSync} from 'node:fs';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';import React,{act} from 'react';import renderer from 'react-test-renderer';

// 灵宠约战的对战房间 (app/pet-duel-room.tsx) and the 约战 block (app/pet-duel.tsx): get a ticket, join by WebSocket, pick in
// order, take a turn (and not out of turn), switch, see the result; look for an opponent and meet one. The duels come from
// the real engine.
mkdirSync('.test-output',{recursive:true});
await build({stdin:{contents:"export {default as Room} from './app/pet-duel-room.tsx';export {DuelBlock} from './app/pet-duel.tsx';export {startDuel,applyDuelMove,forfeitDuel} from './lib/domain/pet-duel-rules.ts';export {petMaxHp} from './lib/domain/pet-battle-rules.ts';export {duelRoomNow} from './lib/client/pet-duel.ts';",resolveDir:resolve('.'),loader:'ts'},
 outfile:'.test-output/pet-duel-ui.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',external:['react','react-dom','react-test-renderer'],loader:{'.css':'empty'},logLevel:'warning'});
const {Room,DuelBlock,startDuel,applyDuelMove,forfeitDuel,petMaxHp,duelRoomNow}=await import(pathToFileURL(resolve('.test-output/pet-duel-ui.mjs')).href);
const prior=globalThis.IS_REACT_ACT_ENVIRONMENT;globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const text=n=>typeof n==='string'||typeof n==='number'?String(n):Array.isArray(n)?n.map(text).join(''):n?.children?.map(text).join('')??'';

// the browser side: a ticket from /api/pet-duel, then one socket
const sockets=[],tickets=[];
globalThis.location={origin:'http://club.example'};globalThis.addEventListener??=()=>{};globalThis.removeEventListener??=()=>{};
const json=b=>new Response(JSON.stringify(b),{status:200});
globalThis.fetch=async(url,init)=>{
 if(url==='/api/pet-duel/match')return init?.method==='POST'?(tickets.push([url,JSON.parse(init.body)]),json({url:'/api/pet-duel/match-ws?t=m'})):json({waiting:{1:0,2:1,3:0}});
 tickets.push([url,JSON.parse(init.body)]);return json({url:'/api/pet-duel/ws?duel=d1&t=tok'});
};
const visibility=new Set();
globalThis.document={visibilityState:'visible',addEventListener:(name,fn)=>{if(name==='visibilitychange')visibility.add(fn)},removeEventListener:(name,fn)=>{if(name==='visibilitychange')visibility.delete(fn)}};
globalThis.WebSocket=class{constructor(url){this.url=url;this.sent=[];sockets.push(this);queueMicrotask(()=>this.onopen?.())}send(m){this.sent.push(m)}close(){this.closed=true}};
globalThis.confirm=()=>true;
const ws=()=>sockets.at(-1),moves=()=>ws().sent.filter(m=>m!=='ping').map(m=>JSON.parse(m));
const f=(kind,name,stage='adult')=>{const max=petMaxHp(kind,stage,5);return {kind,stage,level:5,hp:max,max,petId:kind,name}};
const now=Date.now();
const view=(fields)=>({t:'room',you:0,phase:'waiting',size:2,names:['阿青','阿虎'],present:[true,false],absent:[null,null],deadline:null,roster:[],picked:[false,false],settled:false,coins:0,note:null,now,...fields});
const say=async m=>act(async()=>{ws().onmessage({data:JSON.stringify(m)})});

let ui,done=0;const closed=[];
const buttons=()=>ui.root.findAllByType('button'),button=s=>buttons().find(b=>text(b).includes(s)),page=()=>text(ui.toJSON());
try{
 await act(async()=>{ui=renderer.create(React.createElement(Room,{duelId:'d1',onClose:()=>closed.push(1),onDone:()=>done++}))});
 assert.deepEqual(tickets[0],['/api/pet-duel',{duelId:'d1'}]);assert.equal(ws().url,'ws://club.example/api/pet-duel/ws?duel=d1&t=tok');
 assert.ok(page().includes('正在进入房间'));
 await say(view({}));assert.ok(page().includes('等阿虎进入房间'),page());

 // picking: in the order tapped, only `size` of them, then sent
 await say(view({phase:'picking',present:[true,true],deadline:now+20000,roster:[f('tiger','大白'),f('fire','焰团'),f('qing','小青')]}));
 assert.ok(page().includes('选 2 只出战'));assert.ok(page().includes('20 秒'),page());
 assert.equal(button('就这 2 只').props.disabled,true);
 await act(()=>button('焰团').props.onClick());await act(()=>button('大白').props.onClick());await act(()=>button('小青').props.onClick());
 assert.ok(page().includes('1. 焰团')&&page().includes('2. 大白')&&!page().includes('3. '),'two at most, in order');
 await act(()=>button('就这 2 只').props.onClick());assert.deepEqual(moves().at(-1),{t:'pick',pets:['fire','tiger']});
 await say(view({phase:'picking',present:[true,true],deadline:now+20000,picked:[true,false]}));assert.ok(page().includes('已经选好了，等阿虎选'));

 // 对战中即使用了新版前端，也按房间的开局版本显示招式、护身状态和半血提示。
 for(const [bv,twins,wall,tide,low] of [[66,'0.65',25,'1.3','1.65'],[67,'0.65',25,'1.3','1.65'],[68,'0.65',25,'1.3','1.65'],[69,'0.75',35,'1.55','1.90']]){
  const duel=startDuel([{playerId:'p1',pets:[f('pearlcat','珠珠','ascend')]},{playerId:'p2',pets:[f('tiger','虎')]}],29,bv);
  const me=duel.sides[0].pets[0];
  duel.turn=0;me.hp=Math.floor(me.f.max/2);me.pearlWall=true;
  await say(view({phase:'fighting',size:1,present:[true,true],deadline:now+20000,duel}));
  assert.equal(page().includes('逆潮珠就绪 · 醒珠就绪'),bv>=69);
  assert.ok(page().includes('抱珠减伤 '+wall+'%')&&page().includes('半血强化 · 基础 ×'+low));
  assert.ok(text(button('双珠戏浪')).includes('每次伤害 ×'+twins));
  assert.ok(text(button('抱珠护身')).includes('直击伤害减少 '+wall+'%'));
  assert.ok(text(button('碎月潮')).includes('伤害 ×'+tide+'。'));
 }

 // 满图白泽在约战中能看见双方层数和本次可选的两种强化。
 const book=startDuel([{playerId:'p1',pets:[f('baize','小白','ascend')]},{playerId:'p2',pets:[f('psyduck','小鸭')]}],3);
 book.turn=0;book.sides[0].pets[0].insight=2;
 await say(view({phase:'fighting',size:1,present:[true,true],deadline:now+20000,duel:book}));
 assert.ok(page().includes('白泽图 2/2')&&page().includes('火系 · 被克 ×')&&!page().includes('洞悉万物不减'),page());
 assert.ok(button('破妄·照骨')&&button('破妄·归元印')&&button('破妄·万象天诛')&&page().includes('减伤 30%'));
 await say(view({phase:'fighting',size:1,present:[true,true],deadline:now+20000,duel:{...book,bv:48}}));
 assert.ok(page().includes('无视克制减伤'),page());
 const oldBook={...book,bv:44};
 await say(view({phase:'fighting',size:1,present:[true,true],deadline:now+20000,duel:oldBook}));
 assert.ok(!page().includes('减伤 30%'));
 assert.ok(button('破妄·昆仑神火')&&button('回春·知万物'));

 // the fight: my turn shows my skills and the switch; theirs shows neither
 const st=startDuel([{playerId:'p1',pets:[f('fire','焰团'),f('tiger','大白')]},{playerId:'p2',pets:[f('qing','阿翠'),f('water','水水')]}],3);
 st.turn=0;
 await say(view({phase:'fighting',present:[true,true],deadline:now+20000,duel:st}));
 assert.ok(page().includes('轮到你出招'),page());assert.ok(page().includes('你的焰团')&&page().includes('阿虎的阿翠'));
 assert.ok(page().includes('火系 · 克制 ×')&&page().includes('无属性'),'火招克制对方、普通攻击无属性 (v52)');
 assert.ok(button('换上大白'),'switching is offered');
 assert.equal(button('跳过'),undefined);
 const sentBefore=moves().length;
 for(const rate of [1,2,3])await act(()=>button(rate+' 倍速').props.onClick());
 assert.ok(button('1 倍速'));assert.equal(moves().length,sentBefore,'倍速不发出招消息');
 globalThis.confirm=()=>false;
 await act(()=>button('投降').props.onClick());assert.equal(moves().length,sentBefore,'取消投降');
 globalThis.confirm=()=>true;
 const skill=buttons().find(b=>b.props.className==='secondary');
 await act(()=>skill.props.onClick());assert.equal(moves().at(-1).t,'move');assert.equal(moves().at(-1).move.type,'skill');
 applyDuelMove(st,0,moves().at(-1).move);
 await say(view({phase:'fighting',present:[true,true],deadline:now+20000,duel:st,absent:[null,now]}));
 assert.ok(page().includes('等阿虎出招'));assert.ok(!button('换上大白'),'no moves out of turn');
 assert.ok(page().includes('阿虎离开了房间'),'an absent opponent is flagged');
 assert.equal(ui.root.findAllByProps({className:'pd-log'}).length,0,'打的时候不显示对战记录');assert.equal(button('查看对战记录'),undefined);
 // the move is acted out on the stage: its name, then the damage floating over the other pet
 const hitStep=st.steps.at(-1),cls=n=>ui.root.findAll(x=>typeof x.props.className==='string'&&x.props.className.split(' ').includes(n));
 assert.equal(text(cls('pd-banner')[0]),hitStep.name,'the name of the move');
 const wait=ms=>act(async()=>{await new Promise(r=>setTimeout(r,ms))});
 // the number pops up when the move lands (0.44 s)
 await wait(520);
 const dmg=hitStep.hits[0];assert.ok(cls('pd-fx').some(x=>text(x).includes(dmg.miss?'失手':`-${dmg.damage}`)),'the damage floats up');
 assert.ok(ui.root.findAllByType('iframe')[0].props.src.startsWith('/lingchong/arena.html?a=fire&as=adult&b=qing'),'mine on the left');
 await wait(1300);assert.equal(cls('pd-banner').length,0,'done acting');
 // 对面从右侧出招，三击分别被我方闪避、自己失手、命中我方。
 st.steps.push({...hitStep,n:hitStep.n+1,by:1,move:'storm',name:'连击',hits:[
  {damage:0,miss:true,missReason:'dodge'},{damage:0,miss:true,missReason:'accuracy'},{damage:12}
 ]});
 await say(view({phase:'fighting',present:[true,true],deadline:now+20000,duel:st}));
 await wait(520);
 const floats=cls('pd-fx').map(x=>[text(x),x.props.className.split(' ').includes('right')]);
 assert.deepEqual(floats,[['闪避',false],['失手',true],['-12',false]]);
 await wait(900);
 await act(()=>button('投降').props.onClick());
 assert.deepEqual(moves().at(-1),{t:'forfeit'});

 // they give up: I win, the result is saved, then closing
 forfeitDuel(st,1,'forfeit');
 await say(view({phase:'over',present:[true,true],duel:st,settled:true,coins:0}));
 assert.ok(page().includes('胜负揭晓中'),'the last move plays before the result');await wait(600);
 assert.ok(page().includes('你赢了！')&&page().includes('认输'),page());assert.equal(done,1,'the club data is refreshed once the result is in');
 assert.equal(button('投降'),undefined,'已结束的对战不能再投降');
 // 对战记录打完才看：先收着，点开是整场每一步，再点收起
 assert.equal(ui.root.findAllByProps({className:'pd-log'}).length,0);
 await act(()=>button('查看对战记录').props.onClick());
 {const log=ui.root.findByProps({className:'pd-log'});assert.equal(log.findAllByType('li').length,st.steps.length,'整场每一步');
  assert.ok(text(log).includes('你的焰团用'));assert.ok(text(log).includes('我方闪避、失手、12'),text(log))}
 await act(()=>button('收起对战记录').props.onClick());assert.equal(ui.root.findAllByProps({className:'pd-log'}).length,0);
 await say(view({phase:'over',present:[true,true],duel:st,settled:true,coins:0}));assert.equal(done,1,'only once');
 await act(()=>button('关闭').props.onClick());assert.equal(closed.length,1);
 await act(()=>ui.unmount());

 // 自己出招的同一对战面板：页面按原招式编号提交；重进房间从服务器快照读当前石板。
 const plates=startDuel([{playerId:'p1',pets:[f('arceus','天衡','ascend')]},{playerId:'p2',pets:[f('baize','小白','ascend')]}],3);
 plates.turn=0;
 const revisit=async duel=>{
  await act(async()=>{ui=renderer.create(React.createElement(Room,{duelId:'battle:plate',onClose:()=>{},onDone:()=>{}}))});
  await say(view({phase:'fighting',size:1,present:[true,true],deadline:now+20000,duel}));
 };
 await revisit(plates);
 assert.ok(page().includes('水滴石板 · 召唤石碑攻击 · 提升防御')&&page().includes('五曜碑灵 · 水系'));
 assert.ok(page().includes('基础回复 30% 气血')&&page().includes('攻击 +20%'));
 await act(()=>button('万象石板').props.onClick());
 assert.deepEqual(moves().at(-1),{t:'move',move:{type:'skill',skill:'jade'}});
 applyDuelMove(plates,0,moves().at(-1).move);
 applyDuelMove(plates,1,{type:'skill',skill:'edict'});
 await act(()=>ui.unmount());await revisit(plates);
 // 「石板护身」只写在对战记录里，打的时候不显示（打完点「查看对战记录」）
 for(const note of ['五曜碑灵 · 水系','水滴石板','破障就绪','水系 · 克制 ×1.3','破障 · 命中 ×1.5'])assert.ok(page().includes(note),note+': '+page());
 assert.ok(!page().includes('石板护身'));
 await act(()=>button('制裁光砾').props.onClick());
 assert.deepEqual(moves().at(-1),{t:'move',move:{type:'skill',skill:'quake'}});
 const marked=applyDuelMove(plates,0,moves().at(-1).move)[0];
 assert.equal(marked.name,'破障·水·制裁光砾');
 await act(()=>ui.unmount());
 const older=startDuel([{playerId:'p1',pets:[f('arceus','天衡')]},{playerId:'p2',pets:[f('baize','小白')]}],3,47);older.turn=0;
 await revisit(older);
 assert.ok(button('宇宙力量')&&!button('万象石板')&&!page().includes('破障'));
 await act(()=>ui.unmount());

 // the 约战 block: pick a size (someone waits for 2 against 2), look for an opponent, wait, meet, into the room
 const battle={block:null,busy:false,opponents:[],duel:{sizes:[1,2,3],roster:2,current:null,incoming:[],logs:[]}};
 await act(async()=>{ui=renderer.create(React.createElement(DuelBlock,{battle,run:async()=>{},busy:false}))});
 await act(async()=>{await new Promise(r=>setTimeout(r,0))});
 // the sizes are buttons (宗主 2026-12-11), each saying how many wait for it
 const sizes=ui.root.find(n=>n.type==='div'&&n.props['aria-label']==='比几只').findAllByType('button');
 assert.deepEqual(sizes.map(b=>text(b.findByType('b'))),['1 对 1','2 对 2'],'no more than the pets I can field');
 assert.ok(text(sizes[1]).includes('1 人在等'),text(sizes[1]));assert.ok(page().includes('现在有人在找对手：2 只对 2 只 1 人'));
 await act(()=>sizes[1].props.onClick());assert.equal(ui.root.find(n=>n.type==='div'&&n.props['aria-label']==='比几只').findAllByType('button')[1].props['aria-pressed'],true);
 await act(async()=>{button('开始匹配').props.onClick()});await act(async()=>{await new Promise(r=>setTimeout(r,0))});
 assert.deepEqual(tickets.at(-1),['/api/pet-duel/match',{size:2}]);assert.equal(ws().url,'ws://club.example/api/pet-duel/match-ws?t=m');
 assert.ok(page().includes('约战匹配 · 2 只对 2 只')&&page().includes('正在进入匹配大厅'));
 await say({t:'waiting',size:2,since:Date.now()-5000,waiting:{1:0,2:2,3:0},now:Date.now()});
 assert.ok(page().includes('已等 5 秒'),page());assert.ok(page().includes('还有 1 人也在等'));
 await say({t:'matched',duelId:'d9'});
 assert.equal(duelRoomNow(),'d9','into the room');assert.ok(!page().includes('约战匹配'),'the search closes');
 // giving up: the lobby is told, and a timeout says so
 await act(async()=>{button('开始匹配').props.onClick()});await act(async()=>{await new Promise(r=>setTimeout(r,0))});
 const searching=ws();await act(async()=>button('不等了').props.onClick());
 assert.deepEqual(searching.sent.filter(m=>m!=='ping'),['cancel']);assert.ok(searching.closed);
 await act(async()=>{button('开始匹配').props.onClick()});await act(async()=>{await new Promise(r=>setTimeout(r,0))});
 await say({t:'timeout'});assert.ok(page().includes('3 分钟内没有匹配到对手'));await act(async()=>button('知道了').props.onClick());
 assert.ok(!page().includes('约战匹配'));
 await act(()=>ui.unmount());
 // 人数栏在屏幕内、标签页在前台且没有进行中的约战时才查询。恢复立即取一次，离开取消。
 const realFetch=globalThis.fetch,observers=[],requests=[];
 globalThis.IntersectionObserver=class{constructor(cb){this.update=on=>cb([{isIntersecting:on}]);observers.push(this)}observe(){}disconnect(){this.closed=true}};
 globalThis.fetch=async(url,init)=>{assert.equal(url,'/api/pet-duel/match');requests.push(init.signal);return new Promise(resolve=>init.signal.addEventListener('abort',()=>resolve(json({waiting:{1:99}}))))};
 const draw=(active,current=null)=>React.createElement(DuelBlock,{battle:{...battle,duel:{...battle.duel,current}},active,run:async()=>{},busy:false});
 await act(async()=>{ui=renderer.create(draw(true),{createNodeMock:()=>({})})});
 const observe=async on=>act(async()=>observers.at(-1).update(on));
 await observe(false);assert.equal(requests.length,0);
 await observe(true);await observe(true);assert.equal(requests.length,1);
 await observe(false);assert.ok(requests[0].aborted);assert.ok(!page().includes('99 人'));
 document.visibilityState='hidden';await observe(true);assert.equal(requests.length,1);
 document.visibilityState='visible';await act(async()=>visibility.forEach(fn=>fn()));assert.equal(requests.length,2);
 await act(async()=>ui.update(draw(false)));assert.ok(observers.at(-1).closed&&requests[1].aborted);
 await observe(true);assert.equal(requests.length,2,'hidden tab ignores stale callbacks');
 await act(async()=>ui.update(draw(true,{status:'pending',size:1,mine:true,toName:'对方'})));
 assert.equal(visibility.size,0);assert.equal(requests.length,2);
 await act(async()=>ui.update(draw(true)));await observe(true);assert.equal(requests.length,3);
 await act(async()=>ui.unmount());assert.ok(requests[2].aborted);assert.equal(visibility.size,0);
 // 虚构时钟下只统计人数查询，不触发真实匹配或向服务器发送请求。
 const schedule=globalThis.setTimeout,cancel=globalThis.clearTimeout,scheduled=new Map();
 let seq=0,waiting=0,loads=0;
 globalThis.setTimeout=(fn,ms)=>{scheduled.set(++seq,{fn,ms});return seq};
 globalThis.clearTimeout=id=>scheduled.delete(id);
 globalThis.fetch=async url=>{assert.equal(url,'/api/pet-duel/match');loads++;return json({waiting:{1:0,2:waiting,3:0}})};
 try{
  await act(async()=>{ui=renderer.create(draw(true),{createNodeMock:()=>({})})});
  await observe(true);
  const next=()=>{assert.equal(scheduled.size,1);return [...scheduled.values()][0]};
  const fire=async()=>{const {fn}=next();scheduled.clear();await act(async()=>{await fn()})};
  let elapsed=0;
  while(elapsed+next().ms<3600000){elapsed+=next().ms;await fire()}
  assert.equal(loads,62,'一小时无人匹配，原为 240 次');assert.equal(next().ms,60000);
  waiting=1;await fire();assert.equal(next().ms,15000);
  waiting=0;await fire();assert.equal(next().ms,15000);
  await fire();assert.equal(next().ms,30000);
  await observe(false);assert.equal(scheduled.size,0);
  const before=loads;await observe(true);assert.equal(loads,before+1);assert.equal(next().ms,15000);
  await act(async()=>ui.unmount());assert.equal(scheduled.size,0);
 }finally{globalThis.setTimeout=schedule;globalThis.clearTimeout=cancel;globalThis.fetch=realFetch;delete globalThis.IntersectionObserver}
 console.log('PASS pet duel ui: ticket and socket, picking in order, my turn and theirs, moves acted out on the stage, the log, the result once, matching');
}finally{globalThis.IS_REACT_ACT_ENVIRONMENT=prior}
