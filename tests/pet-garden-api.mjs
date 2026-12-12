import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
mkdirSync('.test-output',{recursive:true});
const modules={workers:'export const env={};',auth:'export const getAppUser=async()=>globalThis.__gardenTest.user;',store:`
 export const raw=()=>{throw new Error('unexpected SQL')};
 export const clubReadVersion=async()=>{const t=globalThis.__gardenTest;return {settings:t.s.settings,account:t.account}};
 export const loadWithRestore=async()=>{throw new Error('the shared state is read')};`,
 // the shared maintained state, incremental (lib/club-maintenance.ts)
 maintenance:'export const loadClubState=async options=>{const t=globalThis.__gardenTest;t.loads++;if(!options.incremental||!options.shared)throw new Error("incremental shared read required");return structuredClone(t.s)};'};
await build({stdin:{contents:"export {GET} from './app/api/pet-garden/route'; export {emptyState} from './lib/domain/types'; export {clearSharedClubValues} from './lib/club-view-shared';",resolveDir:process.cwd(),sourcefile:'pet-garden-api-entry.ts'},bundle:true,platform:'node',format:'esm',outfile:'.test-output/pet-garden-api.mjs',alias:{'@':resolve('.')},logLevel:'error',plugins:[{name:'garden-test',setup(builder){
 // no ClubReader binding here: the route reads by itself (lib/club-reader.ts)
 builder.onResolve({filter:/^cloudflare:workers$/},()=>({path:'workers',namespace:'garden-test'}));
 builder.onResolve({filter:/(?:^|\/)(auth|store|club-maintenance)$/},args=>({path:args.path.endsWith('club-maintenance')?'maintenance':args.path.split('/').at(-1),namespace:'garden-test'}));
 builder.onLoad({filter:/.*/,namespace:'garden-test'},args=>({contents:modules[args.path],loader:'js'}));
}}]});
const {GET,emptyState,clearSharedClubValues}=await import(pathToFileURL(resolve('.test-output/pet-garden-api.mjs')).href);
const s=emptyState();s.settings.initialized=true;s.settings.ownerAccountId='A';s.revision=7;
for(const id of ['A','B']){s.players.push({id,name:'球友'+id,ownerId:id,rating:1000,initialRating:1000,ratedGames:0,enabled:true,ratingReason:''});s.accounts.push({id,playerId:id,email:'',role:'member'})}
const now=Date.now();s.players[1].pets={items:[{id:'b1',kind:'fire',at:now-9e8,source:'draw',affinity:60,hatchedAt:now-8e8,name:'小火'}],carry:[{petId:'b1',at:now-8e8}]};
const t=globalThis.__gardenTest={s,user:null,account:s.accounts[0],loads:0};
const read=id=>GET(new Request('https://example.invalid/api/pet-garden'+(id===undefined?'':'?'+new URLSearchParams({playerId:id}))));
try{
 clearSharedClubValues();
 assert.equal((await read('B')).status,401);assert.equal(t.loads,0);
 t.user={userId:'A'};t.account=null;assert.equal((await read('B')).status,403);assert.equal(t.loads,0);
 t.account=s.accounts[0];assert.equal((await read()).status,400);
 const response=await read('B');assert.equal(response.status,200);assert.equal(response.headers.get('Cache-Control'),'no-store');
 const body=await response.json();assert.equal(body.name,'球友B');assert.deepEqual(body.pets.map(p=>[p.name,p.carried]),[['小火',true]]);
 assert.ok(!JSON.stringify(body).includes('battles')&&!JSON.stringify(body).includes('affinity'),'only what the visit shows leaves the server');
 assert.equal((await read('nobody')).status,400);
 s.accounts=s.accounts.filter(a=>a.id!=='A');assert.equal((await read('B')).status,403,'membership is checked in the loaded state');
 console.log('PASS pet garden API: signed-in members only, rechecked in the loaded state, only the visit view, no-store');
}finally{clearSharedClubValues();delete globalThis.__gardenTest}
