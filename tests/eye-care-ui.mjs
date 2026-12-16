// 护眼模式（2026-12-16 用户：出一个护眼模式可以随时切换）：顶栏眼睛按钮开关整页暖色层，记在这台设备上；顶栏不在的页面也照样生效。
import assert from 'node:assert/strict';import {build} from 'esbuild';import {readFileSync} from 'node:fs';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';import React,{act} from 'react';import {create} from 'react-test-renderer';
await build({entryPoints:['app/eye-care.tsx'],outfile:'.test-output/eye-care-ui.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',external:['react','react/*','lucide-react'],loader:{'.css':'empty'},
 plugins:[{name:'toast-stub',setup(b){b.onResolve({filter:/^sonner$/},()=>({path:'sonner',namespace:'stub'}));b.onLoad({filter:/.*/,namespace:'stub'},()=>({contents:'export const toast=(t,o)=>globalThis.__toasts.push([t,o?.description??""]);',loader:'js'}))}}]});
globalThis.__toasts=[];
// 浏览器的几样东西：本机存储、<html> 的 class、窗口事件
const store=new Map(),classes=new Set(),listeners=new Map();
const fake={localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))},
 document:{documentElement:{classList:{toggle:(c,on)=>{if(on)classes.add(c);else classes.delete(c);return on}}}},
 window:{addEventListener:(t,f)=>{(listeners.get(t)??listeners.set(t,new Set()).get(t)).add(f)},removeEventListener:(t,f)=>listeners.get(t)?.delete(f),dispatchEvent:e=>{for(const f of listeners.get(e.type)??[])f(e);return true}}};
const saved=Object.fromEntries(Object.keys(fake).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
for(const [k,v] of Object.entries(fake))Object.defineProperty(globalThis,k,{configurable:true,writable:true,value:v});
const {EyeCareSync,EyeCareToggle}=await import(pathToFileURL(resolve('.test-output/eye-care-ui.mjs')).href),prior=globalThis.IS_REACT_ACT_ENVIRONMENT;globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let ui;const button=()=>ui.root.findByType('button');
try{
 await act(()=>{ui=create(React.createElement(React.Fragment,null,React.createElement(EyeCareSync),React.createElement(EyeCareToggle)))});
 assert.equal(button().props['aria-pressed'],false,'一开始关着');assert.equal(classes.has('eye-care'),false);assert.equal(button().props['aria-label'],'开启护眼模式');
 await act(()=>button().props.onClick());
 assert.equal(button().props['aria-pressed'],true);assert.ok(button().props.className.includes('is-on'));assert.equal(globalThis.__toasts.at(-1)[0],'护眼模式已开启');assert.match(globalThis.__toasts.at(-1)[1],/再点一下眼睛就关掉/,'第一次用就说清楚怎么关');assert.equal(classes.has('eye-care'),true,'整页蒙上暖色');assert.equal(store.get('yulin-eye-care'),'on','记在这台设备上');
 // 换一页（顶栏不在）：只挂着最外层的同步，照样是开着的
 await act(()=>ui.unmount());classes.clear();
 await act(()=>{ui=create(React.createElement(EyeCareSync))});assert.equal(classes.has('eye-care'),true,'顶栏不在的页面也生效');await act(()=>ui.unmount());
 // 再点一下关掉
 await act(()=>{ui=create(React.createElement(React.Fragment,null,React.createElement(EyeCareSync),React.createElement(EyeCareToggle)))});
 assert.equal(button().props['aria-pressed'],true);await act(()=>button().props.onClick());
 assert.equal(classes.has('eye-care'),false);assert.equal(store.get('yulin-eye-care'),'off');assert.equal(button().props['aria-label'],'开启护眼模式');
 // 宗门页面最外层挂着同步，顶栏主题按钮旁边是开关；暖色层不挡点击、盖在最上面
 const app=readFileSync('app/club-app.tsx','utf8'),css=readFileSync('app/eye-care.css','utf8');
 assert.match(app,/<ErrorDialog\/><EyeCareSync\/><main /);assert.match(app,/<ClubHeaderTheme\/><EyeCareToggle\/>/);
 assert.match(css,/html\.eye-care::after\{[^}]*position:fixed[^}]*pointer-events:none[^}]*mix-blend-mode:multiply/);
 console.log('PASS eye care: header toggle, warm layer on the whole page, remembered on this device, kept on pages without the header');
}finally{if(ui)await act(()=>ui.unmount());globalThis.IS_REACT_ACT_ENVIRONMENT=prior;for(const [k,d] of Object.entries(saved)){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]}}
