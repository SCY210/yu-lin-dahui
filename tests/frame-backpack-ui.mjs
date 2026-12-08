import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import {create} from 'react-test-renderer';

// 对话框换成无头外壳；FramedAvatar 会动态加载画面并操作 document，这里换成只包住头像的外壳。
const shell=`import {createElement as h} from 'react';const box=({children})=>h('section',null,children);const heading=({children})=>h('h2',null,children);`;
await build({entryPoints:['tests/fixtures/frame-backpack-preview.tsx'],outfile:'.test-output/frame-backpack-ui-fixture.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',alias:{'@':resolve('.')},external:['react','react/*','react-dom','react-dom/*'],loader:{'.css':'empty'},banner:{js:"import {createRequire} from 'node:module';const require=createRequire(import.meta.url);"},plugins:[{name:'headless-frame-backpack-shells',setup(b){
 b.onResolve({filter:/components\/ui\/dialog$/},()=>({path:'dialog',namespace:'frame-backpack-ui'}));
 b.onResolve({filter:/^\.\/avatar-frame$/},()=>({path:'avatar-frame',namespace:'frame-backpack-ui'}));
 b.onLoad({filter:/.*/,namespace:'frame-backpack-ui'},a=>({loader:'js',contents:a.path==='dialog'?shell+`export const Dialog=({open,children})=>open?children:null;export const DialogContent=box,DialogHeader=box,DialogTitle=heading,DialogDescription=box;`:`import {createElement as h} from 'react';export const FramedAvatar=({frame,size,children})=>h('span',{className:'yf-shell '+(size??''),'data-frame':frame},children);`}));
}}]});
const {default:Preview}=await import(pathToFileURL(resolve('.test-output/frame-backpack-ui-fixture.mjs')).href);
const previous=globalThis.IS_REACT_ACT_ENVIRONMENT;globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let renderer;const forms=[];let shopVisits=0;
const text=n=>typeof n==='string'||typeof n==='number'?String(n):Array.isArray(n)?n.map(text).join(''):n?.children?.map(text).join('')??'';
const page=()=>text(renderer.toJSON());
const buttons=()=>renderer.root.findAllByType('button');
const labelled=label=>buttons().find(b=>b.props['aria-label']===label);
const cells=()=>renderer.root.findAllByType('li');
const dialogOpen=()=>renderer.root.findAllByType('h2').some(h=>text(h)==='储物戒');
const tab=label=>buttons().find(b=>b.props['aria-pressed']!==undefined&&text(b).startsWith(label));
async function mount(props){if(renderer)await act(()=>renderer.unmount());await act(()=>{renderer=create(React.createElement(Preview,{onOpen:f=>forms.push(f),onOpenShop:()=>shopVisits++,...props}))})}
async function press(b,label){assert.ok(b,label);assert.ok(!b.props.disabled,label+' must be enabled');await act(()=>b.props.onClick())}
const nov=(d,h=12)=>Date.UTC(2026,10,d,h);
const owned=[{id:'ink-feather',at:nov(1)},{id:'moon-mountain',at:nov(20)},{id:'bamboo-wind',at:nov(10)}];
try{
 // 按获得时间倒序，并显示名字和获得日期。
 await mount({owned,worn:'bamboo-wind'});
 assert.deepEqual(cells().map(c=>c.findByType('strong').children.join('')),['山月听潮','竹林听风','墨羽流云'],'newest first');
 assert.deepEqual(cells().map(c=>c.findByProps({className:'yf-shell fbp-face'}).props['data-frame']),['moon-mountain','bamboo-wind','ink-feather'],'each cell previews its own frame');
 for(const [i,d] of [[0,20],[1,10],[2,1]])assert.ok(text(cells()[i]).includes(`2026/11/${d} 获得`),'acquired date '+d);
 // 佩戴标记只在佩戴的那格。
 const current=cells().filter(c=>c.props['aria-current']==='true');assert.equal(current.length,1);assert.ok(text(current[0]).includes('竹林听风'));assert.ok(current[0].props.className.includes('fbp-worn'));
 assert.equal(cells().filter(c=>text(c).includes('佩戴中')).length,1,'one worn badge');
 assert.deepEqual(cells().map(c=>c.findAllByType('button').map(text)),[['佩戴','卖出 · 50'],['卸下','卖出 · 50'],['佩戴','卖出 · 50']]);
 // 佩戴：载荷严格只有 frameId。
 await press(labelled('佩戴墨羽流云'),'wear ink');let form=forms.at(-1);
 assert.equal(form.title,'佩戴头像框');assert.equal(form.action,'frameEquip');assert.deepEqual(form.values,{frameId:'ink-feather'});assert.deepEqual(form.fields,[]);
 assert.deepEqual(form.convert({...form.values,reason:'ignored',requestId:'ignored'}),{frameId:'ink-feather'});assert.ok(form.description.includes('墨羽流云'));
 // 卸下：frameId 为 null。
 await press(labelled('卸下竹林听风'),'take off bamboo');form=forms.at(-1);
 assert.equal(form.title,'卸下头像框');assert.equal(form.action,'frameEquip');assert.deepEqual(form.values,{frameId:null});
 assert.deepEqual(form.convert({...form.values,requestId:'ignored'}),{frameId:null});assert.ok(form.description.includes('仍然保留'));
 // 卖出：载荷严格只有 frameId 和 expectedPrice；卖佩戴中的会说明一起卸下。
 await press(labelled('卖出山月听潮 · 50 羽币'),'sell moon');form=forms.at(-1);
 assert.equal(form.action,'frameSell');assert.deepEqual(form.values,{frameId:'moon-mountain',expectedPrice:50});assert.deepEqual(form.fields,[]);
 assert.deepEqual(form.convert({...form.values,reason:'ignored',requestId:'ignored'}),{frameId:'moon-mountain',expectedPrice:50});
 for(const part of ['山月听潮','50 羽币','收藏中移除','150 羽币'])assert.ok(form.description.includes(part),part);assert.ok(!form.description.includes('卸下'));
 await press(labelled('卖出竹林听风 · 50 羽币'),'sell worn');form=forms.at(-1);assert.deepEqual(form.convert(form.values),{frameId:'bamboo-wind',expectedPrice:50});assert.ok(form.description.includes('卸下'));
 // 忙碌时全部禁用。
 await mount({owned,worn:'bamboo-wind',busy:true});assert.equal(buttons().length,6);assert.ok(buttons().every(b=>b.props.disabled),'busy disables wear, take off and sell');
 // 空状态：去宝阁抽一次会调用 onOpenShop；宝阁内不传回调时不显示按钮。
 await mount({owned:[]});assert.ok(page().includes('储物戒里还没有头像框'));assert.equal(cells().length,0);
 const before=shopVisits;await press(buttons().find(b=>text(b)==='去宝阁抽一次'),'open shop');assert.equal(shopVisits,before+1);
 await mount({owned:[],onOpenShop:undefined});assert.equal(buttons().length,0,'no shop button without onOpenShop');
 // 入口卡片：储物戒里的头像框、灵符、道具数量和当前佩戴款；点开是储物戒对话框，操作时先关闭对话框。
 await mount({view:'entry',owned,worn:'bamboo-wind'});assert.equal(buttons().length,1);
 const entry=buttons()[0];assert.ok(text(entry).includes('储物戒 · 头像框 3 款 · 灵符 0 张 · 道具 0 件'));assert.ok(text(entry).includes('佩戴中 · 竹林听风'));assert.equal(entry.props['aria-haspopup'],'dialog');assert.ok(!dialogOpen());
 await press(entry,'open ring');assert.ok(dialogOpen());assert.equal(cells().length,3);assert.equal(tab('头像框').props['aria-pressed'],true,'opens on 头像框');assert.equal(tab('灵符'),undefined,'no 灵符 tab before the counter opens');
 await press(tab('道具'),'items tab');assert.ok(page().includes('戒中尚无道具'));assert.equal(cells().length,0);await press(tab('头像框'),'frames tab');assert.equal(cells().length,3);
 const count=forms.length;await press(labelled('佩戴山月听潮'),'wear from dialog');assert.equal(forms.length,count+1);assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{frameId:'moon-mountain'});assert.ok(!dialogOpen(),'the confirmation takes over from the dialog');
 await mount({view:'entry',owned:owned.slice(0,1)});assert.ok(text(buttons()[0]).includes('储物戒 · 头像框 1 款'));assert.ok(text(buttons()[0]).includes('未佩戴'));
 await mount({view:'entry',owned:[]});assert.ok(text(buttons()[0]).includes('储物戒 · 头像框 0 款'));
 await press(buttons()[0],'open empty ring');const visits=shopVisits;await press(buttons().find(b=>text(b)==='去宝阁抽一次'),'shop from dialog');assert.equal(shopVisits,visits+1);assert.ok(!dialogOpen());
  // 有待使用的传音喇叭时，储物戒先打开「道具」，入口卡片也提醒；喇叭在对话框里就能用。
 const horn={id:'fixture-horn',kind:'horn',productName:'虚构传音喇叭',quantity:1,hornHours:1,at:nov(21),fromPlayerId:'fixture-player'};
 await mount({view:'entry',owned,ring:[horn]});assert.ok(text(buttons()[0]).includes('道具 1 件'));assert.ok(text(buttons()[0]).includes('1 件道具待使用'));
 await press(buttons()[0],'open ring with horn');assert.equal(tab('道具').props['aria-pressed'],true,'a waiting horn opens 道具');assert.ok(page().includes('虚构传音喇叭'));
 await press(buttons().find(b=>text(b)==='使用'),'use horn');assert.ok(renderer.root.findByProps({'aria-label':'喇叭内容'}));
 console.log('PASS 储物戒 UI: frames newest first with dates, one worn marker, strict wear/take-off/sell payloads, busy disables all, empty state opens the shop, entry card counts frames, talismans and items, tabs, a waiting horn opens 道具');
}finally{if(renderer)await act(()=>renderer.unmount());globalThis.IS_REACT_ACT_ENVIRONMENT=previous}
