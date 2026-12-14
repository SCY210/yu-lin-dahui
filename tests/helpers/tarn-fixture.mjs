import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {sqliteD1} from './sqlite-d1.mjs';

/** 本机内存数据库。只替换登录会话与环境绑定，收费、背包和奖励均走正式代码。 */
export async function makeFixture(tag='play'){
 mkdirSync('.test-output',{recursive:true});
 const db=sqliteD1();
 globalThis.tarnEnv={DB:db.db,CF_VERSION_METADATA:{id:'local',timestamp:''}};
 globalThis.tarnUser={userId:'p1'};
 const outfile=resolve('.test-output/tarn-fixture-'+tag+'.mjs');
 await build({stdin:{contents:`
  export {POST} from './app/api/pet-tarn/route';
  export {playTarn} from './lib/tarn-play';
  export * as T from './lib/domain/tarn';
  export {changeTarnExchange,changeTarnRewards} from './lib/domain/tarn-admin';
  export {tarnPet} from './lib/tarn-roster';
  export {affinityFor} from './lib/domain/pet-catalog';
  export {createTarnProgress} from './lib/client/tarn-progress';
  export {load,save,readClubSnapshot} from './lib/store';
  export {loadClubState} from './lib/club-maintenance';
  export {club} from './tests/helpers/performance-fixture';
  export {emptyState} from './lib/domain/types';
  export {appendTreasureLedger,treasureBalance} from './lib/domain/treasure-ledger';
 `,loader:'ts',resolveDir:process.cwd()},bundle:true,format:'esm',platform:'node',outfile,plugins:[{name:'offline',setup(b){
  b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'offline'}));
  b.onResolve({filter:/^\.\.\/\.\.\/\.\.\/lib\/auth$/},()=>({path:'auth',namespace:'offline'}));
  b.onLoad({filter:/.*/,namespace:'offline'},args=>({contents:args.path==='env'?'export const env=globalThis.tarnEnv':'export const getAppUser=async()=>globalThis.tarnUser'}));
 }}]});
 const api=await import(pathToFileURL(outfile).href);
 const {s}=api.club(2,22),now=Date.now();
 for(const p of s.players)api.appendTreasureLedger(s,{playerId:p.id,delta:200,kind:'grant',currency:'pet',reason:'测试',actor:'p0',at:now-20000,requestId:crypto.randomUUID()});
 const lead='12345678-3030-4080-a990-7ce76456d500';
 const pet=(kind,extra={})=>({id:crypto.randomUUID(),kind,at:now-30000,source:'gift',affinity:1200,hatchedAt:now-25000,grownAt:now-20000,ascendedAt:now-15000,...extra});
 const fox=pet('feiyue',{id:lead,name:'绯月九尾',nature:'genius',arts:['pojun'],skills:{soar:4,lull:3,tide:4,pojun:4},loadout:['soar','lull','tide','pojun']});
 const ally=pet('water'),stored=pet('fire',{storage:'stored'}),egg={id:crypto.randomUUID(),kind:'qing',source:'draw',at:now-1000,affinity:0};
 s.players[1].pets={items:[fox,ally,pet('turtle'),pet('qing',{grownAt:undefined,ascendedAt:undefined}),pet('qilin'),pet('tiger'),egg,stored] /* 背包满 6 只：灵蛋只放仓库（2026-12-13），不然仓库那只会自动补进背包 */,carry:[{petId:lead,at:now-8000}]};
 s.players[2].pets={items:[pet('fire')]};s.players[4].enabled=false;
 await api.save(s,'seed',api.emptyState());
 for(const key of ['owner-request:correct-thursday-oct8-date:v1','owner-request:thursday-six-equal-337:v1']){const prior=await api.load();await api.save(structuredClone(prior),key,prior)}
 await api.loadClubState({incremental:true,shared:true});
 const wallet=async()=>api.treasureBalance(await api.load(),'p1','pet');
 const route=(body,origin='https://club.example')=>api.POST(new Request('https://club.example/api/pet-tarn',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(body)}));
 return {api,db,lead,ally:ally.id,stored:stored.id,egg:egg.id,s,wallet,route,T:api.T};
}
