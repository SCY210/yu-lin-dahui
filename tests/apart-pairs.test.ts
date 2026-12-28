import {test} from 'node:test';
import assert from 'node:assert/strict';
import {apply} from '../lib/domain/commands';
import {propose} from '../lib/domain/grouping';
import {fixedPartnerTeams,proposeFixed} from '../lib/domain/fixed-partners';
import {fillLiveCourts} from '../lib/domain/live-play';
import {apartOf,clashes,keepApart} from '../lib/domain/apart-pairs';
import {projectClubState} from '../lib/club-view';
import {createSimulation} from './helpers/scheduling-fixture';
import {emptyState,type Event,type Match,type Player} from '../lib/domain/types';

// 不同场 (docs/APART_PAIRS.md): fictional players A, B, C… only.
const start=Date.parse('2026-10-07T12:00:00Z');
const profile:NonNullable<Player['profile']>={years:2,hand:'right',preference:'doubles',style:'',equipment:''};
function fixture(count:number,courts=Math.floor(count/4)){
 const s=emptyState();s.settings.initialized=true;
 const e:Event={id:'event',title:'不同场测试',start,end:start+3*3600000,venue:'测试球馆',address:'',capacity:16,signupDeadline:start,cancelDeadline:start,note:'',status:'live',attendanceMode:'automatic',courtMode:'interval',ballMode:'interval'};
 s.events.push(e);s.accounts.push({id:'admin',email:'',playerId:'A',role:'admin'},{id:'member',email:'',playerId:'B',role:'member'});
 for(let i=0;i<count;i++){
  const id=String.fromCharCode(65+i),rating=1600-i*60;
  s.players.push({id,name:id,ownerId:i===1?'member':'admin',rating,initialRating:rating,ratedGames:20,enabled:true,ratingReason:'现场评估',profile:{...profile}});
  s.registrations.push({id:'reg-'+id,eventId:e.id,playerId:id,sequence:i,status:'confirmed',arrival:start,departure:e.end,note:'',cancelRequested:false,courtExempt:{mode:'none',reason:''},ballExempt:{mode:'none',reason:''}});
 }
 for(let i=0;i<courts;i++)s.bookings.push({id:'court-'+i,eventId:e.id,name:String(i),start,end:e.end,pricing:'hourly',cents:1000});
 return {s,e};
}
const onCourt=(m:{a:string[];b:string[]},id:string)=>[...m.a,...m.b].includes(id);

test('the queue keeps at most one of a kept-apart pair, the less due one waits',()=>{
 const apart=apartOf({settings:{apartPairs:[['b','d']]}} as never);
 assert.deepEqual(keepApart(['a','b','c','d','e'],apart),['a','b','c','e']);
 assert.deepEqual(keepApart(['d','a','b'],apart),['d','a'],'whoever is more due stays');
 assert.deepEqual(keepApart(['a','c'],apart),['a','c']);
 assert.ok(clashes(['a','b','c','d'],apart));assert.ok(!clashes(['a','b','c','e'],apart));
 assert.deepEqual(keepApart(['a','b'],new Map()),['a','b']);
});

/** Games stay even: with two courts or eight players on one, everyone is within two games. On one court with fewer than
 * eight, each of the two can play at most every other game (never together), below everyone's fair share, so they share those games evenly, one of them is in nearly every game, and the rest stay even. */
function assertFair(label:string,games:number[],ids:string[],pair:[string,string],total:number,small:boolean){
 const at=(id:string)=>games[ids.indexOf(id)],others=games.filter((_,i)=>!pair.includes(ids[i]));
 if(!small){assert.ok(Math.max(...games)-Math.min(...games)<=2,label+': games '+games.join(','));return}
 assert.ok(Math.abs(at(pair[0])-at(pair[1]))<=2,label+': the two share evenly '+games.join(','));
 assert.ok(at(pair[0])+at(pair[1])>=total-2,label+': one of them in nearly every game '+games.join(','));
 assert.ok(Math.max(...others)-Math.min(...others)<=2,label+': the others stay even '+games.join(','));
}
/** Plays planned rounds with A and the last player kept apart; returns everyone's games. */
function playPlanned(count:number,courts:number,rounds:number,apartWith=String.fromCharCode(64+count),format?:'singles'){
 const {s,e}=fixture(count,courts);e.end=start+rounds*16*60000+3600000;if(format)e.matchFormat=format;
 s.bookings.forEach(b=>b.end=e.end);s.registrations.forEach(r=>r.departure=e.end);
 s.settings.apartPairs=[['A',apartWith]];
 for(let r=0;r<rounds;r++){
  const at=start+r*16*60000+60000,proposal=propose(s,e,at,15,r+1),id='round-'+r;
  for(const c of proposal.courts)assert.ok(!(onCourt(c,'A')&&onCourt(c,apartWith)),`${count} players, round ${r}: A and ${apartWith} never share a game`);
  s.rounds.push({id,eventId:e.id,start:at,duration:15,status:'complete',eligible:proposal.eligible,rest:proposal.rest,seed:r+1});
  proposal.courts.forEach((c,i)=>s.matches.push({...c,id:id+'-'+i,eventId:e.id,roundId:id,status:'complete',start:at,end:at+15*60000,scoreA:21,scoreB:19,games:[{a:21,b:19}],monthly:true,elo:true,locked:false,enteredBy:'admin'}));
 }
 return s.players.map(p=>s.matches.filter(m=>onCourt(m,p.id)).length);
}

test('planned rounds never put the two in one game, and their games stay close to everyone else',()=>{
 for(const [count,courts] of [[5,1],[6,1],[8,2],[9,2],[10,2],[13,3]] as const){
  const games=playPlanned(count,courts,24),ids=Array.from({length:count},(_,i)=>String.fromCharCode(65+i));
  assert.ok(games.reduce((a,b)=>a+b,0)>0);
  assertFair(`${count} players on ${courts} courts`,games,ids,['A',ids[count-1]],24*courts,courts===1&&count<8);
 }
 // Kept apart from the most due player too, and with the two neighbours in rating.
 playPlanned(8,2,12,'B');playPlanned(5,1,12,'B');
});

test('planned singles never pair the two',()=>{
 const games=playPlanned(4,2,16,'D','singles');
 assert.ok(Math.max(...games)-Math.min(...games)<=2,games.join(','));
 playPlanned(3,1,9,'B','singles');
});

test('fixed partners: the two are never one team and their teams never meet',()=>{
 for(const other of ['B','H','D']){
  const {s,e}=fixture(8);s.settings.apartPairs=[['A',other]];e.lockedPairs=[['A',other]];
  const teams=fixedPartnerTeams(s,e);
  assert.ok(!teams.some(t=>t.includes('A')&&t.includes(other)),'not one team, even when also locked');
  assert.equal(new Set(teams.flat()).size,8);
  for(let r=0;r<6;r++){const p=proposeFixed(s,e,start+60000+r*16*60000,15,r+1,teams);for(const c of p.courts)assert.ok(!(onCourt(c,'A')&&onCourt(c,other)),`round ${r}`)}
 }
});

test('live play never starts a game with both, and their games stay close',()=>{
 for(const count of [5,6,9,10]){
  const now=Date.parse('2030-10-10T16:00:00Z'),{state:s}=createSimulation(now),e=s.events[0];
  while(s.players.length<count){const i=s.players.length;s.players.push({...s.players[0],id:'extra-'+i});s.registrations.push({...s.registrations[0],id:'extra-registration-'+i,playerId:'extra-'+i})}
  s.players=s.players.slice(0,count);s.registrations=s.registrations.slice(0,count);s.bookings=s.bookings.slice(0,count>=8?2:1);
  e.start=now-3600000;e.end=now+12*3600000;s.bookings.forEach(b=>{b.start=e.start;b.end=e.end});s.registrations.forEach(r=>{r.arrival=e.start;r.registeredAt=e.start;r.departure=e.end});
  e.livePlay={enabled:true,paused:false,preferences:[],completions:[],rest:[]};
  const ids=s.players.map(p=>p.id),[x,y]=[ids[0],ids[1]];s.settings.apartPairs=[[x,y]];
  let at=now;
  for(let i=0;i<30;i++){
   at+=300000;const playing=s.matches.filter(m=>m.status==='playing').sort((a,b)=>a.start!-b.start!);
   let started:Match[];
   if(playing.length){const m=playing[0];m.status='complete';m.end=at-1000;m.scoreA=21;m.scoreB=19;m.games=[{a:21,b:19}];started=fillLiveCourts(s,e,at,{courtId:m.courtId})}else started=fillLiveCourts(s,e,at,{});
   for(const m of started)assert.ok(!(onCourt(m,x)&&onCourt(m,y)),`${count} players, game ${i}: the two are never in one game`);
  }
  const games=ids.map(id=>s.matches.filter(m=>onCourt(m,id)).length);
  assertFair(`${count} live players`,games,ids,[x,y],s.matches.length,s.bookings.length===1&&count<8);
 }
});

/** A live court of nine players, one of them reported late; returns the game that replaced it, if any. */
async function reportLate(pair:[string,string],late:number,replacement:'player'|'group',count=9,format?:'singles'){
 const {s,e}=fixture(count,1),admin=s.accounts[0];e.schedulingMode='live';if(format)e.matchFormat=format;s.settings.apartPairs=[pair];
 await apply(s,admin,'liveStart',{eventId:e.id},start+60000);
 const m=s.matches.find(m=>m.status==='playing')!,out=[...m.a,...m.b][late],before=[...m.a,...m.b];
 await apply(s,admin,'pointsLate',{matchId:m.id,playerId:out,replacement,expectedA:m.a,expectedB:m.b},start+120000);
 return {s,e,out,before,next:s.matches.find(m=>m.status==='playing')};
}

test('a late player\'s replacement is never someone kept apart from the players who stay',async()=>{
 const ids='ABCDEFGHI'.split('');let skipped=0;
 for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)for(let late=0;late<4;late++)for(const replacement of ['player','group'] as const){
  const pair:[string,string]=[ids[i],ids[j]],{before,next,out}=await reportLate(pair,late,replacement),label=pair.join('/')+' late '+out+' '+replacement;
  assert.ok(next,label+': nine players always leave a replacement');
  assert.ok(!(onCourt(next,pair[0])&&onCourt(next,pair[1])),label+': the two are never in one game');
  if(replacement==='player'){
   assert.equal(before.filter(id=>onCourt(next,id)).length,3,label+': the other three stay');
   const staying=before.filter(id=>id!==out);if(pair.some(id=>staying.includes(id))&&!pair.every(id=>before.includes(id)))skipped++;
  }
 }
 assert.ok(skipped>0,'some replacements had to pass over a kept-apart player');
 const single=await reportLate(['A','C'],1,'player',3,'singles');
 if(single.next)assert.ok(!(onCourt(single.next,'A')&&onCourt(single.next,'C')),'singles too');
});

test('with only a kept-apart player on the bench the court waits, and the late player can come back in',async()=>{
 const {s:probe}=await reportLate(['Y','Z'],0,'player',5),first=probe.matches[0],bench=['A','B','C','D','E'].find(id=>!onCourt(first,id))!,stays=first.b[0];
 const {s,e,out,next}=await reportLate([stays,bench],0,'player',5),admin=s.accounts[0],m=s.matches[0];
 assert.equal(next,undefined);assert.equal(e.id,s.events[0].id);
 const waiting=()=>s.events[0].pointsSession!.waiting;assert.equal(waiting().length,1);
 await apply(s,admin,'pointsReplace',{eventId:'event',matchId:m.id,replacement:'player'},start+180000);assert.equal(waiting().length,1,'a retry keeps the rule');
 await apply(s,admin,'pointsPresence',{eventId:'event',playerId:out,status:'arrived'},start+240000);
 await apply(s,admin,'pointsReplace',{eventId:'event',matchId:m.id,replacement:'player'},start+300000);
 const back=s.matches.find(m=>m.status==='playing')!;assert.ok(onCourt(back,out)&&!onCourt(back,bench));assert.equal(waiting().length,0);
});

test('only the owner and administrators set and see the list; the audit does not name the two',async()=>{
 const {s}=fixture(8);
 await assert.rejects(apply(s,s.accounts[1],'apartPairs',{pairs:[['A','C']]},start),/403/);
 await assert.rejects(apply(s,s.accounts[0],'apartPairs',{pairs:[['A','A']]},start),/不同/);
 await assert.rejects(apply(s,s.accounts[0],'apartPairs',{pairs:[['A','Z']]},start),/不存在/);
 await apply(s,s.accounts[0],'apartPairs',{pairs:[['C','D'],['D','C'],['E','F']]},start);
 assert.deepEqual(s.settings.apartPairs,[['C','D'],['E','F']],'the same pair twice is kept once');
 const audit=s.audits.at(-1)!;assert.equal(audit.action,'apartPairs');assert.deepEqual(audit.changes,{count:2});
 assert.deepEqual(projectClubState(s,s.accounts[0],'2026-10',2026,start).settings.apartPairs,[['C','D'],['E','F']]);
 assert.equal(projectClubState(s,s.accounts[1],'2026-10',2026,start).settings.apartPairs,undefined,'members never receive it');
 await apply(s,s.accounts[0],'apartPairs',{pairs:[]},start);assert.equal(s.settings.apartPairs,undefined);
});
