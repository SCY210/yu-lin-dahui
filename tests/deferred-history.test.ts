import {test} from 'node:test';
import assert from 'node:assert/strict';
import {projectClubState} from '../lib/club-view';
import {clearSharedClubValues} from '../lib/club-view-shared';
import {deferHistory,historyCutoff,historyWindowDays} from '../lib/domain/deferred-history';
import {scopePending} from '../lib/client/club-scope';
import {month,type State} from '../lib/domain/types';
import {largeClub} from './helpers/large-club-fixture';

// 历史按需 (lib/domain/deferred-history.ts): the full club view sends rounds and matches only for activities that ended
// within 30 days; an older activity's come with its own activity read. These tests check what is left out and what
// always stays, that boards and stats are still computed from all history, and that the page waits for the scoped read.
const day=24*3600e3;
type View={matches:State['matches'];rounds:State['rounds'];historyDeferred?:string[];activityScope?:string;social:unknown;leaderboard:unknown;quarterlyLeaderboard:unknown;achievements:unknown};
const project=(s:State,id:string,at:number,activityId?:string)=>{const period=month(at);return projectClubState(structuredClone(s),s.accounts.find(a=>a.id===id)!,period,Number(period.slice(0,4)),at,activityId?{revision:s.revision,activityId}:undefined) as unknown as View};

test('the cutoff is a whole UTC day, the window before it',()=>{
 const now=Date.UTC(2026,11,10,15,30);
 assert.equal(historyCutoff(now),Date.UTC(2026,11,10)-historyWindowDays*day);
 assert.equal(historyCutoff(Date.UTC(2026,11,10,23,59)),historyCutoff(now),'the same all day');
});

test('old activities leave out finished matches and their rounds; unscored, playing and challenged ones stay',()=>{
 const now=Date.UTC(2026,11,10),old=now-60*day,recent=now-5*day;
 const ev=(id:string,end:number,status:State['events'][number]['status']='ended')=>({id,end,status}) as State['events'][number];
 const match=(id:string,eventId:string,roundId:string,status:State['matches'][number]['status']='complete')=>({id,eventId,roundId,status}) as State['matches'][number];
 const round=(id:string,eventId:string)=>({id,eventId}) as State['rounds'][number];
 const s={events:[ev('old',old),ev('new',recent),ev('draft',old,'draft')],
  rounds:[round('r1','old'),round('r2','old'),round('r3','old'),round('r4','new'),round('r5','draft')],
  matches:[match('m1','old','r1'),match('m2','old','r2','published'),match('m3','old','r3'),match('m4','old','r1','cancelled'),match('m5','new','r4'),match('m6','draft','r5')],
  challenges:[{sourceMatchId:'m3'}] as State['challenges']};
 const d=deferHistory(s,now);
 assert.deepEqual(d.matches.map(m=>m.id),['m2','m3','m5','m6']);
 assert.deepEqual(d.rounds.map(r=>r.id),['r2','r3','r4','r5']);
 assert.deepEqual(d.eventIds,['old']);
 const none=deferHistory({...s,events:[ev('old',now-day),ev('new',recent)]},now);
 assert.equal(none.matches,s.matches,'nothing old: the same arrays');assert.deepEqual(none.eventIds,[]);
});

test('the full view leaves out old history, still ranks from all of it, and an activity read has it all',()=>{
 clearSharedClubValues();
 const {s,at}=largeClub(36,24),cutoff=historyCutoff(at),viewer='p5';
 const old=s.events.filter(e=>e.end<cutoff&&e.status!=='draft').map(e=>e.id);
 assert.ok(old.length>5,'the fixture spans more than the window');
 const full=project(s,viewer,at),again=project(s,viewer,at);
 assert.deepEqual(full.historyDeferred,old.filter(id=>s.matches.some(m=>m.eventId===id)).sort());
 assert.ok(full.matches.every(m=>!old.includes(m.eventId)||m.status!=='complete'),'finished old matches are left out');
 assert.ok(full.matches.length<s.matches.length/2,`${full.matches.length} of ${s.matches.length} matches sent`);
 assert.deepEqual(full,again,'the same answer every time');
 const oldest=old[0],scoped=project(s,viewer,at,oldest);
 assert.equal(scoped.activityScope,oldest);
 assert.equal(scoped.historyDeferred,undefined);
 assert.equal(scoped.matches.filter(m=>m.eventId===oldest).length,s.matches.filter(m=>m.eventId===oldest).length,'the activity read has all its matches');
 assert.equal(scoped.rounds.length,s.rounds.filter(r=>r.eventId===oldest).length);
 clearSharedClubValues();
});

test('boards and social stats do not change when history is left out of the view',()=>{
 clearSharedClubValues();
 const {s,at}=largeClub(36,24),viewer='p5';
 const view=project(s,viewer,at);
 // Move every activity inside the window: nothing is left out, and everything computed must be the same.
 const shifted=structuredClone(s);for(const e of shifted.events)if(e.end<historyCutoff(at))e.end=historyCutoff(at)+1;
 clearSharedClubValues();
 const kept=project(shifted,viewer,at);
 assert.equal(kept.historyDeferred,undefined);
 assert.deepEqual(view.leaderboard,kept.leaderboard);
 assert.deepEqual(view.quarterlyLeaderboard,kept.quarterlyLeaderboard);
 clearSharedClubValues();
});

test('a page waits for an older activity\'s own read, and never for one the full view has',()=>{
 const full={historyDeferred:['old']};
 assert.equal(scopePending(full,'old'),true);
 assert.equal(scopePending(full,'new'),false);
 assert.equal(scopePending(full,''),false);
 assert.equal(scopePending({activityScope:'old'},'old'),false);
 assert.equal(scopePending({activityScope:'old'},''),true);
 assert.equal(scopePending(null,'old'),false);
});
