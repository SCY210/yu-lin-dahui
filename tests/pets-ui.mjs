import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import {create} from 'react-test-renderer';

await build({entryPoints:['app/pet-home.tsx'],outfile:'.test-output/pets-ui.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',alias:{'@':resolve('.')},external:['react','react/*','react-dom','react-dom/*'],loader:{'.css':'empty'},banner:{js:"import {createRequire} from 'node:module';const require=createRequire(import.meta.url);"}});
const {PetHome,PotionCards,FruitCard}=await import(pathToFileURL(resolve('.test-output/pets-ui.mjs')).href);
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const listeners=[];globalThis.addEventListener=(type,fn)=>listeners.push(fn);globalThis.removeEventListener=()=>{};globalThis.location={origin:'https://club.example'};
const text=n=>typeof n==='string'||typeof n==='number'?String(n):Array.isArray(n)?n.map(text).join(''):n?.children?.map(text).join('')??'';
const care={tap:0,stroke:0,fruit:0,catch:0};
const pet=(fields)=>({id:'e1',kind:'fire',name:'焰团',source:'draw',stage:'egg',affinity:0,level:1,hatch:2.5,inNest:true,carried:false,games:0,canHatch:false,canGrow:false,canAscend:false,care,...fields});
const data=(pets,balance=600)=>({treasureShop:{balance,pets:{items:[],nest:null,pills:0,pillPrice:500,eggPrice:300,quicken:{name:'催灵火',price:200,held:0},holdLimit:20,eggOdds:[{kind:'qing',chance:0.8},{kind:'dragon',chance:0.2}],canClaim:false,warmedToday:false,carryChangedToday:false,giftKinds:[],...pets}}});
let renderer;const forms=[],runs=[];
const open=(title,action,values,fields,convert,description)=>forms.push({title,action,values,fields,convert,description});
const run=async(action,payload)=>{runs.push([action,payload])};
async function mount(d){if(renderer)await act(()=>renderer.unmount());await act(()=>{renderer=create(React.createElement(PetHome,{data:d,open,run}))})}
const buttons=()=>renderer.root.findAllByType('button');
const button=t=>buttons().find(b=>text(b).includes(t));
const page=()=>text(renderer.toJSON());
try{
 // No pet yet: the free egg names the draw pool, and claiming sends no payload of its own.
 await mount(data({canClaim:true}));
 assert.ok(page().includes('孵化巢空着'));assert.ok(page().includes('从青羽灵雀、焰尾灵狸、沧澜灵鲤里随机'));
 assert.equal(renderer.root.findAllByType('iframe')[0].props.src,'/lingchong/stage.html');
 await act(async()=>{button('领取').props.onClick()});
 assert.deepEqual(runs.at(-1),['petClaim',{}]);
 // An egg in the nest shows its progress; one waiting in the ring can be put in when the nest is free.
 await mount(data({items:[pet()],nest:'e1'}));
 assert.ok(page().includes('焰尾灵狸灵蛋'));assert.ok(page().includes('2.5/6 局 · 42%'));assert.ok(page().includes('练习活动不算'));
 // 催灵火: the egg in the nest hatches at once for coins.
 await act(()=>button('烧催灵火').props.onClick());
 assert.equal(forms.at(-1).action,'petQuicken');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{petId:'e1',expectedPrice:200});
 assert.ok(forms.at(-1).description.includes('马上破壳'));
 await mount(data({items:[pet()],nest:'e1'},100));
 assert.equal(button('羽币不够').props.disabled,true);
 await mount(data({items:[pet({inNest:false})]}));
 assert.ok(!button('烧催灵火'),'only the egg in the nest');
 // 回春丹 and 还魂丹 can be bought ahead and kept.
 if(renderer)await act(()=>renderer.unmount());
 const potions={heal:{name:'回春丹',price:80},revive:{name:'还魂丹',price:300}};
 await act(()=>{renderer=create(React.createElement(PotionCards,{data:{treasureShop:{balance:100,pets:{battle:{potions,potionsHeld:{heal:3,revive:0},potionHoldLimit:20}}}},open,busy:false}))});
 assert.ok(page().includes('回春丹'));assert.ok(page().includes('持有 3 颗'));
 await act(()=>button('买下').props.onClick());
 assert.equal(forms.at(-1).action,'petPotionBuy');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{kind:'heal',expectedPrice:80});
 assert.equal(buttons()[1].props.disabled,true,'还魂丹 costs more than the purse');
 // 灵果 are bought by the handful, as many as the purse and the room allow
 await act(()=>renderer.unmount());
 const fruitData=(balance,held=0)=>({treasureShop:{balance,pets:{fruit:{name:'灵果',price:10,held,holdLimit:50,free:3}}}});
 await act(()=>{renderer=create(React.createElement(FruitCard,{data:fruitData(35,2),open,busy:false}))});
 assert.ok(page().includes('每天免费 3 个'));assert.ok(page().includes('存着 2 个'));
 await act(()=>button('买灵果').props.onClick());
 assert.equal(forms.at(-1).action,'petFruitBuy');assert.deepEqual(forms.at(-1).values,{quantity:3,expectedPrice:10});assert.equal(forms.at(-1).fields[0].max,3);
 assert.deepEqual(forms.at(-1).convert({quantity:'2',expectedPrice:10}),{quantity:2,expectedPrice:10});
 await act(()=>renderer.unmount());await act(()=>{renderer=create(React.createElement(FruitCard,{data:fruitData(5),open,busy:false}))});
 assert.equal(button('羽币不够').props.disabled,true);
 await act(()=>renderer.unmount());await act(()=>{renderer=create(React.createElement(FruitCard,{data:fruitData(500,50),open,busy:false}))});
 assert.equal(button('最多存 50 个').props.disabled,true);
 // 催灵火 from a 宗门赏赐 are burnt free, before any are bought.
 await mount(data({items:[pet()],nest:'e1',quicken:{name:'催灵火',price:200,held:2}}));
 await act(()=>button('宗门赏赐，还有 2 把').props.onClick());
 assert.equal(forms.at(-1).action,'petQuicken');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{petId:'e1',useHeld:true});
 assert.ok(!button('200 羽币'),'no buying while some are held');
 await mount(data({items:[pet({inNest:false})],quicken:{name:'催灵火',price:200,held:2}}));
 assert.ok(page().includes('你有 2 把宗门赏赐的催灵火'));
 await mount(data({items:[pet({inNest:false})]}));
 await act(()=>button('放入孵化巢').props.onClick());
 assert.equal(forms.at(-1).action,'petNest');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{petId:'e1'});
 await mount(data({items:[pet({id:'e2',inNest:true}),pet({inNest:false})],nest:'e2'}));
 await act(()=>button('焰尾灵狸灵蛋还没开始孵').props.onClick());
 assert.equal(button('孵化巢里已有蛋').props.disabled,true);
 // A baby ready to grow is confirmed by the server once, without a click.
 runs.length=0;
 await mount(data({items:[pet({stage:'baby',carried:true,games:30,level:3,affinity:120,canGrow:true})]}));
 assert.deepEqual(runs,[['petGrow',{petId:'e1'}]]);
 assert.ok(page().includes('亲密 Lv.3 · 120 点'));
 // The buffs of the pet in view: the companion coin for its stage, its talent (locked for a baby) and 道缘.
 assert.ok(page().includes('多得 1 羽币'));assert.ok(page().includes('天赋 · 燃心'));assert.ok(page().includes('长成成年后解锁'));assert.ok(page().includes('道缘各加 1'));assert.ok(page().includes('✓ 携带它打满 30 局（30/30）'));
 // An adult: 化形 needs the pill as well; carrying and renaming go through confirmations with strict payloads.
 await mount(data({items:[pet({stage:'adult',games:150,level:8,canAscend:true})],pills:0},400));
 assert.equal(button('服下化形丹').props.disabled,true,'no pill, no 化形');
 assert.equal(button('羽币不够').props.disabled,true,'400 coins cannot buy a 500 pill');
 await act(()=>button('携带它').props.onClick());
 assert.equal(forms.at(-1).action,'petCarry');assert.ok(forms.at(-1).description.includes('每天只能换一次'));
 await act(()=>button('改名字').props.onClick());
 assert.deepEqual(forms.at(-1).convert({petId:'e1',name:' 小火 '}),{petId:'e1',name:'小火'});
 await mount(data({items:[pet({stage:'adult',games:150,level:8,canAscend:true})],pills:1,carryChangedToday:true}));
 await act(()=>button('服下化形丹').props.onClick());
 assert.equal(forms.at(-1).action,'petAscend');assert.ok(forms.at(-1).description.includes('不能变回'));
 assert.equal(button('今天已换过携带').props.disabled,true);
 const buys=buttons().filter(b=>text(b).includes('买下'));assert.equal(buys.length,2,'an egg and a pill');
 await act(()=>buys[0].props.onClick());
 assert.equal(forms.at(-1).action,'petEggBuy');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{expectedPrice:300});
 assert.ok(forms.at(-1).description.includes('青羽灵雀 80%')&&forms.at(-1).description.includes('金霆灵龙 20%'),'the odds are shown');
 await act(()=>buys[1].props.onClick());
 assert.equal(forms.at(-1).action,'petPillBuy');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{expectedPrice:500});
 console.log('PASS pets UI: free egg, nest progress, busy nest, automatic growth, 化形 needs a pill, carry, rename, egg and pill confirmations');
}finally{if(renderer)await act(()=>renderer.unmount())}

/* 模型缓存：三个页面引用模型和 kit.js 时带同一个版本号，改模型时一起改，手机就不会用一小时内的旧模型 */
{
  const {readFileSync}=await import('node:fs');
  const versions=['stage','desk','arena'].map(f=>[...readFileSync(`public/lingchong/${f}.html`,'utf8').matchAll(/(?:kit|glb-pets|pets\/[a-z]+|')\.js\?v=(\w+)/g)].map(m=>m[1]));
  assert.equal(versions[0].length,16);assert.equal(versions[1].length,3);assert.equal(versions[2].length,3);
  assert.equal(new Set(versions.flat()).size,1);
  const assetVersion=readFileSync('public/lingchong/glb-pets.js','utf8').match(/const version = '\?v=(\w+)'/);
  assert.equal(assetVersion?.[1],versions[0][0],'GLB 与加载组件同步更新缓存版本');
  for(const f of ['stage','desk','arena'])assert.doesNotMatch(readFileSync(`public/lingchong/${f}.html`,'utf8'),/(?:kit|glb-pets|pets\/[a-z]+|')\.js["'][^?]/);
}
