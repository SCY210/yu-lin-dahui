import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {emptyState} from '../lib/domain/types';
import {petCatalog,affinityFor} from '../lib/domain/pet-catalog';
import {petDefenseFactor,petDefenseOf} from '../lib/domain/pet-defense';
import {battleRulesVersion,fight,levelFactor,petDefense,petMaxHp,petStats} from '../lib/domain/pet-battle-rules';
import {petBattle,petBattleInput,winnerHp} from '../lib/domain/pet-battle';
import {petView} from '../lib/domain/pets';

const now=Date.parse('2026-12-11T12:00:00Z');
function fixture(){
 const s=emptyState();s.settings.ownerAccountId='owner';
 for(const [id,role] of [['owner','member'],['deputy','admin'],['tester','member'],['member','member']] as const){
  s.accounts.push({id,email:'',playerId:id,role,...(id==='tester'?{simulationTester:true}:{})});
  s.players.push({id,name:id,ownerId:id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:'',pets:{items:[{id:id+'-pet',kind:'fire',source:'draw',at:now-86400000,hatchedAt:now-86400000,grownAt:now-1000,affinity:affinityFor(30,'fire'),curve:3}],carry:[{petId:id+'-pet',at:now-1000}]}});
 }
 return s;
}

test('宗主及副宗主所有种类、阶段的防御只在守家时翻倍；出征和约战按原值；普通道友与长老不加成，身份取自存储',()=>{
 const s=fixture();
 for(const {id:kind} of petCatalog)for(const stage of ['baby','adult','ascend'] as const)for(const level of [1,20,100]){
  const normal=petDefense(kind,stage,level);
  for(const id of ['owner','deputy']){assert.equal(petDefenseOf(s,id,kind,stage,level,true),normal*2);assert.equal(petDefenseOf(s,id,kind,stage,level,false),normal)}
  for(const id of ['tester','member','missing'])for(const home of [true,false])assert.equal(petDefenseOf(s,id,kind,stage,level,home),normal);
 }
 assert.equal(petDefenseFactor(s,'owner'),2,'宗主按已保存的宗主账号识别，不依赖昵称或角色规范化');
 s.accounts.find(a=>a.id==='deputy')!.role='member';assert.equal(petDefenseFactor(s,'deputy'),1);
 s.accounts.find(a=>a.id==='member')!.role='admin';assert.equal(petDefenseFactor(s,'member'),2);
});

test('属性面板按原值；开战快照里只有守家的一方翻倍，换身份后旧战报不变，客户端不能指定防御',()=>{
 const s=fixture(),owner=s.accounts[0],deputy=s.accounts[1];
 // the panel counts the pet's 性格 (v18), the same for everyone
 const view=petView(s,owner,[],now),pet=view.items[0],normal=petStats('fire','adult',30,undefined,pet.nature);
 assert.equal(pet.stats!.def,normal.def);
 assert.equal(pet.stats!.atk,normal.atk);assert.equal(pet.stats!.hp,normal.hp);
 assert.equal(pet.nextStats!.def,petStats('fire','ascend',30,undefined,pet.nature).def);
 assert.ok(!Object.keys(pet).some(k=>/factor|multiplier|role|bonus/i.test(k)));
 const input={targetId:deputy.playerId,petId:pet.id,requestId:crypto.randomUUID()};
 assert.equal(petBattleInput.safeParse({...input,defense:10000}).success,false);
 const log=petBattle(s,owner,input,now,()=>0.5);
 assert.equal(log.v,18);assert.equal(battleRulesVersion,18);
 assert.equal(log.attacker.defense,petDefense('fire','adult',30),'宗主出征不加成');assert.equal(log.defender.defense,petDefense('fire','adult',30)*2,'副宗主守家翻倍');
 const result=fight(log.attacker,log.defender,log.seed,log.v);
 assert.equal(result.winner,log.winner);assert.equal(result.knockout,log.knockout);
 const r=result;assert.deepEqual(r.hp.map((h:number,i:number)=>i===r.winner?winnerHp(i as 0|1,[log.attacker.hp,log.defender.hp][i],h,[log.attacker.max,log.defender.max][i]):h),[s.players[0].pets!.items[0].fight!.hp,s.players[1].pets!.items[0].fight!.hp]);
 s.settings.ownerAccountId='tester';deputy.role='member';
 assert.equal(petDefenseFactor(s,'owner'),1);assert.equal(petDefenseFactor(s,'deputy'),1);
 assert.deepEqual(fight(log.attacker,log.defender,log.seed,log.v),result);
 // 即使调用方传来的账号角色被伪造，防御仍按真实账号记录计算。
 const forged={...s.accounts[3],role:'admin' as const};
 const next=petBattle(s,forged,{targetId:'tester',petId:'member-pet',requestId:crypto.randomUUID()},now,()=>0.2);
 assert.equal(next.attacker.defense,petDefense('fire','adult',30));
});

test('实际防御参与伤害计算，未改变攻击与气血，非法快照安全回退',()=>{
 const max=petMaxHp('fire','baby',1),a={kind:'fire' as const,stage:'baby' as const,level:1,max,hp:max},base=petDefense('fire','baby',1);
 let reduced=0;
 for(let seed=1;seed<=20;seed++){
  const damage=(defense:number|undefined)=>fight(a,{...a,defense},seed).steps.find(s=>s.by===0&&s.hits)?.hits?.[0].damage??0;
  const normal=damage(base),strong=damage(base*2);assert.ok(strong<=normal);if(strong<normal)reduced++;
 }
 assert.ok(reduced>0);
 assert.deepEqual(fight(a,{...a,defense:Infinity},42),fight(a,a,42));
});

test('v2、v3、v4、v5 完整回放与改动前的结果摘要一致，旧战报继续使用 Lv.20 属性上限',()=>{
 const a={kind:'arceus' as const,stage:'ascend' as const,level:70,hp:180,max:180},b={kind:'duck' as const,stage:'ascend' as const,level:36,hp:175,max:175};
 // v2–v4 摘要取自改动前的 2f595c1，v5 取自 0b430ee，覆盖所有战斗步骤和最终胜负。
 const goldens={2:'09eece10c98c4641b117767d76f375f8f2e4341269e47841a4cba060ad3aa941',3:'d56723c9dd219b0fe4be367aaae5ce41b853e6562d7690667f55cf4d4da4fe40',4:'850855f7feeebd489a8fbd9d50cd971c5c810e950d16ee11bc9c83f0ef776ac4',5:'db727c41feb056cdbe342aa75d8eb92b56f90e2d860fa33dc071c89bf52ff8bf'};
 for(const v of [2,3,4,5] as const){
  assert.equal(createHash('sha256').update(JSON.stringify(fight(a,b,18735,v))).digest('hex'),goldens[v]);
  assert.equal(levelFactor(100,v),levelFactor(20,v));
  assert.deepEqual(fight({...a,defense:1000},b,18735,v),fight(a,b,18735,v),'旧版本忽略新增快照字段');
 }
 assert.ok(levelFactor(100)>levelFactor(20));
});
