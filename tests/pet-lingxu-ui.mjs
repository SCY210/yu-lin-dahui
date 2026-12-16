// 灵墟寻宝 page (app/pet-lingxu.tsx) against a stand-in API: the first-visit guide, the board with only opened tiles shown,
// a roll played tile by tile before the result card, first-time hints, buying, the merchant and the owner's rules.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import {create} from 'react-test-renderer';

await build({entryPoints:['lib/domain/lingxu-beasts.ts'],outfile:'.test-output/lingxu-beasts-ui.mjs',bundle:true,platform:'node',format:'esm'});
await build({entryPoints:['app/pet-lingxu.tsx'],outfile:'.test-output/pet-lingxu-ui.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',alias:{'@':resolve('.')},external:['react','react/*'],loader:{'.css':'empty'}});
const {default:PetLingxu}=await import(pathToFileURL(resolve('.test-output/pet-lingxu-ui.mjs')).href);
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const store=new Map();
globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))};
globalThis.document={hidden:false,addEventListener:()=>{},removeEventListener:()=>{}};
globalThis.addEventListener=()=>{};globalThis.removeEventListener=()=>{};globalThis.location={origin:'http://test'};
// timers run when the test says so
let queue=[];const realSet=globalThis.setTimeout;
globalThis.setTimeout=(f,ms)=>{const t={f,ms};queue.push(t);return t};globalThis.clearTimeout=t=>{queue=queue.filter(x=>x!==t)};
const intervals=new Set();globalThis.setInterval=f=>{const t={f};intervals.add(t);return t};globalThis.clearInterval=t=>intervals.delete(t);
const flush=async()=>{for(let n=0;n<200&&queue.length;n++){const run=queue;queue=[];await act(async()=>{run.forEach(t=>t.f())})}};
const settle=()=>act(async()=>{await new Promise(r=>realSet(r,0))});
const text=n=>typeof n==='string'||typeof n==='number'?String(n):Array.isArray(n)?n.map(text).join(''):n?.children?.map(text).join('')??'';

const rules={freePerDay:5,hold:15,price:30,buyPerDay:10};
const hidden=Array(36).fill(null);hidden[0]='start';
let status={day:'2035-03-25',now:0,resetAt:0,rules,round:1,pos:0,tiles:hidden,dice:5,bought:0,log:[],total:{coins:0,rolls:0,rounds:0},balance:200,
 pets:[{id:'pet-a',kind:'fire',stage:'adult',name:'小火',level:12}],petId:'pet-a'};
const calls=[];let reply=()=>status;
globalThis.fetch=async(url,init)=>{
 const body=init?.body?JSON.parse(init.body):undefined;calls.push(body??'GET');
 const out=body?reply(body):status;if(out.error)return {ok:false,json:async()=>out};
 status=out;return {ok:true,json:async()=>out};
};
const buttons=r=>r.root.findAll(n=>n.type==='button');
const button=(r,label)=>buttons(r).find(b=>text(b.props.children).includes(label));
const click=async(r,label)=>{const b=button(r,label);assert.ok(b,'no button '+label);await act(async()=>{b.props.onClick()});await settle()};

let r;await act(async()=>{r=create(React.createElement(PetLingxu,{actor:'member1'}))});await flush();await settle();
// the first visit opens the guide; skipping remembers it on this device
assert.match(text(r.toJSON()),/灵墟寻宝/);assert.ok(button(r,'下一步'));
await click(r,'跳过');assert.equal(button(r,'下一步'),undefined);
assert.equal(store.get('yulin-hint:lingxu-intro-1:member1'),'1');
// the board: 36 tiles, only 山门 open, the pet standing on it
const tiles=r.root.findAll(n=>n.props?.role==='listitem');
assert.equal(tiles.length,36);assert.match(tiles[0].props['aria-label'],/山门，棋子在这里/);assert.match(tiles[5].props['aria-label'],/还没翻开/);
assert.match(text(r.toJSON()),/掷寻灵骰 · 还有 5 个/);

// a roll: the die spins, the pet walks, the tile opens, then the result card with the first-time hint
const opened=[...hidden];opened[3]='chest';
reply=b=>({...status,dice:4,pos:3,tiles:opened,balance:212,total:{coins:12,rolls:1,rounds:0},
 last:{id:b.requestId,at:0,round:1,roll:3,from:0,path:[1,2,3],to:3,kind:'chest',text:'打开宝箱，得到 12 灵兽币。',coins:12}});
await click(r,'掷寻灵骰');
assert.equal(calls.at(-1).action,'roll');assert.ok(intervals.size>0,'the die spins');
assert.equal(r.root.findAll(n=>n.props?.role==='dialog').length,0,'no card while walking');
// 2026-12-16：从按下到走完一直锁着，连点不会再掷一次；棋盘上只有一个棋子
assert.equal(button(r,'掷寻灵骰').props.disabled,true,'locked while the die spins');const sent=calls.length;await act(async()=>{button(r,'掷寻灵骰').props.onClick()});assert.equal(calls.length,sent,'a second tap sends nothing');
assert.equal(r.root.findAll(n=>typeof n.props?.className==='string'&&n.props.className.split(' ').includes('lx-token')).length,1);
await flush();
assert.equal(intervals.size,0);
const card=r.root.find(n=>n.props?.role==='dialog');
assert.match(text(card),/宝箱/);assert.match(text(card),/掷出 3 点/);assert.match(text(card),/\+12 灵兽币/);assert.match(text(card),/第一次遇到宝箱/);
await click(r,'继续');
assert.match(r.root.findAll(n=>n.props?.role==='listitem')[3].props['aria-label'],/宝箱，棋子在这里/);
assert.match(text(r.toJSON()),/212/);

// the next chest shows no first-time hint
reply=b=>({...status,dice:3,pos:4,tiles:Object.assign([...opened],{4:'chest'}),last:{id:b.requestId,at:0,round:1,roll:1,from:3,path:[4],to:4,kind:'chest',text:'打开宝箱，得到 9 灵兽币。',coins:9}});
await click(r,'掷寻灵骰');await flush();
assert.doesNotMatch(text(r.root.find(n=>n.props?.role==='dialog')),/第一次遇到/);
await click(r,'继续');

// a beast fight shows both sides and the result
reply=b=>({...status,dice:2,pos:6,tiles:Object.assign([...status.tiles],{6:'beast'}),last:{id:b.requestId,at:0,round:1,roll:2,from:4,path:[5,6],to:6,kind:'beast',text:'小火打了 5 回合赶走妖兽「石灵」，得到 25 灵兽币。',coins:25,
 fight:{won:true,rounds:5,mine:{kind:'fire',stage:'adult',name:'小火',level:12},foe:{kind:'turtle',stage:'adult',name:'石灵',level:10}}}});
await click(r,'掷寻灵骰');await flush();
assert.match(text(r.root.find(n=>n.props?.role==='dialog')),/小火.*胜.*石灵/s);
await click(r,'继续');

// 2026-12-16：妖兽拦路先播战斗画面（一群三只轮流上），点「跳过」再弹结果卡；战斗播完前顶上那行不先写输赢
const {lingxuEncounter}=await import(pathToFileURL(resolve('.test-output/lingxu-beasts-ui.mjs')).href);
const fire={petId:'pet-a',name:'小火',kind:'fire',stage:'adult',level:12,hp:118,max:118,defense:0};
let pick=1;while(lingxuEncounter(pick,0,{stage:'adult',level:12}).length<3)pick++;
const foes=lingxuEncounter(pick,0,{stage:'adult',level:12});
reply=b=>({...status,dice:2,pos:7,tiles:Object.assign([...status.tiles],{7:'beast'}),log:[{id:b.requestId,at:0,round:1,roll:1,from:6,path:[7],to:7,kind:'beast',text:'剧透：赢了'}],last:{id:b.requestId,at:0,round:1,roll:1,from:6,path:[7],to:7,kind:'beast',text:'剧透：赢了',coins:32,
 fight:{won:true,rounds:6,mine:{kind:'fire',stage:'adult',name:'小火',level:12},foe:{kind:foes[0].kind,stage:'adult',name:foes[0].name,level:foes[0].level},foes:foes.map(f=>({kind:f.kind,stage:'adult',name:f.name,level:f.level})),replay:{seed:5,v:70,mine:fire,foes}}}});
await click(r,'掷寻灵骰');
// run the walk's timers only until the fight screen is up (the stage's own timers would play the whole fight)
const fighting=()=>r.root.findAll(n=>n.props?.role==='dialog'&&typeof n.props.className==='string'&&n.props.className.includes('lx-battle'));
for(let n=0;n<60&&!fighting().length;n++){const run=queue;queue=[];await act(async()=>{run.forEach(t=>t.f())});await settle()}
const fightBox=fighting()[0];assert.ok(fightBox,'the fight plays before the card');
assert.equal(r.root.findAll(n=>n.props?.role==='dialog').length,1,'no result card yet');
assert.doesNotMatch(text(r.toJSON()),/剧透/,'no spoiler while the fight plays');
assert.match(text(fightBox),new RegExp(foes.map(f=>f.name).join('、')));
await act(async()=>{r.root.findAll(n=>n.type==='button'&&text(n.props.children)==='跳过')[0].props.onClick()});await settle();
assert.match(text(r.root.find(n=>n.props?.role==='dialog')),/3 只妖兽/);
await click(r,'继续');

// the merchant: buy from the card
const offer={kind:'dice',price:15,tile:8};
reply=b=>({...status,dice:1,pos:8,offer,tiles:Object.assign([...status.tiles],{8:'merchant'}),last:{id:b.requestId,at:0,round:1,roll:2,from:6,path:[7,8],to:8,kind:'merchant',text:'游方商人摆开货摊：半价卖一样东西。',offer}});
await click(r,'掷寻灵骰');await flush();
reply=b=>{assert.deepEqual([b.action,b.accept],['offer',true]);const x={...status,dice:2,balance:status.balance-15,last:{id:b.requestId,at:0,round:1,from:8,path:[],to:8,kind:'merchant',text:'花 15 灵兽币从游方商人那里买下「寻灵骰」。',bought:'寻灵骰',dice:1}};delete x.offer;return x};
await click(r,'花 15 灵兽币买「寻灵骰」');
assert.match(text(r.root.find(n=>n.props?.role==='dialog')),/成交/);
await click(r,'继续');

// buying dice: pick how many, the price shows, an error from the server is shown
await click(r,'买骰子');await click(r,'＋');
assert.ok(button(r,'花 60 灵兽币买 2 个'));
reply=()=>({error:'灵兽币不够：2 个要 60'});
await click(r,'花 60 灵兽币买 2 个');
assert.match(text(r.root.find(n=>n.props?.role==='alert')),/灵兽币不够/);
reply=b=>({...status,dice:status.dice+b.count,bought:b.count,balance:status.balance-60});
await click(r,'花 60 灵兽币买 2 个');
assert.match(text(r.toJSON()),/还有 4 个/);

// rules and the harvest log are a tap away; the owner's button only for the owner
await click(r,'规则');assert.match(text(r.toJSON()),/每天马德里时间零点送 5 个寻灵骰/);
assert.equal(button(r,'宗主'),undefined);
status={...status,canEdit:true};
await act(async()=>{r.update(React.createElement(PetLingxu,{actor:'member1',key:'again'}))});await flush();await settle();
await click(r,'宗主');
reply=b=>{assert.equal(b.action,'rules');return {...status,rules:b.rules}};
const input=r.root.findAll(n=>n.type==='input')[0];
await act(async()=>{input.props.onChange({target:{value:'3'}})});
await click(r,'保存');
assert.deepEqual(calls.at(-1).rules,{...rules,freePerDay:3});

// out of dice: the button says so and cannot roll
status={...status,dice:0};
await act(async()=>{r.update(React.createElement(PetLingxu,{actor:'member1',key:'empty'}))});await flush();await settle();
assert.equal(button(r,'寻灵骰用完了').props.disabled,true);
console.log('PASS 灵墟寻宝 page: first-visit guide, hidden tiles, roll animation then result card, first-time hints once, beast fights, merchant, buying, rules and the owner\'s settings');
