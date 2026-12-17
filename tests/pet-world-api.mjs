import assert from 'node:assert/strict';
import {AsyncLocalStorage} from 'node:async_hooks';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {seedAccountNoticeFixture} from './helpers/account-notice.mjs';
import {sqliteD1} from './helpers/sqlite-d1.mjs';

// 灵兽世界 (docs/PET_WORLD.md) through the real route and SQLite: planting, watering and harvesting by the clock, the bag
// cap, seeds for coins only, forage points and landmarks once, minigame settlement in a plausible range with a daily
// count, feeding and brewing under their caps, repeats of one request, the owner's rules (never a deputy), and that
// actions on the world record alone leave the club state unwritten and nothing in the world ever pays coins.
mkdirSync('.test-output',{recursive:true});
const fixture=globalThis.__world={env:{},identity:new AsyncLocalStorage()};
await build({stdin:{contents:`export {GET,POST} from './app/api/pet-world/route';export {load,save} from './lib/store';export {emptyState} from './lib/domain/types';export {coinFixture,coinEpoch} from './tests/helpers/automatic-coins-fixture';export {appendPetLedger,petCoinBalance} from './lib/domain/treasure-ledger';export {affinityFor,petAffinityOf} from './lib/domain/pet-catalog';export {forageOf,marks,games,defaultWorldRules,applyWorldPatch} from './lib/domain/pet-world';`,resolveDir:process.cwd(),loader:'ts'},outfile:'.test-output/pet-world-api.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'world-test',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'world'}));
 b.onResolve({filter:/(?:^|\/)auth$/},()=>({path:'auth',namespace:'world'}));
 b.onLoad({filter:/.*/,namespace:'world'},a=>({loader:'js',contents:a.path==='env'?'export const env=globalThis.__world.env;':'export const getAppUser=async()=>globalThis.__world.identity.getStore()??null;export const passwordEnabled=async()=>true;'}));
}}]});
const db=sqliteD1();fixture.env.DB=db.db;
const api=await import(pathToFileURL(resolve('.test-output/pet-world-api.mjs')).href);
const origin='https://club.example',url=origin+'/api/pet-world',realNow=Date.now,realRandom=crypto.getRandomValues.bind(crypto);
let now=Date.parse('2035-03-26T10:00:00Z');Date.now=()=>now;   // a Monday
const hour=3600000;
const user=i=>i===null?null:{userId:i?'member'+i:'owner',method:'password',displayName:'Fictional'};
const get=i=>fixture.identity.run(user(i),()=>api.GET());
const send=(i,body)=>fixture.identity.run(user(i),()=>api.POST(new Request(url,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)})));
const check=async(res,expected=200)=>{const r=await res;assert.equal(r.status,expected,await r.clone().text());return r.json()};
const act=(i,body,expected=200)=>check(send(i,{requestId:crypto.randomUUID(),...body}),expected);
/** Every random draw of the route comes from this list, then from the real generator. */
let script=[];
crypto.getRandomValues=a=>{if(script.length&&a instanceof Uint32Array&&a.length===1){a[0]=Math.floor(script.shift()*4294967296)>>>0;return a}return realRandom(a)};
const row=async(player='p1')=>{const r=await db.db.prepare('SELECT payload FROM pet_world WHERE player_id=?').bind(player).first();return r?JSON.parse(r.payload):null};
const setRow=(rec,player='p1')=>db.db.prepare('UPDATE pet_world SET payload=? WHERE player_id=?').bind(JSON.stringify(rec),player).run();
const commits=async()=>(await db.db.prepare('SELECT COUNT(*) AS n FROM commits').first()).n;
const worldRows=async player=>(await api.load()).treasureLedger.filter(r=>r.playerId===player&&r.reason.startsWith('灵兽世界'));
try{
 const s=api.coinFixture();s.players[7].enabled=false;
 s.accounts[2].role='admin';   // a deputy (副宗主): an admin who is not the owner
 const pet=(id,kind,lv)=>({id,kind,at:api.coinEpoch-86400000,source:'draw',hatchedAt:api.coinEpoch-86400000,grownAt:api.coinEpoch-3600000,affinity:api.affinityFor(lv,kind),curve:3});
 s.players[1].pets={items:[pet('w-fire','fire',10),pet('w-water','water',8),pet('w-cap','fire',25)]};
 api.appendPetLedger(s,{playerId:'p1',delta:5000,kind:'grant',reason:'测试',actor:'owner',at:api.coinEpoch,requestId:'seed-p1'});
 await seedAccountNoticeFixture(s);
 await api.save(s,'fictitious-world',api.emptyState());

 // the signed-out and the disabled are refused; a member sees a fresh world and reading writes nothing
 await check(get(null),401);await check(get(7),403);
 let st=await check(get(1));
 assert.equal(st.plots.length,6);assert.ok(st.plots.every(p=>p===null));assert.deepEqual(st.bag,{});assert.equal(st.balance,5000);
 assert.equal(st.forage.length,14,'sixteen points a day, the two in 雾谷 hidden until it is open');
 assert.deepEqual(st.games,{fish:0,herb:0,bug:0,dig:0,hop:0,star:0});assert.deepEqual(st.rare,{});assert.equal(st.canEdit,undefined);assert.equal(st.pets.length,3);
 assert.equal(await row(),null,'entering the world writes no row');

 // seeds: only the common ones are for sale, at the price shown; the coins leave through the ledger
 let r=await send(1,{action:'buy',crop:'tongxin',count:1,price:6,requestId:crypto.randomUUID()});assert.equal(r.status,400);assert.match((await r.json()).error,/不卖/);
 r=await send(1,{action:'buy',crop:'zhuyan',count:2,price:5,requestId:crypto.randomUUID()});assert.equal(r.status,409,'a stale price is refused');
 const buyId=crypto.randomUUID();
 st=await check(send(1,{action:'buy',crop:'zhuyan',count:8,price:6,requestId:buyId}));
 assert.equal(st.bag['s:zhuyan'],8);assert.equal(st.balance,5000-48);
 st=await check(send(1,{action:'buy',crop:'zhuyan',count:8,price:6,requestId:buyId}));
 assert.equal(st.bag['s:zhuyan'],8,'the same request again buys nothing more');assert.equal(st.balance,5000-48);assert.equal(st.last.id,buyId);

 // planting, watering and harvesting are the world's alone: the club state is not written
 const before=await commits();
 st=await act(1,{action:'plant',plots:[0,1,2],crop:'zhuyan'});
 assert.equal(st.bag['s:zhuyan'],5);assert.equal(st.plots[0].crop,'zhuyan');assert.equal(st.plots[0].ready,now+4*hour);
 await act(1,{action:'plant',plots:[0],crop:'zhuyan'},400);await act(1,{action:'plant',plots:[6],crop:'zhuyan'},400);
 await act(1,{action:'plant',plots:[3],crop:'bibo'},400);
 await act(1,{action:'harvest',plots:[0]},400);
 now+=2*hour;
 st=await act(1,{action:'water',plots:[0]});
 assert.equal(st.plots[0].ready,now+1.5*hour,'the remaining two hours shrink by a quarter');assert.equal(st.plots[0].watered,true);
 await act(1,{action:'water',plots:[0]},400);
 now+=1.5*hour;
 const harvestId=crypto.randomUUID();
 st=await check(send(1,{action:'harvest',plots:[0,1,2],requestId:harvestId}));
 assert.equal(st.bag.zhuyan,2,'only the watered plot is ripe: two fruits');assert.equal(st.plots[0],null);assert.ok(st.plots[1]);
 st=await check(send(1,{action:'harvest',plots:[0,1,2],requestId:harvestId}));assert.equal(st.bag.zhuyan,2,'a repeat harvests nothing more');
 now+=hour;st=await act(1,{action:'harvest',plots:[1,2]});assert.equal(st.bag.zhuyan,6);
 // a full bag keeps the crop in the ground
 st=await act(1,{action:'plant',plots:[0],crop:'zhuyan'});now+=5*hour;
 let rec=await row();rec.bag.zhuyan=98;await setRow(rec);
 r=await send(1,{action:'harvest',plots:[0],requestId:crypto.randomUUID()});assert.equal(r.status,400);assert.match((await r.json()).error,/99/);
 rec=await row();assert.ok(rec.plots[0],'still planted');rec.bag.zhuyan=6;await setRow(rec);
 await act(1,{action:'harvest',plots:[0]});

 // forage points: where the shared rule says, once each a day, 雾谷 only with the pass
 const day='2035-03-26',spots=api.forageOf(day,'p1');
 assert.equal(spots.length,16);assert.deepEqual(st.forage.map(f=>f.id),spots.filter(f=>f.zone!=='mist').map(f=>f.id));
 const spot=spots.find(f=>f.zone==='bamboo'),misty=spots.find(f=>f.zone==='mist');
 script=[0.1,0.9];st=await act(1,{action:'forage',spot:spot.id});
 assert.equal(st.bag.chizhi,2);assert.ok(st.forage.find(f=>f.id===spot.id).taken);
 await act(1,{action:'forage',spot:spot.id},400);await act(1,{action:'forage',spot:misty.id},400);await act(1,{action:'forage',spot:'bamboo-99'},400);

 // landmarks: once each; the cave mouth opens 古洞, the pass in the cart opens 雾谷
 await act(1,{action:'mark',mark:'c1'},400);
 st=await act(1,{action:'mark',mark:'v1'});assert.equal(st.bag['s:tongxin'],1);assert.deepEqual(st.marks,['v1']);
 await act(1,{action:'mark',mark:'v1'},400);
 await act(1,{action:'game',game:'dig',score:5,ms:20000},400);
 st=await act(1,{action:'mark',mark:'b3'});assert.deepEqual(st.zones,['cave']);assert.equal(st.last.unlocked,'cave');
 st=await act(1,{action:'mark',mark:'c2'});assert.deepEqual(st.zones,['cave','mist']);assert.equal(st.forage.length,16);
 script=[0.9];st=await act(1,{action:'forage',spot:misty.id});assert.equal(st.bag.huanhun,2);

 // minigames: a score out of range, a round too short, and two rounds too close are refused; rewards go by tier
 await act(1,{action:'game',game:'fish',score:101,ms:20000},400);
 await act(1,{action:'game',game:'herb',score:20,ms:5000},400);
 script=[0.99,0.99,0.99];st=await act(1,{action:'game',game:'fish',score:90,ms:20000});
 assert.equal(st.last.tier,3);assert.equal(st.bag.fish,3);assert.equal(st.games.fish,1);assert.equal(st.last.rewarded,true);
 await act(1,{action:'game',game:'fish',score:90,ms:20000},400);
 now+=60000;st=await act(1,{action:'game',game:'fish',score:10,ms:20000});
 assert.equal(st.last.tier,0);assert.equal(st.bag.fish,3,'below the first line: nothing');assert.equal(st.games.fish,2);
 for(let n=0;n<3;n++){now+=60000;script=[0.99];st=await act(1,{action:'game',game:'fish',score:40,ms:20000})}
 assert.equal(st.games.fish,5);assert.equal(st.bag.fish,6);
 now+=60000;st=await act(1,{action:'game',game:'fish',score:100,ms:20000});
 assert.equal(st.last.rewarded,false);assert.equal(st.bag.fish,6,'the sixth round of the day is for practice');assert.equal(st.games.fish,5);
 // 踏波 and 观星: a score needs the time it takes to play; a rare seed counts toward the week's ceiling
 await act(1,{action:'game',game:'hop',score:121,ms:60000},400);
 await act(1,{action:'game',game:'hop',score:100,ms:19000},400);
 await act(1,{action:'game',game:'star',score:40,ms:19000},400);
 now+=60000;script=[0.05];st=await act(1,{action:'game',game:'hop',score:50,ms:30000});
 assert.equal(st.last.tier,3);assert.deepEqual(st.last.gains,{'s:bibo':3,fish:1,'s:tongxin':1});assert.equal(st.games.hop,1);assert.deepEqual(st.rare,{'s:tongxin':1});
 now+=60000;script=[0.99];st=await act(1,{action:'game',game:'star',score:33,ms:40000});
 assert.equal(st.last.tier,3);assert.deepEqual(st.last.gains,{wudao:2,dust:1});assert.equal(st.games.star,1);assert.deepEqual(st.rare,{'s:tongxin':1});
 assert.deepEqual((await row()).rare.n,{'s:tongxin':1});
 // 挖宝 (minesweeper): the cave's depth comes with the score; bounds and times go by it, an unknown depth is refused
 await act(1,{action:'game',game:'dig',score:9,ms:20000},400);
 await act(1,{action:'game',game:'dig',score:9,ms:20000,level:'abyss'},400);
 await act(1,{action:'game',game:'dig',score:12,ms:9000,level:'deep'},400);
 await act(1,{action:'game',game:'dig',score:10,ms:20000,level:'deep'},400);
 st=await act(1,{action:'game',game:'dig',score:2,ms:20000,level:'deep'});
 assert.equal(st.last.tier,0,'深洞 starts paying at 3');assert.equal(st.games.dig,1);assert.match(st.last.text,/深洞/);
 now+=60000;st=await act(1,{action:'game',game:'dig',score:1,ms:20000});
 assert.equal(st.last.tier,0);assert.equal(st.games.dig,2);assert.match(st.last.text,/浅洞/);
 assert.equal(await commits(),before,'none of this wrote the club state');

 // feeding: the favourite element ×1.5, six a day for each pet, never past the training cap
 const affinity=async id=>api.petAffinityOf((await api.load()).players[1].pets.items.find(x=>x.id===id));
 let a0=await affinity('w-fire');
 st=await act(1,{action:'feed',petId:'w-fire',crop:'zhuyan',count:2});
 assert.equal(await affinity('w-fire'),a0+24);assert.equal(st.bag.zhuyan,6);assert.equal(st.pets.find(p=>p.id==='w-fire').fed,2);assert.equal(st.last.affinity,24);
 a0=await affinity('w-water');
 await act(1,{action:'feed',petId:'w-water',crop:'zhuyan',count:1});assert.equal(await affinity('w-water'),a0+8,'not its element: ×1');
 r=await send(1,{action:'feed',petId:'w-fire',crop:'zhuyan',count:5,requestId:crypto.randomUUID()});assert.equal(r.status,400);assert.match((await r.json()).error,/还能吃 4 个/);
 r=await send(1,{action:'feed',petId:'w-cap',crop:'zhuyan',count:1,requestId:crypto.randomUUID()});assert.equal(r.status,400);assert.match((await r.json()).error,/Lv\.25/);
 await act(1,{action:'feed',petId:'w-fire',crop:'chizhi',count:1},400);await act(1,{action:'feed',petId:'nobody',crop:'zhuyan',count:1},400);
 assert.equal((await row()).bag.zhuyan,5,'refused feeds eat nothing');

 // brewing: the recipe, the weekly cap and the garden's own stock limit; the pill lands where a bought one would
 r=await send(1,{action:'brew',pill:'revive',requestId:crypto.randomUUID()});assert.equal(r.status,400);assert.match((await r.json()).error,/还差.*灵石 ×1/);
 st=await act(1,{action:'brew',pill:'heal'});
 assert.equal(st.potions.heal,1);assert.equal(st.bag.chizhi,1);assert.equal(st.bag.fish,6);assert.equal(st.brewed.heal,1);
 assert.equal((await api.load()).players[1].pets.potions.heal,1);
 rec=await row();Object.assign(rec.bag,{chizhi:60,fish:40,yuehua:4});rec.brew.n.heal=14;await setRow(rec);
 r=await send(1,{action:'brew',pill:'heal',requestId:crypto.randomUUID()});assert.equal(r.status,400);assert.match((await r.json()).error,/这周最多炼 14 颗/);
 st=await act(1,{action:'brew',pill:'regen'});assert.ok(st.potions.regenUntil===now+hour,'回元丹 is taken on the spot for an hour');
 const full=await api.load();full.players[1].pets.potions.heal=20;await api.save(full,'fill-heal',await api.load());
 rec=await row();rec.brew.n.heal=0;await setRow(rec);
 r=await send(1,{action:'brew',pill:'heal',requestId:crypto.randomUUID()});assert.equal(r.status,400);assert.match((await r.json()).error,/最多存 20 颗/);
 // a new week: the count starts again
 rec=await row();rec.brew.n.heal=14;await setRow(rec);
 now+=7*86400000;st=await check(get(1));assert.equal(st.brewed.heal,0);assert.equal(st.games.fish,0);assert.equal(st.pets.find(p=>p.id==='w-fire').fed,0);

 // plots and decorations cost coins; decorations are one each and can be put away
 r=await send(1,{action:'expand',price:1,requestId:crypto.randomUUID()});assert.equal(r.status,409);
 let coins=st.balance;
 st=await act(1,{action:'expand',price:300});assert.equal(st.plots.length,7);assert.equal(st.balance,coins-300);
 st=await act(1,{action:'deco',deco:'lantern',price:200});assert.deepEqual(st.deco,{owned:['lantern'],placed:['lantern']});assert.equal(st.balance,coins-500);
 await act(1,{action:'deco',deco:'lantern',price:200},400);
 st=await act(1,{action:'place',deco:'lantern',on:false});assert.deepEqual(st.deco.placed,[]);
 await act(1,{action:'place',deco:'pond',on:true},400);
 r=await send(2,{action:'deco',deco:'statue',price:5000,requestId:crypto.randomUUID()});assert.equal(r.status,400,'no coins, no statue');

 // the follower: only one's own hatched pets
 r=await send(1,{action:'pet',petId:'nobody'});assert.equal(r.status,400);
 st=await check(send(1,{action:'pet',petId:'w-water'}));assert.equal(st.petId,'w-water');

 // the owner's rules; a deputy has no button and is refused
 const rules={...api.defaultWorldRules,gamesPerDay:2,fedPerDay:3,plots:[10,20,30,40,50,60],seeds:{...api.defaultWorldRules.seeds,zhuyan:9}};
 st=await check(get(2));assert.equal(st.canEdit,undefined,'the deputy gets no owner controls');
 r=await send(2,{action:'rules',rules});assert.equal(r.status,403);
 r=await send(1,{action:'rules',rules});assert.equal(r.status,403);
 st=await check(get(0));assert.equal(st.canEdit,true);
 st=await check(send(0,{action:'rules',rules}));assert.deepEqual(st.rules,rules);
 assert.ok((await api.load()).audits.some(a=>a.action==='petWorldRules'));
 st=await check(get(1));assert.equal(st.rules.gamesPerDay,2);
 await act(1,{action:'buy',crop:'zhuyan',count:1,price:6},409);
 st=await act(1,{action:'expand',price:20});assert.equal(st.plots.length,8);

 // 模拟两个终端。买种子已读旧存档但还没提交时，另一个窗口先浇水。
 now+=120000;
 rec=await row();rec.plots[0]={crop:'zhuyan',at:now,ready:now+4*hour};await setRow(rec);
 const beforeMix=await check(get(1)),batch=db.db.batch;
 const firstWater=crypto.randomUUID(),purchase=crypto.randomUUID();
 let otherResult,rounds=0;
 db.db.batch=async qs=>{
  if(qs.some(q=>q.query.includes('INSERT INTO pet_world'))&&rounds++===0)otherResult=await act(1,{action:'water',plots:[0],requestId:firstWater});
  return batch(qs);
 };
 try{st=await act(1,{action:'buy',crop:'bibo',price:6,count:1,requestId:purchase})}finally{db.db.batch=batch}
 assert.equal(rounds,2);assert.ok(otherResult.plots[0].watered&&st.plots[0].watered);
 assert.ok(st.log.some(x=>x.id===firstWater));assert.equal(st.balance,beforeMix.balance-6);
 assert.equal(st.bag['s:bibo'],(beforeMix.bag['s:bibo']??0)+1);
 assert.equal((await worldRows('p1')).filter(x=>x.requestId==='world-buy:'+purchase).length,1);

 // 只有本账号、同一世界和宗门版本、同一天才使用小响应。重发或版本落后就补回完整视图。
 const partial=(i,body,base)=>fixture.identity.run(user(i),()=>api.POST(new Request(url,{method:'POST',
  headers:{origin,'content-type':'application/json','x-pet-world-base':base},body:JSON.stringify({actor:user(i).userId,...body})})));
 const plant={action:'plant',plots:[7],crop:'bibo',requestId:crypto.randomUUID()};
 const delta=await check(partial(1,plant,st.basis));
 assert.equal(delta.patch,true);assert.ok(!delta.log&&!delta.pets&&!delta.potions&&delta.balance===undefined);
 assert.ok(delta.basis&&delta.basis!==st.basis&&delta.plots[7].crop==='bibo');
 const projected=api.applyWorldPatch(st,delta);
 const fullAfter=await check(partial(1,plant,st.basis));
 assert.equal(fullAfter.patch,undefined);assert.deepEqual(projected,fullAfter);
 await check(partial(7,{...plant,requestId:crypto.randomUUID()},delta.basis),403);
 await check(partial(1,{...plant,actor:'member2'},delta.basis),409);
 const editCount=(await api.load()).audits.filter(x=>x.action==='petWorldRules').length;
 await check(partial(2,{action:'rules',rules},delta.basis),403);
 assert.equal((await api.load()).audits.filter(x=>x.action==='petWorldRules').length,editCount);
 now+=86400000;
 const water=await check(partial(1,{action:'harvest',plots:[7],requestId:crypto.randomUUID()},delta.basis));
 assert.ok(!water.patch&&water.pets.length===3&&water.day!==delta.day);

 // 新版数量明确，五种都先入储物戒。时效丹服用前不会占用时段，服用库存不收费。
 rec=await row();
 Object.assign(rec.bag,{chizhi:60,yuehua:28,goldfish:8,iron:9,wudao:15,dust:16,fish:18,stone:15,huanhun:20});await setRow(rec);
 for(const pill of ['regen','raid']){
  const old=await check(get(1)),id=crypto.randomUUID(),useId=crypto.randomUUID(),key=pill+'Until';
  const actions=await commits();
  st=await act(1,{action:'brew',pill,count:3,requestId:id});
  assert.equal(await commits(),actions+1);assert.equal(st.potions[pill],3);assert.equal(st.potions[key],0);
  assert.equal(st.brewed[pill],3);assert.equal(st.bag.yuehua,old.bag.yuehua-3);
  assert.equal(st.balance,old.balance);
  const retry=await act(1,{action:'brew',pill,count:3,requestId:id});assert.equal(retry.potions[pill],3);
  await act(1,{action:'brew',pill,count:3},400);
  const use=await act(1,{action:'use',pill,requestId:useId});assert.equal(use.potions[pill],2);
  assert.equal(use.potions[key],now+hour);assert.equal(use.balance,old.balance);
  const again=await act(1,{action:'use',pill,requestId:useId});assert.equal(again.potions[pill],2);assert.equal(again.potions[key],now+hour);
  const more=await act(1,{action:'brew',pill,count:1});assert.equal(more.potions[pill],3);assert.equal(more.potions[key],now+hour);
 }
 for(const pill of ['wisdom','revive']){
  const old=await check(get(1));st=await act(1,{action:'brew',pill,count:3});
  assert.equal(st.potions[pill],old.potions[pill]+3);assert.equal(st.brewed[pill],3);
 }
 const protectedBefore=await row();
 await act(1,{action:'brew',pill:'heal',count:2},400);
 await act(1,{action:'brew',pill:'raid',count:0},400);
 await act(1,{action:'use',pill:'wisdom'},400);
 assert.deepEqual(await row(),protectedBefore);

 // 临近普通培养上限时只吃够升级的果子。
 const state=await api.load();state.players.find(x=>x.id==='p1').pets.items.find(x=>x.id==='w-fire').affinity=api.affinityFor(25,'fire')-1;
 await api.save(state,'near-ordinary-limit',await api.load());
 rec=await row();rec.bag.zhuyan=7;await setRow(rec);
 st=await act(1,{action:'feed',petId:'w-fire',crop:'zhuyan',count:3});
 assert.equal(st.last.affinity,1);assert.equal(st.bag.zhuyan,6);assert.equal(st.pets.find(x=>x.id==='w-fire').fed,1);

 // nothing in the world ever pays coins: every ledger line it wrote takes coins away
 const lines=await worldRows('p1');
 assert.ok(lines.length>=4);assert.ok(lines.every(l=>l.delta<0&&l.currency==='pet'),'the world never mints 灵兽币');
 const all=(await api.load()).treasureLedger.filter(l=>l.playerId==='p1');
 assert.equal(all.filter(l=>l.delta>0).length,1,'the only income is the test grant');
 console.log('PASS 灵兽世界 API: fresh world without a write, seeds for coins, planting/watering/harvest by the clock, the bag cap, forage once a day, landmarks unlock zones, minigame range and daily count, feeding ×1.5 with caps, brewing with weekly and stock limits, plots and decorations, repeats ignored, owner-only rules with the deputy refused, world-only actions leave the club unwritten, no coins minted');
}finally{Date.now=realNow;crypto.getRandomValues=realRandom}
