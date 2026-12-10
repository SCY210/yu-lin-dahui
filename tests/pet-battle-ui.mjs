import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import {create} from 'react-test-renderer';

await build({entryPoints:['app/pet-battle.tsx'],outfile:'.test-output/pet-battle-ui.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',alias:{'@':resolve('.')},external:['react','react/*','react-dom','react-dom/*'],loader:{'.css':'empty','.webp':'empty','.png':'empty'},logLevel:'error'});
const {PetBattleSection,PetVitals}=await import(pathToFileURL(resolve('.test-output/pet-battle-ui.mjs')).href);
const {fight,petMaxHp}=await import(pathToFileURL(resolve('.test-output/pet-battle-ui.mjs')).href).then(()=>build({entryPoints:['lib/domain/pet-battle-rules.ts'],outfile:'.test-output/pet-battle-rules.mjs',bundle:true,platform:'node',format:'esm',logLevel:'error'})).then(()=>import(pathToFileURL(resolve('.test-output/pet-battle-rules.mjs')).href));
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
globalThis.addEventListener=()=>{};globalThis.removeEventListener=()=>{};globalThis.location={origin:'https://club.example'};
const text=n=>typeof n==='string'||typeof n==='number'?String(n):Array.isArray(n)?n.map(text).join(''):n?.children?.map(text).join('')??'';
const pet=f=>({id:'p1',kind:'fire',name:'焰团',source:'draw',stage:'adult',affinity:120,level:3,hatch:6,inNest:false,carried:true,games:40,canHatch:false,canGrow:false,canAscend:false,care:{},...f});
const max=petMaxHp('fire','adult',3);
const side=(playerId,kind,stage,name)=>({playerId,petId:playerId+'-'+kind,kind,stage,level:3,hp:petMaxHp(kind,stage,3),max:petMaxHp(kind,stage,3),name});
const log=(f)=>{const attacker=side('me','fire','adult','焰团'),defender=side('B','qilin','adult',''),seed=4242,r=fight(attacker,defender,seed);
 return {id:'b1',at:Date.parse('2026-12-10T18:00:00Z'),v:1,seed,attacker,defender,winner:r.winner,knockout:r.knockout,coins:r.knockout?10:0,attackerName:'我',defenderName:'阿B',side:0,...f}};
const battle=f=>({pets:{p1:{hp:max,max,full:0,wounded:false,spirit:false,wins:2,losses:1}},
 opponents:[{playerId:'B',name:'阿B',kind:'qilin',stage:'adult',level:3,hp:80,max:100,wounded:false,tired:false,busy:false},
  {playerId:'C',name:'阿C',kind:'qing',stage:'baby',level:1,hp:60,max:60,wounded:false,tired:false,busy:false},
  {playerId:'D',name:'阿D',kind:'water',stage:'ascend',level:4,hp:0,max:140,wounded:true,tired:false,busy:false}],
 battles:[],unseen:0,sortiesToday:0,sortiesWeek:1,limits:{perDay:1,perWeek:3,challengedPerDay:2,rounds:12},block:null,busy:false,
 potions:{heal:{name:'回春丹',price:80},revive:{name:'还魂丹',price:300,perWeek:1}},revivedThisWeek:0,...f});
const data=(b,items=[pet()],balance=500)=>({treasureShop:{balance,pets:{items,battle:b}}});
let renderer;const forms=[],runs=[];
const open=(title,action,values,fields,convert,description)=>forms.push({title,action,values,fields,convert,description});
const run=async(action,payload)=>{runs.push([action,payload])};
async function mount(el){if(renderer)await act(()=>renderer.unmount());await act(()=>{renderer=create(el)})}
const buttons=()=>renderer.root.findAllByType('button');
const button=t=>buttons().find(b=>text(b).includes(t));
const page=()=>text(renderer.toJSON());
try{
 // Data saved before 斗法 existed renders nothing rather than failing.
 await mount(React.createElement(PetBattleSection,{data:data(undefined),open,run,busy:false}));
 assert.equal(renderer.toJSON(),null);
 // The opponents: a lower stage, a knocked-out pet and the element relation; challenging goes through a confirmation.
 await mount(React.createElement(PetBattleSection,{data:data(battle()),open,run,busy:false}));
 assert.ok(page().includes('今天还能出征 1 次 · 本周 1/3'));
 assert.ok(page().includes('碧玉麒麟 · 成年 Lv.3 · 五行无克'),'fire against earth');
 assert.equal(button('品阶低于你的').props.disabled,true,'不能以大欺小');
 assert.equal(button('重伤中').props.disabled,true);
 await act(()=>button('挑战').props.onClick());
 assert.equal(forms.at(-1).action,'petBattle');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{targetId:'B',petId:'p1'});
 assert.ok(forms.at(-1).description.includes('被打空就重伤'));
 // Out of sorties: every challenge is off, with the reason.
 await mount(React.createElement(PetBattleSection,{data:data(battle({sortiesToday:1,block:'今天已经出征过了，明天再来'})),open,run,busy:false}));
 assert.ok(page().includes('今天已经出征过了，明天再来，现在不能出征'));
 assert.equal(button('挑战').props.disabled,true);
 // A battle fought against this member while away: marked seen, and its replay plays the stored seed.
 runs.length=0;
 const lost=log({side:1,attackerName:'阿B',defenderName:'我',attacker:side('B','qilin','adult',''),defender:side('me','fire','adult','焰团')});
 const r=fight(lost.attacker,lost.defender,lost.seed);Object.assign(lost,{winner:r.winner,knockout:r.knockout});
 await mount(React.createElement(PetBattleSection,{data:data(battle({battles:[lost],unseen:1})),open,run,busy:false}));
 assert.deepEqual(runs,[['petBattleSeen',{}]]);
 assert.ok(page().includes('阿B派碧玉麒麟来挑战你的焰团'));
 await act(()=>button('回放').props.onClick());
 assert.equal(renderer.root.findAllByType('iframe')[0].props.src,'/lingchong/arena.html?a=qilin&as=adult&b=fire&bs=adult');
 assert.ok(page().includes('准备开打'));
 await act(()=>button('跳过').props.onClick());
 assert.ok(page().includes(r.winner===1?'赢了！':'输了。'),'the replay ends as the battle did');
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
 // A battle from older rules shows only the result.
 await mount(React.createElement(PetBattleSection,{data:data(battle({battles:[log({v:0})]})),open,run,busy:false}));
 await act(()=>button('回放').props.onClick());
 assert.ok(page().includes('旧规则'));
 // The pet panel: 气血, marks, moves locked by stage, and the two pills.
 await mount(React.createElement(PetVitals,{pet:pet(),battle:battle({pets:{p1:{hp:30,max,full:5*3600000,wounded:true,spirit:false,wins:0,losses:1}}}),balance:500,open,busy:false}));
 assert.ok(page().includes(`气血 30/${max}`));assert.ok(page().includes('重伤'));assert.ok(page().includes('下一场活动里它不算携带'));
 assert.ok(page().includes('燃心伤害 ×1，下一击 ×2（化形解锁）'));assert.ok(!page().includes('狐火伤害 ×1.6（'),'the third move is open for an adult');
 await act(()=>button('还魂丹').props.onClick());
 assert.equal(forms.at(-1).action,'petPotion');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{petId:'p1',kind:'revive',expectedPrice:300});
 assert.ok(forms.at(-1).description.includes('解除重伤'));
 await mount(React.createElement(PetVitals,{pet:pet(),battle:battle(),balance:500,open,busy:false}));
 assert.equal(button('回春丹').props.disabled,true,'full 气血 needs no pill');
 console.log('PASS pet battle UI: opponents and limits, challenge confirmation, unseen battles, replay from the seed, old rules, 气血 and pills');
}finally{if(renderer)await act(()=>renderer.unmount())}
