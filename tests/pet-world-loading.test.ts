import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {createContext, runInContext} from 'node:vm';

const read = (file:string) => readFileSync('public/lingchong/'+file,'utf8');
const html = read('world.html'), stage = read('stage.html');
const settle = () => new Promise<void>(resolve => setImmediate(resolve));
type Script = {src:string; dataset:{compact?:string}; onload:()=>void; onerror:()=>void};
function scene(){
  const scripts:Script[]=[], built:string[]=[], prepared:string[]=[], tags:{el:{textContent:string}}[]=[];
  const pets:Record<string,object>=Object.create(null);
  const group=()=>({add(){}, position:{set(){}}, scale:{setScalar(){}}});
  let now=0;
  const ctx=createContext({
    window:{LingPets:pets}, performance:{now:()=>now}, tags,
    document:{createElement:()=>({dataset:{},remove(){}}), head:{appendChild:(s:Script)=>scripts.push(s)}},
    G:group, K:{bounds:()=>({max:{y:1},getSize:()=>({x:1,z:1})}),groupScale:()=>1},
    THREE:{Mesh:class {rotation={};position={};scale={setScalar(){}}}}, V3:class {}, shadowGeo:{},shadowMat:{},
    scene:{add(){},remove(){}},me:{root:{position:{x:0,z:0}}},pickNear(){},kick(){},
    tagFor(textContent:string){const tag={el:{textContent,remove(){}}};tags.push(tag);return tag}
  });
  runInContext(read('shanhai-model-loader.js'),ctx);
  runInContext(html.match(/const VER = [^;]+;/)![0] + html.match(/const SHANHAI = [^;]+;/)![0] + html.slice(html.indexOf('const petSources ='),html.indexOf('const tmp = new V3();')),ctx);
  function register(kind:string,wait?:Promise<void>){
    pets[kind]={
      prepare(){prepared.push(kind);return wait},
      build(_:unknown,form:string,opt?:{compact?:boolean}){
        built.push([kind,form,opt?.compact?'compact':'default'].join(':'));
        return {g:{updateMatrixWorld(){},userData:{dispose(){}}}};
      }
    };
  }
  const send=(kind:string|null,name=kind,stage='adult')=>ctx.setPet(kind?{id:kind,kind,name,stage}:null);
  return {ctx,scripts,prepared,built,tags,send,register,advance:()=>{now+=5001}};
}

test('进谷无跟宠不拉造型包；地址与单宠页缓存键一致，只接受名录中的种类',async()=>{
  assert.doesNotMatch(html,/<script\s+src="(?:glb-pets|shanhai)\.js/);
  const {ctx,scripts,send}=scene();
  const sources=runInContext(stage.slice(stage.indexOf('const stageSources ='),stage.indexOf('const firstSource ='))+'stageSources',ctx) as Map<string,string>;
  assert.deepEqual(runInContext('petSources',ctx),sources);
  for(const kind of [null,'constructor','__proto__','../bad'])send(kind);
  await settle();assert.equal(scripts.length,0);
});

test('迟到的 A → B → A 只准备、挂载一次，待加载时改名生效，卸下后不留旧标签',async()=>{
  const {scripts,prepared,built,tags,send,register}=scene();
  send('fire');send('water');send('fire');send('fire','新名');
  assert.equal(scripts.length,2);
  register('water');scripts[1].onload();register('fire');scripts[0].onload();await settle();
  assert.deepEqual(prepared,['fire']);assert.deepEqual(built,['fire:adult:default']);
  assert.deepEqual(tags.map(t=>t.el.textContent),['新名']);
  send('fire');send(null);assert.equal(tags.length,0);
  send('fire');await settle();assert.equal(scripts.length,2);assert.equal(tags.length,1);
});

test('共享依赖只取一次，失效的选择不再取物种脚本；prepare 中途换宠不再建旧模',async()=>{
  const {ctx,scripts,send,register,prepared,built}=scene();
  send('starDeer');send('chaoling');assert.equal(scripts.length,1);assert.match(scripts[0].src,/^glb-pets\.js/);
  ctx.window.LingPetGLB={};scripts[0].onload();await settle();
  assert.equal(scripts.length,2);assert.match(scripts[1].src,/^pets\/chaoling\.js/);
  let done!:()=>void;
  register('chaoling',new Promise<void>(resolve=>{done=resolve}));scripts[1].onload();await settle();
  assert.deepEqual(prepared,['chaoling']);send(null);done();await settle();assert.deepEqual(built,[]);
});

test('山海紧凑标记与生肖分包仍生效，旧请求失败不清掉当前跟宠',async()=>{
  const {ctx,scripts,send,register,built}=scene();
  send('raindragon');assert.equal(scripts[0].dataset.compact,'true');
  ctx.window.LingShanhai={};scripts[0].onload();await settle();
  assert.match(scripts[1].src,/^pets\/raindragon\.js/);register('raindragon');scripts[1].onload();await settle();
  assert.deepEqual(built,['raindragon:adult:compact']);
  send('fire');send('raindragon');await settle();scripts[2].onerror();await settle();
  send('raindragon');await settle();
  assert.equal(scripts.length,3);assert.deepEqual(built,['raindragon:adult:compact','raindragon:adult:compact']);
});

test('脚本失败或未注册均可在冷却后由同一跟宠状态重试，不发后台请求',async()=>{
  const {scripts,send,register,built,advance}=scene();
  send('fire');scripts[0].onerror();await settle();send('fire');assert.equal(scripts.length,1);
  advance();send('fire');scripts[1].onload();await settle();send('fire');assert.equal(scripts.length,2);
  advance();send('fire');register('fire');scripts[2].onload();await settle();
  assert.deepEqual(built,['fire:adult:default']);
});
