import {club} from './performance-fixture';
import {activateAutomaticCoins,reconcileAutomaticCoins} from '../../lib/domain/automatic-coins';
import {mergeStrengthRating} from '../../lib/domain/ranking';
import type {Event,Registration,State,TreasureOrder} from '../../lib/domain/types';
import type {PetHolding} from '../../lib/domain/pet-catalog';

const minute=60000,hour=60*minute,day=24*hour;

/** A fictional club at or above production scale: `members` accounts, two activities a week for `activities`
 * activities (20 matches each), guests, fees, MVP votes, seasons, an audit trail, settled coins, shop orders
 * (gifts, 传音玉简, 化名符), talismans and pets. Every name and id is generated; nothing comes from real records.
 * The last activity is still running at `live`, and one more is open for signups after it. */
export function largeClub(activities=208,members=80){
 const {s}=club(activities,members);
 let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
 const pick=<T>(list:readonly T[])=>list[Math.floor(rnd()*list.length)];
 for(const id of ['p1','p2','p3'])s.accounts.find(a=>a.id===id)!.role='admin';
 for(const p of s.players)p.profile={years:Math.floor(rnd()*10),hand:'right',preference:'doubles',style:'',equipment:'',phone:'600'+p.id.slice(1).padStart(6,'0'),motto:'虚构座右铭'};
 const past=s.events.slice(0,-1),live=s.events.at(-1)!;
 // Make the last activity a running one: later rounds are still to be played.
 const liveRounds=new Set(s.rounds.filter(r=>r.eventId===live.id).slice(5).map(r=>r.id));
 for(const r of s.rounds)if(liveRounds.has(r.id))r.status='published';
 for(const m of s.matches)if(liveRounds.has(m.roundId)){m.status='published';m.scoreA=null;m.scoreB=null;m.games=[];m.end=null;m.start=null}
 const at=live.start+70*minute;
 // An upcoming activity open for signups.
 const next:Event={...live,id:'e-next',title:'下周活动',start:live.start+7*day,end:live.end+7*day,signupDeadline:live.start+7*day-2*hour,cancelDeadline:live.start+6*day,status:'open'};
 s.events.push(next);s.bookings.push({id:'b-next',eventId:next.id,name:'1号场',start:next.start,end:next.end,pricing:'total',cents:2000});
 for(const p of s.players.slice(0,18))s.registrations.push({id:'next-'+p.id,eventId:next.id,playerId:p.id,sequence:1,status:'confirmed',arrival:next.start,departure:next.end,note:'',cancelRequested:false,courtExempt:{mode:'none',reason:''},ballExempt:{mode:'none',reason:''},registeredAt:at-day} as Registration);
 // Guests brought by members, one or two per activity.
 past.forEach((e,i)=>{if(i%2)return;const id='guest-'+e.id;s.players.push({id,name:'客人'+i,ownerId:'p'+(1+i%(members-1)),initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:'',guestEventId:e.id});
  s.registrations.push({id:'reg-'+id,eventId:e.id,playerId:id,sequence:2,status:'confirmed',arrival:e.start,departure:e.end,note:'朋友',cancelRequested:false,courtExempt:{mode:'none',reason:''},ballExempt:{mode:'none',reason:''}} as Registration)});
 // Balls, fees, payments and MVP votes for every finished activity.
 for(const e of past){
  s.costs.push({id:'cost-'+e.id,eventId:e.id,type:'ball',name:'羽毛球',pricing:'tube',cents:2400,tubeCount:1,used:1,start:null,end:null,bearer:'members',advancedBy:'p0'});
  const players=s.registrations.filter(r=>r.eventId===e.id).map(r=>r.playerId);
  const bills=players.map(playerId=>({playerId,court:300,ball:170,other:0,total:470,minutes:180}));
  s.settlements.push({id:'settle-'+e.id,eventId:e.id,version:1,created:e.end+hour,reason:'活动结算',confirmed:true,total:bills.length*470,subsidy:0,unallocated:0,bills,detail:[{type:'court',name:'1号场',start:e.start,end:e.end,cents:2000,shares:Object.fromEntries(players.map(id=>[id,300])),subsidy:0,unallocated:0,estimated:false}],transfers:players.filter(id=>id!=='p0').map(from=>({from,to:'p0',cents:470})),collector:'p0'});
  for(const playerId of players)if(rnd()<.9)s.payments.push({id:'pay-'+e.id+playerId,eventId:e.id,playerId,cents:470,method:'transfer',at:e.end+day,reason:'',actor:playerId,to:'p0'});
  for(const voter of players.slice(0,6))s.awardVotes.push({id:'vote-'+e.id+voter,eventId:e.id,voterId:voter,playerId:pick(players),category:'mvp',at:e.end+hour});
 }
 for(let m=0;m<26;m++){const d=new Date(Date.UTC(2026,6+m,1));s.seasons.push({id:d.toISOString().slice(0,7),rules:{...s.settings.rules}})}
 // Ratings and automatic coins, settled as on every load after an activity ends.
 mergeStrengthRating(s,at);activateAutomaticCoins(s,s.events[0].start-day);reconcileAutomaticCoins(s,at);
 // Shop: products, gifts between members, 传音玉简 and 化名符 orders, plus redemptions.
 s.treasureProducts.push({id:'prod-gift',name:'虚构礼物',description:'',price:50,stock:999,kind:'gift',active:true,created:0,updated:0},
  {id:'prod-horn',name:'传音玉简',description:'',price:30,stock:999,kind:'horn',active:true,created:0,updated:0,hornSpecs:[{hours:24,price:30}]},
  {id:'prod-alias',name:'化名符',description:'',price:60,stock:999,kind:'alias',active:true,created:0,updated:0,hornSpecs:[{hours:72,price:60}]});
 const balance=new Map<string,number>();for(const row of s.treasureLedger)balance.set(row.playerId,row.balance);
 for(const p of s.players.filter(p=>!p.guestEventId)){const b=(balance.get(p.id)??0)+100000;balance.set(p.id,b);s.treasureLedger.push({id:'grant-'+p.id,playerId:p.id,delta:100000,balance:b,kind:'grant',reason:'虚构开户',actor:'p0',at:s.events[0].start-hour,requestId:'grant-'+p.id})}
 const order=(i:number,o:Partial<TreasureOrder>)=>{const buyer='p'+(1+i%(members-1)),created=s.events[Math.min(past.length-1,Math.floor(i*past.length/600))].end+hour;
  const full={id:'order-'+i,playerId:buyer,accountId:buyer,productId:'prod-gift',productName:'虚构礼物',kind:'gift',price:50,quantity:1,total:50,status:'fulfilled',created,updated:created,requestId:'req-order-'+i,...o} as TreasureOrder;
  s.treasureOrders.push(full);const b=(balance.get(buyer)??0)-full.total;balance.set(buyer,b);
  s.treasureLedger.push({id:'ledger-order-'+i,playerId:buyer,delta:-full.total,balance:b,kind:full.giftTo?'gift_sent':'redeem',reason:full.productName,actor:buyer,at:created,requestId:full.requestId,orderId:full.id,...(full.giftTo?{giftTo:full.giftTo,giftValue:full.total,giftItem:full.productName}:{})});
  if(full.giftTo)s.treasureLedger.push({id:'ledger-recv-'+i,playerId:full.giftTo,delta:0,balance:balance.get(full.giftTo)??0,kind:'gift_received',reason:full.productName,actor:buyer,at:created,requestId:'gift:'+full.requestId,orderId:full.id,giftFrom:buyer,giftValue:full.total,giftItem:full.productName,message:'谢谢搭档'});
 };
 for(let i=0;i<600;i++)order(i,i%5===0?{}:{giftTo:'p'+(1+(i*7)%(members-1)),message:'一起加油'});
 order(600,{productId:'prod-horn',productName:'传音玉简',kind:'horn',price:30,total:30,created:at-hour,updated:at-hour,hornText:'今晚一起打球',hornHours:24,hornEnd:at+23*hour});
 order(601,{productId:'prod-alias',productName:'化名符',kind:'alias',price:60,total:60,playerId:'p9',accountId:'p9',created:at-day,updated:at-day,hornText:'神秘道友',hornHours:72,hornEnd:at+2*day});
 // Talismans and pets on most members.
 s.players.forEach((p,i)=>{
  if(p.guestEventId)return;
  p.talismans=Array.from({length:4},(_,k)=>({id:p.id+'-t'+k,kind:pick(['double','shield','streak','proxy'] as const),at:at-30*day+k*day,requestId:p.id+'-t'+k,...(k<2?{usedAt:at-20*day+k*day}:{})}));
  if(i%4===3)return;
  const items:PetHolding['items']=Array.from({length:1+i%3},(_,k)=>({id:p.id+'-pet'+k,kind:pick(['qing','fire','water','dragon'] as const),at:at-200*day+k*day,source:'draw',nestAt:at-199*day+k*day,hatchedAt:at-190*day+k*day,affinity:Math.floor(rnd()*400),wins:Math.floor(rnd()*10),losses:Math.floor(rnd()*10)}));
  const battles=Array.from({length:i%5},(_,k)=>{const other=s.players[(i+k+1)%members];return {id:p.id+'-battle'+k,at:at-(k+1)*day,v:1,seed:k+1,attacker:{playerId:p.id,petId:items[0].id,kind:items[0].kind,stage:'baby' as const,level:3,hp:100,max:100,name:'小宠'},defender:{playerId:other.id,petId:other.id+'-pet0',kind:'fire' as const,stage:'baby' as const,level:3,hp:100,max:100,name:'焰团'},winner:(k%2) as 0|1,knockout:false,coins:5}});
  p.pets={items,carry:[{petId:items[0].id,at:at-180*day}],visits:[{by:'p'+((i+1)%members),at:at-day}],sorties:battles.map(b=>b.at),battles};
 });
 // An audit trail at production length.
 for(let i=0;i<4600;i++)s.audits.push({id:'audit-'+i,at:s.events[0].start+i*3*hour,actor:'p'+(i%members),action:'register',reason:'虚构操作记录'.repeat(4),changes:{n:i}});
 for(const p of s.players.filter(p=>!p.guestEventId).slice(0,60))s.photos.push({id:'photo-'+p.id,eventId:null,matchId:null,playerIds:[p.id],ownerId:p.id,caption:'',created:0,key:'avatars/'+p.id,type:'image/webp',size:1000,kind:'avatar'});
 s.revision=1000;
 return {s,live,at,next} as {s:State;live:Event;at:number;next:Event};
}
