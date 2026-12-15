import assert from 'node:assert/strict';
import {AsyncLocalStorage} from 'node:async_hooks';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {seedAccountNoticeFixture} from './helpers/account-notice.mjs';
import {sqliteD1} from './helpers/sqlite-d1.mjs';

// 斗法人机 (docs/PET_BOTS.md) through /api/club: the member's own write rebases like other pet actions, settles once per
// request, shows in their own 战报 only, 换一批 waits, and only the 宗主 (not a 副宗主) sets the rewards.
mkdirSync('.test-output',{recursive:true});
const fixture=globalThis.__bots={env:{},identity:new AsyncLocalStorage()};
await build({stdin:{contents:`export {GET as clubGet,POST as clubPost} from './app/api/club/route';export {load,save} from './lib/store';export {emptyState} from './lib/domain/types';export {coinFixture} from './tests/helpers/automatic-coins-fixture';export {petCoinBalance} from './lib/domain/treasure-ledger';export {treasureGrant} from './lib/domain/treasure-shop';export {botRefreshMs,defaultBotRewards} from './lib/domain/pet-bots';`,resolveDir:resolve('.'),loader:'ts'},
 outfile:'.test-output/pet-bots-api.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'stubs',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'bots'}));
 b.onResolve({filter:/(?:^|\/)auth$/},()=>({path:'auth',namespace:'bots'}));
 b.onLoad({filter:/.*/,namespace:'bots'},a=>({loader:'js',contents:a.path==='env'?'export const env=globalThis.__bots.env;':'export const getAppUser=async()=>globalThis.__bots.identity.getStore()??null;export const passwordEnabled=async()=>true;'}));
}}]});
const db=sqliteD1();fixture.env.DB=db.db;
const api=await import(pathToFileURL(resolve('.test-output/pet-bots-api.mjs')).href);
const origin='https://club.example',realNow=Date.now;
let now=Date.parse('2035-03-25T10:00:00Z');Date.now=()=>now;
const user=i=>({userId:i?'member'+i:'owner',method:'password',displayName:'Fictional'});
const clubRead=i=>fixture.identity.run(user(i),()=>api.clubGet(new Request(origin+'/api/club')));
const clubWrite=async(i,action,payload,requestId=crypto.randomUUID(),stale=false)=>{
 const revision=(await api.load()).revision-(stale?1:0);
 return fixture.identity.run(user(i),()=>api.clubPost(new Request(origin+'/api/club',{method:'POST',headers:{origin,'content-type':'application/json'},
  body:JSON.stringify({action,payload,requestId,revision,actor:user(i).userId})})));
};
const check=async(res,expected=200)=>{const r=await res;assert.equal(r.status,expected,await r.clone().text());return r.json()};
const botsOf=async i=>(await check(clubRead(i))).treasureShop.pets.battle;
try{
 const s=api.coinFixture();s.accounts[2].role='admin';
 const day=86400000;
 for(const i of [1,2]){
  const p=s.players[i];
  p.pets={items:[{id:'pet'+i,kind:'fire',at:now-30*day,source:'draw',affinity:3000,hatchedAt:now-20*day,grownAt:now-10*day}],carry:[{petId:'pet'+i,at:now-20*day}]};
 }
 api.treasureGrant(s,s.accounts[0],{currency:'pet',playerId:'p1',amount:200,reason:'测试',requestId:crypto.randomUUID()},now-day);
 await seedAccountNoticeFixture(s);
 await api.save(s,'fictitious-bots',api.emptyState());

 const view=await botsOf(1);
 assert.equal(view.bots.seeds.length,3);assert.equal(view.bots.refreshAt,null);assert.deepEqual(view.bots.rewards,api.defaultBotRewards);
 const left=view.sorties.left;

 // a stale revision is fine for one's own bot fight (it only touches one's own record); the same request settles once
 const id=crypto.randomUUID();
 await check(clubWrite(1,'petBotBattle',{tier:'easy',petId:'pet1'},id,true));
 const after=await api.load(),log=after.players[1].pets.botBattles[0];
 assert.equal(log.id,id);assert.equal(log.bot,'easy');
 const balance=api.petCoinBalance(after,'p1');
 assert.equal(balance,200+(log.winner===0?api.defaultBotRewards.win[0]:-api.defaultBotRewards.fine[0]));
 const replay=await (await clubWrite(1,'petBotBattle',{tier:'easy',petId:'pet1'},id)).json();
 assert.ok(replay.duplicate||replay.ok!==false);
 assert.equal(api.petCoinBalance(await api.load(),'p1'),balance,'not paid twice');
 const mine=await botsOf(1);
 assert.equal(mine.sorties.left,left-1);assert.equal(mine.battles[0].id,id);assert.equal(mine.battles[0].bot,'easy');
 assert.equal((await botsOf(2)).battles.some(b=>b.id===id),false,'not in anyone else\'s 战报');
 assert.equal((await api.load()).players[1].pets.battles,undefined);

 // resting right after; another tier is no way around it
 await check(clubWrite(1,'petBotBattle',{tier:'hard',petId:'pet1'}),400);
 // someone else's pet cannot be sent
 await check(clubWrite(1,'petBotBattle',{tier:'easy',petId:'pet2'}),400);

 // 换一批 then waits
 await check(clubWrite(1,'petBotRefresh',{}));
 const refreshed=await botsOf(1);assert.equal(refreshed.bots.refreshAt,now+api.botRefreshMs);
 await check(clubWrite(1,'petBotRefresh',{}),409);
 now+=api.botRefreshMs;await check(clubWrite(1,'petBotRefresh',{}));

 // rewards: the owner only
 await check(clubWrite(1,'petBotRewards',{win:[1,2,3],fine:[0,0,0]}),403);
 await check(clubWrite(2,'petBotRewards',{win:[1,2,3],fine:[0,0,0]}),403);
 await check(clubWrite(0,'petBotRewards',{win:[9,19,39],fine:[1,2,3]}));
 assert.deepEqual((await botsOf(1)).bots.rewards,{win:[9,19,39],fine:[1,2,3]});
 assert.equal((await api.load()).audits.at(-1).action,'petBotRewards');
 console.log('PASS pet bots api: own bot fight settles once and rebases, own 战报 only, resting, 换一批 cooldown, owner-only rewards');
}finally{Date.now=realNow;db.close();delete globalThis.__bots}
