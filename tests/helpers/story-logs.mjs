import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {sqliteD1} from './sqlite-d1.mjs';

// 两个正式入口、一份账户奖励。测试仅使用进程内 SQLite 和虚构身份。
export async function storyLogsFixture(){
 mkdirSync('.test-output',{recursive:true});
 const db=sqliteD1(),out=resolve('.test-output/pet-story-logs-fixture.mjs');
 globalThis.logsEnv={DB:db.db,CF_VERSION_METADATA:{id:'local',timestamp:''}};
 await build({stdin:{contents:[
  "export {GET} from './app/api/pet-story-logs/route';",
  "export {emptyState} from './lib/domain/types';",
  "export {save} from './lib/store';",
  "export {club} from './tests/helpers/performance-fixture';",
  "export {storyLogPageSize} from './lib/pet-story-logs';"
 ].join('\n'),loader:'ts',resolveDir:process.cwd()},bundle:true,format:'esm',platform:'node',outfile:out,plugins:[{name:'offline',setup(b){
  b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'offline'}));
  b.onResolve({filter:/^\.\.\/\.\.\/\.\.\/lib\/auth$/},()=>({path:'auth',namespace:'offline'}));
  b.onLoad({filter:/.*/,namespace:'offline'},args=>({contents:args.path==='env'?'export const env=globalThis.logsEnv':'export const getAppUser=async()=>globalThis.logsActor'}));
 }}]});
 const api=await import(pathToFileURL(out).href),{s}=api.club(0,42);
 s.settings.blockedWords=['敏感'];s.accounts[1].role='admin';s.players[4].guestEventId='test-guest';
 s.players[5].guestFriendId='test-guest';s.players[6].name='敏感 球友甲';
 for(const [i,p] of s.players.entries()){
  if(i!==6)p.name='道友'+i;
  p.motto='private-token';s.accounts[i].email='private-token'+i+'@example.invalid';
 }
 await api.save(s,'seed',api.emptyState());
 const {sql}=db,base=Date.parse('2026-12-13T21:15:00Z');
 const put=(key,payload)=>sql.prepare('INSERT INTO settings (id,payload) VALUES (?,?)').run(key,JSON.stringify(payload));
 const progress=(id,legacy,fields={})=>put((legacy?'story:first-match:v1:':'story:volume:v1:namefall-1:')+id,
   {version:1,rev:1,node:'beginning',branch:'witness',clues:['private-token'],attempt:{seed:16},...fields});
 function credit(id,at,delta,source,actor=id){
  const key=(source?'story:volume:reward:v1:namefall-1:':'story:first-match:reward:v1:')+id;
  sql.prepare('INSERT INTO commits (key,at) VALUES (?,?)').run(key,at+1);
  sql.prepare('INSERT INTO treasureLedger (id,player_id,actor,request_id,payload) VALUES (?,?,?,?,?)')
   .run(key,id,actor,key,JSON.stringify({kind:'prize',playerId:id,requestId:key,actor,at,delta,reason:'private-token'}));
  if(source)put('story:volume:account:v1:namefall-1:'+actor,{volume:'namefall-1',coins:delta,source});
 }
 async function request(userId,query=''){
  globalThis.logsActor=userId?{userId}:null;
  return api.GET(new Request('https://club.example/api/pet-story-logs?'+query));
 }
 return {db,sql,put,progress,credit,request,base,pageSize:api.storyLogPageSize};
}
