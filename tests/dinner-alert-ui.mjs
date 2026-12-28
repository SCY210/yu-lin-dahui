// Real 赛后聚餐 popup with fictional dinners and stubbed requests; never contacts production.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import renderer from 'react-test-renderer';

mkdirSync('.test-output',{recursive:true});
writeFileSync('.test-output/dinner-alert-entry.ts',"export {default as DinnerAlert} from '../app/dinner-alert';export {default as EventDinner} from '../app/event-dinner';export {dinnerSignature} from '../lib/client/dinner-notices';");
const shell=`import {createElement as h} from 'react';const box=({children})=>h('section',null,children);const heading=({children})=>h('h2',null,children);`;
await build({entryPoints:['.test-output/dinner-alert-entry.ts'],outfile:'.test-output/dinner-alert-ui.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',alias:{'@':resolve('.')},external:['react','react/*','react-dom','react-dom/*','lucide-react'],loader:{'.css':'empty'},plugins:[{name:'dialog',setup(b){
 b.onResolve({filter:/components\/ui\/dialog$/},()=>({path:'dialog',namespace:'dinner-ui'}));
 b.onResolve({filter:/^\.\/(automatic-modal|avatar|bill-photos)$/},a=>({path:a.path,namespace:'dinner-ui'}));
 b.onLoad({filter:/.*/,namespace:'dinner-ui'},a=>({loader:'js',contents:a.path==='./automatic-modal'?'export const useOtherInteractiveDialog=()=>globalThis.__dinnerOther??false;'
  :a.path==='dialog'?shell+`export const Dialog=({open,children,onOpenChange})=>open?h('div',{'data-close':()=>onOpenChange(false)},children):null;export const DialogContent=box,DialogHeader=box,DialogTitle=heading,DialogDescription=box;`:'export const Avatar=()=>null;export default()=>null;'}));
}}]});
const listeners=new Map(),priorDocument=globalThis.document,priorFetch=globalThis.fetch,priorAct=globalThis.IS_REACT_ACT_ENVIRONMENT;
let stored=[],reads=[],asked=0,broken=false;
globalThis.fetch=async(url,init)=>{
 if(init?.method==='POST'){const body=JSON.parse(init.body);reads.push(body.id);stored=stored.filter(n=>n.id!==body.id);return Response.json({ok:true})}
 assert.equal(url,'/api/notifications?dinner=1');asked++;return broken?Response.json({error:'x'},{status:500}):Response.json({accountId:'me',notices:stored});
};
const {DinnerAlert,EventDinner,dinnerSignature}=await import(pathToFileURL(resolve('.test-output/dinner-alert-ui.mjs')).href);
globalThis.document={visibilityState:'visible',addEventListener:(name,f)=>listeners.set(name,f),removeEventListener:name=>listeners.delete(name)};
globalThis.IS_REACT_ACT_ENVIRONMENT=true;let ui;
const text=node=>typeof node==='string'?node:(Array.isArray(node)?node:node?.children??[]).map(text).join('');
const button=label=>ui.root.findAllByType('button').find(b=>text(b).includes(label));
const now=Date.now(),time=now+3600000,bill={id:'bill',playerId:'payer',cents:8450,note:'',at:now,shares:[]};
const event=dinner=>({id:'event',title:'Fictional game',status:'ended',start:now-7200000,end:now-3600000,creatorId:'x',dinner:{createdAt:now,open:true,places:[{id:'A',name:'Noodles'},{id:'B',name:'Grill'}],time,note:'',entries:[{playerId:'pme',guests:0,at:1},{playerId:'payer',guests:0,at:2}],...dinner}});
const place=(id,placeId='B')=>({id,eventId:'event',title:'聚餐定在 '+(placeId==='B'?'Grill':'Noodles'),createdAt:now,placeId,dinnerTime:time}),billed=(id='n-bill',billId='bill')=>({id,eventId:'event',title:'Payer 发了聚餐账单',createdAt:now+1,billId});
const opened=[],visits={current:new Map()};
const props=(dinner,extra={})=>{const events=[event(dinner)];return {accountId:'me',playerId:'pme',events,signature:dinnerSignature(events,now),visits,blocked:false,name:id=>'N-'+id,onOpen:id=>opened.push(id),...extra}};
const mount=async p=>{if(ui)await act(()=>ui.unmount());reads=[];asked=0;opened.length=0;await act(async()=>{ui=renderer.create(React.createElement(DinnerAlert,p))})};
const update=p=>act(async()=>{ui.update(React.createElement(DinnerAlert,p))});
try{
 // The place, then the bill once the first is closed; each is marked read.
 stored=[billed(),place('n-place')];await mount(props({selectedId:'B',bills:[bill]}));
 let shown=text(ui.toJSON());for(const part of ['聚餐定在 Grill','Fictional game','你已经接龙了'])assert.ok(shown.includes(part),part);assert.ok(!shown.includes('账单'));
 await act(async()=>button('知道了').props.onClick());assert.deepEqual(reads,['n-place']);
 shown=text(ui.toJSON());assert.ok(shown.includes('Payer 发了聚餐账单')&&/84[.,]50/.test(shown)&&shown.includes('N-payer 付的'),shown);
 await act(async()=>button('填我那份').props.onClick());assert.deepEqual(reads,['n-place','n-bill']);assert.deepEqual(opened,['event']);assert.equal(ui.toJSON(),null);
 // Someone not on the list is invited to join; the close control counts as an answer.
 stored=[place('n-place'),place('n-same')];await mount(props({selectedId:'B',entries:[]}));assert.ok(text(ui.toJSON()).includes('你还没接龙')&&button('去接龙'));
 await act(async()=>ui.root.findByProps({className:'app-dialog dinner-alert'}).parent.findAll(n=>n.props['data-close'])[0].props['data-close']());assert.deepEqual(reads,['n-place','n-same'],'the same place is not announced twice');assert.equal(ui.toJSON(),null);
 // Nothing for a place that is no longer the one, an amount already entered, or a deleted bill.
 stored=[place('stale','A'),billed(),billed('n-gone','gone')];await mount(props({selectedId:'B',bills:[{...bill,shares:[{playerId:'pme',cents:1,at:now}]}]}));assert.equal(ui.toJSON(),null);assert.deepEqual(reads,[]);
 // Waits behind another popup or dialog, then opens; once open, its own dialog does not hide it.
 stored=[place('n-place')];await mount(props({selectedId:'B'},{blocked:true}));assert.equal(ui.toJSON(),null);globalThis.__dinnerOther='manual';await update(props({selectedId:'B'}));assert.equal(ui.toJSON(),null);
 globalThis.__dinnerOther=false;await update(props({selectedId:'B'}));assert.ok(ui.toJSON());globalThis.__dinnerOther='manual';await update(props({selectedId:'B'}));assert.ok(ui.toJSON());globalThis.__dinnerOther=false;
 // Read again when the dinner changes, not on every refresh; a failed read is quiet and retried on return.
 const before=asked;await update(props({selectedId:'B',entries:[]}));assert.equal(asked,before);
 broken=true;await update(props({selectedId:'B',bills:[bill]}));assert.equal(asked,before+1);broken=false;stored=[billed()];await act(async()=>listeners.get('visibilitychange')());assert.equal(asked,before+2);assert.ok(text(ui.toJSON()).includes('账单'));
 // Arriving through a notice's link already answers what came before it.
 stored=[place('n-place')];await mount(props({selectedId:'B'},{visits:{current:new Map([['event',now+10]])}}));assert.equal(ui.toJSON(),null);assert.deepEqual(reads,['n-place']);
 // The dinner on the activity page carries the ids those links look for.
 await act(()=>ui.unmount());const ctx={data:{me:{playerId:'pme',id:'me',role:'member'},players:[]},busy:false,readOnly:false,name:id=>id,open(){},send(){},setDanger(){}};
 await act(async()=>{ui=renderer.create(React.createElement(EventDinner,{e:event({selectedId:'B',bills:[bill]}),ctx}))});
 assert.ok(ui.root.findAllByProps({id:'dinner-event'}).length&&ui.root.findAllByProps({id:'dinner-bill-bill'}).length);
 console.log('PASS dinner popup UI: place then bill, marked read, invitation to join, stale notices, waiting behind other popups, refresh and retry, links already followed');
}finally{if(ui)await act(()=>ui.unmount());globalThis.document=priorDocument;globalThis.fetch=priorFetch;globalThis.IS_REACT_ACT_ENVIRONMENT=priorAct}
