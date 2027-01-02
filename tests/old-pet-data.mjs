// 删掉旧灵宠资料的脚本（scripts/old-pet-data.mjs），本地合成数据：灵宠的全没了，别的一条不动；有人先写过就整份不生效；
// 删完以后就算冻结开关不在了，维护也不再跑灵宠的赠礼和迁移。
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {sqliteD1} from './helpers/sqlite-d1.mjs';
import {bonusesFrom,petTables,removalSql} from '../scripts/old-pet-data.mjs';

mkdirSync('.test-output',{recursive:true});
const database=sqliteD1(),{sql}=database;
globalThis.__oldPets={env:{DB:database.db}};
await build({stdin:{contents:"export {load,save} from './lib/store';export {emptyState} from './lib/domain/types';export {loadClubState} from './lib/club-maintenance';export {forgetPetFreeze,petFreezeKey} from './lib/pet-freeze';",resolveDir:process.cwd(),loader:'ts'},
 bundle:true,platform:'node',format:'esm',outfile:'.test-output/old-pet-data.mjs',plugins:[{name:'env',setup(b){
  b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'old-pets'}));
  b.onLoad({filter:/.*/,namespace:'old-pets'},()=>({contents:'export const env=globalThis.__oldPets.env;'}));
 }}]});
const api=await import(pathToFileURL(resolve('.test-output/old-pet-data.mjs')).href),now=Date.now(),day=86400000;
const s=api.emptyState(),previous=structuredClone(s);
Object.assign(s.settings,{initialized:true,ownerAccountId:'a',progressionVersion:'weekly-v2',realmVersion:'elo-v1',rankingVersion:'signed-v1',scoringPolicy:'all-ranked-v1',strengthVersion:'realm-elo-v3',petCoinSplitAt:now-9*day,
 petStudio:{x:1},redPackets:[{id:'r1',at:1,title:'羽币',shares:[],grabs:[]},{id:'r2',at:2,title:'灵兽币',currency:'pet',shares:[],grabs:[]},{id:'r3',at:3,title:'羽币二',shares:[],grabs:[]}]});
s.accounts.push({id:'a',email:'',playerId:'p',role:'admin'});
s.players.push({id:'p',ownerId:'a',name:"虚构 O'N",initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:'',packItems:[{packId:'k',title:'灵果',from:'p',item:'灵果',quantity:1,at:1}],
 pets:{items:[{id:'x',kind:'fire',source:'draw',at:now-9*day,hatchedAt:now-9*day,grownAt:now-8*day,curve:3}]}});
const entry=(id,extra={})=>({id,requestId:id,playerId:'p',delta:5,balance:5,sequence:1,kind:'grant',reason:'测试',actor:'a',at:now,...extra});
s.treasureLedger.push(entry('coin'),entry('stone',{currency:'pet'}));
for(const action of ['petGift','migratePetLevelCurve','treasureGiftPack','rename'])s.audits.push({id:action,at:now,actor:'a',action,reason:'测试'});
await api.save(s,'seed',previous);
const put=(table,cols,...values)=>sql.prepare(`INSERT INTO ${table}(${cols}) VALUES(${values.map(()=>'?')})`).run(...values);
put('settings','id,payload',api.petFreezeKey,'{"frozenAt":1}');put('settings','id,payload','tarn:v1:a','{}');put('settings','id,payload','story:x:a','{}');put('settings','id,payload','free:v1:a','{"days":[]}');
put('audits_archive','id,at,action,payload','old','1','petDraw','{}');put('audits_archive','id,at,action,payload','shop','1','treasureRedeem','{}');
for(const t of petTables.filter(t=>t!=='pet_attack_inbox'))put(t,'player_id,payload','p','{}');
api.forgetPetFreeze();await api.loadClubState();

const dump=()=>({revision:sql.prepare('SELECT MAX(revision) r FROM commits').get().r,tables:Object.fromEntries(['settings','players','events','matches'].map(t=>[t,sql.prepare(`SELECT id,payload FROM ${t}`).all()]))});
const all=t=>sql.prepare(`SELECT id,payload FROM ${t} ORDER BY id`).all().map(r=>({...r}));
const run=statements=>{sql.exec('BEGIN');try{for(const q of statements)sql.exec(q);sql.exec('COMMIT')}catch(error){sql.exec('ROLLBACK');throw error}};
const copy=dump(),statements=removalSql({revision:copy.revision,now,bonuses:await bonusesFrom(copy.tables,now)});
const ledger=all('treasureLedger'),club=JSON.parse(all('settings').find(r=>r.id==='club').payload),player=JSON.parse(all('players')[0].payload);

// 导出以后有人写过：第一句就失败，什么都没删。
put('commits','revision,key,at',copy.revision+1,'someone-else',now);
assert.throws(()=>run(statements),/UNIQUE constraint failed: commits/);
assert.ok(JSON.parse(all('players')[0].payload).pets);assert.deepEqual(all('treasureLedger'),ledger);
sql.prepare('DELETE FROM commits WHERE key=?').run('someone-else');

run(statements);
const after=JSON.parse(all('settings').find(r=>r.id==='club').payload),rest=structuredClone(club);
delete rest.petStudio;
assert.deepEqual(after,{...rest,redPackets:club.redPackets.filter(r=>r.currency!=='pet'),oldBonuses:{at:now,bonds:{},points:{}}});
delete player.pets;delete player.packItems;assert.deepEqual(JSON.parse(all('players')[0].payload),player);
assert.deepEqual(all('treasureLedger').map(r=>r.id),['coin']);assert.deepEqual(all('treasureLedger')[0],ledger.find(r=>r.id==='coin'));
assert.deepEqual(all('audits').map(r=>r.id).filter(id=>['petGift','migratePetLevelCurve','treasureGiftPack','rename'].includes(id)),['rename','treasureGiftPack']);
assert.deepEqual(sql.prepare('SELECT id FROM audits_archive').all().map(r=>r.id),['shop']);
for(const t of petTables)assert.equal(sql.prepare(`SELECT COUNT(*) n FROM ${t}`).get().n,0,t);
assert.deepEqual(all('settings').map(r=>r.id),['club','free:v1:a',api.petFreezeKey]);

const head=()=>sql.prepare('SELECT MAX(revision) r FROM commits').get().r,revision=head();
await api.loadClubState();assert.equal(head(),revision,'读取时没有要补写的');
sql.prepare('DELETE FROM settings WHERE id=?').run(api.petFreezeKey);api.forgetPetFreeze();
await api.loadClubState();
assert.equal(head(),revision,'没有开关也不再跑灵宠结算');assert.equal((await api.load()).players[0].pets,undefined);
database.close?.();
console.log('PASS old pet data removal: only pet rows go, earlier write cancels it, maintenance never brings pets back');
