// 真实俱乐部写入口 + 提醒中心 + 事务 SQLite，仅使用虚构账号。
import assert from 'node:assert/strict';
import {AsyncLocalStorage} from 'node:async_hooks';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sqliteD1} from './helpers/sqlite-d1.mjs';

mkdirSync('.test-output',{recursive:true});
const fixture=globalThis.__petNotices={env:{},identity:new AsyncLocalStorage()};
const outfile=resolve('.test-output/pet-attack-notifications-api.mjs');
await build({stdin:{contents:`
 export {POST as write} from './app/api/club/route';
 export {GET,POST} from './app/api/notifications/route';
 export {load,save} from './lib/store';
 export {emptyState} from './lib/domain/types';
 export {coinEpoch,coinFixture,coinEvent} from './tests/helpers/automatic-coins-fixture';
 `,resolveDir:process.cwd(),loader:'ts'},outfile,bundle:true,platform:'node',format:'esm',plugins:[{name:'pet-notices',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'fixture'}));
 b.onResolve({filter:/(?:^|\/)auth$/},()=>({path:'auth',namespace:'fixture'}));
 b.onLoad({filter:/.*/,namespace:'fixture'},a=>({loader:'js',contents:a.path==='env'?'export const env=globalThis.__petNotices.env;':
  'export const getAppUser=async()=>globalThis.__petNotices.identity.getStore()??null;export const passwordEnabled=async()=>true;'}));
}}]});
const db=sqliteD1(),{sql}=db;fixture.env.DB=db.db;
const api=await import(pathToFileURL(outfile).href);
const origin='https://club.example',day=86400000,original=Date.now;
let clock=api.coinEpoch;Date.now=()=>clock;
const member=(id,f)=>fixture.identity.run({userId:id,method:'password',displayName:'Fictional '+id},f);
const post=(path,input)=>new Request(origin+'/api/'+path,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(input)});
async function write(actor,action,payload,requestId=crypto.randomUUID()){
 const revision=(await api.load()).revision;
 return member(actor,()=>api.write(post('club',{action,payload,requestId,actor,revision})));
}
async function ok(r){assert.equal(r.status,200,await r.clone().text());return r.json()}
const center=(id,badge=false)=>member(id,()=>api.GET(new Request(origin+'/api/notifications'+(badge?'?unread=1':''))));
const read=(id,noticeId,accountId=id)=>member(id,()=>api.POST(post('notifications',{action:'read',accountId,id:noticeId})));
const count=()=>sql.prepare('SELECT COUNT(*) AS n FROM pet_attack_inbox').get().n;
const pet=(id,kind,name)=>({id,kind,name,at:clock-30*day,source:'draw',affinity:10,hatchedAt:clock-20*day,grownAt:clock-10*day});
try{
 const s=api.coinFixture(),event=api.coinEvent(s,'test');
 s.players[1].pets={items:[pet('a1','tiger','私密昵称'),pet('a2','water','另一个私密昵称')]};
 s.players[2].pets={items:[pet('d1','qing','渺渺'),pet('d2','fire','云团')],guards:['d1','d2']};
 s.players[3].pets={items:[pet('a3','tiger','私密昵称')]};
 s.players[4].pets={items:[pet('d4','qing','云雀')]};
 s.players[5].enabled=false;
 await api.save(s,'fictional-seed',api.emptyState());
 assert.equal((await api.GET()).status,401);
 assert.equal((await center('visitor')).status,403);
 assert.equal((await center('member5')).status,403);
 await ok(await write('member4','petPracticeStart',{}));
 await ok(await write('owner','petRaidStart',{price:0,endAt:clock+3600000}));
 await ok(await write('member4','petRaidHit',{petIds:['d4'],expectedPrice:0}));
 assert.equal(count(),0,'练习、首领战不发守家提醒');
 clock+=day;
 const requestId=crypto.randomUUID(),team=()=>write('member1','petBattle',{targetId:'p2',petId:'a1',team:['a1','a2']},requestId);
 const fighters=state=>state.players.filter(p=>p.id==='p1'||p.id==='p2');
 const previous=await api.load();
 db.injectFailure(q=>q.startsWith('INSERT INTO pet_attack_inbox'));
 try{assert.equal((await team()).status,503)}finally{db.injectFailure(null)}
 const rolledBack=await api.load();
 assert.deepEqual(fighters(rolledBack),fighters(previous),'攻击方、守方的战报、气血和次数一起回滚');
 assert.deepEqual(rolledBack.treasureLedger.filter(r=>r.requestId?.includes(requestId)),[]);
 assert.equal(count(),0);
 await ok(await team());await ok(await team());
 const battle=(await api.load()).players.find(p=>p.id==='p2').pets.battles[0];
 assert.equal(count(),1,'团体战和重试都只一条');
 const list=await ok(await center('member2')),notice=list.items[0];
 assert.equal(list.items.length,1);assert.equal(list.unread,1);
 assert.equal(notice.kind,'petAttack');assert.equal(notice.battleId,requestId);
 assert.equal(notice.createdAt,battle.at);assert.equal(notice.won,battle.winner===1);
 assert.deepEqual(notice.defenders,['渺渺','云团']);assert.deepEqual(notice.attackers,['雷纹白虎','沧澜灵鲤']);
 assert.doesNotMatch(JSON.stringify(list),/私密昵称|member1|seed|hp|skill|playerId|petId/);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM push_jobs').get().n,0);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM push_deliveries').get().n,0);
 for(const id of ['owner','member1','member3']){
  assert.equal((await ok(await center(id))).items.length,0);
  assert.equal((await ok(await center(id,true))).unread,0);
  await ok(await read(id,notice.id));
 }
 assert.equal((await read('member1',notice.id,'member2')).status,409);
 assert.equal((await ok(await center('member2',true))).unread,1,'不能代人已读');
 await ok(await read('member2',notice.id));await ok(await read('member2',notice.id));
 assert.equal((await ok(await center('member2',true))).unread,0);
 assert.equal((await ok(await center('member2'))).items[0].readAt,clock);
 clock+=day;
 const pause=async banned=>ok(await write('owner','petBattleBan',{playerId:'p2',banned}));
 await pause(true);
 assert.deepEqual((await ok(await center('member2'))).items,[],'暂停也隐藏以前的已读提醒');
 const solo=crypto.randomUUID();
 await ok(await write('member3','petBattle',{targetId:'p2',petId:'a3'},solo));
 assert.deepEqual((await ok(await center('member2'))).items,[],'暂停期间的新提醒也隐藏');
 assert.equal((await ok(await center('member2',true))).unread,0);
 await pause(false);
 const single=(await ok(await center('member2'))).items[0];
 assert.equal(single.battleId,solo);assert.equal(single.defenders.length,1);assert.equal(count(),2);
 const addEvent=sql.prepare("INSERT INTO reminder_inbox(id,account_id,event_id,kind,payload,created_at) VALUES(?,'member2',?,'changes',?,?)");
 const addPet=sql.prepare("INSERT INTO pet_attack_inbox(id,account_id,player_id,payload,created_at) VALUES(?,'member2',?,?,?)");
 const detail=sql.prepare('SELECT payload FROM pet_attack_inbox WHERE id=?').get(single.id).payload;
 addPet.run('pet-attack:old','p2',detail,clock-30*day);
 addPet.run('pet-attack:other-player','p4',detail,clock+1);
 for(let i=0;i<43;i++)addEvent.run('event:'+i,event.id,JSON.stringify({kind:'changes',eventId:event.id,title:'消息'+i,body:'变更',tab:'overview'}),clock-i-1);
 const merged=await ok(await center('member2'));
 assert.deepEqual(merged.items.map(n=>n.id),[single.id,...Array.from({length:39},(_,i)=>'event:'+i)]);
 assert.equal(merged.unread,44);assert.equal((await ok(await center('member2',true))).unread,44);
 await pause(true);
 const paused=await ok(await center('member2'));
 assert.deepEqual(paused.items.map(n=>n.id),Array.from({length:40},(_,i)=>'event:'+i),'混排截断前移除隐藏项');
 assert.equal(paused.unread,43);assert.equal((await ok(await center('member2',true))).unread,43);
 assert.equal((await read('member2',single.id)).status,403,'旧页点进隐藏提醒不能当成已读成功');
 await pause(false);
 assert.equal((await ok(await center('member2',true))).unread,44);
 db.injectFailure(q=>q.startsWith('UPDATE pet_attack_inbox'));
 try{assert.equal((await read('member2')).status,503)}finally{db.injectFailure(null)}
 assert.equal((await ok(await center('member2',true))).unread,44,'全部已读失败，活动表也回滚');
 await pause(true);
 await ok(await read('member2','event:0'));assert.equal((await ok(await center('member2',true))).unread,42);
 await ok(await read('member2'));assert.equal((await ok(await center('member2'))).unread,0);
 assert.equal(sql.prepare('SELECT read_at FROM pet_attack_inbox WHERE id=?').get(single.id).read_at,null,'全部已读不碰隐藏提醒');
 await pause(false);
 assert.equal((await ok(await center('member2',true))).unread,1);
 await ok(await read('member2'));assert.equal((await ok(await center('member2'))).unread,0);
 clock+=day;await pause(true);
 await ok(await write('member1','petBattle',{targetId:'p2',petId:'a1',team:['a1','a2']}));
 assert.equal((await ok(await center('member2',true))).unread,0);
 await ok(await write('member3','petBattle',{targetId:'p4',petId:'a3'}));
 assert.equal((await ok(await center('member4',true))).unread,1,'其他球友仍收到守家提醒');
 await pause(false);
 const recovered=await ok(await center('member2'));
 assert.equal(recovered.unread,1);assert.equal(recovered.items[0].defenders.length,2);
 assert.equal(sql.prepare("SELECT read_at AS t FROM pet_attack_inbox WHERE id='pet-attack:other-player'").get().t,null);
 clock+=31*day;
 assert.equal((await ok(await center('member2'))).items.length,0);
 await ok(await write('member3','petBattle',{targetId:'p2',petId:'a3'}));
 assert.equal(count(),1,'新结算顺带清理过期摘要');
 sql.prepare("DELETE FROM accounts WHERE id='member2'").run();
 assert.equal(count(),0,'账号清除时不留摘要');
 console.log('PASS 灵宠守家提醒：自动/团体、事务重试、非当事人、隐私、混排限额、已读回滚、过期回收、不推送');
}finally{Date.now=original;db.close()}
