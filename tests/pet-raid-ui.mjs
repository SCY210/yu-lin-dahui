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
await build({stdin:{contents:"export {default as RaidBanner} from './app/raid-banner';export {RaidStory} from './app/raid-story';",resolveDir:resolve('.'),loader:'tsx'},outfile:'.test-output/pet-raid-ui-notice.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',alias:{'@':resolve('.')},external:['react','react/*','lucide-react'],loader:{'.css':'empty','.webp':'empty','.png':'empty'},logLevel:'error'});
const {RaidBlock}=await import(pathToFileURL(resolve('.test-output/pet-raid-ui.mjs')).href);
const {RaidBanner,RaidStory}=await import(pathToFileURL(resolve('.test-output/pet-raid-ui-notice.mjs')).href);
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
// 回放卡顿（宗主 2026-12-15）：有人在打时，外面这一页每秒跟一次表；全屏画面打开后画面自己 0.25 秒走表，下面被盖住的只 5 秒一次
const realInterval=globalThis.setInterval,ticks=new Map();
globalThis.setInterval=(f,ms,...a)=>{const id=realInterval(f,ms,...a);ticks.set(id,ms);return id};
const realClear=globalThis.clearInterval;globalThis.clearInterval=id=>{ticks.delete(id);return realClear(id)};
const running=()=>[...ticks.values()].sort((a,b)=>a-b);
let r=await mount(0,true);
assert.deepEqual(running(),[1000],'有人在打、没开画面：每秒一次');
assert.ok(text(r.toJSON()).includes('正在打：球友1'));
// 整齐一点 (宗主 2026-12-11): the story and the owner's tools stay folded until tapped
assert.equal(button(r,'宗主：修改结束时间'),undefined);assert.ok(!text(r.toJSON()).includes('昆仑山巅'));
await act(async()=>fold(r,'宗主工具').props.onClick());assert.ok(button(r,'宗主：修改结束时间'));
await act(async()=>fold(r,'活动说明').props.onClick());assert.ok(text(r.toJSON()).includes('每次最多派 6 只一起上'));
await act(async()=>button(r,'观战：球友1').props.onClick());
assert.ok(r.root.findAll(n=>n.props?.['aria-label']==='观战：球友1').length,'the boss view opens on 球友1\'s go');
assert.deepEqual(running(),[250,5000],'观战画面自己 0.25 秒走表，下面这一页 5 秒一次');
await act(async()=>button(r,'观战 球友1 · 退出').props.onClick());
assert.equal(r.root.findAll(n=>n.props?.['aria-label']==='观战：球友1').length,0,'and closes again');
assert.deepEqual(running(),[1000],'关掉画面回到每秒一次');
await act(async()=>r.unmount());
globalThis.setInterval=realInterval;globalThis.clearInterval=realClear;
// a member sees who is fighting but cannot watch them; 球友1 is not offered their own go to watch either
r=await mount(2,false);
assert.ok(text(r.toJSON()).includes('正在打：球友1'));assert.equal(button(r,'观战'),undefined);
await act(async()=>r.unmount());
r=await mount(1,true);
assert.equal(button(r,'观战：球友1'),undefined,'one\'s own go opens by itself, not as 观战');
await act(async()=>r.unmount());
// 每次最多派 6 只 (宗主 2026-12-11): eight healthy pets, the first six ticked, the others cannot be ticked until one is untaken
{const items=[...Array(8)].map((_,k)=>({id:'q'+k,kind:k<2?'pearlcat':['fire','qing','water'][k%3],name:'',stage:k===0?'ascend':'adult',level:60}));
 const battle={raid:d.petRaidView(s,s.accounts[2],at),owner:false,pets:Object.fromEntries(items.map(p=>[p.id,{hp:100,max:100,wounded:false}]))};
 const data={players:[],treasureShop:{balance:0,petBalance:100,pets:{items,battle}}};
 await act(async()=>{r=create(React.createElement(RaidBlock,{data,battle,open:()=>{},run:async()=>{},busy:false}))});
 const boxes=()=>r.root.findAll(n=>n.type==='input'&&n.props.type==='checkbox');
 assert.equal(text(r.toJSON()).split('首领战伤害 +30%').length-1,2);
 assert.equal(text(r.toJSON()).split('40% 回爪').length-1,1,'只有化形的猫显示回爪');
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
// 凶水 · 九婴（2026-12-15）：先只有文字信息；宗主能从这里开，开打以后功勋排行、潮汐、羿弓和这一关的机制都写出来，宗主工具里有九婴规则
{const j=structuredClone(s);delete j.settings.petRaid;for(const p of j.players)for(const x of p.pets.items){delete x.raidUntil;delete x.fight;delete x.wounds}
 const show=async(i,owner,t)=>{const battle={raid:d.petRaidView(j,j.accounts[i],t),owner,pets:{}},data={players:[],treasureShop:{balance:0,petBalance:0,pets:{items:[],battle}}};let x;await act(async()=>{x=create(React.createElement(RaidBlock,{data,battle,open:()=>{},run:async()=>{},busy:false}))});return x};
 r=await show(0,true,now);assert.ok(button(r,'宗主：开启凶水 · 九婴'));await act(async()=>r.unmount());
 d.petRaidStart(j,j.accounts[0],{event:'jiuying',endAt:now+3*86400000},now);
 d.petRaidHit(j,j.accounts[1],{petIds:['p1-0','p1-1','p1-2'],expectedPrice:5,requestId:crypto.randomUUID()},now,()=>0.37);
 r=await show(2,false,now+600000);const words=text(r.toJSON());
 for(const w of ['首领战 · 凶水 · 九婴','封豨','凶水潮汐','羿弓蓄力','封豨破甲','功勋排行','我的功勋'])assert.ok(words.includes(w),w);
 assert.ok(!words.includes('昆仑山巅'));await act(async()=>r.unmount());
 r=await show(0,true,now+600000);await act(async()=>fold(r,'宗主工具').props.onClick());assert.ok(button(r,'宗主：九婴规则'));await act(async()=>r.unmount());}
// 凶水 · 九婴的正式界面（2026-12-15）：每一关的机制状态、九首、潮汐、羿弓、功勋和里程碑、阶段奖励、射日伤害榜；横幅显示现在这一关，羿弓开弦时醒目；
// 3D 画面按新灵宠的编号加载模型；副宗主（不是宗主）看不到宗主的按钮
{const j=structuredClone(s);delete j.settings.petRaid;for(const p of j.players)for(const x of p.pets.items){delete x.raidUntil;delete x.fight;delete x.wounds}
 d.petRaidStart(j,j.accounts[0],{event:'jiuying',endAt:now+5*86400000},now);
 d.petRaidHit(j,j.accounts[1],{petIds:['p1-0','p1-1','p1-2'],expectedPrice:5,requestId:crypto.randomUUID()},now,()=>0.37);
 const raid=j.settings.petRaid;
 const view=(i,t)=>d.petRaidView(j,j.accounts[i],t);
 const show=async(i,owner,t,items=[])=>{const battle={raid:view(i,t),owner,pets:Object.fromEntries(items.map(p=>[p.id,{hp:100,max:100,wounded:false}]))},data={players:[],treasureShop:{balance:0,petBalance:100,pets:{items,battle}}};let x;await act(async()=>{x=create(React.createElement(RaidBlock,{data,battle,open:()=>{},run:async()=>{},busy:false}))});return x};
 const has=(r,...ws)=>{const t=text(r.toJSON());for(const w of ws)assert.ok(t.includes(w),w);return t};
 // 球友1 的这一场还在打：画面按封豨自己的模型加载，带上凶水的场景
 r=await show(1,false,now+2000);
 const frame=r.root.findAll(n=>n.type==='iframe')[0];assert.ok(frame,'one\'s own go fills the screen');
 assert.match(frame.props.src,/[?&]boss=fengxi&/);assert.match(frame.props.src,/&ev=jiuying&mech=fengxi/);assert.match(frame.props.src,/raid\.html\?v=5&/);
 await act(async()=>r.unmount());
 // 跳过（宗主 2026-12-15：画面和灵宠都跳过然后回来）：自己正在打的这一场有「跳过」，点了让服务器马上结算这一场；别人的观战没有
 {const calls=[],battle={raid:view(1,now+2000),owner:false,pets:{}},data={players:[],treasureShop:{balance:0,petBalance:0,pets:{items:[],battle}}};
  await act(async()=>{r=create(React.createElement(RaidBlock,{data,battle,open:()=>{},run:async(action,payload)=>{calls.push([action,payload])},busy:false}))});
  await act(async()=>button(r,'跳过').props.onClick());
  assert.deepEqual(calls,[['petRaidSkip',{goId:raid.live[0].id}]]);assert.ok(button(r,'结算中'),'waits for the server');
  await act(async()=>r.unmount());
  r=await show(2,false,now+2000);assert.equal(button(r,'跳过'),undefined,'nothing to skip on another one\'s page');await act(async()=>r.unmount());}
 // 第 1 关封豨：关卡路线七位、破甲、潮汐、羿弓蓄力、我的功勋和里程碑；出手前估自己的逆势加成
 const items=[{id:'p2-0',kind:'fire',name:'',stage:'adult',level:60},{id:'p2-1',kind:'qing',name:'',stage:'adult',level:60}];
 const late=now+3600000;
 r=await show(2,false,late,items);
 let t=has(r,'封豨','大风','修蛇','猰貐','凿齿','九婴','金乌','封豨破甲','防御 ×','已有 1 位道友出过手','凶水潮汐','羿弓蓄力','1 / 8 人','我的功勋','功勋排行');
 assert.equal(r.root.findAll(n=>n.props?.className==='jy-track').length,1);
 assert.equal(button(r,'宗主'),undefined,'副宗主和道友都没有宗主的按钮');
 // 活动说明讲后羿除六害、九首、潮汐、羿弓、逆势、功勋、阶段奖励、射日
 await act(async()=>fold(r,'活动说明').props.onClick());
 has(r,'大羿','五害','九首','潮汐','羿弓','慈心','功勋','天狗灵蛋','射日');assert.ok(!text(r.toJSON()).includes('昆仑山巅'));for(const w of ['越弱','逆势'])assert.ok(!text(r.toJSON()).includes(w),'不明写弱队加成：'+w);
 await act(async()=>r.unmount());
 // 宗主照样有折叠的宗主工具
 r=await show(0,true,late);assert.equal(button(r,'宗主：修改结束时间'),undefined);await act(async()=>fold(r,'宗主工具').props.onClick());assert.ok(button(r,'宗主：九婴规则'));await act(async()=>r.unmount());
 // 横幅：现在这一关是封豨（不是最后的金乌），潮汐弱点和羿弓进度
 const banner=async(i,t)=>{let x;await act(async()=>{x=create(React.createElement(RaidBanner,{raid:view(i,t),name:id=>id,onOpen:()=>{}}))});return x};
 let b=await banner(2,late);t=text(b.toJSON());
 assert.ok(t.includes('五害 封豨 剩')&&t.includes('潮汐弱点')&&t.includes('羿弓蓄力 1/8 人'),t);assert.ok(!t.includes('金乌'),'not the last boss');await act(async()=>b.unmount());
 // 羿弓开弦：横幅整条换成广播，卡片上也亮起来
 raid.bow={by:[],fired:[{at:late-60000,until:late+7*60000,by:'p1'}]};
 b=await banner(2,late);t=text(b.toJSON());assert.ok(t.startsWith('羿弓开弦！还剩 7 分钟'),t);assert.ok(b.root.findAll(n=>n.type==='button'&&String(n.props.className).includes('raid-banner-bow')).length);await act(async()=>b.unmount());
 r=await show(2,false,late);has(r,'羿弓开弦中','全员伤害 ×2','球友1拉满了弓');await act(async()=>r.unmount());
 raid.bow={by:[],fired:[]};
 // 往后的关：把前面的首领放倒
 const goTo=(k,at)=>{raid.live=[];raid.bosses.forEach((x,i)=>{if(i<k){x.hp=0;x.downAt=at-300000*(k-i)}else{x.hp=x.max;delete x.downAt}});raid.stage=k};
 // 凿齿：举盾和下次换的时间
 goTo(4,late);r=await show(2,false,late);has(r,'凿齿 · 举盾','后换成挺矛','×0.3');await act(async()=>r.unmount());
 r=await show(2,false,late+25*60000);has(r,'凿齿 · 挺矛','后换成举盾');await act(async()=>r.unmount());
 // 猰貐：半血以下噬人
 goTo(3,late);raid.bosses[3].hp=Math.floor(raid.bosses[3].max*0.4);r=await show(2,false,late);has(r,'猰貐 · 噬人','噬人中');await act(async()=>r.unmount());
 // 九婴：还剩 6 首，3 个头显示被斩；不再长头（2026-12-15 用户），九婴倒下活动就结束；横幅写剩几首
 goTo(5,late);const lead=raid.bosses[5];lead.hp=Math.floor(lead.max*6/9)-1;raid.jy={mark:late-10*60000};
 r=await show(2,false,late,items);has(r,'还剩 6 / 9 首','吐息：','斩下的头不会再长回来','九婴倒下活动就结束');assert.ok(!text(r.toJSON()).includes('长头倒计时'));
 // 金乌和九婴同时出场：金乌一张卡和射日伤害榜，出手处可以选打九婴或射日
 has(r,'射日 · 金乌','和九婴同时出场','射日伤害榜','还没有人射日','打九婴 · 2 只','射日 · 打金乌');
 assert.equal(r.root.findAll(n=>n.type==='li'&&String(n.props.className).startsWith('cut')).length,3);
 assert.equal(r.root.findAll(n=>n.type==='li'&&String(n.props.className).startsWith('up')).length,6);await act(async()=>r.unmount());
 b=await banner(2,late);{const t=text(b.toJSON());assert.ok(t.includes('九婴 剩 6 首')&&t.includes('金乌同时当空可射日'),t)}await act(async()=>b.unmount());
 // 阶段奖励记录和抽签结果
 raid.stageRewards=[{stage:0,at:late-5*3600000,coins:30,players:['p1','p2'],eggs:[{playerId:'p1',kind:'turtle',petId:'x'}]}];
 // 射日：没有血条，射日伤害榜
 goTo(6,late);raid.sun={p1:{d:12345,at:late-1000,hits:1}};
 r=await show(2,false,late);has(r,'射日：没有血条','射日伤害榜','球友1','12,345','阶段奖励','封豨倒下','2 人各 30 灵兽币（有你）','抽中灵蛋：球友1');await act(async()=>r.unmount());
 b=await banner(2,late);t=text(b.toJSON());assert.ok(t.includes('射日：金乌当空'),t);await act(async()=>b.unmount());
 // 开场弹窗只放一屏要点（2026-12-15 宗主：别做成要一直往下滑的），完整的在「活动说明」
 let st;await act(async()=>{st=create(React.createElement(RaidStory,{raid:view(2,late).raid,compact:true}))});{const c=text(st.toJSON());for(const w of ['依次讨伐','羿之慈心','特攻灵宠','活动说明'])assert.ok(c.includes(w),w);assert.ok(!c.includes('随羿出征')&&!c.includes('射日伤害打到'),'弹窗不放完整规则')}await act(async()=>st.unmount());}
console.log('PASS pet raid UI: story and owner tools folded; the owner watches a go on now and leaves at will; members cannot; six pets a go at most; 凶水 · 九婴: stages, mechanics, heads, tide, bow, merit, records, banner and the boss model by its own id');
