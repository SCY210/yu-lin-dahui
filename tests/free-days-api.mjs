// 意向时间表接口（docs/FREE_DAYS.md）：真实路由和存储，只用隔离的本机 SQLite 和虚构道友。
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {sqliteD1} from './helpers/sqlite-d1.mjs';

mkdirSync('.test-output',{recursive:true});
const database=sqliteD1(),fixture=globalThis.__freeDaysTest={env:{DB:database.db},user:null},out=resolve('.test-output/free-days-api.mjs');
await build({stdin:{contents:`export {GET,POST} from './app/api/free-days/route';export {load,save} from './lib/store';export {emptyState} from './lib/domain/types';export {freeNow,addDays,lastDay,hoursOf,allHours} from './lib/domain/free-days';`,loader:'ts',resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',outfile:out,plugins:[{name:'isolated',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'free-test'}));
 b.onResolve({filter:/(?:^|\/)auth$/},()=>({path:'auth',namespace:'free-test'}));
 b.onLoad({filter:/.*/,namespace:'free-test'},a=>({contents:a.path==='env'?'export const env=globalThis.__freeDaysTest.env;':'export const getAppUser=async()=>globalThis.__freeDaysTest.user;',loader:'js'}));
}}]});
const api=await import(pathToFileURL(out).href),realNow=Date.now;
try{
 const s=api.emptyState();Object.assign(s.settings,{initialized:true,ownerAccountId:'owner'});
 s.accounts=['owner','deputy','member','other','off','visitor'].map((id,i)=>({id,email:'',role:i<2?'admin':'member',playerId:'p-'+id}));
 s.players=s.accounts.map(a=>({id:a.playerId,name:'Fictional '+a.id,ownerId:a.id,initialRating:1000,rating:1000,ratedGames:0,enabled:a.id!=='off',ratingReason:'',...(a.id==='visitor'?{guestEventId:'event'}:{})}));
 await api.save(s,'seed',api.emptyState());
 const origin='https://club.example',as=id=>{fixture.user=id?{userId:id}:null};
 const get=async(id,status=200)=>{as(id);const r=await api.GET(),d=await r.json();assert.equal(r.status,status,JSON.stringify(d));if(status===200)assert.equal(r.headers.get('Cache-Control'),'private, no-store');return d};
 const post=async(id,body,status=200,from=origin)=>{as(id);const r=await api.POST(new Request(origin+'/api/free-days',{method:'POST',headers:{Origin:from,'Content-Type':'application/json'},body:JSON.stringify(body)})),d=await r.json();assert.equal(r.status,status,JSON.stringify(d));return d};
 const {today}=api.freeNow(Date.now()),eve=api.hoursOf(19,22),noon=api.hoursOf(15,18),day=n=>api.addDays(today,n);
 const before=(await api.load()).revision,changes=async()=>(await database.db.prepare('SELECT COUNT(*) AS n FROM club_changes').first()).n,seen=await changes();
 // 谁能用
 await get(null,401);await get('off',403);await get('visitor',403);await get('stranger',403);await post(null,{type:'save',days:{}},401);await post('off',{type:'save',days:{[today]:eve}},403);await post('member',{type:'save',days:{}},403,'https://evil.example');
 // 自己存自己的，过去和 30 天以外的不留
 assert.deepEqual(await get('member'),{accountId:'member',playerId:'p-member'});
 const saved=await post('member',{type:'save',days:{[day(-1)]:eve,[day(2)]:eve,[day(40)]:eve}});
 assert.deepEqual(saved.mine.days,{[day(2)]:eve});assert.equal(saved.mine.until,api.lastDay(today));assert.equal(saved.mine.playerId,'p-member');assert.ok(!('rows' in saved),'道友看不到别人填的');
 await post('other',{type:'save',days:{[day(2)]:noon,[day(3)]:noon}});assert.deepEqual((await get('member')).mine.days,{[day(2)]:eve});assert.ok(!('rows' in await get('member')));
 await post('member',{type:'save',days:{[day(5)]:noon}});assert.deepEqual((await get('member')).mine.days,{[day(5)]:noon},'后存的整份替换');
 // 宗主和副宗主看得到全部
 for(const id of ['owner','deputy'])assert.deepEqual((await get(id)).rows.map(r=>[r.playerId,r.days]),[['p-member',{[day(5)]:noon}],['p-other',{[day(2)]:noon,[day(3)]:noon}]]);
 assert.equal((await post('owner',{type:'save',days:{}})).rows.length,3,'「都没空」也算填了');
 // 不收乱填的
 for(const bad of [{type:'save',days:{[today]:0}},{type:'save',days:{[today]:api.allHours+1}},{type:'save',days:{[today]:'3'}},{type:'save',days:{today:1}},{type:'save',days:{},playerId:'p-other'},{type:'save'},{type:'clear'},null])await post('member',bad,400);
 // 提醒：只有宗主和副宗主能发，一天一次
 await post('member',{type:'nudge'},403);assert.equal((await get('other')).nudge,undefined);
 const first=(await post('deputy',{type:'nudge'})).nudge;assert.equal(first.by,'p-deputy');assert.deepEqual((await post('owner',{type:'nudge'})).nudge,first);assert.deepEqual((await get('other')).nudge,first);
 Date.now=()=>realNow()+86400000;const second=(await post('owner',{type:'nudge'})).nudge;Date.now=realNow;assert.equal(second.by,'p-owner');assert.ok(second.at>first.at);
 // 不动宗门数据：版本号和增量记录都没变，别人的页面不用重读
 assert.equal((await api.load()).revision,before);assert.equal(await changes(),seen);
 console.log('PASS free-days API: own row only, admins see everyone, invalid input refused, one nudge a day, club revision untouched.');
}finally{Date.now=realNow;database.close?.()}
