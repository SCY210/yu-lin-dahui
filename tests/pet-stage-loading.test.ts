import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {createContext,runInContext} from 'node:vm';
import {isShanhaiKind,isZodiacKind,petKinds} from '../lib/domain/pet-catalog';

const html=readFileSync('public/lingchong/stage.html','utf8');
function section(start:string,end:string){
 const first=html.indexOf(start),last=html.indexOf(end,first);
 assert.ok(first>=0&&last>first,start);return html.slice(first,last);
}

type Tag={src:string;href:string;rel:string;as:string;onload:()=>void;onerror:()=>void;onclick:()=>void};
const origin='https://club.example';
const settle=()=>new Promise<void>(resolve=>setImmediate(resolve));

// 运行实际舞台的名录、脚本装载器和接收器。把脚本完成时机与建模替换成可控的测试边界。
function stage(first:string,bookPreview=false){
 const tags:Tag[]=[],built:string[]=[],reports:{type:string;petId?:string;id?:string;tap?:number}[]=[];
 const pets:Record<string,object>=Object.create(null),parent={};
 let listener:(e:unknown)=>void,retry:Tag|undefined;
 const ctx=createContext({
  window:{frameElement:{dataset:{petKind:first}},LingPets:pets},parent,location:{origin},
  document:{createElement:()=>({remove(){}}),head:{appendChild:(n:Tag)=>tags.push(n)}},
  addEventListener:(name:string,fn:typeof listener)=>{assert.equal(name,'message');listener=fn},
  bookPreview,trialKind:null,modelLoading:true,loading:{style:{},appendChild:(n:Tag)=>{retry=n}},
  cur:null,A:{pos:{set(){}}},st:{},visitor:false,warmedToday:false,growPending:false,
  pending:{tap:0,stroke:0,catch:0,fruit:0},flushTimer:0,clearTimeout,buildEpoch:0,drag:null,press:null,sw:null,
  CARE_MAX:{fruit:3},showTools(){},applyTheme2(){},ui(){},play(){},chirp(){},toParent:(m:typeof reports[number])=>reports.push(m),
  buildPet(){ctx.modelLoading=false;ctx.buildEpoch++;built.push(ctx.cur?.id??'空巢')},
 });
 for(const src of [
  section('const stageSources =','</script>'),
  section('const PETS =','const STAGE_LABELS'),
  section('function takeCare()', "addEventListener('pagehide'"),
  section('function offerRetry(', 'async function buildPet('),
  section('let stateGeneration =','function chooseStyle('),
 ])runInContext(src,ctx);
 const send=(kind:string|null,id:string,from=origin,source=parent,form='baby',visitor=bookPreview)=>listener({source,origin:from,
  data:{type:'lc:state',visitor,pet:kind&&{id,kind,stage:form,care:{}}}});
 const loaded=(index:number,kind:string)=>{pets[kind]={};tags[index].onload()};
 return {ctx,tags,built,reports,send,loaded,retry:()=>retry?.onclick()};
}

test('单宠只预取当前种类，名录与实际脚本版本一致，不从输入生成地址',()=>{
 assert.doesNotMatch(html,/<script\s+src="pets\//);
 const {ctx,tags}=stage('moon');
 const sources=runInContext('stageSources',ctx) as Map<string,string>;
 assert.deepEqual([...sources.keys()].sort(),petKinds.filter(k=>!isShanhaiKind(k)&&!isZodiacKind(k)).sort());
 for(const [kind,src] of sources){
  assert.ok(src.startsWith('pets/'+kind+'.js?v='));
  assert.ok(readFileSync('public/lingchong/'+src.split('?')[0]).length);
 }
 assert.deepEqual(tags.map(n=>[n.rel,n.as,n.href]),[['preload','script',sources.get('moon')]]);
 for(const hint of ['','qinglong','lanternmouse','../other','constructor','__proto__'])assert.equal(stage(hint).tags.length,0);
});

test('生肖模型用独立的固定加载名录，不预取普通对战不需要的资源',()=>{
 const ctx=createContext({window:{}});
 runInContext(readFileSync('public/lingchong/shanhai-model-loader.js','utf8'),ctx);
 const loader=ctx.window.LingShanhaiModel;
 for(const kind of petKinds){
  assert.equal(loader.isZodiac(kind),isZodiacKind(kind),kind);
  assert.equal(loader.has(kind),isZodiacKind(kind)||isShanhaiKind(kind),kind);
 }
 assert.equal(loader.has('../zodiac'),false);
 assert.equal(loader.has('__proto__'),false);
 for(const page of ['stage','desk','garden','arena','raid']){
  assert.match(readFileSync('public/lingchong/'+page+'.html','utf8'),/shanhai-model-loader\.js\?v=20261217growth1/,page);
 }
});

test('待加载脚本复用请求；快速换宠、换形态和旧请求失败都只认最后一次',async()=>{
 const {tags,send,loaded,built,reports}=stage('',true);
 send('tiger','外域','https://else.example');send('moon','其他页面',origin,{});
 assert.equal(tags.length,0);
 send('moon','旧请求');send('tiger','幼崽');send('tiger','化形');
 assert.deepEqual(tags.map(n=>n.src),['pets/moon.js?v=20261213plush1&moon=2','pets/tiger.js?v=20261213plush1']);
 loaded(1,'tiger');await settle();tags[0].onerror();await settle();
 assert.deepEqual(built,['化形']);assert.equal(reports.length,0);
 send('tiger','成年');assert.equal(tags.length,2);
 send('starDeer','鹿');tags[2].onload();await settle();
 assert.equal(reports.at(-1)?.type,'lc:unavailable');assert.equal(reports.at(-1)?.id,'鹿');
 send('../other','越界');await settle();assert.equal(tags.length,3);
 assert.deepEqual(built,['化形','成年']);
});

test('潮铃水豚正式灵蛋与三形态共用脚本；图鉴仍拒绝灵蛋和非只读状态',async()=>{
 const src='pets/chaoling.js?v=20261213plush1&chaoling=20261215hug1';
 const live=stage('chaoling');
 assert.equal(live.tags[0].href,src);
 live.send('chaoling','灵蛋',origin,undefined,'egg');
 assert.equal(live.tags[1].src,src);live.loaded(1,'chaoling');await settle();
 live.send('chaoling','自养',origin,undefined,'ascend');
 assert.deepEqual(live.built,['灵蛋','自养']);assert.equal(live.tags.length,2);
 for(const page of ['desk','garden','arena','raid','tarn']){
  assert.ok(readFileSync('public/lingchong/'+page+'.html','utf8').includes('&chaoling=20261215hug1'),page);
 }
 const {tags,send,loaded,built,reports}=stage('',true);
 for(const form of ['egg','other'])send('chaoling',form,origin,undefined,form);
 send('chaoling','非访客',origin,undefined,'adult',false);
 assert.equal(tags.length,0);
 assert.deepEqual(reports.map(m=>m.id),['egg','other','非访客']);
 send('chaoling','成年',origin,undefined,'adult');
 assert.deepEqual(tags.map(n=>n.src),[src]);
 loaded(0,'chaoling');await settle();send('chaoling','幼崽');
 send('chaoling','化形',origin,undefined,'ascend');await settle();
 assert.deepEqual(built,['成年','幼崽','化形']);assert.equal(tags.length,1);
});

test('切宠先交接旧照顾，断网可重试，切回空巢后迟到的模型不覆盖',async()=>{
 const {ctx,tags,send,loaded,built,reports,retry}=stage('');
 send('fire','火');loaded(0,'fire');await settle();
 ctx.pending.tap=1;ctx.A.hatching=true;
 send('water','水');assert.equal(ctx.modelLoading,true);assert.equal(ctx.A.hatching,false);
 assert.equal(reports.length,1);assert.equal(reports[0].petId,'火');assert.equal(reports[0].tap,1);
 tags[1].onerror();await settle();assert.equal(ctx.modelLoading,true);assert.equal(reports.length,1);
 retry();loaded(2,'water');await settle();assert.deepEqual(built,['火','水']);
 send('moon','月');send(null,'空');loaded(3,'moon');await settle();
 retry();await settle();
 assert.deepEqual(built,['火','水','空巢']);assert.equal(reports.length,1);
});

test('图鉴换形立刻释放旧几何和贴图，普通材质仅保留到下次绘制或切形，自定义释放不延迟',()=>{
 const ctx=createContext({window:{},resize(){},basic(){return new T.MeshBasicMaterial()},makeRacket(){return new T.Group()}});
 runInContext(readFileSync('public/lingchong/three.min.js','utf8'),ctx);
 const T=ctx.THREE??ctx.window.THREE;
 Object.assign(ctx,{THREE:T,B:null,outlineMat:{},root:new T.Group()});
 const events:string[]=[];
 function model(id:string){
  const g=new T.Group(),head=new T.Group(),top=new T.Group(),geometry=new T.BufferGeometry();
  const map=new T.Texture(),material=new T.MeshBasicMaterial({map});
  g.add(head,new T.Mesh(geometry,material));head.add(top);
  geometry.dispose=()=>events.push(id+'几何');
  map.dispose=()=>events.push(id+'贴图');
  material.dispose=()=>events.push(id+'材质');
  return {g,head,top,empty:true};
 }
 runInContext(section('function disposeTree(', 'function makeRacket(')+section('function attachPet(', 'function offerRetry('),ctx);
 ctx.attachPet(model('甲'),true);ctx.attachPet(model('乙'),true);
 assert.deepEqual(events,['甲几何','甲贴图']);
 ctx.attachPet(model('丙'),true);
 assert.deepEqual(events,['甲几何','甲贴图','甲材质','乙几何','乙贴图']);
 ctx.B.afterPaint();assert.equal(ctx.B.afterPaint,null);assert.equal(events.at(-1),'乙材质');
 ctx.B.g.userData.dispose=()=>events.push('丙自定义');
 ctx.attachPet(model('丁'),true);assert.equal(events.at(-1),'丙自定义');
 ctx.attachPet(model('戊'),false);assert.equal(events.filter(x=>x==='丁材质').length,1);
});

test('玄曜九尾正式灵蛋与三阶按需共用脚本；图鉴仍只接收访客的三阶预览并可重试',async()=>{
 const live=stage('darkfox'),src='pets/darkfox.js?v=20261213plush1';
 assert.equal(live.tags[0].href,src);
 live.send('darkfox','灵蛋',origin,undefined,'egg');
 assert.equal(live.tags[1].src,src);live.loaded(1,'darkfox');await settle();
 for(const form of ['baby','adult','ascend'])live.send('darkfox',form,origin,undefined,form);
 assert.deepEqual(live.built,['灵蛋','baby','adult','ascend']);assert.equal(live.tags.length,2);
 const {tags,send,loaded,built,reports}=stage('',true);
 send('darkfox','蛋',origin,undefined,'egg');
 send('darkfox','非访客',origin,undefined,'adult',false);
 send('darkfox','错页','https://else.example');
 assert.equal(tags.length,0);
 assert.deepEqual(reports.map(m=>m.id),['蛋','非访客']);
 send('darkfox','幼崽');send('darkfox','成年',origin,undefined,'adult');
 assert.deepEqual(tags.map(n=>n.src),['pets/darkfox.js?v=20261213plush1']);
 tags[0].onerror();await settle();
 assert.equal(reports.at(-1)?.id,'成年');assert.deepEqual(built,[]);
 send('darkfox','重试');send('darkfox','成年',origin,undefined,'adult');loaded(1,'darkfox');await settle();
 send('darkfox','化形',origin,undefined,'ascend');send('darkfox','幼崽');await settle();
 send('darkfox','不能显示',origin,undefined,'egg');await settle();
 assert.deepEqual(built,['成年','化形','幼崽']);assert.equal(tags.length,2);
 assert.equal(reports.at(-1)?.id,'不能显示');
});

test('珍珠灵猫由同一资源覆盖灵蛋和三形态；弱网切换不把旧的猫装到当前宠物上',async()=>{
 const src='pets/pearlcat.js?v=20261213plush1&pearlcat=20261215pearl4';
 const live=stage('pearlcat');assert.equal(live.tags[0].href,src);
 live.send('pearlcat','蛋',origin,undefined,'egg');
 assert.equal(live.tags[1].src,src);live.loaded(1,'pearlcat');await settle();
 for(const form of ['baby','adult','ascend'])live.send('pearlcat',form,origin,undefined,form);
 assert.deepEqual(live.built,['蛋','baby','adult','ascend']);assert.equal(live.tags.length,2);
 for(const name of ['desk','garden','arena','raid','tarn','realm'])assert.ok(readFileSync('public/lingchong/'+name+'.html','utf8').includes('&pearlcat=20261215pearl4'),name);
 const list=stage('',true);
 list.send('pearlcat','原猫');list.send('darkfox','玄曜九尾');
 list.loaded(1,'darkfox');await settle();list.loaded(0,'pearlcat');await settle();
 assert.deepEqual(list.built,['玄曜九尾']);list.send('pearlcat','新猫');
 assert.deepEqual(list.built,['玄曜九尾','新猫']);assert.equal(list.tags.length,2);
});
﻿
test('流焰马单独加载且失败可以重试，同场的夏组生肖不覆盖它',async()=>{
 const requested:string[]=[],registered:string[]=[];
 const pets:Record<string,object>={},horse={name:'流焰马'};
 let fail=true;
 const ctx=createContext({
  window:{LingPets:pets,LingZodiacVisual:{register(id:string){registered.push(id);pets[id]={name:id}}}},
  document:{createElement:()=>({remove(){}}),head:{appendChild(node:Tag){
   requested.push(node.src);
   queueMicrotask(()=>{
    if(node.src.startsWith('pets/emberhorse.js')){
     if(fail){fail=false;node.onerror();return}
     pets.emberhorse=horse;
    }
    if(node.src.startsWith('zodiac/cloud-sheep.js'))pets.cloudsheep={name:'织云羊'};
    node.onload();
   });
  }}}
 });
 runInContext(readFileSync('public/lingchong/shanhai-model-loader.js','utf8'),ctx);
 const loader=ctx.window.LingShanhaiModel;
 const request=()=>loader.ensure('emberhorse');
 await assert.rejects(request());
 assert.deepEqual(requested,['pets/emberhorse.js?v=20261216fire1']);
 await Promise.all([request(),request(),loader.ensure('cloudsheep'),loader.ensure('incensesnake')]);
 await request();
 assert.equal(requested.filter(f=>f.includes('emberhorse')).length,2);
 assert.deepEqual(registered,['incensesnake']);assert.ok(pets.cloudsheep);
 assert.equal(pets.emberhorse,horse);
 for(const page of ['stage','desk','arena','realm','raid','garden']){
  assert.ok(readFileSync('public/lingchong/'+page+'.html','utf8').includes('&horse=20261216fire1'),page);
 }
});

test('新版鸡优先独立加载；狗先加载与鸡资源暂时不可用均不导致错用模型',async()=>{
 const requested:string[]=[],pets:Record<string,object>={};
 const current={name:'新版鸡'}, old={name:'旧版鸡'};
 let fail=true;
 const ctx=createContext({
  window:{LingPets:pets,LingZodiacVisual:{register(id:string){pets[id]=id==='dawnrooster'?old:{name:id}}}},
  document:{createElement:()=>({remove(){}}),head:{appendChild(node:Tag){
   requested.push(node.src);
   queueMicrotask(()=>{
    if(node.src.startsWith('zodiac/dawn-rooster.js')){
     if(fail){fail=false;node.onerror();return;}
     pets.dawnrooster=current;
    }
    node.onload();
   });
  }}}
 });
 runInContext(readFileSync('public/lingchong/shanhai-model-loader.js','utf8'),ctx);
 const loader=ctx.window.LingShanhaiModel;
 await loader.ensure('nightdog');
 assert.equal(pets.dawnrooster,old);
 await Promise.all([loader.ensure('dawnrooster'),loader.ensure('dawnrooster')]);
 assert.equal(pets.dawnrooster,old);
 await Promise.all([loader.ensure('dawnrooster'),loader.ensure('dawnrooster')]);
 assert.equal(pets.dawnrooster,current);
 await loader.ensure('springpig');
 assert.equal(pets.dawnrooster,current);
 assert.deepEqual(requested.filter(f=>f.includes('dawn-rooster')),Array(2).fill('zodiac/dawn-rooster.js?v=20261217growth1'));
});
