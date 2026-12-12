// 审计归档 (lib/audit-archive.ts, 2026-12-12): maintenance moves old 灵宠, 机缘阁 and 灵环 audit records out of the club
// state into audits_archive, a few hundred at a time; the records kept by the domain stay, and the 副宗主 export still
// has every record. Fictional club, local SQLite; no remote bindings or production records.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sqliteD1} from './helpers/sqlite-d1.mjs';
mkdirSync('.test-output',{recursive:true});
const database=sqliteD1(),fixture=globalThis.__auditArchive={env:{DB:database.db,CF_VERSION_METADATA:{id:'test-build',timestamp:''}},user:null};
await build({stdin:{contents:`export {GET} from './app/api/club/route';export {loadClubState,clearSharedClubStates} from './lib/club-maintenance';export {save,load} from './lib/store';export {auditsToArchive,auditArchiveRules} from './lib/audit-archive';export {club} from './tests/helpers/performance-fixture';export {emptyState,month} from './lib/domain/types';`,resolveDir:process.cwd(),loader:'ts'},
 bundle:true,platform:'node',format:'esm',outfile:'.test-output/audit-archive.mjs',alias:{'@':resolve('.')},external:['react','react-dom'],logLevel:'error',plugins:[{name:'f',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'fixture'}));
 b.onResolve({filter:/(?:^|\/)auth$/},()=>({path:'auth',namespace:'fixture'}));
 b.onLoad({filter:/.*/,namespace:'fixture'},a=>({loader:'js',contents:a.path==='env'?'export const env=globalThis.__auditArchive.env;export class DurableObject{}':'export const getAppUser=async()=>globalThis.__auditArchive.user;export const getAppCredential=async()=>null;export const passwordEnabled=async()=>true;'}));
}}]});
const api=await import(pathToFileURL(resolve('.test-output/audit-archive.mjs')).href);
const realNow=Date.now;let now;Date.now=()=>now;
const day=86400000,sql=database.sql;
const asUser=a=>({userId:a.id,method:'password',username:a.id,displayName:'道友'+a.id,email:'',fullName:null});
try{
 // which records are due: only the listed actions, only past 30 days, only once enough are due or one is long overdue
 const t=1800000000000,rec=(id,action,age)=>({id,at:t-age*day,actor:'a',action,reason:'r'});
 const many=(n,action,age,from=0)=>Array.from({length:n},(_,i)=>rec(action+(from+i),action,age));
 assert.deepEqual(api.auditsToArchive(many(199,'petFeed',40),t),[],'fewer than 200 due wait');
 assert.equal(api.auditsToArchive(many(200,'petFeed',40),t).length,200);
 assert.equal(api.auditsToArchive([...many(150,'petFeed',40),rec('old','frameDraw',61)],t).length,151,'a long overdue one starts a pass');
 assert.equal(api.auditsToArchive(many(700,'treasureBuy',40),t).length,300,'at most 300 a pass');
 assert.deepEqual(api.auditsToArchive([...many(300,'petOwnerBoost',90),...many(300,'grantPoints',90),...many(300,'score',90),...many(300,'notificationPoints',90),...many(300,'petFeed',29)],t),[],'kept actions and recent records stay');
 assert.deepEqual(api.auditsToArchive([...many(100,'petFeed',41,100),...many(100,'petFeed',50)],t).slice(0,3),['petFeed0','petFeed1','petFeed2'],'oldest first');

 // a club with old and new records; the first maintenance pass moves the due ones
 const {s}=api.club(4,6);now=s.events.at(-1).end+day;
 const owner=s.accounts[0],old=[...many(260,'petFeed',40),...many(40,'treasureBuy',45),...many(20,'frameDraw',35)].map(a=>({...a,at:now-(t-a.at),changes:{petId:'x',n:a.id}}));
 const keep=[...many(30,'petOwnerBoost',90),...many(30,'grantPoints',90),...many(30,'petFeed',10,500),...many(30,'score',90)].map(a=>({...a,at:now-(t-a.at)}));
 s.audits.push(...old,...keep);
 await api.save(s,'seed',api.emptyState());
 for(const key of ['owner-request:correct-thursday-oct8-date:v1','owner-request:thursday-six-equal-337:v1']){const prior=await api.load();await api.save(structuredClone(prior),key,prior)}
 const before=(await api.load()).audits.length,commits=()=>sql.prepare('SELECT COUNT(*) AS n FROM commits').get().n,c0=commits();
 await api.loadClubState();
 const moved=sql.prepare('SELECT id,at,action,payload FROM audits_archive ORDER BY at,id').all();
 assert.equal(moved.length,300,'one pass moves 300');
 assert.equal(commits(),c0+1,'in one save');
 const stored=await api.load(),ids=new Set(stored.audits.map(a=>a.id));
 assert.equal(stored.audits.length,before-300+stored.audits.filter(a=>a.actor.startsWith('system:')).length,'only the moved ones left (maintenance may add its own records)');
 for(const row of moved){assert.equal(ids.has(row.id),false);const a=old.find(x=>x.id===row.id);assert.ok(a,'only due records move');assert.deepEqual(JSON.parse(row.payload),a);assert.equal(row.at,a.at);assert.equal(row.action,a.action)}
 for(const a of keep)assert.ok(ids.has(a.id),'kept: '+a.action);
 // the 20 left are fewer than 200 and none is 60 days old: nothing more, no further save
 api.clearSharedClubStates();await api.loadClubState();await api.loadClubState({incremental:true,shared:true});
 assert.equal(commits(),c0+1,'no pass while too few are due');
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM audits_archive').get().n,300);
 // a month later they are long overdue and go too, through the shared read path as well
 now+=30*day;api.clearSharedClubStates();await api.loadClubState({incremental:true,shared:true});
 // the 30 recent 灵宠 records are 40 days old by now and go with them
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM audits_archive').get().n,old.length+30,'the rest moves once overdue');
 assert.equal((await api.load()).audits.filter(a=>old.some(x=>x.id===a.id)).length,0);
 // the 副宗主 export still has every record, archived ones first
 fixture.user=asUser(owner);api.clearSharedClubStates();
 const r=await api.GET(new Request('https://club.invalid/api/club?export=1&month='+api.month(now)));assert.equal(r.status,200);
 const exported=(await r.json()).audits.map(a=>a.id);
 for(const a of [...old,...keep])assert.ok(exported.includes(a.id),'exported: '+a.id);
 assert.ok(exported.indexOf(old[0].id)<exported.indexOf(keep[0].id),'archived records come first');
 console.log('PASS audit archive: old 灵宠, 机缘阁 and 灵环 records move to audits_archive 300 at a time once 200 are due or one is 60 days old, in one save; kept actions and recent records stay; the export still has them all');
}finally{Date.now=realNow;database.close?.();delete globalThis.__auditArchive}
