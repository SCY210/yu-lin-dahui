import {test} from 'node:test';
import {affinityFor} from '../lib/domain/pet-catalog';
import assert from 'node:assert/strict';
import {emptyState,type Match,type State} from '../lib/domain/types';
import {apply} from '../lib/domain/commands';
import {type PetKind,type PetRecord} from '../lib/domain/pets';
import {guardOf,petBattleView,petManualSettle} from '../lib/domain/pet-battle';
import {manualFight,manualOpenMs} from '../lib/domain/pet-manual-battle';
import {teamFight} from '../lib/domain/pet-team-battle';
import {readySkills} from '../lib/domain/pet-duel-rules';
import {petMaxHp} from '../lib/domain/pet-battle-rules';
import {realmLedger} from '../lib/domain/realm-rating';

// 自己出招（2026-12-13 宗主：自动斗法上面允许攻击方选技能操作，就跟实时一样）
const t0=Date.parse('2026-10-05T08:00:00Z'),day=86400000;
function fixture(){
 const s=emptyState();
 for(const id of ['A','B','C']){s.players.push({id,name:id,ownerId:id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''});s.accounts.push({id,email:'',role:id==='A'?'admin':'member',playerId:id})}
 s.settings.ownerAccountId='A';
 const at=t0-60*day;s.matches.push({id:'m0',eventId:'e0',roundId:'r0',courtId:'court',a:['B'],b:['C'],status:'complete',start:at,end:at+20*60000,scoreA:21,scoreB:10,games:[{a:21,b:10}],monthly:true,elo:true,locked:false,enteredBy:'A'} as Match);
 return s;
}
const acct=(s:State,id:string)=>s.accounts.find(a=>a.id===id)!;
const player=(s:State,id:string)=>s.players.find(p=>p.id===id)!;
function give(s:State,id:string,kind:PetKind,extra:Partial<PetRecord>={}){
 const pet:PetRecord={id:id+'-'+kind,kind,at:t0-30*day,source:'draw',affinity:0,hatchedAt:t0-20*day,grownAt:t0-10*day,...extra};
 const p=player(s,id);p.pets=p.pets??{items:[]};p.pets.items.push(pet);if(!p.pets.carry)p.pets.carry=[{petId:pet.id,at:t0-20*day}];
 return pet;
}
const side=(kind:PetKind,petId:string,playerId:string)=>{const m=petMaxHp(kind,'adult',20);return {kind,stage:'adult' as const,level:20,hp:m,max:m,petId,name:'',playerId}};

test('自己出招：攻击方一招都不出、全交给灵宠，和团体斗法自动打的是同一场；打完再出招不行',()=>{
 const a=[side('tiger','a1','A'),side('fire','a2','A')],b=[side('qing','b1','B'),side('water','b2','B')];
 for(const seed of [1,77,4242]){
  const auto=teamFight(a,b,seed),hand=manualFight(a,b,seed,auto.bv,[],true);
  assert.deepEqual(hand.steps,auto.steps,`seed ${seed}`);
 }
 // the moves so far: the fight stops where the attacker has to pick
 const st=manualFight(a,b,9,teamFight(a,b,9).bv,[]);assert.ok(!st.end);assert.equal(st.replace??st.turn,0);
 // a move that is not allowed throws, and so does one after the end
 assert.throws(()=>manualFight(a,b,9,st.bv,[{type:'skill',skill:'tide'}]));
 const over=manualFight(a,b,9,st.bv,[{type:'forfeit'}]);assert.equal(over.end?.winner,1);
 assert.throws(()=>manualFight(a,b,9,st.bv,[{type:'forfeit'},{type:'auto'}]),/打完了/);
 const first=readySkills(st,0)[0].id;assert.ok(manualFight(a,b,9,st.bv,[{type:'skill',skill:first}]).steps.length>st.steps.length);
});

test('自己出招：开打先记下双方，页面看不到种子；单挑打的是显示的守家那只；超时由灵宠打完，一只的不算全胜',async()=>{
 const s=fixture(),now=t0;
 give(s,'A','tiger',{affinity:90});give(s,'B','qing',{affinity:10});const water=give(s,'B','water',{affinity:300});
 const q=player(s,'B');q.pets!.guards=[water.id];
 await apply(s,acct(s,'A'),'petBattle',{targetId:'B',petId:'A-tiger',manual:true,requestId:crypto.randomUUID()},now);
 const m=player(s,'A').pets!.manual!;
 assert.equal(m.defenders[0].petId,guardOf(s,q,[],now)!.pet.id,'the guard shown is the one fought');assert.equal(m.defenders[0].petId,water.id);
 const view=petBattleView(s,acct(s,'A'),realmLedger(s,now),now);
 assert.deepEqual(view.manual,{id:m.id,at:now,until:now+manualOpenMs,targetName:'B',size:1,winOpenAtStart:false});assert.doesNotMatch(JSON.stringify(view),new RegExp(`"seed":${m.seed}\b`));
 assert.equal(petBattleView(s,acct(s,'C'),realmLedger(s,now),now).opponents.find(o=>o.playerId==='B')?.fighting,true,'others see it busy');
 // the room settles it; a second time gives the same record back
 const log=petManualSettle(s,'A',m.id,[{type:'auto'}],now+60000)!;
 assert.equal(log.team!.sweep,undefined,'全胜 is for a team');assert.equal(player(s,'A').pets!.manual,undefined);
 assert.equal(petManualSettle(s,'A',m.id,[],now+120000),log);
 assert.equal(s.treasureLedger.filter(r=>r.requestId===`pet-battle:${m.id}`).length,log.coins?1:0);
});

test('自己出招和团体共用的结算不让亲密超过培养 Lv.25',async()=>{
 const s=fixture(),cap=affinityFor(25,'fire');
 const pets=[give(s,'A','fire',{affinity:cap-1}),give(s,'B','fire',{affinity:cap-1})];
 await apply(s,acct(s,'A'),'petBattle',{targetId:'B',petId:pets[0].id,manual:true,requestId:crypto.randomUUID()},t0);
 const m=player(s,'A').pets!.manual!,log=petManualSettle(s,'A',m.id,[{type:'auto'}],t0+60000)!;
 assert.equal(pets[log.winner].affinity,cap);assert.equal(pets[1-log.winner].affinity,cap-1);
 assert.deepEqual([log.attacker.level,log.defender.level],[24,24]);
});
