// 年度总结的首页弹窗和横幅：真实组件，虚构账号，不联网。
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import renderer from 'react-test-renderer';

mkdirSync('.test-output',{recursive:true});const out=resolve('.test-output/year-report-alert-ui.mjs');
await build({stdin:{contents:`export {default as Alert} from './app/year-report-alert';export {YearReportCard as Card} from './app/year-report-entry';export * from './lib/client/year-report';`,loader:'ts',resolveDir:process.cwd()},outfile:out,bundle:true,platform:'node',format:'esm',jsx:'automatic',alias:{'@':resolve('.')},external:['react','react/*','react-dom','react-dom/*','lucide-react'],loader:{'.css':'empty'},plugins:[{name:'stubs',setup(b){
 b.onResolve({filter:/components\/ui\/dialog$|^\.\/automatic-modal$/},a=>({path:a.path,namespace:'year-ui'}));
 b.onLoad({filter:/.*/,namespace:'year-ui'},a=>({loader:'js',contents:a.path.includes('dialog')?`import {createElement as h} from 'react';const box=({children})=>h('section',null,children);export const Dialog=({open,children})=>open?h('div',{role:'dialog'},children):null;export const DialogContent=box,DialogHeader=box,DialogTitle=box,DialogDescription=box;`:'export const useOtherInteractiveDialog=()=>globalThis.__yearOther??false;'}));
}}]});
const {Alert,Card,markYearSeen}=await import(pathToFileURL(out).href),prior={window:globalThis.window,storage:Object.getOwnPropertyDescriptor(globalThis,'localStorage')},stored=new Map();
globalThis.IS_REACT_ACT_ENVIRONMENT=true;globalThis.window=new EventTarget();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v)}});
const january=Date.parse('2027-01-03T12:00:00Z'),later=Date.parse('2027-01-04T12:00:00Z'),opened=[];
let ui;const text=n=>typeof n==='string'?n:(Array.isArray(n)?n:n?.children??[]).map(text).join(''),shown=()=>text(ui.toJSON());
const wait=ms=>act(()=>new Promise(done=>setTimeout(done,ms))),props=(id,more={})=>({accountId:id,now:january,blocked:false,onOpen:()=>opened.push(id),...more});
const mount=async(Component,p)=>{if(ui)await act(()=>ui.unmount());await act(async()=>{ui=renderer.create(React.createElement(Component,p))})};
const press=label=>act(async()=>ui.root.findAllByType('button').find(b=>text(b).includes(label)).props.onClick());
try{
 // 旧版看到最后的人，横幅和弹窗都重新出现
 stored.set('yulin-year-2026-a','1');await mount(Card,props('a'));assert.ok(shown().includes('2026 年度总结'));
 await mount(Alert,props('a'));assert.equal(ui.toJSON(),null,'先等一等别的弹窗');await wait(1300);assert.ok(shown().includes('2026 年度总结现已发布'));
 globalThis.__yearOther='manual';await act(async()=>ui.update(React.createElement(Alert,props('a'))));assert.ok(ui.toJSON(),'不会被自己挡掉');globalThis.__yearOther=false;
 await press('稍后查看');assert.equal(ui.toJSON(),null);assert.deepEqual(opened,[]);await mount(Alert,props('a'));await wait(1300);assert.equal(ui.toJSON(),null,'只弹一次');
 // 没看完以前横幅一直在，看完才收
 await mount(Card,props('a'));assert.ok(ui.toJSON());await act(async()=>markYearSeen('a',2026));assert.equal(ui.toJSON(),null);
 // 别的弹窗在就等着；点打开就进去
 globalThis.__yearOther='manual';await mount(Alert,props('b'));await wait(1300);assert.equal(ui.toJSON(),null);globalThis.__yearOther=false;await act(async()=>ui.update(React.createElement(Alert,props('b',{blocked:true}))));assert.equal(ui.toJSON(),null);
 await act(async()=>ui.update(React.createElement(Alert,props('b'))));await press('查看');assert.deepEqual(opened,['b']);assert.equal(ui.toJSON(),null);
 // 过了三天横幅和弹窗都没有；已经看完的不弹
 await mount(Card,props('c',{now:later}));assert.equal(ui.toJSON(),null);
 await mount(Alert,props('c',{now:later}));await wait(1300);assert.equal(ui.toJSON(),null);markYearSeen('d',2026);await mount(Alert,props('d'));await wait(1300);assert.equal(ui.toJSON(),null);
 console.log('PASS year report popup: once per member in the first three days, waits behind other dialogs, old viewers see it again, banner stays until finished.');
}finally{
 if(ui)await act(()=>ui.unmount());if(prior.window===undefined)delete globalThis.window;else globalThis.window=prior.window;if(prior.storage)Object.defineProperty(globalThis,'localStorage',prior.storage);else delete globalThis.localStorage;
}
