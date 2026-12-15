import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import {create} from 'react-test-renderer';

const shell=`import {createElement as h} from 'react';const box=({children})=>h('section',null,children);const heading=({children})=>h('h2',null,children);const button=({children,...props})=>h('button',props,children);`;
await build({entryPoints:['tests/fixtures/treasure-shop-preview.tsx'],outfile:'.test-output/treasure-shop-ui-fixture.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',alias:{'@':resolve('.')},external:['react','react/*','react-dom','react-dom/*'],loader:{'.css':'empty'},banner:{js:"import {createRequire} from 'node:module';const require=createRequire(import.meta.url);"},plugins:[{name:'headless-dialog-shells',setup(b){
 b.onResolve({filter:/components\/ui\/(dialog|alert-dialog|checkbox)$/},a=>({path:a.path.split('/').at(-1),namespace:'treasure-ui'}));
 b.onLoad({filter:/.*/,namespace:'treasure-ui'},a=>({loader:'js',contents:a.path==='dialog'?shell+`export const Dialog=({open,children})=>open?children:null;export const DialogContent=box,DialogHeader=box,DialogTitle=heading,DialogDescription=box;`:a.path==='alert-dialog'?shell+`export const AlertDialog=({open,children})=>open?children:null;export const AlertDialogContent=box,AlertDialogHeader=box,AlertDialogTitle=heading,AlertDialogDescription=box,AlertDialogFooter=box,AlertDialogCancel=button,AlertDialogAction=button;`:`import {createElement as h} from 'react';export const Checkbox=({checked,onCheckedChange})=>h('input',{type:'checkbox',checked,onChange:e=>onCheckedChange(e.target.checked)});`}));
}}]});
const {default:Preview}=await import(pathToFileURL(resolve('.test-output/treasure-shop-ui-fixture.mjs')).href);
const realNow=Date.now,previous=globalThis.IS_REACT_ACT_ENVIRONMENT;globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let renderer;const forms=[],calls=[];
const text=n=>typeof n==='string'||typeof n==='number'?String(n):Array.isArray(n)?n.map(text).join(''):n?.children?.map(text).join('')??'';
const buttons=()=>renderer.root.findAllByType('button');
const button=label=>buttons().find(b=>text(b)===label);
async function click(label){await act(()=>{const b=button(label);assert.ok(b,label);assert.ok(!b.props.disabled,label+' must be enabled');b.props.onClick()})}
async function mount(props={}){if(renderer)await act(()=>renderer.unmount());await act(()=>{renderer=create(React.createElement(Preview,{onOpen:f=>forms.push(f),onAction:(action,payload)=>calls.push({action,payload}),...props}))})}
async function expand(label){const d=renderer.root.findAllByType('details').find(d=>text(d.children.find(child=>child?.type==='summary')).startsWith(label));assert.ok(d,label);await act(()=>d.props.onToggle({currentTarget:{open:true}}))}
async function viewProduct(name){await act(()=>{const b=buttons().find(b=>b.props['aria-label']==='查看'+name+'详情');assert.ok(b,'Product detail entry');assert.ok(!b.props.disabled);b.props.onClick()})}
async function submit(){await act(async()=>renderer.root.findByType('form').props.onSubmit({preventDefault(){}}))}
try{
 await mount({mode:'member'});
 const rewardDetails=renderer.root.findAllByType('details').find(d=>text(d.findByType('summary')).startsWith('羽币奖励规则'));assert.ok(rewardDetails);assert.equal(rewardDetails.props.open,false,'Rules stay collapsed to save mobile space');assert.ok(!renderer.root.findAll(n=>n.props.role==='status').some(n=>text(n).includes('待校正')));
 await expand('羽币奖励规则');assert.ok(text(renderer.toJSON()).includes('自动奖励尚未启用'));assert.ok(text(renderer.toJSON()).includes('1 积分'));assert.ok(text(renderer.toJSON()).includes('5 羽币'));assert.ok(text(renderer.toJSON()).includes('羽币不扣'));
 await mount({mode:'member',rewardPreview:true});assert.ok(renderer.root.findAll(n=>n.props.role==='status').some(n=>text(n).includes('待校正 3 羽币')));await expand('羽币奖励规则');assert.ok(text(renderer.toJSON()).includes('活动结束后自动结算'));assert.ok(text(renderer.toJSON()).includes('更早结束的活动不补发'));assert.ok(text(renderer.toJSON()).includes('宗主调分、投票和通知'));await expand('羽币明细');assert.ok(text(renderer.toJSON()).includes('活动奖励'));assert.ok(text(renderer.toJSON()).includes('奖励校正'));
 await mount({mode:'member'});
 assert.ok(text(renderer.toJSON()).includes('羽林宝阁'));assert.ok(!text(renderer.toJSON()).includes('库存保留款'),'Inactive products hidden from members');
 assert.equal(button('添加宝物'),undefined);assert.equal(button('调整羽币'),undefined);assert.ok(!renderer.root.findAllByType('summary').some(n=>text(n).includes('宗主管理')));
 let products=renderer.root.findAllByType('article').filter(n=>n.props.className?.includes('ts-product'));assert.equal(products.length,6);
 assert.ok(!buttons().some(b=>b.props['aria-label']?.startsWith('增加')),'Exhibition does not render quantity controls before opening a product');
 await viewProduct('虚构礼品 · 羽毛球挂件');const increment=buttons().find(b=>b.props['aria-label']?.startsWith('增加'));await act(()=>increment.props.onClick());
 await click('兑换 · 40 羽币');let form=forms.at(-1);assert.equal(form.action,'treasureRedeem');assert.equal(form.values.quantity,2);assert.equal(form.values.expectedPrice,20);assert.ok(form.description.includes('40 羽币'));assert.ok(form.description.includes('剩余 60 羽币'));
 await submit();assert.equal(calls.at(-1).action,'treasureRedeem');assert.equal(calls.at(-1).payload.quantity,2);assert.equal(calls.at(-1).payload.expectedPrice,20);assert.ok(!Object.hasOwn(calls.at(-1).payload,'reason'),'Shared automatic reason must not enter strict exchange command');
 assert.ok(text(renderer.toJSON()).includes('虚构操作已保存'));await expand('我的兑换');assert.equal(renderer.root.findAllByType('article').filter(n=>n.props.className==='ts-order').length,2,'Member sees only own history');assert.equal(button('确认完成'),undefined);
 await click('虚拟礼品');products=renderer.root.findAllByType('article').filter(n=>n.props.className?.includes('ts-product'));assert.equal(products.length,1);await viewProduct('虚构礼品 · 网前小霸王称号');await act(()=>buttons().find(b=>b.props['aria-label']?.startsWith('增加')).props.onClick());assert.ok(button('羽币不足')?.props.disabled);
 await mount({mode:'admin'});assert.equal(button('添加宝物'),undefined);assert.ok(!renderer.root.findAllByType('summary').some(n=>text(n).includes('宗主管理')),'Non-owner admin cannot manage shop');
 await mount();await expand('宗主管理');await click('添加宝物');form=forms.at(-1);assert.equal(form.action,'treasureProduct');assert.ok(form.fields.some(f=>f.key==='price'&&f.min===1));assert.ok(form.fields.some(f=>f.key==='stock'&&f.min===0));const productInput=form.convert({...form.values,name:'虚构新礼品',price:15,stock:9,reason:'ignored'});assert.equal(productInput.name,'虚构新礼品');assert.ok(!Object.hasOwn(productInput,'reason'));assert.ok(!Object.hasOwn(productInput,'expectedVersion'),'Creation has no existing version');
 await mount();await expand('宗主管理');await click('编辑');form=forms.at(-1);assert.ok(Number.isInteger(form.values.expectedVersion),'Existing product dialog snapshots stock version');const editInput=form.convert({...form.values,reason:'ignored'});assert.equal(editInput.expectedVersion,form.values.expectedVersion);assert.ok(!Object.hasOwn(editInput,'reason'));await submit();assert.equal(calls.at(-1).payload.expectedVersion,editInput.expectedVersion,'Version reaches actual Forms submission');
 await mount();await expand('宗主管理');await click('调整羽币');form=forms.at(-1);assert.ok(form.fields.some(f=>f.key==='adjustmentReason'&&f.required));assert.ok(renderer.root.findByType('textarea').props.required,'Manual grant reason renders and is required');assert.deepEqual(form.convert({playerId:'fixture-player-1',operation:'subtract',amount:5,adjustmentReason:' 修正测试发放 ',reason:'ignored'}),{playerId:'fixture-player-1',amount:-5,reason:'修正测试发放'});
 await mount();await expand('宗主管理');const pending=renderer.root.findAllByType('article').filter(n=>n.props.className==='ts-order');assert.equal(pending.length,3);await act(()=>pending[1].findAllByType('button').find(b=>text(b).includes('取消并退还羽币')).props.onClick());form=forms.at(-1);assert.equal(form.action,'treasureOrder');assert.equal(form.values.status,'cancelled');await submit();assert.equal(calls.at(-1).payload.status,'cancelled');assert.ok(!Object.hasOwn(calls.at(-1).payload,'reason'));
 await mount();await expand('宗主管理');await click('发赏赐');form=forms.at(-1);assert.equal(form.action,'treasureGiftPack');
 {const people=form.fields.find(f=>f.key==='playerIds'),products=form.fields.find(f=>f.key==='productId');
  assert.equal(people.type,'checklist');assert.ok(people.selectAll&&people.options.length>0,'members can be picked, with select all');
  assert.ok(products.options.some(([,label])=>label.includes('库存保留款')&&label.includes('已下架')),'inactive products can go into a pack');
  assert.ok(!products.options.some(([,label])=>label.includes('传音玉简')||label.includes('化名符')),'horns and 化名符 stay out of packs');
  const id=people.options[0][0];
  assert.deepEqual(form.convert({title:' 年终赏赐 ',form:'coins',coins:'8',productId:products.options[0][0],quantity:1,message:' ',playerIds:[id],reason:'ignored'}),{title:'年终赏赐',playerIds:[id],coins:8});
  assert.deepEqual(form.convert({title:'挂件赏赐',form:'product',coins:8,productId:products.options[0][0],quantity:'1',message:'辛苦了',playerIds:[id]}),{title:'挂件赏赐',playerIds:[id],productId:products.options[0][0],quantity:1,message:'辛苦了'});
  assert.throws(()=>form.convert({title:'空赏赐',form:'coins',coins:8,playerIds:[]}),/至少选择一位/);
  // 宝阁的赏赐只有羽币那一边：每种灵符都能发，灵宠道具改在灵宠园发（宗主 2026-12-15）
  const kinds=form.fields.find(f=>f.key==='form').options.map(o=>o[0]);
  for(const k of ['talisman:double','talisman:shield','talisman:streak','talisman:proxy'])assert.ok(kinds.includes(k),k);
  for(const k of ['pet:quicken','pet:fruit','pet:pill','pet:break','pet:heal','pet:revive'])assert.ok(!kinds.includes(k),k);
  assert.ok(!kinds.includes('pet:ward'),'缚灵索玩法取消（2026-12-13）: no 护主符 to give');
  assert.deepEqual(form.convert({title:'灵宠赏赐',form:'pet:break',quickens:'2',message:'',playerIds:[id]}),{title:'灵宠赏赐',playerIds:[id],petItem:'break',quantity:2});
  assert.deepEqual(form.convert({title:'灵符赏赐',form:'talisman:double',quickens:'3',message:'',playerIds:[id]}),{title:'灵符赏赐',playerIds:[id],talisman:'double',quantity:3});
  assert.deepEqual(form.convert({title:'孵蛋',form:'pet:quicken',quickens:'1',message:'',playerIds:[id]}),{title:'孵蛋',playerIds:[id],petItem:'quicken',quantity:1});
  const soldOut=products.options.find(([,label])=>label.includes('已兑完'))[0];
  assert.throws(()=>form.convert({title:'缺货',form:'product',productId:soldOut,quantity:1,playerIds:[id]}),/库存不足/);}
 // 赏赐独立排版仍由同一个 Forms 送出原有字段，不能污染红包和抽奖的时间选项。
 {
  Date.now=()=>Date.parse('2026-10-12T07:00:00Z');
  await mount();await expand('宗主管理');await click('发赏赐');
  assert.ok(forms.at(-1).description.length<30,'题签不再朗读整页规则');
  const extra=renderer.root.findAllByType('details').filter(e=>e.props.className==='gp-extra');
  assert.deepEqual(extra.map(e=>text(e.findByType('summary'))),['留言可选','发放规则']);
  assert.ok(extra.every(e=>!e.props.open));assert.match(text(extra[1]),/按每人件数 × 人数扣库存/);
  const controls=(type)=>renderer.root.findAll(n=>n.type==='input'&&n.props.type===type);
  const timing=()=>controls('radio').filter(n=>n.props.name==='sendWhen');
  const set=async(control,value)=>act(()=>control.props.onChange({target:{value}}));
  const switchTo=async value=>act(()=>timing().find(n=>n.props.value===value).props.onChange());
  assert.deepEqual(timing().map(e=>e.props.value),['now','once','repeat']);
  assert.ok(button('确认发放').props.disabled);assert.equal(controls('datetime-local').length,0);
  const title=controls('text')[0];assert.equal(title.props.maxLength,30);
  await set(title,' 四时之礼 ');await click('全选');assert.ok(!button('确认发放').props.disabled);
  const recipients=forms.at(-1).fields.find(f=>f.key==='playerIds').options.map(([id])=>id);
  const footer=()=>text(renderer.root.find(n=>n.props.className==='gp-foot'));
  const currency=()=>controls('radio').filter(n=>n.props.name==='currency');
  // 宗主 2026-12-15：宝阁只发羽币，灵兽币改在灵宠园的灵兽币管理里发，所以这里没有币种选项。
  assert.equal(currency().length,0);
  assert.ok(footer().includes(recipients.length*10+' 羽币'));
  assert.ok(!forms.at(-1).fields.find(f=>f.key==='form').options.some(([v])=>v.startsWith('pet:')),'灵宠道具只在灵宠园发');
  await click('清空');assert.ok(button('确认发放').props.disabled);
  await act(()=>controls('checkbox')[0].props.onChange({target:{checked:true}}));
  const message=renderer.root.findByType('textarea');assert.equal(message.props.maxLength,60);
  await set(message,' 练习辛苦了 ');
  await switchTo('once');assert.equal(controls('datetime-local').length,1);
  assert.ok(button('保存计划'));assert.equal(button('确认发放'),undefined);
  await set(controls('datetime-local')[0],'2026-10-15T10:00');
  await switchTo('repeat');assert.ok(controls('number').some(e=>e.props.max===24));
  await switchTo('now');assert.equal(controls('datetime-local').length,0);
  await submit();assert.deepEqual(calls.at(-1),{action:'treasureGiftPack',payload:{title:'四时之礼',playerIds:[recipients[0]],coins:10,message:'练习辛苦了'}});
  await mount({managementOnly:true});await click('发赏赐');assert.equal(currency().length,0);
  const kinds=forms.at(-1).fields.find(f=>f.key==='form').options.map(([v])=>v);
  assert.ok(kinds.includes('coins')&&kinds.some(v=>v.startsWith('pet:'))&&!kinds.includes('product')&&!kinds.some(v=>v.startsWith('talisman:')),'灵宠园只发灵兽币和灵宠道具');
  await set(controls('text')[0],'灵兽礼');await click('全选');assert.ok(footer().includes(recipients.length*10+' 灵兽币'));
  await submit();assert.deepEqual(calls.at(-1),{action:'treasureGiftPack',payload:{title:'灵兽礼',playerIds:recipients,coins:10,currency:'pet'}});
  await mount({managementOnly:true});await click('发赏赐');
  await set(controls('text')[0],'重阳礼');await click('全选');await switchTo('repeat');
  assert.ok(footer().includes('每次')&&footer().includes(recipients.length*10+' 灵兽币'));
  await set(controls('datetime-local')[0],'2026-10-15T10:00');await set(controls('number').find(n=>n.props.max===24),'3');
  await submit();assert.deepEqual(calls.at(-1),{action:'treasureGiftPack',payload:{title:'重阳礼',playerIds:recipients,coins:10,currency:'pet',schedule:{firstAt:Date.parse('2026-10-15T08:00:00Z'),repeat:{hours:24,count:3}}}});
 }
 // 手机宝阁能切换时间字段、提交计划，并再次打开计划控制；即时王道不需要任何日期字段。
 Date.now=()=>Date.parse('2026-12-30T12:00:00Z');
 await mount();await expand('宗主管理');await click('发红包');
 const scheduleSelect=renderer.root.find(n=>n.type==='select'&&n.props['aria-label']==='发放方式');
 assert.equal(renderer.root.findAll(n=>n.type==='input'&&n.props.type==='datetime-local').length,0);
 await act(()=>scheduleSelect.props.onChange({target:{value:'repeat'}}));
 const fields=renderer.root.findAll(n=>n.type==='input'&&n.props.type==='number');
 const repeatCount=fields.find(n=>n.props.min===2&&n.props.max===24);assert.ok(repeatCount);
 const firstField=renderer.root.find(n=>n.type==='input'&&n.props.type==='datetime-local');
 await act(()=>firstField.props.onChange({target:{value:'2027-01-03T19:24'}}));
 await act(()=>renderer.root.find(n=>n.type==='select'&&n.props['aria-label']==='重复间隔的单位').props.onChange({target:{value:'hours'}}));
 await submit();
 assert.equal(calls.at(-1).action,'treasureRedPacket');
 assert.deepEqual(calls.at(-1).payload.schedule,{firstAt:Date.parse('2027-01-03T18:24:00Z'),repeat:{hours:1,count:4}});
 await expand('定时发放');assert.ok(text(renderer.toJSON()).includes('下次计划')&&text(renderer.toJSON()).includes('最早检查')&&text(renderer.toJSON()).includes('已发 0 / 4 次'));
 await click('暂停');assert.equal(forms.at(-1).action,'treasureScheduleControl');await submit();
 assert.equal(calls.at(-1).payload.operation,'pause');assert.ok(text(renderer.toJSON()).includes('已暂停'));
 await click('恢复');assert.match(forms.at(-1).description,/不补发/);await submit();assert.ok(text(renderer.toJSON()).includes('待发放'));
 await click('取消');await submit();assert.ok(text(renderer.toJSON()).includes('已取消'));
 Date.now=realNow;
 // 宗主抽奖轮盘 (宗主 2026-12-12): the same gift choices, a range of members, the wheel spinning to the one drawn
 await mount();await expand('宗主管理');await click('抽奖轮盘');form=forms.at(-1);assert.equal(form.action,'treasureLottery');
 {const people=form.fields.find(f=>f.key==='playerIds'),[x,y]=people.options.map(o=>o[0]);
  assert.match(people.label,/从哪些球友里抽/);assert.ok(people.selectAll);
  assert.deepEqual(form.convert({title:'年终抽奖',form:'coins',coins:'50',message:'',playerIds:[x,y]}),{title:'年终抽奖',playerIds:[x,y],coins:50});
  assert.throws(()=>form.convert({title:'年终抽奖',form:'coins',coins:50,playerIds:[x]}),/至少要选 2 位/);
  const title=renderer.root.findAll(n=>n.type==='label'&&text(n).startsWith('抽奖名称'))[0].findByType('input');
  await act(()=>title.props.onChange({target:{value:'年终抽奖'},currentTarget:{value:'年终抽奖'}}));
  const boxes=renderer.root.findAll(n=>n.type==='input'&&n.props.type==='checkbox');
  await act(()=>boxes[0].props.onChange({target:{checked:true}}));await act(()=>boxes[1].props.onChange({target:{checked:true}}));
  await submit();assert.equal(calls.at(-1).action,'treasureLottery');
  const shown=text(renderer.toJSON());assert.ok(shown.includes('天机轮盘')&&shown.includes('年终抽奖'),'the wheel opens on the draw just made');assert.ok(shown.includes('天机流转'));
  assert.equal(renderer.root.findAll(n=>n.type==='path'&&n.props.d?.startsWith('M170 170')).length,2,'a slice for each member in the draw');}
 await mount({busy:true});assert.ok(buttons().filter(b=>b.props['aria-haspopup']==='dialog').every(b=>b.props.disabled));await expand('宗主管理');assert.ok(button('添加宝物').props.disabled);assert.ok(button('调整羽币').props.disabled);assert.ok(buttons().filter(b=>text(b).includes('确认完成')).every(b=>b.props.disabled));
 await mount({mode:'member',fail:true});await viewProduct('虚构礼品 · 羽毛球挂件');await click('兑换 · 20 羽币');await submit();assert.ok(renderer.root.findAll(n=>n.props.role==='alert').some(n=>text(n).includes('保存失败')));assert.equal(renderer.root.findAllByType('form').length,1,'Failure keeps confirmation available for recovery');
 await mount({mode:'member'});await expand('羽币奖励规则');let rules=text(renderer.toJSON());
 assert.ok(rules.includes('连续到场')&&rules.includes('连续 4 场积分赛')&&rules.includes('20 羽币')&&rules.includes('被报告迟到'),'the streak reward and its rules are explained');
 assert.equal(button('调整连续到场奖励'),undefined,'members cannot change the streak reward');
 for(const mode of ['admin',undefined]){await mount(mode?{mode}:{});await expand('羽币奖励规则');await click('调整连续到场奖励');const streakForm=forms.at(-1);
  assert.equal(streakForm.action,'treasureStreakReward');assert.equal(streakForm.values.coins,20);assert.ok(streakForm.fields.some(f=>f.key==='coins'&&f.min===0));assert.deepEqual(streakForm.convert({coins:'30'}),{coins:30});assert.ok(streakForm.description.includes('已经发出的连续到场奖励不变'))}
 await mount({mode:'member'});await click('道缘礼物');await viewProduct('虚构礼物 · 同心玉佩');assert.ok(button('请选择收礼球友').props.disabled);
 const receiver=renderer.root.findByProps({'aria-label':'礼物接收人'});assert.ok(!receiver.findAllByType('option').some(o=>o.props.value==='fixture-player-1'));
 await act(()=>receiver.props.onChange({target:{value:'fixture-player-2'}}));await act(()=>renderer.root.findByProps({'aria-label':'赠礼留言'}).props.onChange({target:{value:'好搭档'}}));assert.ok(text(renderer.toJSON()).includes('道缘 +10'));
 await click('赠送 · 10 羽币');form=forms.at(-1);assert.equal(form.title,'确认赠送');assert.ok(form.description.includes('虚构副宗主丙'));assert.ok(form.description.includes('即时送达'));assert.ok(form.description.includes('好搭档'));await submit();assert.equal(calls.at(-1).payload.giftTo,'fixture-player-2');assert.equal(calls.at(-1).payload.message,'好搭档');await expand('我的兑换');assert.ok(text(renderer.toJSON()).includes('已完成'));
 // 储物戒: the gifted horn waits for the member; using it writes their own text.
 await mount({mode:'member'});const ring=renderer.root.findByProps({'aria-labelledby':'ts-ring-title'});
 const ringTabs=ring.findAllByType('button').filter(b=>b.props['aria-pressed']!==undefined).map(b=>[text(b).replace(/\d+$/,''),b.props['aria-pressed']]);
 assert.deepEqual(ringTabs.filter(([label])=>label!=='灵符'),[['灵环',false],['法宝',true]],'灵环、灵符 and 法宝 share the ring; a waiting horn opens 法宝');
 assert.equal(renderer.root.findAllByProps({id:'fbp-title'}).length,0,'no separate backpack section');
 assert.ok(text(ring).includes('储物戒')&&text(ring).includes('1 件待使用')&&text(ring).includes('虚构宗主甲 所赠')&&text(ring).includes('虚构留言'));
 assert.ok(text(ring).includes('虚构礼品 · 羽毛球挂件 × 1')&&text(ring).includes('自己兑换')&&text(ring).includes('待宗主发放'),'own redemptions are held too');
 // 灵符只在储物戒里使用（宝阁的符箓柜台只读），这里点的是储物戒里传音玉简的「使用」。
 await act(()=>{const b=ring.findAllByType('button').find(b=>text(b)==='使用');assert.ok(b&&!b.props.disabled,'ring 使用 must be enabled');b.props.onClick()});assert.ok(button('请填写玉简内容').props.disabled);
 await act(()=>renderer.root.findByProps({'aria-label':'玉简内容'}).props.onChange({target:{value:'虚构传音'}}));
 await click('开始传音 1 小时');form=forms.at(-1);assert.equal(form.action,'treasureHornUse');assert.ok(form.description.includes('虚构传音'));
 await submit();assert.deepEqual(calls.at(-1),{action:'treasureHornUse',payload:{orderId:form.values.orderId,hornText:'虚构传音'}});
 assert.equal(renderer.root.findByProps({'aria-labelledby':'ts-ring-title'}).findAllByType('button').some(b=>text(b)==='使用'),false,'a used horn cannot be used again');assert.ok(text(renderer.toJSON()).includes('“虚构传音”'));
 // Horns can be given away from the shop: no text, the receiver writes it.
 await mount({mode:'member'});await click('传音玉简');await viewProduct('虚构传音玉简');
 await act(()=>renderer.root.findByProps({'aria-label':'礼物接收人'}).props.onChange({target:{value:'fixture-player-2'}}));
 assert.equal(renderer.root.findAllByProps({'aria-label':'玉简内容'}).length,0,'the giver writes no banner text');
 await click('赠送 1 小时 · 10 羽币');form=forms.at(-1);assert.equal(form.title,'确认赠送');assert.ok(form.description.includes('储物戒'));
 await submit();assert.deepEqual(calls.at(-1).payload,{productId:form.values.productId,quantity:1,expectedPrice:10,hornHours:1,giftTo:'fixture-player-2',message:'',expectedAffinity:10});
 // 化名符: bought for oneself with a name; a name that is too long cannot be submitted.
 await mount({mode:'member'});await click('化名符');await viewProduct('虚构化名符');assert.ok(button('请填写化名').props.disabled);
 await act(()=>renderer.root.findByProps({'aria-label':'化名'}).props.onChange({target:{value:'一二三四五六七八九十一二三'}}));assert.ok(button('最多 12 个字').props.disabled);
 await act(()=>renderer.root.findByProps({'aria-label':'化名'}).props.onChange({target:{value:'虚构剑客'}}));assert.ok(text(renderer.toJSON()).includes('原名 我'));
 await click('化名 3 天 · 60 羽币');form=forms.at(-1);assert.equal(form.title,'确认化名');assert.ok(form.description.includes('虚构剑客')&&form.description.includes('自动恢复'));
 await submit();assert.deepEqual(calls.at(-1).payload,{productId:form.values.productId,quantity:1,expectedPrice:60,hornHours:72,hornText:'虚构剑客'});
 console.log('PASS treasure shop UI: 化名符 purchase, storage ring and gifted horns, streak reward rules and owner/admin setting, quantity/total confirmation and expected price, strict payloads, insufficient balance, owner-only management, required reason, pending refund, busy state and failed write recovery');
}finally{if(renderer)await act(()=>renderer.unmount());globalThis.IS_REACT_ACT_ENVIRONMENT=previous}
