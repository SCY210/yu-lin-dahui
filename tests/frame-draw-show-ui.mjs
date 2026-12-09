import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import {create} from 'react-test-renderer';

// FramedAvatar 会动态加载画面并操作 document，换成只包住头像的外壳；createPortal 换成直接渲染子节点。
await build({entryPoints:['app/frame-draw-show.tsx'],outfile:'.test-output/frame-draw-show-ui-fixture.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',alias:{'@':resolve('.')},external:['react','react/*'],loader:{'.css':'empty'},banner:{js:"import {createRequire} from 'node:module';const require=createRequire(import.meta.url);"},plugins:[{name:'headless-draw-show-shells',setup(b){
 b.onResolve({filter:/^\.\/avatar-frame$/},()=>({path:'avatar-frame',namespace:'draw-show-ui'}));
 b.onResolve({filter:/^react-dom$/},()=>({path:'react-dom',namespace:'draw-show-ui'}));
 b.onLoad({filter:/.*/,namespace:'draw-show-ui'},a=>({loader:'js',contents:a.path==='react-dom'?`export const createPortal=node=>node;`:`import {createElement as h} from 'react';export const FramedAvatar=({frame,size,children})=>h('span',{className:'yf-shell '+(size??''),'data-frame':frame},children);`}));
}}]});
const {FrameDrawShow,DRAW_SHOW_REVEAL_MS}=await import(pathToFileURL(resolve('.test-output/frame-draw-show-ui-fixture.mjs')).href);

// 最小的 document：记录键盘监听、滚动锁和焦点，便于断言。
const listeners=new Map();
const fakeDocument={documentElement:{style:{overflow:''}},body:{style:{overflow:'auto'}},activeElement:null,
 addEventListener:(type,fn)=>listeners.set(type,fn),removeEventListener:(type,fn)=>{if(listeners.get(type)===fn)listeners.delete(type)}};
const previous={doc:globalThis.document,act:globalThis.IS_REACT_ACT_ENVIRONMENT};
globalThis.document=fakeDocument;globalThis.IS_REACT_ACT_ENVIRONMENT=true;

let renderer,closes=0,focused=0;const vars={};
const nodeMock=el=>({focus(){if(el.type==='button')focused++},getBoundingClientRect:()=>({left:0,top:100,width:400,height:300}),offsetWidth:150,style:{setProperty(k,v){vars[k]=v}}});
const text=n=>typeof n==='string'||typeof n==='number'?String(n):Array.isArray(n)?n.map(text).join(''):n?.children?.map(text).join('')??'';
const page=()=>text(renderer.toJSON());
const dialog=()=>renderer.root.find(n=>n.props.role==='dialog');
const buttons=()=>renderer.root.findAllByType('button');
const take=()=>buttons().find(b=>text(b)==='收下');
const key=k=>{let prevented=false;listeners.get('keydown')?.({key:k,preventDefault(){prevented=true}});return prevented};
const stop={stopPropagation(){}};
async function mount(props){
 if(renderer)await act(()=>renderer.unmount());
 closes=0;focused=0;
 await act(()=>{renderer=create(React.createElement(FrameDrawShow,{frame:'bamboo-wind',player:{name:'虚构道友'},owned:3,total:6,onClose:()=>{closes++},...props}),{createNodeMock:nodeMock})});
}
try{
 assert.equal(DRAW_SHOW_REVEAL_MS,2000,'the CSS timeline (--fds-at:2s) assumes a 2s reveal');
 await mount({from:{x:20,y:60,width:80,height:80}});
 // 名字、介绍和进度都在，标题逐字拆开后仍读得出完整文字。
 const title=renderer.root.findByType('h2');
 assert.equal(text(title),'道友喜得「竹林听风」');
 assert.ok(page().includes('翠玉框缠金丝竹节'),'the frame note is shown');
 assert.ok(page().includes('已收集 3 / 6 · 已为你戴上'),page());
 // 无障碍：模态对话框、有名字，只有「收下」一个按钮，打开时拿到焦点，页面滚动被锁住。
 assert.equal(dialog().props['aria-modal'],'true');assert.equal(dialog().props['aria-label'],'道友喜得「竹林听风」');
 assert.equal(buttons().length,1,'only 收下 can take focus');assert.ok(take());
 assert.ok(focused>=1,'收下 is focused on open');
 assert.equal(fakeDocument.body.style.overflow,'hidden');assert.equal(fakeDocument.documentElement.style.overflow,'hidden');
 assert.ok(key('Tab'),'Tab stays on 收下');
 // 起飞点：抽中那一格的中心相对舞台中心的位移和缩放写进 CSS 变量。
 assert.equal(vars['--fds-fx'],'-140px');assert.equal(vars['--fds-fy'],'-150px');assert.ok(+vars['--fds-fs']>0&&+vars['--fds-fs']<1);
 assert.ok(renderer.root.findAll(n=>n.props.className==='fds-cell fds-intro').length===1,'the drawn cell lights up');
 // 演出中：飞出、蓄力、爆开的图层都在，40 颗以上光点和羽片。
 assert.equal(dialog().props['data-phase'],'intro');
 const particles=renderer.root.findAll(n=>typeof n.props.className==='string'&&/^fds-(spark|feather)/.test(n.props.className));
 assert.ok(particles.length>=40,'at least 40 sparks and feathers, got '+particles.length);
 // 点击画面任意处跳到揭晓：开场图层撤下，不会关闭。
 await act(()=>dialog().props.onClick());
 assert.equal(dialog().props['data-phase'],'reveal');assert.equal(dialog().props['data-skip'],'');
 assert.equal(renderer.root.findAll(n=>typeof n.props.className==='string'&&n.props.className.includes('fds-intro')).length,0,'intro layers are gone after a skip');
 assert.equal(closes,0,'skipping never closes');
 assert.equal(text(renderer.root.findByType('h2')),'道友喜得「竹林听风」');
 // 揭晓后点画面不再有反应，点「收下」关闭。
 await act(()=>dialog().props.onClick());assert.equal(closes,0);
 await act(()=>take().props.onClick(stop));assert.equal(closes,1,'收下 closes');
 // 演出中按「收下」（例如键盘回车）先跳到揭晓，再按一次才关闭。
 await mount({});
 assert.equal(renderer.root.findAll(n=>n.props.className==='fds-cell fds-intro').length,0,'no cell glow without from');
 await act(()=>take().props.onClick(stop));assert.equal(closes,0);assert.equal(dialog().props['data-phase'],'reveal');
 await act(()=>take().props.onClick(stop));assert.equal(closes,1);
 // Esc 随时关闭（演出中也行）。
 await mount({});assert.ok(key('Escape'));assert.equal(closes,1,'Esc closes');
 // 到时间自动进入揭晓阶段。
 await mount({frame:'sea-trident',owned:6,total:6});
 assert.ok(page().includes('道友喜得「海神三叉戟」')&&page().includes('已收集 6 / 6'));
 await act(()=>new Promise(r=>setTimeout(r,DRAW_SHOW_REVEAL_MS+60)));
 assert.equal(dialog().props['data-phase'],'reveal');assert.equal(dialog().props['data-skip'],undefined,'a natural reveal keeps the played scene');
 // 头像框以外的奖品：同一套演出，换成奖品画面、标题、说明和档位配色；谢谢惠顾的按钮写「再接再厉」。
 const art=React.createElement('i',{className:'test-prize-art'});
 await mount({frame:undefined,owned:undefined,total:undefined,prize:{tier:'purple',art,title:'道友喜得「金钟符」',note:'用后下一个输掉的计分小局不扣积分。',line:'紫档 · 已收进储物戒，自己挑时间使用'},from:{x:20,y:60,width:80,height:80}});
 assert.equal(text(renderer.root.findByType('h2')),'道友喜得「金钟符」');assert.equal(dialog().props['data-tier'],'purple');assert.equal(dialog().props['aria-label'],'道友喜得「金钟符」');
 assert.equal(renderer.root.findAll(n=>n.props.className==='test-prize-art').length,1,'the prize art replaces the framed avatar');assert.equal(renderer.root.findAll(n=>n.props.className?.startsWith?.('yf-shell')).length,0);
 assert.ok(page().includes('不扣积分')&&page().includes('紫档 · 已收进储物戒'));assert.ok(!page().includes('已收集'));assert.ok(page().includes('机缘降临'));
 assert.ok(renderer.root.findAll(n=>n.props.className==='fds-cell fds-intro').length===1,'the prize flies out of its compartment too');
 await mount({frame:undefined,prize:{tier:'none',art,title:'谢谢惠顾',kicker:'羽林宝阁 · 机缘未至',line:'再抽 3 次内必出头像框',take:'再接再厉'}});
 assert.equal(dialog().props['data-tier'],'none');assert.ok(page().includes('机缘未至'));const again=()=>buttons().find(b=>text(b)==='再接再厉');assert.ok(again());
 await act(()=>again().props.onClick(stop));await act(()=>again().props.onClick(stop));assert.equal(closes,1);
 await mount({});assert.equal(dialog().props['data-tier'],'gold','a frame keeps the gold palette');
 // 卸载后恢复滚动、撤掉键盘监听。
 await act(()=>renderer.unmount());renderer=null;
 assert.equal(fakeDocument.body.style.overflow,'auto');assert.equal(fakeDocument.documentElement.style.overflow,'');
 assert.equal(listeners.has('keydown'),false);
 console.log('PASS frame draw show UI: name, note and progress, modal dialog with only 收下 focusable, launch from the drawn cell, 40+ particles, tap to skip, 收下 and Esc close, timed reveal, scroll lock restored, prize reveals with their own art, words and tier palette');
}finally{
 if(renderer)await act(()=>renderer.unmount());
 globalThis.IS_REACT_ACT_ENVIRONMENT=previous.act;
 if(previous.doc===undefined)delete globalThis.document;else globalThis.document=previous.doc;
}
