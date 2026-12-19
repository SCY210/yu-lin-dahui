// 霜鹿劫礼的首领战页面（app/raid-xmas.tsx）：状态由真实的规则代码生成，人物都是虚构的。
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import {create} from 'react-test-renderer';

const portal={name:'portal',setup(b){b.onResolve({filter:/^react-dom$/},()=>({path:'react-dom',namespace:'portal'}));b.onLoad({filter:/.*/,namespace:'portal'},()=>({loader:'js',contents:'export const createPortal=node=>node;'}))}};
const base={bundle:true,platform:'node',format:'esm',alias:{'@':resolve('.')},logLevel:'error'};
await build({...base,stdin:{contents:"export {RaidBlock} from './app/pet-raid';export {default as RaidBanner} from './app/raid-banner';",resolveDir:resolve('.'),loader:'tsx'},outfile:'.test-output/pet-raid-xmas-ui.mjs',jsx:'automatic',external:['react','react/*','lucide-react'],plugins:[portal],loader:{'.css':'empty','.webp':'empty','.png':'empty'}});
await build({...base,stdin:{contents:"export {emptyState} from './lib/domain/types';export {affinityFor} from './lib/domain/pet-catalog';export {petRaidStart,petRaidHit,petRaidView,advancePetRaid} from './lib/domain/pet-raid';",resolveDir:resolve('.'),loader:'ts'},outfile:'.test-output/pet-raid-xmas-ui-domain.mjs'});
const {RaidBlock,RaidBanner}=await import(pathToFileURL(resolve('.test-output/pet-raid-xmas-ui.mjs')).href);
const d=await import(pathToFileURL(resolve('.test-output/pet-raid-xmas-ui-domain.mjs')).href);
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
globalThis.addEventListener=()=>{};globalThis.removeEventListener=()=>{};globalThis.location={origin:'https://club.example'};
globalThis.window=globalThis;globalThis.document={body:{},hidden:true,documentElement:{style:{}}};
const text=n=>typeof n==='string'||typeof n==='number'?String(n):Array.isArray(n)?n.map(text).join(''):n?.children?.map(text).join('')??'';

const hour=3600000,now=Date.parse('2026-12-19T18:00:00Z'); // 马德里 19:00，第一场协力 20:00 开
const realNow=Date.now;let clock=now;Date.now=()=>clock;
const s=d.emptyState();s.settings.initialized=true;s.settings.ownerAccountId='a0';
for(let i=0;i<3;i++){
 const id='p'+i;s.accounts.push({id:'a'+i,email:'',playerId:id,role:i===2?'admin':'member'});
 s.players.push({id,name:'球友'+i,ownerId:'a'+i,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:'',
  pets:{items:[0,1].map(k=>({id:`${id}-${k}`,kind:['fire','water'][k],source:'draw',at:now-9e7,hatchedAt:now-9e7,grownAt:now-hour,affinity:d.affinityFor(60,'fire'),curve:3}))}});
}
let opened,ran;
const mount=async(i,at)=>{
 clock=at;d.advancePetRaid(s,at);opened=undefined;ran=undefined;
 const items=s.players[i].pets.items.map(p=>({...p,stage:'adult',level:60,name:''})),raid=d.petRaidView(s,s.accounts[i],at);
 const battle={raid,owner:i===0,pets:Object.fromEntries(items.map(p=>[p.id,{hp:500,max:500,wounded:false}]))};
 const data={players:s.players.map(p=>({id:p.id,name:p.name})),treasureShop:{balance:0,petBalance:0,pets:{items,battle}}};
 let r;await act(async()=>{r=create(React.createElement(RaidBlock,{data,battle,open:(...a)=>{opened=a},run:async(...a)=>{ran=a},busy:false}))});return r;
};
const button=(r,label)=>r.root.findAll(n=>n.type==='button').find(b=>text(b.props.children).includes(label)||text(b).includes(label));
const tab=async(r,label)=>act(async()=>r.root.findAll(n=>n.type==='button'&&n.props.role==='tab').find(b=>text(b).includes(label)).props.onClick());

// 只有宗主看得到开启；副宗主没有
let r=await mount(2,now);assert.equal(button(r,'开启霜鹿劫礼'),undefined);
r=await mount(0,now);await act(async()=>button(r,'开启霜鹿劫礼').props.onClick());assert.equal(opened[1],'petRaidStart');

d.petRaidStart(s,s.accounts[0],{event:'xmas'},now);s.settings.petRaid.seed=7;
r=await mount(1,now+1000);let page=text(r.toJSON());
for(const word of ['霜鹿劫礼','滚雪糯团','凿冰','体力','圣诞钟声','出手 · 2 只全上'])assert.ok(page.includes(word),word);
assert.ok(!page.includes('密探灵鸭')&&!page.includes('鸭'),'假驯鹿没倒以前不露馅');
await act(async()=>button(r,'出手 · 2 只全上').props.onClick());assert.equal(opened?.[1]??ran?.[0],'petRaidHit');

// 协力没开：写清楚下一场什么时候，挂灯点不了；到点就能挂、能找
await tab(r,'协力');page=text(r.toJSON());assert.match(page,/20:00–24:00/);assert.ok(!button(r,'挂一盏灯')||button(r,'挂一盏灯').props.disabled,'没开不能挂');
r=await mount(1,now+hour+1000);await tab(r,'协力');assert.match(text(r.toJSON()),/还剩/);
await act(async()=>button(r,'挂一盏灯').props.onClick());assert.equal(ran[0],'petRaidLamp');
await act(async()=>button(r,'烟囱里').props.onClick());assert.deepEqual(ran,['petRaidSearch',{spot:0}]);

// 小铺：雪晶够的能换，不够的写清楚还差多少
s.settings.petRaid.xmas.bags.p1={boxes:0,coal:0,balls:0,bells:0,flakes:300,earned:300};
r=await mount(1,now+hour+2000);await tab(r,'小铺');page=text(r.toJSON());
assert.ok(page.includes('极夜驯鹿')&&page.includes('还差 140'));assert.ok(button(r,'280 雪晶'));

// 打完三次体力就空：按钮写下次恢复的时间
s.settings.petRaid.xmas.energy.p1={n:3,at:now+hour};let at=now+hour+3000;for(let k=0;k<3;k++){for(const p of s.players[1].pets.items){delete p.fight;delete p.wounds;delete p.raidUntil}const go=d.petRaidHit(s,s.accounts[1],{petIds:['p1-0','p1-1'],expectedPrice:0,requestId:crypto.randomUUID()},at,()=>.37);at=go.end+1000;d.advancePetRaid(s,at)}
r=await mount(1,at);const tired=button(r,'体力用完了');assert.ok(tired&&tired.props.disabled);
// 排行只写灵兽币，不写灵蛋
await tab(r,'排行');assert.ok(text(r.toJSON()).includes('功勋排行'));

// 横幅
let b;await act(async()=>{b=create(React.createElement(RaidBanner,{raid:d.petRaidView(s,s.accounts[1],at),name:()=>'',onOpen:()=>{}}))});
assert.match(text(b.toJSON()),/雪夜追鹿/);
// 结束以后只留小铺和排行，直接就在小铺；关门以前不能隐藏
r=await mount(1,s.settings.petRaid.endAt+hour);page=text(r.toJSON());
assert.deepEqual(r.root.findAll(n=>n.type==='button'&&n.props.role==='tab').map(text),['小铺','排行']);assert.ok(page.includes('极夜驯鹿')&&!page.includes('隐藏这场首领战'));
Date.now=realNow;
console.log('霜鹿劫礼页面：开启、出手、协力场次、小铺、体力和横幅都通过');
process.exit(0);
