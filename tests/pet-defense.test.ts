import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {emptyState} from '../lib/domain/types';
import {petCatalog,affinityFor} from '../lib/domain/pet-catalog';
import {petDefenseOf} from '../lib/domain/pet-defense';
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

test('所有人的防御都按原值（2026-12-11 起去掉宗主和副宗主守家翻倍）；开战快照照存，之前翻倍的旧战报照原样回放',()=>{
 for(const {id:kind} of petCatalog)for(const stage of ['baby','adult','ascend'] as const)for(const level of [1,20,100])
  assert.equal(petDefenseOf(kind,stage,level),petDefense(kind,stage,level));
 const s=fixture(),owner=s.accounts[0],deputy=s.accounts[1],member=s.accounts[3];
 // the panel counts the pet's 性格 (v18), the same for everyone
 const view=petView(s,owner,[],now),pet=view.items[0],normal=petStats('fire','adult',30,undefined,pet.nature);
 assert.equal(pet.stats!.def,normal.def);
 assert.equal(pet.stats!.atk,normal.atk);assert.equal(pet.stats!.hp,normal.hp);
 assert.equal(pet.nextStats!.def,petStats('fire','ascend',30,undefined,pet.nature).def);
 assert.ok(!Object.keys(pet).some(k=>/factor|multiplier|role|bonus/i.test(k)));
 const input={targetId:deputy.playerId,petId:pet.id,requestId:crypto.randomUUID()};
 assert.equal(petBattleInput.safeParse({...input,defense:10000}).success,false,'the page cannot name a defence');
 const log=petBattle(s,owner,input,now,()=>0.5);
 assert.equal(log.v,battleRulesVersion);assert.ok(battleRulesVersion>=49);
 assert.equal(log.attacker.defense,petDefense('fire','adult',30),'宗主出征按原值');assert.equal(log.defender.defense,petDefense('fire','adult',30),'副宗主守家也按原值');
 const result=fight(log.attacker,log.defender,log.seed,log.v,{field:log.field});
 assert.equal(result.winner,log.winner);assert.equal(result.knockout,log.knockout);
 const r=result;assert.deepEqual(r.hp.map((h:number,i:number)=>i===r.winner?winnerHp(i as 0|1,[log.attacker.hp,log.defender.hp][i],h,[log.attacker.max,log.defender.max][i]):h),[s.players[0].pets!.items[0].fight!.hp,s.players[1].pets!.items[0].fight!.hp]);
 // the 宗主 defending is the same as anyone
 const home=petBattle(s,member,{targetId:'owner',petId:'member-pet',requestId:crypto.randomUUID()},now+3600000,()=>0.2);
 assert.equal(home.defender.defense,petDefense('fire','adult',30));
 // an older battle stored with the doubled 守家 defence still replays from that number
 const old={...log,defender:{...log.defender,defense:petDefense('fire','adult',30)*2}};
 const dealt=(x:ReturnType<typeof fight>)=>x.steps.filter(y=>y.by===0&&y.round===1).flatMap(y=>y.hits??[]).reduce((n,h)=>n+h.damage,0);
 const first=fight(old.attacker,old.defender,old.seed,old.v);
 assert.deepEqual(fight(old.attacker,old.defender,old.seed,old.v),first,'the same every time');
 assert.ok(dealt(first)<=dealt(result),'its stored doubled defence still takes less damage in the first round');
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
