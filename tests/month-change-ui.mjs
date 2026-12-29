// 一直开着的页面到了新季度，要自己换榜单：零点到时、锁屏后回来、翻看旧季度三种情况。不连任何网站。
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import {create} from 'react-test-renderer';
mkdirSync('.test-output',{recursive:true});
writeFileSync('.test-output/month-change-entry.ts',"export {useMonthChange} from '../lib/client/month-change';export {rollPeriod,rollYear} from '../lib/ranking-quarter';");
await build({entryPoints:['.test-output/month-change-entry.ts'],outfile:'.test-output/month-change-ui.mjs',bundle:true,platform:'node',format:'esm',external:['react']});
const {useMonthChange,rollPeriod,rollYear}=await import(pathToFileURL(resolve('.test-output/month-change-ui.mjs')).href);
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const realNow=Date.now,realSet=globalThis.setTimeout,realClear=globalThis.clearTimeout;
let now=0,timers=new Map(),ids=0;const listeners=new Map();
const target={addEventListener:(name,f)=>listeners.set(name,f),removeEventListener:(name,f)=>{if(listeners.get(name)===f)listeners.delete(name)}};
globalThis.document=target;globalThis.window=target;
const mocked=run=>{Date.now=()=>now;globalThis.setTimeout=(f,delay)=>{timers.set(++ids,{f,at:now+delay});return ids};globalThis.clearTimeout=id=>timers.delete(id);try{return run()}finally{Date.now=realNow;globalThis.setTimeout=realSet;globalThis.clearTimeout=realClear}};
/** 走到指定时刻，途中到点的定时照常触发。 */
const advance=to=>mocked(()=>act(()=>{for(;;){const due=[...timers].filter(([,t])=>t.at<=to).sort((a,b)=>a[1].at-b[1].at)[0];if(!due)break;timers.delete(due[0]);now=due[1].at;due[1].f()}now=to}));
let shown,pick,changes;
function Page({start}){
 const [period,setPeriod]=React.useState(start),[year,setYear]=React.useState(Number(start.slice(0,4)));
 useMonthChange((from,to)=>{changes.push([from,to]);setPeriod(value=>rollPeriod(value,from,to));setYear(value=>rollYear(value,from,to))});
 shown={period,year};pick=(p,y)=>{setPeriod(p);setYear(y)};return null;
}
const open=(at,start)=>{now=Date.parse(at);timers=new Map();changes=[];let page;mocked(()=>act(()=>{page=create(React.createElement(Page,{start}))}));return page};
const close=page=>{mocked(()=>act(()=>page.unmount()));assert.equal(timers.size,0);assert.equal(listeners.size,0)};
const midnight=Date.parse('2026-12-31T23:00:00Z');

let page=open('2026-12-29T15:00:00Z','2026-12');
advance(midnight-1);assert.deepEqual(shown,{period:'2026-12',year:2026});assert.deepEqual(changes,[]);
advance(midnight);assert.deepEqual(shown,{period:'2027-01',year:2027});assert.deepEqual(changes,[['2026-12','2027-01']]);
advance(midnight+3*86400000);assert.equal(changes.length,1,'同一个月只换一次');close(page);

// 手机锁屏时定时不走，回到页面才核对。
page=open('2026-12-31T20:00:00Z','2026-12');now=midnight+9*3600000;
mocked(()=>act(()=>{listeners.get('visibilitychange')();listeners.get('focus')();listeners.get('pageshow')()}));
assert.deepEqual(shown,{period:'2027-01',year:2027});assert.equal(changes.length,1);close(page);

// 正在翻看三季度和往年的，元旦不打断。
page=open('2026-12-31T20:00:00Z','2026-12');act(()=>pick('2026-07',2025));advance(midnight+1000);
assert.deepEqual(shown,{period:'2026-07',year:2025});assert.equal(changes.length,1);close(page);
console.log('Month change UI: midnight roll, wake-up roll and kept older quarters passed.');
