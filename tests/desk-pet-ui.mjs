import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import {create} from 'react-test-renderer';

// 桌宠 (app/desk-pet.tsx): which pet or egg it is, the tap/hold/drag gestures, care sent in batches, and 收起/放出 and the
// pick kept per device.
await build({entryPoints:['app/desk-pet.tsx'],outfile:'.test-output/desk-pet-ui.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',alias:{'@':resolve('.')},external:['react','react/*','react-dom','react-dom/*'],loader:{'.css':'empty'},banner:{js:"import {createRequire} from 'node:module';const require=createRequire(import.meta.url);"}});
const {default:DeskPet,setDeskPetPick}=await import(pathToFileURL(resolve('.test-output/desk-pet-ui.mjs')).href);
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const store=new Map(),listeners=new Map(),posted=[];
globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))};
globalThis.addEventListener=(t,fn)=>{(listeners.get(t)??listeners.set(t,new Set()).get(t)).add(fn)};
globalThis.removeEventListener=(t,fn)=>listeners.get(t)?.delete(fn);
globalThis.dispatchEvent=e=>{for(const fn of listeners.get(e.type)??[])fn(e);return true};
globalThis.location={origin:'https://club.example'};globalThis.innerWidth=375;globalThis.innerHeight=812;
globalThis.matchMedia=()=>({matches:false});
globalThis.document={hidden:false,querySelector:()=>null,addEventListener(){},removeEventListener(){}};
let frames=[];globalThis.requestAnimationFrame=fn=>{frames.push(fn);return frames.length};globalThis.cancelAnimationFrame=()=>{};
const frameWindow={postMessage:m=>posted.push(m)};
const step=async(n=1)=>{for(let i=0;i<n;i++){const fs=frames;frames=[];await act(async()=>{for(const f of fs)f(performance.now())})}};
const text=n=>typeof n==='string'||typeof n==='number'?String(n):Array.isArray(n)?n.map(text).join(''):n?.children?.map(text).join('')??'';
const pet=f=>({id:'p1',kind:'dragon',name:'小霆',stage:'adult',carried:true,...f});
const data=items=>({treasureShop:{pets:{items}}});
const runs=[];let opened=0;
const run=async(a,p)=>{runs.push([a,p])};
let renderer,boxNode;
const realNow=performance.now.bind(performance);let clockShift=0;performance.now=()=>realNow()+clockShift;
async function mount(items,page='home'){
 const el=React.createElement(DeskPet,{data:data(items),page,onOpen:()=>opened++,run});
 await act(()=>{if(renderer)renderer.update(el);else renderer=create(el,{createNodeMock:n=>n.type==='iframe'?{contentWindow:frameWindow}:n.props.className==='desk-pet'?(boxNode={style:{}}):{style:{},offsetWidth:120,offsetHeight:40}})});
}
const box=()=>renderer.root.findAll(n=>n.type==='div'&&n.props.className==='desk-pet')[0];
const press=(type,x,y,id=1)=>box().props[{down:'onPointerDown',move:'onPointerMove',up:'onPointerUp'}[type]]({pointerId:id,clientX:x,clientY:y,type:'pointer'+type,currentTarget:{setPointerCapture(){}},preventDefault(){}});
const fromFrame=data=>act(()=>{for(const fn of listeners.get('message')??[])fn({origin:'https://club.example',source:frameWindow,data})});
const realTimeout=setTimeout;const wait=ms=>new Promise(r=>realTimeout(r,ms));
try{
 // No pets: nothing.
 await mount([]);assert.equal(renderer.toJSON(),null);
 // An egg can be a desk pet too: the window draws the egg, glowing by its hatch progress; tapping it is not sent as care.
 await mount([pet({id:'e1',kind:'duck',stage:'egg',carried:false,inNest:true,hatch:3})]);
 assert.equal(renderer.root.findByType('iframe').props.src,'/lingchong/desk.html?kind=duck&stage=egg&hatch=0.5');
 await step(1);
 await act(()=>{press('down',50,700,9);press('up',50,700,9)});
 assert.ok(posted.some(m=>m.type==='desk:say'));
 await act(()=>wait(4200));assert.equal(runs.length,0,'an egg is not cared for from the desk');
 // Several pets: the carried one by default, the picked one once chosen, and back to the carried one if the pick is gone.
 const two=[pet({id:'e1',kind:'duck',stage:'egg',carried:false,inNest:true,hatch:3}),pet()];
 await mount(two);assert.equal(renderer.root.findByType('iframe').props.src,'/lingchong/desk.html?kind=dragon&stage=adult');
 await act(()=>setDeskPetPick('e1'));assert.equal(store.get('lc-desk-pet-pick'),'e1');
 assert.match(renderer.root.findByType('iframe').props.src,/kind=duck&stage=egg/);
 await act(()=>setDeskPetPick('gone'));assert.equal(renderer.root.findByType('iframe').props.src,'/lingchong/desk.html?kind=dragon&stage=adult');
 await act(()=>setDeskPetPick(''));
 // Carrying one: a small window draws it, given the kind and stage.
 await mount([pet()]);
 assert.equal(renderer.root.findByType('iframe').props.src,'/lingchong/desk.html?kind=dragon&stage=adult');
 assert.equal(renderer.root.findByType('iframe').props.tabIndex,-1);
 await step(2);
 await fromFrame({type:'desk:ready'});
 assert.ok(posted.some(m=>m.type==='desk:state'),'the window is told what to do once ready');
 // Tap: it hops, asks for a line, and the line shows in a bubble with 灵宠园 and 收起.
 posted.length=0;
 await act(()=>{press('down',50,700);press('up',50,700)});
 assert.ok(posted.some(m=>m.type==='desk:act'));assert.deepEqual(posted.find(m=>m.type==='desk:say'),{type:'desk:say',about:'head'});
 await fromFrame({type:'desk:line',text:'今晚打几局？'});
 assert.ok(text(renderer.toJSON()).includes('今晚打几局？'));
 await act(()=>renderer.root.findAll(n=>n.type==='button'&&text(n).includes('灵宠园'))[0].props.onClick());
 assert.equal(opened,1);
 // Drag: carried while held, then it falls back down.
 posted.length=0;
 await act(()=>{press('down',50,700,2);press('move',80,400,2)});
 assert.ok(posted.some(m=>m.type==='desk:state'&&m.held===true),'held while dragged');
 await act(()=>press('up',80,400,2));
 await step(3);
 assert.ok(posted.some(m=>m.type==='desk:state'&&m.held===true),'still falling right after the drop');
 // Hold: stroked, counted as care with the tap, sent together a few seconds later.
 await act(()=>press('down',50,700,3));await act(()=>wait(500));
 assert.ok(posted.some(m=>m.type==='desk:state'&&m.pet===true));
 await act(()=>press('up',50,700,3));
 assert.deepEqual(posted.at(-1),{type:'desk:say',about:'pet'});
 await act(()=>wait(4200));
 assert.deepEqual(runs.at(-1),['petCare',{petId:'p1',tap:1,stroke:1}]);
 // 收起 keeps a small tab; the choice stays on this device; 放出 brings it back.
 await fromFrame({type:'desk:line',text:'呼噜…'});
 await act(()=>renderer.root.findAll(n=>n.type==='button'&&n.props['aria-label']==='收起桌宠')[0].props.onClick());
 assert.equal(store.get('lc-desk-pet'),'off');assert.equal(renderer.root.findAllByType('iframe').length,0);
 await act(()=>renderer.root.findAll(n=>n.type==='button'&&String(n.props['aria-label']).startsWith('放出桌宠'))[0].props.onClick());
 assert.equal(store.get('lc-desk-pet'),'on');assert.equal(renderer.root.findAllByType('iframe').length,1);
 // It roams the screen, not just the bottom bar: it walks up and away from the bar, turned by depth as well as left/right.
 const at=()=>{const m=/translate3d\((-?\d+)px,(-?\d+)px/.exec(boxNode.style.transform??'');return m?{x:+m[1],y:+m[2]}:null};
 const ground=812-100+6,realRandom=Math.random;
 const run=async(seconds)=>{for(let t=0;t<seconds;t+=0.05){clockShift+=50;await step(1)}};
 try{
  Math.random=()=>0.5;posted.length=0;
  await run(9);
  const walk=posted.find(m=>m.type==='desk:state'&&(m.walk||m.depth));
  assert.ok(walk&&walk.depth<0,'it walks up the screen, away from the bar');
  assert.ok(at().y<ground-100,'it has left the bottom bar: '+JSON.stringify(at()));
  // Left alone, it walks back down to the bar before it dozes.
  posted.length=0;await run(80);
  assert.ok(posted.some(m=>m.type==='desk:state'&&m.depth>0),'it walks back down');
  assert.ok(posted.some(m=>m.type==='desk:state'&&m.sleep===true),'then it dozes');
  assert.equal(at().y,ground,'asleep on the bottom bar');
  assert.equal(frames.length,0,'桌宠睡着后容器停止逐帧定位');
  // 用固定时钟验证满一分钟，不依赖浏览器帧耗时和随机待机动作。
  const start=Math.ceil(performance.now());
  clockShift=0;performance.now=()=>start+clockShift;
  const asleep=()=>posted.findLast(m=>m.type==='desk:state').sleep;
  const atTime=async ms=>{clockShift=ms;await step()};
  await mount([pet()],'ranking');
  assert.ok(asleep(),'切换普通页面不唤醒');
  await act(()=>{press('down',50,700);press('up',50,700)});
  assert.equal(asleep(),false,'点击唤醒');
  await atTime(59000);assert.equal(asleep(),false);
  await mount([pet()],'home');
  await atTime(60001);assert.ok(asleep(),'切页不续时，满一分钟睡觉');
  await act(()=>{press('down',50,700);press('move',80,350)});
  await atTime(125000);assert.equal(asleep(),false,'拖动中不睡');
  await act(()=>press('up',80,350));
  await run(58);
  assert.equal(asleep(),false,'松手后重新计时');
  await atTime(185001);assert.ok(asleep());
  assert.equal(at().y,ground);
 }finally{Math.random=realRandom}
 // On 灵宠园 the big stage already shows it.
 await mount([pet()],'pets');assert.equal(renderer.toJSON(),null);
 // A device without 3D: it quietly goes away.
 await mount([pet()],'ranking');await fromFrame({type:'desk:nowebgl'});assert.equal(renderer.toJSON(),null);
 console.log('PASS desk pet UI: eggs too, carried by default or the picked one, roams the screen and dozes on the bar, hidden on 灵宠园, tap line and bubble, drag and fall, hold to stroke, batched care, 收起 and 放出 per device, no 3D');
}finally{if(renderer)await act(()=>renderer.unmount())}
