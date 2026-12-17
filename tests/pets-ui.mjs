import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import {create} from 'react-test-renderer';

await build({entryPoints:['app/pet-home.tsx'],outfile:'.test-output/pets-ui.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',alias:{'@':resolve('.')},external:['react','react/*','react-dom','react-dom/*'],loader:{'.css':'empty'},banner:{js:"import {createRequire} from 'node:module';const require=createRequire(import.meta.url);"}});
const {PetHome,PotionCards,BuffCards,FruitCard,PeachCard}=await import(pathToFileURL(resolve('.test-output/pets-ui.mjs')).href);
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const listeners=[];globalThis.addEventListener=(type,fn)=>listeners.push(fn);globalThis.removeEventListener=()=>{};globalThis.location={origin:'https://club.example'};
const text=n=>typeof n==='string'||typeof n==='number'?String(n):Array.isArray(n)?n.map(text).join(''):n?.children?.map(text).join('')??'';
const care={tap:0,stroke:0,fruit:0,catch:0};
const pet=(fields)=>({id:'e1',kind:'fire',name:'焰团',source:'draw',stage:'egg',affinity:0,level:1,hatch:2.5,inNest:true,carried:false,games:0,canHatch:false,canGrow:false,canAscend:false,care,...fields});
const data=(pets,balance=600)=>({treasureShop:{balance:0,petBalance:balance,pets:{items:[],nest:null,pills:0,pillPrice:500,eggPrice:300,quicken:{name:'催灵火',price:200,held:0},holdLimit:26,storage:[],waiting:[],eggOdds:[{kind:'qing',chance:0.8},{kind:'dragon',chance:0.2}],canClaim:false,warmedToday:false,giftKinds:[],...pets}}});
let renderer;const forms=[],runs=[];
const open=(title,action,values,fields,convert,description)=>forms.push({title,action,values,fields,convert,description});
const run=async(action,payload)=>{runs.push([action,payload])};
async function mount(d,options){if(renderer)await act(()=>renderer.unmount());await act(()=>{renderer=create(React.createElement(PetHome,{data:d,open,run}),options)})}
const buttons=()=>renderer.root.findAllByType('button');
// 丹药和喂养是图标 (app/pet-items.tsx): their aria-label says what the button used to
const button=t=>buttons().find(b=>text(b).includes(t)||String(b.props['aria-label']??'').includes(t));
const page=()=>text(renderer.toJSON());
// 灵宠 / 斗法 / 商店 / 图鉴 under the stage: one at a time
const tabs=()=>renderer.root.findAll(n=>n.type==='button'&&n.props.role==='tab');
const tab=t=>tabs().find(b=>text(b).startsWith(t));
const shownTab=()=>text(tabs().find(b=>b.props['aria-selected']));
const showTab=async t=>{await act(()=>tab(t).props.onClick());assert.ok(shownTab().startsWith(t))};
// 技能 / 增益 / 说明 under the pet: folded until tapped
const info=t=>renderer.root.findAll(n=>n.type==='button'&&n.props['aria-expanded']!==undefined&&text(n)===t)[0];
try{
 await mount(data({items:[pet({id:'lead',stage:'baby',inNest:false})],support:{active:true,trained:0,need:2,days:2,today:true,granted:0,paid:false,pending:0}}));
 assert.ok(page().includes('灵宠扶持')&&page().includes('本周照顾 2/3 天'));
 await act(()=>button('免费领取 2 颗绑定基础灵蛋').props.onClick());
 assert.equal(forms.at(-1).action,'petSupportEggs');assert.deepEqual(forms.at(-1).convert({}),{});
 assert.ok(forms.at(-1).description.includes('50 灵兽币'));
 const bound=pet({source:'support',sellPrice:25,bound:true});
 await mount(data({eggs:[bound],storage:[bound],nest:bound.id}));
 await showTab('仓库');
 assert.ok(!button('卖蛋')&&page().includes('绑定灵蛋'));
 forms.length=0;
 // 竖屏手机一屏布局（app/pet-compact.css）：面板分组、商店分类和通知详情只是切换显示，内容都还在页面里。
 {
  const pressed=label=>renderer.root.findAll(n=>n.type==='button'&&n.props['aria-pressed']!==undefined&&text(n).startsWith(label))[0];
  const pane=()=>renderer.root.findAll(n=>n.props.role==='tabpanel')[0];
  const grown=pet({id:'lead',stage:'adult',inNest:false,carried:false,nature:'brave',stats:{atk:10,def:8,hp:60}});
  await mount(data({items:[grown],natureItem:{name:'洗心丹',price:150},canClaim:true,support:{active:true,trained:0,need:2,days:1,today:false,granted:0,paid:false,pending:0}}));
  assert.equal(pane().props['data-part'],'care');
  assert.deepEqual(['照顾','属性','性格','技能','成长','更多'].map(x=>pressed(x)?.props['aria-pressed']),[true,false,false,false,false,false]);
  // 「技能」自成一组：点开就是技能面板，不用再点「更多」里的开关；底栏按页签个数平分
  assert.ok(!page().includes('技能与秘术')&&!renderer.root.findAll(n=>n.props['aria-label']==='技能与秘术').length);
  await act(()=>pressed('技能').props.onClick());
  assert.equal(pane().props['data-part'],'skills');assert.equal(renderer.root.findAll(n=>n.type==='section'&&n.props['aria-label']==='技能与秘术').length,1);
  await act(()=>pressed('照顾').props.onClick());assert.equal(renderer.root.findAll(n=>n.type==='section'&&n.props['aria-label']==='技能与秘术').length,0);
  {const nav=renderer.root.findAll(n=>n.props.className==='pet-nav')[0];assert.equal(nav.props.style['--pet-tabs'],nav.findAll(n=>n.props.role==='tab').length);assert.equal(nav.props.style['--pet-dest'],nav.findAll(n=>n.type==='button').length-nav.props.style['--pet-tabs'])}
  assert.ok(pressed('更多').findAll(n=>n.props['aria-label']==='有灵蛋可领').length,'可领灵蛋时「更多」有提示');
  await act(()=>pressed('更多').props.onClick());
  assert.equal(pane().props['data-part'],'more');assert.equal(pressed('更多').props['aria-pressed'],true);
  for(const label of ['携带它','改名字','洗心丹','免费领取 2 颗绑定基础灵蛋'])assert.ok(button(label),label);
  assert.ok(page().includes('普通培养上限')&&page().includes('性格 · '));
  const more=renderer.root.findAll(n=>n.type==='button'&&n.props['aria-expanded']!==undefined&&text(n).startsWith('通知详情'))[0];
  assert.equal(more.props['aria-expanded'],false);
  await act(()=>more.props.onClick());
  assert.ok(renderer.root.findAll(n=>n.type==='button'&&n.props['aria-expanded']===true&&text(n).startsWith('收起通知')).length);
  assert.ok(button('领取'));
  // 没有性格的灵宠没有「性格」这一组；灵蛋的面板不分组
  await mount(data({items:[pet({id:'lead',stage:'baby',inNest:false})]}));
  assert.ok(pressed('照顾')&&!pressed('性格'));
  await mount(data({items:[],eggs:[pet()],storage:[pet()],nest:'e1'}));
  assert.equal(pane().props['data-part'],undefined);assert.ok(!pressed('照顾'));
  await mount(data({items:[grown],battle:{pets:{},opponents:[],battles:[],unseen:0,sorties:{left:1,cap:5,next:null},limits:{sortieCap:5,sortieEvery:10,fullMinutes:60,challengedPerDay:2,rounds:12},potions:{heal:{name:'回春丹',price:80},revive:{name:'还魂丹',price:300}}}}));
  await showTab('商店');
  const shop=()=>renderer.root.findAll(n=>n.props.className==='pet-shop')[0];
  assert.equal(shop().props['data-cat'],'egg');assert.deepEqual(['灵蛋','喂养','丹药'].map(x=>pressed(x).props['aria-pressed']),[true,false,false]);
  await act(()=>pressed('丹药').props.onClick());
  assert.equal(shop().props['data-cat'],'pill');
  assert.ok(page().includes('回春丹')&&page().includes('随机一只')&&page().includes('化形丹'));
  assert.deepEqual(renderer.root.findAll(n=>n.props.className==='pet-shop-group').map(n=>n.props['data-cat']),['egg','feed','pill']);
  const {readFileSync}=await import('node:fs'),css=readFileSync('app/pet-compact.css','utf8');
  assert.match(css,/\.pet-nav,\.pet-scroll,\.pet-notices,\.pet-notices-list,\.pet-shop-group\{display:contents\}/);
  assert.match(css,/@media \(max-width:600px\) and \(orientation:portrait\) and \(min-height:620px\)/);
  const rules=css.split('@media (max-width:600px)')[1].split(/\r?\n@media/)[0].split(/\r?\n/).slice(1).filter(line=>/^ [^ /}]/.test(line));
  assert.ok(rules.length>60&&rules.every(line=>line.startsWith(' html:not([data-pet-landscape]) ')),'一屏布局的规则都限定在非横屏');
  // iOS 上网站说明排在底栏下面、整页又能往下滑（2026-12-16 用户）：一屏布局里不显示
  assert.ok(rules.some(line=>/body:has\(main\.shell\.app-compact\.club-garden>\.pet-home:not\(\[hidden\]\)\) \.legal-footer\{display:none\}/.test(line)),'一屏里不显示网站说明');
  forms.length=0;
 }
 // The guide is accessible to an empty account and loads only after an explicit click.
 {
  const {readFileSync}=await import('node:fs'),originalFetch=globalThis.fetch;
  const guide=readFileSync('public/guides/pet-beginner-v57.md','utf8');
  let loads=0;const startingRuns=runs.length;
  globalThis.fetch=async url=>{
   assert.equal(url,'/guides/pet-beginner-v57.md');loads++;
   if(loads===1)return new Response('temporarily offline',{status:503});
   return new Response(guide+'\n<iframe src="https://invalid.example"></iframe>\n');
  };
  try{
   await mount(data({canClaim:true}));
   await showTab('图鉴');
   assert.equal(loads,0);assert.ok(button('灵宠新手教程'));
   await act(async()=>{button('灵宠新手教程').props.onClick();await new Promise(r=>setImmediate(r));});
   assert.equal(loads,1);assert.ok(page().includes('教程暂时没载入'));assert.ok(button('返回灵宠园'));
   await act(async()=>button('重新加载教程').props.onClick());
   assert.equal(loads,2);assert.ok(page().includes('先花 10 分钟上手'));
   assert.ok(renderer.root.findAllByType('table').length>0);
   await act(()=>button('下一章').props.onClick());assert.ok(page().includes('第一天与首周'));
   const select=renderer.root.findByType('select');
   const options=select.findAllByType('option');
   await act(()=>select.props.onChange({target:{value:String(options.length-1)}}));assert.ok(page().includes('常见问题'));
   assert.equal(renderer.root.findAllByType('iframe').some(n=>n.props.src==='https://invalid.example'),false,'Markdown HTML is text, never an iframe');
   assert.equal(runs.length,startingRuns,'reading may not create game writes');
   await act(()=>button('返回灵宠园').props.onClick());assert.equal(shownTab(),'图鉴');
   await act(async()=>button('灵宠新手教程').props.onClick());assert.equal(loads,2,'already loaded content is reused');
   assert.ok(page().includes('先花 10 分钟上手'));
  }finally{globalThis.fetch=originalFetch}
 }
 // No pet yet: the free egg names the draw pool, and claiming sends no payload of its own.
 await mount(data({canClaim:true}));
 assert.ok(page().includes('孵化巢空着'));assert.ok(page().includes('从青羽灵雀、焰尾灵狸、沧澜灵鲤、紫电灵貂、岩甲灵鲮里随机'));
 assert.equal(renderer.root.findAllByType('iframe')[0].props.src,'/lingchong/stage.html');
 await act(async()=>{button('领取').props.onClick()});
 assert.deepEqual(runs.at(-1),['petClaim',{}]);
 // An egg in the nest shows its progress; one waiting in the ring can be put in when the nest is free.
 // 全家福: with two or more pets at home they are all on one platform first; one away in 羁押 is not there
 await mount(data({items:[pet(),pet({id:'b2',kind:'qing',name:'青青',stage:'baby',inNest:false}),pet({id:'b3',kind:'water',stage:'adult',inNest:false,away:{byId:'C'}})],nest:'e1'}));
 assert.equal(renderer.root.findAllByType('iframe')[0].props.src,'/lingchong/garden.html');assert.ok(button('全家福 · 2'));
 await act(()=>button('单只互动').props.onClick());
 assert.equal(renderer.root.findAllByType('iframe')[0].props.src,'/lingchong/stage.html','the single stage to feed and play');
 await act(()=>button('全家福').props.onClick());
 assert.equal(renderer.root.findAllByType('iframe')[0].props.src,'/lingchong/garden.html');
 // an egg ready to hatch (2026-12-11 bug: it stayed at 100% in 全家福, which never confirms 破壳): the single stage plays it
 await mount(data({items:[pet({hatch:6,canHatch:true}),pet({id:'b2',kind:'qing',name:'青青',stage:'baby',inNest:false})],nest:'e1'}));
 assert.equal(renderer.root.findAllByType('iframe')[0].props.src,'/lingchong/stage.html','破壳 needs the single stage');
 await mount(data({items:[pet()],nest:'e1'}));
 assert.ok(page().includes('焰尾灵狸灵蛋'));assert.ok(page().includes('2.5/6 · 42%'));assert.ok(page().includes('每满一天孵化进度加 1，满 6 破壳；打球不再影响孵蛋。'));
 // 催灵火: the egg in the nest hatches at once for coins.
 await act(()=>button('烧催灵火').props.onClick());
 assert.equal(forms.at(-1).action,'petQuicken');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{petId:'e1',expectedPrice:200});
 assert.ok(forms.at(-1).description.includes('马上破壳'));
 await mount(data({items:[pet()],nest:'e1'},100));
 assert.equal(button('灵兽币不够').props.disabled,true);
 await mount(data({items:[pet({inNest:false})]}));
 assert.ok(!button('烧催灵火'),'only the egg in the nest');
 // 回春丹 and 还魂丹 can be bought ahead and kept.
 if(renderer)await act(()=>renderer.unmount());
 const potions={heal:{name:'回春丹',price:80},revive:{name:'还魂丹',price:300}};
 await act(()=>{renderer=create(React.createElement(PotionCards,{data:{treasureShop:{balance:0,petBalance:100,pets:{battle:{potions,potionsHeld:{heal:3,revive:0},potionHoldLimit:20}}}},open,busy:false}))});
 assert.ok(page().includes('回春丹'));assert.ok(page().includes('持有 3 颗'));
 await act(()=>button('买下').props.onClick());
 assert.equal(forms.at(-1).action,'petPotionBuy');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{kind:'heal',expectedPrice:80});
 assert.equal(buttons()[1].props.disabled,true,'还魂丹 costs more than the purse');
 // 时效丹存量和生效时间分开显示。
 await act(()=>renderer.unmount());
 const buffs={regen:{name:'回元丹',price:20,mult:2},raid:{name:'伏魔丹',price:30,mult:2}};
 await act(()=>{renderer=create(React.createElement(BuffCards,{data:{treasureShop:{petBalance:32,pets:{battle:{buffs,buffsHeld:{raid:1,regen:0},potionHoldLimit:20}}}},open,busy:false}))});
 await act(()=>button('服用伏魔丹').props.onClick());
 assert.equal(forms.at(-1).action,'petBuff');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{kind:'raid',useHeld:true});
 await act(()=>button('买来存着回元丹').props.onClick());
 assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{kind:'regen',expectedPrice:20,store:true});
 await act(()=>button('服用回元丹').props.onClick());
 assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{kind:'regen',expectedPrice:20});
 // 灵果 are bought by the handful, as many as the purse and the room allow
 await act(()=>renderer.unmount());
 const fruitData=(balance,held=0)=>({treasureShop:{balance:0,petBalance:balance,pets:{fruit:{name:'灵果',price:10,held,holdLimit:50,free:3}}}});
 await act(()=>{renderer=create(React.createElement(FruitCard,{data:fruitData(35,2),open,busy:false}))});
 assert.ok(page().includes('每天免费 3 个'));assert.ok(page().includes('存着 2 个'));
 await act(()=>button('买灵果').props.onClick());
 assert.equal(forms.at(-1).action,'petFruitBuy');assert.deepEqual(forms.at(-1).values,{quantity:3,expectedPrice:10});assert.equal(forms.at(-1).fields[0].max,3);
 assert.deepEqual(forms.at(-1).convert({quantity:'2',expectedPrice:10}),{quantity:2,expectedPrice:10});
 await act(()=>renderer.unmount());await act(()=>{renderer=create(React.createElement(FruitCard,{data:fruitData(5),open,busy:false}))});
 assert.equal(button('灵兽币不够').props.disabled,true);
 await act(()=>renderer.unmount());await act(()=>{renderer=create(React.createElement(FruitCard,{data:fruitData(500,50),open,busy:false}))});
 assert.equal(button('最多存 50 个').props.disabled,true);
 // 蟠桃: bought by the handful too; fed from the pet panel, as many as chosen, like 灵果
 await act(()=>renderer.unmount());
 await act(()=>{renderer=create(React.createElement(PeachCard,{data:{treasureShop:{balance:0,petBalance:350,pets:{peach:{name:'蟠桃',price:100,held:1,holdLimit:50,gain:60}}}},open,busy:false}))});
 assert.ok(page().includes('每个亲密 +60'));await act(()=>button('买蟠桃').props.onClick());
 assert.equal(forms.at(-1).action,'petPeachBuy');assert.equal(forms.at(-1).fields[0].max,3);assert.deepEqual(forms.at(-1).convert({quantity:'2',expectedPrice:100}),{quantity:2,expectedPrice:100});
 await mount(data({items:[pet({stage:'baby',inNest:false,care:{...care,fruit:1}})],fruit:{name:'灵果',price:10,held:4,holdLimit:50,free:3},peach:{name:'蟠桃',price:100,held:2,holdLimit:50,gain:60}}));
 await act(()=>button('喂灵果 · 选几个（可喂 6 个）').props.onClick());
 assert.equal(forms.at(-1).action,'petCare');assert.equal(forms.at(-1).values.quantity,2,'the free ones left by default');assert.equal(forms.at(-1).fields[0].max,6);
 assert.deepEqual(forms.at(-1).convert({petId:'e1',quantity:5}),{petId:'e1',fruit:5});
 await act(()=>button('喂蟠桃 · 选几个（最多 2 个）').props.onClick());
 assert.equal(forms.at(-1).action,'petPeachFeed');assert.deepEqual(forms.at(-1).convert({petId:'e1',quantity:2}),{petId:'e1',quantity:2});
 // 同一个背包切换灵宠：今日已用完不删除图标，另一只照常可喂；买入后原位恢复。
 const picked=pet({id:'empty',kind:'zhulong',name:'小烛',stage:'adult',inNest:false,care:{...care,fruit:3}});
 const fresh=pet({id:'ready',kind:'fire',name:'小狸',stage:'baby',inNest:false});
 const stock={name:'灵果',price:10,held:0,holdLimit:50,free:3};
 const fruitTiles=()=>buttons().filter(b=>b.props.className==='pet-tile'&&text(b).startsWith('灵果'));
 const oneFruit=()=>{const found=fruitTiles();assert.equal(found.length,1,'灵果应保留一个图标');return found[0]};
 await mount(data({items:[picked,fresh],fruit:stock}));
 assert.equal(oneFruit().props.disabled,true);assert.match(text(oneFruit()),/免费已用完/);
 assert.match(oneFruit().props['aria-label'],/暂无库存/);
 await act(()=>button('小狸').props.onClick());assert.equal(oneFruit().props.disabled,false);
 await act(()=>oneFruit().props.onClick());assert.deepEqual(forms.at(-1).values,{petId:'ready',quantity:3});
 await act(()=>button('小烛').props.onClick());assert.equal(oneFruit().props.disabled,true);
 const updatePets=pets=>act(()=>renderer.update(React.createElement(PetHome,{data:data(pets),open,run})));
 await updatePets({items:[picked,fresh],fruit:{...stock,held:2}});
 assert.match(text(oneFruit()),/可喂 2/);assert.equal(oneFruit().props.disabled,false);
 await act(()=>oneFruit().props.onClick());assert.deepEqual(forms.at(-1).values,{petId:'empty',quantity:1});assert.equal(forms.at(-1).fields[0].max,2);
 await updatePets({items:[{...picked,care}],fruit:stock});assert.match(text(oneFruit()),/可喂 3/);
 await updatePets({items:[{...picked,away:{byId:'other'}}],fruit:stock});assert.equal(fruitTiles().length,0);
 await updatePets({eggs:[pet()],storage:[pet()],nest:'e1',fruit:stock});await showTab('仓库');assert.equal(fruitTiles().length,0);
 // 性格: shown with what it does; 洗心丹 draws another one for 灵兽币 after a confirmation that lists the odds
 await mount(data({items:[pet({stage:'adult',inNest:false,nature:'brave'})],natureItem:{name:'洗心丹',price:100}}));
 assert.ok(page().includes('性格 · 勇猛'));assert.ok(page().includes('攻击 +5%，防御 −6%'));
 // 性格一览（2026-12-14）：8 种性格、破壳几率，和不含现在这个的洗心丹几率（勇猛 14%：天纵 6/86 ≈ 7%）。
 assert.match(page(),/性格一览 · 每个性格的几率.*破壳几率.*洗心丹几率/);
 assert.match(page(),/勇猛普通攻击 \+5%，防御 −6%14%现在的/);assert.match(page(),/天纵传说攻击 \+6%，防御 \+6%，速度 \+6%6%7%/);
 await act(()=>button('洗心丹 · 换性格 · 100 灵兽币').props.onClick());
 assert.equal(forms.at(-1).action,'petNature');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{petId:'e1',expectedPrice:100});
 assert.ok(forms.at(-1).description.includes('不会和现在的「勇猛」一样')&&forms.at(-1).description.includes('天纵（传说）'));
 await mount(data({items:[pet({stage:'adult',inNest:false,nature:'genius'})],natureItem:{name:'洗心丹',price:100}},50));
 assert.equal(button('灵兽币不够').props.disabled,true);
 assert.match(page(),/速度 11\.130/);assert.ok(page().includes('先手规则')&&page().includes('等级不加速'));
 // 催灵火 from a 宗门赏赐 are burnt free, before any are bought.
 await mount(data({items:[pet()],nest:'e1',quicken:{name:'催灵火',price:200,held:2}}));
 await act(()=>button('宗门赏赐，还有 2 把').props.onClick());
 assert.equal(forms.at(-1).action,'petQuicken');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{petId:'e1',useHeld:true});
 assert.ok(!button('200 灵兽币'),'no buying while some are held');
 await mount(data({items:[pet({inNest:false})],quicken:{name:'催灵火',price:200,held:2}}));
 assert.ok(page().includes('你有 2 把宗门赏赐的催灵火'));
 // 移出孵化巢 (宗主 2026-12-12): even the only egg can come back out of the nest
 await mount(data({items:[pet()],nest:'e1'}));
 await act(()=>button('移出孵化巢').props.onClick());
 assert.equal(forms.at(-1).action,'petNestOut');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{petId:'e1'});assert.ok(forms.at(-1).description.includes('可以喂给'));
 await mount(data({items:[pet({inNest:false})]}));
 await act(()=>button('放入孵化巢').props.onClick());
 assert.equal(forms.at(-1).action,'petNest');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{petId:'e1'});
 await mount(data({items:[pet({id:'e2',inNest:true}),pet({inNest:false})],nest:'e2'}));
 // 储物戒并进「灵宠」标签 (2026-12-13): the eggs and pets in a row above the pet panel
 assert.ok(page().includes('灵宠背包 2/6'));assert.ok(button('孵化巢中'));
 await act(()=>button('焰尾灵狸灵蛋已孵 2.5/6').props.onClick());
 assert.equal(shownTab(),'背包','picking a pet in the ring shows it');
 // 换蛋: the egg in the nest goes back to the ring with its progress
 assert.equal(button('换进孵化巢').props.disabled,false);
 assert.ok(!button('移出孵化巢'),'not for an egg already out');
 await act(()=>button('换进孵化巢').props.onClick());
 assert.equal(forms.at(-1).title,'换蛋');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{petId:'e1'});assert.ok(forms.at(-1).description.includes('保留已有的 2.5 点孵化进度'),forms.at(-1).description);
 assert.ok(page().includes('在仓库里等着，已有 2.5 点孵化进度'));
 // A baby ready to grow is confirmed by the server once, without a click.
 runs.length=0;
 await mount(data({items:[pet({stage:'baby',carried:true,games:30,level:3,affinity:130,nextAffinity:225,canGrow:true})]}));
 assert.deepEqual(runs,[['petGrow',{petId:'e1'}]]);
 assert.ok(page().includes('亲密 Lv.3 · 130/225 点'),'how far to the next level');
 // 「增益」 now only says the 打球 buffs ended on 2026-12-18 and that what was earned is kept.
 assert.ok(!page().includes('多得 1 羽币'),'folded at first');
 await act(()=>info('增益').props.onClick());assert.equal(info('增益').props['aria-expanded'],true);
 assert.ok(page().includes('2026-12-18 起停用'));assert.ok(page().includes('携带灵宠不再多得陪伴羽币，天赋「燃心」不再生效'));assert.ok(page().includes('不会扣回'));assert.ok(!page().includes('多得 1 羽币')&&!page().includes('道缘各加 1'),'打球的加成不再许诺');assert.ok(page().includes('✓ 陪伴进度满 30，携带它每满一天加 2（30/30）'));
 // one of 技能 / 增益 / 说明 at a time
 await act(()=>info('说明').props.onClick());
 assert.ok(!page().includes('多得 1 羽币'));assert.ok(page().includes('长按抚摸、喂灵果、抛羽毛球都会加亲密度'));
 assert.ok(page().includes('长按舞台空白处'));
 await act(()=>info('说明').props.onClick());assert.ok(!page().includes('抛羽毛球都会加亲密度'),'and tapping again folds it');
 assert.ok(!page().includes('长按舞台空白处'),'操作说明只在展开时出现');
 // 攻击、防御、气血 and what the next stage adds; the 破境丹 takes it there at once for 750 灵兽币, conditions aside.
 const breakItem={name:'破境丹',price:750},stats={atk:130,def:80,hp:58},nextStats={atk:210,def:100,hp:97};
 await mount(data({items:[pet({stage:'baby',stats,nextStats})],breakItem},800));
 assert.ok(page().includes('攻击 130'));assert.ok(page().includes('破境 +80'));assert.ok(page().includes('气血 58'));assert.ok(page().includes('亲密每升一级三项都 +2%'));
 await act(()=>button('破境丹 · 直接成年').props.onClick());
 assert.equal(forms.at(-1).action,'petBreak');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{petId:'e1',expectedPrice:750});
 assert.ok(forms.at(-1).description.includes('攻击 130→210'));assert.ok(forms.at(-1).description.includes('不看陪伴进度和亲密'));
 await mount(data({items:[pet({stage:'adult',stats,nextStats})],breakItem},700));
 assert.equal(button('破境丹 · 直接化形').props.disabled,true,'700 灵兽币 is not enough');
 // 同种灵蛋当破境丹用 (宗主 2026-12-13): a 焰团 egg for the 焰团; another kind's, a gift and the one in the nest do not count
 await mount(data({items:[pet({stage:'adult',stats,nextStats}),pet({id:'g1',stage:'egg',inNest:false,hatch:1.5}),pet({id:'g2',stage:'egg',inNest:false}),pet({id:'w1',kind:'water',stage:'egg',inNest:false}),pet({id:'gf',stage:'egg',inNest:false,source:'gift'}),pet({id:'n1',stage:'egg',inNest:true})],breakItem},0));
 // every hatched pet's 攻击、防御、气血 also shows in the 储物戒 row once laid out in full, not only for the one on the stage
 assert.ok(!page().includes('攻击 130 · 防御 80 · 气血 58'));await act(()=>button('展开全部').props.onClick());assert.ok(page().includes('攻击 130 · 防御 80 · 气血 58'));
 await act(()=>button('同种灵蛋破境 · 直接化形 · 有 2 颗').props.onClick());
 {const f=forms.at(-1);assert.equal(f.action,'petBreak');assert.deepEqual(f.convert(f.values),{petId:'e1',eggId:'g1'});assert.deepEqual(f.fields[0].options.map(o=>o[0]),['g1','g2']);
  assert.match(f.description,/代替破境丹/);assert.match(f.description,/也不用化形丹/)}
 // 喂同种灵宠: the duplicates the server allows, one picked in the form
 assert.ok(!buttons().some(b=>text(b).includes('亲密（可喂')),'no duplicates, no button');
 // 没有能喂的蛋（宗主 2026-12-15）：按钮不消失，变灰写原因
 await mount(data({items:[pet({kind:'duck',stage:'baby',stats,foods:[],level:11}),pet({id:'q1',kind:'qing',stage:'egg',inNest:false}),pet({id:'k1',kind:'kun',stage:'egg',inNest:false})]},0));
 {const b=button('喂灵蛋 · 灵蛋只能喂给同属性的灵宠');assert.equal(b.props.disabled,true);assert.match(b.props['aria-label'],/青羽灵雀（风）、北冥鲲鹏（风）/);assert.ok(text(b).includes('无水属性蛋'))}
 await mount(data({items:[pet({stage:'baby',stats,foods:['e2'],affinity:60,level:2,nextAffinity:125}),pet({id:'e2',stage:'egg'})]},0));
 assert.ok(page().includes('亲密 Lv.2 · 60/125 点'));
 await act(()=>button('喂灵蛋 · +600 亲密（可喂 1 只）').props.onClick());
 assert.equal(forms.at(-1).action,'petFeed');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{petId:'e1',foodId:'e2'});
 // 选灵宠好看一点 (宗主 2026-12-12): each choice a card with the pet's picture (an egg in its shell colour) and name
 {let card;await act(()=>{card=create(forms.at(-1).fields[0].optionView('e2'))});assert.ok(card.root.findByProps({className:'pet-option-egg'}));assert.ok(text(card.toJSON()).includes('焰尾灵狸灵蛋'),text(card.toJSON()))}
 assert.ok(forms.at(-1).description.includes('从 Lv.2 升到 Lv.7'),'an egg of the same kind: 60 + 600 = 660');
 // 同种灵蛋亲密翻倍 (宗主 2026-12-13): a 焰团 egg for a 焰团 gives 600 and is listed first; another 火 kind's egg still 300
 await mount(data({items:[pet({stage:'baby',stats,foods:['e2','e3'],affinity:60,level:2,nextAffinity:125}),pet({id:'e2',kind:'phoenix',stage:'egg'}),pet({id:'e3',stage:'egg'})]},0));
 await act(()=>button('喂灵蛋 · +300～600 亲密（可喂 2 只）').props.onClick());
 assert.equal(forms.at(-1).values.foodId,'e3','the same kind first');assert.match(forms.at(-1).description,/翻倍，加 600/);assert.match(forms.at(-1).fields[0].options[0][1],/同种，\+600/);
 // 卖蛋: an egg not from the owner
 await mount(data({items:[pet({stage:'egg',source:'shop',inNest:true,sellPrice:50}),pet({id:'g1',stage:'egg',source:'gift',inNest:false})]},0));
 await act(()=>button('卖掉 · 得 50 灵兽币').props.onClick());assert.ok(forms.at(-1).description.includes('买价的一半'));
 assert.equal(forms.at(-1).action,'petEggSell');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{petId:'e1'});assert.ok(forms.at(-1).description.includes('孵化进度会一起没了'));
 // 常驻山海灵蛋：领取给服务端的种类是蛋池，不可选结果；图鉴显示实际概率。
 await mount(data({shanhaiEgg:{price:200,odds:[{kind:'qinglong',chance:.09},{kind:'baize',chance:.02}]}}));
 await showTab('商店');
 {const card=renderer.root.findAll(x=>x.type==='div'&&String(x.props.className).includes('egg-buy')).find(x=>text(x).includes('山海灵蛋'));
  assert.ok(card&&text(card).includes('200 灵兽币'));
  await act(()=>card.findByType('button').props.onClick());const f=forms.at(-1);
  assert.deepEqual(f.convert(f.values),{egg:'shanhai',expectedPrice:200});assert.match(f.description,/沧渊青龙 9%.*昆仑白泽 2%/);
 }
 await showTab('图鉴');assert.match(page(),/山海灵蛋 9%/);assert.match(page(),/山海灵蛋 2%/);
 await act(()=>button('山海试用').props.onClick());assert.match(page(),/商店的山海灵蛋获得/);
 // 生肖的定价、币种、真实池概率和购买参数，其他卡并存。
 const zodiacStock={price:200,odds:[{kind:'lanternmouse',chance:.10},{kind:'wakingtiger',chance:.06},{kind:'emberhorse',chance:.06}]};
 await mount(data({zodiacEgg:zodiacStock,shanhaiEgg:{price:200,odds:[{kind:'baize',chance:.02}]}},200));
 await showTab('商店');
 {const cards=renderer.root.findAll(x=>x.type==='div'&&String(x.props.className).includes('egg-buy'));
  const card=cards.find(x=>text(x).includes('生肖灵蛋'));
  assert.ok(card&&text(card).includes('200 灵兽币'));assert.ok(cards.some(x=>text(x).includes('山海灵蛋')));
  await act(()=>card.findByType('button').props.onClick());const f=forms.at(-1);
  assert.equal(f.action,'petEggBuy');assert.deepEqual(f.convert(f.values),{egg:'zodiac',expectedPrice:200});
  assert.match(f.description,/衔灯鼠 10%.*醒山虎 6%/);assert.doesNotMatch(f.description,/星座|星盘/);
 }
 await showTab('图鉴');assert.match(page(),/生肖灵蛋 10%/);assert.match(page(),/生肖灵蛋 6%/);
 {
  const horse=button('预览流焰马形态');
  assert.deepEqual(horse.findAllByType('img').map(o=>o.props.src),['baby','adult','ascend'].map(s=>'/lingchong/icons/emberhorse-'+s+'.webp?v=20261216fire1'));
  await act(()=>horse.props.onClick());
  const frame=renderer.root.findByType('iframe');
  assert.equal(frame.props.src,'/lingchong/stage.html?book=1&zodiac=20261216z1&horse=20261216fire1');
  for(const [i,name] of ['试蹄','扬蹄','焰踏'].entries()){
   const labels=renderer.root.findAllByType('input').filter(t=>t.props.type==='radio');
   if(i)await act(()=>labels[i].props.onChange());
   assert.ok(button(name).props.disabled);assert.ok(!page().includes('成年与幼崽同源'));
  }
  await act(()=>button('关闭形态预览').props.onClick());
 }
 await mount(data({zodiacEgg:zodiacStock},199));await showTab('商店');
 {const card=renderer.root.findAll(x=>x.type==='div'&&String(x.props.className).includes('egg-buy')).find(x=>text(x).includes('生肖灵蛋'));
  assert.ok(card.findByType('button').props.disabled);assert.match(text(card),/灵兽币不够/);
 }
 // 图鉴: only the kinds an egg can give, how to get each, and how many of it one has; gift-only kinds are left out
 await mount(data({items:[pet({source:'shop'}),pet({id:'e2',source:'shop'}),pet({id:'g1',kind:'axolotl',name:'小樱',source:'gift'})],eggOdds:[{kind:'qing',chance:0.8},{kind:'fire',chance:0.1},{kind:'dragon',chance:0.1}],pokeEgg:{price:100,odds:[{kind:'arceus',chance:0.01},{kind:'pikachu',chance:0.99}]}},0));
 await showTab('图鉴');
 assert.ok(page().includes('灵蛋里抽得到的共 5 种')&&page().includes('你已有 1 种'),'the gift-only axolotl is not counted');assert.ok(page().includes('焰尾灵狸R已有 2 只'),'稀有度角标跟在名字后面');
 assert.ok(page().includes('稀有度 R、SR、SSR、SP 只代表获取难度，不代表强度。'),'稀有度声明');assert.ok(!/常见 ·|珍稀 ·/.test(page()),'旧的常见、珍稀、稀有分级换成了四级稀有度');assert.ok(page().includes('阿尔宙斯'));
 assert.ok(page().includes('首领战奖励 4 种')&&page().includes('昆仑白泽')&&page().includes('霜月白狼'),'the four boss-raid pets are listed as raid rewards');
 const cards=renderer.root.findAll(x=>x.props.className?.startsWith?.('pet-card pet-book-row')).map(text).join('');
 assert.ok(!cards.includes('玄曜九尾'));
 assert.ok(cards.includes('焰尾灵狸'));assert.ok(cards.includes('基础速度 10.500')&&cards.includes('基础速度 11.500'));
 assert.ok(!page().includes('斗法品级'),'品级 withdrawn (2026-12-13): no grade guide or badges');
 assert.ok(!cards.includes('珍珠灵猫')&&!cards.includes('潮铃水豚')&&!cards.includes('樱冠六角')&&!cards.includes('密探灵鸭')&&!cards.includes('皮皮')&&!cards.includes('星穗灵鹿')&&!cards.includes('忘忧朏朏'),'赠予限定灵宠不列入蛋池');
 assert.ok(page().includes('免费领取 · 灵蛋 80%'),'the odds from the shop');assert.ok(page().includes('宝可梦灵蛋 1%'));assert.ok(page().includes('斗法 +18%'));
 // 没持有、没长到的形态也可以看，各分册共用一个按需加载的只读舞台。
 const calls=[forms.length,runs.length],stages=()=>renderer.root.findAllByType('iframe');
 assert.equal(stages().length,0,'浏览图鉴时不再绘制原舞台');
 const press=async t=>act(()=>button(t).props.onClick());
 await press('预览青羽灵雀形态');
 assert.equal(stages().length,1);const stage=stages()[0];assert.equal(stage.props.src,'/lingchong/stage.html?book=1');
 const radios=()=>renderer.root.findAllByType('input').filter(i=>i.props.type==='radio');
 assert.deepEqual(radios().map(i=>i.props.value),['baby','adult','ascend']);
 for(const [index,name] of ['幼崽','成年','化形'].entries()){
  if(index)await act(()=>radios()[index].props.onChange());
  assert.equal(stages()[0],stage);assert.ok(radios()[index].props.checked&&stage.props.title.includes(name));
  const current=renderer.root.findAll(x=>x.type==='tr'&&x.props['aria-current']);assert.equal(current.length,1);assert.ok(text(current[0]).startsWith(name),'选中的阶段在数值表里高亮');
 }
 // 各阶段数值：三个阶段一起列，默认按普通培养上限 Lv.25，可切到 Lv.1 和 Lv.100。
 const statRows=()=>renderer.root.findAll(x=>x.type==='tbody')[0].findAll(x=>x.type==='tr').map(text);
 assert.equal(statRows().length,3);assert.ok(page().includes('Lv.25 · 不计性格'));
 const at25=statRows();await press('Lv.1');assert.ok(page().includes('Lv.1 · 不计性格'));assert.notDeepEqual(statRows(),at25,'等级不同数值不同');
 await press('Lv.100');assert.ok(page().includes('Lv.100 · 不计性格'));
 await press('关闭形态预览');assert.equal(stages().length,0);
 await press('预览阿尔宙斯形态');assert.ok(page().includes('三个阶段保留同一原形'));await press('关闭形态预览');
 await press('限定预览');assert.ok(page().includes('不计入收藏')&&button('预览蚀日帝江形态')&&button('预览绯月九尾形态'));
 const roselion=button('预览粉晶天狮兽形态'),blueLion=button('预览晶甲天狮兽形态');
 assert.ok(roselion&&blueLion&&text(roselion).includes('土雷 · 宗主赠送灵蛋'));
 assert.deepEqual(roselion.findAllByType('img').map(x=>x.props.src),['baby','adult','ascend'].map(s=>'/lingchong/icons/roselion-'+s+'.webp'));
 await press('预览粉晶天狮兽形态');
 assert.equal(stages()[0].props.src,'/lingchong/stage.html?book=1&roselion=20261216rose1');
 assert.match(page(),/限定灵宠 · 宗主赠送灵蛋/);
 await act(()=>radios()[2].props.onChange());
 assert.ok(stages()[0].props.title.includes('粉晶天狮兽 · 化形造型')&&button('展翼').props.disabled);
 await press('关闭形态预览');
 for(const [kind,name,actions] of [['jinwu','金乌',['振翅','理羽','唤日']],['jiuying','九婴',['探首','水火相和','摆尾']]]){
  const label='预览'+name+'形态';
  assert.deepEqual(button(label).findAllByType('img').map(x=>x.props.src),['baby','adult','ascend'].map(s=>'/lingchong/icons/'+kind+'-'+s+'-regalia1.webp'));
  await press(label);
  assert.equal(stages()[0].props.src,'/lingchong/stage.html?book=1&regalia=20261216sun1');
  for(const key of actions)assert.ok(button(key).props.disabled);
  await press('关闭形态预览');
 }
 const chaoling=button('预览潮铃水豚形态');
 assert.equal(buttons().filter(b=>b.props['aria-label']==='预览潮铃水豚形态').length,1);
 assert.ok(chaoling&&text(chaoling).includes('水 · 宗主赠送灵蛋')&&text(chaoling).includes('基础速度 9.800'));
 assert.deepEqual(chaoling.findAllByType('img').map(x=>x.props.src),['baby','adult','ascend'].map(s=>'/lingchong/icons/chaoling-'+s+'-plush1.webp'));
 await press('预览潮铃水豚形态');
 assert.equal(stages().length,1);const chaolingStage=stages()[0];
 assert.equal(chaolingStage.props.src,'/lingchong/stage.html?book=1&chaoling=20261215hug1');
 assert.match(page(),/限定灵宠 · 宗主赠送灵蛋/);
 for(const label of ['走几步','探头','抖抖水','抱紧爱心','挥挥爪','打个盹'])assert.ok(button(label).props.disabled,'模型未显示前不触发动作');
 for(const [index,name] of ['幼崽','成年','化形'].entries()){
  if(index)await act(()=>radios()[index].props.onChange());
  assert.equal(stages()[0],chaolingStage);assert.ok(radios()[index].props.checked&&chaolingStage.props.title.includes(name));
  assert.ok(!radios()[index].props.disabled&&!page().includes('暂未开放'));
 }
 await press('关闭形态预览');assert.equal(stages().length,0);
 assert.ok(text(button('预览忘忧朏朏形态')).includes('水风 · 仅宗主赠予'));
 await press('预览忘忧朏朏形态');
 assert.match(page(),/限定灵宠 · 仅宗主赠予/);
 assert.equal(stages()[0].props.src,'/lingchong/stage.html?book=1&pet=feifei');
 for(const label of ['漫步','奔跑','跳跃','爬行','坐下','起身'])assert.ok(button(label).props.disabled);
 await press('关闭形态预览');
 const deer=button('预览星穗灵鹿形态');
 assert.ok(deer&&text(deer).includes('土 · 宗主赠送灵蛋'));
 assert.ok(!page().replaceAll('宗主赠送灵蛋','').replaceAll('宝阁异兽灵蛋','').includes('灵蛋')&&!button('预览阿尔宙斯形态'));
 assert.ok(text(button('预览雷泽夔牛形态')).includes('雷 · 宝阁异兽灵蛋'),'五只新灵宠写从异兽灵蛋得到');
 await press('预览星穗灵鹿形态');
 assert.match(page(),/限定灵宠 · 宗主赠送灵蛋/);
 assert.equal(stages().length,1);assert.equal(stages()[0].props.src,'/lingchong/stage.html?book=1');
 await press('关闭形态预览');
 await press('预览绯月九尾形态');await press('关闭形态预览');
 const pearlcat=button('预览珍珠灵猫形态');
 assert.ok(pearlcat&&text(pearlcat).includes('水 · 宗主赠送灵蛋'));
 await press('预览珍珠灵猫形态');assert.match(stages()[0].props.src,/stage\.html\?book=1&pearlcat=/);
 assert.match(page(),/化形解锁珠影回爪/);
 for(const i of [0,1,2]){
  if(i)await act(()=>radios()[i].props.onChange());
  assert.ok(radios()[i].props.checked&&button('抬爪').props.disabled&&button('轻步').props.disabled);
  assert.ok(button('看脸饰').props.disabled);
  assert.match(page(),/双珠戏浪两段各 ×0\.75/);
  assert.equal(page().includes('抱珠护身直击减伤 35%'),i>=1);
  assert.equal(page().includes('碎月潮 ×1.55，半血及以下 ×1.90'),i===2);
  assert.equal(page().includes('另开逆潮珠和醒珠'),i===2);
 }
 await press('关闭形态预览');
 const darkfox=button('预览玄曜九尾形态');
 assert.ok(darkfox&&text(darkfox).includes('火 · 宗主赠送灵蛋'));
 await press('预览玄曜九尾形态');
 assert.ok(!button('看脸饰')&&!button('看全身'));
 assert.match(stages()[0].props.src,/stage\.html\?book=1&darkfox=/);
 for(const [index,name] of ['摇尾','舒尾','展尾'].entries()){
  if(index)await act(()=>radios()[index].props.onChange());
  assert.ok(radios()[index].props.checked&&button(name).props.disabled&&button('踏花').props.disabled);
 }
 assert.match(page(),/仅宗主可赠予灵蛋。可在演武场试用/);await press('关闭形态预览');
 await press('山海试用');assert.equal(buttons().filter(b=>b.props['aria-haspopup']==='dialog'&&b.props['aria-label']?.startsWith('预览')).length,8);
 assert.ok(page().includes('不能获取')&&!page().includes('灵蛋'));
 await press('预览沧渊青龙形态');assert.equal(stages().length,1);assert.equal(stages()[0].props.src,'/lingchong/stage.html?book=1&trial=qinglong');
 await press('关闭形态预览');await press('收藏图鉴');assert.equal(stages().length,0);assert.ok(page().includes('你已有 1 种'));
 assert.deepEqual([forms.length,runs.length],calls,'预览不触发业务操作');
 await showTab('背包');assert.equal(stages().length,1,'回到背包恢复原舞台');
 // 如刚点了自己灵宠就打开图鉴，原舞台还有尚未批量提交的照顾，只交接一次。
 const pending=[{petId:'e1',tap:1,stroke:0,fruit:0,catch:0}];
 await mount(data({items:[pet({stage:'baby',stats})]}),{createNodeMock:n=>n.type==='iframe'&&n.props.src==='/lingchong/stage.html'
  ?{contentDocument:{},contentWindow:{lcTakeCare:()=>pending.shift()}}:null});
 await showTab('图鉴');assert.deepEqual(runs.slice(calls[1]),[['petCare',{petId:'e1',tap:1}]]);
 await press('预览青羽灵雀形态');await press('关闭形态预览');await showTab('背包');await showTab('图鉴');
 assert.equal(runs.length,calls[1]+1,'只提交已有的照顾，不把预览当成一次互动');
 await mount(data({items:[pet({stage:'baby',stats})]},0));
 // 隐藏: only for the owner of the club and 副宗主
 assert.ok(!button('对别人隐藏'),'members cannot hide');
 await mount(data({items:[pet({stage:'baby',stats}),pet({id:'e2',stage:'adult',hidden:true})],canHide:true},0));
 await act(()=>button('对别人隐藏').props.onClick());
 assert.equal(forms.at(-1).action,'petHide');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{petId:'e1',hidden:true});assert.ok(forms.at(-1).description.includes('不能被挑战'));
 assert.ok(page().includes('已隐藏'),'the 储物戒 row marks the hidden one');
 // one kept from 宗门赏赐 is taken free
 await mount(data({items:[pet({stage:'baby',stats,nextStats})],breakItem,breaks:2},0));
 await act(()=>button('储物戒里有 2 颗').props.onClick());
 assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{petId:'e1',useHeld:true});assert.ok(forms.at(-1).description.includes('还有 2 颗'));
 await mount(data({items:[pet({stage:'ascend',stats})],breakItem},9000));
 assert.ok(!button('破境丹'),'nothing past 化形');assert.ok(!page().includes('破境 +'));
 // An adult: 化形 needs the pill as well; carrying and renaming go through confirmations with strict payloads.
 await mount(data({items:[pet({stage:'adult',games:150,level:8,canAscend:true})],pills:0},400));
 assert.equal(button('服下化形丹').props.disabled,true,'no pill, no 化形');
 await act(()=>button('携带它').props.onClick());
 assert.equal(forms.at(-1).action,'petCarry');assert.ok(forms.at(-1).description.includes('携带随时可以换'));
 await act(()=>button('改名字').props.onClick());
 assert.deepEqual(forms.at(-1).convert({petId:'e1',name:' 小火 '}),{petId:'e1',name:'小火'});
 await showTab('商店');
 assert.ok(page().includes('囊中 400 灵兽币'));assert.ok(!button('携带它'),'the pet panel is on its own tab');
 assert.equal(button('灵兽币不够').props.disabled,true,'400 coins cannot buy a 500 pill');
 await mount(data({items:[pet({stage:'adult',games:150,level:8,canAscend:true})],pills:1}));
 await act(()=>button('服下化形丹').props.onClick());
 assert.equal(forms.at(-1).action,'petAscend');assert.ok(forms.at(-1).description.includes('不能变回'));
 assert.ok(!button('携带它').props.disabled,'no limit on changing who is carried');assert.ok(!page().includes('今天已换过携带'));
 assert.ok(!button('买下'),'the shop is folded into its tab');
 await showTab('商店');
 const buys=buttons().filter(b=>text(b).includes('买下'));assert.equal(buys.length,2,'an egg and a pill');
 await act(()=>buys[0].props.onClick());
 assert.equal(forms.at(-1).action,'petEggBuy');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{expectedPrice:300});
 assert.ok(forms.at(-1).description.includes('青羽灵雀 80%')&&forms.at(-1).description.includes('金霆灵龙 20%'),'the odds are shown');
 await act(()=>buys[1].props.onClick());
 assert.equal(forms.at(-1).action,'petPillBuy');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{expectedPrice:500});
 // the 宝可梦灵蛋 beside it
 await mount({...data({items:[]},600),treasureShop:{...data({items:[]},600).treasureShop,pets:{...data({items:[]},600).treasureShop.pets,pokeEgg:{price:100,odds:[{kind:'fairy',chance:0.25},{kind:'pikachu',chance:0.75}]}}}});
 await showTab('商店');
 const poke=buttons().filter(b=>text(b).includes('买下'));assert.equal(poke.length,3,'two eggs and a pill');
 await act(()=>poke[1].props.onClick());
 assert.equal(forms.at(-1).title,'购买宝可梦灵蛋');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{egg:'poke',expectedPrice:100});assert.ok(forms.at(-1).description.includes('皮卡丘 75%'));
 await act(()=>poke[0].props.onClick());assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{expectedPrice:300});
 // 背包与仓库只能双向互换，必须提交两只灵宠的编号。
 const lineup=Array.from({length:6},(_,i)=>pet({id:'slot'+i,stage:'adult',inNest:false,carried:i===0}));
 const waiting=pet({id:'box',name:'九霄',kind:'dragon',inNest:false,stage:'ascend',level:10,health:{hp:32,max:180}});
 await mount(data({items:lineup,storage:[waiting]}));
 assert.ok(page().includes('灵宠背包 6/6'));assert.ok(!page().includes('九霄'));
 assert.ok(!button('存入仓库'));
 await act(()=>button('与仓库互换').props.onClick());
 assert.equal(forms.at(-1).action,'petStorage');
 assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{storeId:'slot0',takeId:'box'});
 await showTab('仓库');assert.ok(page().includes('九霄'));assert.ok(page().includes('1/100'));assert.ok(page().includes('气血 32/180 · 暂停恢复'));
 await act(()=>button('换入背包').props.onClick());
 const swap=forms.at(-1);assert.equal(swap.fields[0].options.length,6);
 assert.deepEqual(swap.convert({...swap.values,storeId:'slot2'}),{takeId:'box',storeId:'slot2'});
 for(const n of [1,5,6]){
  await mount(data({items:lineup.slice(0,n)}));assert.ok(!button('存入仓库'));assert.ok(!button('与仓库互换'));
  await showTab('仓库');assert.ok(page().includes('第 7 只起的灵宠放在这里'));assert.ok(!button('取回背包'));
 }
 await mount(data({items:lineup,storage:Array.from({length:100},(_,i)=>({...waiting,id:'box'+i}))}));
 await act(()=>button('与仓库互换').props.onClick());assert.equal(forms.at(-1).fields[0].options.length,100);
 await showTab('商店');assert.ok(button('仓库已满').props.disabled);
 await mount(data({items:lineup,storage:[waiting],soulReleaseLeft:2}));
 await showTab('仓库');assert.match(page(),/本周可返魂 2\/3 次/);
 await act(()=>button('返魂').props.onClick());
 {const release=forms.at(-1),confirm=release.fields.find(f=>f.key==='confirm');assert.equal(release.action,'petSoulRelease');
  assert.equal(confirm.invalid(false),true);assert.equal(confirm.invalid(true),false);
  assert.deepEqual(release.convert({...release.values,confirm:true}),{petId:waiting.id,confirm:true});
  assert.match(release.description,/永久离开仓库/);}
 for(const [kind,amount] of [['qing',50],['dragon',100],['feilian',150],['kui',150]]){
  await mount(data({items:lineup,storage:[{...waiting,kind}],soulReleaseLeft:2}));
  await showTab('仓库');await act(()=>button('返魂').props.onClick());
  assert.ok(forms.at(-1).description.includes('返还 '+amount+' 灵兽币'),kind);
 }
 // 灵蛋只放仓库、在仓库孵化 (宗主 2026-12-13): an egg card opens its nest controls under the warehouse; it cannot be swapped into the bag
 {const nestEgg=pet({id:'n1',inNest:true,hatch:3}),spare=pet({id:'s1',kind:'water',inNest:false,hatch:0,sellPrice:25,source:'shop'});
  await mount(data({items:lineup.slice(0,3),eggs:[nestEgg,spare],storage:[nestEgg,spare],nest:'n1'}));
  assert.ok(page().includes('灵宠背包 3/6'));assert.ok(!button('与仓库互换'),'no hatched pet in the warehouse to swap in');
  await showTab('仓库');assert.ok(page().includes('孵化中 · 3/6'));assert.ok(!button('换入背包'),'eggs stay in the warehouse');
  await act(()=>button('孵化与详情').props.onClick());
  assert.ok(page().includes('还没放进孵化巢'));assert.ok(button('换进孵化巢'));assert.ok(button('卖掉 · 得 25 灵兽币'));
  await act(()=>button('换进孵化巢').props.onClick());assert.equal(forms.at(-1).action,'petNest');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{petId:'s1'});
  assert.ok(forms.at(-1).description.includes('从孵化巢放回仓库'));
  await mount(data({items:lineup.slice(0,3),eggs:[],storage:Array.from({length:100},(_,i)=>({...spare,id:'full'+i})),canClaim:true}));
  assert.ok(button('仓库已满').props.disabled,'no room for a free egg');}
 // 玄曜九尾走普通的仓库和背包流程。宗主赠蛋不提供卖出操作。
 {const egg=pet({kind:'darkfox',name:'玄曜',source:'gift',hatch:3});
  await mount(data({eggs:[egg],storage:[egg],nest:egg.id}));await showTab('仓库');
  assert.match(page(),/玄曜九尾/);assert.ok(!button('卖掉')&&!button('换入背包'));
  assert.ok(renderer.root.findAll(n=>n.type==='span'&&n.props.style?.background==='#314059').length);
  for(const stage of ['baby','adult','ascend']){
   await mount(data({items:[{...egg,stage,inNest:false,level:25}]}));
   assert.match(page(),/玄曜/);assert.ok(renderer.root.findAllByType('img').some(x=>x.props.src==='/lingchong/icons/darkfox-'+stage+'.webp'));
  }}
 // 潮铃水豚走普通的仓库和背包流程。宗主赠蛋不提供卖出操作。
 {const egg=pet({kind:'chaoling',name:'潮铃',source:'gift',hatch:3});
  await mount(data({eggs:[egg],storage:[egg],nest:egg.id}));await showTab('仓库');
  assert.match(page(),/潮铃水豚/);assert.ok(!button('卖掉')&&!button('换入背包'));
  assert.ok(renderer.root.findAll(n=>n.type==='span'&&n.props.style?.background==='#c0e8d3').length);
  await mount(data({items:[{...egg,stage:'ascend',inNest:false,level:25}]}));
  assert.match(page(),/潮铃/);assert.ok(renderer.root.findAllByType('img').some(x=>x.props.src==='/lingchong/icons/chaoling-ascend-plush1.webp'));}
 // The tabs: 背包 first; 斗法 only with battle data; the shop always.
 const fighter=pet({stage:'baby',carried:true,games:3,level:1,affinity:10});
 const battle=f=>({pets:{e1:{hp:40,max:60,full:3600000,wounded:false,spirit:false,wins:1,losses:0}},opponents:[{playerId:'B',name:'阿B',kind:'qilin',stage:'adult',level:3,hp:80,max:100,wounded:false,tired:false,busy:false}],
  battles:[],unseen:0,sortiesToday:0,sortiesWeek:0,sorties:{left:1,cap:5,next:null},limits:{sortieCap:5,sortieEvery:10,fullMinutes:60,challengedPerDay:2,rounds:12},block:null,busy:false,
  potions:{heal:{name:'回春丹',price:80},revive:{name:'还魂丹',price:300}},potionsHeld:{heal:0,revive:0},potionHoldLimit:20,...f});
 runs.length=0;
 await mount(data({items:[fighter],battle:battle()}));
 assert.deepEqual(tabs().map(text),['背包','仓库','斗法','商店','图鉴']);assert.equal(shownTab(),'背包');
 assert.equal(buttons().filter(b=>text(b)==='副本'&&b.props['aria-haspopup']==='dialog').length,1);
 assert.ok(!button('暮羽异闻')&&!button('每周山海试炼')&&!button('落羽潭'));
 assert.ok(page().includes('气血 40/60')&&button('回春丹 · 80 灵兽币'),'气血 and the pills are on the first tab');
 assert.ok(!page().includes('还能出征'),'斗法 waits for its tab');
 assert.ok(!page().includes('浴火火系'),'the moves are folded');
 await act(()=>info('技能').props.onClick());assert.ok(page().includes('浴火火系冷却 4化形解锁回复'),'each move shows its element (v48)');
 await showTab('斗法');
 assert.ok(page().includes('还能出征 1/5 次'));assert.ok(button('挑战'));assert.ok(!page().includes('气血 40/60'));
 assert.ok(!page().includes('规则：出征次数'),'the rules are folded');
 await act(()=>button('斗法规则').props.onClick());assert.ok(page().includes('规则：出征次数最多攒 5 次，用掉的每 10 分钟回来 1 次'));
 assert.deepEqual(runs,[],'no news, nothing marked seen');
 await mount(data({items:[fighter],battle:battle(),weeklyTrial:{week:2972,cleared:true,claimed:false,rewardCoins:500}}));
 assert.equal(button('副本').props['aria-describedby'],'pet-hub-reward');
 assert.equal(text(renderer.root.findByProps({id:'pet-hub-reward'})),'每周山海试炼有待领取的奖励');
 await mount(data({items:[fighter]}));
 assert.equal(button('副本').props['aria-describedby'],undefined);
 assert.deepEqual(tabs().map(text),['背包','仓库','商店','图鉴'],'no 斗法 tab before 斗法 data');
 // News opens 斗法 by itself: battles fought against this member while away (the popup marks them seen), or a pet of theirs away.
 await mount(data({items:[fighter],battle:battle({unseen:2})}));
 assert.equal(shownTab(),'斗法2');assert.ok(page().includes('2 条新战报'));
 assert.deepEqual(runs,[],'the popup marks them seen, not the tab');
 const rules={rope:{name:'缚灵索',perWeek:1,window:600000},ropes:[{id:'vine',name:'藤缚索',chance:0.01,price:10},{id:'rope',name:'缚灵索',chance:0.1,price:30},{id:'immortal',name:'捆仙索',chance:0.3,price:100}],ward:{name:'护主符',price:120,max:1},ransom:{name:'赎灵',price:150},days:3,alert:86400000,escapePerLevel:0.04,revenge:{boost:1.2,days:7},newcomerDays:30};
 const awayPet=pet({id:'e2',kind:'water',name:'小澜',stage:'baby',carried:false,away:true});
 await mount(data({items:[fighter,awayPet],battle:battle({pets:{e1:{hp:60,max:60,full:0,wounded:false,spirit:false,wins:1,losses:0},e2:{hp:10,max:60,full:0,wounded:true,spirit:false,wins:0,losses:1}},
  capture:{off:false,rules,wards:0,ropesWeek:0,held:[],away:{e2:{kind:'water',stage:'baby',name:'小澜',byId:'C',byName:'阿C',left:7200000,guard:{kind:'qing',stage:'adult',level:4},triedToday:false}},all:null}})}));
 // 缚灵索玩法取消（2026-12-13 群主）: no rescue, no 羁押 block and no ropes in the rules, even from an old view that still sends them
 assert.ok(!page().includes('营救')&&!page().includes('护主符'),'no rescue or 羁押');
 await act(()=>button('斗法规则').props.onClick());assert.ok(!page().includes('缚灵索'),'no ropes in the folded rules');
 // The owner's tools sit folded at the foot of every tab.
 await mount(data({items:[fighter],battle:battle({owner:true})}));
 assert.ok(button('宗主工具')&&!button('宗主：赏赐全员回满'),'folded at first');
 await showTab('商店');await act(()=>button('宗主工具').props.onClick());
 assert.ok(button('宗主：赏赐全员回满')&&button('宗主：灵宠道具价格')&&button('宗主：出征次数、冷却和回血'));
 await mount(data({items:[fighter],battle:battle()}));
 assert.ok(!button('宗主工具'),'members do not see them');
 // 高等级不能保证一次升级，确认前明确显示剩余亲密。
 await mount(data({items:[pet({stage:'adult',affinity:5500,level:23,stats,foods:['e2']}),pet({id:'e2',stage:'egg',kind:'phoenix'})]}));
 await act(()=>button('喂灵蛋').props.onClick());
 assert.ok(forms.at(-1).description.includes('加 300 亲密；喂同一种的焰尾灵狸灵蛋翻倍'));assert.ok(forms.at(-1).description.includes('仍为 Lv.23'));
 assert.ok(forms.at(-1).description.includes('距离下一级还需'));assert.ok(!forms.at(-1).description.includes('至少升一级'));
 // 受影响旧宠解释修复后的20级起点，正常灵宠和已继续升级的灵宠不显示。
 await mount(data({items:[pet({stage:'adult',level:20,affinity:4180,nextAffinity:4600,levelRestored:true})]}));
 assert.ok(page().includes('旧版满级已保留，新增亲密可继续升级。'));
 await mount(data({items:[pet({stage:'adult',level:20,affinity:4180,nextAffinity:4600})]}));
 assert.ok(!page().includes('旧版满级已保留'));
 await mount(data({items:[pet({stage:'adult',level:21,affinity:4600,nextAffinity:5040,levelRestored:true})]}));
 assert.ok(!page().includes('旧版满级已保留'));
 // 百级属性文案、满级进度与同种喂养。
 await mount(data({items:[pet({stage:'adult',level:100,affinity:120000,stats:{atk:300,def:400,hp:500},foods:[]})]}));
 assert.ok(page().includes('到 Lv.100'));assert.ok(page().includes('亲密 Lv.100'));assert.ok(page().includes('现有等级保留'));assert.ok(!button('亲密（可喂'));
 const careStock={fruit:{name:'灵果',price:10,held:4,holdLimit:50,free:3},peach:{name:'蟠桃',price:100,held:2,holdLimit:50,gain:60}};
 const cappedPet=pet({stage:'baby',level:25,affinity:9999,inNest:false});
 await mount(data({...careStock,items:[cappedPet]}));
 assert.ok(page().includes('普通培养上限 Lv.25，更高等级只能由宗主直接提升'));
 assert.ok(!button('喂灵果 · 选几个')&&!button('喂蟠桃 · 选几个'));
 assert.equal(oneFruit().props.disabled,true);assert.match(oneFruit().props['aria-label'],/培养已达上限，气血已满/);
 await updatePets({...careStock,items:[{...cappedPet,fruitForHealing:2}]});
 assert.equal(oneFruit().props.disabled,false);assert.match(text(oneFruit()),/可喂 2/);
 await updatePets({...careStock,items:[{...cappedPet,level:100,fruitForHealing:0}]});
 assert.equal(oneFruit().props.disabled,true);assert.match(text(oneFruit()),/满血/);
 await mount(data({...careStock,items:[{...cappedPet,fruitForHealing:2}]}));
 await act(()=>button('喂灵果 · 选几个（可喂 2 个）').props.onClick());
 assert.equal(forms.at(-1).fields[0].max,2);
 assert.ok(!page().includes('身份加成')&&!page().includes('防御翻倍')&&!page().includes('潜规则'));
 console.log('PASS pets UI: tabs, news opens 斗法, folded moves, buffs, notes and owner tools, free egg, nest progress, busy nest, automatic growth, 化形 needs a pill, carry, rename, egg and pill confirmations');
 // 凶水 · 九婴的通知（2026-12-15 宗主「通知只在灵兽园看到」）：活动进行中提示开打，打完提示凶水灵蛋已上架，各自可以关掉
 {
  const store=new Map(),dispatched=[];
  globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))};
  const typed=[],add=globalThis.addEventListener,remove=globalThis.removeEventListener;
  globalThis.addEventListener=(type,fn)=>typed.push([type,fn]);globalThis.removeEventListener=(type,fn)=>{const i=typed.findIndex(x=>x[0]===type&&x[1]===fn);if(i>=0)typed.splice(i,1)};
  globalThis.dispatchEvent=e=>{dispatched.push(e.type);for(const [type,fn] of [...typed])if(type===e.type)fn(e);return true};
  try{
   const asOf=Date.parse('2026-12-15T10:00:00Z');
   const jy=(f={})=>({id:'jy1',event:'jiuying',on:true,asOf,endAt:asOf+3600000,...f});
   await mount(data({items:[fighter],battle:battle({raid:{raid:jy()}})}));
   assert.ok(page().includes('凶水 · 九婴首领战开打'));assert.ok(!page().includes('凶水灵蛋已上架'));
   await act(()=>button('去参战').props.onClick());
   assert.ok(shownTab().startsWith('斗法'),'去参战打开斗法');assert.ok(dispatched.includes('yulin:raid-open'),'并展开首领战');
   assert.ok(!page().includes('凶水 · 九婴首领战开打'),'点进去以后不再显示');
   await mount(data({items:[fighter],battle:battle({raid:{raid:jy()}})}));
   assert.ok(!page().includes('凶水 · 九婴首领战开打'),'这台设备上这一场看过就不再显示');
   // 昆仑那场不出这条通知
   await mount(data({items:[fighter],battle:battle({raid:{raid:jy({id:'k1',event:'kunlun'})}})}));
   assert.ok(!page().includes('凶水'));
   // 打完：凶水灵蛋已上架，商店里有凶水灵蛋
   const odds=[{kind:'fengxi',chance:0.96},{kind:'jiuying',chance:0.025},{kind:'jinwu',chance:0.015}];
   const over=()=>data({items:[fighter],battle:battle({raid:{raid:jy({on:false,stoppedAt:asOf})}}),xiongshuiEgg:{price:120,odds,raidId:'jy1'},xiongshuiEggPrice:120});
   await mount(over());
   assert.ok(page().includes('凶水灵蛋已上架')&&page().includes('120 灵兽币一颗'));assert.ok(!page().includes('首领战开打'));
   await act(()=>button('关闭这条通知').props.onClick());
   assert.ok(!page().includes('凶水灵蛋已上架'),'可以关掉');
   await mount(over());assert.ok(!page().includes('凶水灵蛋已上架'),'关掉以后不再显示');
   store.clear();await mount(over());
   await act(()=>button('去商店').props.onClick());assert.ok(shownTab().startsWith('商店'));
   assert.ok(!page().includes('凶水灵蛋已上架'));
   const xs=buttons().filter(b=>text(b).includes('买下'))[1];
   await act(()=>xs.props.onClick());
   assert.equal(forms.at(-1).title,'购买凶水灵蛋');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{egg:'xiongshui',expectedPrice:120});
   assert.ok(forms.at(-1).description.includes('九婴 2.5%')&&forms.at(-1).description.includes('金乌 1.5%'));
   // 图鉴：上架以后凶水八宠写明从凶水灵蛋得到，不写宗主赠予
   await showTab('图鉴');assert.match(page(),/首领战奖励 · 凶水灵蛋 2\.5%/);assert.match(page(),/首领战奖励 · 凶水灵蛋 96%/);
   const rows=renderer.root.findAll(x=>x.props.className?.startsWith?.('pet-card pet-book-row')).map(text).filter(x=>x.includes('凶水灵蛋'));
   assert.equal(rows.length,3);assert.ok(rows.every(x=>!x.includes('宗主赠予')),'凶水八宠不写宗主赠予');
   // 异兽灵蛋降临（2026-12-15 宗主「然后有一个通知就是蛋降临」）：商店里有异兽灵蛋就提示，可以关掉，去商店能买
   const beastOdds=[{kind:'huodou',chance:.41},{kind:'wenyao',chance:.41},{kind:'feilian',chance:.08},{kind:'dangkang',chance:.08},{kind:'kui',chance:.02}];
   const beast=()=>data({items:[fighter],beastEgg:{price:150,odds:beastOdds}});
   await mount(beast());
   assert.ok(page().includes('异兽灵蛋降临')&&page().includes('150 灵兽币一颗')&&page().includes('雷泽夔牛最稀有（2%）'));
   await act(()=>button('关闭这条通知').props.onClick());assert.ok(!page().includes('异兽灵蛋降临'),'可以关掉');
   await mount(beast());assert.ok(!page().includes('异兽灵蛋降临'),'关掉以后不再显示');
   store.clear();await mount(beast());
   await act(()=>button('去商店').props.onClick());assert.ok(shownTab().startsWith('商店'));assert.ok(!page().includes('异兽灵蛋降临'));
   // 打球与灵宠分开（2026-12-18 宗主）：第一次进灵宠园挂一条说明，点「知道了」后这台设备不再显示
   store.clear();await mount(data({items:[fighter]}));
   for(const part of ['天机有变：打球与灵宠，自此各修各的','从 12-18 起打球不再影响灵宠','在孵化巢里每满一天，孵化进度加 1','每携带满一天，陪伴进度加 2','长大要 30 和亲密 Lv.3，化形要 150 和亲密 Lv.8','全部保留，不会扣回'])assert.ok(page().includes(part),part);
   await act(()=>button('知道了').props.onClick());assert.ok(!page().includes('天机有变'),'点过就收起');
   await mount(data({items:[fighter]}));assert.ok(!page().includes('天机有变'),'之后不再显示');
   store.clear();await mount(beast());await act(()=>button('去商店').props.onClick());
   const card=renderer.root.findAll(x=>x.props.className==='pet-card pet-egg-buy').find(c=>text(c).includes('异兽灵蛋'));
   assert.ok(card&&text(card).includes('150 灵兽币'),'商店有异兽灵蛋');
   await act(()=>card.findByType('button').props.onClick());
   assert.equal(forms.at(-1).title,'购买异兽灵蛋');assert.deepEqual(forms.at(-1).convert(forms.at(-1).values),{egg:'beast',expectedPrice:150});
   assert.ok(forms.at(-1).description.includes('雷泽夔牛 2%')&&forms.at(-1).description.includes('吞焰祸斗 41%'));
   await showTab('图鉴');assert.match(page(),/异兽灵蛋 41%/);assert.match(page(),/异兽灵蛋 2%/);
  }finally{delete globalThis.localStorage;delete globalThis.dispatchEvent;globalThis.addEventListener=add;globalThis.removeEventListener=remove}
 }
}finally{if(renderer)await act(()=>renderer.unmount())}

// 单只舞台默认不留操作栏。用实际舞台的 UI 和手势代码检查宿主刷新与长按。
{
 const {readFileSync}=await import('node:fs'),vm=await import('node:vm');
 const html=readFileSync('public/lingchong/stage.html','utf8');
 assert.doesNotMatch(html,/class="tray"|点头 · 戳肚子 · 长按抚摸/);
 assert.match(html,/id="tools"[^>]*hidden/);
 assert.match(html,/id="hint" hidden/);
 const reports=[],careVM=vm.createContext({window:{},bookPreview:false,cur:{id:'e1',care:{}},pending:{tap:1,stroke:2},flushTimer:0,clearTimeout,toParent:d=>reports.push(d)});
 vm.runInContext(html.slice(html.indexOf('function takeCare()'),html.indexOf("addEventListener('pagehide', flush)")),careVM);
 const handed=careVM.window.lcTakeCare();
 assert.equal(handed.petId,'e1');assert.equal(handed.tap,1);assert.equal(handed.stroke,2);
 careVM.flush();assert.equal(reports.length,0,'已交接的照顾不在 pagehide 重发');
 careVM.pending.tap=1;careVM.flush();assert.equal(reports[0].tap,1);assert.equal(careVM.window.lcTakeCare(),undefined);
 const events={},nodes={},timers=new Set();
 const $=id=>nodes[id]??={setAttribute(k,v){this[k]=v}};
 const canvas={addEventListener:(k,fn)=>{events[k]=fn},setAttribute(){},setPointerCapture(){}};
 const ctx=vm.createContext({$,canvas,bookPreview:false,window:{addEventListener(){}},document:{addEventListener(){}},
   st:{stage:'adult'},cur:{stage:'adult'},B:{},A:{},day:{throws:0},THROW_MAX:8,visitor:false,visitThrows:0,
   capOf:()=>3,used:()=>0,modelLoading:false,weary:()=>false,shot:null,fruit:null,
   audioInit(){},setLook(){},hitPart:e=>e.part,sleeping:()=>false,clock:()=>0,performance,
   setTimeout:fn=>{timers.add(fn);return fn},clearTimeout:fn=>timers.delete(fn),tap(){},
   setCrawl(){},say(){},pick(){},chirp(){},LINES:{pet:[]}});
 $('tools').hidden=true;
 vm.runInContext(html.slice(html.indexOf("const tools = $('tools')"),html.indexOf('function saveDay()'))+
   html.slice(html.indexOf('let drag = null;'),html.indexOf('/* ---------- fruit ---------- */')),ctx);
 ctx.ui();
 assert.ok($('hint').hidden&&$('tools').hidden);
 const touch={pointerId:1,clientX:20,clientY:100};
 const hold=()=>{for(const fn of timers)fn();timers.clear()};
 events.pointerdown(touch);events.pointermove({...touch,clientX:80});hold();events.pointerup(touch);
 assert.ok($('tools').hidden,'横拖转身不打开工具');
 events.pointerdown({...touch,part:'head'});hold();
 assert.ok(ctx.A.pet&&$('tools').hidden,'抚摸灵宠不打开工具');
 events.pointerup(touch);
 events.pointerdown(touch);hold();events.pointerup(touch);
 assert.equal($('tools').hidden,false);
 // 未就绪、灵蛋、访客、被羁押、图鉴预览一律不允许喂。原因随新状态切换。
 vm.runInContext(html.slice(html.indexOf('const canFeed ='),html.indexOf('function fruitStart()'))+'\nthis.feedable=canFeed;',ctx);
 assert.equal(ctx.feedable(),true);
 ctx.capOf=()=>0;ctx.ui();assert.ok($('fruitBtn').disabled&&!$('fruitBtn').hidden&&!ctx.feedable());
 ctx.capOf=()=>2;ctx.ui();assert.ok(!$('fruitBtn').disabled&&ctx.feedable());
 ctx.modelLoading=true;ctx.ui();assert.ok($('fruitBtn').disabled&&!ctx.feedable());ctx.modelLoading=false;
 ctx.cur.away=true;ctx.ui();assert.ok($('fruitBtn').hidden&&!ctx.feedable());ctx.cur.away=false;
 ctx.visitor=true;ctx.ui();assert.ok($('fruitBtn').hidden&&!ctx.feedable());
 ctx.showTools(false);ctx.visitor=false;ctx.st.stage='egg';ctx.cur={stage:'egg',inNest:true};ctx.ui();
 assert.match($('hint').textContent,/捂蛋/);assert.ok($('fruitBtn').hidden&&!ctx.feedable());
 assert.ok(!$('hint').hidden&&$('tools').hidden);
 ctx.bookPreview=true;ctx.visitor=true;ctx.st.stage='adult';ctx.cur={stage:'adult'};ctx.B.crawl={enabled:false};
 ctx.audioInit=ctx.tap=ctx.hitPart=()=>assert.fail('图鉴不触发声音、互动或照顾');ctx.ui();
 events.pointerdown({...touch,part:'head'});hold();events.pointerup(touch);
 events.pointerdown(touch);events.pointerup(touch);
 assert.ok($('tools').hidden&&$('stylePicker').hidden&&$('crawlBtn').hidden&&!ctx.A.pet);
 ctx.A.userYaw=0;ctx.kick=()=>{};events.keydown({key:'ArrowRight',preventDefault(){}});
 assert.ok(ctx.A.userYaw>0,'键盘也能旋转预览');
 ctx.visitor=false;ctx.ui();assert.ok($('fruitBtn').hidden&&!ctx.feedable());
 // 实际三维相机配合前后左右嘴部位置。低帧率的第一帧也要看得见，不能直接没入模型。
 const meal=vm.createContext({window:{}});
 vm.runInContext(readFileSync('public/lingchong/three.min.js','utf8'),meal);
 const {Vector3,PerspectiveCamera}=meal.THREE;
 meal.root={position:new Vector3(0,0,.2)};meal.B={frame:{radius:1.55}};
 meal.camera=new PerspectiveCamera(35,1,.1,100);meal.camera.position.set(0,1.9,5);meal.camera.lookAt(0,.82,0);meal.camera.updateMatrixWorld();
 vm.runInContext(html.slice(html.indexOf('const ease ='),html.indexOf('function angLerp('))+
   html.slice(html.indexOf('function fruitStart()'),html.indexOf('function feedNow()')),meal);
 for(const [x,y,z] of [[0,1,1],[0,1,-1],[1.2,1.4,0],[-1.2,2.1,0]]){
  const mouth=new Vector3(x,y,z);meal.beakWorld=(out=new Vector3())=>out.copy(mouth);
  const start=meal.fruitStart(),screen=start.clone().project(meal.camera);
  assert.ok(Math.abs(screen.x)<=.71&&Math.abs(screen.y)<=.66);
  assert.ok(start.z-.15>meal.root.position.z+meal.B.frame.radius,'灵果出现在转身边界之外');
  const f={start,mesh:{position:start.clone()}};
  meal.moveMeal(f,.16,.05);assert.ok(f.mesh.position.equals(start));
  meal.moveMeal(f,.72,.05);assert.ok(f.mesh.position.distanceTo(mouth)<1e-6);
  const dragged={mesh:{position:new Vector3(0,1,0)}};meal.moveMeal(dragged,.01,.025);
  assert.ok(dragged.mesh.position.distanceTo(new Vector3(0,1,0).lerp(mouth,.3))<1e-6,'拖喂沿用松手位置');
 }
}

/* 模型缓存：三个页面引用模型和 kit.js 时带同一个版本号，改模型时一起改，手机就不会用一小时内的旧模型 */
{
  const {readFileSync}=await import('node:fs');
  // 凶水八宠（2026-12-15）的新模型单独用 20261215xiong1，其余仍共用一个版本号
  const xiong=/pets\/(?:fengxi|dafeng|xiushe|yayu|zaochi|jiuying|jinwu|tiangou)\.js\?v=(\w+)/g;
  assert.deepEqual([...new Set([...readFileSync('public/lingchong/stage.html','utf8').matchAll(xiong)].map(m=>m[1]))],['20261215xiong1']);
  const versions=['stage','desk','arena'].map(f=>[...readFileSync(`public/lingchong/${f}.html`,'utf8').replace(xiong,'').matchAll(/(?:kit|glb-pets|pets\/[a-z]+|')\.js\?v=(\w+)/g)].map(m=>m[1]));
  // 按以下正则统计小写种类脚本和两项公共依赖；山海仅在对应形态需要时按需加载。
  assert.equal(versions[0].length,40);assert.equal(versions[1].length,3);assert.equal(versions[2].length,3);
  assert.equal(new Set(versions.flat()).size,1);
  const assetVersion=readFileSync('public/lingchong/glb-pets.js','utf8').match(/const version = '\?v=(\w+)'/);
  assert.equal(assetVersion?.[1],versions[0][0],'GLB 与加载组件同步更新缓存版本');
  for(const f of ['stage','desk','arena'])assert.doesNotMatch(readFileSync(`public/lingchong/${f}.html`,'utf8'),/(?:kit|glb-pets|pets\/[a-z]+|')\.js["'][^?]/);
}
