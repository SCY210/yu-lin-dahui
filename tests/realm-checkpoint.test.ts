import test from 'node:test';
import assert from 'node:assert/strict';
import {coinFixture,coinEvent,coinMatch,coinEpoch as at} from './helpers/automatic-coins-fixture';
import {isRatedMatch,realmProgress,realmPolicy,replayRealmScores,replayWithLedger,type RealmReplayCache} from '../lib/domain/realm-rating';
import {settledMatchFilter} from '../lib/domain/event-lifecycle';
import {ratingAdjustments} from '../lib/domain/point-grants';
import type {State} from '../lib/domain/types';

const hour=3600000,half=hour/2;
function fixture(){
 const s=coinFixture(),past=coinEvent(s,'past',at-hour),live=coinEvent(s,'live',at+hour);
 coinMatch(s,past,'old');
 coinMatch(s,live,'playing',{games:[{a:21,b:15},{a:17,b:21},{a:21,b:19}]});
 return {s,past,live};
}

// 独立走两次原有回放，一次结算、一次实时，核对每一局、每个球友及待结算分。
function check(s:State,now:number,cache:RealmReplayCache){
 const {ledger,live}=replayWithLedger(s,now,cache);
 const settled=settledMatchFilter(s,now),adjustments=ratingAdjustments(s);
 const all=replayRealmScores(s,m=>isRatedMatch(m,now),settled,realmPolicy.doubles,now,adjustments);
 const done=replayRealmScores(s,m=>isRatedMatch(m,now)&&settled(m),()=>true,realmPolicy.doubles,now,adjustments);
 assert.deepEqual(live,all);
 for(const [id,r] of done.rows){
  const games=all.games.filter(g=>g.playerId===id),pendingGames=games.filter(g=>!g.settled).length;
  assert.deepEqual(ledger.byPlayer.get(id)??[],games);
  assert.deepEqual(ledger.snapshot.get(id),{...realmProgress(r.score,r.held),ratedGames:r.games,wins:r.wins,losses:r.losses,
   placement:r.games<realmPolicy.placementGames,pendingGames,pendingChange:pendingGames?all.rows.get(id)!.score-r.score:0});
 }
 return live;
}

test('新增比赛复用结算段，不共享可写行；结束、修改历史比分和起始分都会重新算',()=>{
 const {s,live}=fixture(),now=at+half,cache:RealmReplayCache={};
 const before=check(s,now,cache),first=before.games[0];
 assert.ok(Object.isFrozen(first));
 before.rows.get('p0')!.score=-999;before.games.pop();
 coinMatch(s,live,'later',{start:at+half,end:at+half+1000});
 const next=check(s,now+2000,cache);
 assert.equal(next.games[0],first);assert.ok(next.games.some(g=>g.matchId==='later'&&!g.settled));
 s.matches[0].games=[{a:14,b:21}];
 const changed=check(s,now+3000,cache);
 assert.notEqual(changed.games[0],first);
 s.players[0].startScore=1125;
 const seeded=check(s,now+4000,cache);
 assert.notEqual(seeded.games[0],changed.games[0]);
 assert.ok(check(s,live.end,cache).games.every(g=>g.settled));
 check(s,live.end+180*24*hour,cache);
 check(s,now,cache);
});

test('来宾水平、调分时刻和资格改变不复用旧分，前后回拨仍然有效',()=>{
 const {s,live}=fixture(),cache:RealmReplayCache={};
 const guest=s.players[1];s.accounts=s.accounts.filter(a=>a.playerId!==guest.id);
 guest.ownerId='owner';guest.guestLevels=[{at:at-3*hour,level:850}];
 s.audits.push({id:'extra',at:at+1000,actor:'owner',action:'grantPoints',reason:'调整',changes:{playerId:'p0',period:'2035-01',points:0,rating:20,reason:'修为调整'}});
 const old=check(s,at+half,cache);
 guest.guestLevels[0].level=1150;
 const changed=check(s,at+half,cache);
 assert.notEqual(old.games[0],changed.games[0]);
 s.audits[0].at=at-3*hour;
 assert.notEqual(check(s,at+half,cache).games[0],changed.games[0]);
 s.events[0].ranked=false;check(s,at+half,cache);
 s.events[0].ranked=true;check(s,at+half,cache);
 s.matches[0].status='forfeit';s.matches[0].noShow=['p0'];check(s,at+half,cache);
 check(s,live.end,cache);
});
test('未结算活动中途夹有已结算比赛，使用独立回放',()=>{
 const {s}=fixture(),cache:RealmReplayCache={};
 const original=check(s,at+half,cache);
 const other=coinEvent(s,'overlap',at+half-1);
 coinMatch(s,other,'middle',{start:at+17*60000,end:at+20*60000});
 const mixed=check(s,at+half,cache);
 assert.notEqual(mixed.games[0],original.games[0]);
 assert.deepEqual(mixed.games.filter(g=>g.playerId==='p0').map(g=>g.settled),[true,false,false,false,true]);
});
