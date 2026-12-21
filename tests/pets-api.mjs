// Real handlers and transactional SQLite with fictional accounts only; no live requests.
import assert from 'node:assert/strict';
import {AsyncLocalStorage} from 'node:async_hooks';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sqliteD1} from './helpers/sqlite-d1.mjs';
import {seedAccountNoticeFixture} from './helpers/account-notice.mjs';

mkdirSync('.test-output',{recursive:true});
const fixture=globalThis.__petsApi={env:{},identity:new AsyncLocalStorage()};
await build({stdin:{contents:`export {GET,POST} from './app/api/club/route';export {clubPartsRequest,mergeClubParts} from './lib/client/club-parts';export {battleRulesVersion,shanhaiWaterSince,petStats,petDefense,fight,rewardShare} from './lib/domain/pet-battle-rules';export {winnerHp} from './lib/domain/pet-battle';export {affinityFor,petKinds} from './lib/domain/pet-catalog';export {load,save} from './lib/store';export {emptyState} from './lib/domain/types';export {treasureBalance,treasureGrant} from './lib/domain/treasure-shop';export {coinEpoch,coinFixture} from './tests/helpers/automatic-coins-fixture';`,resolveDir:process.cwd(),loader:'ts'},outfile:'.test-output/pets-api.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'isolated-pets',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'pets'}));
 b.onResolve({filter:/(?:^|\/)auth$/},()=>({path:'auth',namespace:'pets'}));
 b.onLoad({filter:/.*/,namespace:'pets'},a=>({loader:'js',contents:a.path==='env'?'export const env=globalThis.__petsApi.env;':'export const getAppUser=async()=>globalThis.__petsApi.identity.getStore()??null;export const passwordEnabled=async()=>true;'}));
}}]});
const db=sqliteD1();fixture.env.DB=db.db;
const api=await import(pathToFileURL(resolve('.test-output/pets-api.mjs')).href);
const originalNow=Date.now;Date.now=()=>api.coinEpoch;
const identity=id=>({userId:id,method:'password',displayName:'Fictional '+id});
const origin='https://club.example';
const get=async(id,headers={})=>fixture.identity.run(identity(id),()=>api.GET(new Request(origin+'/api/club',{headers})));
const post=async(id,action,payload,requestId=crypto.randomUUID(),revision)=>{
 revision??=(await api.load()).revision;
 return fixture.identity.run(identity(id),()=>api.POST(new Request(origin+'/api/club',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({action,payload,requestId,revision,actor:id})})));
};
try{
 const s=api.coinFixture();
 api.treasureGrant(s,s.accounts[0],{currency:'pet',playerId:'p1',amount:600,reason:'Fictional grant',requestId:crypto.randomUUID()},api.coinEpoch);
 await seedAccountNoticeFixture(s);await api.save(s,'fictional-seed',api.emptyState());
 // Claiming takes its replay key from the write envelope and does not need the latest revision.
 const requestId=crypto.randomUUID(),stale=(await api.load()).revision-1;
 let r=await post('member1','petClaim',{},requestId,stale);assert.equal(r.status,200,await r.clone().text());
 r=await post('member1','petClaim',{},requestId);assert.equal(r.status,200,'a resent claim returns the same egg');
 let stored=await api.load(),p=stored.players.find(x=>x.id==='p1');
 assert.equal(p.pets.items.length,1);assert.ok(['qing','fire','water','mink','pangolin'].includes(p.pets.items[0].kind));assert.equal(p.pets.nest,p.pets.items[0].id);
 r=await post('member1','petClaim',{});assert.notEqual(r.status,200,'one free egg each');
 const egg=p.pets.items[0].id;
 r=await post('member1','petWarm',{petId:egg},crypto.randomUUID(),stale);assert.equal(r.status,200,await r.clone().text());
 r=await post('member1','petWarm',{petId:egg});assert.notEqual(r.status,200,'once a day');
 r=await post('member1','petHatch',{petId:egg});assert.notEqual(r.status,200,'not hatched before six games');
 r=await post('member1','petCare',{petId:egg,tap:3});assert.notEqual(r.status,200,'an egg takes no care');
 // Gifts are owner-only and land in the ring while the nest is busy.
 r=await post('member1','petGift',{playerId:'p1',kind:'duck'});assert.equal(r.status,403);
 const duckKey=crypto.randomUUID();
 r=await post('owner','petGift',{playerId:'p1',kind:'duck'},duckKey);assert.equal(r.status,200,await r.clone().text());
 r=await post('owner','petGift',{playerId:'p1',kind:'duck'},duckKey);assert.equal(r.status,200,'同一请求重放');
 // 化形丹: charged once for a resent request, refused on a changed price.
 const pill=crypto.randomUUID();
 r=await post('member1','petPillBuy',{expectedPrice:50},pill,stale);assert.equal(r.status,200,await r.clone().text());
 r=await post('member1','petPillBuy',{expectedPrice:50},pill);assert.equal(r.status,200);
 r=await post('member1','petPillBuy',{expectedPrice:45});assert.equal(r.status,409);
 // 宝阁灵蛋 at an old price is refused; the owner takes back the free egg.
 r=await post('member1','petEggBuy',{expectedPrice:300});assert.equal(r.status,409,'the old 300 is refused');
 stored=await api.load();p=stored.players.find(x=>x.id==='p1');
 assert.equal(p.pets.pills,1);assert.equal(api.treasureBalance(stored,'p1','pet'),550);assert.equal(p.pets.items.length,2);
 // The member's own view has everything; others see no records; the owner sees which gift pets are left.
 const mine=(await (await get('member1')).json()).treasureShop.pets;
 assert.equal(mine.items.length,0);assert.equal(mine.eggs.length,2,"灵蛋只放仓库（2026-12-13）");assert.equal(mine.eggs[0].hatch,0.5);assert.equal(mine.warmedToday,true);assert.equal(mine.canClaim,false);assert.equal(mine.pills,1);
 const other=await (await get('member2')).json(),seen=other.players.find(x=>x.id==='p1');
 assert.equal(Object.hasOwn(seen,'pets'),false);assert.equal(Object.hasOwn(seen,'carriedPet'),false,'nothing carried yet');assert.equal(Object.hasOwn(seen,'giftablePets'),false);
 assert.equal(other.treasureShop.pets.canClaim,true);
 const owner=(await (await get('owner')).json()).players.find(x=>x.id==='p1');
 assert.deepEqual(owner.giftablePets,[...api.petKinds],'the owner may give any pet (2026-12-21)');
 assert.deepEqual(owner.revocablePets.map(x=>x.source).sort(),['draw','gift'],'every unhatched egg can be taken back');
 // 宗门赏赐 of 催灵火 goes through the real database (no shop order, which must name a real product).
 const pack=crypto.randomUUID();
 r=await post('owner','treasureGiftPack',{title:'孵蛋',playerIds:['p1'],petItem:'quicken',quantity:2},pack);assert.equal(r.status,200,await r.clone().text());
 r=await post('owner','treasureGiftPack',{title:'孵蛋',playerIds:['p1'],petItem:'quicken',quantity:2},pack);assert.equal(r.status,200);
 const gifted=(await (await get('member1')).json());
 assert.equal(gifted.treasureShop.pets.quicken.held,2,'given once');assert.ok(gifted.me.giftNotices.some(n=>n.item==='催灵火 × 2'));
 // 宝阁灵蛋: charged once for a resent request; the owner takes it back and the coins return.
 r=await post('owner','treasureGrant',{currency:'pet',playerId:'p1',amount:500,reason:'测试'});assert.equal(r.status,200,await r.clone().text());
 const egg2=crypto.randomUUID();
 r=await post('member1','petEggBuy',{expectedPrice:50},egg2);assert.equal(r.status,200,await r.clone().text());
 r=await post('member1','petEggBuy',{expectedPrice:50},egg2);assert.equal(r.status,200);
 stored=await api.load();p=stored.players.find(x=>x.id==='p1');
 const bought=p.pets.items.find(x=>x.source==='shop');
 assert.equal(p.pets.items.length,3);assert.equal(api.treasureBalance(stored,'p1','pet'),1000);assert.equal(bought.requestId,egg2,'the envelope key is the purchase key');
 r=await post('member1','petGiftRevoke',{playerId:'p1',petId:bought.id});assert.equal(r.status,403);
 r=await post('owner','petGiftRevoke',{playerId:'p1',petId:bought.id});assert.equal(r.status,200,await r.clone().text());
 stored=await api.load();assert.equal(api.treasureBalance(stored,'p1','pet'),1050);assert.equal(stored.players.find(x=>x.id==='p1').pets.items.length,2);
 // 初灵蛋停售：旧客户端的购买请求不收费、不加库存；普通球友不能赠送（宗主可以送，见单元测试）。
 assert.ok(!('pokeEgg' in mine));
 const beforeRetired=await api.load();
 for(const kind of ['fairy','psyduck','arceus','pikachu']){
  r=await post('member1','petGift',{playerId:'p1',kind});assert.equal(r.status,403);
 }
 r=await post('member1','petEggBuy',{egg:'poke',expectedPrice:100});assert.equal(r.status,400,await r.clone().text());
 const afterRetired=await api.load();
 assert.equal(api.treasureBalance(afterRetired,'p1','pet'),api.treasureBalance(beforeRetired,'p1','pet'));
 assert.deepEqual(afterRetired.players.find(x=>x.id==='p1').pets.items,beforeRetired.players.find(x=>x.id==='p1').pets.items);
 for(const kind of ['feiyue']){
  r=await post('member1','petGift',{playerId:'p1',kind});assert.equal(r.status,403);
  const key=crypto.randomUUID();r=await post('owner','petGift',{playerId:'p1',kind},key);assert.equal(r.status,200,await r.clone().text());
  r=await post('owner','petGift',{playerId:'p1',kind},key);assert.equal(r.status,200,'重发同一请求不重复赠蛋');
  const saved=await api.load(),pets=saved.players.find(x=>x.id==='p1').pets;
  assert.equal(pets.items.filter(x=>x.kind===kind).length,1);assert.equal(pets.items.find(x=>x.kind===kind).source,'gift');
  assert.equal(api.treasureBalance(saved,'p1','pet'),1050);
 }
 // 百级与实际防御经过真实接口和 SQLite 持久化；请求不能覆盖开战属性。
 stored=await api.load();
 const playerPet=(id,level)=>{
  const p=stored.players.find(x=>x.id===id),pet={id:'defense-'+id,kind:'fire',at:api.coinEpoch-86400000,source:'draw',hatchedAt:api.coinEpoch-86400000,grownAt:api.coinEpoch-3600000,affinity:api.affinityFor(level,'fire'),curve:3};
  p.pets??={items:[]};p.pets.items.push(pet);p.pets.carry=[{petId:pet.id,at:api.coinEpoch-3600000}];return pet;
 };
 const own=playerPet('p0',60),regular=playerPet('p1',99);
 await api.save(stored,'fictional-defense-fixture',await api.load());
 const ownerView=(await (await get('owner')).json()).treasureShop.pets.items.find(x=>x.id===own.id);
 const memberView=(await (await get('member1')).json()).treasureShop.pets.items.find(x=>x.id===regular.id);
 assert.equal(ownerView.level,60);assert.equal(ownerView.stats.def,api.petStats('fire','adult',60,undefined,ownerView.nature).def,'the panel shows the plain defense, with its 性格');
 assert.equal(ownerView.stats.atk,api.petStats('fire','adult',60,undefined,ownerView.nature).atk);
 assert.equal(memberView.level,99);assert.equal(memberView.nextAffinity,undefined);assert.equal(memberView.stats.def,api.petStats('fire','adult',99,undefined,memberView.nature).def);
 const battlePayload={targetId:'p0',petId:regular.id};
 r=await post('member1','petBattle',{...battlePayload,defense:10000});assert.equal(r.status,400);
 r=await post('member1','petBattle',battlePayload);assert.equal(r.status,200,await r.clone().text());
 const afterBattle=await api.load(),savedBattle=afterBattle.players.find(x=>x.id==='p1').pets.battles[0];
 assert.equal(savedBattle.v,api.battleRulesVersion);assert.equal(savedBattle.attacker.defense,api.petDefense('fire','adult',99));assert.equal(savedBattle.defender.defense,api.petDefense('fire','adult',60),'the 宗主 defending: no doubling (2026-12-11)');
 const replay=api.fight(savedBattle.attacker,savedBattle.defender,savedBattle.seed,savedBattle.v,{field:savedBattle.field});assert.equal(replay.winner,savedBattle.winner);
// v19: a win over a lower level brings less back (Lv.99 over Lv.60: nothing)
const sides=[savedBattle.attacker,savedBattle.defender],share=api.rewardShare(sides[replay.winner],sides[1-replay.winner],savedBattle.v);
const kept=replay.hp.map((h,i)=>i===replay.winner?api.winnerHp(i,[savedBattle.attacker.hp,savedBattle.defender.hp][i],h,[savedBattle.attacker.max,savedBattle.defender.max][i],share):h);
 assert.deepEqual(kept,[afterBattle.players.find(x=>x.id==='p1').pets.items.find(x=>x.id===regular.id).fight.hp,afterBattle.players.find(x=>x.id==='p0').pets.items.find(x=>x.id===own.id).fight.hp]);
 // 旧满级修复走维护事务；并发读取只建立一次起点，之后的照顾、喂养和重发只增加新进度。
 stored=await api.load();
 const oldPet={id:'legacy-capped',kind:'fire',at:Date.parse('2026-12-10T23:30:00Z'),source:'shop',hatchedAt:Date.parse('2026-12-10T23:30:00Z'),affinity:1000000,curve:3};
 const food={...oldPet,id:'legacy-food',kind:'phoenix',affinity:0,hatchedAt:undefined}; // another 火 kind's egg: 300 (same kind counts double, other elements cannot be fed, since 2026-12-13)
 stored.players.find(x=>x.id==='p1').pets.items.push(oldPet,food);
 await api.save(stored,'fictional-legacy-fixture',await api.load());
 const reads=await Promise.all([get('member1'),get('owner'),get('member2')]);
 for(const read of reads)assert.equal(read.status,200,await read.clone().text());
 const fixed=(await reads[0].json()).treasureShop.pets.items.find(x=>x.id===oldPet.id);
 assert.equal(fixed.level,20);assert.equal(fixed.affinity,api.affinityFor(20,'fire'));assert.equal(fixed.levelRestored,true);
 stored=await api.load();
 const fixedRecord=stored.players.find(x=>x.id==='p1').pets.items.find(x=>x.id===oldPet.id),baseline=structuredClone(fixedRecord.levelBaseline);
 assert.equal(fixedRecord.affinity,1000000);assert.equal(baseline.offset,1000000-api.affinityFor(20,'fire'));
 assert.deepEqual(stored.players.find(x=>x.id==='p1').pets.battles[0],savedBattle,'历史战报不改写');
 const migrations=stored.audits.filter(x=>x.action==='migratePetLevelBaseline').length;
 r=await post('member1','petFeed',{petId:oldPet.id,foodId:own.id});assert.notEqual(r.status,200);
 r=await post('member1','petCare',{petId:oldPet.id,tap:10});assert.equal(r.status,200,await r.clone().text());
 const current=(await (await get('member1')).json()).treasureShop.pets;
 assert.ok(current.storage.some(x=>x.id===food.id));
 assert.ok(current.items.find(x=>x.id===oldPet.id).foods.includes(food.id),'仓库里的灵蛋直接能喂，不用换进背包（2026-12-13）');
 const feedKey=crypto.randomUUID();
 for(let i=0;i<2;i++){r=await post('member1','petFeed',{petId:oldPet.id,foodId:food.id},feedKey);assert.equal(r.status,200,await r.clone().text())}
 await get('member1');stored=await api.load();
 const progressed=stored.players.find(x=>x.id==='p1').pets.items.find(x=>x.id===oldPet.id);
 assert.equal(progressed.affinity,1000310);assert.deepEqual(progressed.levelBaseline,baseline);
 assert.equal(stored.audits.filter(x=>x.action==='migratePetLevelBaseline').length,migrations);
 assert.ok(!stored.players.find(x=>x.id==='p1').pets.items.some(x=>x.id===food.id));
 const progressView=(await (await get('member1')).json()).treasureShop.pets.items.find(x=>x.id===oldPet.id);
 assert.equal(progressView.level,20);assert.equal(progressView.affinity,api.affinityFor(20,'fire')+310);
 // The cap is enforced by writes for members and owner alike; an explicit owner boost still reaches 100.
 const cap=api.affinityFor(25,'fire'),legacy100=api.affinityFor(100,'fire')+123;
 const pocket=id=>stored.players.find(x=>x.id===id).pets;
 const mature=(id,affinity)=>({id,kind:'fire',source:'draw',at:api.coinEpoch-86400000,hatchedAt:api.coinEpoch-86400000,affinity,curve:3,levelBaseline:{version:1,at:api.coinEpoch,affinity:0,offset:0}});
 const by=(id,k)=>pocket(id).items.find(x=>x.id===k);
 Object.assign(by('p1',regular.id),{affinity:legacy100});
 Object.assign(by('p0',own.id),{affinity:cap-1,fight:undefined,care:undefined});
 const candidate=mature('cap-candidate',cap-1),spare=mature('cap-spare',0);
 Object.assign(by('p1',oldPet.id),candidate);
 pocket('p1').items.push(spare);
 pocket('p1').peaches=5;pocket('p1').fruits=7;
 await api.save(stored,'fictional-cap-boundaries',await api.load());
 const readCap=async id=>(await (await get(id)).json()).treasureShop.pets;
 assert.equal((await readCap('member1')).items.find(x=>x.id===regular.id).level,100);
 r=await post('member1','petOwnerBoost',{playerId:'p1',petId:candidate.id,level:100});assert.equal(r.status,403);
 r=await post('member1','petPeachFeed',{petId:candidate.id,quantity:5});assert.notEqual(r.status,200);
 stored=await api.load();assert.equal(by('p1',candidate.id).affinity,cap-1);assert.equal(pocket('p1').peaches,5);
 r=await post('member1','petPeachFeed',{petId:candidate.id,quantity:1});assert.equal(r.status,200,await r.clone().text());
 r=await post('member1','petFeed',{petId:candidate.id,foodId:spare.id});assert.notEqual(r.status,200);
 r=await post('member1','petCare',{petId:candidate.id,fruit:100,tap:100});assert.equal(r.status,200,await r.clone().text());
 r=await post('owner','petCare',{petId:own.id,tap:100});assert.equal(r.status,200,await r.clone().text());
 stored=await api.load();
 assert.equal(by('p0',own.id).affinity,cap);assert.equal(by('p1',candidate.id).affinity,cap);
 assert.ok(by('p1',spare.id));assert.equal(pocket('p1').fruits,7);assert.equal(pocket('p1').peaches,4);
 assert.equal(by('p1',regular.id).affinity,legacy100);
 const capped=(await readCap('member1')).items.find(x=>x.id===candidate.id);
 assert.deepEqual([capped.level,capped.nextAffinity,capped.foods],[25,undefined,[]]);
 // Wounded/low-health pets may still consume just enough fruit to heal, even at Lv.25.
 by('p1',candidate.id).fight={hp:1,at:api.coinEpoch};
 by('p1',candidate.id).care={day:'2035-01-03',fruit:3};
 await api.save(stored,'fictional-level-cap-healing',await api.load());
 const needed=(await readCap('member1')).items.find(x=>x.id===candidate.id).fruitForHealing;assert.ok(needed>0&&needed<=7);
 r=await post('member1','petCare',{petId:candidate.id,fruit:100});assert.equal(r.status,200,await r.clone().text());
 stored=await api.load();assert.equal(by('p1',candidate.id).affinity,cap);assert.equal(pocket('p1').fruits,7-needed);
 r=await post('owner','petOwnerBoost',{playerId:'p1',petId:candidate.id,level:100});assert.equal(r.status,200,await r.clone().text());
 assert.equal((await readCap('member1')).items.find(x=>x.id===candidate.id).level,100);
 stored=await api.load();assert.equal(by('p1',candidate.id).affinity,api.affinityFor(100,'fire'));
 assert.deepEqual(pocket('p1').battles[0],savedBattle);
 assert.equal(api.fight(savedBattle.attacker,savedBattle.defender,savedBattle.seed,savedBattle.v,{field:savedBattle.field}).winner,savedBattle.winner);
 // Restore separate fixtures so later independent tests do not acquire a new carry target.
 const restore=pocket('p1');
 restore.items=restore.items.filter(x=>x.id!==spare.id);
 Object.assign(by('p1',candidate.id),progressed,{fight:undefined,care:undefined});
 await api.save(stored,'fictional-cap-boundaries-tested',await api.load());
 // 真实写入接口在验证身份后才允许发布，读接口为后续技能与回放提供持久化规则。
 const tune={type:'edit',kind:'baize',skill:'edict',revision:0,rule:{replace:false,power:2.4,power5:3.4}};
 assert.equal((await post('member1','petSkillDesign',tune)).status,403);
 assert.equal((await api.load()).settings.petStudio,undefined);
 r=await post('owner','petSkillDesign',tune);assert.equal(r.status,200,await r.clone().text());
 assert.equal((await api.load()).settings.petStudio.edits['baize/edict'].power5,3.4);
 const tunedView=(await (await get('member1')).json()).treasureShop.pets.battle.learning;
 assert.equal(tunedView.studio.edits['baize/edict'].power,2.4);
 assert.equal((await post('owner','petSkillDesign',tune)).status,409);
 const craft={type:'create',revision:1,active:true,name:'落霞印',element:'火',rule:{replace:true,power:1.55,cool:4,trigger:'hit',status:'burn',turns:2,chance:65}};
 const scrollIds=['scrollMountain','scrollHold','scrollWave','scrollAsh','scrollRift','scrollSand','scrollJade','scrollGoose','scrollBell'];
 for(const skill of scrollIds){
  assert.equal((await post('owner','petSkillDesign',{...tune,kind:'art',skill,revision:1})).status,400);
  assert.equal((await post('owner','petSkillDesign',{...craft,id:skill})).status,400);
 }
 for(const name of ['定山击','揽岳','叠浪印','烬痕','裂霄','流沙阵','漱玉','归雁印','晚钟印']){
  assert.equal((await post('owner','petSkillDesign',{...craft,name})).status,400);
 }
 assert.equal((await api.load()).settings.petStudio.revision,1);
 r=await post('owner','petSkillDesign',craft);assert.equal(r.status,200,await r.clone().text());
 const savedStudio=(await api.load()).settings.petStudio;
 assert.equal(Object.values(savedStudio.arts)[0].name,'落霞印');
 assert.equal(savedStudio.revision,2);
 // 经真实写入与读取路径验证入库、跨账号、重试、满员互换和出战校验。
 const bagView=async()=>(await (await get('member5')).json()).treasureShop.pets;
 stored=await api.load();
 stored.players.find(x=>x.id==='p5').pets={items:Array.from({length:7},(_,i)=>({id:'bag'+i,kind:'tiger',source:'shop',...(i>=5?{storage:'stored'}:{}),...(i===1?{fight:{hp:9,at:Date.now()}}:{}),at:api.coinEpoch-7000,hatchedAt:api.coinEpoch-5000,affinity:i*10})),carry:[{petId:'bag0',at:api.coinEpoch-2000}]};
 await api.save(stored,'fictional-bag',await api.load());
 const bag=await bagView();assert.equal(bag.items.length,6);assert.equal(bag.storage[0].id,'bag6');
 const restored=(await api.load()).players.find(x=>x.id==='p5').pets.items;
 assert.equal(restored.find(x=>x.id==='bag5').storage,undefined,'旧版背包空位已补齐并持久化');
 assert.equal(restored.find(x=>x.id==='bag6').storage,'stored');
 assert.equal(bag.battle.pets.bag6,undefined);
 assert.notEqual((await post('member7','petStorage',{storeId:'bag1',takeId:'bag6'})).status,200);
 for(const payload of [{storeId:'bag1'},{takeId:'bag6'}])assert.notEqual((await post('member5','petStorage',payload)).status,200);
 assert.equal((await bagView()).items.length,6);
 assert.notEqual((await post('member5','petStorage',{storeId:'bag1',takeId:'bag6',playerId:'p7'})).status,200);
 assert.notEqual((await post('member5','petGuards',{petIds:['bag6']})).status,200);
 const swapId=crypto.randomUUID(),swap=()=>post('member5','petStorage',{storeId:'bag1',takeId:'bag6'},swapId);
 const swapped=await swap();assert.equal(swapped.status,200,await swapped.clone().text());
 assert.ok((await (await swap()).json()).duplicate);
 assert.equal((await bagView()).storage[0].id,'bag1');
 const bagAt=Date.now();
 Date.now=()=>bagAt+3600000;
 assert.equal((await bagView()).storage[0].health.hp,9,'仓库里的气血经过一小时仍不变');
 assert.ok((await bagView()).battle.pets.bag6);
 const startRev=(await api.load()).revision;
 const actions=await Promise.all(['bag2','bag3'].map(storeId=>post('member5','petStorage',{storeId,takeId:'bag1'},crypto.randomUUID(),startRev)));
 assert.deepEqual(actions.map(x=>x.status).sort(),[200,409]);
 const updated=await bagView();assert.equal(updated.battle.pets.bag1.hp,9,'换回背包不补算待机期间的回血');
 Date.now=()=>bagAt+7200000;
 const healed=(await bagView()).battle.pets.bag1;assert.equal(healed.hp,healed.max);
 assert.equal(updated.items.length,6);assert.equal(updated.storage.length,1);
 assert.equal(new Set([...updated.items,...updated.storage].map(x=>x.id)).size,7);
 // 跨设备共用，重发同一个请求不会重复扣次。
 const quota=async id=>(await (await get(id)).json()).treasureShop.pets.battle.practice;
 const begin=(key,rev)=>post('member6','petPracticeStart',{},key,rev);
 assert.notEqual((await post('member6','petPracticeStart',{scrolls:true,moves:['scrollWave']})).status,200);
 const at=Date.now(),firstKey=crypto.randomUUID();
 assert.equal((await quota('member6')).left,3);
 assert.notEqual((await post('member6','petPracticeStart',{playerId:'p7',practiceFullAt:0})).status,200);
 const firstPractice=await begin(firstKey);
 assert.equal(firstPractice.status,200,await firstPractice.clone().text());
 assert.equal((await firstPractice.json()).practiceFullAt,at+600000);
 assert.ok((await (await begin(firstKey)).json()).duplicate);
 assert.equal((await quota('member6')).left,2);
 Date.now=()=>at+180000;
 assert.equal((await begin()).status,200);
 const rev=(await api.load()).revision;
 const race=await Promise.all([begin(crypto.randomUUID(),rev),begin(crypto.randomUUID(),rev)]);
 assert.deepEqual(race.map(r=>r.status).sort(),[200,409]);
 assert.equal((await quota('member6')).left,0);
 assert.equal((await quota('member7')).left,3);
 Date.now=()=>at+599999;
 const denied=await begin();assert.equal(denied.status,409);
 assert.match((await denied.json()).error,/练习次数已用完/);
 Date.now=()=>at+600000;
 assert.equal((await quota('member6')).left,1);
 assert.equal((await begin()).status,200);
 assert.equal((await quota('member6')).next,at+1200000);
 // 出征结束后没有新写入：对手用同一张校验码刷新，冷却到点就要看见原来排第一的灵宠归队。
 stored=await api.load();
 const lead=playerPet('p2',80),backup={...lead,id:'backup',kind:'water',affinity:0};
 stored.players.find(x=>x.id==='p2').pets.items.push(backup);
 playerPet('p3',1);
 const challenger=playerPet('p4',30),depart=Date.now();
 await api.save(stored,'fictional-guard-return',await api.load());
 assert.equal((await post('member2','petGuards',{petIds:[lead.id,backup.id]})).status,200);
 const random=Math.random;
 try{Math.random=()=>0.5;r=await post('member2','petBattle',{targetId:'p3',petId:lead.id})}finally{Math.random=random}
 assert.equal(r.status,200,await r.clone().text());
 const opponent=b=>b.treasureShop.pets.battle.opponents.find(o=>o.playerId==='p2');
 const before=await get('member4',{'X-Club-Parts':api.clubPartsRequest(null)}),tag=before.headers.get('ETag');
 const held=api.mergeClubParts(await before.json(),null),waiting=held.data;
 const refresh=()=>get('member4',{'If-None-Match':tag,'X-Club-Parts':api.clubPartsRequest(held)});
 assert.ok(tag);
 // 守家不用喘口气（2026-12-13 宗主）：刚出征回来的马上守家，对手一刷新就看到它排第一
 assert.equal(opponent(waiting).kind,lead.kind);
 assert.deepEqual(opponent(waiting).lineup.map(x=>x.kind),[lead.kind,backup.kind]);
 Date.now=()=>depart+30000;
 assert.equal((await refresh()).status,304,'守家阵容没变，可以复用');
 r=await post('member4','petBattle',{targetId:'p2',petId:challenger.id});
 assert.equal(r.status,200,await r.clone().text());
 const defended=(await api.load()).players.find(x=>x.id==='p2').pets;
 assert.equal(defended.battles[0].defender.petId,lead.id,'下一次挑战实际由归队的灵宠守家');
 assert.deepEqual(defended.guards,[lead.id,backup.id]);
 // 扶持补领走实名请求和事务。两个设备同时点击也只补足一次。
 {
 const storedSupport=await api.load(),supportSeed=structuredClone(storedSupport);
 supportSeed.accounts.find(x=>x.id==='member4').role='admin';
 const apprentice=supportSeed.players.find(x=>x.id==='p7');
 apprentice.pets={items:[{id:'one-only',kind:'fire',source:'draw',at:at-200,hatchedAt:at-100,affinity:5}],claimedAt:at-200};
 await api.save(supportSeed,'support-seed',storedSupport);
 const supportPetView=async id=>(await (await get(id)).json()).treasureShop.pets;
 assert.equal((await supportPetView('member7')).support.need,2);
 const priorBalance=api.treasureBalance(await api.load(),'p7','pet');
 assert.notEqual((await post('member7','petSupportEggs',{egg:'poke',count:5})).status,200);
 const key1=crypto.randomUUID(),key2=crypto.randomUUID(),beforeAid=(await api.load()).revision;
 const claims=await Promise.all([key1,key2].map(key=>post('member7','petSupportEggs',{requestId:crypto.randomUUID()},key,beforeAid)));
 assert.equal(claims.filter(x=>x.status===200).length,1);
 const firstKey=claims[0].status===200?key1:key2;
 assert.equal((await post('member7','petSupportEggs',{},firstKey)).status,200);
 const afterAid=await api.load(),held=afterAid.players.find(x=>x.id==='p7').pets;
 assert.equal(held.items.length,3);assert.equal(held.support.eggs.requestId,firstKey);
 assert.equal(held.items.filter(x=>x.source==='support').length,2);
 assert.equal(api.treasureBalance(afterAid,'p7','pet'),priorBalance);
 assert.equal((await supportPetView('member7')).support.need,0);
 assert.notEqual((await post('member7','petEggSell',{petId:held.items[1].id})).status,200);
 const prize={revision:0,base:[11,21,31],marks:[2,3,4],chance:[10,30,70],daily:9,risk:3,doubleMarks:2,overflow:3,lunaChance:4,lunaPity:25};
 for(const who of ['member7','member4'])assert.equal((await post(who,'petTarnRewards',prize)).status,403);
 assert.equal((await api.load()).settings.tarnRewards,undefined);
 assert.notEqual((await post('owner','petTarnRewards',{...prize,fee:0})).status,200);
 const patch=await post('owner','petTarnRewards',prize);
 assert.equal(patch.status,200,await patch.clone().text());
 assert.deepEqual((await supportPetView('member7')).tarnRewards,{...prize,revision:1});
 assert.equal((await post('owner','petTarnRewards',prize)).status,409);
 assert.equal((await api.load()).audits.filter(x=>x.action==='petTarnRewards').length,1);
 const catalog={revision:0,items:[{id:'peach',price:73,limit:2},{id:'sun',price:240,limit:0}]};
 for(const who of ['member7','member4'])assert.equal((await post(who,'petTarnExchange',catalog)).status,403);
 assert.equal((await api.load()).settings.tarnExchange,undefined);
 assert.equal((await post('owner','petTarnExchange',{...catalog,items:[catalog.items[0],catalog.items[0]]})).status,400);
 const editKey=crypto.randomUUID();
 const update=await post('owner','petTarnExchange',catalog,editKey);
 assert.equal(update.status,200,await update.clone().text());
 assert.equal((await post('owner','petTarnExchange',catalog,editKey)).status,200,'重发同一次改动不重复提交');
 assert.equal((await post('owner','petTarnExchange',catalog)).status,409);
 const audience=await supportPetView('member7');
 assert.deepEqual(audience.tarnExchange,{...catalog,revision:1});
 assert.deepEqual(audience.tarnRewards,{...prize,revision:1},'兑换修改与三境掉落相互独立');
 assert.equal((await api.load()).audits.filter(x=>x.action==='petTarnExchange').length,1);
 const deepPrize={...prize,revision:1,base:[11,21,31,42,45],marks:[2,3,4,3,5],chance:[10,30,70,100,0]};
 for(const who of ['member7','member4'])assert.equal((await post(who,'petTarnRewards',deepPrize)).status,403);
 assert.equal((await post('owner','petTarnRewards',{...deepPrize,marks:[2,3,4]})).status,400);
 const fiveKey=crypto.randomUUID();
 for(let i=0;i<2;i++)assert.equal((await post('owner','petTarnRewards',deepPrize,fiveKey)).status,200);
 assert.equal((await post('owner','petTarnRewards',{...prize,revision:2})).status,409,'不接受三境表覆盖五境表');
 const fiveView=await supportPetView('member7');
 assert.deepEqual(fiveView.tarnRewards,{...deepPrize,revision:2});
 assert.deepEqual(fiveView.tarnExchange,audience.tarnExchange);
 assert.equal((await api.load()).audits.filter(x=>x.action==='petTarnRewards').length,2);
 console.log('PASS 扶持蛋并发补领与宗主落羽潭五境奖励及月羽兑换读写、版本和副宗主权限');
 }
 // The owner profile can offer a gift-only species already held, while other viewers gain no stock information.
 {
 const recipient='p7',gift={playerId:recipient,kind:'feiyue'},byId=id=>async()=> (await (await get(id)).json()).players.find(p=>p.id===recipient);
 const held=s=>s.players.find(p=>p.id===recipient).pets,records=s=>held(s).items.filter(p=>p.kind==='feiyue'),audits=s=>s.audits.filter(a=>a.action==='petGift'&&a.changes?.playerId===recipient&&a.changes?.kind==='feiyue');
 const original=await api.load(),withExisting=structuredClone(original);
 held(withExisting).items.push({id:'hidden-hatched-fox',kind:'feiyue',source:'gift',at:Date.now()-400,hatchedAt:Date.now()-200,affinity:0,hidden:true});
 await api.save(withExisting,'fictional-repeat-gift-profile',original);
 for(const id of ['member2','member4']){
  const viewed=await byId(id)();assert.equal(viewed.giftablePets,undefined);assert.equal(viewed.revocablePets,undefined);assert.equal(viewed.pets,undefined);
 }
 const ownerProfile=byId('owner'),catalog=(await ownerProfile()).giftablePets;
 assert.ok(catalog.includes('feiyue'));assert.ok(catalog.includes('puni'),'宗主什么蛋都能送（2026-12-21）');
 for(const id of ['member7','member4']){const denied=await post(id,'petGift',gift);assert.equal(denied.status,403,await denied.clone().text());}
 for(const kind of ['unknown-kind']){const denied=await post('owner','petGift',{playerId:recipient,kind});assert.equal(denied.status,400,await denied.clone().text());}
 const a=crypto.randomUUID(),revision=(await api.load()).revision;
 const concurrent=await Promise.all(Array.from({length:3},()=>post('owner','petGift',gift,a,revision)));
 for(const res of concurrent)assert.equal(res.status,200,await res.clone().text());
 assert.ok((await Promise.all(concurrent.map(res=>res.json()))).filter(x=>x.duplicate).length>=2);
 let after=await api.load();assert.equal(records(after).length,2);assert.equal(audits(after).length,1);
 const first=records(after).at(-1).id;
 assert.ok((await ownerProfile()).giftablePets.includes('feiyue'),'a present unhatched gift also does not hide its species');
 const b=crypto.randomUUID();
 assert.equal((await post('owner','petGift',gift,b)).status,200,'fresh confirmation sends another identical egg');
 after=await api.load();assert.equal(records(after).length,3);assert.equal(audits(after).length,2);
 const second=records(after).at(-1).id,bank=api.treasureBalance(after,recipient,'pet');
 assert.notEqual(first,second);
 assert.equal((await post('owner','petGiftRevoke',{playerId:recipient,petId:first})).status,200);
 assert.equal((await post('owner','petGift',gift,a)).status,200,'replaying the revoked gift must not recreate it');
 after=await api.load();assert.deepEqual(records(after).map(x=>x.id),['hidden-hatched-fox',second]);assert.equal(audits(after).length,2);
 assert.equal(api.treasureBalance(after,recipient,'pet'),bank,'returning a gifted egg gives no refund');
 const fullSeed=structuredClone(after),h=held(fullSeed),eggs=h.items.filter(x=>!x.hatchedAt).length;
 h.items.push(...Array.from({length:100-eggs},(_,i)=>({id:'space-'+i,kind:'fire',source:'shop',at:Date.now()-40,affinity:0,storage:'stored'})));
 await api.save(fullSeed,'fictional-repeat-gift-capacity',after);
 await ownerProfile();
 const blocked=await post('owner','petGift',gift);assert.notEqual(blocked.status,200);assert.match((await blocked.json()).error,/仓库满了/);
 assert.equal(audits(await api.load()).length,2);
 console.log('PASS 宗主同种灵蛋重复赠送、并发重发、按颗收回、容量及对手隐私');
 }
 const selfView=(await (await get('owner')).json()).players.find(p=>p.id==='p0');
 assert.ok(selfView.protectedOwner&&selfView.giftablePets.includes('feiyue'));
 const selfBefore=(await api.load()).players.find(p=>p.id==='p0').pets?.items?.length??0;
 for(let i=0;i<2;i++){
  const result=await post('owner','petGift',{playerId:'p0',kind:'feiyue'});
  assert.equal(result.status,200,await result.clone().text());
 }
 assert.equal((await api.load()).players.find(p=>p.id==='p0').pets.items.length,selfBefore+2);
 // 生肖灵蛋用真实宝阁入口、原有孵化成长，培养不增加库存，不向其他蛋池或赠送入口开放。
 {
  const prior=await api.load(),fixtureState=structuredClone(prior),id='p7',member='member7';
  delete fixtureState.players[7].pets;
  api.treasureGrant(fixtureState,fixtureState.accounts[0],{currency:'pet',playerId:id,amount:3000,reason:'虚构生肖专项',requestId:crypto.randomUUID()},Date.now());
  await api.save(fixtureState,'fictional-zodiac-purchase',prior);
  const scope=async()=>{const r=await get(member);assert.equal(r.status,200);return (await r.json()).treasureShop.pets};
  const stock=await scope(),odds=stock.zodiacEgg.odds, beforePet=api.treasureBalance(fixtureState,id,'pet'),beforeCoin=api.treasureBalance(fixtureState,id,'coin');
  const expected={lanternmouse:10,qingliox:10,wakingtiger:6,dewrabbit:10,raindragon:6,incensesnake:6,emberhorse:6,cloudsheep:10,thundermonkey:6,dawnrooster:10,nightdog:10,springpig:10};
  assert.equal(stock.zodiacEgg.price,200);assert.deepEqual(Object.fromEntries(odds.map(({kind,chance})=>[kind,Math.round(chance*100)])),expected);
  assert.ok(!JSON.stringify([stock.eggOdds,stock.pokeEgg,stock.kunlunEgg,stock.shanhaiEgg,stock.xiongshuiEgg,stock.beastEgg]).includes('lanternmouse'));
  const giftable=(await (await get('owner')).json()).players.find(p=>p.id===id).giftablePets;assert.ok(Object.keys(expected).every(k=>giftable.includes(k)),'宗主也能送生肖灵宠（2026-12-21）');
  assert.equal((await post(member,'petEggBuy',{egg:'zodiac',expectedPrice:199})).status,409);
  assert.notEqual((await post(member,'petGift',{playerId:id,kind:'lanternmouse'})).status,200,'only the owner gives eggs');
  assert.notEqual((await post(member,'petEggBuy',{egg:'zodiac',expectedPrice:200,kind:'wakingtiger'})).status,200);
  let edge=0;const keys=[],random=Math.random;
  try{
   for(const {kind,chance} of odds){
    Math.random=()=>edge+chance/2;
    const key=crypto.randomUUID();keys.push(key);
    const r=await post(member,'petEggBuy',{egg:'zodiac',expectedPrice:200},key);assert.equal(r.status,200,await r.clone().text());
    assert.equal((await api.load()).players[7].pets.items.at(-1).kind,kind);edge+=chance;
   }
  }finally{Math.random=random}
  assert.equal((await post(member,'petEggBuy',{egg:'zodiac',expectedPrice:200},keys[0])).status,200);
  let state=await api.load(),holding=state.players[7].pets;
  assert.equal(api.treasureBalance(state,id,'pet'),beforePet-2400);
  assert.equal(api.treasureBalance(state,id,'coin'),beforeCoin);
  assert.equal(holding.items.length,12);assert.ok(holding.items.every(x=>x.source==='shop'&&x.price===200));
  const egg=holding.items[0];assert.equal(egg.id,holding.nest);
  const preHatch=structuredClone(state);egg.quickenedAt=Date.now();
  await api.save(state,'fictional-zodiac-hatch',preHatch);
  const hatch=await post(member,'petHatch',{petId:egg.id});assert.equal(hatch.status,200,await hatch.clone().text());
  const cub=(await scope()).items.find(p=>p.id===egg.id);assert.equal(cub.kind,'lanternmouse');assert.equal(cub.stage,'baby');assert.ok(cub.carried&&cub.stats.hp>0);
  state=await api.load();assert.equal(state.players[7].pets.items.length,12);
  await api.save({...prior,revision:state.revision},'fictional-zodiac-cleanup',state);
  console.log('PASS 生肖灵蛋：十二种全走真实购买接口、幂等、仅扣灵兽币、同 ID 孵化、非赠送');
 }
 // Standalone shop egg is available without a raid. Exercise the real purchase, pricing, idempotency, hatch and fight endpoints.
 {
  const prior=await api.load(),fixtureState=structuredClone(prior);
  delete fixtureState.settings.petRaid;delete fixtureState.players[7].pets;
  api.treasureGrant(fixtureState,fixtureState.accounts[0],{currency:'pet',playerId:'p7',amount:4000,reason:'虚构山海蛋专项测试',requestId:crypto.randomUUID()},Date.now());
  await api.save(fixtureState,'fictional-shanhai-purchase',prior);
  const scope=async()=>{const r=await get('member7');assert.equal(r.status,200);return (await r.json()).treasureShop.pets};
  const stock=await scope();assert.equal(stock.kunlunEgg,undefined);assert.equal(stock.shanhaiEgg.price,200);
  const odds=stock.shanhaiEgg.odds,expected={qinglong:9,zhuque:9,zhulong:9,qiongqi:9,taowu:9,taotie:9,xiezhi:9,pixiu:9,dijiang:7,bifang:7,fuzhu:7,feiyue:5,baize:2};
  assert.deepEqual(Object.fromEntries(odds.map(({kind,chance})=>[kind,Math.round(chance*100)])),expected);
  assert.deepEqual(stock.eggOdds.map(o=>o.kind),['qing','fire','water','mink','pangolin','dragon','phoenix','qilin','tiger','turtle','kun']);
  assert.equal((await post('member7','petEggBuy',{egg:'shanhai',expectedPrice:100})).status,409);
  assert.notEqual((await post('member7','petGift',{playerId:'p7',kind:'qinglong'})).status,200,'only the owner gives eggs');
  const before=api.treasureBalance(await api.load(),'p7','pet');
  let edge=0;
  const buyKeys=[],realRandom=Math.random;
  try{
   for(const {kind,chance} of odds){
    Math.random=()=>edge+chance/2;
    const key=crypto.randomUUID();buyKeys.push(key);
    const res=await post('member7','petEggBuy',{egg:'shanhai',expectedPrice:200},key);assert.equal(res.status,200,await res.clone().text());
    assert.equal((await api.load()).players[7].pets.items.at(-1).kind,kind);
    edge+=chance;
   }
  }finally{Math.random=realRandom}
  const replay=await post('member7','petEggBuy',{egg:'shanhai',expectedPrice:200},buyKeys[0]);assert.equal(replay.status,200);
  let state=await api.load();assert.equal(api.treasureBalance(state,'p7','pet'),before-2600);
  assert.equal(state.players[7].pets.items.length,13);
  assert.ok(state.players[7].pets.items.every(p=>p.source==='shop'&&p.price===200));
  const leadEgg=state.players[7].pets.items[0];assert.equal(state.players[7].pets.nest,leadEgg.id);
  const hatchBefore=structuredClone(state);leadEgg.quickenedAt=Date.now();
  await api.save(state,'fictional-shanhai-finished-nest',hatchBefore);
  let r=await post('member7','petHatch',{petId:leadEgg.id});assert.equal(r.status,200,await r.clone().text());
  const hatch=await scope(),owned=hatch.items.find(p=>p.id===leadEgg.id);
  assert.equal(owned.stage,'baby');assert.equal(owned.carried,true);assert.ok(owned.stats.hp>0);
  assert.ok(Number.isFinite(owned.level)&&owned.level>=1);
  // A second fixture member receives a hatched opponent; the new species must work in the formal endpoint, not just in practice.
  state=await api.load();const battleBefore=structuredClone(state),at=Date.now()-1;
  state.players[6].pets={items:[{id:'old-rare',kind:'dragon',at,hatchedAt:at,source:'draw',affinity:0}],carry:[{petId:'old-rare',at}]};
  await api.save(state,'fictional-shanhai-opponent',battleBefore);
  r=await post('member7','petBattle',{targetId:'p6',petId:leadEgg.id});assert.equal(r.status,200,await r.clone().text());
  const log=(await api.load()).players[7].pets.battles[0];
  assert.equal(log.attacker.kind,'qinglong');assert.ok(log.v>=54);
  const trace=api.fight(log.attacker,log.defender,log.seed,log.v,{field:log.field});
  assert.ok(trace.steps.some(x=>x.by===0&&x.hits?.some(h=>h.damage>0)));
  console.log('PASS 山海灵蛋：十三种、200 羽币常驻、不影响旧池、重试只扣一次、孵化和正式出战');
  // 同一虚构玩家拥有两只烛龙，旧秘术资格不串到另一只。
  state=await api.load();const legacyBefore=structuredClone(state);
  const oldPet={id:'old-zl',kind:'zhulong',source:'shop',at,hatchedAt:at,grownAt:at,ascendedAt:at,affinity:api.affinityFor(20,'zhulong'),
   arts:['sanmei'],artOn:'sanmei',skills:{sanmei:3},loadout:['zlHour','zlDay','zlEclipse','sanmei']};
  const fresh={id:'new-zl',kind:'zhulong',source:'shop',at,hatchedAt:at,grownAt:at,affinity:api.affinityFor(10,'zhulong')};
  state.players[7].pets={items:[oldPet,fresh,{id:'water-egg',at,kind:'fuzhu',source:'shop',affinity:0},{id:'fire-egg',at,kind:'zhuque',source:'shop',affinity:0}],potions:{wisdom:20}};
  state.players[6].pets={items:[{...oldPet,id:'fire-zq',kind:'zhuque',arts:[],artOn:undefined,skills:{},loadout:undefined}],carry:[{petId:'fire-zq',at}]};
  await api.save(state,'fictional-zhulong-arts',legacyBefore);
  const arts=async(action,petId,fields,status=200)=>{
   const response=await post('member7',action,{petId,...fields});
   assert.equal(response.status,status,await response.clone().text());
  };
  const views=async()=>(await scope()).battle.learning.pets;
  const beforeSkills=await views();
  for(const skill of scrollIds){
   if(['scrollAsh','scrollSand','scrollGoose','scrollRift'].includes(skill))await arts('petArtLearn','new-zl',{art:skill},400);
   await arts('petArtEquip','new-zl',{art:skill},400);
   await arts('petSkillUp','new-zl',{skill},400);
   await arts('petLoadout','new-zl',{moves:['zlHour','zlDay','zlEclipse',skill]},400);
  }
  assert.deepEqual((await views())['new-zl'],beforeSkills['new-zl']);
  assert.equal(beforeSkills['old-zl'].skills.sanmei,3);assert.ok(beforeSkills['old-zl'].carried.includes('sanmei'));
  for(const [action,fields] of [['petArtLearn',{art:'sanmei'}],['petArtEquip',{art:'sanmei'}],['petSkillUp',{skill:'sanmei'}],['petLoadout',{moves:['sanmei']}],['petFeed',{foodId:'fire-egg'}]]){
   await arts(action,'new-zl',fields,400);
  }
  assert.equal((await scope()).battle.learning.wisdom.held,20);
  await arts('petArtLearn','new-zl',{art:'xuanbing'});
  await arts('petFeed','new-zl',{foodId:'water-egg'});
  await arts('petArtLearn','old-zl',{art:'xuanbing'});
  await arts('petArtEquip','old-zl',{art:'sanmei'});
  await arts('petSkillUp','old-zl',{skill:'sanmei'});
  await arts('petLoadout','old-zl',{moves:['zlNight','zlEclipse','sanmei','xuanbing']});
  const afterSkills=await views();
  assert.equal(afterSkills['old-zl'].skills.sanmei,4);
  assert.deepEqual(afterSkills['old-zl'].carried,['zlNight','zlEclipse','sanmei','xuanbing']);
  assert.deepEqual(afterSkills['new-zl'].arts,['xuanbing']);
  assert.equal((await scope()).battle.learning.wisdom.held,10);
  await arts('petBattle','old-zl',{targetId:'p6'});
  const live=(await api.load()).players[7].pets.battles[0];
  assert.ok(live.v>=api.shanhaiWaterSince);assert.equal(live.attacker.kind,'zhulong');assert.equal(live.defender.kind,'zhuque');
  assert.deepEqual(live.attacker.arts,['sanmei','xuanbing']);assert.equal(live.attacker.skills.sanmei,4);
  assert.equal(api.fight(live.attacker,live.defender,live.seed,live.v,{field:live.field}).winner,live.winner);
  console.log('PASS 正式烛龙同属性喂蛋、秘术学习、旧三昧按只保留、携带和自动斗法回放');
 }
 // 九卷只用原悟道丹和自己的灵宠；实走鉴权、同请求重试、持久化、换招、结算和回放。
 {
  const local=sqliteD1();fixture.env.DB=local.db;
  try{
   const fresh=api.coinFixture(),at=api.coinEpoch-86400000;
   fresh.accounts[6].role='admin';
   const Pet=(id,kind,stage='ascend')=>({id,kind,at,source:'shop',affinity:api.affinityFor(25,kind),hatchedAt:at,
    ...(stage!=='baby'?{grownAt:at}:{}),...(stage==='ascend'?{ascendedAt:at}:{})});
   fresh.players[1].pets={items:[Pet('earth','qilin'),Pet('young','tiger','baby'),Pet('adult','tiger','adult')],potions:{wisdom:28}};
   fresh.players[2].pets={items:[Pet('target','water')],carry:[{petId:'target',at}]};
   await seedAccountNoticeFixture(fresh);await api.save(fresh,'fictional-nine-arts',api.emptyState());
   const call=async(action,fields,status=200,actor='member1',requestId=crypto.randomUUID())=>{
    const r=await post(actor,action,{petId:'earth',...fields},requestId);
    assert.equal(r.status,status,await r.clone().text());
   };
   const learning=async()=>{const r=await get('member1');assert.equal(r.status,200);return (await r.json()).treasureShop.pets.battle.learning};
   const read=async()=>{const s=await api.load();return s.players.find(x=>x.id==='p1').pets};
   for(const actor of ['member2','member6','owner'])await call('petArtLearn',{art:'scrollWave'},400,actor);
   for(const fields of [{art:'scrollWave',petId:'young'},{art:'scrollAsh'},{art:'scrollJade'},{art:'scrollWave',level:5},{art:'scrollWave',cost:0},{art:'scrollFake'}])await call('petArtLearn',fields,400);
   await call('petLoadout',{moves:['scrollWave']},400);
   assert.equal((await read()).potions.wisdom,28);
   const requestId=crypto.randomUUID();
   await call('petArtLearn',{art:'scrollWave'},200,'member1',requestId);
   await call('petArtLearn',{art:'scrollWave'},200,'member1',requestId);
   await call('petArtLearn',{art:'scrollWave'},400);
   assert.equal((await read()).potions.wisdom,25);
   for(const cost of [2,3,4,5]){
    const before=(await read()).potions.wisdom;
    await call('petSkillUp',{skill:'scrollWave'});
    assert.equal((await read()).potions.wisdom,before-cost);
   }
   await call('petSkillUp',{skill:'scrollWave'},400);
   assert.equal((await read()).potions.wisdom,11);
   await call('petArtLearn',{art:'scrollSand'});await call('petArtLearn',{art:'budong'});
   await call('petLoadout',{moves:['budong','scrollSand']},400);
   await call('petLoadout',{moves:['scrollSand','scrollWave','budong']},400);
   await call('petLoadout',{moves:['scrollSand','scrollSand']},400);
   await call('petLoadout',{moves:['jade','bliss','scrollWave','scrollSand']});
   await call('petArtLearn',{petId:'adult',art:'scrollRift'});
   await call('petArtEquip',{petId:'adult',art:'scrollRift'});
   await call('petArtLearn',{petId:'adult',art:'scrollMountain'},400);
   const view=await learning();
   assert.equal(view.wisdom.held,2);assert.equal(view.pets.earth.skills.scrollWave,5);
   assert.deepEqual(view.pets.earth.carried,['jade','bliss','scrollWave','scrollSand']);
   assert.ok(view.pets.adult.carried.includes('scrollRift'));
   await call('petBattle',{targetId:'p2'});
   const live=(await read()).battles[0];
   assert.ok(live.v>=62);assert.deepEqual(live.attacker.arts,['scrollWave','scrollSand']);
   const replay=api.fight(live.attacker,live.defender,live.seed,live.v,{field:live.field});
   assert.equal(replay.winner,live.winner);
   assert.deepEqual((await learning()).pets.earth,view.pets.earth);
   console.log('PASS 九卷：本人权限、丹耗、幂等、五行、库存、御势互斥、重新读取、自动斗法与回放');
  }finally{local.close();fixture.env.DB=db.db}
 }
 // 使用隔离的普通账号和副宗主，所有操作都经正式俱乐部路由和迁移后的 SQLite。
 for(const [type,name,label] of [['starDeer','星穗','星穗灵鹿'],['feifei','朏朏','忘忧朏朏'],['chaoling','潮铃','潮铃水豚'],['darkfox','玄曜','玄曜九尾'],['pearlcat','珠珠','珍珠灵猫'],['crystallion','晶晶','晶甲天狮兽'],['roselion','玫晶','粉晶天狮兽']]){
  const local=sqliteD1();fixture.env.DB=local.db;
  try{
   const fresh=api.coinFixture();fresh.accounts[6].role='admin';
   if(type==='chaoling'||type==='darkfox'||type==='pearlcat'){
    api.treasureGrant(fresh,fresh.accounts[0],{currency:'pet',playerId:'p1',amount:type==='chaoling'?120:420,reason:'Fictional training',requestId:crypto.randomUUID()},api.coinEpoch);
    fresh.players.find(p=>p.id==='p2').pets={items:[{id:'training-partner',kind:'qilin',source:'shop',at:api.coinEpoch,hatchedAt:api.coinEpoch,grownAt:api.coinEpoch,ascendedAt:api.coinEpoch,affinity:api.affinityFor(25,'qilin')}],carry:[{petId:'training-partner',at:api.coinEpoch}]};
   }
   await seedAccountNoticeFixture(fresh);await api.save(fresh,'fictional-gift-'+type,api.emptyState());
   let noon=Date.parse('2035-02-01T11:00:00Z');Date.now=()=>noon;
   const gift=playerId=>({playerId,kind:type}),petsOf=async id=>(await (await get(id)).json()).treasureShop.pets;
   const received=(state,id)=>state.players.find(x=>x.id===id).pets.items.filter(p=>p.kind===type);
   const stock=await petsOf('member1');assert.ok(!stock.giftKinds.length);
   assert.ok(!(await petsOf('member6')).giftKinds.length);assert.equal((await petsOf('owner')).giftKinds.filter(k=>k===type).length,1);
   for(const id of ['member1','member6'])for(const target of ['p1','p0'])assert.equal((await post(id,'petGift',gift(target))).status,403);
   const before=await api.load();
   for(const playerId of ['p0','p1']){
    const key=crypto.randomUUID();
    for(const request of [key,key,crypto.randomUUID()]){
     const response=await post('owner','petGift',gift(playerId),request);
     assert.equal(response.status,200,await response.clone().text());
    }
    const data=await api.load(),items=received(data,playerId);
    assert.equal(items.length,2);assert.notEqual(items[0].id,items[1].id);
    assert.ok(items.every(item=>item.source==='gift'&&!item.hatchedAt&&item.giftedBy==='owner'));
    assert.equal(api.treasureBalance(data,playerId,'pet'),api.treasureBalance(before,playerId,'pet'));
    const profile=(await (await get('owner')).json()).players.find(p=>p.id===playerId);
    assert.equal(profile.giftablePets.filter(k=>k===type).length,1);
   }
   const eggs=received(await api.load(),'p1'),petId=eggs[0].id;
   const warehouse=await petsOf('member1');assert.ok(warehouse.storage.length===2&&warehouse.storage.every(x=>x.kind===type&&x.stage==='egg'));assert.equal(warehouse.items.length,0);
   assert.equal((await petsOf('member1')).nest,petId);
   for(let day=0;day<12;day++){
    const warmed=await post('member1','petWarm',{petId});
    assert.equal(warmed.status,200,await warmed.clone().text());
    if(day===0){
     assert.notEqual((await post('member1','petWarm',{petId})).status,200);
     assert.notEqual((await post('member1','petHatch',{petId})).status,200);
    }
    if(day!==11)noon+=86400000;
   }
   const ready=await petsOf('member1');assert.equal(ready.eggs.find(p=>p.id===petId).canHatch,true);
   const born=await post('member1','petHatch',{petId});assert.equal(born.status,200,await born.clone().text());
   const home=await petsOf('member1'),baby=home.items.find(p=>p.id===petId);
   assert.equal(baby.kind,type);assert.equal(baby.stage,'baby');assert.equal(baby.name,name);
   assert.equal(home.eggs.filter(p=>p.kind===type).length,1);
   assert.equal((await api.load()).audits.filter(x=>x.action==='petGift'&&x.changes.kind===type).length,4);
   if(type==='chaoling'||type==='darkfox'||type==='pearlcat'){
    const act=async(account,action,payload,status=200)=>{
     const response=await post(account,action,payload);
     assert.equal(response.status,status,await response.clone().text());
    };
    const fox=type==='darkfox',cat=type==='pearlcat',skill=fox?'cinderStar':cat?'pearlTwins':'tideShake';
    await act('member1','petCarry',{petId});
    await act('member1','petWisdomBuy',{quantity:4,expectedPrice:30});
    await act('member1','petSkillUp',{petId,skill:cat?'pearlTide':skill},400);
    await act('member6','petOwnerBoost',{playerId:'p1',petId,stage:'adult',level:12},403);
    if(fox||cat){
     await act('member1','petBreak',{petId,expectedPrice:150});
     assert.equal((await petsOf('member1')).items.find(x=>x.id===petId).stage,'adult');
    }
    await act('owner','petOwnerBoost',{playerId:'p1',petId,stage:'adult',level:12});
    if(cat)for(const key of ['pearlWall','pearlCounter'])await act('member1','petSkillUp',{petId,skill:key},400);
    await act('member1','petSkillUp',{petId,skill});
    if(fox)await act('member1','petSkillUp',{petId,skill:'ninefoldMirror'},400);
    await act('member1','petArtLearn',{petId,art:fox?'xuanbing':'sanmei'},400);
    await act('member1','petArtLearn',{petId,art:fox?'sanmei':'xuanbing'});
    if(fox||cat){
     await act('member1','petBreak',{petId,expectedPrice:150});
     assert.equal((await petsOf('member1')).items.find(x=>x.id===petId).stage,'ascend');
    }
    await act('owner','petOwnerBoost',{playerId:'p1',petId,stage:'ascend',level:25});
    const moves=fox?['moonPursuit','cinderStar','ninefoldMirror','sanmei']:cat?['pearlTwins','pearlWall','pearlTide','xuanbing']:['ambush','tideShake','tide','xuanbing'];
    await act('member1','petLoadout',{petId,moves});
    const trained=await petsOf('member1'),learned=trained.battle.learning.pets[petId];
    assert.equal(trained.items.find(x=>x.id===petId).stage,'ascend');
    assert.equal(learned.skills[skill],2);assert.deepEqual(learned.carried,moves);
    await act('member1','petBattle',{targetId:'p2',petId});
    const battle=(await api.load()).players.find(x=>x.id==='p1').pets.battles[0];
    assert.equal(battle.attacker.kind,type);assert.deepEqual(battle.attacker.moves,moves);
    if(fox)assert.ok(battle.v>=60);
    if(cat)assert.ok(battle.v>=66);
    assert.equal(api.fight(battle.attacker,battle.defender,battle.seed,battle.v,{field:battle.field}).winner,battle.winner);
    await act('owner','petGiftRevoke',{playerId:'p1',petId:eggs[1].id});
    assert.equal((await petsOf('member1')).eggs.length,0);
    assert.equal(received(await api.load(),'p1').length,1);
    if(fox||cat){
     noon+=86400000;
     await act('owner','petRaidStart',{endAt:noon+3600000,price:0});
     await act('member1','petRaidHit',{petIds:[petId],expectedPrice:0});
     const raid=(await api.load()).settings.petRaid.live[0];
     assert.equal(raid.team[0].kind,type);assert.ok(raid.bv>=60);
     assert.deepEqual(raid.team[0].moves,moves);
    }
   }
   console.log('PASS '+label+'：副宗主和成员禁赠、宗主自送及他送同种各两颗、请求幂等、十二日捂蛋破壳');
  }finally{fixture.env.DB=db.db;local.close()}
 }
 console.log('PASS pets API: envelope replay key, stale-revision claim, warm, pill and egg purchase, one egg each, owner-only gifts and take-back with refund, no double charge, private records');
}finally{db.close();Date.now=originalNow;delete globalThis.__petsApi}
