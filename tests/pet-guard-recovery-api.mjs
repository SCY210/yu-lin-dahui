// Actual club GET/POST and migrated SQLite, synthetic identities and a controlled clock.
import assert from 'node:assert/strict';
import {AsyncLocalStorage} from 'node:async_hooks';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sqliteD1} from './helpers/sqlite-d1.mjs';

mkdirSync('.test-output',{recursive:true});
const fixture=globalThis.__guardRecovery={env:{},identity:new AsyncLocalStorage()};
await build({stdin:{contents:`export {GET,POST} from './app/api/club/route';export {load,save} from './lib/store';export {emptyState} from './lib/domain/types';export {coinEpoch,coinFixture} from './tests/helpers/automatic-coins-fixture';export {affinityFor} from './lib/domain/pet-catalog';export {petMaxHp,hpNow} from './lib/domain/pet-battle-rules';export {manualOpenMs} from './lib/domain/pet-manual-battle';`,resolveDir:process.cwd(),loader:'ts'},outfile:'.test-output/pet-guard-recovery-api.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'isolated-guard-recovery',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'guard'}));
 b.onResolve({filter:/(?:^|\/)auth$/},()=>({path:'auth',namespace:'guard'}));
 b.onLoad({filter:/.*/,namespace:'guard'},a=>({loader:'js',contents:a.path==='env'?'export const env=globalThis.__guardRecovery.env;':'export const getAppUser=async()=>globalThis.__guardRecovery.identity.getStore()??null;export const passwordEnabled=async()=>true;'}));
}}]});
const db=sqliteD1();fixture.env.DB=db.db;
const api=await import(pathToFileURL(resolve('.test-output/pet-guard-recovery-api.mjs')).href);
const origin='https://club.example',originalNow=Date.now,hour=3600000;
let clock=api.coinEpoch;Date.now=()=>clock;
const member=i=>({userId:i?'member'+i:'owner',method:'password',displayName:'Fictional '+i});
const get=(i,headers={})=>fixture.identity.run(member(i),()=>api.GET(new Request(origin+'/api/club',{headers})));
const post=async(i,action,payload,key=crypto.randomUUID(),revision)=>{
 revision??=(await api.load()).revision;
 return fixture.identity.run(member(i),()=>api.POST(new Request(origin+'/api/club',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({action,payload,requestId:key,revision,actor:member(i).userId})})));
};
const tryBattle=(i,target,payload={},key,revision)=>post(i,'petBattle',{targetId:'p'+target,petId:'pet'+i,...payload},key,revision);
const checkOK=async p=>{const r=await p;assert.equal(r.status,200,await r.clone().text());return r};
const checkFail=async(p,re,status=400)=>{const r=await p;assert.equal(r.status,status,await r.clone().text());assert.match((await r.json()).error,re)};
const view=async i=>(await (await get(i)).json()).treasureShop.pets.battle;
const foe=(i,v)=>v.opponents.find(x=>x.playerId==='p'+i);
const h=(s,i)=>s.players[i].pets,pet=(s,i)=>h(s,i).items[0];
function equip(s,i,kind,level,extra={}){
 const at=api.coinEpoch-3600000,record={id:'pet'+i,kind,at,hatchedAt:at,grownAt:at,ascendedAt:at,source:'draw',affinity:api.affinityFor(level,kind),curve:3,nature:'steady',levelBaseline:{version:1,at,affinity:0,offset:0},...extra};
 s.players[i].pets={items:[record],carry:[{petId:record.id,at}],guards:[record.id]};
 return record;
}
async function setup(name,equipScenario){
 const previous=await api.load(),next=api.coinFixture();next.revision=previous.revision;equipScenario(next);
 // 固定种子对应的结局按平地算；斗法场地另有测试（tests/pet-fields.test.ts）
 next.settings.petFields={off:true};
 await api.save(next,'fictional-guard-'+name,previous);await checkOK(get(1));
}
async function seeded(seed,f){
 const real=Math.random;Math.random=()=>seed/4294967296;
 try{return await f()}finally{Math.random=real}
}
/** Independently find the first integer ms where the actual HP formula reaches the target. */
function reaches(stored,max,share){
 let lo=stored.at,hi=lo+hour;
 while(lo<hi){const mid=Math.floor((lo+hi)/2);if(api.hpNow(stored,max,mid,0,1)>=Math.ceil(max*share))hi=mid;else lo=mid+1}
 return lo;
}
try{
 await setup('repeated-full',s=>{equip(s,1,'arceus',100);[2,3,4,5,6].forEach(i=>equip(s,i,'fire',1))});
 const t0=clock;
 // V56 fixed seeds: low-HP guard is a genuinely standing loser, not a pre-seeded wound.
 const seedLowGuard=s=>{
  equip(s,1,'fuzhu',20);
  equip(s,2,'fuzhu',25,{fight:{hp:Math.ceil(api.petMaxHp('fuzhu','ascend',25)*.5),at:clock}});
  equip(s,3,'fire',1);
 };
 const equipTeam=s=>{
  for(const i of [1,2]){const main=equip(s,i,'arceus',25),reserve={...main,id:'reserve'+i};h(s,i).items.push(reserve);h(s,i).guards.push(reserve.id)}
  equip(s,3,'fire',1);
 };
 for(const [ms,i] of [[0,2],[40000,3],[80000,4]]){
  clock=t0+ms;await seeded(398,()=>checkOK(tryBattle(i,1)));
  const state=await api.load(),latest=h(state,1).battles[0],stored=pet(state,1);
  assert.equal(latest.winner,1);assert.equal(stored.fight.hp,latest.defender.max);assert.equal(stored.fought,clock);
  assert.equal(stored.lastActiveFight,null);assert.equal(stored.guardRecovery,undefined);
  assert.equal((await view(1)).pets.pet1.resting,undefined);
 }
 await seeded(398,()=>checkOK(tryBattle(1,5)));
 clock++;
 await checkFail(tryBattle(1,6),/喘口气/);
 // Markers are not accepted from clients.
 await checkFail(tryBattle(1,6,{role:'guard',lastActiveFight:null}),/./);
 clock=t0+2*hour;
 await setup('low-guard',seedLowGuard);
 // V56 matching fuzhu finish at the limit: the defender ends standing with 21/235 HP.
 const survivalSeed=383,rev=(await api.load()).revision,key=crypto.randomUUID();
 await seeded(survivalSeed,async()=>{
  const results=await Promise.all([tryBattle(2,1,{},key,rev),tryBattle(2,1,{},key,rev)]);
  for(const result of results)await checkOK(result);
  assert.equal((await Promise.all(results.map(r=>r.json()))).filter(x=>x.duplicate).length,1);
 });
 const deposited=await api.load(),damaged=pet(deposited,1),raw=damaged.fight,max=api.petMaxHp('fuzhu','ascend',20);
 assert.equal(h(deposited,1).battles.length,1);assert.equal(h(deposited,1).battles[0].winner,0);
 assert.equal(h(deposited,1).battles[0].knockout,false);assert.equal(raw.hp,21);assert.equal(damaged.guardRecovery,true);assert.ok(!damaged.wounds?.length);
 assert.equal(deposited.audits.find(a=>a.changes?.battleId===key)?.changes?.guardRestCount,1);
 const first=foe(1,await view(3));assert.equal(first.guardRecovering,true);assert.equal(first.team,0);assert.equal(first.recovering,undefined);
 await checkFail(tryBattle(3,1),/守家休养.*40%/);
 const at25=reaches(raw,max,.25),at40=reaches(raw,max,.4);
 assert.ok(at25-clock>9*60000&&at25-clock<10*60000);assert.ok(at40-clock>18*60000&&at40-clock<19*60000);
 clock=at25-1;await checkFail(tryBattle(1,3),/气血不到 25%/);
 clock=at25;assert.equal((await view(1)).pets.pet1.hp,Math.ceil(max*.25));assert.equal(foe(1,await view(3)).guardRecovering,true);
 clock=at40-1;
 const waiting=await get(3),etag=waiting.headers.get('ETag');assert.ok(etag);
 assert.equal(foe(1,(await waiting.json()).treasureShop.pets.battle).guardRecovering,true);
 assert.equal((await get(3,{'If-None-Match':etag})).status,304);
 clock=at40;
 const returned=await checkOK(get(3,{'If-None-Match':etag}));const back=foe(1,(await returned.json()).treasureShop.pets.battle);
 assert.equal(back.hp,Math.ceil(max*.4));assert.equal(back.guardRecovering,undefined);assert.equal(back.team,1);
 assert.deepEqual(pet(await api.load(),1).fight,raw,'protection never writes or heals early');

 clock=t0+4*hour;
 await setup('active-at-quarter',seedLowGuard);
 await seeded(survivalSeed,()=>checkOK(tryBattle(2,1)));
 const injured=pet(await api.load(),1).fight;
 clock=reaches(injured,max,.25);
 await seeded(398,()=>checkOK(tryBattle(1,3)));
 assert.equal(pet(await api.load(),1).guardRecovery,undefined,'its own successful outing clears the soft protection');
 assert.equal(pet(await api.load(),1).lastActiveFight,clock);


 clock=t0+5*hour;
 await setup('team-recovery',equipTeam);
 await seeded(139,()=>checkOK(tryBattle(2,1,{team:['pet2','reserve2']})));
 let guarded=h(await api.load(),1);
 assert.equal(guarded.items[0].fight.hp,0);assert.equal(guarded.items[0].guardRecovery,undefined);
 assert.ok(guarded.items[0].wounds.length);
 assert.equal(guarded.items[1].fight.hp,67);assert.equal(guarded.items[1].guardRecovery,true);assert.equal(guarded.items[1].lastActiveFight,null);
 assert.equal(foe(1,await view(3)).team,0,'both a KO guard and a standing under-40% guard are excluded from team');

 clock=t0+6*hour;
 await setup('manual-recovery',equipTeam);
 await seeded(139,()=>checkOK(tryBattle(2,1,{manual:true,team:['pet2','reserve2']})));
 const manual=(await api.load()).players[2].pets.manual;
 clock=manual.at+api.manualOpenMs+1;
 // The actual timeout path must settle the old battle even when this new sortie will fail on that settlement's cooldown.
 await checkFail(tryBattle(2,3),/喘口气/);
 guarded=h(await api.load(),1);
 assert.equal(guarded.items[0].fight.hp,0);assert.equal(guarded.items[0].guardRecovery,undefined);
 assert.equal(guarded.items[1].fight.hp,67);assert.equal(guarded.items[1].guardRecovery,true);assert.equal(guarded.items[1].lastActiveFight,null);
 assert.ok(guarded.items.every(p=>p.battleUntil===undefined));assert.equal(guarded.battles[0].id,manual.id);
 clock=t0+7*hour;
 await setup('ko-and-busy',s=>{equip(s,1,'arceus',100);equip(s,2,'fire',1);equip(s,3,'arceus',100);equip(s,4,'fire',1)});
 await seeded(398,()=>checkOK(tryBattle(1,2)));
 const ko=pet(await api.load(),2),small=api.petMaxHp('fire','ascend',1);
 assert.equal(ko.fight.hp,0);assert.ok(ko.wounds.length);assert.equal(ko.guardRecovery,undefined);
 clock=reaches(ko.fight,small,.4);
 assert.equal(foe(2,await view(3)).recovering,true);
 await checkFail(tryBattle(3,2),/刚被打倒.*50%/);
 clock=reaches(ko.fight,small,.5);
 assert.equal(foe(2,await view(3)).recovering,undefined);
 await checkOK(tryBattle(3,2,{manual:true}));
 const inUse=pet(await api.load(),2);assert.ok(inUse.battleUntil>clock);
 await checkFail(tryBattle(2,4),/喘口气|正在斗法/);
 console.log('PASS actual guard recovery API: repeated full health defense, deduplication, real non-KO loss, 25%/40% natural clock and ETag, active release, team and manual settlement, KO 50%, busy lock');
}finally{Date.now=originalNow;db.close();delete globalThis.__guardRecovery}
