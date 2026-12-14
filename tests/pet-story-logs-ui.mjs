import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import {create} from 'react-test-renderer';

const out=resolve('.test-output/pet-story-logs-ui.mjs');
await build({entryPoints:['app/pet-battle.tsx'],outfile:out,bundle:true,platform:'node',format:'esm',jsx:'automatic',alias:{'@':resolve('.')},
 external:['react','react/*','react-dom','react-dom/*'],loader:{'.css':'empty','.webp':'empty','.png':'empty'},logLevel:'error',plugins:[
  {name:'no-portal',setup(b){
   b.onResolve({filter:/ui\/dialog$/},()=>({path:'dialog',namespace:'no-portal'}));
   b.onLoad({filter:/.*/,namespace:'no-portal'},()=>({contents:"export const Dialog='dialog',DialogHeader='header',DialogTitle='h2',DialogContent='section',DialogDescription='p',DialogFooter='footer',DialogTrigger='button',DialogClose='button'"}));
  }}
 ]});
const {PetOwnerTools}=await import(pathToFileURL(out).href);
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const view=(id='p0',owner=true)=>React.createElement(PetOwnerTools,{data:{me:{id,role:id==='p2'?'member':'admin'},
 treasureShop:{pets:{battle:{owner,limits:{},potions:{}}}}},open:()=>{},busy:false});
const text=n=>!n?'':typeof n==='string'?n:n.children?.map(text).join('')??'';
let renderer;
const screen=()=>text(renderer.root);
const button=label=>renderer.root.findAllByType('button').find(b=>(b.props['aria-label']??text(b)).includes(label));
const press=async label=>{assert.ok(button(label),'缺少入口 '+label);await act(async()=>button(label).props.onClick())};
const now=Date.parse('2026-12-13T21:15:00Z');
const rows=[{name:'甲道友',legacy:{startedAt:null,finishedAt:null,completed:true},volume:{startedAt:now,finishedAt:null,completed:false},
 payments:[{kind:'old',at:now,source:'legacy',coins:8},{kind:'topUp',at:now,source:'legacy',coins:192}]},
 {name:'乙道友',volume:{startedAt:now,finishedAt:now,completed:true},payments:[{kind:'volume',at:now,source:'namefall-1',coins:200}]}];
const calls=[],initialFetch=globalThis.fetch;
let next;
globalThis.fetch=async (url,options)=>{
 assert.equal(options.cache,'no-store');calls.push({url,signal:options.signal});
 const {searchParams:p}=new URL(url,'https://club.example');
 assert.equal(new URL(url,'https://club.example').pathname,'/api/pet-story-logs');
 if(next){const response=next;next=null;return response()}
 const volume=p.get('volume'),cursor=p.get('cursor');
 return Response.json({accountId:'p0',volume,rows:volume==='legacy'?[]:cursor?[{name:'末页球友',payments:[],check:true,legacy:rows[0].legacy}]:rows,
  nextCursor:volume==='all'&&!cursor?'all.123.9':null});
};
try{
 await act(async()=>{renderer=create(view('p2',false))});
 assert.equal(renderer.toJSON(),null);
 await act(async()=>renderer.update(view('p1',false)));
 assert.equal(renderer.toJSON(),null,'副宗主不是宗主');
 await act(async()=>renderer.update(view()));
 assert.ok(!button('剧情参与记录'));
 await press('宗主工具');
 assert.equal(calls.length,0,'展开工具时不查记录');
 await press('剧情参与记录');
 assert.equal(calls.length,1);assert.match(screen(),/甲道友已领 200 灵兽币/);
 const records=renderer.root.findAllByType('details').filter(n=>n.props.className==='om-expand');
 assert.equal(records.length,2,'两种剧情按参与者合并');
 const first=text(records[0].findByType('summary'));
 assert.match(first,/失名夜 · 进行中.*经典旧篇 · 已通关/);assert.doesNotMatch(first,/旧篇补领/);
 assert.match(text(records[0]),/旧篇补领 \+192/);
 for(const label of ['进行中','已通关','旧档未记录时间','旧篇原奖 +8','旧篇补领 +192','失名夜结卷 +200','22:15','第 1 页'])assert.ok(screen().includes(label),label);
 await act(async()=>renderer.update(view()));
 assert.equal(calls.length,1,'其他状态更新时不重复读取');
 assert.ok(button('上一页').props.disabled);
 await press('下一页');assert.match(calls.at(-1).url,/cursor=all.123.9/);
 assert.match(screen(),/末页球友回执待核对/);assert.doesNotMatch(screen(),/甲道友/);assert.ok(button('下一页').props.disabled);
 await press('上一页');assert.match(screen(),/甲道友/);
 await press('下一页');await press('经典旧篇');
 assert.match(calls.at(-1).url,/\?volume=legacy$/);assert.match(screen(),/暂无正式参与记录/);assert.match(screen(),/第 1 页/);
 let resolve;
 next=()=>new Promise(r=>{resolve=r});
 await press('失名夜');
 const racing=calls.at(-1);
 await press('全部');assert.ok(racing.signal.aborted);
 await act(async()=>resolve(Response.json({accountId:'p0',volume:'namefall-1',rows:[]})));
 assert.match(screen(),/甲道友/);
 next=()=>new Response('',{status:403});await press('刷新');
 assert.doesNotMatch(screen(),/甲道友/);assert.match(screen(),/无权查看/);
 next=()=>Response.json({accountId:'p9',volume:'all',rows});
 await press('重试');assert.doesNotMatch(screen(),/甲道友/);assert.match(screen(),/账号或记录已变化/);
 await press('重试');assert.match(screen(),/甲道友/);
 next=()=>new Promise(r=>{resolve=r});
 await press('刷新');
 await act(async()=>renderer.update(view('p1',false)));
 assert.ok(calls.at(-1).signal.aborted);assert.equal(renderer.toJSON(),null);
 await act(async()=>resolve(Response.json({accountId:'p0',volume:'all',rows})));
 assert.equal(renderer.toJSON(),null);
 console.log('PASS 宗主工具 → 剧情参与记录：按需读取、马德里时间、补领/结卷、换页、空态、切卷竞态、权限撤回和切号');
}finally{
 if(renderer)await act(async()=>renderer.unmount());
 globalThis.fetch=initialFetch;
}
