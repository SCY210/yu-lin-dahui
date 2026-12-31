import {test} from 'node:test';
import assert from 'node:assert/strict';
import {apply} from '../lib/domain/commands';
import {propose} from '../lib/domain/grouping';
import {newbieGuestHostPairs,oddsDraw,type PairingOdds} from '../lib/domain/pairing-odds';
import {emptyState,type Event,type State} from '../lib/domain/types';

// 萌新来宾和带他来的人 (docs/PAIRING_ODDS.md): when few newbies are present, a guest at 凡人 or 炼气 gets an extra 20%
// chance to partner the member who brought them. Fictional data only.
const now=Date.parse('2030-10-10T17:00:00Z');
type Person={id:string;rating:number;female?:boolean;guestOf?:string;level?:number};
const partners=(m:{a:string[];b:string[]},x:string,y:string)=>[m.a,m.b].some(t=>t.includes(x)&&t.includes(y));

/** One activity with one court. Members have their own account; a guest is owned by its host's account. */
function club(people:Person[]){
 const s=emptyState();s.settings.initialized=true;s.settings.ownerAccountId='account-host';
 const e:Event={id:'event',creatorId:'account-host',title:'虚构活动',start:now-3600000,end:now+3*3600000,venue:'球馆',address:'',capacity:people.length,signupDeadline:now,cancelDeadline:now-86400000,note:'',status:'open',attendanceMode:'automatic',courtMode:'equal',ballMode:'equal'};
 s.events.push(e);
 people.forEach((p,i)=>{
  const guest=p.guestOf!==undefined;
  s.players.push({id:p.id,name:'Fictional '+p.id,ownerId:guest?'account-'+p.guestOf:'account-'+p.id,initialRating:p.rating,rating:p.rating,ratedGames:0,enabled:true,ratingReason:'',...(guest?{guestEventId:e.id,guestLevels:[{at:0,level:p.level??700}],guestGender:p.female?'female' as const:'male' as const}:{}),...(!guest&&p.female?{profile:{gender:'female'}}:{})} as never);
  if(!guest)s.accounts.push({id:'account-'+p.id,email:'',role:i?'member':'admin',playerId:p.id});
  s.registrations.push({id:'reg-'+p.id,eventId:e.id,playerId:p.id,sequence:i,status:'confirmed',arrival:e.start,departure:e.end,note:'',cancelRequested:false,courtExempt:{mode:'none',reason:''},ballExempt:{mode:'none',reason:''}});
 });
 s.bookings.push({id:'court',eventId:e.id,name:'场地',start:e.start,end:e.end,pricing:'total',cents:1000});
 return {s,e};
}
// The host is not the strongest, so balance alone pairs the guest with the 1100 player, never with the host.
const usual:Person[]=[{id:'host',rating:1000},{id:'guest',rating:700,guestOf:'host'},{id:'strong',rating:1100},{id:'other',rating:950}];
const rating=(s:State)=>(id:string)=>s.players.find(p=>p.id===id)!.rating;
const planned=(s:State,e:Event,runs=400)=>{let n=0;for(let seed=1;seed<=runs;seed++)if(partners(propose(s,e,e.start,15,seed).courts[0],'guest','host'))n++;return n/runs};

test('凡人和炼气来宾只在其他萌新不到 3 人、带他来的人也在场时才有加成',()=>{
 const pairs=(people:Person[],present=people.map(p=>p.id))=>{const {s}=club(people);return newbieGuestHostPairs(s,present,rating(s),now)};
 assert.deepEqual(pairs(usual),[['guest','host']]);
 assert.deepEqual(pairs(usual.map(p=>p.id==='guest'?{...p,level:550}:p)),[['guest','host']]);
 assert.deepEqual(pairs(usual,['guest','strong','other']),[],'the host is not here');
 assert.deepEqual(pairs(usual.map(p=>p.id==='guest'?{...p,level:850}:p)),[],'a guest at 筑基 is not a 萌新');
 const newbies=(n:number):Person[]=>[...usual,...Array.from({length:n},(_,i)=>i%2?{id:'m'+i,rating:800}:{id:'g'+i,rating:700,guestOf:'strong'})];
 assert.deepEqual(pairs(newbies(2)).filter(([g])=>g==='guest'),[['guest','host']],'two other newbies and the guest are only three: still a boost');
 assert.deepEqual(pairs(newbies(3)),[],'three other newbies (练气 members and 萌新 guests) can make a doubles game of their own');
 assert.deepEqual(pairs(usual.map(p=>p.id==='host'?{...p,rating:800}:p)),[['guest','host']],'a 练气 host counts among the others, and one is fewer than three');
});

test('抽中 20% 时只留两人同队的分法；宗主或副宗主设过这两人的临时概率时以设置为准',()=>{
 const four=['guest','host','strong','other'],pair=[['guest','host']] as const;
 const hit=oddsDraw(undefined,four,()=>.1,undefined,pair);
 assert.equal(hit.boosted,true);assert.deepEqual(hit.splits,[[['guest','host'],['strong','other']]]);
 const miss=oddsDraw(undefined,four,()=>.5,undefined,pair);
 assert.equal(miss.boosted,false);assert.equal(miss.splits.length,3,'not drawn: the usual pairing decides');
 const odds:PairingOdds={eventId:'event',defaults:[{players:['guest'],targets:['host'],percent:0}],conditions:[]};
 const ruled=oddsDraw(odds,four,()=>.1,undefined,pair);
 assert.equal(ruled.boosted,false);assert.ok(ruled.splits.every(split=>!split.some(t=>t.includes('guest')&&t.includes('host'))),'the set 0% wins');
});

test('预排：萌新来宾和带他来的人同队约 20%，即使这一局分差变大；不是他带来的就没有加成',()=>{
 const {s,e}=club(usual);
 const rate=planned(s,e);
 assert.ok(rate>.13&&rate<.27,'about 20% partners, got '+rate);
 // Someone else brought the guest: no boost, and balance never pairs them.
 const stranger=club([...usual.map(p=>p.id==='guest'?{...p,guestOf:'nobody'}:p)]);
 stranger.s.accounts.push({id:'account-nobody',email:'',role:'member',playerId:'absent'});
 assert.equal(planned(stranger.s,stranger.e,100),0,'without the boost balance pairs the guest with the strongest');
});

test('性别保护仍然优先：两人同队会让两位女生对两位男生时不执行',()=>{
 const {s,e}=club([{id:'host',rating:1000,female:true},{id:'guest',rating:700,guestOf:'host',female:true},{id:'strong',rating:1100},{id:'other',rating:950}]);
 assert.equal(planned(s,e,200),0);
});

test('实时排场：开局时也按约 20% 让萌新来宾和带他来的人同队',async()=>{
 let together=0;const runs=200;
 for(let i=0;i<runs;i++){
  const {s,e}=club(usual),at=now+i*61000;
  await apply(s,s.accounts[0],'liveStart',{eventId:e.id},at);
  if(partners(s.matches.find(m=>m.status==='playing')!,'guest','host'))together++;
 }
 assert.ok(together/runs>.12&&together/runs<.3,'about 20% partners, got '+together/runs);
});
