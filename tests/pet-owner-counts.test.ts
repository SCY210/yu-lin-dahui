import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,type State} from '../lib/domain/types';
import type {PetKind,PetRecord} from '../lib/domain/pets';
import {petBattle,petBattleReset,petBattleView} from '../lib/domain/pet-battle';
import {realmLedger} from '../lib/domain/realm-rating';

// 宗主总览「球友」(app/pet-overview.tsx): each member's 出征 and 被挑战 today and this week, and the 累计 no reset clears.
const t0=Date.parse('2026-10-05T08:00:00Z'),day=86400000;
function fixture(){
 const s=emptyState();
 for(const id of ['A','B','C']){s.players.push({id,name:'阿'+id,ownerId:id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''});s.accounts.push({id,email:'',role:id==='A'?'admin':'member',playerId:id})}
 s.settings.ownerAccountId='A';
 for(const [id,kind] of [['A','water'],['B','fire'],['C','dragon']] as [string,PetKind][]){
  const pet:PetRecord={id:id+'-'+kind,kind,at:t0-30*day,source:'draw',affinity:0,hatchedAt:t0-20*day,grownAt:t0-10*day};
  s.players.find(p=>p.id===id)!.pets={items:[pet],carry:[{petId:pet.id,at:t0-20*day}]};
 }
 return s;
}
const acct=(s:State,id:string)=>s.accounts.find(a=>a.id===id)!;
const holding=(s:State,id:string)=>s.players.find(p=>p.id===id)!.pets!;
const overview=(s:State,id:string,now:number)=>petBattleView(s,acct(s,id),realmLedger(s,now),now).overview;
const heal=(s:State)=>{for(const p of s.players)for(const pet of p.pets?.items??[]){delete pet.fight;delete pet.wounds;delete pet.fought}};

test('the owner sees how often each member set out and was challenged; a reset clears today and this week, not the 累计',()=>{
 const s=fixture();
 const b1=petBattle(s,acct(s,'B'),{targetId:'C',petId:'B-fire',requestId:crypto.randomUUID()},t0,()=>0.3);
 heal(s);const c1=petBattle(s,acct(s,'C'),{targetId:'B',petId:'C-dragon',requestId:crypto.randomUUID()},t0+3600000,()=>0.6);
 heal(s);petBattle(s,acct(s,'B'),{targetId:'C',petId:'B-fire',requestId:crypto.randomUUID()},t0+day,()=>0.5);
 assert.equal(overview(s,'B',t0+day),null,'only the owner of the club sees it');
 const o=overview(s,'A',t0+day)!,row=(id:string)=>o.members.find(m=>m.playerId===id)!;
 assert.deepEqual(o.members.map(m=>m.playerId),['C','B','A'],'the most challenged this week first');
 assert.deepEqual([row('B').sortiesToday,row('B').sortiesWeek,row('B').challengedToday,row('B').challengedWeek],[1,2,0,1]);
 assert.deepEqual([row('C').sortiesToday,row('C').sortiesWeek,row('C').challengedToday,row('C').challengedWeek],[0,1,1,2]);
 const lostAt=(log:{winner:0|1})=>log.winner===0?1:0;
 const third=holding(s,'C').battles!.find(b=>b.at===t0+day)!;
 assert.deepEqual(row('C').tally,{since:t0,sorties:1,challenged:2,beaten:lostAt(b1)+lostAt(third)},'beaten: the two times B came and won');
 assert.equal(row('B').tally!.beaten,lostAt(c1));assert.equal(row('A').tally,null,'nothing yet');
 assert.equal(row('B').wins+row('B').losses,3,'the pet record of every fight it was in');
 // 宗主重置: today's and this week's limits start again; the 累计 stays
 petBattleReset(s,acct(s,'A'),{},t0+day);
 const after=overview(s,'A',t0+day)!.members.find(m=>m.playerId==='C')!;
 assert.deepEqual([after.challengedToday,after.challengedWeek,after.sortiesWeek],[0,0,0]);assert.deepEqual(after.tally,row('C').tally);
 // challenges are kept a week now (they were kept 2 days), so this week counts them
 const s2=fixture();petBattle(s2,acct(s2,'B'),{targetId:'C',petId:'B-fire',requestId:crypto.randomUUID()},t0,()=>0.3);
 heal(s2);petBattle(s2,acct(s2,'B'),{targetId:'C',petId:'B-fire',requestId:crypto.randomUUID()},t0+3*day,()=>0.3);
 assert.equal(overview(s2,'A',t0+3*day)!.members.find(m=>m.playerId==='C')!.challengedWeek,2);
});
