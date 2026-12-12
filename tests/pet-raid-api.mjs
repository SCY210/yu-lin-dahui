import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
mkdirSync('.test-output',{recursive:true});
const modules={auth:'export const getAppUser=async()=>globalThis.__raidTest.user;',store:`
 export const raw=()=>{throw new Error('unexpected SQL')};
 export const clubReadVersion=async()=>{const t=globalThis.__raidTest;return {settings:t.s.settings,account:t.account}};`,
 // no ClubReader binding here: the route reads by itself (lib/club-reader.ts)
 workers:'export const env={};',
 'club-maintenance':`export const loadClubState=async options=>{const t=globalThis.__raidTest;t.loads++;if(!options.incremental||!options.shared)throw new Error('incremental shared read required');return structuredClone(t.s)};`};
await build({stdin:{contents:"export {GET} from './app/api/pet-raid/route'; export {emptyState} from './lib/domain/types'; export {petRaidStart} from './lib/domain/pet-raid';",resolveDir:process.cwd(),sourcefile:'pet-raid-api-entry.ts',loader:'ts'},bundle:true,platform:'node',format:'esm',outfile:'.test-output/pet-raid-api.mjs',logLevel:'silent',plugins:[{name:'raid-test',setup(builder){
 builder.onResolve({filter:/^cloudflare:workers$/},()=>({path:'workers',namespace:'raid-test'}));
 builder.onResolve({filter:/(?:^|\/)(auth|store|club-maintenance)$/},args=>({path:args.path.split('/').at(-1),namespace:'raid-test'}));
 builder.onLoad({filter:/.*/,namespace:'raid-test'},args=>({contents:modules[args.path],loader:'js'}));
}}]});
const {GET,emptyState,petRaidStart}=await import(pathToFileURL(resolve('.test-output/pet-raid-api.mjs')).href);
const s=emptyState();s.settings.initialized=true;s.settings.ownerAccountId='A';s.revision=7;
for(const id of ['A','B']){s.players.push({id,name:'球友'+id,ownerId:id,rating:1000,initialRating:1000,ratedGames:0,enabled:true,ratingReason:''});s.accounts.push({id,playerId:id,email:'',role:'member'})}
const t=globalThis.__raidTest={s,user:null,account:s.accounts[1],loads:0};
const read=()=>GET(new Request('https://example.invalid/api/pet-raid'));
const cast=[{kind:'fire',role:'护法'},{kind:'water',role:'护法'},{kind:'qing',role:'护法'},{kind:'qilin',role:'首领'}];
try{
 assert.equal((await read()).status,401);assert.equal(t.loads,0);
 t.user={userId:'B'};t.account=null;assert.equal((await read()).status,403);assert.equal(t.loads,0);
 t.account=s.accounts[1];
 let r=await read();assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');assert.equal((await r.json()).raid,null);
 const now=Date.now();petRaidStart(s,s.accounts[0],{endAt:now+3600000},now,cast);
 r=await read();const body=await r.json();
 assert.equal(body.raid.on,true);assert.equal(body.raid.bosses.length,4);assert.equal(body.canStart,false);
 assert.ok(!('treasureShop' in body)&&!('players' in body),'only the raid leaves the server');
 s.accounts=s.accounts.filter(a=>a.id!=='B');assert.equal((await read()).status,403,'membership is checked in the loaded state');
 console.log('PASS pet raid API: signed-in members only, rechecked in the loaded state, only the raid view, no-store');
}finally{delete globalThis.__raidTest}
