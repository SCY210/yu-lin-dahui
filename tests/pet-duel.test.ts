import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,type State} from '../lib/domain/types';
import {apply} from '../lib/domain/commands';
import {treasureBalance} from '../lib/domain/treasure-shop';
import {affinityFor,type PetKind,type PetRecord} from '../lib/domain/pets';
import {petBattle,petBattleView,petHp,hpRate} from '../lib/domain/pet-battle';
import {winnerHp} from '../lib/domain/pet-battle-rules';
import {duelMatchBlock,duelRoster,petDuelAnswer,petDuelCancel,petDuelInvite,petDuelMatch,settlePetDuel} from '../lib/domain/pet-duel';
import {applyDuelMove,duelWaitingFor,forfeitDuel,startDuel,timeoutMove} from '../lib/domain/pet-duel-rules';
import {duelInviteMs,duelStaleMs,inDuel} from '../lib/domain/pet-duel-store';
import {realmLedger} from '../lib/domain/realm-rating';
import {petDefense} from '../lib/domain/pet-battle-rules';

const t0=Date.parse('2026-10-05T08:00:00Z'),day=86400000;
function fixture(){
 const s=emptyState();
 for(const id of ['A','B','C']){s.players.push({id,name:'阿'+id,ownerId:id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''});s.accounts.push({id,email:'',role:id==='A'?'admin':'member',playerId:id})}
 s.settings.ownerAccountId='A';return s;
}
const acct=(s:State,id:string)=>s.accounts.find(a=>a.id===id)!;
const player=(s:State,id:string)=>s.players.find(p=>p.id===id)!;
function give(s:State,id:string,kind:PetKind,stage:'baby'|'adult'|'ascend'='baby',extra:Partial<PetRecord>={}){
 const pet:PetRecord={id:id+'-'+kind,kind,at:t0-30*day,source:'draw',affinity:0,hatchedAt:t0-20*day,...(stage!=='baby'?{grownAt:t0-10*day}:{}),...(stage==='ascend'?{ascendedAt:t0-5*day}:{}),...extra};
 const p=player(s,id);p.pets=p.pets??{items:[]};p.pets.items.push(pet);return pet;
}
const uuid=()=>crypto.randomUUID();
/** Fight it out with plain attacks, the fallen side bringing in its next pet. */
function fightOut(s:State,duelId:string,seed=5){
 const d=s.settings.petDuels!.find(x=>x.id===duelId)!;
 const st=startDuel([{playerId:d.from,pets:duelRoster(s,player(s,d.from),t0).slice(0,d.size)},{playerId:d.to,pets:duelRoster(s,player(s,d.to),t0).slice(0,d.size)}],seed);
 for(let k=0;k<300&&!st.end;k++){const who=duelWaitingFor(st)!;applyDuelMove(st,who,timeoutMove(st,who))}
 return st;
}

test('约战: invite, answer, call off; one duel at a time; both need enough pets that may fight; it runs out',()=>{
 const s=fixture();give(s,'A','fire');give(s,'A','qing');give(s,'B','water');give(s,'C','qilin');
 assert.throws(()=>petDuelInvite(s,acct(s,'A'),{targetId:'B',size:2,requestId:uuid()},t0),/对方能出战的灵宠不够 2 只/);
 assert.throws(()=>petDuelInvite(s,acct(s,'A'),{targetId:'A',size:1,requestId:uuid()},t0),/自己/);
 const requestId=uuid(),d=petDuelInvite(s,acct(s,'A'),{targetId:'B',size:1,requestId},t0);
 assert.equal(petDuelInvite(s,acct(s,'A'),{targetId:'B',size:1,requestId},t0).id,d.id,'once per request');
 assert.throws(()=>petDuelInvite(s,acct(s,'A'),{targetId:'C',size:1,requestId:uuid()},t0),/已经有一场约战/);
 assert.throws(()=>petDuelInvite(s,acct(s,'C'),{targetId:'B',size:1,requestId:uuid()},t0),/对方正在约战/);
 const view=petBattleView(s,acct(s,'B'),realmLedger(s,t0),t0).duel;
 assert.equal(view.incoming.length,1);assert.equal(view.incoming[0].fromName,'阿A');assert.equal(view.incoming[0].expires,t0+duelInviteMs);
 assert.throws(()=>petDuelAnswer(s,acct(s,'C'),{duelId:d.id,accept:true},t0),/没有这场约战/);
 assert.throws(()=>petDuelAnswer(s,acct(s,'B'),{duelId:d.id,accept:true},t0+duelInviteMs),/过期/);
 petDuelAnswer(s,acct(s,'B'),{duelId:d.id,accept:false},t0+1000);
 assert.equal(s.settings.petDuels![0].status,'declined');
 const again=petDuelInvite(s,acct(s,'A'),{targetId:'B',size:1,requestId:uuid()},t0+2000);
 petDuelCancel(s,acct(s,'A'),{duelId:again.id});assert.equal(s.settings.petDuels!.at(-1)!.status,'cancelled');
 const third=petDuelInvite(s,acct(s,'A'),{targetId:'B',size:1,requestId:uuid()},t0+3000);
 petDuelAnswer(s,acct(s,'B'),{duelId:third.id,accept:true},t0+4000);
 assert.throws(()=>petDuelCancel(s,acct(s,'A'),{duelId:third.id}),/已经回应/);
 assert.equal(inDuel(s,'A',t0+5000),true);
 assert.throws(()=>petBattle(s,acct(s,'C'),{targetId:'B',petId:'C-qilin',requestId:uuid()},t0+5000),/对方正在约战/);
 assert.equal(inDuel(s,'A',t0+4000+duelStaleMs),false,'an accepted duel nobody finished counts for nothing after half an hour');
});

test('a finished duel: 气血 as it ended (the winner gets half of what it lost back), 重伤 for the fallen, coins and 战意 for the winner, a sortie for the challenger, a record for both; once',async()=>{
 const s=fixture();give(s,'A','tiger','ascend',{affinity:100});give(s,'A','fire','baby');
 give(s,'B','qing','baby');give(s,'B','water','baby',{affinity:50});
 const d=petDuelInvite(s,acct(s,'A'),{targetId:'B',size:2,requestId:uuid()},t0);
 await apply(s,acct(s,'B'),'petDuelAnswer',{duelId:d.id,accept:true},t0+1000);
 assert.deepEqual(duelRoster(s,player(s,'A'),t0).map(x=>x.petId),['A-tiger','A-fire'],'most 亲密 first');
 const st=fightOut(s,d.id);
 assert.equal(st.end!.winner,0,'a 化形 tiger beats two babies');
 const log=settlePetDuel(s,d.id,st,t0+60000)!;
 assert.equal(settlePetDuel(s,d.id,st,t0+60001),undefined,'only once');
 const fallen=st.sides[1].pets.filter(p=>p.hp<=0).length;assert.ok(fallen>=1);
 assert.equal(log.coins,Math.round(fallen*10/3),'two stages above: a third of 10 for each');assert.equal(treasureBalance(s,'A'),log.coins);
 const tiger=player(s,'A').pets!.items[0],water=player(s,'B').pets!.items.find(p=>p.kind==='water')!;
 const t=st.sides[0].pets[0];assert.equal(petHp(tiger,player(s,'A').pets,[],t0+60000,hpRate(s)).hp,winnerHp(0,t.f.hp,t.hp,t.f.max),'赢了回血: half of its 气血上限');
 if(water.fight&&water.fight.hp>0)assert.equal(water.fight.hp,st.sides[1].pets.find(p=>p.petId===water.id)!.hp,'the losing side keeps what it has left');
 assert.equal(tiger.wins,1);assert.equal(tiger.affinity,100+2,'5 亲密, a third against babies');assert.equal(tiger.fought,t0+60000);
 if(water.fight?.hp===0)assert.equal(water.wounds?.length,1);
 assert.equal(player(s,'A').pets!.sorties!.length,1);assert.equal(player(s,'B').pets!.sorties,undefined);
 assert.equal(player(s,'A').pets!.duels![0].id,d.id);assert.equal(player(s,'B').pets!.duels![0].id,d.id);
 assert.equal(s.settings.petDuels!.at(-1)!.status,'done');assert.equal(inDuel(s,'A',t0+60000),false);
 const v=petBattleView(s,acct(s,'B'),realmLedger(s,t0+60000),t0+60000).duel;assert.equal(v.logs[0].side,1);assert.equal(v.logs[0].winner,0);
});

test('a result written late (the room could not save it in time): the record and coins count, the pets are left as they are now',()=>{
 const s=fixture();give(s,'A','tiger','ascend',{affinity:100});give(s,'B','qing','baby');
 const id=uuid();petDuelMatch(s,'A','B',1,id,t0);
 const st=fightOut(s,id),late=t0+duelStaleMs+60000;assert.equal(st.end!.winner,0);
 const log=settlePetDuel(s,id,st,late)!;assert.ok(log,'still written');assert.ok(log.coins>0);
 assert.equal(treasureBalance(s,'A'),log.coins);
 const row=s.treasureLedger.find(x=>x.requestId==='pet-duel:'+id)!;assert.equal(row.actor,acct(s,'A').id,'booked under the winner’s account');
 const tiger=player(s,'A').pets!.items[0],bird=player(s,'B').pets!.items[0];
 assert.equal(tiger.fought,undefined);assert.equal(bird.wounds,undefined,'no 重伤 from long ago');assert.equal(tiger.wins,1);
 assert.equal(player(s,'A').pets!.sorties,undefined,'no sortie used today');assert.equal(player(s,'A').pets!.duels![0].id,id);
 assert.equal(s.settings.petDuels!.find(x=>x.id===id)!.status,'done');
});

test('leaving the room: the one who stayed wins, with no coins when nothing fell',()=>{
 const s=fixture();give(s,'A','fire');give(s,'B','water');
 const d=petDuelInvite(s,acct(s,'A'),{targetId:'B',size:1,requestId:uuid()},t0);petDuelAnswer(s,acct(s,'B'),{duelId:d.id,accept:true},t0);
 const st=startDuel([{playerId:'A',pets:duelRoster(s,player(s,'A'),t0)},{playerId:'B',pets:duelRoster(s,player(s,'B'),t0)}],1);
 forfeitDuel(st,1,'left');const log=settlePetDuel(s,d.id,st,t0+1000)!;
 assert.deepEqual([log.winner,log.reason,log.coins],[0,'left',0]);assert.equal(player(s,'A').pets!.items[0].wins,1);
});

test('约战匹配: who may look for a duel, the match starts accepted, and both use a sortie when it ends',()=>{
 const s=fixture();give(s,'A','fire');give(s,'A','qing');give(s,'B','water');give(s,'C','qilin');
 assert.equal(duelMatchBlock(s,player(s,'A'),2,t0),undefined);
 for(const f of duelRoster(s,player(s,'A'),t0))assert.equal(f.defense,petDefense(f.kind,f.stage,f.level),'宗主的灵宠约战时不加防御（只有守家时翻倍）');
 assert.match(duelMatchBlock(s,player(s,'B'),2,t0)!,/不够 2 只/);
 assert.match(duelMatchBlock(s,player(s,'B'),4,t0)!,/1～3 只/);
 assert.match(duelMatchBlock(s,undefined,1,t0)!,/正式球友/);
 assert.throws(()=>petDuelMatch(s,'A','A',1,uuid(),t0),/自己/);
 assert.throws(()=>petDuelMatch(s,'A','B',2,uuid(),t0),/不够 2 只/,'checked again when they meet');
 const id=uuid(),d=petDuelMatch(s,'A','B',1,id,t0);
 assert.equal(d.status,'accepted');assert.equal(d.match,true);assert.ok(inDuel(s,'A',t0)&&inDuel(s,'B',t0));
 assert.equal(petDuelMatch(s,'A','B',1,id,t0).id,id,'once per id');
 assert.match(duelMatchBlock(s,player(s,'C'),1,t0)??'',/^$/);assert.match(duelMatchBlock(s,player(s,'A'),1,t0)!,/已经有一场约战/);
 const log=settlePetDuel(s,id,fightOut(s,id),t0+60000)!;assert.ok(log);
 assert.equal(player(s,'A').pets!.sorties!.length,1);assert.equal(player(s,'B').pets!.sorties!.length,1,'matched: both asked for it');
 assert.equal(duelMatchBlock(s,player(s,'A'),1,t0+60000),undefined,'one of five used');
 player(s,'A').pets!.sorties=Array(5).fill(t0+60000);
 assert.match(duelMatchBlock(s,player(s,'A'),1,t0+2*60000)!,/出征次数用完了/,'a duel uses a sortie like setting out');
 assert.equal(duelMatchBlock(s,player(s,'A'),1,t0+11*60000),undefined,'one comes back ten minutes on');
});

test('约战亲密奖励只到 Lv.25，保留原本超上限的等级和真实战报等级',()=>{
 for(const level of [24,100]){
  const s=fixture(),cap=affinityFor(25,'tiger'),from=level===24?cap-1:affinityFor(100,'tiger')+50;
  const pet=give(s,'A','tiger','ascend',{affinity:from});give(s,'B','qing','baby');
  const id=uuid();petDuelMatch(s,'A','B',1,id,t0);
  const st=fightOut(s,id);assert.equal(st.end!.winner,0);
  const log=settlePetDuel(s,id,st,t0+60000)!;
  assert.equal(pet.affinity,level===24?cap:from);
  assert.equal(pet.wins,1);
  assert.equal(log.pets[0][0].level,level);
 }
});

test('约战不套用出征等级折扣：高十九级仍只按品阶算击倒与亲密',async()=>{
 const s=fixture(),start=affinityFor(20,'tiger');
 const lead=give(s,'A','tiger','ascend',{affinity:start});
 give(s,'A','fire','baby');give(s,'B','qing','baby');give(s,'B','water','baby');
 const d=petDuelInvite(s,acct(s,'A'),{targetId:'B',size:2,requestId:uuid()},t0);
 await apply(s,acct(s,'B'),'petDuelAnswer',{duelId:d.id,accept:true},t0+1000);
 const st=fightOut(s,d.id),log=settlePetDuel(s,d.id,st,t0+60000)!;
 assert.equal(log.winner,0);
 assert.equal(log.coins,Math.round(20/3));
 assert.equal(lead.affinity,start+2);
 assert.equal(lead.spirits?.length,1);
});
