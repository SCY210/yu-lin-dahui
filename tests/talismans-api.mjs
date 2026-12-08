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
const fixture=globalThis.__talismansApi={env:{},identity:new AsyncLocalStorage()};
await build({stdin:{contents:`export {GET,POST} from './app/api/club/route';export {load,save} from './lib/store';export {emptyState} from './lib/domain/types';export {treasureBalance,treasureGrant} from './lib/domain/treasure-shop';export {coinEpoch,coinFixture} from './tests/helpers/automatic-coins-fixture';`,resolveDir:process.cwd(),loader:'ts'},outfile:'.test-output/talismans-api.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'isolated-talismans',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'talismans'}));
 b.onResolve({filter:/(?:^|\/)auth$/},()=>({path:'auth',namespace:'talismans'}));
 b.onLoad({filter:/.*/,namespace:'talismans'},a=>({loader:'js',contents:a.path==='env'?'export const env=globalThis.__talismansApi.env;':'export const getAppUser=async()=>globalThis.__talismansApi.identity.getStore()??null;export const passwordEnabled=async()=>true;'}));
}}]});
const db=sqliteD1();fixture.env.DB=db.db;
const api=await import(pathToFileURL(resolve('.test-output/talismans-api.mjs')).href);
const originalNow=Date.now;Date.now=()=>api.coinEpoch;
const identity=id=>({userId:id,method:'password',displayName:'Fictional '+id});
const origin='https://club.example';
const get=async id=>fixture.identity.run(identity(id),()=>api.GET(new Request(origin+'/api/club')));
const post=async(id,action,payload,requestId=crypto.randomUUID(),revision)=>{
 revision??=(await api.load()).revision;
 return fixture.identity.run(identity(id),()=>api.POST(new Request(origin+'/api/club',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({action,payload,requestId,revision,actor:id})})));
};
try{
 const s=api.coinFixture();
 api.treasureGrant(s,s.accounts[0],{playerId:'p1',amount:300,reason:'Fictional grant',requestId:crypto.randomUUID()},api.coinEpoch);
 await seedAccountNoticeFixture(s);await api.save(s,'fictional-seed',api.emptyState());
 // A purchase takes its replay key from the write envelope and does not need the latest revision, like a shop purchase.
 const requestId=crypto.randomUUID(),stale=(await api.load()).revision-1;
 let r=await post('member1','talismanBuy',{kind:'double',expectedPrice:200},requestId,stale);assert.equal(r.status,200,await r.clone().text());
 r=await post('member1','talismanBuy',{kind:'double',expectedPrice:200},requestId);assert.equal(r.status,200);
 let stored=await api.load(),p=stored.players.find(p=>p.id==='p1');
 assert.equal(p.talismans.length,1,'A resent purchase is not charged twice');assert.equal(api.treasureBalance(stored,'p1'),100);
 r=await post('member1','talismanBuy',{kind:'double',expectedPrice:200});assert.notEqual(r.status,200,'No coins, no talisman');
 r=await post('member1','talismanBuy',{kind:'shield',expectedPrice:61});assert.equal(r.status,409,'A changed price needs a new confirmation');
 r=await post('member1','talismanSettings',{prices:{double:1,shield:1,streak:1,proxy:1},perQuarter:9});assert.notEqual(r.status,200,'Only the owner sets prices');
 r=await post('member1','talismanUse',{kind:'double'},crypto.randomUUID(),(await api.load()).revision-1);assert.equal(r.status,200,await r.clone().text());
 stored=await api.load();assert.equal(stored.players.find(p=>p.id==='p1').talismans[0].usedAt,api.coinEpoch,'Using one survives a save and a reload');
 r=await post('member1','talismanUse',{kind:'double'});assert.notEqual(r.status,200,'Nothing left to use');
 // Everyone sees the seal; only the member sees their own counter.
 const view=await (await get('member2')).json(),seen=view.players.find(x=>x.id==='p1');
 assert.deepEqual(seen.activeTalismans,[{kind:'double',usedAt:api.coinEpoch,until:api.coinEpoch+2*3600000}]);assert.equal(Object.hasOwn(seen,'talismans'),false);
 assert.equal(view.treasureShop.talismans.items.find(t=>t.kind==='double').used,0);
 const mine=(await (await get('member1')).json()).treasureShop.talismans;
 assert.deepEqual(mine.items.find(t=>t.kind==='double'),{kind:'double',name:'聚灵符',effect:mine.items[0].effect,price:200,held:0,used:1,active:{kind:'double',usedAt:api.coinEpoch,until:api.coinEpoch+2*3600000}});
 assert.equal(mine.perQuarter,3);assert.equal(mine.canEdit,false);
 r=await post('owner','talismanSettings',{prices:{double:180,shield:60,streak:120,proxy:100},perQuarter:2});assert.equal(r.status,200,await r.clone().text());
 assert.equal((await (await get('owner')).json()).treasureShop.talismans.items[0].price,180);
 console.log('PASS talismans API: envelope replay key, stale-revision purchase and use, no double charge, funds and price guards, owner-only settings, persisted use, public seal without holdings');
}finally{db.close();Date.now=originalNow;delete globalThis.__talismansApi}
