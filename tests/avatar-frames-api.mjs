// Real handlers and transactional SQLite with fictional accounts only; no live requests.
import assert from 'node:assert/strict';
import {AsyncLocalStorage} from 'node:async_hooks';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sqliteD1} from './helpers/sqlite-d1.mjs';
import {seedAccountNoticeFixture} from './helpers/account-notice.mjs';

mkdirSync('.test-output',{recursive:true});
const fixture=globalThis.__avatarFramesApi={env:{},identity:new AsyncLocalStorage()};
await build({stdin:{contents:`export {GET,POST} from './app/api/club/route';export {load,save} from './lib/store';export {emptyState} from './lib/domain/types';export {treasureBalance,treasureGrant} from './lib/domain/treasure-shop';export {frameBoxPrice,frameSellPrice,avatarFrames,frameDrawOdds,frameDrawTotalWeight} from './lib/domain/avatar-frames';export {coinEpoch,coinFixture} from './tests/helpers/automatic-coins-fixture';`,resolveDir:process.cwd(),loader:'ts'},outfile:'.test-output/avatar-frames-api.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'isolated-avatar-frames',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'avatar-frames'}));
 b.onResolve({filter:/(?:^|\/)auth$/},()=>({path:'auth',namespace:'avatar-frames'}));
 b.onLoad({filter:/.*/,namespace:'avatar-frames'},a=>({loader:'js',contents:a.path==='env'?'export const env=globalThis.__avatarFramesApi.env;':'export const getAppUser=async()=>globalThis.__avatarFramesApi.identity.getStore()??null;export const passwordEnabled=async()=>true;'}));
}}]});
const db=sqliteD1();fixture.env.DB=db.db;
const api=await import(pathToFileURL(resolve('.test-output/avatar-frames-api.mjs')).href);
const originalNow=Date.now;Date.now=()=>api.coinEpoch;
// 机缘匣的随机数来自 crypto.getRandomValues：这里固定成 roll（0 落在金档并抽第一款没有的灵环），让结果可预期。
const realRandom=crypto.getRandomValues.bind(crypto);let roll=0;
crypto.getRandomValues=array=>{if(array instanceof Uint32Array&&array.length===1){array[0]=Math.floor(roll*2**32);return array}return realRandom(array)};
const rollFor=tier=>{let from=0;for(const o of api.frameDrawOdds){if(o.tier===tier)return (from+o.weight/2)/api.frameDrawTotalWeight;from+=o.weight}};
const identity=id=>({userId:id,method:'password',displayName:'Fictional '+id});
const origin='https://club.example';
const get=async id=>fixture.identity.run(identity(id),()=>api.GET(new Request(origin+'/api/club')));
const post=async(id,action,payload,requestId=crypto.randomUUID(),revision)=>{
 revision??=(await api.load()).revision;
 return fixture.identity.run(identity(id),()=>api.POST(new Request(origin+'/api/club',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({action,payload,requestId,revision,actor:id})})));
};
try{
 const s=api.coinFixture(),price=api.frameBoxPrice;
 api.treasureGrant(s,s.accounts[0],{playerId:'p1',amount:price*2,reason:'Fictional grant',requestId:crypto.randomUUID()},api.coinEpoch);
 await seedAccountNoticeFixture(s);await api.save(s,'fictional-seed',api.emptyState());
 // A draw takes its replay key from the write envelope and does not need the latest revision, like a shop purchase.
 const requestId=crypto.randomUUID(),stale=(await api.load()).revision-1;
 let r=await post('member1','frameDraw',{expectedPrice:price},requestId,stale);assert.equal(r.status,200,await r.clone().text());
 let stored=await api.load(),p=stored.players.find(p=>p.id==='p1');
 assert.equal(p.avatarFrames.length,1);assert.equal(p.avatarFrame,p.avatarFrames[0].id);assert.equal(api.treasureBalance(stored,'p1'),price);
 r=await post('member1','frameDraw',{expectedPrice:price},requestId);assert.equal(r.status,200);
 stored=await api.load();assert.equal(stored.players.find(p=>p.id==='p1').avatarFrames.length,1,'A resent draw is not charged twice');assert.equal(api.treasureBalance(stored,'p1'),price);
 r=await post('member2','frameDraw',{expectedPrice:price});assert.notEqual(r.status,200,'No coins, no draw');
 r=await post('member1','frameDraw',{expectedPrice:price});assert.equal(r.status,200);
 stored=await api.load();p=stored.players.find(p=>p.id==='p1');assert.equal(new Set(p.avatarFrames.map(f=>f.id)).size,2);assert.equal(api.treasureBalance(stored,'p1'),0);
 r=await post('member1','frameEquip',{frameId:null});assert.equal(r.status,200);assert.equal((await api.load()).players.find(p=>p.id==='p1').avatarFrame,undefined);
 const other=api.avatarFrames.filter(f=>f.box==='classic'&&!f.upgrade).find(f=>!p.avatarFrames.some(o=>o.id===f.id)).id;
 r=await post('member1','frameEquip',{frameId:other});assert.notEqual(r.status,200,'Only owned frames can be worn');
 r=await post('member1','frameEquip',{frameId:p.avatarFrames[0].id});assert.equal(r.status,200);
 // Other members see the worn frame and the collection, but never the replay keys.
 const view=await (await get('member2')).json(),seen=view.players.find(x=>x.id==='p1');
 assert.equal(seen.avatarFrame,p.avatarFrames[0].id);assert.equal(seen.avatarFrames.length,2);assert.ok(seen.avatarFrames.every(f=>!Object.hasOwn(f,'requestId')));
 assert.equal(view.treasureShop.frameBox.price,price);assert.deepEqual(view.treasureShop.frameBoxes[0],{id:'classic',name:'天机匣',price,size:api.avatarFrames.filter(f=>f.box==='classic'&&!f.upgrade).length});
 // 卖回：正戴着的灵环只入账一次 frameSellPrice 羽币并自动卸下，之后机缘匣还能再抽到它。
 const sellPrice=api.frameSellPrice,sold=p.avatarFrames[0].id,kept=p.avatarFrames[1].id,sellId=crypto.randomUUID();
 r=await post('member1','frameSell',{frameId:sold,expectedPrice:sellPrice+1});assert.equal(r.status,409,'A changed sell price needs a new confirmation');
 r=await post('member1','frameSell',{frameId:other,expectedPrice:sellPrice});assert.notEqual(r.status,200,'A frame not owned cannot be sold');
 r=await post('member2','frameSell',{frameId:sold,expectedPrice:sellPrice});assert.notEqual(r.status,200,"Nobody sells another member's frame");
 stored=await api.load();assert.equal(stored.players.find(p=>p.id==='p1').avatarFrames.length,2);assert.equal(api.treasureBalance(stored,'p1'),0);
 r=await post('member1','frameSell',{frameId:sold,expectedPrice:sellPrice},sellId,(await api.load()).revision-1);assert.equal(r.status,200,await r.clone().text());
 stored=await api.load();p=stored.players.find(p=>p.id==='p1');
 assert.deepEqual(p.avatarFrames.map(f=>f.id),[kept]);assert.equal(p.avatarFrame,undefined,'The sold frame was worn, so it comes off');assert.equal(api.treasureBalance(stored,'p1'),sellPrice);
 assert.equal(stored.treasureLedger.at(-1).kind,'refund');assert.ok(stored.audits.some(a=>a.action==='frameSell'&&a.changes.frameId===sold));
 r=await post('member1','frameSell',{frameId:sold,expectedPrice:sellPrice},sellId);assert.equal(r.status,200);
 stored=await api.load();assert.equal(api.treasureBalance(stored,'p1'),sellPrice,'A resent sale is not paid twice');
 // 已提交的请求编号在执行规则前就按重复请求返回，挪用于另一次出售或抽盒都不会改动任何数据。
 for(const [action,payload] of [['frameSell',{frameId:kept,expectedPrice:sellPrice}],['frameDraw',{expectedPrice:price}]]){r=await post('member1',action,payload,sellId);assert.equal((await r.json()).duplicate,true)}
 stored=await api.load();assert.deepEqual(stored.players.find(p=>p.id==='p1').avatarFrames.map(f=>f.id),[kept]);assert.equal(api.treasureBalance(stored,'p1'),sellPrice);
 r=await post('owner','treasureGrant',{playerId:'p1',amount:price*api.avatarFrames.filter(f=>f.box==='classic'&&!f.upgrade).length-sellPrice,reason:'Fictional grant'});assert.equal(r.status,200,await r.clone().text());
 for(let i=1;i<api.avatarFrames.filter(f=>f.box==='classic'&&!f.upgrade).length;i++){r=await post('member1','frameDraw',{expectedPrice:price});assert.equal(r.status,200,await r.clone().text())}
 stored=await api.load();p=stored.players.find(p=>p.id==='p1');
 assert.equal(p.avatarFrames.length,api.avatarFrames.filter(f=>f.box==='classic'&&!f.upgrade).length);assert.ok(p.avatarFrames.some(f=>f.id===sold),'A sold frame can be drawn again');assert.equal(api.treasureBalance(stored,'p1'),price);
 r=await post('member1','frameDraw',{expectedPrice:price});assert.notEqual(r.status,200,'A full set cannot draw');
 // 宗主调整灵环: only the owner can swap a member's frame; it is worn at once and no coins move.
 const from=p.avatarFrames.find(f=>f.id!=='sea-trident').id,to=api.avatarFrames.find(f=>f.box!=='classic').id;
 r=await post('member1','frameSwap',{playerId:'p1',from,to});assert.notEqual(r.status,200,'A member cannot swap frames');
 r=await post('owner','frameSwap',{playerId:'p1',from,to});assert.equal(r.status,200,await r.clone().text());
 stored=await api.load();p=stored.players.find(p=>p.id==='p1');
 assert.ok(!p.avatarFrames.some(f=>f.id===from)&&p.avatarFrames.some(f=>f.id===to));assert.equal(p.avatarFrame,to);assert.equal(api.treasureBalance(stored,'p1'),price);
 assert.equal(stored.audits.at(-1).action,'frameSwap');
 // 升级灵环：海神三叉戟花 150 羽币（先由宗主补足）换成沧溟神戟并戴上；请求编号取自写入信封，旧版本号也能升级，重发不重复扣费。
 const upId=crypto.randomUUID(),upPrice=api.avatarFrames.find(f=>f.id==='abyss-trident').upgrade.price;
 r=await post('owner','treasureGrant',{playerId:'p1',amount:upPrice,reason:'Fictional grant'});assert.equal(r.status,200,await r.clone().text());
 r=await post('member2','frameUpgrade',{frameId:'sea-trident',expectedPrice:upPrice});assert.notEqual(r.status,200,'Only the owner of the frame can upgrade it');
 r=await post('member1','frameUpgrade',{frameId:'sea-trident',expectedPrice:upPrice+1});assert.equal(r.status,409,'A changed upgrade price needs a new confirmation');
 r=await post('member1','frameUpgrade',{frameId:'sea-trident',expectedPrice:upPrice},upId,(await api.load()).revision-1);assert.equal(r.status,200,await r.clone().text());
 stored=await api.load();p=stored.players.find(p=>p.id==='p1');
 assert.ok(!p.avatarFrames.some(f=>f.id==='sea-trident')&&p.avatarFrames.some(f=>f.id==='abyss-trident'));assert.equal(p.avatarFrame,'abyss-trident');assert.equal(api.treasureBalance(stored,'p1'),price);
 assert.equal(stored.audits.at(-1).action,'frameUpgrade');
 r=await post('member1','frameUpgrade',{frameId:'sea-trident',expectedPrice:upPrice},upId);assert.equal(r.status,200);assert.equal(api.treasureBalance(await api.load(),'p1'),price,'A resent upgrade is not charged twice');
 // 奖池：蓝档开出羽币，另记一条奖励流水；天道酬勤计数和抽盒记录只在本人的宝阁视图里，别人看不到。
 roll=rollFor('blue');
 r=await post('member1','frameDraw',{box:'zodiac',expectedPrice:price});assert.equal(r.status,200,await r.clone().text());
 stored=await api.load();assert.equal(api.treasureBalance(stored,'p1'),20,'30 coins a draw, the blue tier pays back 20');assert.deepEqual(stored.treasureLedger.at(-1).kind,'prize');
 const mine=(await (await get('member1')).json()).treasureShop;assert.equal(mine.frameLuck.zodiac,1);assert.deepEqual([mine.frameDraws[0].tier,mine.frameDraws[0].coins,mine.frameDraws[0].box],['blue',20,'zodiac']);
 const theirs=await (await get('member2')).json(),seenP1=theirs.players.find(x=>x.id==='p1');
 assert.ok(!Object.hasOwn(seenP1,'frameLuck')&&!Object.hasOwn(seenP1,'frameDraws'),'pity and draws stay private');assert.deepEqual(theirs.treasureShop.frameDraws,[]);
 // 十连启匣：一个请求连抽 10 次，盒价 × 10；九次白档后第十次必出灵环；重发同一请求编号不再扣费；不够 10 次的羽币整单拒绝。
 r=await post('owner','treasureGrant',{playerId:'p1',amount:price*10,reason:'Fictional grant'});assert.equal(r.status,200,await r.clone().text());
 roll=rollFor('white');const tenId=crypto.randomUUID(),before=api.treasureBalance(await api.load(),'p1');
 r=await post('member1','frameDraw',{box:'star',count:10,expectedPrice:price},tenId,(await api.load()).revision-1);assert.equal(r.status,200,await r.clone().text());
 stored=await api.load();p=stored.players.find(p=>p.id==='p1');
 assert.equal(api.treasureBalance(stored,'p1'),before-price*10+9*5,'ten draws at the box price, nine 5-coin prizes');
 const batch=p.frameDraws.filter(d=>d.batch===tenId);assert.equal(batch.length,10);assert.deepEqual(batch.map(d=>d.tier),[...Array(9).fill('white'),'gold']);
 assert.equal(p.avatarFrame,batch[9].frameId,'the frame drawn is worn');assert.equal(stored.treasureLedger.filter(x=>x.requestId===tenId||x.requestId.startsWith(tenId+':')).length,10);
 r=await post('member1','frameDraw',{box:'star',count:10,expectedPrice:price},tenId);assert.equal(r.status,200);assert.equal(api.treasureBalance(await api.load(),'p1'),before-price*10+45,'a resent 十连 is not charged twice');
 const shown=(await (await get('member1')).json()).treasureShop.frameDraws;assert.equal(shown.length,10);assert.ok(shown.every(d=>d.batch===tenId),'the shop sees the whole 十连');
 r=await post('member1','frameDraw',{box:'star',count:10,expectedPrice:price});assert.notEqual(r.status,200);assert.match(await r.text(),/十连启匣需要 300 羽币/);
 assert.equal(api.treasureBalance(await api.load(),'p1'),before-price*10+45,'no part of a 十连 is drawn without the coins for all ten');
 roll=0;
 console.log('PASS avatar frames API: 十连启匣 in one command with replay and funds guard, envelope replay key, stale-revision draw, no double charge, no duplicate frames, funds guard, owned-only wearing, take off, public projection without replay keys, and selling back once with take-off and redraw, owner-only frame swap, the 150-coin trident upgrade, coin prize with its own ledger row, private pity and draw history');
}finally{db.close();Date.now=originalNow;crypto.getRandomValues=realRandom;delete globalThis.__avatarFramesApi}
