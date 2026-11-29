import {test} from 'node:test';
import assert from 'node:assert/strict';
import {apply} from '../lib/domain/commands';
import {menPairVsWomenPair} from '../lib/domain/gender-balance';
import {emptyState,type Event} from '../lib/domain/types';

// 一片场的预排 (docs/MATCH_GROUPING.md, 2026-11-29): strength still weighs most, partners change now and then, and the
// only gender rule is no pair of men against a pair of women. Fictional players only.
const now=Date.parse('2030-10-10T15:00:00Z');
function fixture(ratings:number[],women:number[],courts=1){
 const s=emptyState();s.settings.initialized=true;s.settings.ownerAccountId='owner';
 const e:Event={id:'event',creatorId:'owner',title:'Fictional one-court evening',start:now,end:now+3*3600000,venue:'Fixture venue',address:'',capacity:ratings.length,signupDeadline:now,cancelDeadline:now-86400000,note:'',status:'open',attendanceMode:'automatic',courtMode:'equal',ballMode:'equal'};
 s.events.push(e);
 ratings.forEach((rating,i)=>{
  const id='p'+i,account=i?'member'+i:'owner';
  s.players.push({id,name:'Fictional '+i,ownerId:account,initialRating:rating,rating,ratedGames:0,enabled:true,ratingReason:'',...(women.includes(i)?{guestGender:'female' as const}:{})});
  s.accounts.push({id:account,email:'',role:i?'member':'admin',playerId:id});
  s.registrations.push({id:'reg'+i,eventId:e.id,playerId:id,sequence:i,status:'confirmed',arrival:e.start,departure:e.end,note:'',cancelRequested:false,courtExempt:{mode:'none',reason:''},ballExempt:{mode:'none',reason:''}});
 });
 for(let i=0;i<courts;i++)s.bookings.push({id:'court'+i,eventId:e.id,name:'Court '+i,start:e.start,end:e.end,pricing:'total',cents:1000});
 return {s,e};
}
async function plan(ratings:number[],women:number[],seed:number){
 const {s,e}=fixture(ratings,women);
 await apply(s,s.accounts[0],'planPoints',{eventId:e.id,at:now,pointsMinutes:180,roundMinutes:13,seed,pairing:'rotate'},now-1);
 const rounds=s.rounds.filter(r=>r.eventId===e.id&&r.status!=='cancelled').sort((a,b)=>a.start-b.start);
 const games=rounds.flatMap(r=>s.matches.filter(m=>m.roundId===r.id&&m.status!=='cancelled'));
 const rating=(id:string)=>s.players.find(p=>p.id===id)!.rating,female=(id:string)=>women.includes(Number(id.slice(1)));
 const partners=new Map<string,number>();
 for(const m of games)for(const team of [m.a,m.b]){const key=[...team].sort().join('+');partners.set(key,(partners.get(key)??0)+1)}
 const distinct=s.players.map(p=>[...partners.keys()].filter(k=>k.split('+').includes(p.id)).length);
 return {s,games,partners,distinct,
  gaps:games.map(m=>Math.abs(rating(m.a[0])+rating(m.a[1])-rating(m.b[0])-rating(m.b[1]))/2),
  menVsWomen:games.filter(m=>[m.a,m.b].some(t=>t.every(female))&&[m.a,m.b].some(t=>!t.some(female))).length};
}

test('one court with six players: partners change now and then instead of one pair all evening',async()=>{
 // Before: with these strengths one pair partnered in 9 of 14 rounds and some players had a single partner.
 const ratings=[1450,1300,1180,1100,1020,950];let total=0,count=0;
 for(const seed of [1,2,3,4,5,6]){
  const {games,partners,distinct}=await plan(ratings,[2],seed);
  assert.equal(games.length,14);
  assert.ok(Math.max(...partners.values())<=5,'seed '+seed+': the same pair at most 5 times');
  assert.ok(Math.min(...distinct)>=2,'seed '+seed+': everyone has at least two partners');
  total+=distinct.reduce((a,b)=>a+b,0);count+=distinct.length;
 }
 assert.ok(total/count>=3,'on average three different partners each: '+(total/count).toFixed(1));
});

test('one court still balances strength first',async()=>{
 for(const seed of [1,2,3]){
  const {gaps}=await plan([1250,1150,1080,1020,980,930,900,1180],[1,5],seed);
  const mean=gaps.reduce((a,b)=>a+b,0)/gaps.length;
  assert.ok(mean<=45,'seed '+seed+': mean gap '+mean.toFixed(0));
  assert.ok(gaps.filter(g=>g>80).length<=2,'seed '+seed+': at most two games above the 80-point line');
 }
});

test('one court never puts a pair of men against a pair of women, other gender line-ups are allowed',async()=>{
 let mixed=0;
 for(const seed of [1,2,3,4]){
  const {games,menVsWomen}=await plan([1100,1060,1020,980,1080,1040,1000,960],[0,1,2,3],seed);
  assert.equal(menVsWomen,0,'seed '+seed);
  mixed+=games.length;
 }
 assert.ok(mixed>0);
 const {s}=fixture([1500,1450,1100,1050],[0,1]);
 const r=(id:string)=>s.players.find(p=>p.id===id)!.rating;
 assert.equal(menPairVsWomenPair(s,['p2','p3'],['p0','p1'],r),0,'two women 300 or more above both men may face them');
 s.players[0].rating=1300;
 assert.equal(menPairVsWomenPair(s,['p2','p3'],['p0','p1'],r),1);
 assert.equal(menPairVsWomenPair(s,['p0','p2'],['p1','p3'],r),0,'mixed pairs are fine');
});
