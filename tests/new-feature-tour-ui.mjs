import assert from 'node:assert/strict';
import {build} from 'esbuild';import {mkdirSync} from 'node:fs';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';import React,{act} from 'react';import renderer from 'react-test-renderer';

// 新玩法教程 (app/new-feature-tour.tsx): shown once per account on this device, waiting while another popup is open. The popup is
// the three 斗法场地 pages (2026-12-15) with the odds from the owner's settings; the 灵宠园 button shows those and then the
// older four (约战匹配, 出招和克制, 悟道丹 with the live price, 秘术). 跳过 or 知道了 or 去灵宠园 all mark it seen.
mkdirSync('.test-output',{recursive:true});
await build({stdin:{contents:"export {default,TourButton} from './app/new-feature-tour.tsx';export {tourSeen} from './lib/client/feature-tour.ts';",resolveDir:resolve('.'),loader:'ts'},outfile:'.test-output/new-feature-tour-ui.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',alias:{'@':resolve('.')},external:['react','react/*'],loader:{'.css':'empty'},plugins:[{name:'tour-shell',setup(b){b.onResolve({filter:/components\/ui\/dialog$/},()=>({path:'dialog',namespace:'tour-shell'}));b.onLoad({filter:/.*/,namespace:'tour-shell'},()=>({loader:'js',contents:"import {createElement as h} from 'react';export const Dialog=({open,children,onOpenChange})=>open?h('section',{role:'dialog',onOpenChange},children):null;export const DialogContent=({children})=>h('article',null,children);export const DialogHeader=({children})=>children;export const DialogTitle=({children})=>h('h2',null,children);export const DialogDescription=({children})=>h('p',null,children);"}))}}]});
const store=new Map();globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
const {default:TourPopup,TourButton,tourSeen}=await import(pathToFileURL(resolve('.test-output/new-feature-tour-ui.mjs')).href);
const prior=globalThis.IS_REACT_ACT_ENVIRONMENT;globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const text=n=>typeof n==='string'||typeof n==='number'?String(n):Array.isArray(n)?n.map(text).join(''):n?.children?.map(text).join('')??'';
let ui;const page=()=>text(ui.toJSON()),button=s=>ui.root.findAllByType('button').find(b=>text(b)===s);
const wisdom={name:'悟道丹',price:45,limit:60};
try{
 // 宗主把熔岩炎狱的权重调到 24：合计 112，熔岩 21.4%，平地 10.7%
 const fields={off:false,fixed:null,weights:{plain:12,lava:24,tide:12,thunder:12,gale:12,earth:12,battlefield:6,mist:6,leyline:6,moonlit:6,chaos:2,tribulation:2}};
 let opened=0;const popup=(props={})=>React.createElement(TourPopup,{accountId:'acc-1',wisdom,fields,blocked:false,onOpen:()=>opened++,...props});
 await act(()=>{ui=renderer.create(popup({blocked:true}))});assert.equal(ui.toJSON(),null,'waits while another popup is open');
 await act(()=>ui.update(popup()));
 assert.ok(page().includes('灵宠新玩法 · 1/3'));assert.ok(page().includes('斗法场地')&&page().includes('开打那一刻才揭晓')&&page().includes('首领战不受场地影响'));assert.ok(!button('上一步'));
 await act(()=>button('下一步').props.onClick());
 assert.ok(page().includes('2/3')&&page().includes('熔岩炎狱')&&page().includes('五行逆乱')&&page().includes('天劫之地'));
 assert.ok(page().includes('21.4%')&&page().includes('10.7%'),'odds from the owner settings');
 await act(()=>button('上一步').props.onClick());assert.ok(page().includes('1/3'));
 await act(()=>button('下一步').props.onClick());await act(()=>button('下一步').props.onClick());
 assert.ok(page().includes('3/3')&&page().includes('+6%')&&page().includes('-5%')&&page().includes('场地得利')&&page().includes('演武练习'));
 assert.ok(!button('下一步')&&!button('跳过'));assert.equal(tourSeen('acc-1'),false);
 await act(()=>button('去灵宠园').props.onClick());assert.equal(opened,1);assert.equal(ui.toJSON(),null);assert.equal(tourSeen('acc-1'),true);
 await act(()=>ui.unmount());
 await act(()=>{ui=renderer.create(popup())});assert.equal(ui.toJSON(),null,'once per account on this device');await act(()=>ui.unmount());
 // another account on the same phone sees it; 跳过 counts as seen; on the 灵宠园 itself there is no 「去灵宠园」
 await act(()=>{ui=renderer.create(popup({accountId:'acc-2',onOpen:undefined,fields:{...fields,off:true}}))});assert.ok(page().includes('1/3'));
 await act(()=>button('下一步').props.onClick());assert.ok(page().includes('宗主暂时关掉了场地'),'says so when the owner turned fields off');
 await act(()=>button('跳过').props.onClick());assert.equal(tourSeen('acc-2'),true);assert.equal(ui.toJSON(),null);await act(()=>ui.unmount());
 // the 灵宠园 button: again any time, the field pages and then the older four
 await act(()=>{ui=renderer.create(React.createElement(TourButton,{wisdom,fields}))});assert.ok(!page().includes('1/7'));
 await act(()=>button('新玩法教程').props.onClick());assert.ok(page().includes('1/7'));
 for(let i=0;i<3;i++)await act(()=>button('下一步').props.onClick());
 assert.ok(page().includes('4/7')&&page().includes('开始匹配')&&page().includes('最多等 3 分钟'));
 await act(()=>button('下一步').props.onClick());assert.ok(page().includes('5/7')&&page().includes('克制 ×1.3')&&page().includes('离开房间超过 20 秒算认输'));
 await act(()=>button('下一步').props.onClick());assert.ok(page().includes('45 灵兽币一颗，最多存 60 颗'),'the price the owner set');assert.ok(page().includes('修满一招共 10 颗'));
 await act(()=>button('下一步').props.onClick());
 assert.ok(page().includes('7/7')&&page().includes('三昧真火')&&page().includes('九霄神雷')&&page().includes('伤害 ×2.9，会心几率 45%'),'the six 秘术 with Lv.1 and Lv.5');
 assert.ok(!button('去灵宠园'));
 await act(()=>button('知道了').props.onClick());assert.ok(!page().includes('灵宠新玩法'));
 await act(()=>ui.unmount());
 console.log('PASS new feature tour ui: 斗法场地 popup once per account with the owner odds and the off notice, waits for other popups, skip, reopen from the 灵宠园 with the older four pages, live price, 秘术 table');
}finally{globalThis.IS_REACT_ACT_ENVIRONMENT=prior}
