// Actual club handler and store, using isolated transactional SQLite only (docs/DINNER_RELAY.md).
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {seedAccountNoticeFixture} from './helpers/account-notice.mjs';
import {sqliteD1} from './helpers/sqlite-d1.mjs';

mkdirSync('.test-output',{recursive:true});
const fixture=globalThis.__dinnerTest={env:{},user:null};
writeFileSync('.test-output/dinner-entry.ts',`export {GET,POST} from '../app/api/club/route';export {POST as upload} from '../app/api/photos/route';export {GET as notices,POST as notify} from '../app/api/notifications/route';export {load,save} from '../lib/store';export {emptyState} from '../lib/domain/types';`);
await build({entryPoints:['.test-output/dinner-entry.ts'],bundle:true,platform:'node',format:'esm',outfile:'.test-output/dinner-api.mjs',plugins:[{name:'isolated-dinner-auth',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'dinner-test'}));
 b.onResolve({filter:/(?:^|\/)auth$/},()=>({path:'auth',namespace:'dinner-test'}));
 b.onLoad({filter:/.*/,namespace:'dinner-test'},a=>({contents:a.path==='env'?'export const env=globalThis.__dinnerTest.env;':'export const getAppUser=async()=>globalThis.__dinnerTest.user;export const passwordEnabled=async()=>true;',loader:'js'}));
}}]});
const database=sqliteD1();fixture.env.DB=database.db;const files=new Map();fixture.env.BUCKET={async put(key,bytes){files.set(key,bytes)},async delete(keys){for(const key of [keys].flat())files.delete(key)}};
const api=await import(pathToFileURL(resolve('.test-output/dinner-api.mjs')).href);
try{
 const empty=api.emptyState(),s=api.emptyState(),start=Math.floor(Date.now()/1800000)*1800000-4*3600000,end=start+7200000;
 Object.assign(s.settings,{initialized:true,ownerAccountId:'owner',progressionVersion:'weekly-v2',realmVersion:'elo-v1',rankingVersion:'signed-v1',scoringPolicy:'all-ranked-v1',rankedEventsVersion:'admins-v1',strengthVersion:'realm-elo-v3'});
 s.accounts=['owner','member','other'].map((id,i)=>({id,email:'',role:i?'member':'admin',playerId:'p'+i}));
 s.players=s.accounts.map(a=>({id:a.playerId,name:'Fictional '+a.id,ownerId:a.id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''}));
 s.events=[{id:'event',creatorId:'owner',title:'Fictional dinner',start,end,venue:'Fictional venue',address:'',capacity:4,signupDeadline:end,cancelDeadline:start,status:'ended',note:'',attendanceMode:'automatic',courtMode:'interval',ballMode:'interval'}];
 await seedAccountNoticeFixture(s);await api.save(s,'seed',empty);
 const origin='https://club.example',revision=async()=>(await api.load()).revision;
 const post=(id,action,payload,at,requestId=crypto.randomUUID())=>{fixture.user={userId:id,method:'password',displayName:'Fictional '+id};return api.POST(new Request(origin+'/api/club',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({action,payload:{eventId:'event',...payload},requestId,actor:id,revision:at})}))};
 // The first read settles what the clock changed since the seed, as opening the page does.
 fixture.user={userId:'owner',method:'password',displayName:'Fictional owner'};await api.GET(new Request(origin+'/api/club?month=2026-12&year=2026'));
 const save={places:['Noodles','Grill'],time:end,note:''};
 assert.equal((await post('member','dinnerSave',save,await revision())).status,403);
 assert.equal((await post('owner','dinnerSave',save,await revision())).status,200);
 // Two members who opened the page at the same time both get in; the organiser's stale change is refused.
 const seen=await revision(),place=(await api.load()).events[0].dinner.places[1].id,requestId=crypto.randomUUID();
 assert.equal((await post('member','dinnerJoin',{joined:true,guests:1,placeId:place},seen,requestId)).status,200);
 assert.equal((await post('other','dinnerJoin',{joined:true},seen)).status,200);
 assert.equal((await post('member','dinnerJoin',{joined:true,guests:1,placeId:place},seen,requestId)).status,200);
 assert.equal((await post('owner','dinnerOpen',{open:false},seen)).status,409);
 const stored=(await api.load()).events[0].dinner;
 assert.deepEqual(stored.entries.map(({playerId,guests,placeId})=>({playerId,guests,placeId})),[{playerId:'p1',guests:1,placeId:place},{playerId:'p2',guests:0,placeId:undefined}]);
 // Settling a place reaches both on the list and marks each notice read on its own; a repeated request sends nothing more.
 const unread=async id=>{fixture.user={userId:id,method:'password',displayName:'Fictional '+id};const r=await api.notices(new Request(origin+'/api/notifications?dinner=1'));assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');const d=await r.json();assert.equal(d.accountId,id);return d.notices};
 const read=(id,notice)=>{fixture.user={userId:id,method:'password',displayName:'Fictional '+id};return api.notify(new Request(origin+'/api/notifications',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({action:'read',accountId:id,id:notice})}))};
 assert.deepEqual(await unread('member'),[],'two places and no choice yet');
 const at=await revision(),pick=crypto.randomUUID();assert.equal((await post('owner','dinnerPick',{placeId:place},at,pick)).status,200);assert.equal((await post('owner','dinnerPick',{placeId:place},at,pick)).status,200);
 const [told,...more]=await unread('member');assert.equal(more.length,0);assert.equal(told.title,'聚餐定在 Grill');assert.equal(told.eventId,'event');assert.equal(told.placeId,place);assert.equal(told.dinnerTime,end);assert.ok(!('accountIds' in told));
 assert.deepEqual(await unread('owner'),[],'not the one who settled it');assert.equal((await unread('other')).length,1);
 assert.equal((await read('other',told.id)).status,200);assert.equal((await unread('member')).length,1,'nobody reads for someone else');
 assert.equal((await read('member',told.id)).status,200);assert.deepEqual(await unread('member'),[]);assert.equal((await unread('other')).length,1);
 // Everyone enters their own amount from the page they already had open.
 const page=await revision();assert.equal((await post('member','dinnerBill',{cents:4000,note:''},seen)).status,200);const billId=(await api.load()).events[0].dinner.bills[0].id;
 assert.deepEqual((await unread('other')).map(n=>[n.title,n.billId]).filter(n=>n[1]),[['Fictional member 发了聚餐账单',billId]]);assert.deepEqual(await unread('member'),[],'not the payer');
 assert.equal((await post('other','dinnerShare',{billId,cents:1500},page)).status,200);assert.equal((await post('member','dinnerShare',{billId,cents:2500},page)).status,200);
 assert.equal((await post('owner','dinnerShare',{billId,cents:100},page)).status,403);assert.equal((await post('member','dinnerSharePaid',{billId,playerId:'p2',paid:true},page)).status,200);
 const billed=(await api.load()).events[0].dinner;assert.deepEqual(billed.bills[0].shares.map(({playerId,cents,paid})=>({playerId,cents,paid})),[{playerId:'p2',cents:1500,paid:true},{playerId:'p1',cents:2500,paid:undefined}]);
 fixture.user={userId:'other',method:'password',displayName:'Fictional other'};
 const view=await (await api.GET(new Request(origin+'/api/club?month=2026-12&year=2026'))).json();
 assert.deepEqual(view.events.find(e=>e.id==='event').dinner,billed);
 // Receipts: anyone on the list, from a page opened earlier; a repeated request stores one file; deleting the bill deletes the files.
 const picture=(id,requestId=crypto.randomUUID())=>{fixture.user={userId:id,method:'password',displayName:'Fictional '+id};const form=new FormData();form.set('file',new Blob([readFileSync('tests/fixtures/shuttlecock.png')],{type:'image/png'}),'fictional.png');for(const [key,value] of Object.entries({kind:'bill',eventId:'event',billId,rightsConfirmed:'true',requestId}))form.set(key,value);return api.upload(new Request(origin+'/api/photos',{method:'POST',headers:{Origin:origin},body:form}))};
 const same=crypto.randomUUID();assert.equal((await picture('member',same)).status,200);assert.equal((await picture('member',same)).status,200);assert.equal((await picture('other')).status,200);assert.equal((await picture('owner')).status,403);
 assert.equal(files.size,2);assert.deepEqual((await api.load()).photos.map(p=>[p.kind,p.billId,p.ownerId]).sort(),[['bill',billId,'member'],['bill',billId,'other']]);
 assert.equal((await post('other','dinnerBillRemove',{billId},page)).status,403);assert.equal(files.size,2);
 assert.equal((await post('member','dinnerBillRemove',{billId},page)).status,200);assert.equal(files.size,0);assert.equal((await api.load()).photos.length,0);
 console.log('PASS dinner relay API: organiser only, concurrent signups, repeated requests, place and bill notices per member, own amounts on a bill, shared view, receipts stored and deleted with the bill.');
}finally{database.close?.()}
