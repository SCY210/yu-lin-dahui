import assert from 'node:assert/strict';
import {build} from 'esbuild';import {mkdirSync} from 'node:fs';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';import React,{act} from 'react';import renderer from 'react-test-renderer';

// 新玩法教程 (app/new-feature-tour.tsx): shown once per account on this device, waiting while another popup is open. The popup is
// the four 灵宠大赛 pages (2026-12-15; app/club-app.tsx shows it only while a 大赛 is on); the 灵宠园 button shows those, then the
// two 斗法人机 pages with the owner's rewards, the three 斗法场地 pages with the odds from the owner's settings and the older four (约战匹配, 出招和克制, 悟道丹 with the live
// price, 秘术). 跳过 or 知道了 or 去大赛页 all mark it seen.
mkdirSync('.test-output',{recursive:true});
await build({stdin:{contents:"export {default,TourButton} from './app/new-feature-tour.tsx';export {tourSeen} from './lib/client/feature-tour.ts';",resolveDir:resolve('.'),loader:'ts'},outfile:'.test-output/new-feature-tour-ui.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',alias:{'@':resolve('.')},external:['react','react/*'],loader:{'.css':'empty'},plugins:[{name:'tour-shell',setup(b){b.onResolve({filter:/components\/ui\/dialog$/},()=>({path:'dialog',namespace:'tour-shell'}));b.onLoad({filter:/.*/,namespace:'tour-shell'},()=>({loader:'js',contents:"import {createElement as h} from 'react';export const Dialog=({open,children,onOpenChange})=>open?h('section',{role:'dialog',onOpenChange},children):null;export const DialogContent=({children})=>h('article',null,children);export const DialogHeader=({children})=>children;export const DialogTitle=({children})=>h('h2',null,children);export const DialogDescription=({children})=>h('p',null,children);"}))}}]});
const store=new Map();globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
const {default:TourPopup,TourButton,tourSeen}=await import(pathToFileURL(resolve('.test-output/new-feature-tour-ui.mjs')).href);
const prior=globalThis.IS_REACT_ACT_ENVIRONMENT;globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const text=n=>typeof n==='string'||typeof n==='number'?String(n):Array.isArray(n)?n.map(text).join(''):n?.children?.map(text).join('')??'';
let ui;const page=()=>text(ui.toJSON()),button=s=>ui.root.findAllByType('button').find(b=>text(b)===s);
const wisdom={name:'悟道丹',price:45,limit:60};
try{
 // 宗主把熔岩炎狱的权重调到 24：合计 112，熔岩 21.4%，平地 10.7%
 const fields={off:false,fixed:null,weights:{plain:12,lava:24,tide:12,thunder:12,gale:12,earth:12,battlefield:6,mist:6,leyline:6,moonlit:6,chaos:2,tribulation:2}};
 // 灵蛋召唤（2026-12-21）：弹窗只讲召唤两页，数值读服务端下发的 summon；没有 summon（旧数据）就不弹
 const summon={price:100,ten:10,pity:40,odds:[{rarity:'R',rate:62},{rarity:'SR',rate:30},{rarity:'SSR',rate:6.5},{rarity:'SP',rate:1.5}]};
 let opened=0;const popup=(props={})=>React.createElement(TourPopup,{accountId:'acc-1',wisdom,fields,summon,blocked:false,onOpen:()=>opened++,...props});
 await act(()=>{ui=renderer.create(popup({blocked:true}))});assert.equal(ui.toJSON(),null,'waits while another popup is open');
 await act(()=>ui.update(popup({summon:undefined})));assert.equal(ui.toJSON(),null,'旧数据里没有召唤就不弹');
 await act(()=>ui.update(popup()));
 assert.ok(page().includes('灵宠新玩法 · 1/2'));assert.ok(page().includes('灵蛋召唤')&&page().includes('全部停售')&&page().includes('十连 1000')&&page().includes('第 40 次必出'));assert.ok(!button('上一步'));
 await act(()=>button('下一步').props.onClick());
 assert.ok(page().includes('2/2')&&page().includes('召唤规则')&&page().includes('SP 1.5%')&&page().includes('限定灵宠召不出来')&&page().includes('得 50 灵兽币'));
 assert.ok(!button('下一步')&&!button('跳过'));assert.equal(tourSeen('acc-1'),false);
 await act(()=>button('去召唤').props.onClick());assert.equal(opened,1);assert.equal(ui.toJSON(),null);assert.equal(tourSeen('acc-1'),true);
 await act(()=>ui.unmount());
 await act(()=>{ui=renderer.create(popup())});assert.equal(ui.toJSON(),null,'once per account on this device');await act(()=>ui.unmount());
 // another account on the same phone sees it; 跳过 counts as seen; on the 灵宠园 itself there is no 「去召唤」
 await act(()=>{ui=renderer.create(popup({accountId:'acc-2',onOpen:undefined}))});assert.ok(page().includes('1/2'));
 await act(()=>button('跳过').props.onClick());assert.equal(tourSeen('acc-2'),true);assert.equal(ui.toJSON(),null);await act(()=>ui.unmount());
 // the 灵宠园 button with 召唤: the two 召唤 pages come first, then the rest
 await act(()=>{ui=renderer.create(React.createElement(TourButton,{wisdom,fields,summon}))});
 await act(()=>button('新玩法教程').props.onClick());assert.ok(page().includes('1/18')&&page().includes('灵蛋召唤'));
 await act(()=>button('下一步').props.onClick());await act(()=>button('下一步').props.onClick());assert.ok(page().includes('3/18')&&page().includes('灵宠大赛'));
 await act(()=>ui.unmount());
 // the 灵宠园 button: again any time, the 大赛 pages, then the 斗法人机 pages, the 斗法场地 pages and the older four
 const bots={win:[8,20,40],fine:[3,6,12]};
 await act(()=>{ui=renderer.create(React.createElement(TourButton,{wisdom,fields,bots}))});assert.ok(!page().includes('1/16'));
 await act(()=>button('新玩法教程').props.onClick());assert.ok(page().includes('1/16')&&page().includes('灵宠大赛'));
 for(let i=0;i<4;i++)await act(()=>button('下一步').props.onClick());
 assert.ok(page().includes('5/16')&&page().includes('斗法人机')&&page().includes('人机傀儡')&&page().includes('简单低 4 级')&&page().includes('困难高 2 级')&&page().includes('等 20 分钟'));
 await act(()=>button('下一步').props.onClick());
 assert.ok(page().includes('6/16')&&page().includes('简单 8、普通 20、困难 40')&&page().includes('简单 3、普通 6、困难 12')&&page().includes('只扣到 0'),'bot rewards the owner set');
 await act(()=>button('下一步').props.onClick());
 assert.ok(page().includes('7/16')&&page().includes('斗法场地')&&page().includes('开打那一刻才揭晓'));
 await act(()=>button('下一步').props.onClick());
 assert.ok(page().includes('8/16')&&page().includes('熔岩炎狱')&&page().includes('21.4%')&&page().includes('10.7%'),'odds from the owner settings');
 await act(()=>button('下一步').props.onClick());assert.ok(page().includes('9/16')&&page().includes('+6%')&&page().includes('-5%')&&page().includes('场地得利'));
 await act(()=>button('下一步').props.onClick());assert.ok(page().includes('10/16')&&page().includes('开始匹配')&&page().includes('最多等 3 分钟'));
 await act(()=>button('下一步').props.onClick());assert.ok(page().includes('11/16')&&page().includes('克制 ×1.3')&&page().includes('离开房间超过 20 秒算认输'));
 await act(()=>button('下一步').props.onClick());assert.ok(page().includes('45 灵兽币一颗，最多存 60 颗'),'the price the owner set');assert.ok(page().includes('修满一招共 10 颗'));
 await act(()=>button('下一步').props.onClick());
 assert.ok(page().includes('13/16')&&page().includes('三昧真火')&&page().includes('九霄神雷')&&page().includes('伤害 ×2.9，会心几率 45%'),'the six 秘术 with Lv.1 and Lv.5');
 await act(()=>button('下一步').props.onClick());
 assert.ok(page().includes('14/16')&&page().includes('吞焰祸斗')&&page().includes('雷泽夔牛')&&page().includes('异兽灵蛋'),'the five new pets');
 await act(()=>button('下一步').props.onClick());
 assert.ok(page().includes('15/16')&&page().includes('灵兽世界')&&page().includes('进入灵兽世界')&&page().includes('不产灵兽币'),'灵兽世界');
 await act(()=>button('下一步').props.onClick());
 assert.ok(page().includes('16/16')&&page().includes('天机有变：打球与灵宠，自此各修各的')&&page().includes('每携带满一天，陪伴进度加 2')&&page().includes('在孵化巢里每满一天，孵化进度加 1')&&page().includes('不会扣回'),'打球与灵宠分开 last (2026-12-18)');
 assert.ok(!button('去灵宠园')&&!button('去大赛页'));
 await act(()=>button('知道了').props.onClick());assert.ok(!page().includes('灵宠新玩法'));
 await act(()=>ui.unmount());
 await act(()=>{ui=renderer.create(React.createElement(TourButton,{wisdom,fields:{...fields,off:true}}))});await act(()=>button('新玩法教程').props.onClick());
 for(let i=0;i<7;i++)await act(()=>button('下一步').props.onClick());
 assert.ok(page().includes('8/16')&&page().includes('宗主暂时关掉了场地'),'says so when the owner turned fields off');
 await act(()=>ui.unmount());
 console.log('PASS new feature tour ui: 灵宠大赛 popup once per account, waits for other popups, skip, opens the 大赛 page; the 灵宠园 button adds the 斗法人机 pages with the owner rewards, the 斗法场地 pages with the owner odds and the off notice, then the older four, live price, 秘术 table');
}finally{globalThis.IS_REACT_ACT_ENVIRONMENT=prior}
