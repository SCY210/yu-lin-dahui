import {test} from 'node:test';
import assert from 'node:assert/strict';
import {achievementSnapshot} from '../lib/domain/achievements';
import {achievementCatalog,achievementTargets,achievementParticipationDays,achievementRanks,achievementLevel,achievementGoal,rankImage} from '../lib/achievement-catalog';
import {projectClubState} from '../lib/club-view';
import {clubViewValidUntil} from '../lib/club-read-cache';
import {emptyState,type Match,type State,type Event} from '../lib/domain/types';
import {readFileSync,statSync} from 'node:fs';
import {validateImage} from '../lib/image-validation';

const now=Date.parse('2026-10-05T12:00:00Z');
function fixture(){
 const s=emptyState();s.settings.initialized=true;
 for(const id of ['p','partner','a','b','c','d','e','f'])s.players.push({id,name:id,ownerId:'owner-'+id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''});
 const event:Event={id:'event',title:'虚构成就验收',creatorId:'owner-p',start:now-86400000,end:now-3600000,venue:'测试',address:'',capacity:8,signupDeadline:now-90000000,cancelDeadline:now-90000000,note:'',status:'ended',courtMode:'equal',ballMode:'equal',attendanceMode:'automatic'};
 s.events.push(event);s.accounts.push({id:'owner-p',role:'member',email:'',playerId:'p'});return s;
}
function game(id:string,end:number,won=true,partner='partner'):Match{
 return {id,eventId:'event',roundId:'round-'+id,courtId:'court',a:['p',partner],b:['a','b'],status:'complete',start:end-600000,end,scoreA:won?21:15,scoreB:won?15:21,monthly:true,elo:true,locked:false,enteredBy:'owner-p',games:[{a:won?21:15,b:won?15:21}]};
}
const summary=(s:State)=>achievementSnapshot(s,now).p;

test('zero records stay locked; a first completed win lights only the two entry themes and records other progress',()=>{
 const s=fixture();assert.equal(summary(s).unlockedCount,0);
 s.matches.push(game('first',now-1000));const before=structuredClone(s),result=summary(s);
 assert.equal(result.unlockedCount,2);assert.equal(result.totalLevels,2);assert.equal(result.progress['first-flight'].unlockedAt,now-1000);assert.equal(result.progress['first-victory'].unlockedAt,now-1000);
 assert.equal(result.progress['ten-matches'].current,2);assert.equal(result.progress['ten-matches'].level,0);assert.equal(result.progress['fifty-matches'].current,1);assert.equal(result.progress['fifty-matches'].unlockedAt,null);assert.equal(result.progress['ten-victories'].partnerId,'partner');assert.equal(result.progress['ten-victories'].level,0);assert.deepEqual(s,before);
});

test('many matches on the same day against the same opponents do not inflate breadth or consistency',()=>{
 const s=fixture();for(let i=0;i<50;i++)s.matches.push(game(String(i).padStart(3,'0'),now-100000+i*1000,i<10));
 const result=summary(s);assert.equal(result.unlockedCount,2);assert.equal(result.progress['ten-matches'].unlockedAt,null);assert.equal(result.progress['fifty-matches'].unlockedAt,null);assert.equal(result.progress['ten-victories'].unlockedAt,null);
 assert.equal(result.progress['first-flight'].current,50);assert.equal(result.progress['first-flight'].level,1);assert.equal(result.progress['ten-matches'].current,2);assert.equal(result.progress['fifty-matches'].current,1);assert.equal(result.progress['ten-victories'].current,10);assert.equal(result.progress['fifty-matches'].level,0);
});

test('chronological own-match streaks ignore unrelated matches, and a loss resets the current streak',()=>{
 const day=86400000,s=fixture();s.matches=[game('late-win',now-1000),game('early-win',now-5*day),game('loss',now-4*day,false),game('middle-win',now-3*day),game('another-win',now-2*day)];
 const unrelated=game('unrelated',now-2.5*day,false);unrelated.a=['c','d'];unrelated.b=['e','f'];s.matches.push(unrelated);
 assert.equal(summary(s).progress['three-streak'].current,3);assert.equal(summary(s).progress['three-streak'].unlockedAt,now-1000);
 s.matches=s.matches.map(m=>{const end=now-3600000+Math.round((m.end!-now)/1000);return {...m,start:end-60000,end}});assert.equal(summary(s).progress['three-streak'].current,3);assert.equal(summary(s).progress['three-streak'].unlockedAt,null,'a rare streak badge needs three play dates');
});

test('distinct teammates count once, opponents do not count as partners, and repeated match IDs do not inflate progress',()=>{
 const s=fixture();for(const [i,partner]of ['partner','c','d','e','f','f'].entries())s.matches.push(game('match-'+i,now-10000+i*1000,true,partner));
 assert.equal(summary(s).progress['five-partners'].level,0,'an advanced badge needs a second play date');
 s.matches.push(game('earlier-day',now-86400000),{...s.matches[0]});const result=summary(s);assert.equal(result.progress['five-partners'].current,5);assert.equal(result.progress['five-partners'].unlockedAt,s.matches[4].end);assert.equal(result.progress['first-flight'].current,7);assert.equal(result.progress['ten-matches'].current,2);
});

test('three-game victory counts winners only; valid friendly results still count',()=>{
 const s=fixture(),match=game('three',now-1000);match.games=[{a:21,b:17},{a:16,b:21},{a:21,b:19}];match.scoreA=2;match.scoreB=1;match.monthly=false;match.elo=false;s.matches.push(match);
 const result=achievementSnapshot(s,now);assert.equal(result.p.progress['three-game-victory'].current,1);assert.equal(result.a.progress['three-game-victory'].current,0);assert.equal(result.p.progress['first-victory'].current,1);
});

test('cancelled, forfeit, pending, incomplete, future and malformed results never earn achievements',()=>{
 const s=fixture();for(const status of ['cancelled','forfeit','playing','published','draft'] as const)s.matches.push({...game(status,now-1000),status});
 s.matches.push({...game('incomplete',now-1000),end:null},game('future',now+1000),{...game('tie',now-1000),scoreA:21,scoreB:21},{...game('duplicate-player',now-1000),b:['p','a']},{...game('unknown-event',now-1000),eventId:'missing'});
 assert.equal(summary(s).unlockedCount,0);assert.equal(summary(s).progress['first-flight'].current,0);
});

test('score corrections and voiding recalculate earned badges while historical soft deletion preserves finished facts',()=>{
 const s=fixture();s.matches.push(game('win',now-1000));assert.notEqual(summary(s).progress['first-victory'].unlockedAt,null);
 s.matches[0].scoreA=15;s.matches[0].scoreB=21;s.matches[0].games=[{a:15,b:21}];assert.equal(summary(s).progress['first-victory'].unlockedAt,null);assert.notEqual(summary(s).progress['first-flight'].unlockedAt,null);
 s.events[0].deletedAt=now;assert.notEqual(summary(s).progress['first-flight'].unlockedAt,null);
 s.matches[0].status='cancelled';assert.equal(summary(s).unlockedCount,0);
});

test('member achievement projection does not leak private draft matches, but preserves completed archived results',()=>{
 const s=fixture();s.events[0].status='draft';s.events[0].creatorId='other';s.matches.push(game('hidden',now-1000));
 assert.equal(projectClubState(s,s.accounts[0],'2026-10',2026,now).achievements.p.unlockedCount,0);
 s.events[0].status='ended';s.events[0].deletedAt=now;assert.equal(projectClubState(s,s.accounts[0],'2026-10',2026,now).achievements.p.unlockedCount,2);
});

test('a future completed fact invalidates conditional-read metadata exactly at its unlock boundary',()=>{
 const s=fixture();s.matches.push(game('future',now+60000));assert.equal(summary(s).unlockedCount,0);assert.equal(clubViewValidUntil(s,s.accounts[0],now),now+60000);
 assert.equal(achievementSnapshot(s,now+60000).p.unlockedCount,2);
 s.events[0].deletedAt=now;assert.equal(clubViewValidUntil(s,s.accounts[0],now),now+60000);
});

test('catalog identifiers and assets are unique and every target is attainable',()=>{
 assert.equal(new Set(achievementCatalog.map(a=>a.id)).size,14);assert.equal(new Set(achievementCatalog.map(a=>a.metric)).size,14,'Each theme must measure a distinct direction');for(const a of achievementCatalog){assert.ok(a.target>0);assert.ok(Number.isInteger(a.target))}
});

test('every badge has a real 256px generated WebP asset and the complete collection stays lightweight',()=>{
 let bytes=0;for(const a of achievementCatalog){const path='public/badges/'+a.id+'.webp',data=readFileSync(path);const image=validateImage(new Uint8Array(data),'image/webp');assert.equal(image.width,256);assert.equal(image.height,256);bytes+=statSync(path).size}
 assert.ok(bytes<272*1024,'Badge collection should remain below 272 KiB (256 KiB before 多谢惠顾 made it fourteen)');
});

test('each achievement has five increasing, finite goals matching its first unlock',()=>{
 assert.equal(achievementRanks.length,5);
 const firstDay={'初阶':1,'进阶':2,'珍稀':3} as const;
 for(const a of achievementCatalog){const targets=achievementTargets[a.id],days=achievementParticipationDays[a.id];assert.equal(targets.length,5);assert.equal(days.length,5);assert.equal(targets[0],a.target);assert.equal(days[0],firstDay[a.rarity],a.id+' first play-date requirement follows its rarity');
  for(const [i,target]of targets.entries()){assert.ok(Number.isSafeInteger(target)&&target>0);assert.ok(Number.isSafeInteger(days[i])&&days[i]>0);if(i){assert.ok(target>targets[i-1]);assert.ok(days[i]>days[i-1])}assert.equal(achievementLevel(a.id,target,days[i]),i+1);assert.equal(achievementLevel(a.id,target-1,days[i]),i);assert.equal(achievementLevel(a.id,target,days[i]-1),i);assert.ok(achievementGoal(a.id,target).includes(String(target)))}
 }
 assert.deepEqual(achievementCatalog.filter(a=>achievementParticipationDays[a.id][0]===1).map(a=>a.id),['first-flight','first-victory']);
 for(const a of achievementCatalog){const days=achievementParticipationDays[a.id];assert.ok(days[1]>=4,'silver needs about a month of weekly play');assert.ok(days[2]>=10);assert.ok(days[3]>=20);assert.ok(days[4]>=40)}
});

test('gold needs both sixty completed matches and ten real Madrid play dates',()=>{
 const s=fixture();for(let i=0;i<80;i++)s.matches.push(game('tier-'+String(i).padStart(3,'0'),now-(10-Math.floor(i/8))*86400000+(i%8)*900000));
 const result=summary(s),p=result.progress['first-flight'];assert.equal(result.matchDays,10);assert.equal(p.level,3);assert.equal(p.levelUnlockedAt[1],s.matches[24].end);assert.equal(p.levelUnlockedAt[2],s.matches[72].end);assert.equal(p.levelUnlockedAt[3],null);assert.equal(achievementLevel('first-flight',p.current,result.matchDays),3);
 assert.equal(achievementLevel('first-flight',60,9),2);assert.equal(achievementLevel('first-flight',59,10),2);
 assert.equal(result.totalLevels,Object.values(result.progress).reduce((sum,p)=>sum+p.level,0));assert.equal(achievementLevel('first-flight',2000,40),5);
});

test('搭档胜场先达标，下一天即使输球也应解锁；更正比分后重算达标时刻和最佳搭档',()=>{
 const s=fixture(),day=86400000;
 for(let i=0;i<3;i++)s.matches.push(game('early-'+i,now-2*day+i*900000));
 const next=game('next',now-day,false);
 s.matches.push(next);
 for(let i=0;i<3;i++)s.matches.push(game('late-'+i,now-6000000+i*900000,true,'c'));
 const before=summary(s).progress['ten-victories'];
 assert.equal(before.unlockedAt,next.end);assert.equal(before.partnerId,'partner');
 s.matches[0].status='cancelled';
 const after=summary(s).progress['ten-victories'];
 assert.equal(after.level,1);assert.equal(after.current,3);assert.equal(after.partnerId,'c');
 assert.deepEqual(after.levelUnlockedAt,[s.matches.at(-1)!.end,null,null,null,null]);
});

test('a two-hour eight-game session lights only the two entry badges, even with perfect wins and rotating partners',()=>{
 const s=fixture();for(let i=0;i<8;i++){const mate='mate'+i;for(const id of [mate,'foe'+i,'foe'+(i+8)])s.players.push({id,name:id,ownerId:'',initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''});const m=game('short'+i,now-7200000+(i+1)*900000,true,mate);m.b=['foe'+i,'foe'+(i+8)];if(i<3){m.games=[{a:21,b:15},{a:15,b:21},{a:21,b:17}];m.scoreA=2;m.scoreB=1}s.matches.push(m)}
 const result=summary(s);assert.equal(result.matchDays,1);assert.equal(result.progress['first-flight'].current,8);assert.equal(result.progress['three-streak'].current,8);assert.equal(result.progress['ten-matches'].current,16);assert.equal(result.progress['five-partners'].current,8);assert.equal(result.progress['three-game-victory'].current,3);
 assert.equal(result.unlockedCount,2);assert.equal(result.totalLevels,2);for(const [id,p] of Object.entries(result.progress))assert.equal(p.level,['first-flight','first-victory'].includes(id)?1:0,id);
});

test('repeating many matches on one date cannot substitute for the silver participation requirement',()=>{
 const s=fixture();for(let i=0;i<30;i++)s.matches.push(game('same-day'+i,now-3600000+i*60000));assert.equal(summary(s).progress['first-flight'].level,1);
 s.matches.push(game('day-two',now-86400000),game('day-three',now-2*86400000));assert.equal(summary(s).matchDays,3);assert.equal(summary(s).progress['first-flight'].level,1);
 s.matches.push(game('day-four',now-3*86400000));const result=summary(s);assert.equal(result.matchDays,4);assert.equal(result.progress['first-flight'].level,2);assert.equal(result.progress['first-flight'].levelUnlockedAt[1],s.matches[16].end);
});

test('corrections revoke unsupported streak tiers; a later loss keeps supported lifetime milestones',()=>{
 const s=fixture();for(let i=0;i<15;i++)s.matches.push(game('w'+i,now-(15-i)*86400000));
 assert.equal(summary(s).progress['three-streak'].level,2,'fifteen unbeaten: 3 and 10, not yet 20');s.matches.push(game('lost',now-1000,false));assert.equal(summary(s).progress['three-streak'].level,2);
 Object.assign(s.matches[7],{scoreA:15,scoreB:21,games:[{a:15,b:21}]});const result=summary(s),p=result.progress['three-streak'];assert.equal(p.current,7);assert.equal(p.level,1);assert.equal(p.levelUnlockedAt[1],null);assert.equal(result.progress['first-victory'].level,2);
});

test('the whole collection remains attainable with months of matches, long-term chemistry and hard-won feats',()=>{
 const s=fixture();s.events[0].start=now-90*86400000;for(let i=0;i<20;i++)for(const prefix of ['mate','foe'])s.players.push({id:prefix+i,name:prefix+i,ownerId:'',initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''});
 // 600 matches over 74 days: sixteen on the first day, then eight a day. The first 110 are wins (a 110-match unbeaten
 // run), then thirty rounds of three losses and a win (thirty comebacks), then wins. Won games alternate a rout, a
 // deuce and a plain win; the first fifty are three-game matches; each match lasts 25 minutes.
 for(let i=0;i<600;i++){
  const day=i<16?0:1+Math.floor((i-16)/8),slot=i<16?i:(i-16)%8,end=now-(75-day)*86400000+slot*900000,won=!(i>=110&&i<230&&(i-110)%4<3);
  const m=game('full'+String(i).padStart(3,'0'),end,won,'mate'+(i<200?0:i%20));m.start=end-25*60000;m.b=['foe'+i%20,'foe'+(i+1)%20];
  const win=[[21,8],[22,20],[21,15]][i%3];if(won){m.games=[{a:win[0],b:win[1]}];m.scoreA=win[0];m.scoreB=win[1]}
  if(won&&i<50){m.games=[{a:21,b:15},{a:15,b:21},{a:win[0],b:win[1]}];m.scoreA=2;m.scoreB=1}
  s.matches.push(m);
 }
 // 多谢惠顾 comes from blind-box draws: a hundred 空空如也 spread over the same months, one only in the recent draws.
 const me=s.players.find(x=>x.id==='p')!;me.frameEmpty={count:120,at:Array.from({length:100},(_,i)=>now-80*86400000+i*3600000)};me.frameDraws=[{requestId:'r',box:'classic',at:now-1000,tier:'none'}];
 const p=summary(s);assert.equal(p.matchDays,74);assert.equal(p.progress['thanks-patronage'].current,120);assert.equal(p.progress['three-streak'].current,371,'the last comeback win and the 370 wins after it');assert.equal(p.progress['phoenix-rebirth'].current,30);assert.equal(p.progress['swift-journey'].current,16);assert.equal(p.progress['secluded-cultivation'].current,250);
 assert.equal(p.unlockedCount,achievementCatalog.length);assert.equal(p.totalLevels,achievementCatalog.length*5);for(const [id,result] of Object.entries(p.progress)){assert.equal(result.level,5,id);assert.ok(result.levelUnlockedAt.every(at=>at!==null))}
});

test('feats count won games: routs to ten or fewer, deuce games, comebacks after three losses, the best day and court time',()=>{
 const s=fixture(),day=86400000,at=(d:number,n:number)=>now-d*day+n*900000;
 const played=(id:string,end:number,a:number,b:number,minutes=20)=>{const m=game(id,end,a>b);m.start=end-minutes*60000;m.games=[{a,b}];m.scoreA=a;m.scoreB=b;s.matches.push(m);return m};
 played('rout',at(3,0),21,10);played('not-rout',at(3,1),21,11);played('deuce',at(3,2),22,20);played('lost-deuce',at(3,3),20,22,200);
 played('l1',at(2,0),15,21);played('l2',at(2,1),15,21);played('back',at(2,2),21,17);
 for(let i=0;i<5;i++)played('day'+i,at(1,i),21,16);
 const three=game('three-games',at(1,6),true);three.games=[{a:21,b:5},{a:12,b:21},{a:22,b:20}];three.scoreA=2;three.scoreB=1;s.matches.push(three);
 let p=summary(s).progress;
 assert.equal(p['thunder-rout'].current,2,'21:10 and the 21:5 game of a three-game match; 21:11 is not a rout');assert.equal(p['endless-duel'].current,2,'22:20 wins only, a lost deuce game does not count');
 assert.equal(p['phoenix-rebirth'].current,1,'a win after three losses in a row (the lost deuce game, then two more)');assert.equal(p['swift-journey'].current,6,'five wins and the three-game win on one day');
 assert.equal(p['secluded-cultivation'].current,Math.floor((11*20+90+10)/60),'at most 90 minutes per match');
 s.matches.find(m=>m.id==='l1')!.status='cancelled';p=summary(s).progress;assert.equal(p['phoenix-rebirth'].current,0,'voiding a loss undoes the comeback');
});

test('rank frames are real generated WebP assets and are shared across every achievement theme',()=>{
 let bytes=0;for(let level=1;level<=5;level++){const file='public'+rankImage(level),data=readFileSync(file),image=validateImage(new Uint8Array(data),'image/webp');assert.equal(image.width,384);assert.equal(image.height,384);bytes+=data.byteLength}
 assert.ok(bytes<384*1024,'Shared rank ornaments should remain below 384 KiB');
});

test('consistency counts Madrid calendar dates, including midnight boundaries, not UTC days or number of events',()=>{
 const s=fixture();s.events[0].start=now-4*86400000;
 const ends=['2026-10-03T21:50:00Z','2026-10-03T22:10:00Z','2026-10-04T21:59:00Z'].map(Date.parse);
 s.matches=ends.map((end,i)=>game('date'+i,end,false));
 s.events.push({...s.events[0],id:'event-two'});s.matches.push({...game('other-event',ends[2]),eventId:'event-two'});
 s.matches.push({...game('cancelled-date',now-1000),status:'cancelled'},game('future-day',now+86400000));
 let result=summary(s);assert.equal(result.progress['first-flight'].current,4);assert.equal(result.progress['fifty-matches'].current,2);assert.equal(result.progress['fifty-matches'].level,0);assert.equal(result.progress['fifty-matches'].unlockedAt,null);
 const third=Date.parse('2026-10-05T08:00:00Z');s.matches.push(game('third-date',third,false));result=summary(s);assert.equal(result.matchDays,3);assert.equal(result.progress['fifty-matches'].level,1);assert.equal(result.progress['fifty-matches'].unlockedAt,third);
});

test('opponent breadth counts only distinct defeated opposing players, across either team side',()=>{
 const s=fixture();const first=game('first',now-6000),repeat=game('repeat',now-5000),loss=game('lost',now-4000,false);loss.b=['c','d'];
 const different=game('different',now-3000);different.b=['c','e'];
 const otherSide=game('other-side',now-2000);otherSide.a=['a','b'];otherSide.b=['p','c'];otherSide.scoreA=15;otherSide.scoreB=21;otherSide.games=[{a:15,b:21}];
 const earlier=game('earlier-date',now-86400000,false);earlier.b=['c','d'];
 s.matches=[earlier,first,repeat,loss,different,otherSide,{...first}];const result=summary(s);
 assert.equal(result.progress['ten-matches'].current,4);assert.equal(result.progress['ten-matches'].level,1);assert.equal(result.progress['ten-matches'].levelUnlockedAt[0],different.end);assert.equal(result.progress['ten-matches'].levelUnlockedAt[1],null);
 assert.equal(result.progress['first-victory'].current,4);assert.equal(result.progress['first-flight'].current,6);
 different.status='cancelled';assert.equal(summary(s).progress['ten-matches'].current,2);assert.equal(summary(s).progress['ten-matches'].level,0);
});

test('partner chemistry tracks the best individual partner rather than combining all wins or teammate breadth',()=>{
 const s=fixture();for(const [i,partner]of ['partner','c','partner','c','d'].entries())s.matches.push(game('partner'+i,now-10000+i*1000,true,partner));
 let result=summary(s);assert.equal(result.progress['first-victory'].current,5);assert.equal(result.progress['five-partners'].current,3);assert.equal(result.progress['ten-victories'].current,2);assert.equal(result.progress['ten-victories'].partnerId,'partner');
 const third=game('third-c',now-1000,true,'c');s.matches.push(third);result=summary(s);assert.equal(result.progress['ten-victories'].current,3);assert.equal(result.progress['ten-victories'].partnerId,'c');assert.equal(result.progress['ten-victories'].levelUnlockedAt[1],null);
 third.scoreA=15;third.scoreB=21;third.games=[{a:15,b:21}];result=summary(s);assert.equal(result.progress['ten-victories'].current,2);assert.equal(result.progress['ten-victories'].partnerId,'partner');assert.equal(result.progress['ten-victories'].levelUnlockedAt[1],null);
});

test('silver partner chemistry is one partner record across five play dates, not combined wins',()=>{
 const s=fixture();for(let i=0;i<10;i++)s.matches.push(game('chemistry'+i,now-(5-Math.floor(i/2))*86400000+(i%2)*900000));const p=summary(s);assert.equal(p.matchDays,5);assert.equal(p.progress['ten-victories'].current,10);assert.equal(p.progress['ten-victories'].level,2);assert.equal(p.progress['ten-victories'].levelUnlockedAt[0],s.matches[2].end);assert.equal(p.progress['ten-victories'].levelUnlockedAt[1],s.matches[8].end);
 s.matches[8].status='cancelled';s.matches[9].status='cancelled';const fewer=summary(s);assert.equal(fewer.matchDays,4);assert.equal(fewer.progress['ten-victories'].current,8);assert.equal(fewer.progress['ten-victories'].level,1);
});

test('多谢惠顾 counts 空空如也 draws, dated by the later of the draw and the play days its stage needs',()=>{
 const s=fixture(),day=86400000,me=s.players.find(p=>p.id==='p')!;
 // Two play dates: the second, two days ago, is what 进阶 badges wait for.
 s.matches.push(game('day1',now-5*day),game('day2',now-2*day));
 const draw=(at:number,i:number)=>({requestId:'d'+i,box:'classic' as const,at,tier:'none' as const});
 me.frameDraws=[draw(now-10*day,1)];
 let p=summary(s).progress['thanks-patronage'];
 assert.equal(p.current,1,'a 空空如也 kept only in the recent draws still counts');assert.equal(p.level,1);
 assert.equal(p.unlockedAt,now-2*day,'drawn before the second play date: the stage waits for it');
 me.frameEmpty={count:10,at:[now-10*day,...Array.from({length:9},(_,i)=>now-day+i*1000)]};
 p=summary(s).progress['thanks-patronage'];
 assert.equal(p.current,10,'the same draw kept in both places counts once');assert.equal(p.level,1,'灵品 also needs five play dates');
 for(let d=3;d<=6;d++)s.matches.push(game('more'+d,now-d*day-3600000));
 p=summary(s).progress['thanks-patronage'];assert.equal(p.level,2);assert.equal(p.levelUnlockedAt[1],now-day+8000,'the tenth 空空如也 came after the fifth play date');
 me.frameEmpty={count:11,at:[...me.frameEmpty.at,now+60000]};
 assert.equal(summary(s).progress['thanks-patronage'].current,11);assert.equal(summary(s).progress['thanks-patronage'].level,2,'a future draw time dates nothing');
 const view=projectClubState(s,s.accounts[0],'2026-10',2026,now);
 assert.equal(view.achievements.p.progress['thanks-patronage'].level,2);
 assert.ok(!Object.hasOwn(view.players.find(x=>x.id==='p')!,'frameEmpty'),'the raw draw times stay out of the public player list');
 assert.equal(achievementGoal('thanks-patronage',30),'机缘匣累计开出 30 次空空如也');
});
