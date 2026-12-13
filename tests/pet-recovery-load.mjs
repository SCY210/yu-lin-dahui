// 独立运行 node tests/pet-recovery-load.mjs。仅用本地 SQLite、模拟时钟和虚构账号。
// 三轮均模拟恢复后 20 人同时出征，同轮重发一个请求；不读取配置、登录、连接生产或修改限流。
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync,writeFileSync} from 'node:fs';
import {sqliteD1} from './helpers/sqlite-d1.mjs';
mkdirSync('.test-output',{recursive:true});
const store=sqliteD1();globalThis._testEnv={DB:store.db,CF_VERSION_METADATA:{id:'simulation',timestamp:'2026-01-01T00:00:00Z'}};
const source=`export {ClubReader} from './lib/club-reader-object';export {load,save} from './lib/store';export {largeClub} from './tests/helpers/large-club-fixture';export {emptyState} from './lib/domain/types';export {sortieState} from './lib/domain/pet-battle';`;
await build({stdin:{contents:source,resolveDir:process.cwd(),loader:'ts'},bundle:true,format:'esm',platform:'node',outfile:'.test-output/pet-recovery-load.mjs',logLevel:'error',plugins:[{name:'offline',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'f'}));b.onLoad({filter:/.*/,namespace:'f'},()=>({contents:'export const env=globalThis._testEnv;export class DurableObject{}'}));
}}]});
const api=await import('../.test-output/pet-recovery-load.mjs'),{s,at}=api.largeClub(150,80);
let now=at;Date.now=()=>now;Math.random=()=>0.419;
const L=s.settings.petBattleLimits={sortieCap:5,sortieEvery:5,restMinutes:1,fullMinutes:20,challengedPerDay:20};
for(const p of s.players)if(p.pets){
 p.pets.items=Array.from({length:3},(_,k)=>({...p.pets.items[0],id:p.id+'-pet'+k,grownAt:at-42*86400000}));
 p.pets.guards=p.pets.items.map(x=>x.id);
 p.pets.sorties=Array(5).fill(at-300000);
}
await api.save(structuredClone(s),'seed',api.emptyState());
for(const key of ['owner-request:correct-thursday-oct8-date:v1','owner-request:thursday-six-equal-337:v1']){const prior=await api.load();await api.save(structuredClone(prior),key,prior)}
const reader=new api.ClubReader({},globalThis._testEnv),summary=[],ids=new Set();
async function request(actor,body){
 const user={userId:actor,method:'password',username:actor,displayName:actor,email:'',fullName:null};
 const init={method:body?'POST':'GET',headers:{'X-Club-Reader-Kind':body?'write':'club','X-Club-Reader-User':encodeURIComponent(JSON.stringify(user))},body:body?JSON.stringify(body):undefined};
 const start=performance.now(),res=await reader.fetch(new Request('https://club.invalid/api/club',init));
 if(res.status!==200)throw Error(res.status+' '+actor+' '+(await res.text()).slice(0,100));
 const data=await res.json();return {ms:performance.now()-start,duplicate:data.duplicate??false,revision:data.revision};
}
await request('p4');
for(let k=0;k<3;k++){
 // 推进时钟后先让自动开场等维护独立完成，再核对本轮出征没有修改比赛。
 now=at+k*300000;await request('p4');const before=await api.load();
 const jobs=Array.from({length:20},(_,i)=>{const actor='p'+(4*i),targetId='p'+(4*i+1),requestId=crypto.randomUUID();ids.add(requestId);
 const p=before.players.find(x=>x.id===actor);
 assert.equal(api.sortieState(L,p.pets.sorties,now).left,1);
 return [actor,{action:'petBattle',actor,requestId,payload:{targetId,petId:actor+'-pet'+k},revision:before.revision}]});
 const t=performance.now(),times=await Promise.all([...jobs,jobs[0]].map(j=>request(...j))),done=performance.now()-t;
 assert.equal(times.filter(x=>x.duplicate).length,1);
 const result=await api.load();
 for(const [actor] of jobs)assert.equal(api.sortieState(L,result.players.find(p=>p.id===actor).pets.sorties,now).left,0);
 const completed=result.audits.filter(x=>x.action==='petBattle'&&ids.has(x.changes?.battleId));
 assert.equal(completed.length,ids.size);
 assert.deepEqual(new Set(completed.map(a=>a.changes.battleId)),ids);
 assert.deepEqual(result.matches,before.matches);
 const first=await request('p4');
 summary.push({round:k+1,count:20,duplicatedOnce:true,finish:Math.round(done),firstRead:Math.round(first.ms),max:Math.round(Math.max(...times.map(x=>x.ms)))});
 console.log(summary.at(-1));
}
writeFileSync('.test-output/recovery-queue.json',JSON.stringify(summary,null,2));store.close();
