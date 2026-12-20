import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {sqliteD1} from './helpers/sqlite-d1.mjs';

// 《寻灵》入口 /api/xunling/v1 (lib/xunling/entry.ts) 接 SQLite 跑全部迁移：默认关闭；只认原来的账号密码，名单外的人和只能看的人
// 进不来或改不了；《寻灵》和网页版读写同一份灵宠和灵兽币；改密码、停用、退出后凭据失效；续期凭据只能用一次；任选身份的假登录没有。
mkdirSync('.test-output',{recursive:true});
const fixture=globalThis.__xunling={env:{}};
await build({stdin:{contents:`export {xunlingApi} from './lib/xunling/entry';export {load,save} from './lib/store';export {emptyState} from './lib/domain/types';export {coinFixture,coinEpoch} from './tests/helpers/automatic-coins-fixture';export {appendPetLedger,petCoinBalance} from './lib/domain/treasure-ledger';export {makePassword} from './lib/password';export {clubWrite} from './lib/club-write';`,resolveDir:process.cwd(),loader:'ts'},
 outfile:'.test-output/xunling-api.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'xunling-test',setup(b){
  b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'xunling'}));
  b.onLoad({filter:/.*/,namespace:'xunling'},()=>({loader:'js',contents:'export const env=globalThis.__xunling.env;export class DurableObject{}'}));
 }}]});
const db=sqliteD1();fixture.env.DB=db.db;
const api=await import(pathToFileURL(resolve('.test-output/xunling-api.mjs')).href);
const origin='https://club.example',game='https://xunling.example';
const env={};
const call=async(method,path,{token,body,headers={}}={})=>{
 const res=await api.xunlingApi(new Request(origin+'/api/xunling/v1/'+path,{method,headers:{...(token?{authorization:'Bearer '+token}:{}),...(body?{'content-type':'application/json'}:{}),...headers},body:body&&JSON.stringify(body)}),env);
 return {status:res.status,body:res.status===204?null:await res.json(),headers:res.headers};
};
const ok=async(method,path,opts)=>{const r=await call(method,path,opts);assert.equal(r.status,200,JSON.stringify(r.body));return r.body};
const login=(username,password)=>call('POST','login',{body:{apiVersion:1,username,password}});
const pets=me=>[...me.projection.bag,...me.projection.storage,...me.projection.waiting];
// 测试里现编的密码，只在这个内存库里用。
const secret=name=>'fictional-'+name+'-'+crypto.randomUUID();
const passwords={};
try{
 const s=api.coinFixture(),hatched=api.coinEpoch-86400000;
 const pet=(id,kind)=>({id,kind,at:hatched,source:'draw',hatchedAt:hatched,grownAt:hatched+3600000,affinity:50,curve:3});
 s.players[1].pets={items:[pet('x-fire','fire'),pet('x-water','water'),pet('x-wood','qing')]};
 s.players[2].pets={items:[pet('y-fire','fire')]};
 for(const p of ['p1','p2'])api.appendPetLedger(s,{playerId:p,delta:5000,kind:'grant',reason:'测试',actor:'owner',at:api.coinEpoch,requestId:'seed-'+p});
 await api.save(s,'fictitious-xunling',api.emptyState());
 for(const id of ['owner','member1','member2','member3']){
  passwords[id]=secret(id);const c=api.makePassword(passwords[id]);
  await db.db.prepare('INSERT INTO password_credentials(id,username,salt,hash,created) VALUES(?,?,?,?,?)').bind(id,'fictional_'+id,c.salt,c.hash,Date.now()).run();
 }

 // 一、默认关闭：没设名单，谁都进不来，连起始信息也不给
 assert.equal(await api.xunlingApi(new Request(origin+'/api/club'),env),undefined,'别的地址不归这里管');
 for(const r of [await call('GET','bootstrap'),await login('fictional_member1',passwords.member1)]){
  assert.equal(r.status,503);assert.equal(r.body.code,'unavailable');assert.match(r.body.message,/还没开放/);
 }
 assert.equal(await db.db.prepare('SELECT COUNT(*) AS n FROM xunling_sessions').first().then(r=>r.n),0);

 // 二、打开给两个人，其中一个只能看
 Object.assign(env,{XUNLING_USERS:'fictional_member1, fictional_member2',XUNLING_WRITERS:'fictional_member1',XUNLING_ORIGINS:game});
 const boot=await ok('GET','bootstrap');
 assert.equal(boot.passwordLogin,true);assert.equal(boot.fake,false);
 let r=await login('fictional_member1','wrong-password');assert.equal(r.status,401);assert.match(r.body.message,/账号或密码不正确/);
 r=await login('nobody_here','wrong-password');assert.equal(r.status,401);assert.match(r.body.message,/账号或密码不正确/,'不透露账号是否存在');
 r=await login('fictional_member3',passwords.member3);assert.equal(r.status,403,'密码对但不在名单上');assert.match(r.body.message,/还没开通/);
 r=await call('POST','fake/login',{body:{apiVersion:1,identity:'owner'}});assert.equal(r.status,401,'没有登录凭据就到不了任何入口');
 const one=await ok('POST','login',{body:{apiVersion:1,username:'FICTIONAL_member1',password:passwords.member1}});
 assert.match(one.session.sessionId,/^[A-Za-z0-9_-]{43}$/);assert.equal(one.username,'fictional_member1');assert.ok(one.resumeUntil>Date.now()+13*86400000);
 r=await call('POST','fake/login',{token:one.session.sessionId,body:{apiVersion:1,identity:'owner'}});
 assert.equal(r.status,404,'接真库时任选身份的假登录不存在');
 const stored=await db.db.prepare('SELECT id,kind,credential FROM xunling_sessions WHERE account_id=?').bind('member1').all();
 assert.equal(stored.results.length,2);assert.ok(stored.results.every(x=>x.id!==one.session.sessionId&&x.id!==one.resume),'库里只存摘要');

 // 三、读的是同一份：灵宠、灵兽币
 let me=await ok('GET','me',{token:one.session.sessionId});
 assert.deepEqual(pets(me).map(p=>p.id).sort(),['x-fire','x-water','x-wood']);
 assert.equal((await ok('GET','wallet?currency=pet',{token:one.session.sessionId})).balance,api.petCoinBalance(await api.load(),'p1'));
 const archive=await ok('GET','archive',{token:one.session.sessionId});
 assert.equal(archive.records.length,0,'没有合成演示战报');

 // 四、《寻灵》改，网页版看到；网页版改，《寻灵》看到
 let receipt=await ok('POST','commands',{token:one.session.sessionId,body:{apiVersion:1,requestId:crypto.randomUUID(),expectedRevision:me.revision,intent:{type:'petRename',petId:'x-fire',name:'寻灵取名'}}});
 assert.equal(receipt.status,'applied',JSON.stringify(receipt.error));
 assert.equal((await api.load()).players[1].pets.items.find(p=>p.id==='x-fire').name,'寻灵取名');
 const before=receipt.revision;
 const web=await api.clubWrite({userId:'member1',method:'password',username:'fictional_member1',displayName:'Fictional',email:''},{action:'petRename',payload:{petId:'x-water',name:'网页取名'},requestId:crypto.randomUUID()},origin+'/api/club');
 assert.equal(web.status,200,await web.clone().text());
 me=await ok('GET','me?knownRevision='+before,{token:one.session.sessionId});
 assert.equal(me.status,'snapshot');assert.ok(me.revision>before);assert.equal(pets(me).find(p=>p.id==='x-water').name,'网页取名');
 const others=await ok('GET','me?knownRevision='+me.revision,{token:one.session.sessionId});
 assert.equal(others.status,'unchanged');

 // 五、只能看的人改不了；跨站只认名单上的网址
 const two=await ok('POST','login',{body:{apiVersion:1,username:'fictional_member2',password:passwords.member2}});
 const seen=await ok('GET','me',{token:two.session.sessionId});
 r=await call('POST','commands',{token:two.session.sessionId,body:{apiVersion:1,requestId:crypto.randomUUID(),expectedRevision:seen.revision,intent:{type:'petRename',petId:'y-fire',name:'不该存上'}}});
 assert.equal(r.status,403);assert.match(r.body.message,/只能看/);
 assert.equal((await api.load()).players[2].pets.items[0].name,undefined);
 r=await call('GET','me',{token:two.session.sessionId,headers:{origin:game}});assert.equal(r.headers.get('access-control-allow-origin'),game);
 r=await call('GET','me',{token:two.session.sessionId,headers:{origin:'https://elsewhere.example'}});assert.equal(r.headers.get('access-control-allow-origin'),null);
 r=await call('OPTIONS','me',{headers:{origin:game}});assert.equal(r.status,204);

 // 六、续期：不用再输密码；旧的续期凭据用一次就作废
 const renewed=await ok('POST','resume',{body:{apiVersion:1,resume:two.resume}});
 assert.notEqual(renewed.resume,two.resume);assert.equal(renewed.resumeUntil,two.resumeUntil,'到期时间仍从输入密码那次算起');
 r=await call('POST','resume',{body:{apiVersion:1,resume:two.resume}});assert.equal(r.status,401);
 r=await call('GET','me',{token:two.session.sessionId});assert.equal(r.status,401,'续期后旧会话作废');
 await ok('GET','me',{token:renewed.session.sessionId});

 // 七、退出：这一次登录的会话和续期凭据一起作废，网页版不受影响
 await ok('POST','logout',{token:renewed.session.sessionId});
 r=await call('GET','me',{token:renewed.session.sessionId});assert.equal(r.status,401);
 r=await call('POST','resume',{body:{apiVersion:1,resume:renewed.resume}});assert.equal(r.status,401);

 // 八、改了密码（重设或本人修改都一样），《寻灵》里的登录立刻失效
 const fresh=api.makePassword(secret('member1-new'));
 await db.db.prepare('UPDATE password_credentials SET salt=?,hash=? WHERE id=?').bind(fresh.salt,fresh.hash,'member1').run();
 r=await call('GET','me',{token:one.session.sessionId});assert.equal(r.status,401);
 r=await call('POST','resume',{body:{apiVersion:1,resume:one.resume}});assert.equal(r.status,401);
 r=await login('fictional_member1',passwords.member1);assert.equal(r.status,401,'旧密码进不来');

 // 九、停用的账号进不来，已有的登录也失效
 const three=await ok('POST','login',{body:{apiVersion:1,username:'fictional_member2',password:passwords.member2}});
 const state=await api.load(),previous=structuredClone(state);state.players[2].enabled=false;
 await api.save(state,'fictitious-disable',previous);
 r=await call('GET','me',{token:three.session.sessionId});assert.equal(r.status,401);
 r=await login('fictional_member2',passwords.member2);assert.equal(r.status,403);

 // 十、试登次数和网页版共用：同一网络、同一账号连错八次后先停一停
 Object.assign(env,{XUNLING_USERS:'fictional_member1 fictional_owner'});
 for(let i=0;i<8;i++)assert.equal((await login('fictional_owner','wrong-'+i)).status,401);
 r=await login('fictional_owner',passwords.owner);assert.equal(r.status,429);assert.equal(r.body.code,'rate_limited');

 // 十一、关掉名单，立刻谁都进不来
 Object.assign(env,{XUNLING_USERS:''});
 r=await call('GET','me',{token:one.session.sessionId});assert.equal(r.status,503);
 console.log('《寻灵》入口：默认关闭、真实账号登录、名单与只读、两边互通、凭据失效与续期全部通过');
}finally{db.close()}
