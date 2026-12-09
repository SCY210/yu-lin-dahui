import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState} from '../lib/domain/types';
import {apply} from '../lib/domain/commands';
import {bookingRows} from '../lib/domain/booking-signups';
import {remindersForChange} from '../lib/reminder-contract';

// docs/court-signup.md「预先接龙」：创建活动时直接帮人接上各片场地自己的时段。
const hour=3600000,start=Date.parse('2027-05-08T14:00:00Z'),end=start+4*hour,now=start-5*24*hour;
function fixture(){
 const s=emptyState();s.settings.initialized=true;
 for(let i=0;i<8;i++){const id='p'+i;s.accounts.push({id:'a'+i,playerId:id,role:'member',email:''});s.players.push({id,name:'虚构球友'+i,ownerId:'a'+i,enabled:true,initialRating:1000,rating:1000,ratedGames:0,ratingReason:''})}
 return s;
}
const event=(presign:unknown,extra:Record<string,unknown>={})=>({title:'虚构预先接龙',matchFormat:'doubles',start,end,venue:'虚构球馆',address:'',capacity:2,cancelDeadline:start-24*hour,note:'',status:'open',
 bookings:[{name:'1号场',start,end:start+2*hour,pricing:'hourly',cents:690,advancedBy:'p1'},{name:'2号场',start,end,pricing:'hourly',cents:690},{name:'1号场',start:start+2*hour,end,pricing:'hourly',cents:690,advancedBy:'p2'}],
 presign,...extra});

test('创建活动时按场地预先接龙：各接自己那一段时间，按顺序先到先得，超出上限候补；被代接的人收到提醒，创建者自己不收',async()=>{
 const s=fixture(),before=structuredClone(s);
 await apply(s,s.accounts[0],'event',event([{name:'1号场',start,end:start+2*hour,playerIds:['p1','p0','p3']},{name:'2号场',start,end,playerIds:['p4','p5']},{name:'1号场',start:start+2*hour,end,playerIds:['p2']}]),now);
 const e=s.events.at(-1)!,courts=s.bookings.filter(b=>b.eventId===e.id);
 assert.equal(courts.length,3);
 const court=(name:string,at:number)=>courts.find(b=>b.name===name&&b.start===at)!;
 const rows=(b:{id:string})=>bookingRows(s,b.id).sort((x,y)=>x.sequence-y.sequence).map(r=>[r.playerId,r.status,(r.arrival-start)/hour,(r.departure-start)/hour]);
 assert.deepEqual(rows(court('1号场',start)),[['p1','confirmed',0,2],['p0','confirmed',0,2],['p3','waitlist',0,2]]);
 assert.deepEqual(rows(court('2号场',start)),[['p4','confirmed',0,4],['p5','confirmed',0,4]]);
 assert.deepEqual(rows(court('1号场',start+2*hour)),[['p2','confirmed',2,4]]);
 const notices=remindersForChange(s,before,'a0','create',now).filter(n=>n.kind==='registration');
 assert.deepEqual(notices.map(n=>n.accountIds[0]).sort(),['a1','a2','a3','a4','a5']);
 assert.ok(notices.every(n=>n.title==='传音符：道友代你接龙'));
});

test('草稿活动预先接龙不发提醒；同一人重叠时段、找不到的场地和比赛都拒绝创建',async()=>{
 const draft=fixture(),quiet=structuredClone(draft);
 await apply(draft,draft.accounts[0],'event',event([{name:'2号场',start,end,playerIds:['p4']}],{status:'draft'}),now);
 assert.equal(bookingRows(draft,draft.bookings.find(b=>b.name==='2号场')!.id).length,1);
 assert.deepEqual(remindersForChange(draft,quiet,'a0','draft',now).filter(n=>n.kind==='registration'),[]);
 await assert.rejects(()=>apply(fixture(),fixture().accounts[0],'event',event([{name:'1号场',start,end:start+2*hour,playerIds:['p5']},{name:'2号场',start,end,playerIds:['p5']}]),now),/预先接龙 · 虚构球友5：你已报名其他场地的重叠时段/);
 await assert.rejects(()=>apply(fixture(),fixture().accounts[0],'event',event([{name:'3号场',start,end,playerIds:['p5']}]),now),/预先接龙的场地时段不存在/);
 await assert.rejects(()=>apply(fixture(),fixture().accounts[0],'event',event([{name:'2号场',start,end,playerIds:['p5']}],{tournament:true}),now),/比赛用整场报名/);
});

test('预先接龙超出一片场地上限时，同球馆同时段还有空位的场地会接上（候补跨场地递补）',async()=>{
 const s=fixture(),before=structuredClone(s);
 await apply(s,s.accounts[0],'event',event([{name:'1号场',start,end:start+2*hour,playerIds:['p1','p0','p3']},{name:'2号场',start,end,playerIds:['p4']}]),now);
 const e=s.events.at(-1)!,courts=s.bookings.filter(b=>b.eventId===e.id),two=courts.find(b=>b.name==='2号场')!;
 assert.deepEqual(bookingRows(s,two.id).sort((x,y)=>x.sequence-y.sequence).map(r=>[r.playerId,r.status,(r.arrival-start)/hour,(r.departure-start)/hour]),[['p4','confirmed',0,4],['p3','confirmed',0,2]]);
 const notice=remindersForChange(s,before,'a0','create',now).find(n=>n.accountIds[0]==='a3')!;
 assert.equal(notice.title,'传音符：道友代你接龙');assert.equal(notice.bookingId,two.id);
});
