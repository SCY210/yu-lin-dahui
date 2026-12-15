// 真实 SQLite 并发维护；全部使用虚构球友，不连接生产服务。
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sqliteD1} from './helpers/sqlite-d1.mjs';
mkdirSync('.test-output',{recursive:true});
const database=sqliteD1();let failWrite=false;
globalThis.__launchGifts={env:{DB:{prepare:q=>database.db.prepare(q),batch:statements=>{if(failWrite&&statements.some(s=>/insert into commits/i.test(s.query??'')))throw new Error('forced gift rollback');return database.db.batch(statements)}}}};
await build({stdin:{contents:`export {loadClubState,clearSharedClubStates} from './lib/club-maintenance';export {load,save} from './lib/store';export {emptyState} from './lib/domain/types';export {clubOwnerId} from './lib/domain/ownership';export {coinFixture,coinEpoch} from './tests/helpers/automatic-coins-fixture';`,resolveDir:process.cwd(),loader:'ts'},bundle:true,platform:'node',format:'esm',outfile:'.test-output/pet-launch-gifts-api.mjs',plugins:[{name:'launch-gifts',setup(b){b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'launch-gifts'}));b.onLoad({filter:/.*/,namespace:'launch-gifts'},()=>({loader:'js',contents:'export const env=globalThis.__launchGifts.env;'}));}}]});
const api=await import(pathToFileURL(resolve('.test-output/pet-launch-gifts-api.mjs')).href),realNow=Date.now;
Date.now=()=>api.coinEpoch;
try{
 const s=api.coinFixture(),id=api.clubOwnerId(api.emptyState());s.settings.ownerAccountId=id;s.accounts[0].id=id;s.accounts[1].role='admin';
 await api.save(s,'launch-gift-fixture',api.emptyState());
 failWrite=true;await assert.rejects(api.loadClubState(),/forced gift rollback/);failWrite=false;
 const failed=await api.load();assert.equal(failed.settings.petLaunchGifts,undefined);assert.equal(failed.settings.feiyueDeputyGift,undefined);assert.equal(failed.settings.hostRaidTeam,undefined);assert.ok(failed.players.every(p=>!p.pets));
 const results=await Promise.all(Array.from({length:8},()=>api.loadClubState()));
 const saved=await api.load();assert.ok(saved.settings.petLaunchGifts);assert.equal(saved.players[0].pets.items.filter(p=>p.kind==='psyduck').length,1);assert.equal(saved.players[1].pets.items.filter(p=>p.kind==='fairy').length,1);assert.equal(saved.audits.filter(a=>a.action==='petGift').length,5);assert.equal(saved.players[1].pets.items.filter(p=>p.kind==='puni').length,1);assert.ok(saved.settings.petDeputyGift);
 // 宗主的首领战神队（2026-12-15）：八次并发也只发一份
 const team=saved.players[0].pets.items.filter(p=>p.source==='gift'&&['duck','xiushe','feifei'].includes(p.kind));assert.equal(team.length,6);assert.deepEqual(saved.settings.hostRaidTeam.petIds.sort(),team.map(p=>p.id).sort());
 const foxes=saved.players[1].pets.items.filter(p=>p.kind==='feiyue');assert.equal(foxes.length,1);
 assert.equal(saved.settings.feiyueDeputyGift.petId,foxes[0].id);assert.equal(saved.settings.feiyueDeputyGift.playerId,saved.players[1].id);
 assert.ok(results.every(s=>s.revision===saved.revision));assert.ok(saved.players.slice(2).every(p=>!p.pets));
 api.clearSharedClubStates();const again=await api.loadClubState();assert.deepEqual(again.settings.petLaunchGifts,saved.settings.petLaunchGifts);assert.equal((await api.load()).revision,saved.revision);
 console.log('PASS 一次性赠蛋接口：真实事务回滚、八次并发只发一份、持久化回执、重读不重发及其他球友不变');
}finally{Date.now=realNow;database.close();delete globalThis.__launchGifts}
