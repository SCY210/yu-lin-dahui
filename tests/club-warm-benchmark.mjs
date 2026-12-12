// node tests/club-warm-benchmark.mjs [活动数] [--visible]。只使用虚构数据和本地内存数据库。
// 比较 c5710c4 和当前完整响应与校验码。切换查看者和活动范围，跨过实时窗口和活动结束时间。
// 每份代码独立缓存，预热后交替读 20 次。耗时含本地 SQLite，不代表生产 CPU。
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {relative} from 'node:path';
import {createHash} from 'node:crypto';
import {sqliteD1} from './helpers/sqlite-d1.mjs';
import {execFileSync} from 'node:child_process';
const base='c5710c4',files=new Set(['lib/club-read-cache.ts','lib/domain/treasure-shop.ts','lib/domain/event-privacy.ts','lib/club-view.ts','lib/store.ts','lib/reminder-store.ts','lib/audit-log.ts']);
const count=Number(process.argv[2]??150),hidden=!process.argv.includes('--visible');
mkdirSync('.test-output',{recursive:true});
const db=sqliteD1(),apis={};
globalThis.__env={DB:db.db,CF_VERSION_METADATA:{id:'next',timestamp:'2026-01-01T00:00:00Z'}};
for(const name of ['base','current']){
 await build({stdin:{contents:`export {save,load} from './lib/store';export {clubFullRead,clubReadContext} from './lib/club-read';export {largeClub} from './tests/helpers/large-club-fixture';export {emptyState} from './lib/domain/types';`,resolveDir:process.cwd(),loader:'ts'},bundle:true,format:'esm',platform:'node',outfile:'.test-output/warm-'+name+'.mjs',logLevel:'error',plugins:[{name:'fixture',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'f'}));b.onLoad({filter:/.*/,namespace:'f'},()=>({contents:'export const env=globalThis.__env;export class DurableObject{}'}));
 if(name==='base')b.onLoad({filter:/\.ts$/},a=>{const file=relative(process.cwd(),a.path).replaceAll('\\','/');if(!file.startsWith('lib/'))return;
 if(files.has(file))return {loader:'ts',contents:execFileSync('git',['show',base+':'+file],{encoding:'utf8',windowsHide:true})}});
 }}]});
 apis[name]=await import('../.test-output/warm-'+name+'.mjs');
}
const {s,at,live}=apis.base.largeClub(count,80);
let now=at;Date.now=()=>now;
if(hidden)s.events[1].deletedAt=at-50000;
s.audits.push({id:'hidden',at,action:'edit',actor:'p0',reason:s.events[1].title,changes:{id:s.events[1].id}});
await apis.base.save(s,'seed',apis.base.emptyState());
for(const key of ['owner-request:correct-thursday-oct8-date:v1','owner-request:thursday-six-equal-337:v1']){const prior=await apis.base.load();await apis.base.save(structuredClone(prior),key,prior)}
let checks=0;
async function read(name,userId,scope=false){
 const u={userId,username:userId,displayName:userId,method:'password',email:''};
 const req=new Request('https://club.invalid/api/club'+(scope?'?activity='+live.id:''));
 const api=apis[name],ctx=await api.clubReadContext(req,u);
 const before=performance.now(),res=await api.clubFullRead(req,u,ctx),ms=performance.now()-before;
 assert.equal(res.status,200);
 const text=await res.text();
 if(hidden&&userId==='p1'&&!scope)assert.ok(!JSON.parse(text).audits.some(a=>a.id==='hidden'));
 return {ms,hash:createHash('sha256').update(text+'|'+res.headers.get('etag')).digest('hex')};
}
for(const name of Object.keys(apis))for(let i=0;i<2;i++)await read(name,'p4');
const results=[];
for(const [name,id] of [['普通成员','p4'],['宗主','p0'],['副宗主','p1']]){
 const a=[],b=[];
 for(let i=-3;i<20;i++){
  const out={};for(const side of (i%2?['current','base']:['base','current']))out[side]=await read(side,id);
  assert.equal(out.base.hash,out.current.hash);checks++;
  if(i>=0){a.push(out.base.ms);b.push(out.current.ms)}
 }
 const med=v=>{v.sort((a,b)=>a-b);return +((v[9]+v[10])/2).toFixed(2)};
 results.push({name,from:med(a),to:med(b),change:Math.round((med(b)/med(a)-1)*100)+'%'});
}
for(const t of [at+14999,at+15000,at+60000,live.end-1,live.end,live.end+1]){
 now=t;await read('base','p4');
 for(const id of ['p0','p1','p4','p5'])for(const scope of [false,true]){
 const orig=await read('base',id,scope);
 assert.equal((await read('current',id,scope)).hash,orig.hash,t+' '+id);checks++;
 }
}
db.close();console.table(results);console.log({checks});writeFileSync('.test-output/warm-'+count+(hidden?'-hidden':'-visible')+'.json',JSON.stringify({results,checks,count,hidden,base},null,2));
