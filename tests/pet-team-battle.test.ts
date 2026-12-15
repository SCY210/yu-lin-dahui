import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,type Match,type State} from '../lib/domain/types';
import {apply} from '../lib/domain/commands';
import {petCoinBalance,treasureGrant} from '../lib/domain/treasure-shop';
import {type PetKind,type PetRecord} from '../lib/domain/pets';
import {petBattle,petBattleView,teamGuards,rewardsOf} from '../lib/domain/pet-battle';
import {petRope,ropeOffer} from '../lib/domain/pet-capture';
import {teamFight,teamPlayed} from '../lib/domain/pet-team-battle';
import {realmLedger} from '../lib/domain/realm-rating';

const t0=Date.parse('2026-10-05T08:00:00Z'),day=86400000;
function fixture(){
 const s=emptyState();
 s.settings.petBattleRewards={knockout:10,affinity:5,fine:5,winWindows:[{days:[1],start:'00:00',end:'24:00'}]};
 for(const id of ['A','B','C']){s.players.push({id,name:id,ownerId:id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''});s.accounts.push({id,email:'',role:id==='A'?'admin':'member',playerId:id})}
 s.settings.ownerAccountId='A';
 // long-standing members: past 新人保护
 const at=t0-60*day;s.matches.push({id:'m0',eventId:'e0',roundId:'r0',courtId:'court',a:['B'],b:['C'],status:'complete',start:at,end:at+20*60000,scoreA:21,scoreB:10,games:[{a:21,b:10}],monthly:true,elo:true,locked:false,enteredBy:'A'} as Match);
 return s;
}
const acct=(s:State,id:string)=>s.accounts.find(a=>a.id===id)!;
const player=(s:State,id:string)=>s.players.find(p=>p.id===id)!;
function give(s:State,id:string,kind:PetKind,stage:'baby'|'adult'|'ascend'='ascend',extra:Partial<PetRecord>={}){
 const pet:PetRecord={id:id+'-'+kind,kind,at:t0-30*day,source:'draw',affinity:0,hatchedAt:t0-20*day,...(stage!=='baby'?{grownAt:t0-10*day}:{}),...(stage==='ascend'?{ascendedAt:t0-5*day}:{}),...extra};
 const p=player(s,id);p.pets=p.pets??{items:[]};p.pets.items.push(pet);if(!p.pets.carry)p.pets.carry=[{petId:pet.id,at:t0-20*day}];
 return pet;
}
const uuid=()=>crypto.randomUUID();
const grant=(s:State,id:string,amount:number)=>treasureGrant(s,acct(s,'A'),{currency:'pet',playerId:id,amount,reason:'测试',requestId:uuid()},t0);

test('团体斗法：2–3 只对同样只数，一次出征；奖励和惩罚按只数算；对方能应战的不够就不能打',async()=>{
 const s=fixture();
 const b=[give(s,'B','tiger'),give(s,'B','qilin'),give(s,'B','dragon')];
 const c=[give(s,'C','fire','baby'),give(s,'C','water','baby',{affinity:50}),give(s,'C','qing','baby',{affinity:10})];
 grant(s,'B',100);grant(s,'C',100);
 // their order: the carried one first, then by 亲密
 assert.deepEqual(teamGuards(s,player(s,'C'),[],t0).map(x=>x.pet.kind),['fire','water','qing']);
 assert.equal(petBattleView(s,acct(s,'B'),realmLedger(s,t0),t0).opponents.find(o=>o.playerId==='C')!.team,3);
 await assert.rejects(apply(s,acct(s,'B'),'petBattle',{targetId:'C',petId:b[1].id,team:[b[0].id,b[1].id],requestId:uuid()},t0),/打头阵/);
 await assert.rejects(apply(s,acct(s,'B'),'petBattle',{targetId:'C',petId:b[0].id,team:[b[0].id,b[0].id],requestId:uuid()},t0),/只能派一次/);
 await assert.rejects(apply(s,acct(s,'B'),'petBattle',{targetId:'C',petId:b[0].id,team:[b[0].id,b[1].id,b[2].id,b[0].id],requestId:uuid()},t0));
 const before=petCoinBalance(s,'B'),aff=b.map(x=>x.affinity);
 const log=petBattle(s,acct(s,'B'),{targetId:'C',petId:b[0].id,team:b.map(x=>x.id),requestId:uuid()},t0,()=>0.5);
 assert.ok(log.team);assert.equal(log.team.attackers.length,3);assert.equal(log.team.defenders.length,3);
 assert.equal(log.attacker.petId,b[0].id);assert.equal(log.defender.petId,c[0].id);
 // the replay fights it again the same way
 const again=teamFight(log.team.attackers,log.team.defenders,log.seed,log.v,log.field);
 assert.deepEqual([again.sides[0].pets.map(x=>x.hp),again.sides[1].pets.map(x=>x.hp)],log.team.ends);
 assert.deepEqual([teamPlayed(again,0),teamPlayed(again,1)],log.team.played);
 assert.equal(log.winner,0,'three ascended against three babies');
 const R=rewardsOf(s),knocked=log.team.ends[1].filter(x=>x<=0).length;
 // 以大欺小: two stages above, so a third of everything
 const fallen=log.team.ends[0].filter((x,k)=>log.team!.played[0][k]&&x<=0).length;
 assert.equal(log.coins,Math.round(R.knockout/3*Math.max(0,knocked-fallen))+(log.team.sweep??0));assert.equal(petCoinBalance(s,'B'),before+log.coins);
 b.forEach((x,k)=>{if(log.team!.played[0][k])assert.equal(x.affinity-aff[k],Math.round(R.affinity/3))});
 // 赢了回血 at a third too: a third of what each lost comes back
 b.forEach((x,k)=>{if(!log.team!.played[0][k])return;const max=log.team!.attackers[k].max,left=Math.max(0,log.team!.ends[0][k]);assert.equal(x.fight!.hp,left+Math.round((max-left)/3))});
 assert.equal(log.team.healed,undefined,'not 回满 at a discount');
 assert.equal(player(s,'B').pets!.sorties!.length,1,'one sortie for the whole team');
 c.forEach((x,k)=>{if(log.team!.played[1][k])assert.equal(x.challenged?.length,1)});
 assert.ok(player(s,'C').pets!.battles![0].id===log.id,'both sides keep it');
 // 缚灵索: one of theirs knocked out
 if(log.knockout){
  const offer=ropeOffer(s,player(s,'B'),log,t0+1000)!;assert.equal(offer.targets!.length,3);
  assert.throws(()=>petRope(s,acct(s,'B'),{battleId:log.id,kind:'rope',expectedPrice:30,requestId:uuid()},t0+1000),/选一只/);
  const target=log.team.defenders[1].petId;
  const rope=petRope(s,acct(s,'B'),{battleId:log.id,kind:'rope',expectedPrice:30,petId:target,requestId:uuid()},t0+1000,()=>0)!;
  assert.equal(rope.result,'caught');assert.equal(rope.petId,target);
  assert.equal(c[1].captures?.at(-1)?.by,'B','the one picked is caught, not their lead');assert.equal(c[0].captures,undefined);
 }else assert.fail('three ascended should knock all three babies out');
 // they have none left fit to fight now: no 团体斗法
 await assert.rejects(apply(s,acct(s,'C'),'petBattle',{targetId:'B',petId:c[0].id,team:[c[0].id,c[1].id],requestId:uuid()},t0+3*60000),/./);
});

test('团体斗法输了：出征的一方扣 罚款 × 只数；营救只能单挑',async()=>{
 const s=fixture();
 const b=[give(s,'B','fire','baby'),give(s,'B','water','baby')],c=[give(s,'C','tiger'),give(s,'C','qilin')];
 grant(s,'B',100);
 const log=petBattle(s,acct(s,'B'),{targetId:'C',petId:b[0].id,team:b.map(x=>x.id),requestId:uuid()},t0,()=>0.5);
 assert.equal(log.winner,1);
 // the strongest of theirs is two stages above the strongest of ours: the fine is a third, of 5 × 2
 assert.equal(log.fine,Math.round(rewardsOf(s).fine*2/3));assert.equal(petCoinBalance(s,'B'),100-log.fine!);
 assert.throws(()=>petBattle(s,acct(s,'B'),{targetId:'C',petId:b[0].id,team:b.map(x=>x.id),rescue:c[0].id,requestId:uuid()},t0+day),/营救只能单挑/);
 assert.equal(c.length,2);
});

test('团体斗法：出场顺序自己排，不带着的那只也能打头阵，按派的先后上场',()=>{
 const s=fixture();
 const b=[give(s,'B','tiger'),give(s,'B','qilin'),give(s,'B','dragon')];
 give(s,'C','fire','baby');give(s,'C','water','baby');give(s,'C','qing','baby');
 const log=petBattle(s,acct(s,'B'),{targetId:'C',petId:b[2].id,team:[b[2].id,b[0].id,b[1].id],requestId:uuid()},t0,()=>0.5);
 assert.equal(log.attacker.petId,b[2].id);
 assert.deepEqual(log.team!.attackers.map(x=>x.kind),['dragon','tiger','qilin']);
});

test('团体斗法赢了：赢的一方上场的都回满气血，倒下的也回满、不算重伤；输的一方倒下的重伤',()=>{
 // even sides: look for a fight in which one of the winner's fell
 let seen=false,net=false;
 for(let r=0;r<40&&!(seen&&net);r++){
  const s=fixture();
  const b=[give(s,'B','tiger','adult'),give(s,'B','qilin','adult'),give(s,'B','dragon','adult')],c=[give(s,'C','tiger','adult'),give(s,'C','qilin','adult'),give(s,'C','dragon','adult')];
  const log=petBattle(s,acct(s,'B'),{targetId:'C',petId:b[0].id,team:b.map(x=>x.id),requestId:uuid()},t0,()=>r/40);
  const w=log.winner,team=log.team!,mine=[b,c][w],theirs=[c,b][w];
  assert.equal(team.healed,true);
  mine.forEach((x,k)=>{if(!team.played[w][k])return;assert.equal(x.fight!.hp,[team.attackers,team.defenders][w][k].max,'back to full');assert.ok(!x.wounds?.length,'no 重伤 for the winner');if(team.ends[w][k]<=0)seen=true});
  theirs.forEach((x,k)=>{if(team.played[1-w][k]&&team.ends[1-w][k]<=0){assert.equal(x.fight!.hp,team.ends[1-w][k]);assert.equal(x.wounds?.length,1)}});
  // 净击倒 (2026-12-13 宗主): 击倒羽币 for each knocked out less each of the winner's own that fell, never below 0
  const knocked=team.ends[1-w].filter(x=>x<=0).length,fallen=team.ends[w].filter((x,k)=>team.played[w][k]&&x<=0).length;
  assert.equal(log.coins,rewardsOf(s).knockout*Math.max(0,knocked-fallen)+(team.sweep??0));
  if(fallen)assert.equal(team.sweep,undefined,'no 全胜 with one fallen');
  if(fallen&&knocked>fallen)net=true;
 }
 assert.ok(seen,'in some fight one of the winning side fell');
 assert.ok(net,'and still knocked out more than it lost');
});
