// 首领战 on the 斗法 tab (app/pet-raid.tsx), from a raid the real domain code builds; fictional members only.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import {create} from 'react-test-renderer';

// the full-screen boss view is a portal on document.body: here it renders in place
const portal={name:'portal',setup(b){b.onResolve({filter:/^react-dom$/},()=>({path:'react-dom',namespace:'portal'}));b.onLoad({filter:/.*/,namespace:'portal'},()=>({loader:'js',contents:'export const createPortal=node=>node;'}))}};
await build({entryPoints:['app/pet-raid.tsx'],outfile:'.test-output/pet-raid-ui.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',alias:{'@':resolve('.')},external:['react','react/*'],plugins:[portal],loader:{'.css':'empty','.webp':'empty','.png':'empty'},logLevel:'error'});
await build({stdin:{contents:"export {emptyState} from './lib/domain/types';export {affinityFor} from './lib/domain/pet-catalog';export {appendTreasureLedger} from './lib/domain/treasure-ledger';export {petRaidStart,petRaidHit,petRaidView} from './lib/domain/pet-raid';",resolveDir:resolve('.'),loader:'ts'},outfile:'.test-output/pet-raid-ui-domain.mjs',bundle:true,platform:'node',format:'esm',alias:{'@':resolve('.')},logLevel:'error'});
const {RaidBlock}=await import(pathToFileURL(resolve('.test-output/pet-raid-ui.mjs')).href);
const d=await import(pathToFileURL(resolve('.test-output/pet-raid-ui-domain.mjs')).href);
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
globalThis.addEventListener=()=>{};globalThis.removeEventListener=()=>{};globalThis.location={origin:'https://club.example'};
globalThis.document={body:{},hidden:true,documentElement:{style:{}}};
const text=n=>typeof n==='string'||typeof n==='number'?String(n):Array.isArray(n)?n.map(text).join(''):n?.children?.map(text).join('')??'';

// three members with three grown pets each; 球友0 is the owner. The same stand-in cast as tests/pet-raid.test.ts.
const now=Date.parse('2026-12-11T15:00:00Z'),end=Date.parse('2026-12-11T22:59:00Z');
const cast=[{kind:'tiger',role:'护法'},{kind:'turtle',role:'护法'},{kind:'qilin',role:'护法'},{kind:'dragon',role:'首领'}];
const s=d.emptyState();s.settings.initialized=true;s.settings.ownerAccountId='a0';
for(let i=0;i<3;i++){
 const id='p'+i;s.accounts.push({id:'a'+i,email:'',playerId:id,role:'member'});
 s.players.push({id,name:'球友'+i,ownerId:'a'+i,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:'',
  pets:{items:[0,1,2].map(k=>({id:`${id}-${k}`,kind:['fire','qing','water'][k],source:'draw',at:now-86400000,hatchedAt:now-86400000,grownAt:now-3600000,affinity:d.affinityFor(60,'fire'),curve:3}))}});
 d.appendTreasureLedger(s,{playerId:id,delta:100,kind:'grant',currency:'pet',reason:'test',actor:'a0',at:now-1000,requestId:crypto.randomUUID()});
}
d.petRaidStart(s,s.accounts[0],{endAt:end},now,cast);
d.petRaidHit(s,s.accounts[1],{petIds:['p1-0','p1-1','p1-2'],expectedPrice:s.settings.petRaid.price,requestId:crypto.randomUUID()},now,()=>0.37);
const at=now+1000;
const mount=async(i,owner)=>{
 const battle={raid:d.petRaidView(s,s.accounts[i],at),owner,pets:{}};
 const data={players:[],treasureShop:{balance:0,petBalance:0,pets:{items:[],battle}}};
 let r;await act(async()=>{r=create(React.createElement(RaidBlock,{data,battle,open:()=>{},run:async()=>{},busy:false}))});return r;
};
const buttons=r=>r.root.findAll(n=>n.type==='button');
const button=(r,label)=>buttons(r).find(b=>text(b.props.children).startsWith(label));
const fold=(r,label)=>buttons(r).find(b=>b.props.className==='pb-toggle'&&b.findAll(n=>n.type==='b'&&n.props.children===label).length);

// 宗主观战 (2026-12-11): the owner opens 球友1's go, which is on now, in the boss view, and may leave at any time
let r=await mount(0,true);
assert.ok(text(r.toJSON()).includes('正在打：球友1'));
// 整齐一点 (宗主 2026-12-11): the story and the owner's tools stay folded until tapped
assert.equal(button(r,'宗主：修改结束时间'),undefined);assert.ok(!text(r.toJSON()).includes('昆仑山巅'));
await act(async()=>fold(r,'宗主工具').props.onClick());assert.ok(button(r,'宗主：修改结束时间'));
await act(async()=>fold(r,'活动说明').props.onClick());assert.ok(text(r.toJSON()).includes('每次最多派 6 只一起上'));
await act(async()=>button(r,'观战：球友1').props.onClick());
assert.ok(r.root.findAll(n=>n.props?.['aria-label']==='观战：球友1').length,'the boss view opens on 球友1\'s go');
await act(async()=>button(r,'观战 球友1 · 退出').props.onClick());
assert.equal(r.root.findAll(n=>n.props?.['aria-label']==='观战：球友1').length,0,'and closes again');
await act(async()=>r.unmount());
// a member sees who is fighting but cannot watch them; 球友1 is not offered their own go to watch either
r=await mount(2,false);
assert.ok(text(r.toJSON()).includes('正在打：球友1'));assert.equal(button(r,'观战'),undefined);
await act(async()=>r.unmount());
r=await mount(1,true);
assert.equal(button(r,'观战：球友1'),undefined,'one\'s own go opens by itself, not as 观战');
await act(async()=>r.unmount());
// 每次最多派 6 只 (宗主 2026-12-11): eight healthy pets, the first six ticked, the others cannot be ticked until one is untaken
{const items=[...Array(8)].map((_,k)=>({id:'q'+k,kind:['fire','qing','water'][k%3],name:'',stage:'adult',level:60}));
 const battle={raid:d.petRaidView(s,s.accounts[2],at),owner:false,pets:Object.fromEntries(items.map(p=>[p.id,{hp:100,max:100,wounded:false}]))};
 const data={players:[],treasureShop:{balance:0,petBalance:100,pets:{items,battle}}};
 await act(async()=>{r=create(React.createElement(RaidBlock,{data,battle,open:()=>{},run:async()=>{},busy:false}))});
 const boxes=()=>r.root.findAll(n=>n.type==='input'&&n.props.type==='checkbox');
 assert.equal(boxes().filter(b=>b.props.checked).length,6);assert.ok(boxes().slice(6).every(b=>b.props.disabled&&!b.props.checked));
 assert.ok(text(r.toJSON()).includes('每次最多派 6 只灵宠，已选 6 只'));assert.ok(button(r,'出手 · 6 只'));
 await act(async()=>boxes()[0].props.onChange());assert.equal(boxes()[6].props.disabled,false,'one untaken frees a place');
 await act(async()=>boxes()[6].props.onChange());await act(async()=>boxes()[7].props.onChange());
 assert.equal(boxes().filter(b=>b.props.checked).length,6,'still six at most');
 await act(async()=>button(r,'全不选').props.onClick());await act(async()=>button(r,'选满 6 只').props.onClick());assert.ok(button(r,'出手 · 6 只'));
 await act(async()=>r.unmount());}
// 打完以后可以隐藏（2026-12-13 群主）: not while it is on; once over a member may hide it on this device, the owner (who starts the next) may not
{const store=new Map();globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))};
 r=await mount(2,false);assert.equal(button(r,'隐藏这场首领战'),undefined,'not while it is on');await act(async()=>r.unmount());
 // an hour after its end time
 const late=end+3600000,view=i=>({raid:d.petRaidView(s,s.accounts[i],late),owner:i===0,pets:{}});
 const show=async i=>{const battle=view(i),data={players:[],treasureShop:{balance:0,petBalance:0,pets:{items:[],battle}}};let x;await act(async()=>{x=create(React.createElement(RaidBlock,{data,battle,open:()=>{},run:async()=>{},busy:false}))});return x};
 r=await show(2);assert.ok(button(r,'隐藏这场首领战'),'a member may hide it once over');
 await act(async()=>button(r,'隐藏这场首领战').props.onClick());
 assert.equal(store.get('yulin-raid-hidden:'+s.settings.petRaid.id),'1','kept on this device for this 首领战');
 await act(async()=>r.unmount());
 r=await show(0);assert.equal(button(r,'隐藏这场首领战'),undefined,'the owner starts the next one from here');await act(async()=>r.unmount());
 delete globalThis.localStorage;}
console.log('PASS pet raid UI: story and owner tools folded; the owner watches a go on now and leaves at will; members cannot; six pets a go at most');
