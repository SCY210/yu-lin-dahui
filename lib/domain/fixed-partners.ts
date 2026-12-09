import {propose,tiredPlayers} from './grouping';
import {balanceCost,compareBalance,newbieExposure} from './match-balance';
import {genderMismatches,isFemale} from './gender-balance';
import {matchHistory} from './match-history';
import {venueParticipation,bookingAllowsPlayer} from './booking-signups';
import {fail,type Event,type State} from './types';
import {eventFormat} from './match-format';
import {lockedPartners} from './locked-pairs';
import {apartOf,clashes} from './apart-pairs';

export function fixedPartnerTeams(s:State,e:Event){
 const regs=s.registrations.filter(r=>r.eventId===e.id&&r.status==='confirmed'&&r.arrival<e.end&&r.departure>e.start&&s.players.some(p=>p.id===r.playerId&&p.enabled));
 const rating=(id:string)=>s.players.find(p=>p.id===id)?.rating??1000;
 const pool=[...new Set(regs.map(r=>r.playerId))].sort((a,b)=>rating(b)-rating(a)||a.localeCompare(b));
 const mean=pool.reduce((sum,id)=>sum+rating(id),0)/(pool.length||1),teams:string[][]=[];
 // 锁组 (lib/domain/locked-pairs.ts): locked players who both take part are one fixed team.
 const partner=lockedPartners(e,pool);
 // 不同场 (lib/domain/apart-pairs.ts) wins over a 锁组 of the same two: they are not made a team.
 const apart=apartOf(s);
 for(const [a,b] of e.lockedPairs??[])if(partner.get(a)===b&&!apart.get(a)?.has(b)){teams.push([a,b]);pool.splice(pool.indexOf(a),1);pool.splice(pool.indexOf(b),1)}
 const windows=(id:string)=>venueParticipation(s,e,regs.find(r=>r.playerId===id)!);
 const overlap=(a:string,b:string)=>{let longest=0;for(const u of windows(a))for(const v of windows(b)){if(u.venue!==v.venue)continue;longest=Math.max(longest,Math.max(0,Math.min(u.end,v.end)-Math.max(u.start,v.start)))}return longest};
 const signature=(id:string)=>JSON.stringify(windows(id));
 while(pool.length>1){const a=pool.shift()!;pool.sort((b,c)=>Number(signature(a)===signature(c))-Number(signature(a)===signature(b))||overlap(a,c)-overlap(a,b)||Math.abs((rating(a)+rating(b))/2-mean)-Math.abs((rating(a)+rating(c))/2-mean)||b.localeCompare(c));const k=pool.findIndex(c=>!apart.get(a)?.has(c));if(k<0||overlap(a,pool[k])<5*60000)continue;const b=pool.splice(k,1)[0];teams.push([a,b])}
 return teams;
}

/** Reuse attendance, courts and fair-turn debt; keep partners throughout the activity. */
export function proposeFixed(s:State,e:Event,at:number,duration:number,seed:number,teams:string[][]){
 if(eventFormat(e)==='singles')return propose(s,e,at,duration,seed);
 const base=propose(s,e,at,duration,seed),eligible=new Set(base.eligible);
 const available=teams.filter(t=>t.length===2&&t.every(id=>eligible.has(id)));
 if(available.length<2)fail('本轮完整到场的固定搭档不足两队，请检查参加时间或改用轮换搭档');
 const debt=(team:string[])=>team.reduce((sum,id)=>sum+(base.stats[id]?.deficit??0),0)/2;
 const wait=(team:string[])=>Math.min(...team.map(id=>base.stats[id]?.wait??0));
 // A team with a player who played the last three rounds rests whenever another team can play.
 const tired=tiredPlayers(s,e.id),rests=(team:string[])=>Number(team.some(id=>tired.has(id)));
 available.sort((a,b)=>rests(a)-rests(b)||debt(b)-debt(a)||wait(b)-wait(a)||a.join(':').localeCompare(b.join(':')));
 const selected:string[][]=[],used=new Set<string>(),courts:typeof base.courts=[];
 const apart=apartOf(s);
 for(const court of base.courts){const pool=available.filter(t=>t.every(id=>!used.has(id)&&bookingAllowsPlayer(s,e.id,court.courtId,id,at,at+duration*60000)));const rival=pool.slice(1).find(t=>!clashes([...pool[0]??[],...t],apart));if(!rival)continue;const chosen=[pool[0],rival];chosen.flat().forEach(id=>used.add(id));selected.push(...chosen);courts.push(court)}
 const count=courts.length;if(!count)fail('本时段完整固定搭档不足两队；请检查参加时间或改用每轮换搭档');
 const rating=(t:string[])=>t.reduce((sum,id)=>sum+(s.players.find(p=>p.id===id)?.rating??1000),0)/2;
 const history=matchHistory(s,e.id);
 const playerRating=(id:string)=>s.players.find(p=>p.id===id)?.rating??1000;
 const penalty=(list:string[][])=>{let variety=0,mismatches=0,cohorts=0,newbie=0,together=0;const gaps:number[]=[];for(let i=0;i<list.length;i+=2){if(clashes([...list[i],...list[i+1]],apart))return balanceCost([Infinity],Infinity);mismatches+=genderMismatches(s,list[i],list[i+1],playerRating);newbie+=newbieExposure([...list[i],...list[i+1]],playerRating,id=>isFemale(s,id));if([...list[i],...list[i+1]].some(id=>!bookingAllowsPlayer(s,e.id,courts[i/2].courtId,id,at,at+duration*60000)))return balanceCost([Infinity],Infinity);gaps.push(Math.abs(rating(list[i])-rating(list[i+1])));variety+=history.rematches(list[i],list[i+1]);cohorts+=history.cohorts([...list[i],...list[i+1]]);together+=history.together([...list[i],...list[i+1]])}return balanceCost(gaps,variety*150,mismatches,variety,cohorts,0,0,0,0,0,0,newbie,together)};
 let rng=seed>>>0;const rand=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296};
 let best=[...selected],bestCost=penalty(best);
 for(let i=0;i<180;i++){const next=[...best],a=Math.floor(rand()*next.length),b=Math.floor(rand()*next.length);[next[a],next[b]]=[next[b],next[a]];const cost=penalty(next);if(compareBalance(cost,bestCost)<0||(compareBalance(cost,bestCost)===0&&rand()<0.1)){best=next;bestCost=cost}}
 const playing=new Set(best.flat());return {...base,rest:base.eligible.filter(id=>!playing.has(id)),courts:courts.slice(0,count).map((court,i)=>({courtId:court.courtId,a:best[i*2],b:best[i*2+1]})),penalty:bestCost.variety,balance:bestCost};
}
