// Real React components with isolated responses and fictional bills; never contacts production.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React from 'react';
import renderer,{act} from 'react-test-renderer';
mkdirSync('.test-output',{recursive:true});
writeFileSync('.test-output/home-fee-entry.ts',"export {default as ReminderButton} from '../app/reminder-button';export {default as HomeUnpaid} from '../app/home-unpaid';export {default as MyFeeList} from '../app/my-fee-list';export {default as HomeFeesOwed} from '../app/home-fees-owed';export {feeOverdueAt} from '../lib/fee-reminder-schedule';");
await build({entryPoints:['.test-output/home-fee-entry.ts'],outfile:'.test-output/home-fee-ui.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',external:['react','react/*','react-dom','react-dom/*','lucide-react','sonner'],loader:{'.css':'empty'}});
const {ReminderButton,HomeUnpaid,MyFeeList,HomeFeesOwed,feeOverdueAt}=await import(pathToFileURL(resolve('.test-output/home-fee-ui.mjs')).href);
const original={fetch:globalThis.fetch,document:globalThis.document,setInterval:globalThis.setInterval,clearInterval:globalThis.clearInterval,act:globalThis.IS_REACT_ACT_ENVIRONMENT};
const requests=[],listeners=new Map(),timers=new Map();let nextTimer=0,ui;
globalThis.document={visibilityState:'visible',addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:(name,fn)=>{if(listeners.get(name)===fn)listeners.delete(name)}};
globalThis.setInterval=fn=>{const id=++nextTimer;timers.set(id,fn);return id};globalThis.clearInterval=id=>timers.delete(id);
globalThis.fetch=url=>new Promise((resolve,reject)=>requests.push({url,resolve,reject}));globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const mount=async(Component,props)=>{if(ui)await act(()=>ui.unmount());await act(async()=>{ui=renderer.create(React.createElement(Component,props))})};
const reply=async(index,accountId,unread)=>{await act(async()=>{requests[index].resolve({ok:true,json:async()=>({accountId,unread})})})};
const text=node=>typeof node==='string'?node:(Array.isArray(node)?node:node?.children??[]).map(text).join('');
try{
 await mount(ReminderButton,{refreshKey:'home',onOpen(){}});assert.equal(ui.toJSON(),null);assert.equal(requests.length,0,'onboarding has no account or reminder request');
 let opened=0;await mount(ReminderButton,{accountId:'alice',refreshKey:'home',onOpen:()=>opened++});assert.equal(requests.length,1);assert.equal(requests[0].url,'/api/notifications?unread=1');
 await act(()=>listeners.get('visibilitychange')());assert.equal(requests.length,2);await reply(1,'alice',1);await reply(0,'alice',9);assert.match(ui.root.findByType('button').props['aria-label'],/1 条未读/,'late responses cannot overwrite newer counts');
 await act(()=>ui.root.findByType('button').props.onClick());assert.equal(opened,1);
 await act(()=>listeners.get('visibilitychange')());await act(async()=>ui.update(React.createElement(ReminderButton,{accountId:'bob',refreshKey:'home',onOpen(){}})));assert.equal(ui.root.findByType('button').props['aria-label'],'提醒','switching accounts immediately hides the previous count');
 await reply(2,'alice',50);assert.equal(ui.root.findByType('button').props['aria-label'],'提醒');await reply(3,'bob',105);assert.ok(text(ui.toJSON()).includes('99+'));
 await act(()=>listeners.get('visibilitychange')());await act(async()=>requests[4].reject(new Error('Fixture offline')));assert.match(ui.root.findByType('button').props['aria-label'],/105 条未读/);
 document.visibilityState='hidden';await act(()=>[...timers.values()][0]());assert.equal(requests.length,5);document.visibilityState='visible';await act(()=>[...timers.values()][0]());await reply(5,'alice',4);assert.match(ui.root.findByType('button').props['aria-label'],/105 条未读/);
 await act(()=>listeners.get('visibilitychange')());await reply(6,'bob',0);assert.equal(ui.root.findByType('button').props['aria-label'],'提醒');
 await act(()=>ui.unmount());ui=null;assert.equal(timers.size,0);assert.equal(listeners.size,0);
 assert.match(readFileSync('app/reminder-button.css','utf8'),/@media\(prefers-reduced-motion:reduce\).*animation:none/);
 const bill=(playerId,total)=>({playerId,total,court:total,ball:0,other:0,minutes:60}),split=(id,version,bills)=>({id,eventId:'e',version,bills,created:version,confirmed:true,total:600,subsidy:0,unallocated:0,detail:[],reason:'Fixture'});
 const old=split('v1',1,[bill('p1',300)]),latest=split('v2',2,[bill('friend',300)]),props={settlements:[old,latest],payments:[],players:[{id:'p1',ownerId:'alice',name:'Fictional Alice'},{id:'friend',ownerId:'alice',name:'Fictional Friend'}],me:{id:'alice',playerId:'p1'},events:[{id:'e',title:'Fictional activity'}],onOpen:id=>requests.push(id)};
 await mount(HomeUnpaid,props);assert.ok(text(ui.toJSON()).includes('有 1 场活动还没付款'));assert.ok(text(ui.toJSON()).includes('代 Fictional Friend 付'));await act(()=>ui.root.findByType('button').props.onClick());assert.equal(requests.at(-1),'e');
 await act(async()=>ui.update(React.createElement(HomeUnpaid,{...props,payments:[{eventId:'e',playerId:'friend',cents:300}]})));assert.equal(ui.toJSON(),null,'paying the latest bill hides the card');
 await mount(MyFeeList,{settlements:[old,latest],playerId:'p1',eventName:id=>id,onOpen(){}});assert.equal(ui.root.findAllByType('button').length,0,'the newer version removes the old member bill');
 await mount(MyFeeList,{settlements:[old],playerId:'p1',payments:[{eventId:'e',playerId:'p1',cents:300}],eventName:id=>id,onOpen(){}});assert.ok(text(ui.toJSON()).includes('已付款'));
 
 const confirmed=Date.parse('2026-10-20T08:00:00Z'),late=feeOverdueAt(confirmed),marked=[];
 const owedSplit={...split('t1',1,[]),created:confirmed,transfers:[{from:'p2',to:'p1',cents:450},{from:'p3',to:'p1',cents:300},{from:'p1',to:'p4',cents:200}]};
 const owed={settlements:[owedSplit],payments:[],players:[{id:'p1',name:'Fictional Alice'},{id:'p2',name:'Fictional Bob'},{id:'p3',name:'Fictional Carol'},{id:'p4',name:'Fictional Dan'}],me:{playerId:'p1'},admin:false,now:late-1,
  events:[{id:'e',title:'Fictional activity',status:'ended'}],onOpen:id=>requests.push(id),onMarkTransfers:list=>marked.push(...list)};
 await mount(HomeFeesOwed,owed);let shown=text(ui.toJSON());
 assert.ok(shown.includes('等你收款：1 场活动')&&shown.includes('Fictional Bob')&&shown.includes('Fictional Carol')&&!shown.includes('Fictional Dan'),'the receiver sees who still owes them, not their own outgoing transfer');
 assert.ok(!shown.includes('已提醒 3 次')&&!shown.includes('提醒 3 次仍未付款'),'not overdue yet, and members never see the overdue card');
 await act(()=>ui.root.findAllByType('button').find(b=>text(b.props.children).includes('全部标记已收到')).props.onClick());
 assert.deepEqual(marked.map(t=>[t.from,t.to,t.settlementId]),[['p2','p1','t1'],['p3','p1','t1']]);
 await act(async()=>ui.update(React.createElement(HomeFeesOwed,{...owed,now:late,payments:[{eventId:'e',playerId:'p3',cents:300,to:'p1'}]})));shown=text(ui.toJSON());
 assert.ok(shown.includes('已提醒 3 次仍未付')&&!shown.includes('Fictional Carol'),'overdue after the automatic reminders; a marked transfer disappears');
 await act(async()=>ui.update(React.createElement(HomeFeesOwed,{...owed,now:late,admin:true,me:{playerId:'p9'}})));shown=text(ui.toJSON());
 assert.ok(shown.includes('提醒 3 次仍未付款')&&shown.includes('Fictional Bob · €4.50')&&shown.includes('Fictional Alice · €2.00')&&!shown.includes('等你收款'),'administrators see every overdue payer');
 await act(()=>ui.root.findByType('button').props.onClick());assert.equal(requests.at(-1),'e');
 await act(async()=>ui.update(React.createElement(HomeFeesOwed,{...owed,now:late,admin:true,events:[{id:'e',title:'Fictional activity',status:'cancelled'}]})));assert.equal(ui.toJSON(),null,'cancelled activities are not listed');
 // Home shows one summary per card that opens the money page; the page lists everyone. A payer waiting on me is not
 // repeated in the overdue card.
 const many=Array.from({length:9},(_,i)=>({id:'q'+i,name:'Fictional Q'+i})),three=['e','f','g'].map((eventId,k)=>({...split('t'+eventId,1,[]),eventId,created:confirmed,transfers:many.map(p=>({from:p.id,to:'p1',cents:100+k}))}));
 let pages=0;const full={...owed,settlements:three,players:[...owed.players,...many],now:late,admin:true,events:['e','f','g'].map(id=>({id,title:'Fictional '+id,status:'ended'}))};
 await mount(HomeFeesOwed,{...full,onOpenAll:()=>pages++});shown=text(ui.toJSON());
 assert.ok(shown.includes('等你收款：3 场活动')&&shown.includes('9 人未付 · €27.27')&&shown.includes('其中 27 笔已提醒 3 次仍未付')&&!shown.includes('Fictional Q0'),'home: counts and the total only');
 assert.ok(!shown.includes('提醒 3 次仍未付款'),'payers already waiting on me are not listed again as overdue');
 await act(()=>ui.root.findByType('button').props.onClick());assert.equal(pages,1);
 await mount(HomeFeesOwed,full);shown=text(ui.toJSON());assert.ok(shown.includes('Fictional Q8')&&shown.includes('Fictional g'),'the money page lists every payer of every activity');
 const twoBills={...props,settlements:[latest,{...latest,id:'w2',eventId:'w'}],events:[{id:'e',title:'Fictional activity'},{id:'w',title:'Fictional second'}]};
 await mount(HomeUnpaid,{...twoBills,onOpenAll:()=>pages++});shown=text(ui.toJSON());assert.ok(shown.includes('有 2 场活动还没付款')&&shown.includes('合计 €6.00')&&shown.includes('去付款'));await act(()=>ui.root.findByType('button').props.onClick());assert.equal(pages,2);
 await mount(HomeUnpaid,{...props,onOpenAll:()=>pages++});assert.ok(text(ui.toJSON()).includes('代 Fictional Friend 付'),'a single activity still shows in full on home');
 console.log('PASS home fee/reminder UI: receivables, overdue tags and admin overdue card, home summaries and the money page, onboarding, latest response wins, account isolation, 99+, failure preservation, visible-only refresh, cleanup/reduced motion, latest bills, proxy navigation, paid and removed hiding');
}finally{if(ui)await act(()=>ui.unmount());Object.assign(globalThis,{fetch:original.fetch,document:original.document,setInterval:original.setInterval,clearInterval:original.clearInterval,IS_REACT_ACT_ENVIRONMENT:original.act})}
