import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import {create} from 'react-test-renderer';

await build({stdin:{contents:"export * from './app/pet-battle';export {default as TreasureShop} from './app/treasure-shop';",resolveDir:resolve('.')},outfile:'.test-output/pet-battle-ui.mjs',banner:{js:"import {createRequire} from 'node:module';const require=createRequire(import.meta.url);"},bundle:true,platform:'node',format:'esm',jsx:'automatic',alias:{'@':resolve('.')},external:['react','react/*','react-dom','react-dom/*'],loader:{'.css':'empty','.webp':'empty','.png':'empty'},logLevel:'error'});
const {PetBattleSection,PetVitals,PetOwnerTools,TreasureShop,stakes}=await import(pathToFileURL(resolve('.test-output/pet-battle-ui.mjs')).href);
const {fight,petMaxHp,winnerHp,battleRulesVersion}=await import(pathToFileURL(resolve('.test-output/pet-battle-ui.mjs')).href).then(()=>build({entryPoints:['lib/domain/pet-battle-rules.ts'],outfile:'.test-output/pet-battle-rules.mjs',bundle:true,platform:'node',format:'esm',logLevel:'error'})).then(()=>import(pathToFileURL(resolve('.test-output/pet-battle-rules.mjs')).href));
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
globalThis.addEventListener=()=>{};globalThis.removeEventListener=()=>{};globalThis.location={origin:'https://club.example'};
const text=n=>typeof n==='string'||typeof n==='number'?String(n):Array.isArray(n)?n.map(text).join(''):n?.children?.map(text).join('')??'';
const pet=f=>({id:'p1',kind:'fire',name:'焰团',source:'draw',stage:'adult',affinity:120,level:3,hatch:6,inNest:false,carried:true,games:40,canHatch:false,canGrow:false,canAscend:false,care:{},...f});
const max=petMaxHp('fire','adult',3);
const side=(playerId,kind,stage,name)=>({playerId,petId:playerId+'-'+kind,kind,stage,level:3,hp:petMaxHp(kind,stage,3),max:petMaxHp(kind,stage,3),name});
const log=(f)=>{const attacker=side('me','fire','adult','焰团'),defender=side('B','qilin','adult',''),seed=4242,r=fight(attacker,defender,seed,f?.v??2);
 return {id:'b1',at:Date.parse('2026-12-10T18:00:00Z'),v:2,seed,attacker,defender,winner:r.winner,knockout:r.knockout,coins:r.knockout?10:0,attackerName:'我',defenderName:'阿B',side:0,...f}};
const battle=f=>({pets:{p1:{hp:max,max,full:0,wounded:false,spirit:false,wins:2,losses:1}},
 opponents:[{playerId:'B',name:'阿B',kind:'qilin',stage:'adult',level:3,hp:80,max:100,wounded:false,tired:false,busy:false},
  {playerId:'C',name:'阿C',kind:'qing',stage:'baby',level:1,hp:60,max:60,wounded:false,tired:false,busy:false,standIn:true},
  {playerId:'D',name:'阿D',kind:'water',stage:'ascend',level:4,hp:0,max:140,wounded:true,tired:false,busy:false},
  {playerId:'E',name:'阿E',kind:'fire',stage:'baby',level:1,hp:20,max:60,wounded:false,recovering:true,tired:false,busy:false}],
 battles:[],unseen:0,sortiesToday:0,sortiesWeek:1,sorties:{left:1,cap:5,next:null},limits:{sortieCap:5,sortieEvery:10,fullMinutes:60,challengedPerDay:2,rounds:12},block:null,busy:false,
 potions:{heal:{name:'回春丹',price:80},revive:{name:'还魂丹',price:300}},...f});
const data=(b,items=[pet()],balance=500)=>({treasureShop:{balance,pets:{items,battle:b}}});
let renderer;const forms=[],runs=[];
const open=(title,action,values,fields,convert,description)=>forms.push({title,action,values,fields,convert,description});
const run=async(action,payload)=>{runs.push([action,payload])};
// 斗法 is a tab of the 灵宠园 page (app/pet-home.tsx): `active` false keeps it mounted but shows nothing.
async function mount(el){if(renderer)await act(()=>renderer.unmount());await act(()=>{renderer=create(el)})}
const buttons=()=>renderer.root.findAllByType('button');
// 丹药和喂养是图标 (app/pet-items.tsx): their aria-label says what the button used to
const button=t=>buttons().find(b=>text(b).includes(t)||String(b.props['aria-label']??'').includes(t));
const page=()=>text(renderer.toJSON());
try{
 // 灵蛋管理是宗主工具的独立入口；选择与最终确认分开，重试不靠同种序号定位。
 {
  const who={id:'owner-account',isOwner:true,playerId:'me',role:'admin'};
  const kinds=['duck','feiyue','starDeer','feifei','chaoling','darkfox','pearlcat'];
  const eggs=['gift','shop','draw','raid','support'].map((source,i)=>({id:'egg-'+i,kind:'feiyue',source}));
  const alice={id:'other',name:'青竹',trueName:'南桥',enabled:true,giftablePets:kinds,revocablePets:eggs};
  const players=[alice,{id:'me',name:'小云',enabled:true},{id:'paused',name:'已停用甲',enabled:false,revocablePets:[eggs[0]],giftablePets:kinds},
   {id:'guest',name:'临时球友',guest:true,giftablePets:kinds},{id:'other-guest',name:'代报球友',guestFriendId:'guest',giftablePets:kinds},
   {id:'none',name:'无资格'},{id:'disabled',name:'已停用乙',enabled:false,giftablePets:kinds}];
  const base={...data(battle({owner:true})),me:who,players,accounts:[{id:'a',playerId:'other',email:'private@example.invalid'}],
   loginAccounts:[{accountId:'a',username:'nq01'}]};
  const view=(d=base,busy=false)=>React.createElement(PetOwnerTools,{data:d,open,busy});
  const press=async name=>{const el=buttons().find(b=>text(b)===name);assert.ok(el&&!el.props.disabled,name);await act(async()=>el.props.onClick())};
  const select=name=>renderer.root.findAll(n=>n.props.name===name&&Array.isArray(n.props.items)&&typeof n.props.change==='function')[0];
  const choices=name=>select(name).props.items.map(o=>[o.id,o.title]);
  const pick=async(name,value)=>{await act(async()=>select(name).props.change(value))};
  const people='球友',give='要赠予的灵蛋',take='要收回的灵蛋';
  for(const me of [{...who,isOwner:false},{...who,role:'member',isOwner:false}]){
   await mount(view({...base,me}));await act(()=>button('宗主工具').props.onClick());assert.ok(!button('灵蛋管理'));
  }
  await mount(view());await act(()=>button('宗主工具').props.onClick());await press('灵蛋管理');
  assert.deepEqual(choices(people).map(o=>o[0]).sort(),['me','other','paused']);
  assert.match(choices(people)[0][1],/自己/);assert.match(page(),/青竹 · 原名 南桥 · @nq01/);
  assert.doesNotMatch(page(),/@example|egg-1/);assert.ok(!select(give)&&!select(take));
  await pick(people,'other');assert.ok(button('赠予灵蛋').props.disabled);
  assert.deepEqual(choices(give).map(o=>o[0]),kinds);
  assert.deepEqual(choices(give).slice(-5).map(o=>o[1]),['星穗灵鹿','忘忧朏朏','潮铃水豚','玄曜九尾','珍珠灵猫']);
  for(const kind of [...kinds,'darkfox','pearlcat']){
   await pick(give,kind);await press('赠予灵蛋');
   const f=forms.pop();
   assert.equal(f.action,'petGift');assert.deepEqual(f.fields,[]);
   assert.match(f.description,/青竹.*南桥.*@nq01.*已有同种也可以再送/);
   assert.deepEqual(f.convert({playerId:'me',kind:'puni',extra:1}),{playerId:'other',kind});
  }
  await pick(give,'baize');assert.ok(button('赠予灵蛋').props.disabled);
  await press('回收');assert.ok(button('收回灵蛋').props.disabled);
  assert.deepEqual(choices(take).map(o=>o[0]),eggs.map(e=>e.id));
  assert.deepEqual(choices(take).map(o=>o[1].split(' · ')[1]),['宗主赠予','宝阁购买','免费领取','首领战奖励','扶持计划']);
  await pick(take,'egg-1');await press('收回灵蛋');
  const revoke=forms.pop();assert.equal(revoke.action,'petGiftRevoke');
  assert.match(revoke.description,/青竹.*宝阁购买 · 第 2 颗.*按购买时实付金额退还灵兽币/);
  assert.deepEqual(revoke.convert({playerId:'me',petId:'egg-0'}),{playerId:'other',petId:'egg-1'});
  await act(async()=>renderer.update(view({...base,players:[{...alice,revocablePets:eggs.filter(e=>e.id!=='egg-1')},...players.slice(1)]})));
  assert.ok(page().includes('第 2 颗'));assert.ok(button('收回灵蛋').props.disabled,'所选蛋已破壳或收回后不得换成同种的另一颗');
  await pick(take,'egg-2');await press('收回灵蛋');assert.match(forms.pop().description,/免费领取的蛋收回后不能再领/);
  await pick(people,'paused');assert.ok(button('赠送').props.disabled);assert.ok(select(take));
  await pick(people,'me');assert.equal(select(give).props.value,'');
  const self=choices(give).map(o=>o[0]);assert.ok(kinds.every(k=>self.includes(k)));
  assert.ok(['baize','wolf','puni','qinglong','fairy','snowpuff','lanternmouse'].every(k=>self.includes(k)),'宗主给自己也能选任何蛋（2026-12-21）');
  for(const kind of ['chaoling','darkfox','pearlcat','pearlcat','feifei','feiyue','feiyue']){
   await pick(give,kind);await press('给自己赠蛋');
   const gift=forms.pop();assert.deepEqual(gift.convert({playerId:'other'}),{playerId:'me',kind});
   assert.match(gift.description,/小云 · 自己/);
  }
  await act(async()=>renderer.update(view(base,true)));
  assert.ok(button('给自己赠蛋').props.disabled&&select(people).props.busy&&select(give).props.busy);
  await act(async()=>renderer.update(view({...base,me:{...who,id:'changed-account'}})));
  assert.ok(!select(people),'账号切换不继承旧选择');
  await press('灵蛋管理');await pick(people,'me');await press('回收');assert.match(page(),/没有可收回/);
  await act(async()=>renderer.update(view({...base,me:{...who,isOwner:false}})));
  assert.ok(!button('灵蛋管理')&&!select(people),'权限撤回时收起');
  console.log('PASS 灵蛋管理：宗主双重资格、账号与原名、自己、重复赠送、停用与来宾、五种来源、逐颗收回和刷新失效');
 }
 // 奖励栏默认收起。摘要用马德里当地日期，含跨周连续开放和秋季两个 02:xx；开场确认仍给全称。
 {
  const saved=Date.now;
  const check=async(at,winWindows,brief,fine=5,items=[pet()])=>{
   Date.now=()=>Date.parse(at);
   await mount(React.createElement(PetBattleSection,{data:data(battle({rewards:{winWindows,fine}}),items),open,run,busy:false}));
   const badge=renderer.root.findByProps({'aria-label':'胜利灵兽币时段'});
   assert.equal(badge.type,'details');assert.ok(!badge.props.open);
   assert.equal(text(badge.findByType('summary')),brief);
   assert.match(text(badge),/按服务器开场时间判断/);
   assert.match(text(badge),/时段外仍可斗法，不发胜利灵兽币/);
   assert.equal(text(badge).includes('出征输了仍按规则扣款'),fine>0);
   return badge;
  };
  try{
   const daily=[{days:[1,2,3,4,5,6,7],start:'18:00',end:'24:00'}];
   const bar=await check('2026-12-14T17:00Z',daily,'胜利灵兽币开放中至 12月15日 00:00');
   assert.match(text(bar),/每周时段 · 马德里时间每天18:00–24:00/);
   assert.match(bar.findByType('summary').props['aria-label'],/胜利灵兽币 · 开放中。结束：.*00:00（马德里）/);
   assert.equal(bar.findByType('time').props.dateTime,'2026-12-14T23:00:00.000Z');
   await act(()=>buttons().find(x=>text(x)==='挑战').props.onClick());
   assert.match(forms.at(-1).description,/胜利灵兽币 · 开放中。结束：.*00:00（马德里）/);
   forms.length=0;
   await check('2026-12-14T23:00Z',daily,'胜利灵兽币未开放下次 18:00',0);
   await check('2026-12-13T22:02Z',[{days:[7],start:'23:00',end:'24:00'},{days:[1],start:'00:00',end:'00:30'}],'胜利灵兽币开放中至 12月14日 00:30');
   await check('2026-12-14T12:00Z',[{...daily[0],start:'00:00'}],'胜利灵兽币开放中全天');
   await check('2026-12-14T12:00Z',[],'胜利灵兽币尚未配置',5,[]);
   const shift=[{days:[7],start:'02:15',end:'02:45'}];
   await check('2026-03-29T00:50Z',shift,'胜利灵兽币未开放下次 4月5日 02:15');
   await check('2026-10-25T00:20Z',shift,'胜利灵兽币开放中至 02:45（夏令时）');
   await check('2026-10-25T00:45Z',shift,'胜利灵兽币未开放下次 02:15（冬令时）');
   await check('2026-10-25T01:20Z',shift,'胜利灵兽币开放中至 02:45（冬令时）');
  }finally{Date.now=saved}
 }
 // 选宠、对手与最后确认用同一速度；不把旧数据缺失的对手速度猜成基础速度。
 {
  const b=battle();b.opponents=[{...b.opponents[0],speed:9.2}];
  await mount(React.createElement(PetBattleSection,{data:data(b,[pet({nature:'nimble'})]),open,run,busy:false}));
  assert.ok(page().includes('速度 11.760')&&page().includes('速度 9.200')&&page().includes('先手规则'));
  await act(()=>buttons().find(x=>text(x)==='挑战').props.onClick());
  assert.ok(forms.at(-1).description.includes('当前速度：我方 11.760，对方 9.200'));
  await act(()=>buttons().find(x=>text(x).startsWith('自己出招')).props.onClick());
  await act(()=>buttons().find(x=>text(x)==='挑战').props.onClick());
  assert.ok(forms.at(-1).description.includes('当前速度：我方 11.760，对方 9.200'));
  forms.length=0;
 }
 // 新白虎与无性格加成白泽同速，列表与实战确认共用 10.300。
 {
  const b=battle();b.opponents=[{...b.opponents[0],kind:'baize',speed:10.3}];
  await mount(React.createElement(PetBattleSection,{data:data(b,[pet({kind:'tiger',nature:'calm'})]),open,run,busy:false}));
  assert.ok(page().includes('速度 10.300')&&page().includes('速度高的一方先出手'));
  assert.doesNotMatch(page(),/首领战另算|10\.800/);
  await act(()=>buttons().find(x=>text(x)==='挑战').props.onClick());
  assert.match(forms.at(-1).description,/我方 10\.300，对方 10\.300，同速/);
  forms.length=0;
 }
 // 整齐一点 (宗主 2026-12-11): six opponents at a time, the ones that can be challenged first; the rest on request
 {const many=[...Array(9)].map((_,k)=>({playerId:'M'+k,name:'球友'+k,kind:'qing',stage:'adult',level:3,hp:k===0?0:80,max:100,wounded:k===0,tired:false,busy:false}));
  await mount(React.createElement(PetBattleSection,{data:data(battle({opponents:many})),open,run,busy:false}));
  assert.equal(buttons().filter(b=>text(b)==='光顾').length,6);assert.ok(!page().includes('球友0'),'the knocked-out one goes to the end');
  await act(()=>button('看全部 9 位球友').props.onClick());assert.equal(buttons().filter(b=>text(b)==='光顾').length,9);
  assert.ok(!button('首领战'),'no raid, no switch');
  assert.ok(!button('落羽潭')&&!button('每周山海试炼'),'斗法不重复副本入口');
  assert.ok(!page().includes('整装入潭'),'斗法页不展开副本详情');}
 // 竖屏手机一屏布局（app/pet-compact.css）：自动斗法分「对手 / 人机 / 战报 / 守家 · 规则」，只切换显示，内容都还在页面里
 {const seg=t=>renderer.root.findAll(n=>n.type==='button'&&n.props['aria-pressed']!==undefined&&text(n).startsWith(t))[0],section=()=>renderer.root.findAll(n=>n.type==='section'&&n.props['aria-label']==='斗法')[0];
  const bots={seeds:[11,22,33],refreshAt:null,rewards:{win:[6,15,35],fine:[2,5,10]}};
  await mount(React.createElement(PetBattleSection,{data:data(battle({})),open,run,busy:false}));
  assert.equal(section().props['data-seg'],'foe');assert.ok(seg('对手')&&seg('守家 · 规则')&&!seg('人机')&&!seg('战报'),'没有傀儡和战报时不出这两组');
  await mount(React.createElement(PetBattleSection,{data:data(battle({bots,battles:[log({id:'seen'})]})),open,run,busy:false}));
  assert.equal(section().props['data-seg'],'foe');assert.equal(seg('战报').findAllByType('em').length,0);
  await act(()=>seg('人机').props.onClick());assert.equal(section().props['data-seg'],'bot');assert.equal(seg('人机').props['aria-pressed'],true);
  await act(()=>seg('守家 · 规则').props.onClick());assert.equal(section().props['data-seg'],'more');
  assert.ok(page().includes('人机傀儡')&&page().includes('斗法记录')&&button('斗法规则'),'换组不卸载内容');
  await mount(React.createElement(PetBattleSection,{data:data(battle({bots,battles:[log({id:'fresh'})],unseen:1})),open,run,busy:false}));
  assert.equal(section().props['data-seg'],'log','有新战报先看战报');assert.equal(seg('战报').findByType('em').props['aria-label'],'1 条新战报');
  await mount(React.createElement(PetBattleSection,{data:data(battle({bots,battles:[log({id:'fresh2'})],unseen:1,manual:{id:'m1',targetName:'阿B',size:1,winOpenAtStart:true}})),open,run,busy:false}));
  assert.equal(section().props['data-seg'],'foe','没打完的自己出招排在前面');assert.ok(seg('对手').findAllByType('em').length&&seg('战报').findAllByType('em').length);}
 // 斗法人机 (宗主 2026-12-15): three bots above the opponents, at the stage of the pet sent and levels around it
 {const bots={seeds:[11,22,33],refreshAt:null,rewards:{win:[6,15,35],fine:[2,5,10]}};
  await mount(React.createElement(PetBattleSection,{data:data(battle({bots,battles:[{...log({id:'bot1'}),bot:'hard',defenderName:'玄铁傀儡·南明朱雀'}]})),open,run,busy:false}));
  const card=tier=>renderer.root.findAll(n=>n.type==='li'&&n.props.className==='pbot-'+tier)[0];
  assert.ok(page().includes('人机傀儡'));assert.match(card('easy').findByType('b').props.title,/^木傀儡·/);assert.match(card('hard').findByType('b').props.title,/^玄铁傀儡·/);
  assert.ok(text(card('easy')).includes('Lv.1')&&text(card('normal')).includes('Lv.2')&&text(card('hard')).includes('Lv.5'),'Lv.3 pet: easy clamps at Lv.1, normal Lv.2, hard Lv.5');
  assert.ok(text(card('easy')).includes('赢 +6')&&text(card('hard')).includes('输 −10'));
  assert.ok(page().includes('新玩法：')&&page().includes('人机说明'),'first-use hint and the rules');
  await act(()=>card('normal').findByType('button').props.onClick());
  const f=forms.at(-1);assert.equal(f.action,'petBotBattle');assert.deepEqual(f.convert(f.values),{tier:'normal',petId:'p1'});
  assert.match(f.description,/铜傀儡·/);  assert.match(f.description,/赢了得 15 灵兽币/);assert.match(f.description,/输了扣 5 灵兽币/);assert.match(f.description,/算 1 次出征/);
  await act(async()=>button('换一批').props.onClick());assert.deepEqual(runs.at(-1),['petBotRefresh',{}]);
  assert.ok(page().includes('人机·困难'),'the bot fight in the record says so');
  await act(()=>button('知道了').props.onClick());assert.ok(!page().includes('新玩法：'));
  await mount(React.createElement(PetBattleSection,{data:data(battle({bots:{...bots,refreshAt:Date.now()+5*60000}})),open,run,busy:false}));
  const wait=buttons().find(b=>text(b).includes('分钟后可换'));assert.ok(wait&&wait.props.disabled,'换一批 waits');
  await mount(React.createElement(PetBattleSection,{data:data(battle({bots,sorties:{left:0,cap:5,next:null},block:'出征次数用完了'})),open,run,busy:false}));
  assert.ok(card('easy').findByType('button').props.disabled,'no sorties left, no bot fight');}
 // 约战 apart from 自动斗法 (宗主 2026-12-11): an invite opens on 约战; 自动斗法 still has the opponents
 {globalThis.document={visibilityState:'hidden',addEventListener(){},removeEventListener(){}}; // the lobby count waits for a visible page
  const invite={sizes:[1,2,3],roster:3,logs:[],current:{id:'d1',status:'pending',mine:false,fromName:'阿B',toName:'我',size:1}};
  await mount(React.createElement(PetBattleSection,{data:data(battle({duel:invite})),open,run,busy:false}));
  const part=t=>renderer.root.findAll(n=>n.type==='button'&&n.props['aria-pressed']!==undefined&&text(n).startsWith(t))[0];
  assert.equal(part('约战').props['aria-pressed'],true);assert.ok(page().includes('阿B邀你约战'));assert.ok(!page().includes('挑战'),'no opponents on 约战');
  await act(()=>part('自动斗法').props.onClick());assert.ok(button('挑战'));
  assert.ok(renderer.root.findAll(n=>n.type==='div'&&n.props.hidden===true).length,'约战 stays mounted, hidden');
  await act(()=>renderer.unmount());renderer=null;delete globalThis.document;}
 // Data saved before 斗法 existed renders nothing rather than failing.
 await mount(React.createElement(PetBattleSection,{data:data(undefined),open,run,busy:false}));
 assert.equal(renderer.toJSON(),null);
 // The opponents: a lower stage, a knocked-out pet and the element relation; challenging goes through a confirmation.
 await mount(React.createElement(PetBattleSection,{data:data(battle()),open,run,busy:false,active:false}));
 assert.equal(renderer.toJSON(),null,'another tab is open: nothing shown');
 await act(()=>renderer.update(React.createElement(PetBattleSection,{data:data(battle()),open,run,busy:false,active:true})));
 assert.ok(page().includes('还能出征 1/5 次'),'the head says how many sorties are left');
 assert.ok(page().includes('碧玉麒麟 · 土系 · 成年 Lv.3')&&page().includes('五行无克'),'fire against earth');
 assert.ok(!page().includes('品阶低于你的'),'any stage may be challenged');
 assert.equal(button('重伤中').props.disabled,true);
 assert.equal(button('重伤后休养中').props.disabled,true,'knocked out and not yet back at 50%');
 await act(()=>button('挑战').props.onClick());
 assert.equal(forms.at(-1).action,'petBattle');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{targetId:'B',petId:'p1'});
 assert.ok(forms.at(-1).description.includes('被打空就重伤'));
 assert.ok(forms.at(-1).description.includes('赢了能回复上限 50% 的气血。输了扣 5 灵兽币。'),'the same stage and level: all of it, and what losing costs');
 // 阿C's carried pet is 重伤: another of theirs stands in, and says so
 {const card=name=>text(renderer.root.findAll(n=>n.type==='li'&&text(n).includes(name))[0]);
  assert.ok(card('阿C').includes('青羽灵雀 · 风系 · 幼崽 Lv.1')&&card('阿C').includes('替补守家'));assert.ok(!card('阿B').includes('替补守家'));}
 await act(()=>buttons().filter(b=>text(b)==='挑战')[1].props.onClick());
 assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{targetId:'C',petId:'p1'});assert.ok(forms.at(-1).description.includes('由它替补守家'));
 assert.ok(forms.at(-1).description.includes('你比对方高 1 阶，赢了击倒灵兽币、亲密和回血只有平常的 50%（回复上限 25% 的气血）。输了扣 5 灵兽币。'),'以大欺小 by stage is said before the fight; 2 levels higher takes nothing off (v61)');
 // 只改胜利灵兽币折扣。自动回血按上限、手动按缺口，输时沿用原败扣。
 for(const [gap,pct,other] of [[2,100,100],[3,70,100],[5,70,100],[6,40,100],[8,40,100],[9,10,100],[11,10,80],[12,0,70]]){
  const high={stage:'adult',level:3+gap},low={stage:'adult',level:3};
  const solo=stakes(high,low,10),manual=stakes(high,low,10,true);
  assert.ok(solo.includes('回复上限 '+(other/2)+'% 的气血'),solo);
  assert.ok(manual.includes('回复缺失气血的 '+other+'%'),manual);
  if(gap>=3)assert.ok(solo.includes('击倒灵兽币按 '+pct+'% 算。亲密按 '+other+'% 算，回复'),solo);
  assert.ok(stakes(low,high,10).includes('输了扣 '+other/10+' 灵兽币'));
 }
 assert.match(stakes({stage:'ascend',level:6},{stage:'adult',level:3}),/击倒灵兽币按 35%.*亲密按 50%.*回复上限 25%/);
 // Out of sorties: every challenge is off, with the reason.
 await mount(React.createElement(PetBattleSection,{data:data(battle({sorties:{left:0,cap:5,next:Date.now()+7*60000},block:'出征次数用完了，约 7 分钟后回来 1 次'})),open,run,busy:false}));
 assert.ok(page().includes('出征次数用完了，约 7 分钟后回来 1 次，现在不能出征'));assert.ok(page().includes('还能出征 0/5 次')&&page().includes('约 7 分钟后回来 1 次'));
 assert.equal(button('挑战').props.disabled,true);
 // A battle fought against this member while away: marked seen, and its replay plays the stored seed.
 runs.length=0;
 const lost=log({side:1,attackerName:'阿B',defenderName:'我',attacker:side('B','qilin','adult',''),defender:side('me','fire','adult','焰团')});
 const r=fight(lost.attacker,lost.defender,lost.seed,lost.v);Object.assign(lost,{winner:r.winner,knockout:r.knockout});
 // the section never marks news seen by itself: the 战报弹窗 does, on any page
 await mount(React.createElement(PetBattleSection,{data:data(battle({battles:[lost],unseen:1})),open,run,busy:false,active:false}));
 assert.deepEqual(runs,[]);
 await act(()=>renderer.update(React.createElement(PetBattleSection,{data:data(battle({battles:[lost],unseen:1})),open,run,busy:false})));
 assert.deepEqual(runs,[],'showing 斗法 does not mark the news seen');assert.ok(page().includes('1 条新战报'));
 const journal=()=>renderer.root.findByProps({'aria-label':'个人斗法记录'});
 const record=(i=0)=>text(journal().findAllByType('li')[i]);
 assert.match(record(),/单挑.*焰团我方守家.*碧玉麒麟阿B/);
 assert.doesNotMatch(record(),/-5 灵兽币/,'no fine recorded: none shown');
 await mount(React.createElement(PetBattleSection,{data:data(battle({battles:[{...lost,id:'fined',winner:0,fine:5}],unseen:0})),open,run,busy:false}));
 assert.match(record(),/负.*-5 灵兽币/,'斗法输了扣羽币 shows on the loss');
 await mount(React.createElement(PetBattleSection,{data:data(battle({battles:[lost],unseen:1})),open,run,busy:false}));
 await act(()=>button('回放').props.onClick());
 assert.equal(renderer.root.findAllByType('iframe')[0].props.src,'/lingchong/arena.html?a=qilin&as=adult&b=fire&bs=adult&ea=e&eb=f');
 assert.ok(page().includes('准备开打'));
 // 回放搞好一点 (宗主 2026-12-11): 2 倍速 while it plays; at the end every step is listed, and 再看一遍 starts it over
 await act(()=>button('1 倍速').props.onClick());assert.ok(button('2 倍速'));
 // 播的时候只留舞台和当前这一步，对战记录播完才点开（宗主 2026-12-16）
 const stepList=()=>renderer.root.findAll(n=>n.type==='ol'&&n.props.className==='pb-replay-log');
 assert.equal(stepList().length,0);assert.equal(button('查看对战记录'),undefined,'播的时候没有对战记录');
 await act(()=>button('跳过').props.onClick());
 assert.ok(page().includes(r.winner===1?'赢了！':'输了。'),'the replay ends as the battle did');
 assert.equal(stepList().length,0,'播完先收着');
 await act(()=>button('查看对战记录').props.onClick());
 assert.equal(stepList()[0].findAllByType('li').length,r.steps.length,'every step in the list');
 assert.ok(page().includes(`打完 · 共 ${r.rounds} 回合`));
 await act(()=>button('再看一遍').props.onClick());assert.ok(page().includes('准备开打'));assert.equal(button('关闭'),undefined);assert.equal(stepList().length,0);
 await act(()=>button('跳过').props.onClick());
 assert.ok(page().includes(`${r.hp[1]}/${lost.defender.max}`),'and shows what was left');
 await act(()=>button('关闭').props.onClick());
 assert.equal(renderer.root.findAllByType('iframe').length,0);
 // A battle this member just started plays by itself once its record arrives, and stays closed once closed.
 await mount(React.createElement(PetBattleSection,{data:data(battle()),open,run,busy:false}));
 const started=log({id:'b9'});
 await act(()=>renderer.update(React.createElement(PetBattleSection,{data:data(battle({battles:[started]})),open,run,busy:false})));
 assert.equal(renderer.root.findAllByType('iframe').length,1,'the new battle opens');
 assert.ok(button('跳过'),'刚出征的斗法也能跳过（2026-12-13 宗主要求加回）');
 assert.equal(button('投降'),undefined,'全自动战报已经结算');
 await act(()=>button('1 倍速').props.onClick());
 await act(()=>button('2 倍速').props.onClick());
 assert.ok(button('3 倍速'));
 await act(()=>button('离开').props.onClick());
 await act(()=>renderer.update(React.createElement(PetBattleSection,{data:data(battle({battles:[started]})),open,run,busy:false})));
 assert.equal(renderer.root.findAllByType('iframe').length,0,'and does not reopen');
 // someone challenges this member while their own battle is on its way: that battle lands on top, theirs still plays
 await mount(React.createElement(PetBattleSection,{data:data(battle()),open,run,busy:false}));
 const own=log({id:'b10'}),against=log({id:'b11',side:1});
 await act(()=>renderer.update(React.createElement(PetBattleSection,{data:data(battle({battles:[own]})),open,run,busy:false})));
 await act(()=>renderer.update(React.createElement(PetBattleSection,{data:data(battle({battles:[against,own]})),open,run,busy:false})));
 assert.equal(renderer.root.findAllByType('iframe').length,1,'the own replay is not cut short');
 await act(()=>button('离开').props.onClick());
 assert.equal(renderer.root.findAllByType('iframe').length,0,'and closes when closed');
 // it plays even while another tab is open, since the section stays mounted
 await mount(React.createElement(PetBattleSection,{data:data(battle()),open,run,busy:false,active:false}));
 await act(()=>renderer.update(React.createElement(PetBattleSection,{data:data(battle({battles:[started]})),open,run,busy:false,active:false})));
 assert.equal(renderer.root.findAllByType('iframe').length,1,'the replay opens over another tab');assert.ok(!page().includes('还能出征'));
 // the record shows the latest three, the rest on request; the rules are folded
 const many=['b1','b2','b3','b4','b5'].map(id=>log({id}));
 await mount(React.createElement(PetBattleSection,{data:data(battle({battles:many})),open,run,busy:false}));
 assert.equal(buttons().filter(b=>text(b)==='回放').length,3);assert.ok(page().includes('最近 5 场'));
 await act(()=>button('看全部 5 场').props.onClick());
 assert.equal(buttons().filter(b=>text(b)==='回放').length,5);
 await act(()=>button('只看最近 3 场').props.onClick());
 assert.equal(buttons().filter(b=>text(b)==='回放').length,3);
 assert.ok(!page().includes('规则：出征次数'),'the rules are folded');
 await act(()=>button('斗法规则').props.onClick());
 assert.ok(page().includes('规则：出征次数最多攒 5 次，用掉的每 10 分钟回来 1 次；气血不用管 1 小时从空到满；不限品阶；不限每天被挑战次数；出征打完一场喘口气 1 分钟才能再出征，被动守家不会重算冷却'));
 assert.ok(page().includes('每一击仍有 4% 几率「失手」'));
 // 会心的机制 (宗主 2026-12-13): written out from the rules' own numbers; 暴击 is called 会心 everywhere
 assert.ok(page().includes('会心：每次打中都要判一次会心，几率 18%，会心的这一下伤害 ×1.5'));assert.ok(page().includes('裂空爪、冰棱爪 36%，破军按秘术等级'));
 assert.ok(page().includes('灵动 +5%、刚烈 +6%'));assert.ok(page().includes('对方护体时还会减半'));assert.ok(!page().includes('暴击'));
 // 同一场的两次连击，第一次首击被闪避，第二次中间一击失手。白泽回放不会误报闪避。
 for(const [kind,seed] of [['tiger',8],['baize',2]]){
  const attacker=side('me',kind,'ascend','出招方'),defender=side('B','kun','ascend',''),v=46;
  const {winner,knockout}=fight(attacker,defender,seed,v);
  await mount(React.createElement(PetBattleSection,{data:data(battle({battles:[log({v,seed,attacker,defender,winner,knockout})]})),open,run,busy:false}));
  await act(()=>button('回放').props.onClick());await act(()=>button('跳过').props.onClick());await act(()=>button('查看对战记录').props.onClick());
  const mine=renderer.root.findAllByType('li').map(text).filter(s=>s.includes('你的出招方使出')).join('\n');
  if(kind==='tiger'){
   assert.match(mine,/第 1 击[^，]+闪避，第 2 击造成/);
   assert.match(mine,/第 2 击失手，第 3 击造成/);
  }else{
   assert.match(mine,/失手/);assert.doesNotMatch(mine,/闪避|躲开/);
  }
 }
 // A battle from older rules shows only the result.
 await mount(React.createElement(PetBattleSection,{data:data(battle({battles:[log({v:1})]})),open,run,busy:false}));
 await act(()=>button('回放').props.onClick());
 assert.ok(page().includes('很早以前的规则'));assert.ok(!button('刷新'));
 // A battle from rules newer than the page (the site was just updated) asks for a refresh, not "old rules".
 await mount(React.createElement(PetBattleSection,{data:data(battle({battles:[log({v:999})]})),open,run,busy:false}));
 await act(()=>button('回放').props.onClick());
 assert.ok(page().includes('刚更新的规则')&&!page().includes('很早以前'));assert.ok(button('刷新'));
 // 赢了回血: at the end of a recent battle the winner's bar shows the 气血 it kept, half of what it lost back
 {const attacker=side('me','fire','adult','焰团'),defender=side('B','qing','adult','');let seed=1,r=fight(attacker,defender,seed);
  while(seed<1000&&!(r.winner===0&&r.hp[0]<attacker.hp-1))r=fight(attacker,defender,++seed);
  assert.ok(r.winner===0&&r.hp[0]<attacker.hp-1);
  const kept=winnerHp(0,attacker.hp,r.hp[0],attacker.max);
  await mount(React.createElement(PetBattleSection,{data:data(battle({battles:[log({v:battleRulesVersion,seed,defender,at:Date.parse('2026-12-11T20:00:00Z'),winner:0,knockout:r.knockout})]})),open,run,busy:false}));
  await act(()=>button('回放').props.onClick());await act(()=>button('跳过').props.onClick());
  assert.ok(page().includes(`赢了，回复上限 50% 的气血，现在 ${kept}`),page());assert.ok(page().includes(`${kept}/${attacker.max}`));}
 // 同一份开场数据，新旧战报的羽币比例不同，回血相同。
 for(const v of [60,61]){
  const rate=50;
  const attacker={...side('me','fire','ascend','焰团'),level:18,max:182,hp:182,nature:'steady'};
  const defender={...side('B','qing','ascend',''),level:15,nature:'steady'};
  defender.hp=defender.max=petMaxHp('qing','ascend',15);
  const seed=0,r=fight(attacker,defender,seed,v);
  assert.equal(r.winner,0);
  const kept=Math.min(attacker.max,r.hp[0]+Math.round(attacker.max*rate/100));
  const recent=log({attacker,defender,v,seed,at:Date.parse('2026-12-14T20:00:00Z'),winner:0,knockout:r.knockout});
  await mount(React.createElement(PetBattleSection,{data:data(battle({battles:[recent]})),open,run,busy:false}));
  await act(()=>button('回放').props.onClick());await act(()=>button('跳过').props.onClick());
  assert.ok(page().includes(`回复上限 ${rate}% 的气血，现在 ${kept}`),page());
  assert.equal(page().includes('以大欺小：胜利灵兽币比例 70%'),v===61);
 }
 // The pet panel: 气血, marks, moves locked by stage, and the two pills.
 await mount(React.createElement(PetVitals,{pet:pet(),battle:battle({pets:{p1:{hp:10,max,full:5*3600000,wounded:true,spirit:false,wins:0,losses:1}}}),balance:500,open,busy:false}));
 assert.ok(page().includes(`气血 10/${max}`));assert.ok(page().includes('重伤'));
 assert.ok(page().includes(`气血回到 ${Math.ceil(max*0.25)}（25%）就好，不用回满`),'重伤 ends at a quarter, not at full');assert.ok(!page().includes('不算携带')&&!page().includes('陪伴羽币'),'打球与灵宠分开（2026-12-18）: no promise about activities');
 assert.ok(!page().includes('别人不能挑战它'),'no 重伤后休养 flag: nothing said');
 await mount(React.createElement(PetVitals,{pet:pet(),battle:battle({pets:{p1:{hp:30,max,full:3600000,wounded:false,recovering:true,spirit:false,wins:0,losses:1}}}),balance:500,open,busy:false}));
 assert.ok(page().includes(`气血回到 ${Math.ceil(max*0.5)}（50%）之前，别人不能挑战它`),'重伤后休养');
 await mount(React.createElement(PetVitals,{pet:pet(),battle:battle({pets:{p1:{hp:30,max,full:3600000,wounded:false,guardRecovering:true,spirit:false,wins:0,losses:1}}}),balance:500,open,busy:false}));
 assert.ok(page().includes(`气血回到 ${Math.ceil(max*0.4)}（40%）就能再守家`));
 assert.ok(page().includes('气血达到 25% 仍可主动出征'));assert.ok(!page().includes('重伤 ·'));
 await mount(React.createElement(PetVitals,{pet:pet(),battle:battle({pets:{p1:{hp:10,max,full:5*3600000,wounded:true,spirit:false,wins:0,losses:1}}}),balance:500,open,busy:false}));
 assert.ok(!page().includes('燃心伤害'),'the moves are in app/pet-skills.tsx (tests/pet-skills-ui.mjs)');
 await mount(React.createElement(PetVitals,{pet:pet(),battle:battle({pets:{p1:{hp:10,max,full:5*3600000,wounded:true,spirit:false,wins:0,losses:1}}}),balance:500,open,busy:false}));
 await act(()=>button('还魂丹').props.onClick());
 assert.equal(forms.at(-1).action,'petPotion');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{petId:'p1',kind:'revive',expectedPrice:300});
 assert.ok(forms.at(-1).description.includes('解除重伤'));
 // Paused members can still practice and visit, and an unavailable rival is not challengeable.
 {
  const b=battle({block:'你的灵宠斗法资格已被宗主暂停',banReason:'你的灵宠斗法资格已被宗主暂停'});
  b.opponents[0].unavailable=true;
  await mount(React.createElement(PetBattleSection,{data:data(b),open,run,busy:false}));
  assert.match(page(),/斗法资格已被宗主暂停，仍可使用练习模式/);
  assert.equal(button('练习模式').props.disabled,undefined);assert.equal(button('光顾').props.disabled,undefined);
  assert.equal(button('挑战').props.disabled,true);assert.equal(button('对方暂时不能应战').props.disabled,true);
  assert.match(page(),/防守阵容/);assert.match(page(),/其他球友仍可挑战/);assert.match(page(),/不显示灵宠遇袭提醒/);
  await act(()=>button('设置').props.onClick());assert.equal(forms.pop().action,'petGuards');
  await mount(React.createElement(PetOwnerTools,{data:data(battle({owner:true,banTargets:[{playerId:'B',name:'阿B',banned:false},{playerId:'C',name:'阿C',banned:true}]})),open,busy:false}));
  await act(()=>button('宗主工具').props.onClick());
  await act(()=>button('暂停斗法资格').props.onClick());
  let f=forms.pop();assert.equal(f.action,'petBattleBan');assert.deepEqual(f.fields[0].options,[['','请选择球友'],['B','阿B']]);
  assert.match(f.description,/其他球友仍可挑战/);assert.match(f.description,/不显示灵宠遇袭提醒/);
  assert.throws(()=>f.convert(f.values),/请选择球友/);assert.deepEqual(f.convert({playerId:'B'}),{playerId:'B',banned:true});
  await act(()=>button('恢复斗法资格（1）').props.onClick());
  f=forms.pop();assert.deepEqual(f.fields[0].options,[['','请选择球友'],['C','阿C']]);assert.deepEqual(f.convert({playerId:'C'}),{playerId:'C',banned:false});
 }
 // the owner's tools, folded under 「宗主工具」: heal everyone, and the potion prices
 const tools=async(d,unfold=true)=>{await mount(React.createElement(PetOwnerTools,{data:d,open,busy:false}));if(unfold)await act(()=>button('宗主工具').props.onClick())};
 await mount(React.createElement(PetOwnerTools,{data:data(battle()),open,busy:false}));
 assert.equal(renderer.toJSON(),null,'members do not see them');
 // 宗主工具只根据服务端下发的 owner 开放，副宗主不是宗主。完整数据下每个入口只出现一次。
 await tools({...data(battle({owner:false})),me:{role:'admin'}},false);
 assert.equal(renderer.toJSON(),null,'副宗主不显示宗主工具');
 // 灵兽币管理复用宝阁表单，只留灵兽币那一边。即便斗法视图尚未刷新，已失去宗主身份也不显示。
 {
  const me={id:'owner',playerId:'me',role:'admin',isOwner:true};
  const players=[{id:'me',name:'甲'},{id:'q2',name:'乙'}];
  const shop={me,players,treasureShop:{...data(battle({owner:true})).treasureShop,
   products:[{id:'stock',kind:'physical',active:false,price:5,stock:1,name:'库存保留款',version:7}],
   orders:[],ledger:[],wallets:players.map((p,i)=>({playerId:p.id,balance:50,petBalance:70+i}))}};
  const gardenTools=(data,busy=false)=>React.createElement(PetOwnerTools,{data,open,busy,shopManagement:React.createElement(TreasureShop,{data,open,busy,managementOnly:true})});
  for(const role of ['member','admin']){
   await mount(gardenTools({...shop,me:{...me,role,isOwner:false}}));
   await act(()=>button('宗主工具').props.onClick());
   assert.equal(button('灵兽币管理'),undefined);
  }
  await mount(gardenTools(shop));await act(()=>button('宗主工具').props.onClick());
  assert.equal(button('灵兽币管理').props['aria-expanded'],false);
  assert.equal(button('添加宝物'),undefined);
  await act(()=>button('灵兽币管理').props.onClick());
  assert.equal(button('灵兽币管理').props['aria-expanded'],true);
  // 宗主 2026-12-15：灵宠园只看灵兽币那一边——没有宝物库存、兑换单和羽币余额。
  assert.doesNotMatch(page(),/库存保留款|库存管理|待处理兑换|兑换宝物|我的兑换|羽币/);
  assert.match(page(),/灵兽币管理/);assert.match(page(),/球友囊中灵兽币/);
  assert.equal(button('添加宝物'),undefined);assert.equal(button('调整羽币'),undefined);
  for(const [label,action] of [['调整灵兽币','treasureGrant'],['发赏赐','treasureGiftPack'],['抽奖轮盘','treasureLottery'],['发红包','treasureRedPacket']]){
   const control=button(label);assert.ok(control&&!control.props.disabled,label);
   await act(()=>control.props.onClick());assert.equal(forms.at(-1).action,action);
  }
  assert.ok(forms.at(-1).fields.some(f=>f.key==='sendWhen'&&f.label==='发放方式'));
  assert.ok(!forms.at(-1).fields.some(f=>f.key==='currency'),'红包币种跟着灵宠园固定为灵兽币');
  await act(()=>button('灵兽币管理').props.onClick());
  assert.equal(button('添加宝物'),undefined);
  await act(()=>button('灵兽币管理').props.onClick());
  const update=(data,busy)=>act(()=>renderer.update(gardenTools(data,busy)));
  await update({...shop,treasureShop:{...shop.treasureShop,wallets:[{playerId:'q2',balance:50,petBalance:321}]}},true);
  {const d=renderer.root.findAllByType('details').find(d=>text(d.findByType('summary')).startsWith('球友囊中灵兽币'));await act(()=>d.props.onToggle({currentTarget:{open:true}}))}
  assert.match(page(),/321 灵兽币/);assert.doesNotMatch(page(),/50 羽币/);assert.equal(button('发红包').props.disabled,true);
  await update({...shop,me:{...me,isOwner:false}},false);
  assert.equal(button('灵兽币管理'),undefined);assert.equal(button('发红包'),undefined);
  await update(shop,false);assert.equal(button('灵兽币管理').props['aria-expanded'],false);
 }
 const completeTools=data(battle({owner:true,overview:{battles:[],visits:[],members:[]},
  reviveTargets:[{playerId:'q2',name:'乙',pets:1,hurt:0,wounded:0}],
  boostTargets:[{playerId:'q2',petId:'a',player:'乙',name:'绒绒',stage:'baby',level:1}]}));
 await tools(completeTools);
 const toolNames=['全宗斗法与光顾','出征次数、冷却和回血','暂停斗法资格','恢复斗法资格（0）','斗法奖励','落羽潭奖励','暮羽开放时段','山海试炼奖励','剧情参与记录','人机奖励','灵宠道具价格','恢复球友灵宠','提升球友灵宠','技能调校','秘术制作器','赏赐全员回满','重置出征和防守次数'];
 assert.equal(text(button('宗主工具')),'宗主工具收起','标题不再挤入全部功能的说明');
 assert.ok(!page().includes('宗主：'),'面板内不重复显示宗主前缀');
 assert.deepEqual(buttons().slice(1).map(b=>(b.props['aria-label']??text(b)).replace(/^宗主：/,'')),toolNames);
 assert.equal(button('宗主：赏赐全员回满').props['aria-haspopup'],'dialog');
 assert.equal(button('宗主：重置出征和防守次数').props['aria-haspopup'],'dialog');
 await act(()=>button('宗主：斗法奖励').props.onClick());
 const rewardsForm=forms.at(-1);
 assert.equal(rewardsForm.action,'petBattleRewards');
 assert.deepEqual(rewardsForm.values.winWindows,[]);
 assert.ok(!rewardsForm.fields.some(f=>f.key==='dailyWinCap'));
 const editor=rewardsForm.fields.find(f=>f.key==='winWindows'),period={days:[1,3],start:'18:00',end:'19:00'};
 assert.equal(typeof editor.control,'function');
 assert.equal(editor.invalid([period,period]),true);
 assert.equal(editor.invalid([period]),false);
 assert.deepEqual(rewardsForm.convert({...rewardsForm.values,winWindows:[period]}).winWindows,[period]);
 assert.match(rewardsForm.description,/按开场时段结算.*时段外仍可斗法，亲密和罚款照旧/);
 assert.match(rewardsForm.description,/约战、首领战、红包和其他收入不受影响/);
 await act(()=>button('宗主：暮羽开放时段').props.onClick());
 const dForm=forms.at(-1),dField=dForm.fields[0];
 assert.equal(dForm.action,'petDungeonHours');assert.equal(dField.key,'windows');
 assert.match(dForm.description,/12:00–14:00、20:00–22:00/);
 assert.equal(dField.invalid([period,period]),true);
 assert.deepEqual(dForm.convert({windows:[]}),{revision:0,windows:[]});
 assert.deepEqual(dForm.convert({windows:null}),{revision:0,windows:null});
 const cleared=dField.control([],()=>{});assert.deepEqual(cleared.props.value,[]);
 assert.equal(dField.control(null,()=>{}).props.value[0].start,'12:00');
 await act(()=>renderer.update(React.createElement(PetOwnerTools,{data:completeTools,open,busy:true})));
 for(const name of toolNames)assert.equal(!!button(name).props.disabled,!['全宗斗法与光顾','剧情参与记录','技能调校','秘术制作器'].includes(name),'保存期间保留原按钮状态：'+name);
 await act(()=>button('宗主工具').props.onClick());
 assert.equal(buttons().length,1,'收起后不留下可操作按钮');
 await mount(React.createElement(PetBattleSection,{data:data(battle({owner:true})),open,run,busy:false}));
 assert.ok(!button('宗主：'),'not in the 斗法 tab');
 await tools(data(battle({owner:true})),false);
 assert.ok(button('宗主工具')&&!button('宗主：赏赐全员回满'),'folded at first');
 await act(()=>button('宗主工具').props.onClick());
 assert.ok(button('技能调校')&&button('秘术制作器'));
 for(const name of ['技能调校','秘术制作器']){
  await act(async()=>button(name).props.onClick());
  assert.equal(button(name).props['aria-expanded'],true);
  assert.equal(renderer.root.findByProps({className:'skill-studio'}).props['aria-label'],name);
 }
 await act(async()=>buttons().find(b=>text(b)==='落羽潭奖励').props.onClick());
 assert.equal(renderer.root.findAllByProps({className:'skill-studio'}).length,0,'打开落羽潭奖励会收起技能编辑器');
 const entry=k=>renderer.root.findByProps({'aria-label':k});
 assert.equal(entry('浅潭基础月羽').props.value,4);assert.equal(entry('深潭基础月羽').props.value,12);assert.equal(entry('月渊基础月羽').props.value,30);
 assert.equal(entry('星瀑基础月羽').props.value,33);assert.equal(entry('归墟基础月羽').props.value,36);
 assert.ok(button('确认修改').props.disabled);
 await act(()=>entry('归墟额外一枚概率').props.onChange({currentTarget:{valueAsNumber:101}}));
 assert.ok(button('确认修改').props.disabled);
 await act(()=>entry('归墟额外一枚概率').props.onChange({currentTarget:{valueAsNumber:13}}));
 await act(()=>entry('星瀑基础月羽').props.onChange({currentTarget:{valueAsNumber:37}}));
 await act(()=>entry('归墟保底羽印').props.onChange({currentTarget:{valueAsNumber:4}}));
 await act(()=>entry('浅潭基础月羽').props.onChange({currentTarget:{valueAsNumber:15}}));
 assert.ok(page().includes('21'));
 await act(()=>button('确认修改').props.onClick());
 const update=forms.at(-1);assert.equal(update.action,'petTarnRewards');assert.deepEqual(update.convert(update.values).base,[15,12,30,37,36]);
 assert.deepEqual(update.convert(update.values).chance,[0,35,70,70,13]);
 assert.deepEqual(update.convert(update.values).marks,[1,2,3,3,4]);
 assert.match(update.description,/星瀑 37 月羽/);assert.match(update.description,/归墟 36 月羽、4 枚羽印/);
 await act(()=>button('月羽兑换').props.onClick());
 assert.equal(entry('灵果月羽价格').props.value,8);assert.equal(entry('悟道丹每周限兑').props.value,2);
 assert.equal(entry('蟠桃上架').props['aria-pressed'],false);assert.ok(button('确认修改兑换').props.disabled);
 assert.ok(!button('月羽天轮上架'));assert.equal(renderer.root.findAllByProps({'aria-label':'赤霞照水每周限兑'}).length,0);
 await act(()=>entry('灵果上架').props.onClick());await act(()=>entry('蟠桃上架').props.onClick());
 const setNumber=async(k,valueAsNumber)=>act(()=>entry(k).props.onChange({currentTarget:{valueAsNumber}}));
 await setNumber('蟠桃月羽价格',0);assert.ok(button('确认修改兑换').props.disabled);
 await setNumber('蟠桃月羽价格',73);await setNumber('蟠桃每周限兑',3);
 await act(()=>button('五境掉落').props.onClick());assert.equal(entry('浅潭基础月羽').props.value,15);
 await act(()=>button('月羽兑换').props.onClick());assert.equal(entry('蟠桃月羽价格').props.value,73);
 await act(()=>button('确认修改兑换').props.onClick());
 const shopEdit=forms.at(-1),catalog=shopEdit.convert(shopEdit.values);
 assert.equal(shopEdit.action,'petTarnExchange');assert.ok(shopEdit.description.includes('下架 灵果'));
 assert.ok(shopEdit.description.includes('上架 蟠桃（73 月羽，每周 3 次）'));
 assert.equal(catalog.revision,0);assert.deepEqual(catalog.items.find(x=>x.id==='peach'),{id:'peach',price:73,limit:3});
 assert.ok(!catalog.items.some(x=>x.id==='fruit'));assert.deepEqual(Object.keys(catalog).sort(),['items','revision']);
 await act(()=>button('填入初始值').props.onClick());assert.ok(button('确认修改兑换').props.disabled);
 await act(()=>buttons().find(b=>text(b)==='落羽潭奖励').props.onClick());
 assert.ok(button('宗主：赏赐全员回满')&&button('宗主：灵宠道具价格')&&button('宗主：出征次数、冷却和回血'));
 await act(()=>button('宗主：赏赐全员回满').props.onClick());
 assert.equal(forms.at(-1).action,'petReviveAll');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{});
 assert.ok(!button('宗主：恢复球友灵宠'),'no member to restore: no button');
 await tools(data(battle({owner:true,reviveTargets:[{playerId:'q2',name:'乙',pets:2,hurt:1,wounded:1},{playerId:'q3',name:'丙',pets:1,hurt:0,wounded:0}]})));
 await act(()=>button('宗主：恢复球友灵宠').props.onClick());
 assert.equal(forms.at(-1).action,'petRevivePlayer');assert.deepEqual(forms.at(-1).values,{playerId:'q2'},'the hurt member first');
 assert.deepEqual(forms.at(-1).fields[0].options,[['q2','乙（2 只，1 只重伤）'],['q3','丙（1 只，都满血）']]);
 assert.deepEqual(forms.at(-1).convert({playerId:'q3'}),{playerId:'q3'});
 await act(()=>button('宗主：重置出征和防守次数').props.onClick());
 assert.equal(forms.at(-1).action,'petBattleReset');assert.equal(forms.at(-1).fields[0].type,'checklist');assert.equal(forms.at(-1).fields[0].selectAll,true,'全选 and 清空');
 assert.deepEqual(forms.at(-1).values.playerIds,['q2','q3'],'all ticked at first');assert.deepEqual(forms.at(-1).fields[0].options.map(o=>o[1]),['乙','丙']);
 assert.deepEqual(forms.at(-1).convert({playerIds:['q2','q3']}),{},'all of them: everyone');assert.deepEqual(forms.at(-1).convert({playerIds:['q3']}),{playerIds:['q3']});
 assert.throws(()=>forms.at(-1).convert({playerIds:[]}),/至少选一位/);
 // 宗主提升球友灵宠 (petOwnerBoost): one pet from the list; stage, level or both, blank keeps it
 assert.ok(!button('宗主：提升球友灵宠'),'no hatched pet anywhere: no button');
 await tools(data(battle({owner:true,boostTargets:[{playerId:'q2',petId:'x1',player:'乙',name:'樱桃',kind:'axolotl',label:'樱冠六角',stage:'ascend',level:4},{playerId:'q3',petId:'x2',player:'丙',name:'',kind:'fire',label:'焰尾灵狸',stage:'baby',level:1}]})));
 await act(()=>button('宗主：提升球友灵宠').props.onClick());
 assert.equal(forms.at(-1).action,'petOwnerBoost');assert.deepEqual(forms.at(-1).values,{pet:'q2|x1',stage:'',level:''});
 assert.deepEqual(forms.at(-1).fields[0].options,[['q2|x1','乙 · 樱桃（樱冠六角，化形 Lv.4）'],['q3|x2','丙 · 焰尾灵狸（焰尾灵狸，幼崽 Lv.1）']]);
 assert.deepEqual(forms.at(-1).convert({pet:'q2|x1',stage:'',level:20}),{playerId:'q2',petId:'x1',level:20});
 assert.deepEqual(forms.at(-1).convert({pet:'q3|x2',stage:'ascend',level:''}),{playerId:'q3',petId:'x2',stage:'ascend'});
 assert.throws(()=>forms.at(-1).convert({pet:'q3|x2',stage:'',level:''}),/请选品阶或填亲密等级/);
 await act(()=>button('宗主：灵宠道具价格').props.onClick());
 assert.equal(forms.at(-1).action,'petPotionPrice');assert.deepEqual(forms.at(-1).convert({heal:'60',revive:'250'}),{heal:60,revive:250});
 assert.deepEqual(forms.at(-1).values,{heal:80,revive:300},'opens at the current prices');
 await act(()=>button('宗主：出征次数、冷却和回血').props.onClick());
 assert.equal(forms.at(-1).action,'petBattleLimits');assert.deepEqual(forms.at(-1).values,{sortieCap:5,sortieEvery:10,fullMinutes:60,challengedPerDay:2,restMinutes:1});
 assert.deepEqual(forms.at(-1).convert({sortieCap:'8',sortieEvery:'5',fullMinutes:'90',challengedPerDay:'4',restMinutes:'0'}),{sortieCap:8,sortieEvery:5,fullMinutes:90,challengedPerDay:4,restMinutes:0});
 // with 灵果, 灵蛋 and 催灵火 on sale, their prices are in the same form
 await tools({treasureShop:{balance:0,petBalance:500,pets:{items:[pet()],battle:battle({owner:true}),eggPrice:300,pokeEgg:{price:100,odds:[]},quicken:{name:'催灵火',price:200,held:0},fruit:{name:'灵果',price:10,held:0,holdLimit:50,free:3}}}});
 await act(()=>button('宗主：灵宠道具价格').props.onClick());
 assert.deepEqual(forms.at(-1).values,{heal:80,revive:300,fruit:10,egg:300,pokeEgg:100,quicken:200});assert.deepEqual(forms.at(-1).convert({heal:'20',revive:'40',fruit:'6',egg:'200',pokeEgg:'120',quicken:'50'}),{heal:20,revive:40,fruit:6,egg:200,pokeEgg:120,quicken:50});
 {
  const settings=data(battle({owner:true}));
  settings.treasureShop.pets.healTargets=[{playerId:'q2',name:'乙',granted:false},{playerId:'q3',name:'丙',granted:true}];
  await tools(settings);
  for(const [label,granted,id] of [['赐予随时回血',true,'q2'],['收回随时回血',false,'q3']]){
   await act(()=>button('宗主：'+label).props.onClick());
   const form=forms.pop();
   assert.equal(form.action,'petHealGrant');assert.equal(form.values.playerId,'');
   assert.deepEqual(form.fields[0].options.map(o=>o[0]),[id]);assert.ok(form.fields[0].invalid(''));
   assert.throws(()=>form.convert(form.values),/请选择/);
   assert.deepEqual(form.convert({playerId:id,granted:!granted}),{playerId:id,granted});
  }
  const requests=[],show=(selfHeal,hp=5,busy=false)=>mount(React.createElement(PetVitals,{
   pet:pet({selfHeal}),battle:battle({pets:{p1:{hp,max,full:0,wins:0,losses:0}}}),
   balance:0,open,busy,run:async(...args)=>{requests.push(args)}
  }));
  await show();assert.ok(!button('一键回满'));
  await show({blocked:'正在出战'});assert.ok(button('一键回满').props.disabled&&page().includes('正在出战'));
  await show({blocked:null},max);assert.ok(button('一键回满').props.disabled);
  await show({blocked:null},5,true);assert.ok(button('一键回满').props.disabled);
  await show({blocked:null});const restore=button('一键回满');
  assert.ok(!restore.props.disabled&&restore.props['aria-label'].includes('焰团'));
  await act(async()=>{await Promise.all([restore.props.onClick(),restore.props.onClick()])});
  assert.deepEqual(requests,[['petHeal',{petId:'p1'}]],'连点只提交当前灵宠一次');
 }
 await mount(React.createElement(PetVitals,{pet:pet(),battle:battle(),balance:500,open,busy:false}));
 assert.equal(button('回春丹'),undefined,'full 气血 and unhurt: no pill buttons at all');assert.equal(button('还魂丹'),undefined);
 // a kept pill is taken first, without coins, even when the coins would not do
 await mount(React.createElement(PetVitals,{pet:pet(),battle:battle({potionsHeld:{heal:2,revive:0},pets:{p1:{hp:30,max,full:5*3600000,wounded:false,spirit:false,wins:0,losses:1}}}),balance:0,open,busy:false}));
 await act(()=>button('服回春丹（存 2 颗）').props.onClick());
 assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{petId:'p1',kind:'heal',useHeld:true});assert.ok(forms.at(-1).description.includes('还有 2 颗'));
 // 缚灵索玩法取消（2026-12-13 群主）: no rope after a knock-out, in the record or at the end of the replay, and no 羁押 block;
 // a rope thrown before still reads in its record, without announcing itself again
 const ko=log({id:'b7',winner:0,knockout:true,ropeOffer:null});
 await mount(React.createElement(PetBattleSection,{data:data(battle({battles:[{...ko,coins:0,outsideWinWindow:true},{...ko,id:'old',coins:2,coinsLimited:true}]})),open,run,busy:false}));
 assert.ok(page().includes('开场不在奖励时段，未发胜利灵兽币'));
 assert.ok(page().includes('已按每日胜利灵兽币上限结算'),'旧战报原样解释');

 const noRope=()=>!buttons().some(b=>text(b).includes('甩缚灵索'));
 await mount(React.createElement(PetBattleSection,{data:data(battle({battles:[ko]})),open,run,busy:false}));
 assert.ok(noRope(),'no rope in the record');assert.ok(!page().includes('护主符')&&!page().includes('羁押'),'no 羁押 block');
 await act(()=>button('斗法规则').props.onClick());assert.ok(!page().includes('缚灵索'),'nor in the rules');
 await act(()=>button('回放').props.onClick());
 await act(()=>button('跳过').props.onClick());
 assert.ok(noRope(),'nor at the end of the replay');
 await mount(React.createElement(PetBattleSection,{data:data(battle({battles:[{...ko,rope:{result:'caught',chance:0.3,at:0,kind:'immortal'}}]})),open,run,busy:false}));
 assert.ok(page().includes('捆仙索捆住了它'),'an old rope still reads in its record');
 assert.ok(!renderer.root.findAll(n=>n.props?.['aria-label']==='缚灵索结算').length,'and is not announced');
 // 团体斗法 (宗主 2026-12-11): 2–3 of one's own against as many of theirs; the record says how many fell; the replay plays it
 {const three=[pet(),pet({id:'p2',kind:'water',name:'小澜',carried:false}),pet({id:'p3',kind:'qing',name:'青青',carried:false})];
  const fit={hp:max,max,full:0,wounded:false,spirit:false,wins:0,losses:0};
  const view=battle({pets:{p1:fit,p2:fit,p3:fit},opponents:[{playerId:'B',name:'阿B',kind:'qilin',stage:'adult',level:3,hp:80,max:100,wounded:false,tired:false,busy:false,team:2,
   lineup:[{kind:'qilin',stage:'adult',level:3,hp:80,max:100},{kind:'water',stage:'baby',level:7,hp:40,max:90}]}]});
  await mount(React.createElement(PetBattleSection,{data:data(view,three),open,run,busy:false}));
  // 团体战更显眼 (宗主 2026-12-12): 单挑 first; the 团体战 switch turns every card's button into 团体战 · N 对 N
  assert.ok(button('单挑')&&!button('团体战 · '),'单挑 to begin with');
  const lineup=()=>renderer.root.findAll(n=>n.props?.className==='pb-lineup');
  assert.equal(lineup().length,0,'团战阵容 only in 团体战 mode');
  await act(()=>renderer.root.find(n=>n.type==='button'&&n.props.className==='team').props.onClick());
  assert.ok(page().includes('只算 1 次出征'));assert.equal(button('单挑 '),undefined);
  // 团战阵容 (宗主 2026-12-13): who would defend, in order, with level and 气血
  assert.equal(lineup().length,1);assert.equal(lineup()[0].props['aria-label'],'阿B的团战阵容');
  assert.ok(page().includes('团战阵容1Lv.32Lv.7'),'in their order, with their levels');
  // 卡片 / 列表 (宗主 2026-12-12): the old one-row list shows the same buttons; back to cards again
  const ul=c=>renderer.root.findAll(n=>n.type==='ul'&&n.props.className?.startsWith(c)).length;
  assert.equal(ul('pb-foes'),1);await act(()=>button('列表').props.onClick());assert.equal(ul('pb-foes'),0);assert.equal(ul('pb-opponents'),1);
  assert.ok(button('团体战 · 2 对 2')&&button('光顾'),'the list has the same buttons');
  await act(()=>button('卡片').props.onClick());assert.equal(ul('pb-foes'),1);
  await act(()=>button('团体战 · 2 对 2').props.onClick());
  const f=forms.at(-1);assert.equal(f.action,'petBattle');
  {let card;await act(()=>{card=create(f.fields[0].optionView('p2'))});assert.equal(card.root.findAll(n=>n.type==='img').length,1,'the picture of the pet');assert.ok(JSON.stringify(card.toJSON()).includes('小澜'))}
  assert.deepEqual(f.values.team,['p1','p2'],'the one picked leads, as many as they have');
  // 自己排出场顺序 (宗主 2026-12-12): the order they are ticked in, whoever leads
  assert.equal(f.fields[0].ordered,true);
  assert.deepEqual(f.convert({...f.values,team:['p3','p1']}),{targetId:'B',petId:'p3',team:['p3','p1']},'in the order ticked');
  assert.throws(()=>f.convert({...f.values,team:['p1']}),/至少派 2 只/);assert.throws(()=>f.convert({...f.values,team:['p1','p2','p3']}),/最多派 2 只/);
  assert.match(f.description,/只占 1 次出征/);assert.match(f.description,/阿B现在的团战阵容：1\. .+Lv\.3，气血 80\/100）、2\. .+Lv\.7，气血 40\/90）/);
  // 自己出招 (宗主 2026-12-13): the 出招 switch sends manual with the same pets, and back to 全自动
  await act(()=>button('自己出招').props.onClick());
  await act(()=>button('团体战 · 2 对 2').props.onClick());
  {const g=forms.at(-1);assert.equal(g.title,'自己出招 · 团体斗法');assert.deepEqual(g.convert({...g.values,team:['p3','p1']}),{targetId:'B',petId:'p3',team:['p3','p1'],manual:true});assert.match(g.description,/每一招自己选/)}
  await act(()=>renderer.root.find(n=>n.type==='button'&&n.props.className!=='team'&&text(n).includes('单挑')).props.onClick());
  await act(()=>renderer.root.find(n=>n.type==='button'&&n.props.className?.startsWith('secondary')&&text(n)==='单挑').props.onClick());
  {const g=forms.at(-1);assert.equal(g.title,'自己出招 · 单挑');assert.deepEqual(g.convert(g.values),{targetId:'B',petId:'p1',manual:true})}
  await act(()=>button('全自动').props.onClick());
  await act(()=>renderer.root.find(n=>n.type==='button'&&n.props.className==='team').props.onClick());
  // a 自己出招 fight under way: 继续 opens its room, and nobody sets out meanwhile
  await mount(React.createElement(PetBattleSection,{data:data({...view,manual:{id:'m1',at:0,until:1,targetName:'阿B',size:1}},three),open,run,busy:false}));
  assert.ok(page().includes('和阿B自己出招的斗法还没打完'));assert.ok(button('继续'));
  assert.ok(page().includes('旧局在结算时核对原开场时间'));
  for(const winOpenAtStart of [true,false]){
   await mount(React.createElement(PetBattleSection,{data:data({...view,manual:{id:'m2',at:0,until:1,targetName:'阿B',size:1,winOpenAtStart}},three),open,run,busy:false}));
   assert.ok(page().includes(winOpenAtStart?'已锁定奖励时段':'开场不在奖励时段'));
  }
  await mount(React.createElement(PetBattleSection,{data:data(view,three),open,run,busy:false}));
  await act(()=>renderer.root.find(n=>n.type==='button'&&n.props.className==='team').props.onClick());
  // 记住上一次出战的灵宠（2026-12-16 用户）：单挑那只、团体战那几只按先后，存在这台设备上；那只不能出战了就照旧选带着的
  {const store=new Map(),had=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
   Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)}});
   try{
    await mount(React.createElement(PetBattleSection,{data:data(view,three),open,run,busy:false}));
    await act(()=>renderer.root.find(n=>n.type==='button'&&n.props.className?.startsWith('secondary')&&text(n)==='单挑').props.onClick());
    {const g=forms.at(-1);assert.equal(g.values.petId,'p1','第一次：带着的那只');g.convert({...g.values,petId:'p2'})}
    await act(()=>renderer.root.find(n=>n.type==='button'&&n.props.className==='team').props.onClick());
    await act(()=>button('团体战 · 2 对 2').props.onClick());
    {const g=forms.at(-1);assert.deepEqual(g.values.team,['p1','p2']);g.convert({...g.values,team:['p3','p1']})}
    // 重新打开斗法：单挑默认上次那只，团体战默认上次那几只（按上次的先后）
    await mount(React.createElement(PetBattleSection,{data:data(view,three),open,run,busy:false}));
    await act(()=>renderer.root.find(n=>n.type==='button'&&n.props.className?.startsWith('secondary')&&text(n)==='单挑').props.onClick());
    assert.equal(forms.at(-1).values.petId,'p2','单挑记住了上次的小澜');
    await act(()=>renderer.root.find(n=>n.type==='button'&&n.props.className==='team').props.onClick());
    await act(()=>button('团体战 · 2 对 2').props.onClick());
    assert.deepEqual(forms.at(-1).values.team,['p3','p1'],'团体战记住了上次的那两只和先后');
    // 上次那只重伤了：照旧选带着的那只；团体战里重伤的那只不勾
    const hurt={...view,pets:{...view.pets,p2:{...fit,hp:0,wounded:true},p3:{...fit,hp:0,wounded:true}}};
    await mount(React.createElement(PetBattleSection,{data:data(hurt,three),open,run,busy:false}));
    // 只剩 1 只能出战，按钮叫「挑战」
    await act(()=>renderer.root.find(n=>n.type==='button'&&n.props.className?.startsWith('secondary')&&text(n)==='挑战').props.onClick());
    assert.equal(forms.at(-1).values.petId,'p1','上次那只重伤：带着的那只');
   }finally{if(had)Object.defineProperty(globalThis,'localStorage',had);else delete globalThis.localStorage}
   await mount(React.createElement(PetBattleSection,{data:data(view,three),open,run,busy:false}));
   await act(()=>renderer.root.find(n=>n.type==='button'&&n.props.className==='team').props.onClick());}
  // 防守阵容 (宗主 2026-12-12): none set, the carried one defends; 设置 ticks up to three, in the order ticked
  assert.ok(page().includes('没设，带着的那只守家'));
  await act(()=>buttons().find(x=>text(x)==='设置').props.onClick());
  {const g=forms.at(-1);assert.equal(g.action,'petGuards');assert.equal(g.fields[0].ordered,true);assert.deepEqual(g.values.petIds,[]);
   assert.deepEqual(g.convert({...g.values,petIds:['p3','p1']}),{petIds:['p3','p1']},'in the order ticked');assert.deepEqual(g.convert({...g.values,petIds:[]}),{petIds:[]},'none: cleared');
   assert.match(g.description,/重伤或休养的跳过/)}
  await mount(React.createElement(PetBattleSection,{data:data({...view,guards:['p3','p1']},three),open,run,busy:false}));
  assert.ok(!page().includes('没设，带着的那只守家'));assert.ok(buttons().find(x=>text(x)==='调整'));
  await act(()=>buttons().find(x=>text(x)==='调整').props.onClick());assert.deepEqual(forms.at(-1).values.petIds,['p3','p1'],'the lineup as set');
  await mount(React.createElement(PetBattleSection,{data:data(view,three),open,run,busy:false}));
  const a=[side('me','fire','adult','焰团'),side('me','water','adult','小澜')],d=[side('B','qilin','adult',''),side('B','qing','adult','')];
  const teamLog={...log(),id:'t1',v:battleRulesVersion,attacker:a[0],defender:d[0],winner:0,knockout:true,coins:25,team:{attackers:a,defenders:d,ends:[[30,0],[0,0]],played:[[true,true],[true,true]]},
   ropeOffer:{kinds:[],block:null,until:Date.now()+600000,targets:[{petId:d[0].petId,kind:'qilin',stage:'adult',level:3,block:null},{petId:d[1].petId,kind:'qing',stage:'adult',level:3,block:'它正警觉'}]}};
  await mount(React.createElement(PetBattleSection,{data:data(battle({pets:{p1:fit},battles:[teamLog],capture:{rules:{ropes:[{id:'rope',name:'缚灵索',chance:0.1,price:30}],rope:{perWeek:1},days:3,newcomerDays:30,ransom:{price:150},ward:{price:50,max:1}},away:{},held:[],wards:0}}),[pet()]),open,run,busy:false}));
  assert.match(record(),/胜团体 2v2.*\+25 灵兽币.*焰团我方出征.*碧玉麒麟阿B.*击倒 2 只倒下 1 只/);
  assert.ok(!buttons().some(x=>text(x).includes('甩缚灵索')),'no rope after a 团体斗法 either, even from a record that still offers one');
  await act(()=>button('回放').props.onClick());assert.ok(button('跳过'),'the stage plays it');
  await act(()=>button('1 倍速').props.onClick());assert.ok(button('2 倍速'),'团体战报也能调速');
  await act(()=>button('跳过').props.onClick());assert.ok(page().includes('赢了！')&&page().includes('倒下了')&&page().includes('剩 30/'),page());}
 // 个人记录必须从自己一侧读：只算实际入账/扣款，不重算奖励，也不显示对方的自定义宠名。
 {
  const away=['qilin','qing','water'].map(k=>side('B',k,'adult','不应公开的名字'));
  const home=[lost.defender,side('me','panda','adult','团团'),side('me','water','adult','小澜')];
  const clean={...lost,id:'clean',attacker:away[0],winner:1,knockout:true,coins:90,
   team:{attackers:away,defenders:home,ends:[[0,0,0],[1,40,70]],played:[[true,true,true],[true,false,false]],sweep:30}};
  const manual={...log(),id:'manual',winner:0,coins:0,outsideWinWindow:true,
   team:{attackers:[home[0]],defenders:[away[0]],ends:[[31],[0]],played:[[true],[true]],moves:[]}};
  const rows=[clean,{...clean,id:'none',winner:0,coins:90},manual,
   {...clean,id:'free',coins:0,outsideWinWindow:true,team:{...clean.team,sweep:undefined,cleanWin:true}},
   {...lost,id:'rescue',rescue:'fixture',coins:0,winner:0}];
  await mount(React.createElement(PetBattleSection,{data:data(battle({battles:rows})),open,run,busy:false}));
  assert.match(record(),/胜团体 3v3.*\+90 灵兽币.*我方守家.*击倒 3 只倒下 0 只全胜/);
  assert.doesNotMatch(record(),/不应公开的名字|\+120/);
  assert.match(record(1),/负.*0 灵兽币/);assert.doesNotMatch(record(1),/\+90|全胜/);
  assert.match(record(2),/单挑.*0 灵兽币.*自己出招.*开场不在奖励时段/);assert.doesNotMatch(record(2),/团体/);
  const recent=journal().findAllByType('li').map(text);
  await act(()=>button('看全部 5 场').props.onClick());
  assert.deepEqual(journal().findAllByType('li').slice(0,3).map(text),recent);
  assert.match(record(3),/0 灵兽币.*全胜.*未发胜利灵兽币/);
  assert.match(record(4),/我方守家.*对手营救被对方救走了/);
  const actions=journal().findAllByType('button');
  assert.equal(actions.length,5);assert.match(actions[0].props['aria-label'],/回放.*我方守家.*阿B的碧玉麒麟/);
  assert.equal(button('只看最近 3 场').props['aria-controls'],journal().props.id);
 }
 // 从副本入口走到月羽小筑：已打开的确认不能跟着换价，服务器拒绝后只同步，不重买。
 {
  const priorFetch=globalThis.fetch,requests=[],at=Date.parse('2026-12-13T10:00:00Z'),day=Math.floor(at/86400000);
  const profile={coins:12,wins:[1,0,0],owned:['firefly'],counts:[1,0,0,0,0,0],equipped:[],aura:'',used:{},bonus:2,day,week:Math.floor((day+3)/7),readyAt:0,log:[],zone:0};
  const menu=(revision,price)=>({revision,items:[{id:'peach',price,limit:1}]});
  let current=menu(1,2),lost=true;
  const storeView=exchange=>{
   const d=data(battle());d.me={id:'shopper'};d.treasureShop.pets.tarnExchange=exchange;
   return React.createElement(PetBattleSection,{data:d,open,run,busy:false,hub:{exit(){},raid(){}}});
  };
  globalThis.document={hidden:false,addEventListener(){},removeEventListener(){}};
  globalThis.fetch=async(url,options)=>{
   assert.equal(url,'/api/pet-tarn');
   const {actor,command}=JSON.parse(options.body);assert.equal(actor,'shopper');requests.push(command);
   if(command.type==='buy'){
    if(command.exchangeRevision===2){current=menu(3,5);return Response.json({error:'月羽小筑已更新，请按新货架重新选择'},{status:409})}
    if(lost){lost=false;throw Error('回复丢失')}
    profile.coins=7;profile.used.peach=1;
   }
   return Response.json({state:{run:null,profile},at,pets:[],exchange:current});
  };
  const click=async title=>{const b=button(title);assert.ok(b,'缺少 '+title);assert.ok(!b.props.disabled);await act(async()=>b.props.onClick())};
  try{
   await mount(storeView());await click('落羽潭');await click('跳过教程');await click('月羽小筑');
   assert.ok(page().includes('蟠桃')&&!page().includes('回春丹'));await click('2 月羽');
   current=menu(2,4);await act(()=>renderer.update(storeView(current)));
   assert.ok(page().includes('未扣月羽'));assert.ok(!button('确认兑换'));await click('查看新货架');
   await click('4 月羽');await click('确认兑换');
   assert.deepEqual(requests.map(x=>x.type),['resume','buy','resume']);assert.ok(page().includes('已更新'));
   await click('5 月羽');await click('确认兑换');assert.ok(page().includes('回复丢失'));
   await click('重试上次操作');
   assert.deepEqual(requests.at(-2),requests.at(-1),'断线重试只重发相同的兑换编号和条件');
   assert.deepEqual({...requests.at(-1),id:'old'},{type:'buy',id:'old',item:'peach',week:profile.week,exchangeRevision:3,price:5});
   assert.ok(page().includes('本周已满')&&page().includes('7 月羽'));await click('永久光环');
   assert.ok(page().includes('本栏暂未上架奖励'));await click('回到潭边');await click('羽印');await click('出场光环');
   assert.ok(!button('碧潭流萤').props.disabled);assert.ok(page().includes('暂未上架'));await click('碧潭流萤');
   assert.equal(button('碧潭流萤').props['aria-pressed'],true);
  }finally{await act(()=>renderer.unmount());renderer=null;globalThis.fetch=priorFetch;delete globalThis.document}
 }
 console.log('PASS pet battle UI: opponents and limits, challenge confirmation, unseen battles, replay from the seed, old rules, 气血 and pills, 羁押');
}finally{if(renderer)await act(()=>renderer.unmount())}
