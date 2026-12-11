import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import {create} from 'react-test-renderer';
mkdirSync('.test-output',{recursive:true});
await build({stdin:{contents:"export {default as Garden} from './app/pet-garden'; export {default as GardenButton} from './app/pet-garden-button'; export {default as Overview} from './app/pet-overview';",resolveDir:process.cwd(),sourcefile:'pet-garden-entry.ts'},bundle:true,platform:'node',format:'esm',outfile:'.test-output/pet-garden-ui.mjs',jsx:'automatic',loader:{'.css':'empty','.webp':'empty','.png':'empty'},alias:{'@':resolve('.')},external:['react','react/*','react-dom','react-dom/*','lucide-react'],logLevel:'error',plugins:[{name:'test-dialog',setup(builder){
 builder.onResolve({filter:/components\/ui\/dialog$/},()=>({path:'dialog',namespace:'test-dialog'}));
 builder.onLoad({filter:/.*/,namespace:'test-dialog'},()=>({loader:'js',contents:`import {createElement} from 'react';export const Dialog=({children,onOpenChange})=>createElement('div',{'data-dialog':true,onOpenChange},children);export const DialogContent=({children,...props})=>createElement('section',props,children);export const DialogHeader=({children})=>createElement('header',null,children);export const DialogTitle=({children})=>createElement('h2',null,children);export const DialogDescription=({children})=>createElement('p',null,children);`}));
}}]});
const {Garden,Overview}=await import(pathToFileURL(resolve('.test-output/pet-garden-ui.mjs')).href);
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
globalThis.addEventListener=()=>{};globalThis.removeEventListener=()=>{};globalThis.location={origin:'https://club.example'};
const oldFetch=globalThis.fetch,requests=[],replies=[];
globalThis.fetch=async url=>{requests.push(String(url));const next=replies.shift();assert.ok(next,'unexpected request');return new Response(JSON.stringify(next.body),{status:next.status??200})};
const text=n=>typeof n==='string'||typeof n==='number'?String(n):Array.isArray(n)?n.map(text).join(''):n?.children?.map(text).join('')??'';
let ui;const forms=[],visits=[];
const open=(title,action,values,fields,convert,description)=>forms.push({title,action,values,convert,description});
const page=()=>text(ui.toJSON());
const buttons=()=>ui.root.findAllByType('button'),button=t=>buttons().find(b=>text(b).includes(t));
const mine={id:'p1',kind:'fire',name:'焰团',source:'draw',stage:'adult',affinity:120,level:3,hatch:6,inNest:false,carried:true,games:40,canHatch:false,canGrow:false,canAscend:false,care:{}};
const rules={rope:{name:'缚灵索',perWeek:1,window:600000},ropes:[{id:'vine',name:'藤缚索',chance:0.01,price:10},{id:'rope',name:'缚灵索',chance:0.1,price:30},{id:'immortal',name:'捆仙索',chance:0.3,price:100}],ward:{name:'护主符',price:120,max:1},ransom:{name:'赎灵',price:150},days:3,alert:86400000,escapePerLevel:0.04,revenge:{boost:1.2,days:7},newcomerDays:30};
const battle=f=>({pets:{p1:{hp:100,max:104,full:0,wounded:false,spirit:false,wins:0,losses:0}},opponents:[{playerId:'B',name:'阿B',kind:'qilin',stage:'adult',level:3,hp:80,max:100,wounded:false,tired:false,busy:false}],
 battles:[],unseen:0,sortiesToday:0,sortiesWeek:0,sorties:{left:1,cap:5,next:null},limits:{sortieCap:5,sortieEvery:10,fullMinutes:60,challengedPerDay:2,rounds:12},block:null,busy:false,potions:{heal:{name:'回春丹',price:80},revive:{name:'还魂丹',price:300}},
 capture:{off:false,rules,wards:0,ropesWeek:0,held:[],away:{},all:null},...f});
const data=b=>({treasureShop:{balance:500,pets:{items:[mine],battle:b}}});
const garden={playerId:'B',name:'阿B',self:false,eggs:2,pets:[
 {id:'B-qilin',kind:'qilin',name:'麒麒',stage:'adult',level:3,hp:80,max:100,wins:4,losses:2,carried:true,wounded:false,away:null},
 {id:'B-water',kind:'water',name:'',stage:'baby',level:1,hp:60,max:60,wins:0,losses:0,carried:false,wounded:false,away:{byId:'C',byName:'阿C',left:5*3600000}},
 {id:'B-egg',kind:'fire',name:'',stage:'egg',level:1,hp:0,max:0,wins:0,losses:0,carried:false,wounded:false,away:null,hatch:2.5,inNest:true}],
 held:[{petId:'D-duck',kind:'duck',name:'鸭鸭',stage:'baby',ownerId:'D',ownerName:'阿D',left:3600000}]};
async function mount(b,reply=garden){if(ui)await act(()=>ui.unmount());replies.push({body:reply});let closed=false;
 await act(async()=>{ui=create(React.createElement(Garden,{playerId:'B',ctx:{data:data(b),open,busy:false,visit:id=>visits.push(id)},onClose:()=>{closed=true}}))});
 await act(async()=>{await new Promise(r=>setTimeout(r,0))});return ()=>closed}
try{
 // Every pet with its name, the carried one first, the eggs counted and the pet held there.
 let closed=await mount(battle());
 assert.equal(requests.at(-1),'/api/pet-garden?playerId=B');
 assert.deepEqual(visits,['B'],'the visit is recorded');
 assert.ok(page().includes('阿B 的灵宠园'));assert.ok(page().includes('麒麒'));assert.ok(page().includes('沧澜灵鲤'),'an unnamed pet goes by its kind');
 assert.ok(page().includes('4 胜 2 负'));assert.ok(page().includes('焰尾灵狸灵蛋'));assert.ok(page().includes('孵化 2.5/6 局'));assert.ok(page().includes('座下羁押：阿D 的「鸭鸭」'));
 // 全家福 first: every pet at home on one platform (the one away in 羁押 is not there); 「单只互动」 is the single stage
 assert.equal(ui.root.findAllByType('iframe')[0].props.src,'/lingchong/garden.html');
 assert.ok(button('全家福 · 2'),'two at home, the one held away left out');
 await act(()=>button('单只互动').props.onClick());
 assert.equal(ui.root.findAllByType('iframe')[0].props.src,'/lingchong/stage.html');
 // Challenge the carried pet straight from here: the dialog closes and the usual confirmation opens.
 await act(()=>button('派「焰团」挑战它').props.onClick());
 assert.ok(closed());assert.equal(forms.at(-1).action,'petBattle');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{targetId:'B',petId:'p1'});
 // A pet that is not carried does not answer a challenge; one away shows where it is.
 await act(()=>buttons().find(b=>text(b).includes('沧澜灵鲤')).props.onClick());
 assert.ok(!button('挑战它'));assert.ok(page().includes('被 阿C 羁押着'));assert.ok(page().includes('只有 TA 正携带的那只会迎战'));
 // An egg: its progress, no challenge, and the stage shows the egg.
 await act(()=>buttons().find(b=>text(b).includes('焰尾灵狸灵蛋')).props.onClick());
 assert.ok(page().includes('2.5/6 局 · 42%'));assert.ok(page().includes('灵蛋不能被挑战'));assert.ok(!button('挑战它'));
 // Out of sorties: the reason is on the button.
 await mount(battle({block:'今天已经出征过了，明天再来'}));
 assert.equal(button('今天已经出征过了').props.disabled,true);
 // B holds one of mine: a rescue from here.
 const away={kind:'water',stage:'baby',name:'小澜',byId:'B',byName:'阿B',left:3600000,guard:{kind:'qilin',stage:'adult',level:3},triedToday:false};
 await mount(battle({capture:{off:false,rules,wards:0,ropesWeek:0,held:[],away:{p9:away},all:null}}));
 await act(()=>button('营救「小澜」').props.onClick());
 assert.deepEqual([forms.at(-1).action,forms.at(-1).convert(forms.at(-1).values)],['petBattle',{targetId:'B',petId:'p1',rescue:'p9'}]);
 // An empty garden, and a failed read.
 await mount(battle(),{...garden,pets:[],eggs:0,held:[]});
 assert.ok(page().includes('阿B 的灵宠园还空着'));
 if(ui)await act(()=>ui.unmount());replies.push({body:{error:'这位球友没有灵宠园'},status:400});
 await act(async()=>{ui=create(React.createElement(Garden,{playerId:'B',ctx:{data:data(battle()),open},onClose:()=>{}}))});
 await act(async()=>{await new Promise(r=>setTimeout(r,0))});
 assert.ok(page().includes('这位球友没有灵宠园'));
 // 宗主：全宗斗法与光顾
 if(ui)await act(()=>ui.unmount());
 const side=(name,kind)=>({name,kind,petName:'',stage:'baby'});
 await act(async()=>{ui=create(React.createElement(Overview,{view:{battles:[{id:'x',at:Date.UTC(2026,11,10,18),attacker:side('阿A','fire'),defender:side('阿B','qilin'),winner:0,knockout:true,rescue:false,rope:'caught'}],visits:[{at:Date.UTC(2026,11,10,19),by:'阿C',to:'阿D'}],sorties:{left:1,cap:5,next:null},limits:{sortieCap:5,sortieEvery:10,fullMinutes:60,challengedPerDay:2,rounds:12},
  members:[{playerId:'b',name:'阿B',sortiesToday:0,sortiesWeek:1,challengedToday:2,challengedWeek:5,wins:3,losses:6,tally:{since:Date.UTC(2026,11,11,9),sorties:4,challenged:9,beaten:6}},
   {playerId:'c',name:'阿C',sortiesToday:0,sortiesWeek:0,challengedToday:0,challengedWeek:0,wins:0,losses:0,tally:null}]},onClose:()=>{}}))});
 // the 球友 tab comes first: each one's 出征 and 被挑战, today, this week and in all
 assert.ok(page().includes('出征 今天 0 · 本周 1　被挑战 今天 2 · 本周 5'),page());
 assert.ok(page().includes('累计（12/11 起）：出征 4 次，被挑战 9 次，其中守家输 6 次 · 灵宠总战绩 3 胜 6 负'));
 assert.ok(page().includes('累计：还没有记录'));assert.ok(page().includes('出征次数最多攒 5 次，用掉的每 10 分钟回来 1 次'));
 await act(()=>button('斗法 1').props.onClick());
 assert.ok(page().includes('攻胜'));assert.ok(page().includes('阿A的焰尾灵狸挑战阿B的碧玉麒麟 · 击倒 · 缚灵索捆走了败方'));
 await act(()=>button('光顾 1').props.onClick());assert.ok(page().includes('阿C 光顾了 阿D 的灵宠园'));
 console.log('PASS pet garden UI: visit recorded, owner overview with sorties and challenges per member, every pet with names, eggs with progress and pets held, challenge and rescue from the visit, reasons on the button, empty and failed reads');
}finally{if(ui)await act(()=>ui.unmount());globalThis.fetch=oldFetch}
