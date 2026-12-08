import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import {create} from 'react-test-renderer';

// createPortal 换成直接渲染子节点；document 换成只记录键盘监听、滚动锁的最小实现。
await build({entryPoints:['app/talisman-cast.tsx'],outfile:'.test-output/talisman-cast-ui.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',alias:{'@':resolve('.')},external:['react','react/*'],loader:{'.css':'empty'},banner:{js:"import {createRequire} from 'node:module';const require=createRequire(import.meta.url);"},plugins:[{name:'cast-ui',setup(b){
 b.onResolve({filter:/^react-dom$/},()=>({path:'react-dom',namespace:'cast-ui'}));
 b.onLoad({filter:/.*/,namespace:'cast-ui'},()=>({loader:'js',contents:'export const createPortal=node=>node;'}));
}}]});
const {default:TalismanCast,TalismanCastShow,CAST_REVEAL_MS}=await import(pathToFileURL(resolve('.test-output/talisman-cast-ui.mjs')).href);
const listeners=new Map();
const fakeDocument={documentElement:{style:{overflow:''}},body:{style:{overflow:'auto'}},activeElement:null,
 addEventListener:(type,fn)=>listeners.set(type,fn),removeEventListener:(type,fn)=>{if(listeners.get(type)===fn)listeners.delete(type)}};
const previous={doc:globalThis.document,act:globalThis.IS_REACT_ACT_ENVIRONMENT};
globalThis.document=fakeDocument;globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const text=n=>typeof n==='string'||typeof n==='number'?String(n):Array.isArray(n)?n.map(text).join(''):n?.children?.map(text).join('')??'';
const nodeMock=()=>({focus(){}});
let renderer;
const page=()=>text(renderer.toJSON());
const dialog=()=>renderer.root.findAll(n=>n.props.role==='dialog')[0];
const now=Date.UTC(2035,0,3,12),clock=()=>now;
const items=active=>[{kind:'double',active},{kind:'shield',active:null}];
async function mount(element){if(renderer)await act(()=>renderer.unmount());await act(()=>{renderer=create(element,{createNodeMock:nodeMock})})}
try{
 // A talisman already active when the page opens never replays.
 const old={kind:'double',usedAt:now-60000,until:now+3600000};
 await mount(React.createElement(TalismanCast,{items:items(old),now:clock}));assert.equal(dialog(),undefined);
 // Using one now plays the cast once; a refresh with the same talisman does not replay it.
 const fresh={kind:'shield',usedAt:now-2000};
 await act(()=>renderer.update(React.createElement(TalismanCast,{items:[{kind:'double',active:old},{kind:'shield',active:fresh}],now:clock})));
 assert.ok(dialog(),'the cast opens');assert.equal(dialog().props['data-kind'],'shield');assert.equal(dialog().props['aria-label'],'金钟符已生效');
 assert.equal(fakeDocument.documentElement.style.overflow,'hidden','the page stops scrolling');
 for(const part of ['金钟护体 · 败局不损','金钟符已生效','用后下一个输掉的计分小局不扣积分。','生效到下一次触发为止'])assert.ok(page().includes(part),part);
 assert.equal(dialog().props['data-phase'],'intro');
 await act(()=>dialog().props.onClick());assert.equal(dialog().props['data-phase'],'reveal','a tap skips to the result');assert.equal(dialog().props['data-skip'],'');
 await act(()=>renderer.root.findAllByType('button').find(b=>text(b)==='领受').props.onClick({stopPropagation(){}}));
 assert.equal(dialog(),undefined,'领受 closes it');assert.equal(fakeDocument.documentElement.style.overflow,'','scrolling is restored');
 await act(()=>renderer.update(React.createElement(TalismanCast,{items:[{kind:'double',active:old},{kind:'shield',active:fresh}],now:clock})));assert.equal(dialog(),undefined);
 // One that became active long ago (another device, a stale tab) does not play either.
 await act(()=>renderer.update(React.createElement(TalismanCast,{items:[{kind:'double',active:old},{kind:'shield',active:fresh},{kind:'proxy',active:{kind:'proxy',usedAt:now-600000}}],now:clock})));assert.equal(dialog(),undefined);
 // 聚灵符 shows until when; the reveal comes by itself after CAST_REVEAL_MS; Esc closes.
 let closed=0;const timers=[];const realSet=globalThis.setTimeout;globalThis.setTimeout=(fn,ms)=>{timers.push({fn,ms});return timers.length};
 await mount(React.createElement(TalismanCastShow,{talisman:{kind:'double',usedAt:now,until:now+2*3600000},onClose:()=>closed++}));
 globalThis.setTimeout=realSet;
 assert.ok(page().includes('聚灵符已生效')&&page().includes('生效至'));assert.equal(dialog().props['data-kind'],'double');
 const reveal=timers.find(t=>t.ms===CAST_REVEAL_MS);assert.ok(reveal,'the reveal is timed');await act(()=>reveal.fn());assert.equal(dialog().props['data-phase'],'reveal');
 let prevented=false;await act(()=>listeners.get('keydown')({key:'Escape',preventDefault(){prevented=true}}));assert.ok(prevented);assert.equal(closed,1);
 console.log('PASS talisman cast UI: plays once for a talisman used just now, never for one active on load or long ago, tap to skip, timed reveal, Esc and 领受 close, scroll lock restored');
}finally{if(renderer)await act(()=>renderer.unmount());globalThis.document=previous.doc;globalThis.IS_REACT_ACT_ENVIRONMENT=previous.act}
