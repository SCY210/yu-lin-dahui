// 用虚构时钟验证红包弹窗、角标与宝阁记录，不访问任何网络。
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {build} from 'esbuild';
import React,{act} from 'react';
import {create} from 'react-test-renderer';

mkdirSync('.test-output',{recursive:true});
await build({entryPoints:['app/red-packet.tsx'],bundle:true,format:'esm',platform:'node',jsx:'automatic',
 outfile:'.test-output/red-packet-ui.mjs',external:['react','react/*'],loader:{'.css':'empty'},plugins:[{name:'dialog-shell',setup(b){
 b.onResolve({filter:/^@\/components\/ui\/dialog$/},()=>({path:'dialog',namespace:'test-shell'}));
 b.onLoad({filter:/.*/,namespace:'test-shell'},()=>({loader:'js',contents:'export const Dialog=p=>p.children;export const DialogContent=p=>p.children;export const DialogDescription=()=>null;export const DialogTitle=()=>null;'}));
}}]});
const {default:Popup,useCurrentPackets,useRedPacketPopup}=await import('../.test-output/red-packet-ui.mjs');
const oldNow=Date.now,old=Object.fromEntries(['setTimeout','clearTimeout','window','document','IS_REACT_ACT_ENVIRONMENT'].map(k=>[k,globalThis[k]]));
let now=100000000,start=now,id=0,ui,grabs=0;
const day=86400000,timers=new Map();
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
globalThis.document=Object.assign(new EventTarget(),{hidden:false});
globalThis.window=new EventTarget();
globalThis.setTimeout=(fn,delay)=>{timers.set(++id,{fn,at:now+delay});return id};
globalThis.clearTimeout=key=>timers.delete(key);
Date.now=()=>now;
const packet={id:'a',at:start-day+2000,until:start+2000,grabs:[],canGrab:true,open:true,count:1,total:8,left:1,title:'虚构红包'};
const props={packets:[packet],name:()=>'',busy:false,blocked:false,grab:async()=>{grabs++}};
function PopupFixture(p){const popup=useRedPacketPopup(p.packets,p.blocked);return React.createElement(Popup,{...p,popup})}
function History({packets}){
 const visible=useCurrentPackets(packets);
 return React.createElement('span',null,...visible.map(p=>p.open?'可领取':'已过期'));
}
const advance=async t=>{
 now=t;
 await act(async()=>{for(const [key,timer] of [...timers])if(timer.at<=now){timers.delete(key);timer.fn()}});
};
try{
 await act(async()=>{ui=create(React.createElement(PopupFixture,props))});
 assert.equal(timers.size,1);
 const open=ui.root.findByProps({className:'rp-open'});
 await advance(packet.until-1);assert.ok(ui.toJSON());
 now=packet.until;await act(async()=>open.props.onClick());assert.equal(grabs,0,'定时器调度延迟也不提交过期领取');
 await advance(now);assert.equal(ui.toJSON(),null);
 await act(async()=>ui.unmount());assert.equal(timers.size,0);

 now=start;await act(async()=>{ui=create(React.createElement(PopupFixture,props))});
 await act(async()=>ui.root.findByProps({className:'rp-later'}).props.onClick());
 assert.equal(ui.root.findByType('button').props.className,'rp-corner');
 document.hidden=true;now=packet.until+1;
 document.hidden=false;await act(async()=>document.dispatchEvent(new Event('visibilitychange')));
 assert.equal(ui.toJSON(),null,'回前台时角标消失');
 await act(async()=>ui.unmount());

 now=start;await act(async()=>{ui=create(React.createElement(History,{packets:props.packets}))});
 assert.deepEqual(ui.toJSON().children,['可领取']);
 now=packet.until;await act(async()=>window.dispatchEvent(new Event('pageshow')));
 assert.deepEqual(ui.toJSON().children,['已过期']);
 await advance(packet.at+3*day-1);assert.deepEqual(ui.toJSON().children,['已过期']);
 await advance(packet.at+3*day);assert.equal(ui.toJSON().children,null);
 assert.equal(timers.size,0);
 console.log('PASS 红包：领取期限、过期点击、后台恢复、角标、三天移除与定时器清理');
}finally{
 if(ui)await act(async()=>ui.unmount());
 Date.now=oldNow;Object.assign(globalThis,old);
}
