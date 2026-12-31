// 意向时间表的入口、填写、总结和提醒弹窗：真实组件，虚构道友，请求全部替换，不联网。
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import renderer from 'react-test-renderer';

mkdirSync('.test-output',{recursive:true});const out=resolve('.test-output/free-days-ui.mjs');
const shell=`import {createElement as h} from 'react';const box=({children})=>h('section',null,children);`;
await build({stdin:{contents:`export {default as Entry} from './app/free-days-entry';export {default as Page} from './app/free-days-page';export {default as Alert} from './app/free-days-alert';export {freeNow,addDays,lastDay,hoursOf,freeDays,freeMonths,weekdayOf} from './lib/domain/free-days';`,loader:'ts',resolveDir:process.cwd()},outfile:out,bundle:true,platform:'node',format:'esm',jsx:'automatic',alias:{'@':resolve('.')},external:['react','react/*','react-dom','react-dom/*','lucide-react'],loader:{'.css':'empty'},plugins:[{name:'stubs',setup(b){
 b.onResolve({filter:/components\/ui\/dialog$/},()=>({path:'dialog',namespace:'free-ui'}));b.onResolve({filter:/^(\.\/automatic-modal|sonner)$/},a=>({path:a.path,namespace:'free-ui'}));
 b.onLoad({filter:/.*/,namespace:'free-ui'},a=>({loader:'js',contents:a.path==='sonner'?'const say=kind=>text=>globalThis.__freeToasts.push([kind,text]);export const toast={success:say("ok"),error:say("error")};':a.path==='dialog'?shell+`export const Dialog=({open,children})=>open?h('div',{role:'dialog'},children):null;export const DialogContent=box,DialogHeader=box,DialogTitle=box,DialogDescription=box;`:'export const useOtherInteractiveDialog=()=>globalThis.__freeOther??false;'}));
}}]});
const {Entry,Page,Alert,...d}=await import(pathToFileURL(out).href),prior={document:globalThis.document,fetch:globalThis.fetch,storage:Object.getOwnPropertyDescriptor(globalThis,'localStorage')};
const now=Date.now(),{today}=d.freeNow(now),until=d.lastDay(today),stored=new Map(),toasts=globalThis.__freeToasts=[];
globalThis.document={visibilityState:'visible',addEventListener(){},removeEventListener(){}};globalThis.IS_REACT_ACT_ENVIRONMENT=true;
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v)}});
let views={},posts=[],broken=false;
globalThis.fetch=async(url,init)=>{
 assert.equal(url,'/api/free-days');const id=globalThis.__freeUser;if(broken)return Response.json({error:'连不上了'},{status:500});
 if(init?.method==='POST'){const body=JSON.parse(init.body);posts.push(body);views[id]=body.type==='save'?{...views[id],mine:{playerId:'p-'+id,days:body.days,until,at:now}}:{...views[id],nudge:{at:now,by:'p-'+id}}}
 return Response.json(views[id]);
};
let ui;const text=n=>typeof n==='string'?n:(Array.isArray(n)?n:n?.children??[]).map(text).join('');
const shown=()=>text(ui.toJSON()),find=label=>ui.root.findAllByType('button').find(b=>(b.props['aria-label']??'').startsWith(label)||text(b).includes(label)),press=label=>act(async()=>{const b=find(label);assert.ok(b,'没有按钮 '+label);assert.ok(!b.props.disabled,label+' 点不了');b.props.onClick()});
const mount=async(Component,id,props)=>{if(ui)await act(()=>ui.unmount());globalThis.__freeUser=id;await act(async()=>{ui=renderer.create(React.createElement(Component,{accountId:id,now,...props}))})};
const md=day=>`${Number(day.slice(5,7))}月${Number(day.slice(8))}日`,week='一二三四五六日',dayName=day=>`周${week[d.weekdayOf(day)]} ${md(day)}`;
const members=['a','b','c','d','boss','new'].map((id,i)=>({id:'p-'+id,name:'N-'+id,gender:i%2?'female':'male'})),ids=members.map(m=>m.id),noop=()=>{};
const page=(extra={})=>({all:false,manager:false,members,events:[],onBack:noop,onMine:noop,onCreate:noop,...extra});
try{
 // 新道友：入口请他填；选几点、点日子、存
 views.new={accountId:'new',playerId:'p-new'};const opened=[];await mount(Entry,'new',{members:ids,onOpen:all=>opened.push(all)});assert.ok(shown().includes('哪天有空？'));await press('意向时间表');assert.deepEqual(opened,[false]);
 await mount(Page,'new',page());assert.ok(shown().includes('只有宗主和副宗主看得到你填的'));assert.ok(shown().includes('19–22 点')&&find('都没空'));const months=d.freeMonths(today).map(m=>m.month+'月'),heads=()=>ui.root.findAllByType('h3').map(text);assert.deepEqual(heads(),months,'日历写明是几月');
 const target=d.addDays(today,3);await press('每个周'+week[d.weekdayOf(target)]);const same=d.freeDays(today).filter(x=>d.weekdayOf(x)===d.weekdayOf(target));assert.ok(shown().includes(same.length+' 天有空，还没存'));
 await press('整个晚上');await press('整个晚上');await press('15 点到');await press('16 点到');await press(dayName(target));assert.ok(shown().includes('15–17'));await press('存好');
 assert.equal(posts.length,1);assert.equal(posts[0].type,'save');assert.equal(posts[0].days[target],d.hoursOf(15,17));assert.equal(posts[0].days[same.find(x=>x!==target)],d.hoursOf(19,22));assert.deepEqual(toasts.pop(),['ok','存好了，填到 '+md(until)]);assert.ok(find('已存好').props.disabled);
 await press(dayName(target));await press('清空');assert.ok(shown().includes('还没选'));
 // 没存上时说清楚，填的还在
 await press(dayName(target));broken=true;await press('存好');assert.deepEqual(toasts.pop(),['error','连不上了']);assert.ok(shown().includes('1 天有空，还没存'));broken=false;
 // 快到期：入口提醒，打开后照上周填好，一键续
 const soon=d.addDays(today,2),old=d.addDays(soon,-1);views.a={accountId:'a',playerId:'p-a',mine:{playerId:'p-a',days:{[old]:d.hoursOf(20,22)},until:soon,at:0}};
 await mount(Entry,'a',{members:ids,onOpen:noop});assert.ok(shown().includes(`只填到 ${md(soon)}，该续了`));await mount(Page,'a',page());posts=[];await press('照这样续');assert.equal(posts[0].days[d.addDays(old,7)],d.hoursOf(20,22));assert.equal(posts[0].days[d.addDays(old,21)],d.hoursOf(20,22));
 // 宗主：入口写人最多的时间，总结里看名单、创建活动、提醒
 const row=(id,hours)=>({playerId:'p-'+id,days:{[target]:hours},until,at:0});views.boss={accountId:'boss',playerId:'p-boss',rows:[row('a',d.hoursOf(17,21)),row('b',d.hoursOf(17,21)),row('c',d.hoursOf(18,22)),row('d',d.hoursOf(18,21)),row('new',d.hoursOf(10,12))]};
 await mount(Entry,'boss',{members:ids,onOpen:all=>opened.push(all)});assert.ok(shown().includes(`${dayName(target)} 18–21 点人最多，4 人`));await press('意向时间表');assert.equal(opened.at(-1),true);
 const created=[];await mount(Page,'boss',page({all:true,manager:true,events:[{id:'e',day:target,time:'18:00–20:00',joined:false}],onCreate:(...a)=>created.push(a)}));
 assert.ok(shown().includes('5 人填了，1 人没填')&&shown().includes('男 2 · 女 2 · 已有活动')&&shown().includes('N-boss'));
 // 每天直接写是谁，时间对不上的写出自己的钟点
 const line=ui.root.findAll(n=>n.type==='ul'&&n.props.className==='fd-days').flatMap(n=>n.findAllByType('li')).map(text);assert.equal(line.length,1);for(const part of [md(target),'18–21 点4 人','人最多','已有活动','N-aN-bN-cN-dN-new10–12'])assert.ok(line[0].includes(part),part+' 不在 '+line[0]);
 // 按人看：各自哪天几点有空
 await press('谁哪天有空');const people=ui.root.find(n=>n.type==='ul'&&n.props.className==='fd-people').findAllByType('li').map(text);assert.equal(people.length,5);assert.ok(people.includes(`N-a${md(target)} 17–21 点`)&&people.includes(`N-new${md(target)} 10–12 点`));await press('哪天有谁');
 await press(dayName(target)+' 18–21');assert.ok(shown().includes('已有活动，18:00–20:00'));const bars=ui.root.find(n=>n.props.className==='fd-line').findAllByType('li').map(text);assert.deepEqual(bars,['N-a17–21','N-b17–21','N-c18–22','N-d18–21','N-new10–12']);await press('再开一场');assert.deepEqual(created,[[target,18,21]]);
 // 填的人少：两个人时间没对上就直说，只有一个人的写出他全部的钟点
 const lone=d.addDays(today,4);views.pair={accountId:'pair',playerId:'p-boss',rows:[{playerId:'p-a',days:{[target]:d.hoursOf(19,22),[lone]:d.hoursOf(10,12)|d.hoursOf(20,21)},until,at:0},{playerId:'p-b',days:{[target]:d.hoursOf(10,12)},until,at:0}]};
 await mount(Page,'pair',page({all:true,manager:true}));const sparse=ui.root.findAll(n=>n.type==='ul'&&n.props.className==='fd-days').flatMap(n=>n.findAllByType('li')).map(text);assert.ok(sparse[0].includes('2 人，时间对不上N-a19–22N-b10–12'),sparse[0]);assert.ok(sparse[1].includes('10–12、20–21 点1 人N-a'),sparse[1]);await press('时间对不上');assert.ok(!find('用这个时间创建活动'));
 await mount(Page,'boss',page({all:true,manager:true}));posts=[];await press('提醒他们填');assert.deepEqual(posts,[{type:'nudge'}]);assert.ok(find('今天提醒过了').props.disabled);
 // 提醒弹窗：没填的人弹一次，别的弹窗在时等着，关掉不再弹；填过的不弹
 const nudge={at:now-1000,by:'p-boss'},filled=[];views.late={accountId:'late',playerId:'p-late',nudge};globalThis.__freeOther='manual';await mount(Alert,'late',{blocked:false,onFill:()=>filled.push(1)});assert.equal(ui.toJSON(),null);
 globalThis.__freeOther=false;await act(async()=>ui.update(React.createElement(Alert,{accountId:'late',now,blocked:true,onFill:noop})));assert.equal(ui.toJSON(),null);await act(async()=>ui.update(React.createElement(Alert,{accountId:'late',now,blocked:false,onFill:()=>filled.push(1)})));assert.ok(shown().includes('道友近来可有闲暇？'));
 globalThis.__freeOther='manual';await act(async()=>ui.update(React.createElement(Alert,{accountId:'late',now,blocked:false,onFill:()=>filled.push(1)})));assert.ok(ui.toJSON(),'不会被自己挡掉');globalThis.__freeOther=false;
 await press('这就去填');assert.deepEqual(filled,[1]);assert.equal(ui.toJSON(),null);await mount(Alert,'late',{blocked:false,onFill:noop});assert.equal(ui.toJSON(),null);
 views.done={accountId:'done',playerId:'p-done',nudge,mine:{playerId:'p-done',days:{},until,at:0}};await mount(Alert,'done',{blocked:false,onFill:noop});assert.equal(ui.toJSON(),null);
 console.log('PASS free-days UI: entry lines, pick hours then days, renew, summary with names and create, one reminder popup.');
}finally{
 if(ui)await act(()=>ui.unmount());globalThis.document=prior.document;globalThis.fetch=prior.fetch;if(prior.storage)Object.defineProperty(globalThis,'localStorage',prior.storage);else delete globalThis.localStorage;
}
