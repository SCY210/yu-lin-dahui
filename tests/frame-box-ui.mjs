import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import {create} from 'react-test-renderer';

// 对话框换成无头外壳；FramedAvatar 会动态加载画面并操作 document，这里换成只包住头像的外壳。
// 全屏揭晓 FrameDrawShow 挂在 document.body 上，这里换成记下参数、只渲染标题和「收下」的外壳。
const shell=`import {createElement as h} from 'react';const box=({children})=>h('section',null,children);const heading=({children})=>h('h2',null,children);`;
await build({entryPoints:['tests/fixtures/frame-box-preview.tsx'],outfile:'.test-output/frame-box-ui-fixture.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',alias:{'@':resolve('.')},external:['react','react/*','react-dom','react-dom/*'],loader:{'.css':'empty'},banner:{js:"import {createRequire} from 'node:module';const require=createRequire(import.meta.url);"},plugins:[{name:'headless-frame-box-shells',setup(b){
 b.onResolve({filter:/components\/ui\/dialog$/},()=>({path:'dialog',namespace:'frame-box-ui'}));
 b.onResolve({filter:/^\.\/avatar-frame$/},()=>({path:'avatar-frame',namespace:'frame-box-ui'}));
 b.onResolve({filter:/^\.\/frame-draw-show$/},()=>({path:'frame-draw-show',namespace:'frame-box-ui'}));
 b.onLoad({filter:/.*/,namespace:'frame-box-ui'},a=>({loader:'js',resolveDir:resolve('.'),contents:a.path==='frame-draw-show'?`import {createElement as h} from 'react';import {frameName} from './lib/domain/avatar-frame-catalog';export function FrameDrawShow(p){globalThis.drawShow=p;return h('section',{className:'fds-shell'},h('h2',null,p.prize?p.prize.title:'道友喜得「'+frameName(p.frame)+'」'),h('button',{type:'button',onClick:p.onClose},p.prize?.take??'收下'))}export function FrameDrawTenShow(p){globalThis.drawTen=p;return h('section',{className:'fds-ten-shell'},h('h2',null,p.title),h('button',{type:'button',onClick:p.onClose},'尽数收下'))}`:a.path==='dialog'?shell+`export const Dialog=({open,children})=>open?children:null;export const DialogContent=box,DialogHeader=box,DialogTitle=heading,DialogDescription=box;`:`import {createElement as h} from 'react';export const FramedAvatar=({frame,size,children})=>h('span',{className:'yf-shell '+(size??''),'data-frame':frame},children);`}));
}}]});
const {default:Preview}=await import(pathToFileURL(resolve('.test-output/frame-box-ui-fixture.mjs')).href);
const previous=globalThis.IS_REACT_ACT_ENVIRONMENT;globalThis.IS_REACT_ACT_ENVIRONMENT=true;
// 跑灯用 setTimeout 逐步推进。React 加载时已记下真实定时器，这里只在跑灯段落换上假时钟并手动推进。
const real={set:globalThis.setTimeout,clear:globalThis.clearTimeout},clock={now:0,id:0,timers:new Map()};
function fakeTimers(){clock.now=0;clock.timers.clear();globalThis.setTimeout=(fn,ms=0)=>{const id=++clock.id;clock.timers.set(id,{fn,at:clock.now+ms});return id};globalThis.clearTimeout=id=>{clock.timers.delete(id)}}
function realTimers(){globalThis.setTimeout=real.set;globalThis.clearTimeout=real.clear}
async function tick(ms){const end=clock.now+ms;for(;;){const next=[...clock.timers].sort((a,b)=>a[1].at-b[1].at)[0];if(!next||next[1].at>end)break;clock.timers.delete(next[0]);clock.now=next[1].at;await act(()=>next[1].fn())}clock.now=end}
let renderer,props;const forms=[];
const text=n=>typeof n==='string'||typeof n==='number'?String(n):Array.isArray(n)?n.map(text).join(''):n?.children?.map(text).join('')??'';
const page=()=>text(renderer.toJSON());
const buttons=()=>renderer.root.findAllByType('button');
const button=label=>buttons().find(b=>text(b)===label);
const sells=()=>buttons().filter(b=>b.props.className?.includes('fb-sell'));
const drawButton=()=>buttons().find(b=>b.props.className?.includes('fb-draw'));
const tenButton=()=>buttons().find(b=>b.props.className?.includes('fb-ten'));
/** A 十连 as the server leaves it: every draw carries the batch id, newest first in the shop view. */
const tenDraws=(batch,list,box='classic')=>list.map((d,i)=>({requestId:i?batch+':'+(i+1):batch,box,at:100+i,batch,...d})).reverse();
const allCells=()=>renderer.root.findAll(n=>n.type==='li'&&n.props.className?.startsWith('fb-cell')&&!n.props.className.includes('fb-blank'));
const cells=()=>allCells().filter(c=>!c.props.className.includes('fb-pcell'));
const pcells=()=>allCells().filter(c=>c.props.className.includes('fb-pcell'));
const prizeNames=['聚灵符','续脉符','替死符','金钟符','20 羽币','还魂丹','10 羽币','回春丹','5 羽币','空空如也'];
const cellOf=name=>allCells().find(c=>c.findByType('button').props['aria-label'].startsWith('查看'+name));
const lamps=()=>allCells().filter(c=>/fb-(lit|hit|trail)/.test(c.props.className)).map(c=>[text(c.findAll(n=>n.props.className==='fb-name')[0]),c.props.className.match(/fb-(lit|hit|trail2?)/)[0]]);
const tagged=()=>cells().filter(c=>c.findAll(n=>n.type==='span'&&n.props.className==='fb-tag').length).map(c=>text(c.findAll(n=>n.props.className==='fb-name')[0]));
const titles=()=>renderer.root.findAllByType('h2').map(text);
const revealTitle=()=>titles().find(t=>t.startsWith('道友喜得'));
async function mount(next){props={onOpen:f=>forms.push(f),...next};if(renderer)await act(()=>renderer.unmount());await act(()=>{renderer=create(React.createElement(Preview,props),{createNodeMock:()=>({getBoundingClientRect:()=>({x:12,y:34,width:100,height:140,top:34,left:12})})})})}
// 模拟服务端写入后的新快照：只改收藏、佩戴或囊中羽币。
async function update(next){props={...props,...next};await act(()=>renderer.update(React.createElement(Preview,props)))}
async function press(b,label){assert.ok(b,label);assert.ok(!b.props.disabled,label+' must be enabled');await act(()=>b.props.onClick())}
const view=name=>press(cellOf(name)?.findByType('button'),'view '+name);
const sellOf=name=>sells().find(b=>b.props['aria-label']===`卖出${name} · 50 羽币`);
const names=['墨羽流云','竹林听风','朱雀涅槃','金石朱印','山月听潮','海神三叉戟'];
try{
 // 展柜：六款都在格子里，戴着本人头像；已拥有的格子有小签并压暗。
 await mount({owned:['ink-feather','bamboo-wind'],worn:'ink-feather',balance:1000});
 assert.deepEqual(cells().map(c=>text(c.findAll(n=>n.props.className==='fb-name')[0])),names,'every frame has a compartment, in catalog order');
 assert.equal(renderer.root.findAll(n=>n.props.className==='yf-shell fb-face').length,6);
 assert.deepEqual(tagged(),['墨羽流云','竹林听风'],'only owned compartments carry 已拥有');
 for(const c of cells())assert.equal(c.props.className.includes('fb-owned'),tagged().includes(text(c.findAll(n=>n.props.className==='fb-name')[0])));
 assert.ok(cellOf('墨羽流云').findByType('button').props['aria-label'].endsWith('（已拥有）'));
 // 信息栏：价格、囊中羽币、已收集、规则和启匣一次按钮；卖出只在介绍里出现。
 const stats=text(renderer.root.findByProps({className:'fb-stats'}));
 for(const part of ['每抽30 羽币','囊中1,000 羽币','已收集2 / 6'])assert.ok(stats.includes(part),part);
 assert.ok(page().includes('每抽 5% 开出灵环（金），否则开出灵符（紫）、灵宠丹药（蓝 · 绿）、羽币（蓝 · 绿 · 白）或空空如也；连续 9 次没出灵环，第 10 次必出。灵环只出你还没有的款；不想要的可以卖出，每款得 50 羽币'));assert.ok(stats.includes('天道酬勤10 抽内'),'no draws yet: ten to go');assert.ok(!page().includes('必定集齐'),'sells make the old six-draw promise wrong');
 // 下层奇珍格：灵环以外的奖品各占一格，写明概率和档位；点开看说明，不能操作。
 assert.deepEqual(pcells().map(c=>text(c.findAll(n=>n.props.className==='fb-name')[0])),prizeNames,'every other prize has a compartment, in odds order');
 assert.deepEqual(pcells().map(c=>text(c.findAll(n=>n.props.className==='fb-odd')[0])),['2%','4.5%','5%','10.5%','9.5%','4%','18.5%','6%','5%','30%']);
 assert.ok(pcells()[3].props.className.includes('fb-tier-purple'));assert.ok(pcells()[9].props.className.includes('fb-tier-none'));
 await view('还魂丹');assert.ok(page().includes('回满气血并解除重伤'));assert.ok(page().includes('每抽 4%'));assert.ok(page().includes('开出后收进储物戒'));
 await view('金钟符');assert.ok(titles().includes('金钟符'));assert.ok(page().includes('下一个输掉的计分小局不扣积分'));assert.ok(page().includes('每抽 10.5%'));assert.ok(page().includes('开出后收进储物戒'));assert.equal(sells().length,0);
 await view('空空如也');assert.ok(page().includes('天道酬勤照常计数'));
 assert.equal(text(drawButton()),'启匣一次 · 30 羽币');assert.ok(!drawButton().props.disabled);assert.equal(sells().length,0,'actions live in the details, not on the shelf');assert.equal(lamps().length,0);
 // 点格子看介绍：已拥有的可佩戴和卖出，载荷严格只有 frameId 和 expectedPrice，requestId 由服务端注入。
 await view('竹林听风');assert.ok(titles().includes('竹林听风'));assert.ok(page().includes('翠玉框缠金丝竹节'));assert.ok(page().includes('已拥有 · 收在储物戒'));
 assert.equal(sells().length,1);await press(sellOf('竹林听风'),'sell bamboo');assert.ok(!titles().includes('竹林听风'),'the confirmation takes over from the details');
 let form=forms.at(-1);assert.equal(form.action,'frameSell');assert.deepEqual(form.values,{frameId:'bamboo-wind',expectedPrice:50});assert.deepEqual(form.fields,[]);
 assert.deepEqual(form.convert({...form.values,reason:'ignored',requestId:'ignored'}),{frameId:'bamboo-wind',expectedPrice:50});
 for(const part of ['竹林听风','50 羽币','收藏中移除','再抽到','30 羽币'])assert.ok(form.description.includes(part),part);assert.ok(!form.description.includes('卸下'),'an unworn frame has nothing to take off');
 await view('竹林听风');await press(button('佩戴'),'wear bamboo');form=forms.at(-1);assert.equal(form.action,'frameEquip');assert.deepEqual(form.convert({...form.values,reason:'ignored'}),{frameId:'bamboo-wind'});assert.ok(form.description.includes('换上「竹林听风」'));
 await view('墨羽流云');assert.ok(page().includes('已拥有 · 佩戴中'));await press(button('佩戴中 · 卸下'),'take off');form=forms.at(-1);assert.equal(form.action,'frameEquip');assert.deepEqual(form.convert(form.values),{frameId:null});
 await view('墨羽流云');await press(sellOf('墨羽流云'),'sell worn');form=forms.at(-1);assert.deepEqual(form.convert(form.values),{frameId:'ink-feather',expectedPrice:50});assert.ok(form.description.includes('卸下'),'selling the worn frame says it comes off');
 await view('朱雀涅槃');assert.ok(titles().includes('朱雀涅槃'));assert.ok(page().includes('尚未拥有'));assert.equal(sells().length,0);assert.equal(button('佩戴'),undefined,'a frame not owned cannot be worn or sold');
 // 忙碌时抽取、格子、佩戴和卖出都禁用（介绍已打开时也一样）。
 await mount({owned:['ink-feather','bamboo-wind'],worn:'ink-feather',busy:true});assert.ok(drawButton().props.disabled);assert.ok(cells().every(c=>c.findByType('button').props.disabled),'busy disables the compartments');
 await update({busy:false});await view('墨羽流云');await update({busy:true});const actions=buttons().filter(b=>/fb-(wear|sell)/.test(b.props.className??''));assert.equal(actions.length,2);assert.ok(actions.every(b=>b.props.disabled),'busy disables wear and sell');
 // 囊中羽币不足不能抽并写明原因，但仍可卖出。
 await mount({owned:['ink-feather'],balance:20});assert.ok(drawButton().props.disabled);assert.ok(text(drawButton()).includes('羽币不足'));assert.ok(page().includes('还差 10 羽币'));
 await view('墨羽流云');assert.ok(!sellOf('墨羽流云').props.disabled);
 // 集齐后禁用；卖出一款，抽取恢复可用且不揭晓。
 const all=['ink-feather','bamboo-wind','vermilion-phoenix','cinnabar-seal','moon-mountain','sea-trident'];
 await mount({owned:all,worn:'sea-trident'});assert.ok(drawButton().props.disabled);assert.equal(text(drawButton()),'已集齐天机匣');assert.ok(page().includes('卖出一款后可再抽'));assert.equal(tagged().length,6);
 await update({owned:all.slice(0,5),worn:undefined});assert.ok(!drawButton().props.disabled);assert.ok(page().includes('已收集5 / 6'));assert.equal(revealTitle(),undefined,'a sale never reveals');assert.equal(lamps().length,0,'a sale never runs the lamp');
 // 卖掉再抽回同一款：先跑灯，停在抽中的格子闪两下，再揭晓；卖出本身不揭晓也不跑灯。
 fakeTimers();
 await mount({owned:['ink-feather','bamboo-wind'],worn:'bamboo-wind'});
 await update({owned:['ink-feather'],worn:undefined});assert.equal(revealTitle(),undefined,'selling does not reveal');assert.equal(lamps().length,0);assert.ok(page().includes('已收集1 / 6'));
 await press(drawButton(),'draw');form=forms.at(-1);assert.equal(form.action,'frameDraw');assert.deepEqual(form.values,{box:'classic',expectedPrice:30});assert.deepEqual(form.convert({...form.values,reason:'ignored'}),{box:'classic',expectedPrice:30});
 await update({owned:['ink-feather','bamboo-wind'],worn:'bamboo-wind',balance:750});
 assert.equal(revealTitle(),undefined,'the lamp runs before the reveal');let lit=lamps();assert.equal(lit.filter(l=>l[1]==='fb-lit').length,1,'one lit compartment');
 assert.ok(drawButton().props.disabled,'no second draw while the lamp runs');assert.ok(cells().every(c=>c.findByType('button').props.disabled));
 assert.deepEqual(tagged(),['墨羽流云'],'the drawn compartment keeps its secret until the lamp stops');
 const seen=new Set(lit.map(l=>l[0]));await tick(300);lit=lamps();assert.ok(lit.some(l=>l[1]==='fb-trail'),'the lamp leaves a trail');lit.forEach(l=>seen.add(l[0]));
 for(let t=300;t<2100;t+=100){await tick(100);lamps().forEach(l=>seen.add(l[0]))}
 assert.equal(seen.size,16,'the lamp passes every frame and prize compartment');for(const n of [...names,...prizeNames])assert.ok(seen.has(n),n);assert.equal(revealTitle(),undefined);
 await tick(200);assert.deepEqual(lamps(),[['竹林听风','fb-hit']],'the lamp stops on the drawn frame and only it flashes');assert.equal(revealTitle(),undefined,'the flash comes before the reveal');
 await tick(800);assert.equal(revealTitle(),'道友喜得「竹林听风」','a frame drawn back after a sale is revealed');
 assert.equal(globalThis.drawShow.frame,'bamboo-wind');assert.deepEqual(globalThis.drawShow.from,{x:12,y:34,width:100,height:140},'the full-screen reveal starts from the drawn compartment');
 assert.equal(globalThis.drawShow.owned,2);assert.equal(globalThis.drawShow.total,6);assert.equal(globalThis.drawShow.player.name,'虚构道友');assert.equal(lamps().length,0);assert.equal(clock.timers.size,0);
 assert.deepEqual(tagged(),['墨羽流云','竹林听风']);assert.ok(page().includes('已收集2 / 6'));
 await press(button('收下'),'close reveal');assert.equal(revealTitle(),undefined);assert.ok(!drawButton().props.disabled,'back to the cabinet');
 // 开出灵符：同样先跑灯走遍两层展柜，停在下层的灵符格闪两下，再从这一格全屏揭晓（紫档配色）。
 await mount({owned:['ink-feather'],balance:1000,draws:[],luck:{classic:4}});
 await press(drawButton(),'draw a talisman with the lamp');await update({draws:[{requestId:'t1',box:'classic',at:1,tier:'purple',talisman:'double'}],luck:{classic:5},balance:970});
 assert.equal(revealTitle(),undefined,'the lamp runs before a prize reveal too');assert.equal(lamps().length,1);assert.ok(drawButton().props.disabled);assert.ok(pcells().every(c=>c.findByType('button').props.disabled));
 for(let t=0;t<2300;t+=100)await tick(100);
 assert.deepEqual(lamps(),[['聚灵符','fb-hit']],'the lamp stops on the drawn prize');assert.equal(revealTitle(),undefined);
 await tick(800);assert.equal(revealTitle(),'道友喜得「聚灵符」');assert.equal(globalThis.drawShow.prize.tier,'purple');assert.equal(globalThis.drawShow.frame,undefined);
 assert.deepEqual(globalThis.drawShow.from,{x:12,y:34,width:100,height:140},'the prize reveal starts from its compartment');assert.ok(globalThis.drawShow.prize.note.includes('翻倍'));assert.ok(globalThis.drawShow.prize.line.includes('已收进储物戒'));
 assert.equal(lamps().length,0);assert.equal(clock.timers.size,0);await press(button('收下'),'take the talisman');assert.equal(revealTitle(),undefined);assert.ok(!drawButton().props.disabled);
 await update({owned:['ink-feather','bamboo-wind'],balance:760});assert.equal(revealTitle(),undefined,'an unrelated refresh does not reveal again');assert.equal(lamps().length,0);
 // 点了抽取又取消、随后卖出：收藏只减少，不能误揭晓。
 await press(drawButton(),'draw then cancel');await update({owned:['bamboo-wind'],worn:undefined,balance:810});await tick(5000);assert.equal(revealTitle(),undefined,'a sale after a cancelled draw does not reveal');assert.equal(lamps().length,0);
 // 没点抽取时收藏变化（例如刷新）不揭晓。
 await mount({owned:['ink-feather']});await update({owned:['ink-feather','moon-mountain']});await tick(5000);assert.equal(revealTitle(),undefined,'only a draw from this page reveals');assert.equal(lamps().length,0);
 // 跑灯中途离开页面：定时器全部清理。
 await press(drawButton(),'draw then leave');await update({owned:['ink-feather','moon-mountain','sea-trident']});assert.equal(lamps().length,1);assert.equal(clock.timers.size,1);
 await act(()=>renderer.unmount());renderer=undefined;assert.equal(clock.timers.size,0,'unmounting clears the lamp timer');
 // 十连启匣：按钮在启匣一次下面，确认框写明总价；跑灯只走一圈（每格一次），停在最后戴上的灵环，再一次揭晓全部十样。
 await mount({owned:['ink-feather'],worn:'ink-feather',balance:1000,draws:[],luck:{classic:0}});
 assert.equal(text(tenButton()),'十连启匣 · 300 羽币');assert.ok(!tenButton().props.disabled);assert.ok(page().includes('连开 10 次，十连必出至少一款灵环；中途集齐就停下，只扣已开的次数。'));
 await press(tenButton(),'draw ten');form=forms.at(-1);assert.equal(form.action,'frameDraw');assert.equal(form.title,'十连启匣 · 天机匣');
 assert.deepEqual(form.values,{box:'classic',expectedPrice:30,count:10});assert.deepEqual(form.convert({...form.values,reason:'ignored'}),{box:'classic',expectedPrice:30,count:10});
 for(const part of ['花 300 羽币（每抽 30 羽币 × 10 次）','十连至少开出一款灵环','中途集齐天机匣就停下，只扣已开的次数','最后戴着这一批最后抽到的一款','十连扣 300 羽币后剩余 700 羽币'])assert.ok(form.description.includes(part),part);
 const ten=tenDraws('b1',[{tier:'gold',frameId:'bamboo-wind'},{tier:'purple',talisman:'shield'},{tier:'blue',coins:20},{tier:'none'},{tier:'green',coins:10},{tier:'white',coins:5},{tier:'green',potion:'heal'},{tier:'none'},{tier:'none'},{tier:'gold',frameId:'moon-mountain'}]);
 await update({owned:['ink-feather','bamboo-wind','moon-mountain'],worn:'moon-mountain',balance:735,draws:ten,luck:{classic:0}});
 assert.equal(globalThis.drawTen,undefined,'the lamp runs before the summary');assert.ok(drawButton().props.disabled&&tenButton().props.disabled,'no draw while the lamp runs');
 assert.deepEqual(tagged(),['墨羽流云'],'neither new frame shows 已拥有 before the lamp stops');
 const lap=new Set(lamps().map(l=>l[0]));for(let t=0;t<2300;t+=100){await tick(100);lamps().forEach(l=>lap.add(l[0]))}
 assert.equal(lap.size,16,'one lap passes every compartment');assert.deepEqual(lamps(),[['山月听潮','fb-hit']],'the lamp stops on the frame worn last');
 await tick(800);const shown=globalThis.drawTen;assert.ok(shown,'one summary for all ten');assert.equal(revealTitle(),undefined,'no single reveal');assert.equal(shown.title,'十连机缘 · 喜得 2 款灵环');
 assert.deepEqual(shown.items.map(i=>i.name),['竹林听风','山月听潮','金钟符','20 羽币','10 羽币','回春丹','5 羽币','空空如也','空空如也','空空如也'],'new frames first, then the rest rarest first');
 assert.deepEqual(shown.items.filter(i=>i.frame).map(i=>[i.frame,i.worn]),[['bamboo-wind',false],['moon-mountain',true]]);assert.ok(shown.items.slice(2).every(i=>i.art&&!i.frame));
 assert.deepEqual(shown.lines,['启匣 10 次，共 300 羽币','新灵环 2 款 · 灵符 1 张 · 灵宠丹药 1 颗 · 羽币 +35 · 空空如也 3 次','已为你戴上「山月听潮」（这一批最后抽到的一款）','天道酬勤：再抽 10 次内必出灵环']);
 assert.equal(shown.player.name,'虚构道友');assert.equal(lamps().length,0);assert.equal(clock.timers.size,0);assert.deepEqual(tagged(),['墨羽流云','竹林听风','山月听潮']);
 await press(button('尽数收下'),'close the summary');assert.equal(renderer.root.findAll(n=>n.props.className==='fds-ten-shell').length,0);assert.ok(!tenButton().props.disabled);delete globalThis.drawTen;
 await update({balance:700});assert.equal(renderer.root.findAll(n=>n.props.className==='fds-ten-shell').length,0,'a refresh does not show the summary again');
 // 羽币不够十次：启匣一次照常可用，十连禁用并写明还差多少；集齐后没有十连按钮。
 await mount({owned:['ink-feather'],balance:200});assert.ok(!drawButton().props.disabled);assert.ok(tenButton().props.disabled);assert.ok(page().includes('十连需要 300 羽币，还差 100 羽币。'));
 await mount({owned:all,worn:'sea-trident'});assert.equal(tenButton(),undefined);
 // 减少动态效果时跳过跑灯，直接揭晓。
 globalThis.matchMedia=q=>({matches:q.includes('prefers-reduced-motion')});
 await mount({owned:['ink-feather']});await press(drawButton(),'draw reduced');await update({owned:['ink-feather','cinnabar-seal'],worn:'cinnabar-seal'});
 assert.equal(revealTitle(),'道友喜得「金石朱印」','reduced motion reveals at once');assert.equal(lamps().length,0);assert.equal(clock.timers.size,0);
 // 十连中途集齐就停下：总揭晓写明只启匣了几次、扣了多少；减少动态效果时不跑灯直接显示。
 await mount({owned:['ink-feather','xmas-a'],balance:1000,draws:[],luck:{}});
 const tabsNow=renderer.root.findAll(n=>n.type==='button'&&n.props['aria-pressed']!==undefined);await press(tabsNow[1],'christmas tab for ten');
 await press(tenButton(),'ten from christmas');assert.deepEqual(forms.at(-1).values,{box:'xmas',expectedPrice:30,count:10});
 await update({owned:['ink-feather','xmas-a','xmas-b','xmas-c'],worn:'xmas-c',balance:940,draws:tenDraws('b2',[{tier:'gold',frameId:'xmas-b'},{tier:'gold',frameId:'xmas-c'}],'xmas'),luck:{xmas:0}});
 assert.equal(lamps().length,0);assert.equal(globalThis.drawTen.title,'十连机缘 · 喜得 2 款灵环');
 assert.deepEqual(globalThis.drawTen.lines,['瑞雪匣已集齐，启匣 2 次后停下，只扣 60 羽币','新灵环 2 款','已为你戴上「瑞鹿 · 星夜」（这一批最后抽到的一款）','瑞雪匣已全部集齐']);
 await press(button('尽数收下'),'close the short ten');delete globalThis.drawTen;
 // 五个机缘匣：页签切换展柜、价格和已收集，抽盒载荷带上所选机缘匣。
 await mount({owned:['ink-feather','xmas-b'],balance:1000});
 const tabs=()=>renderer.root.findAll(n=>n.type==='button'&&n.props['aria-pressed']!==undefined);
 assert.deepEqual(tabs().map(text),['天机匣 · 6 款','瑞雪匣 · 3 款','新岁匣 · 3 款','灵兽匣 · 12 款','星宿匣 · 12 款']);
 await press(tabs()[1],'christmas tab');assert.equal(cells().length,3);assert.deepEqual(tagged(),['糖霜 · 姜饼小侠']);assert.ok(titles().includes('瑞雪匣'));
 const xmasStats=text(renderer.root.findByProps({className:'fb-stats'}));for(const part of ['每抽30 羽币','已收集1 / 3'])assert.ok(xmasStats.includes(part),part);
 await press(drawButton(),'draw christmas');form=forms.at(-1);assert.equal(form.action,'frameDraw');assert.deepEqual(form.values,{box:'xmas',expectedPrice:30});
 await press(tabs()[3],'zodiac tab');assert.equal(cells().length,12);assert.ok(titles().includes('灵兽匣'));assert.equal(tagged().length,0);
 // 奖池：天机公示列出每一档；天道酬勤随连续没出灵环的次数倒数；开出灵符、羽币或空空如也都全屏揭晓（这里减少动态效果，不跑灯）。
 await mount({owned:['ink-feather'],balance:1000,draws:[],luck:{classic:7}});
 const odds=renderer.root.findByProps({className:'fb-odds'});const rows=odds.findAllByType('tr').slice(1).map(r=>r.findAllByType('td').map(text));
 assert.deepEqual(rows,[['金','灵环（这个机缘匣里你还没有的款）','5%'],['紫','聚灵符','2%'],['紫','续脉符','4.5%'],['紫','替死符','5%'],['紫','金钟符','10.5%'],['蓝','20 羽币','9.5%'],['蓝','还魂丹','4%'],['绿','10 羽币','18.5%'],['绿','回春丹','6%'],['白','5 羽币','5%'],['空','空空如也','30%']]);
 assert.ok(text(renderer.root.findByProps({className:'fb-stats'})).includes('天道酬勤3 抽内'));
 await press(drawButton(),'draw for a talisman');form=forms.at(-1);for(const part of ['5% 开出灵环','灵符、灵宠丹药、羽币或空空如也','再抽 3 次内必出灵环'])assert.ok(form.description.includes(part),part);
 await update({draws:[{requestId:'r1',box:'classic',at:1,tier:'purple',talisman:'shield'}],luck:{classic:8},balance:850});
 assert.equal(revealTitle(),'道友喜得「金钟符」','a talisman prize gets the full-screen reveal');assert.ok(globalThis.drawShow.prize.line.includes('紫档 · 已收进储物戒'));assert.equal(lamps().length,0);
 assert.ok(drawButton().props.disabled,'no second draw while the reveal is open');
 await press(button('收下'),'take prize');assert.equal(revealTitle(),undefined);
 assert.ok(text(renderer.root.findByProps({className:'fb-recent'})).includes('金钟符'));assert.ok(text(renderer.root.findByProps({className:'fb-stats'})).includes('天道酬勤2 抽内'));
 await press(drawButton(),'draw for coins');await update({draws:[{requestId:'r2',box:'classic',at:2,tier:'blue',coins:100},{requestId:'r1',box:'classic',at:1,tier:'purple',talisman:'shield'}],luck:{classic:9},balance:800});
 assert.equal(revealTitle(),'道友喜得 100 羽币');assert.equal(globalThis.drawShow.prize.tier,'blue');assert.ok(globalThis.drawShow.prize.line.includes('已存入你的羽币'));
 await press(button('收下'),'take coins');assert.ok(text(renderer.root.findByProps({className:'fb-stats'})).includes('本抽必出'));
 // 空空如也：灰色的全屏演出，写明什么也没开出、天道酬勤照常计数和还差几抽。
 await mount({owned:['ink-feather'],balance:1000,draws:[],luck:{classic:2}});
 await press(drawButton(),'draw for nothing');await update({draws:[{requestId:'r9',box:'classic',at:9,tier:'none'}],luck:{classic:3},balance:970});
 assert.ok(titles().includes('空空如也'));assert.equal(globalThis.drawShow.prize.tier,'none');assert.ok(globalThis.drawShow.prize.note.includes('天道酬勤照常计数'));assert.equal(globalThis.drawShow.prize.line,'再抽 7 次内必出灵环');
 await press(button('再接再厉'),'close the empty reveal');assert.ok(!titles().includes('空空如也'));assert.ok(text(renderer.root.findByProps({className:'fb-recent'})).includes('空空如也'));
 await update({balance:820});assert.ok(!titles().includes('空空如也'),'a refresh without a new draw shows nothing');
 // 灵宠丹药：收进储物戒，揭晓时写明作用。
 await press(drawButton(),'draw a pill');await update({draws:[{requestId:'r10',box:'classic',at:10,tier:'blue',potion:'revive'},{requestId:'r9',box:'classic',at:9,tier:'none'}],luck:{classic:4},balance:790});
 assert.equal(revealTitle(),'道友喜得「还魂丹」');assert.ok(globalThis.drawShow.prize.line.includes('蓝档 · 已收进储物戒'));assert.ok(globalThis.drawShow.prize.note.includes('解除重伤'));
 await press(button('收下'),'take the pill');assert.ok(text(renderer.root.findByProps({className:'fb-recent'})).includes('还魂丹'));
 // 金档：收藏里多出一款，照旧揭晓灵环（这里仍是减少动态效果，直接揭晓），不弹奖励卡片。
 await press(drawButton(),'pity draw');await update({owned:['ink-feather','moon-mountain'],worn:'moon-mountain',draws:[{requestId:'r3',box:'classic',at:3,tier:'gold',frameId:'moon-mountain'}],luck:{classic:0}});
 assert.equal(globalThis.drawShow.prize,undefined);assert.equal(revealTitle(),'道友喜得「山月听潮」','gold reveals the frame (reduced motion is still on here, so at once)');
 console.log('PASS frame box UI: 十连启匣 button, total-price confirmation, one-lap lamp then one summary with new frames first and totals, low-balance and early-stop states, separate blind boxes with their own shelf, price and draw payload,cabinet compartments and owned tags, info panel, details with strict wear/sell payloads, busy, low-balance and sold-out states, lamp run then flash then reveal, no reveal or lamp on a sale, timers cleared on unmount, reduced motion skips the lamp, full-screen reveal opens from the drawn compartment; other prizes have their own shelf with odds, run the same lamp and get a tier-coloured full-screen reveal');
}finally{if(renderer)await act(()=>renderer.unmount());realTimers();delete globalThis.matchMedia;delete globalThis.drawShow;delete globalThis.drawTen;globalThis.IS_REACT_ACT_ENVIRONMENT=previous}
