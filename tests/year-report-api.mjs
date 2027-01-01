// 年度总结接口（docs/YEAR_REPORT.md）：真实路由和存储，只用隔离的本机 SQLite 和虚构道友。
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {sqliteD1} from './helpers/sqlite-d1.mjs';
import {seedAccountNoticeFixture} from './helpers/account-notice.mjs';

mkdirSync('.test-output',{recursive:true});
const database=sqliteD1(),fixture=globalThis.__yearReportTest={env:{DB:database.db},user:null},out=resolve('.test-output/year-report-api.mjs');
await build({stdin:{contents:`export {GET} from './app/api/year-report/route';export {load,save} from './lib/store';export {emptyState} from './lib/domain/types';export {reportYear} from './lib/year-season';`,loader:'ts',resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',outfile:out,plugins:[{name:'isolated',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'year-test'}));
 b.onResolve({filter:/(?:^|\/)auth$/},()=>({path:'auth',namespace:'year-test'}));
 b.onLoad({filter:/.*/,namespace:'year-test'},a=>({contents:a.path==='env'?'export const env=globalThis.__yearReportTest.env;export const waitUntil=()=>{};':'export const getAppUser=async()=>globalThis.__yearReportTest.user;export const getAuthState=async()=>({user:globalThis.__yearReportTest.user});',loader:'js'}));
}}]});
const api=await import(pathToFileURL(out).href);
try{
 const s=api.emptyState(),now=Date.now(),year=api.reportYear(now),played=Date.parse(year+'-11-10T18:00:00Z');Object.assign(s.settings,{initialized:true,ownerAccountId:'owner'});
 s.accounts=['owner','deputy','member','other'].map((id,i)=>({id,email:'',role:i<2?'admin':'member',playerId:'p-'+id}));
 s.players=s.accounts.map(a=>({id:a.playerId,name:'Fictional '+a.id,ownerId:a.id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''}));
 s.events=[{id:'e',creatorId:'member',title:'Fictional',start:played,end:played+7200000,venue:'V',address:'',capacity:8,signupDeadline:played,cancelDeadline:played,note:'',status:'ended',attendanceMode:'automatic',courtMode:'interval',ballMode:'interval',matchFormat:'doubles',ranked:true}];
 s.bookings=[{id:'c',eventId:'e',name:'1',start:played,end:played+7200000,pricing:'total',cents:0}];s.rounds=[{id:'r',eventId:'e',createdAt:played,status:'complete',seed:1}];
 s.matches=[0,1,2].map(i=>({id:'m'+i,eventId:'e',roundId:'r',courtId:'c',a:['p-owner','p-member'],b:['p-deputy','p-other'],status:'complete',start:played+i*1200000,end:played+i*1200000+900000,scoreA:21,scoreB:15,monthly:true,elo:true,locked:false,enteredBy:'owner',games:[{a:21,b:15}]}));
 await seedAccountNoticeFixture(s);await api.save(s,'seed',api.emptyState());
 const origin='https://club.example',read=async(id,status=200,query='')=>{fixture.user=id?{userId:id}:null;const r=await api.GET(new Request(origin+'/api/year-report'+query)),d=await r.json();assert.equal(r.status,status,JSON.stringify(d));if(status===200)assert.match(r.headers.get('Cache-Control'),/no-store/);return d};
 await read(null,401);await read('stranger',403);
 // 谁登录就给谁的，不能点名看别人的
 const mine=await read('member');assert.equal(mine.accountId,'member');assert.equal(mine.playerId,'p-member');assert.equal(mine.year,year);assert.equal(mine.games,3);assert.equal(mine.wins,3);
 const asked=await read('other',200,'?accountId=member&playerId=p-member');assert.equal(asked.accountId,'other');assert.equal(asked.playerId,'p-other');assert.equal(asked.wins,0);
 // 只读：看一遍什么都不改
 const before=(await api.load()).revision;await read('owner');assert.equal((await api.load()).revision,before);
 console.log('PASS year report API: signed-in member reads only their own year, nothing is written.');
}finally{database.close?.()}
