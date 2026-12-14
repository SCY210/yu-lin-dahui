import assert from 'node:assert/strict';
import {storyLogsFixture} from './helpers/story-logs.mjs';

const {db,sql,put,progress,credit,request,base,pageSize}=await storyLogsFixture();
const changes=()=>sql.prepare('SELECT total_changes() AS n').get().n;
async function get(query='',userId='p0',status=200){
 const before=changes(),res=await request(userId,query),payload=await res.json();
 assert.equal(changes(),before,'只读请求不能更新存档或奖励');
 assert.equal(res.status,status,JSON.stringify(payload));
 assert.doesNotMatch(JSON.stringify(payload),/private-token|example\.invalid|clues|branch|witness|node|attempt|seed|requestId|actor|playerId|story:|敏感/);
 if(status===200)assert.match(res.headers.get('Cache-Control'),/no-store/);
 else assert.equal('rows' in payload,false);
 return payload;
}
await get('',null,401);
await get('','p1',403);
await get('','p2',403);
for(const query of ['role=admin','limit=999','volume=test','volume=all&volume=all','volume=legacy&cursor=all.1.1','cursor=all.-1.4','cursor=all.3.0','cursor=all.1.9999999999999999999','cursor=all.1.1&cursor=all.1.1'])
 await get(query,'p0',400);
assert.deepEqual(await get(),{accountId:'p0',volume:'all',rows:[],nextCursor:null});
progress('p4',true);progress('p5',false);progress('p8',false,{rev:0});
progress('p9',false,{version:2});put('story:preview:v1:p7',{version:1,rev:4,node:'done'});
put('story:volume:v1:namefall-2:p10',{version:1,rev:6,node:'done'});
assert.deepEqual((await get()).rows,[],'试阅、未正式操作、未知卷、临时访客均不统计');
progress('p2',true,{node:'done',claimed:true});
progress('p2',false,{startedAt:base-1000});
credit('p2',base-2000,8);credit('p2',base,192,'legacy');
progress('p3',false,{rev:36,startedAt:base-2000,finishedAt:base-500});
credit('p3',base+100,200,'namefall-1','p1');
progress('p6',true,{node:'done'});progress('p7',true,{node:'done',claimed:true});
credit('p7',base-200,200,'legacy');
progress('p11',false,{startedAt:base-3000,node:'done',claimed:true});
progress('p12',true,{node:'done',claimed:true});credit('p12',base-4000,8);
const all=await get();
assert.equal(all.rows.length,6);assert.equal(all.nextCursor,null);
const [newest,old]=all.rows;
assert.deepEqual(newest,{name:'道友3',legacy:null,volume:{startedAt:base-2000,finishedAt:base-500,completed:true},
 payments:[{kind:'volume',at:base+100,source:'namefall-1',coins:200}],check:false},'重读时仍展示第一次通关时间，支付时间来自账本而非提交时间');
assert.deepEqual(old,{name:'道友2',legacy:{startedAt:null,finishedAt:null,completed:true},volume:{startedAt:base-1000,finishedAt:null,completed:false},
 payments:[{kind:'old',at:base-2000,source:'legacy',coins:8},{kind:'topUp',at:base,source:'legacy',coins:192}],check:false});
assert.equal(all.rows.find(r=>r.name==='道友11').check,true);
assert.deepEqual(all.rows.find(r=>r.name==='道友7').payments,[{kind:'volume',at:base-200,source:'legacy',coins:200}]);
assert.equal(all.rows.find(r=>r.name.endsWith('球友甲')).payments.length,0);
const legacy=await get('volume=legacy'),formal=await get('volume=namefall-1');
assert.equal(legacy.rows.length,4);assert.ok(legacy.rows.every(r=>r.legacy&&!r.volume));
assert.equal(formal.rows.length,3);assert.ok(formal.rows.every(r=>r.volume&&!r.legacy));
assert.deepEqual(formal.rows.find(r=>r.name===old.name).payments,old.payments,'按卷只筛参与，实际共享的回执不重复结算');
for(let i=13;i<=39;i++)progress('p'+i,false,{startedAt:base+500});
let query='';
db.injectFailure(q=>{query=q;return false});
const initial=await get();
db.injectFailure(null);
assert.equal(initial.rows.length,pageSize);
assert.match(initial.nextCursor,/^all\.\d+\.\d+$/);
const plan=sql.prepare('EXPLAIN QUERY PLAN '+query).all('p0','legacy',base+2000,1,pageSize+1).map(r=>r.detail).join('\n');
assert.match(plan,/SEARCH s USING INDEX .* \(id>\? AND id<\?\)/);
assert.match(plan,/treasure_ledger_player/);
assert.match(plan,/commits_key_unique/);
progress('p40',false,{startedAt:base+1000}); // 两次翻页之间新增的记录不挤掉旧行
const names=[];let page=initial;
for(;;){
 names.push(...page.rows.map(r=>r.name));
 if(!page.nextCursor)break;
 page=await get('cursor='+page.nextCursor);assert.ok(page.rows.length<=pageSize);
 assert.ok(names.length<42,'游标必须前进');
}
assert.equal(names.length,33);assert.equal(new Set(names).size,33);
assert.ok(!names.includes('道友40'));assert.equal((await get()).rows[0].name,'道友40');
// 同一球友两账号伪重复回执或只有提交没有到账，不扩大参与人数、不重复累计。
sql.prepare("INSERT INTO treasureLedger (id,player_id,actor,request_id,payload) SELECT 'duplicate',player_id,'p1',request_id,payload FROM treasureLedger WHERE request_id='story:first-match:reward:v1:p12'").run();
sql.prepare("INSERT INTO commits (key,at) VALUES ('story:volume:reward:v1:namefall-1:p6',?)").run(base);
const flagged=await get('volume=legacy');
assert.equal(flagged.rows.length,4);
for(const line of flagged.rows.filter(r=>r.name==='道友12'||r.name.endsWith('球友甲'))){
 assert.equal(line.check,true);assert.equal(line.payments.length,0);
}
sql.prepare("UPDATE settings SET payload=json_set(payload,'$.ownerAccountId','p1') WHERE id='club'").run();
await get('cursor='+initial.nextCursor,'p0',403);
assert.equal((await get('','p1')).accountId,'p1');
sql.prepare("UPDATE players SET payload=json_set(payload,'$.enabled',json('false')) WHERE id='p1'").run();
await get('','p1',403);
db.close();
console.log('PASS 剧情参与记录：只读、宗主权限、隐私、空态/筛选、旧奖/补差/结卷、重读、同时间分页与索引');
