import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,type State} from '../lib/domain/types';
import {petGardenView} from '../lib/domain/pet-garden';
import {realmLedger} from '../lib/domain/realm-rating';
import type {PetKind,PetRecord} from '../lib/domain/pet-catalog';

const t0=Date.parse('2026-10-05T08:00:00Z'),day=86400000;
function fixture(){
 const s=emptyState();
 for(const id of ['A','B','C']){s.players.push({id,name:'球友'+id,ownerId:id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''});s.accounts.push({id,email:'',role:'member',playerId:id})}
 s.players.push({id:'G',name:'来宾',ownerId:'A',initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:'',guestEventId:'e'});
 return s;
}
function give(s:State,id:string,kind:PetKind,extra:Partial<PetRecord>={}){
 const p=s.players.find(x=>x.id===id)!,pet:PetRecord={id:id+'-'+kind,kind,at:t0-30*day,source:'draw',affinity:120,hatchedAt:t0-20*day,...extra};
 p.pets=p.pets??{items:[]};p.pets.items.push(pet);if(!p.pets.carry?.length&&pet.hatchedAt)p.pets.carry=[{petId:pet.id,at:t0-20*day}];
 return pet;
}
const view=(s:State,viewer:string,target:string,now=t0)=>petGardenView(s,s.accounts.find(a=>a.id===viewer)!,target,realmLedger(s,now),now);

test('a visit shows every pet with its name, the carried one first, then the eggs with their progress, the nest first',()=>{
 const s=fixture();give(s,'B','fire',{name:'小火',wins:3,losses:1});give(s,'B','qilin',{affinity:400});give(s,'B','water',{hatchedAt:undefined});
 const v=view(s,'A','B');
 assert.equal(v.name,'球友B');assert.equal(v.self,false);assert.equal(v.eggs,1);
 assert.deepEqual(v.pets.map(p=>[p.name,p.carried]),[['小火',true],['麟宝',false],['',false]],'names are shown, the default one when unnamed');
 assert.deepEqual([v.pets[2].stage,v.pets[2].kind,v.pets[2].hatch,v.pets[2].inNest],['egg','water',0,false]);
 // an egg in the nest comes first among the eggs, with its progress
 const s2=fixture();give(s2,'C','qing',{hatchedAt:undefined});const nested=give(s2,'C','duck',{hatchedAt:undefined,quickenedAt:t0-day});s2.players.find(p=>p.id==='C')!.pets!.nest=nested.id;
 const c=view(s2,'A','C');assert.equal(c.eggs,2);assert.deepEqual(c.pets.map(p=>[p.kind,p.inNest,p.hatch]),[['duck',true,6],['qing',false,0]],'a garden of eggs only can be visited');
 assert.deepEqual([v.pets[0].wins,v.pets[0].losses,v.pets[0].level],[3,1,3]);
 assert.equal(v.pets[0].hp,v.pets[0].max);
 assert.equal(view(s,'B','B').self,true);
});

test('a pet away in 羁押 shows where it is, and the captor\'s garden shows the pet held',()=>{
 const s=fixture(),pet=give(s,'B','fire');give(s,'C','dragon');
 pet.captures=[{by:'C',at:t0-3600000,until:t0+2*day,lv:0,petId:'C-dragon',battleId:'b'}];
 const b=view(s,'A','B');
 assert.equal(b.pets[0].away?.byName,'球友C');assert.equal(b.pets[0].carried,false,'an away pet is not with its owner');
 assert.ok(b.pets[0].away!.left>0);
 assert.deepEqual(view(s,'A','C').held.map(h=>[h.ownerName,h.name]),[['球友B','焰团']]);
});

test('only members visit, and only members are visited',()=>{
 const s=fixture();give(s,'B','fire');
 assert.throws(()=>view(s,'A','G'),/没有灵宠园/);
 assert.throws(()=>view(s,'A','nobody'),/没有灵宠园/);
 s.players.find(p=>p.id==='A')!.enabled=false;
 assert.throws(()=>view(s,'A','B'),/只有已启用的正式球友/);
 const empty=view(s,'B','C');assert.deepEqual([empty.pets.length,empty.eggs,empty.held.length],[0,0,0]);
});
