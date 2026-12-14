// 真正的提醒中心与筛选、阅读交互。以回放组件收到的战报为断言边界，不在这里播放动画。
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import {create} from 'react-test-renderer';

mkdirSync('.test-output',{recursive:true});
const outfile=resolve('.test-output/pet-attack-notifications-ui.mjs');
await build({entryPoints:['app/notification-settings.tsx'],outfile,bundle:true,platform:'node',format:'esm',jsx:'automatic',
 alias:{'@':resolve('.')},external:['react','react/*','react-dom','react-dom/*','lucide-react'],loader:{'.css':'empty'},plugins:[{name:'pet-notices',setup(b){
 const modules={
  '@/components/ui/dialog':`export const Dialog=()=>null,DialogContent=Dialog,DialogHeader=Dialog,DialogTitle=Dialog,DialogDescription=Dialog;`,
  './pet-battle':`import {createElement as h} from 'react';
   export const PetBattleReplay=({log,onClose})=>h('button',{onClick:onClose},'回放：'+log.attackerName);`,
  '../lib/client/push-notifications':`
   export const pushStateChanged='fixture-change',pushSupport=()=>'unsupported',notificationConfig=async()=>window.fixture.config;
   export const notificationRequest=async(account,action,payload)=>{
    window.fixture.requests.push({account,action,payload});
    if(window.fixture.failing)throw new Error('暂时无法保存');
   };
   export const syncPushAccount=async()=>null,enablePush=()=>{},localPushSubscription=()=>null;`,
  'sonner':`export const toast={info:m=>window.fixture.messages.push(m)};`
 };
 b.onResolve({filter:/.*/},a=>Object.hasOwn(modules,a.path)?{path:a.path,namespace:'stub'}:undefined);
 b.onLoad({filter:/.*/,namespace:'stub'},a=>({loader:'js',contents:modules[a.path]}));
}}]});
const Settings=(await import(pathToFileURL(outfile).href)).default;
const saved=Object.fromEntries(['window','document','IS_REACT_ACT_ENVIRONMENT'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
const n={id:'pet-attack:1',kind:'petAttack',battleId:'same',createdAt:1700000000000,readAt:null,
 defenders:['渺渺','云团'],attackers:['雷纹白虎','沧澜灵鲤'],attackerId:'other',won:true};
const archived={...n,createdAt:n.createdAt-3000,id:'pet-attack:2',won:false};
const log={id:n.battleId,side:1,at:n.createdAt,attacker:{playerId:'other'},attackerName:'松风'};
const battles=[{...log,attackerName:'错误：自己出征',side:0},{...log,attackerName:'错误：同编号',attacker:{playerId:'third'}},log];
const fixture={requests:[],messages:[],failing:false,config:{unread:2,items:[n,archived],preferences:{},configured:false}};
globalThis.window={fixture,addEventListener(){},removeEventListener(){}};
globalThis.document=Object.assign(new EventTarget(),{visibilityState:'visible'});globalThis.IS_REACT_ACT_ENVIRONMENT=true;
let ui,refreshes=0;
const text=x=>typeof x==='string'?x:Array.isArray(x)?x.map(text).join(''):x?.children?text(x.children):'';
const click=async pattern=>{
 const btn=ui.root.findAllByType('button').find(node=>pattern.test(text(node)));assert.ok(btn,String(pattern));
 await act(async()=>{btn.props.onClick();await new Promise(r=>setTimeout(r,0))});
};
try{
 await act(async()=>{ui=create(React.createElement(Settings,{accountId:'member',battles,refreshBattles:async()=>{refreshes++;return battles}}))});
 const all=()=>text(ui.toJSON());
 assert.match(all(),/2 条未读/);assert.match(all(),/渺渺、云团/);assert.match(all(),/松风 · 雷纹白虎、沧澜灵鲤/);
 assert.doesNotMatch(all(),/错误/);
 fixture.failing=true;await click(/^全部已读$/);
 assert.match(all(),/暂时无法保存/);assert.match(all(),/2 条未读/);
 fixture.failing=false;await click(/守家成功/);assert.match(all(),/回放：松风/);assert.match(all(),/1 条未读/);
 assert.equal(refreshes,0);
 assert.deepEqual(fixture.requests.at(-1),{account:'member',action:'read',payload:{id:n.id}});
 await click(/^回放/);await click(/守家成功/);await click(/^回放/);assert.match(all(),/1 条未读/);
 await click(/^未读$/);assert.doesNotMatch(all(),/守家成功/);
 await click(/守家失利/);assert.equal(refreshes,1);assert.match(fixture.messages.at(-1),/战报已过期/);
 assert.match(all(),/所有提醒都已读完/);await click(/^全部$/);assert.match(all(),/战报已过期/);
 assert.doesNotMatch(all(),/回放：/);assert.match(all(),/云团/);
 await click(/守家失利/);assert.equal(refreshes,1,'已确认过期不重复取数');
 // 旧提醒在暂停前已加载，但点击时服务端已拒绝。同步页面且不打开本地战报。
 fixture.failing=true;
 fixture.config={...fixture.config,unread:1,items:[{id:'event:1',kind:'changes',createdAt:n.createdAt,readAt:null,title:'场次调整',body:'时间变更',eventId:'test',tab:'overview'}]};
 await click(/守家成功/);assert.doesNotMatch(all(),/回放：|守家成功|守家失利/);
 assert.match(all(),/场次调整/);assert.match(all(),/1 条未读/);
 assert.equal(refreshes,2,'旧卡片被拒时同步灵宠园未读状态');
 fixture.config={...fixture.config,unread:2,items:[n,...fixture.config.items]};
 document.visibilityState='hidden';await act(async()=>{document.dispatchEvent(new Event('visibilitychange'))});
 assert.doesNotMatch(all(),/守家成功/);
 document.visibilityState='visible';await act(async()=>{document.dispatchEvent(new Event('visibilitychange'))});
 assert.match(all(),/守家成功/);assert.match(all(),/场次调整/);assert.match(all(),/2 条未读/);
 console.log('PASS 灵宠提醒中心：守家身份与同编号战报、未读筛选、重复阅读、失败状态、缺失时单次刷新');
}finally{
 if(ui)await act(()=>ui.unmount());
 for(const [key,d] of Object.entries(saved)){if(d)Object.defineProperty(globalThis,key,d);else delete globalThis[key]}
}
