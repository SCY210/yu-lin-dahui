import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,type Match,type State} from '../lib/domain/types';
import {treasureBalance,treasureGrant} from '../lib/domain/treasure-shop';
import {carriedOwnPet,heldBy,type PetKind,type PetRecord} from '../lib/domain/pets';
import {activeCapture,captureEnd,ropeRemovedAt} from '../lib/domain/pet-capture-rules';
import {captureView,petCaptureSwitch,petRansom,petRope,petWard,revengeOn,ropeOffer} from '../lib/domain/pet-capture';
import {petBattleView} from '../lib/domain/pet-battle';
import {realmLedger} from '../lib/domain/realm-rating';
import type {PetBattleLog} from '../lib/domain/pet-catalog';

// 缚灵索玩法取消（2026-12-13 群主「把缚灵索玩法去掉」）：从 ropeRemovedAt 起不能再甩缚灵索、买护主符、开关羁押、营救或报仇，
// 那时还押着的灵宠在那一刻回家；以前的记录照旧。
const cut=ropeRemovedAt,hour=3600000,day=24*hour,min=60000;
function fixture(){
 const s=emptyState();
 for(const id of ['A','B']){s.players.push({id,name:id,ownerId:id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''});s.accounts.push({id,email:'',role:id==='A'?'admin':'member',playerId:id})}
 s.settings.ownerAccountId='A';
 const at=cut-60*day;
 s.events.push({id:'e0',start:at,end:at+2*hour,status:'ended'} as State['events'][number]);
 s.matches.push({id:'m0',eventId:'e0',roundId:'r0',courtId:'court',a:['A'],b:['B'],status:'complete',start:at,end:at+20*min,scoreA:21,scoreB:10,games:[{a:21,b:10}],monthly:true,elo:true,locked:false,enteredBy:'A'} as Match);
 for(const id of ['A','B'])treasureGrant(s,acct(s,'A'),{playerId:id,amount:2000,reason:'测试',requestId:crypto.randomUUID()},cut-30*day);
 return s;
}
const acct=(s:State,id:string)=>s.accounts.find(a=>a.id===id)!;
const player=(s:State,id:string)=>s.players.find(p=>p.id===id)!;
function give(s:State,id:string,kind:PetKind){
 const pet:PetRecord={id:id+'-'+kind,kind,at:cut-30*day,source:'draw',affinity:0,hatchedAt:cut-20*day};
 const p=player(s,id);p.pets=p.pets??{items:[]};p.pets.items.push(pet);if(!p.pets.carry?.length)p.pets.carry=[{petId:pet.id,at:cut-20*day}];
 return pet;
}
function knockedOut(s:State,mine:PetRecord,theirs:PetRecord,at:number):PetBattleLog{
 const side=(playerId:string,pet:PetRecord)=>({playerId,petId:pet.id,kind:pet.kind,stage:'baby' as const,level:1,hp:60,max:60,name:''});
 const log:PetBattleLog={id:crypto.randomUUID(),at,v:1,seed:1,attacker:side('A',mine),defender:side('B',theirs),winner:0,knockout:true,coins:10};
 for(const id of ['A','B']){const h=player(s,id).pets!;h.battles=[structuredClone(log),...(h.battles??[])]}
 theirs.wounds=[{at}];theirs.fight={hp:0,at};
 return log;
}

test('a pet still held when the 缚灵索 is taken away comes home at that moment, and its owner may buy nothing back',()=>{
 const s=fixture(),mine=give(s,'A','dragon'),theirs=give(s,'B','water');give(s,'B','fire');
 // caught a day before, for three days; lv 0 so it does not slip away by itself
 theirs.captures=[{by:'A',at:cut-day,until:cut+2*day,lv:0,petId:mine.id,battleId:'b0'}];
 assert.ok(activeCapture(theirs,cut-1),'held until the moment');
 assert.equal(activeCapture(theirs,cut),undefined,'home at the moment');
 assert.equal(captureEnd(theirs,theirs.captures[0]).at,cut);
 assert.deepEqual(heldBy(s,'A',cut+hour),[]);
 assert.equal(carriedOwnPet(player(s,'B').pets,cut+hour)?.id!==undefined,true);
 assert.throws(()=>petRansom(s,acct(s,'B'),{petId:theirs.id,expectedPrice:150,requestId:crypto.randomUUID()},cut+hour),/没有被羁押/);
 // one that ended before keeps its old end
 const old=give(s,'B','qing');old.captures=[{by:'A',at:cut-10*day,until:cut-7*day,lv:0,petId:mine.id,battleId:'b1'}];
 assert.equal(captureEnd(old,old.captures[0]).at,cut-7*day);
});

test('no rope, 护主符, switch or 报仇 after the moment; the views offer none',()=>{
 const s=fixture(),mine=give(s,'A','dragon'),theirs=give(s,'B','water');
 const log=knockedOut(s,mine,theirs,cut+min);
 assert.equal(ropeOffer(s,player(s,'A'),log,cut+2*min),undefined,'no rope after a knock-out');
 assert.throws(()=>petRope(s,acct(s,'A'),{battleId:log.id,kind:'rope',expectedPrice:30,requestId:crypto.randomUUID()},cut+2*min,()=>0),/缚灵索玩法已经取消/);
 assert.throws(()=>petWard(s,acct(s,'B'),{expectedPrice:120,requestId:crypto.randomUUID()},cut+2*min),/缚灵索玩法已经取消/);
 assert.throws(()=>petCaptureSwitch(s,acct(s,'A'),{enabled:true},cut+2*min),/缚灵索玩法已经取消/);
 assert.equal(treasureBalance(s,'A'),2000);assert.equal(treasureBalance(s,'B'),2000,'nothing paid');
 // 报仇 against someone who caught one of theirs before: no longer
 theirs.captures=[{by:'A',at:cut-2*day,until:cut-day,lv:0,petId:mine.id,battleId:'b0'}];
 assert.equal(revengeOn(player(s,'B'),'A',cut+hour),undefined);
 assert.ok(revengeOn(player(s,'B'),'A',cut-hour),'it was there before');
 assert.equal(captureView(s,acct(s,'A'),cut+hour).off,true);
 const view=petBattleView(s,acct(s,'A'),realmLedger(s,cut+3*min),cut+3*min)!;
 assert.equal(view.battles.find(b=>b.id===log.id)?.ropeOffer,null);
});
