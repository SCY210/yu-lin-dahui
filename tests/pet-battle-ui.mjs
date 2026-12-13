import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import {create} from 'react-test-renderer';

await build({entryPoints:['app/pet-battle.tsx'],outfile:'.test-output/pet-battle-ui.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',alias:{'@':resolve('.')},external:['react','react/*','react-dom','react-dom/*'],loader:{'.css':'empty','.webp':'empty','.png':'empty'},logLevel:'error'});
const {PetBattleSection,PetVitals,PetOwnerTools}=await import(pathToFileURL(resolve('.test-output/pet-battle-ui.mjs')).href);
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
const button=t=>buttons().find(b=>text(b).includes(t));
const page=()=>text(renderer.toJSON());
try{
 // 整齐一点 (宗主 2026-12-11): six opponents at a time, the ones that can be challenged first; the rest on request
 {const many=[...Array(9)].map((_,k)=>({playerId:'M'+k,name:'球友'+k,kind:'qing',stage:'adult',level:3,hp:k===0?0:80,max:100,wounded:k===0,tired:false,busy:false}));
  await mount(React.createElement(PetBattleSection,{data:data(battle({opponents:many})),open,run,busy:false}));
  assert.equal(buttons().filter(b=>text(b)==='光顾').length,6);assert.ok(!page().includes('球友0'),'the knocked-out one goes to the end');
  await act(()=>button('看全部 9 位球友').props.onClick());assert.equal(buttons().filter(b=>text(b)==='光顾').length,9);
  assert.ok(!button('首领战'),'no raid, no switch');}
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
 assert.ok(page().includes('碧玉麒麟 · 成年 Lv.3')&&page().includes('五行无克'),'fire against earth');
 assert.ok(!page().includes('品阶低于你的'),'any stage may be challenged');
 assert.equal(button('重伤中').props.disabled,true);
 assert.equal(button('重伤后休养中').props.disabled,true,'knocked out and not yet back at 50%');
 await act(()=>button('挑战').props.onClick());
 assert.equal(forms.at(-1).action,'petBattle');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{targetId:'B',petId:'p1'});
 assert.ok(forms.at(-1).description.includes('被打空就重伤'));
 assert.ok(forms.at(-1).description.includes('赢了得到战意，还能回复上限 50% 的气血。输了扣 5 羽币。'),'the same stage and level: all of it, and what losing costs');
 // 阿C's carried pet is 重伤: another of theirs stands in, and says so
 {const card=name=>text(renderer.root.findAll(n=>n.type==='li'&&text(n).includes(name))[0]);
  assert.ok(card('阿C').includes('青羽灵雀 · 幼崽 Lv.1')&&card('阿C').includes('替补守家'));assert.ok(!card('阿B').includes('替补守家'));}
 await act(()=>buttons().filter(b=>text(b)==='挑战')[1].props.onClick());
 assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{targetId:'C',petId:'p1'});assert.ok(forms.at(-1).description.includes('由它替补守家'));
 assert.ok(forms.at(-1).description.includes('你比对方高 1 阶，赢了击倒羽币、亲密和回血只有平常的 50%（回复上限 25% 的气血）。输了扣 5 羽币。'),'以大欺小 by stage is said before the fight; 2 levels higher takes nothing off (v21)');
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
 assert.ok(page().includes('阿B派碧玉麒麟来挑战你的焰团'));
 assert.equal(page().includes('扣 5 羽币'),false,'no fine recorded: none shown');
 await mount(React.createElement(PetBattleSection,{data:data(battle({battles:[{...lost,id:'fined',winner:0,fine:5}],unseen:0})),open,run,busy:false}));
 assert.ok(page().includes('扣 5 羽币'),'斗法输了扣羽币 shows on the loss');
 await mount(React.createElement(PetBattleSection,{data:data(battle({battles:[lost],unseen:1})),open,run,busy:false}));
 await act(()=>button('回放').props.onClick());
 assert.equal(renderer.root.findAllByType('iframe')[0].props.src,'/lingchong/arena.html?a=qilin&as=adult&b=fire&bs=adult&ea=e&eb=f');
 assert.ok(page().includes('准备开打'));
 // 回放搞好一点 (宗主 2026-12-11): 2 倍速 while it plays; at the end every step is listed, and 再看一遍 starts it over
 await act(()=>button('1 倍速').props.onClick());assert.ok(button('2 倍速'));
 await act(()=>button('跳过').props.onClick());
 assert.ok(page().includes(r.winner===1?'赢了！':'输了。'),'the replay ends as the battle did');
 assert.equal(renderer.root.findAll(n=>n.type==='ol'&&n.props.className==='pb-replay-log')[0].findAllByType('li').length,r.steps.length,'every step in the list');
 assert.ok(page().includes(`打完 · 共 ${r.rounds} 回合`));
 await act(()=>button('再看一遍').props.onClick());assert.ok(page().includes('准备开打'));assert.equal(button('关闭'),undefined);
 await act(()=>button('跳过').props.onClick());
 assert.ok(page().includes(`${r.hp[1]}/${lost.defender.max}`),'and shows what was left');
 await act(()=>button('关闭').props.onClick());
 assert.equal(renderer.root.findAllByType('iframe').length,0);
 // A battle this member just started plays by itself once its record arrives, and stays closed once closed.
 await mount(React.createElement(PetBattleSection,{data:data(battle()),open,run,busy:false}));
 const started=log({id:'b9'});
 await act(()=>renderer.update(React.createElement(PetBattleSection,{data:data(battle({battles:[started]})),open,run,busy:false})));
 assert.equal(renderer.root.findAllByType('iframe').length,1,'the new battle opens');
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
 assert.ok(page().includes('规则：出征次数最多攒 5 次，用掉的每 10 分钟回来 1 次；气血不用管 1 小时从空到满；不限品阶；每只灵宠每天最多被挑战 2 次'));
 // 会心的机制 (宗主 2026-12-13): written out from the rules' own numbers; 暴击 is called 会心 everywhere
 assert.ok(page().includes('会心：每次打中都要判一次会心，几率 18%，会心的这一下伤害 ×1.5'));assert.ok(page().includes('裂空爪、冰棱爪 36%，白泽的昆仑神火 30%'));
 assert.ok(page().includes('灵动 +5%、刚烈 +6%'));assert.ok(page().includes('对方护体时还会减半'));assert.ok(!page().includes('暴击'));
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
 // The pet panel: 气血, marks, moves locked by stage, and the two pills.
 await mount(React.createElement(PetVitals,{pet:pet(),battle:battle({pets:{p1:{hp:10,max,full:5*3600000,wounded:true,spirit:false,wins:0,losses:1}}}),balance:500,open,busy:false}));
 assert.ok(page().includes(`气血 10/${max}`));assert.ok(page().includes('重伤'));
 assert.ok(page().includes(`气血回到 ${Math.ceil(max*0.25)}（25%）就好，不用回满`),'重伤 ends at a quarter, not at full');assert.ok(page().includes('在那之前开始的活动里它不算携带'));
 assert.ok(!page().includes('别人不能挑战它'),'no 重伤后休养 flag: nothing said');
 await mount(React.createElement(PetVitals,{pet:pet(),battle:battle({pets:{p1:{hp:30,max,full:3600000,wounded:false,recovering:true,spirit:false,wins:0,losses:1}}}),balance:500,open,busy:false}));
 assert.ok(page().includes(`气血回到 ${Math.ceil(max*0.5)}（50%）之前，别人不能挑战它`),'重伤后休养');
 await mount(React.createElement(PetVitals,{pet:pet(),battle:battle({pets:{p1:{hp:10,max,full:5*3600000,wounded:true,spirit:false,wins:0,losses:1}}}),balance:500,open,busy:false}));
 assert.ok(!page().includes('燃心伤害'),'the moves are in app/pet-skills.tsx (tests/pet-skills-ui.mjs)');
 await mount(React.createElement(PetVitals,{pet:pet(),battle:battle({pets:{p1:{hp:10,max,full:5*3600000,wounded:true,spirit:false,wins:0,losses:1}}}),balance:500,open,busy:false}));
 await act(()=>button('还魂丹').props.onClick());
 assert.equal(forms.at(-1).action,'petPotion');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{petId:'p1',kind:'revive',expectedPrice:300});
 assert.ok(forms.at(-1).description.includes('解除重伤'));
 // the owner's tools, folded under 「宗主工具」: heal everyone, and the potion prices
 const tools=async(d,unfold=true)=>{await mount(React.createElement(PetOwnerTools,{data:d,open,busy:false}));if(unfold)await act(()=>button('宗主工具').props.onClick())};
 await mount(React.createElement(PetOwnerTools,{data:data(battle()),open,busy:false}));
 assert.equal(renderer.toJSON(),null,'members do not see them');
 await mount(React.createElement(PetBattleSection,{data:data(battle({owner:true})),open,run,busy:false}));
 assert.ok(!button('宗主：'),'not in the 斗法 tab');
 await tools(data(battle({owner:true})),false);
 assert.ok(button('宗主工具')&&!button('宗主：赏赐全员回满'),'folded at first');
 await act(()=>button('宗主工具').props.onClick());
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
 await tools({treasureShop:{balance:500,pets:{items:[pet()],battle:battle({owner:true}),eggPrice:300,pokeEgg:{price:100,odds:[]},quicken:{name:'催灵火',price:200,held:0},fruit:{name:'灵果',price:10,held:0,holdLimit:50,free:3}}}});
 await act(()=>button('宗主：灵宠道具价格').props.onClick());
 assert.deepEqual(forms.at(-1).values,{heal:80,revive:300,fruit:10,egg:300,pokeEgg:100,quicken:200});assert.deepEqual(forms.at(-1).convert({heal:'20',revive:'40',fruit:'6',egg:'200',pokeEgg:'120',quicken:'50'}),{heal:20,revive:40,fruit:6,egg:200,pokeEgg:120,quicken:50});
 await mount(React.createElement(PetVitals,{pet:pet(),battle:battle(),balance:500,open,busy:false}));
 assert.equal(button('回春丹'),undefined,'full 气血 and unhurt: no pill buttons at all');assert.equal(button('还魂丹'),undefined);
 // a kept pill is taken first, without coins, even when the coins would not do
 await mount(React.createElement(PetVitals,{pet:pet(),battle:battle({potionsHeld:{heal:2,revive:0},pets:{p1:{hp:30,max,full:5*3600000,wounded:false,spirit:false,wins:0,losses:1}}}),balance:0,open,busy:false}));
 await act(()=>button('服回春丹（存 2 颗）').props.onClick());
 assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{petId:'p1',kind:'heal',useHeld:true});assert.ok(forms.at(-1).description.includes('还有 2 颗'));
 // 羁押: the rope after a knock-out, in the record and at the end of the replay.
 const rules={rope:{name:'缚灵索',perWeek:1,window:600000},ropes:[{id:'vine',name:'藤缚索',chance:0.01,price:10},{id:'rope',name:'缚灵索',chance:0.1,price:30},{id:'immortal',name:'捆仙索',chance:0.3,price:100},{id:'soul',name:'夺灵索',chance:0.001,price:250,keep:true}],ward:{name:'护主符',price:120,max:1},ransom:{name:'赎灵',price:150},days:3,alert:86400000,escapePerLevel:0.04,revenge:{boost:1.2,days:7},newcomerDays:30};
 const capture=f=>({off:false,rules,wards:0,ropesWeek:0,held:[],away:{},all:null,...f});
 const ko=log({id:'b7',winner:0,knockout:true,ropeOffer:{kinds:rules.ropes,block:null,until:0}});
 await mount(React.createElement(PetBattleSection,{data:data(battle({battles:[ko],capture:capture()})),open,run,busy:false}));
 await act(()=>button('回放').props.onClick());
 await act(()=>button('跳过').props.onClick());
 // the one in the replay comes after the one in the record
 await act(()=>buttons().filter(b=>text(b).includes('甩缚灵索')).at(-1).props.onClick());
 // four ropes to choose from; the surest the purse allows (500 羽币) comes first, and the price follows the choice
 assert.equal(forms.at(-1).action,'petRope');assert.deepEqual(forms.at(-1).values,{battleId:'b7',kind:'immortal'});
 assert.deepEqual(forms.at(-1).fields[0].options,[['vine','藤缚索 · 成功率 1% · 10 羽币'],['rope','缚灵索 · 成功率 10% · 30 羽币'],['immortal','捆仙索 · 成功率 30% · 100 羽币'],['soul','夺灵索 · 成功率 0.1% · 250 羽币 · 成功就永久归你']]);
 assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{battleId:'b7',kind:'immortal',expectedPrice:100});
 assert.deepEqual(forms.at(-1).convert({battleId:'b7',kind:'vine'}),{battleId:'b7',kind:'vine',expectedPrice:10});
 assert.equal(renderer.root.findAllByType('iframe').length,0,'the replay closes for the rope');
 await mount(React.createElement(PetBattleSection,{data:data(battle({battles:[{...ko,ropeOffer:{kinds:rules.ropes,block:'它本周已经被羁押过一次',until:0}}],capture:capture()})),open,run,busy:false}));
 assert.equal(button('它本周已经被羁押过一次').props.disabled,true);
 await mount(React.createElement(PetBattleSection,{data:data(battle({battles:[{...ko,ropeOffer:null,rope:{result:'caught',chance:0.3,at:0,kind:'immortal'}}],capture:capture()})),open,run,busy:false}));
 assert.ok(page().includes('捆仙索捆住了它'));
 assert.ok(!renderer.root.findAll(n=>n.props?.['aria-label']==='缚灵索结算').length,'a rope already thrown before the page opened is not announced again');
 // 缚灵索结算: the rope just thrown shows how it went once its record arrives, once
 const thrown=rope=>React.createElement(PetBattleSection,{data:data(battle({battles:[{...ko,ropeOffer:null,rope:{chance:0.001,at:1,kind:'soul',...rope}}],capture:capture()})),open,run,busy:false});
 for(const [result,title,line] of [['taken','夺灵成功！','永久归你'],['caught','捆住了！','押在你座下 3 天'],['broke','没捆住','挣断了'],['ward','被护主符挡下','带着护主符']]){
  await mount(React.createElement(PetBattleSection,{data:data(battle({battles:[ko],capture:capture()})),open,run,busy:false}));
  await act(()=>renderer.update(thrown({result})));
  const box=()=>renderer.root.findAll(n=>n.props?.['aria-label']==='缚灵索结算');
  assert.equal(box().length,1,result);assert.ok(text(box()[0]).includes(title),result);assert.ok(text(box()[0]).includes(line),text(box()[0]));
  assert.ok(text(box()[0]).includes('夺灵索 · 成功率 0.1% · 花了 250 羽币'));
  await act(()=>button('知道了').props.onClick());assert.equal(box().length,0,'closed');
  await act(()=>renderer.update(thrown({result})));assert.equal(box().length,0,'and not again');
 }
 // even with another tab open
 await mount(React.createElement(PetBattleSection,{data:data(battle({battles:[ko],capture:capture()})),open,run,busy:false,active:false}));
 await act(()=>renderer.update(React.createElement(PetBattleSection,{data:data(battle({battles:[{...ko,ropeOffer:null,rope:{result:'taken',chance:0.001,at:1,kind:'soul'}}],capture:capture()})),open,run,busy:false,active:false})));
 assert.ok(page().includes('夺灵成功！'));
 await mount(React.createElement(PetBattleSection,{data:data(battle({battles:[{...ko,side:1,ropeOffer:null,rope:{result:'taken',chance:0.001,at:0,kind:'soul'}}],capture:capture()})),open,run,busy:false}));
 assert.ok(page().includes('被夺灵索夺走，归对方所有'));
 // with 30 羽币 only the two cheaper ropes are affordable: the 缚灵索 comes first, the 捆仙索 says so
 await mount(React.createElement(PetBattleSection,{data:data(battle({battles:[ko],capture:capture()}),[pet()],30),open,run,busy:false}));
 await act(()=>button('甩缚灵索').props.onClick());
 assert.deepEqual(forms.at(-1).values,{battleId:'b7',kind:'rope'});assert.ok(forms.at(-1).fields[0].options[2][1].includes('羽币不足'));
 await mount(React.createElement(PetBattleSection,{data:data(battle({battles:[ko],capture:capture()}),[pet()],9),open,run,busy:false}));
 assert.equal(button('甩缚灵索').props.disabled,true,'not even the cheapest rope');
 // A pet held: carry it or let it go; the 护主符; the owner of the club's switch and list.
 const held={petId:'B-water',kind:'water',stage:'baby',level:2,ownerName:'阿B',left:30*3600000,carried:false};
 await mount(React.createElement(PetBattleSection,{data:data(battle({capture:capture({held:[held],all:[{petId:'B-water',kind:'water',ownerName:'阿B',byName:'我',left:3600000}]})})),open,run,busy:false}));
 assert.ok(page().includes('座下羁押：阿B 的沧澜灵鲤'));assert.ok(page().includes('约 30 小时后回去'));
 await act(()=>button('携带它').props.onClick());assert.deepEqual([forms.at(-1).action,forms.at(-1).convert(forms.at(-1).values)],['petCarry',{petId:'B-water'}]);
 await act(()=>button('放它回去').props.onClick());assert.equal(forms.at(-1).action,'petRelease');
 await act(()=>button('买护主符').props.onClick());assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{expectedPrice:120});
 await act(()=>button('宗主：关闭羁押').props.onClick());assert.deepEqual([forms.at(-1).action,forms.at(-1).convert(forms.at(-1).values)],['petCaptureSwitch',{enabled:false}]);
 await act(()=>button('放回').props.onClick());assert.equal(forms.at(-1).action,'petCaptureFree');
 // A pet of one's own away: it does not set out, the panel shows where it is, and another pet goes to rescue it.
 const awayEntry={kind:'water',stage:'baby',name:'小澜',byId:'C',byName:'阿C',left:2*3600000,guard:{kind:'qing',stage:'adult',level:4},triedToday:false};
 const two=[pet(),pet({id:'p2',kind:'water',name:'小澜',stage:'baby',carried:false,away:true})];
 const both=battle({pets:{p1:{hp:max,max,full:0,wounded:false,spirit:false,wins:2,losses:1},p2:{hp:10,max:60,full:0,wounded:true,spirit:false,wins:0,losses:1}},capture:capture({away:{p2:awayEntry}})});
 await mount(React.createElement(PetBattleSection,{data:data(both,two),open,run,busy:false}));
 assert.ok(!page().includes('出征的灵宠'),'the away pet is not offered to set out');
 assert.ok(page().includes('营救「小澜」：在 阿C 座下'));
 await act(()=>button('去营救').props.onClick());
 assert.deepEqual([forms.at(-1).action,forms.at(-1).convert(forms.at(-1).values)],['petBattle',{targetId:'C',petId:'p1',rescue:'p2'}]);
 await mount(React.createElement(PetVitals,{pet:two[1],battle:both,balance:500,open,busy:false}));
 assert.ok(page().includes('在 阿C 座下'));assert.ok(page().includes('约 2 小时后回来'));assert.ok(!page().includes('回春丹'));
 await act(()=>button('赎灵').props.onClick());assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{petId:'p2',expectedPrice:150});
 // 团体斗法 (宗主 2026-12-11): 2–3 of one's own against as many of theirs; the record says how many fell; the replay plays it
 {const three=[pet(),pet({id:'p2',kind:'water',name:'小澜',carried:false}),pet({id:'p3',kind:'qing',name:'青青',carried:false})];
  const fit={hp:max,max,full:0,wounded:false,spirit:false,wins:0,losses:0};
  const view=battle({pets:{p1:fit,p2:fit,p3:fit},opponents:[{playerId:'B',name:'阿B',kind:'qilin',stage:'adult',level:3,hp:80,max:100,wounded:false,tired:false,busy:false,team:2}]});
  await mount(React.createElement(PetBattleSection,{data:data(view,three),open,run,busy:false}));
  // 团体战更显眼 (宗主 2026-12-12): 单挑 first; the 团体战 switch turns every card's button into 团体战 · N 对 N
  assert.ok(button('单挑')&&!button('团体战 · '),'单挑 to begin with');
  await act(()=>renderer.root.find(n=>n.type==='button'&&n.props.className==='team').props.onClick());
  assert.ok(page().includes('只算 1 次出征'));assert.equal(button('单挑 '),undefined);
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
  assert.match(f.description,/只占 1 次出征/);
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
  await mount(React.createElement(PetBattleSection,{data:data(view,three),open,run,busy:false}));
  await act(()=>renderer.root.find(n=>n.type==='button'&&n.props.className==='team').props.onClick());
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
  assert.ok(page().includes('你派 2 只灵宠团体挑战阿B')&&page().includes('击倒 2 只 · 倒下 1 只')&&page().includes('+25 羽币'),page());
  await act(()=>button('甩缚灵索').props.onClick());
  const r=forms.at(-1);assert.equal(r.action,'petRope');assert.deepEqual(r.fields[0].options.map(o=>o[0]),[d[0].petId],'only one a rope can catch');
  assert.deepEqual(r.convert(r.values),{battleId:'t1',kind:'rope',expectedPrice:30,petId:d[0].petId});
  await act(()=>button('回放').props.onClick());assert.ok(button('跳过'),'the stage plays it');
  await act(()=>button('跳过').props.onClick());assert.ok(page().includes('赢了！')&&page().includes('倒下了')&&page().includes('剩 30/'),page());}
 console.log('PASS pet battle UI: opponents and limits, challenge confirmation, unseen battles, replay from the seed, old rules, 气血 and pills, 羁押');
}finally{if(renderer)await act(()=>renderer.unmount())}
