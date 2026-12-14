import assert from 'node:assert/strict';
import {build} from 'esbuild';import {mkdirSync} from 'node:fs';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';import React,{act} from 'react';import renderer from 'react-test-renderer';

// 灵宠战报弹窗 (app/pet-news-popup.tsx): appears for battles fought against this member since they last looked, newest
// first; either button marks them seen once, 「去灵宠园看看」 also opens the 灵宠园 (not offered there); blocked and
// already-seen news shows nothing.
mkdirSync('.test-output',{recursive:true});
await build({stdin:{contents:"export {default} from './app/pet-news-popup.tsx';export {holdReplayOpen} from './lib/client/pet-news.ts';",resolveDir:resolve('.'),loader:'ts'},outfile:'.test-output/pet-news-popup-ui.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',alias:{'@':resolve('.')},external:['react','react/*'],loader:{'.css':'empty'},plugins:[{name:'news-shell',setup(b){b.onResolve({filter:/components\/ui\/dialog$/},()=>({path:'dialog',namespace:'news-shell'}));b.onLoad({filter:/.*/,namespace:'news-shell'},()=>({loader:'js',contents:"import {createElement as h} from 'react';export const Dialog=({open,children,onOpenChange})=>open?h('section',{role:'dialog',onOpenChange},children):null;export const DialogContent=({children})=>h('article',null,children);export const DialogHeader=({children})=>children;export const DialogTitle=({children})=>h('h2',null,children);export const DialogDescription=({children})=>h('p',null,children);"}))}}]});
const {default:Popup,holdReplayOpen}=await import(pathToFileURL(resolve('.test-output/pet-news-popup-ui.mjs')).href);
const prior=globalThis.IS_REACT_ACT_ENVIRONMENT;globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const text=n=>typeof n==='string'||typeof n==='number'?String(n):Array.isArray(n)?n.map(text).join(''):n?.children?.map(text).join('')??'';
const t=Date.parse('2026-12-10T18:00:00Z');
const log=(id,at,f={})=>({id,at,side:1,winner:0,knockout:true,attacker:{kind:'tiger',name:''},defender:{kind:'moon',name:'小婵'},attackerName:'阿虎',...f});
const battle={seenAt:t,battles:[log('old',t-1000),log('mine',t+500,{side:0}),log('lost',t+1000,{fine:5,rope:{result:'caught',at:t+2000}}),log('held',t+3000,{winner:1,knockout:false,rescue:'x',attacker:{kind:'qing',name:''},attackerName:'阿青'})]};
let ui;const seen=[],opened=[];
const base={battle,blocked:false,busy:false,seen:async()=>{seen.push(1)},onOpen:()=>opened.push(1)};
const buttons=()=>ui.root.findAllByType('button'),button=s=>buttons().find(b=>text(b).includes(s));
try{
 await act(()=>{ui=renderer.create(React.createElement(Popup,{...base,blocked:true}))});assert.equal(ui.toJSON(),null,'blocked: waits for other prompts');
 await act(()=>ui.update(React.createElement(Popup,{...base,battle:{...battle,seenAt:t+5000}})));assert.equal(ui.toJSON(),null,'nothing new');
 // a 斗法回放 open (its own battle, say): the popup waits until it is closed
 let release;await act(()=>{release=holdReplayOpen()});
 await act(()=>ui.update(React.createElement(Popup,base)));assert.equal(ui.toJSON(),null,'waits for the replay');
 await act(()=>release());
 const page=text(ui.toJSON()),items=ui.root.findAllByType('li').map(text);
 assert.ok(page.includes('你的灵宠挨揍了！'));assert.ok(page.includes('有 2 场斗法，1 场吃了亏'));
 assert.equal(items.length,2,'only battles against me, newer than when I looked');
 assert.ok(items[0].includes('阿青派青羽灵雀来营救，挑战你的小婵，守住了'),items[0]);
 assert.ok(items[1].includes('阿虎派雷纹白虎来挑战你的小婵，你的灵宠被打到重伤，扣了 5 灵兽币，被缚灵索捆走了'),items[1]);
 const ok=button('知道了').props.onClick;await act(()=>{ok();ok()});
 assert.equal(seen.length,1,'marked seen once');assert.equal(ui.toJSON(),null,'and closed');
 await act(()=>{ui=renderer.create(React.createElement(Popup,base))});
 await act(()=>button('去灵宠园看看').props.onClick());
 assert.equal(opened.length,1);assert.equal(seen.length,2,'going to look marks it seen too');assert.equal(ui.toJSON(),null);
 // on the 灵宠园 itself: shown too, with 知道了 only
 await act(()=>{ui=renderer.create(React.createElement(Popup,{...base,onOpen:undefined}))});
 assert.ok(text(ui.toJSON()).includes('你的灵宠挨揍了！'));assert.equal(button('去灵宠园看看'),undefined);
 await act(()=>button('知道了').props.onClick());assert.equal(seen.length,3);assert.equal(ui.toJSON(),null);
 await act(()=>{ui=renderer.create(React.createElement(Popup,{...base,battle:{seenAt:0,battles:[log('won',t,{winner:1,knockout:false})]}}))});
 assert.ok(text(ui.toJSON()).includes('有人来挑战你的灵宠'));assert.ok(text(ui.toJSON()).includes('都守住了'));
 await act(()=>{ui=renderer.create(React.createElement(Popup,{...base,battle:{seenAt:0,battles:[log('taken',t,{rope:{result:'taken',at:t+1,kind:'soul'}})]}}))});
 assert.ok(text(ui.toJSON()).includes('被夺灵索夺走，永久归对方所有'));assert.ok(text(ui.toJSON()).includes('你的灵宠挨揍了！'));
 console.log('PASS pet news popup: only unseen battles against me, newest first, lost and held wording, seen once, open the 灵宠园, blocked, waits for a replay');
}finally{if(ui)await act(()=>ui.unmount());globalThis.IS_REACT_ACT_ENVIRONMENT=prior}
