import {eventRankingEnabled} from './event-ranking';
import {eventGamePoints} from './game-points';
import {gameFacts} from './game-facts';
import {mvpWinners,canAwardMvpPoints} from './activity-voting';
import {bountyOutcome,bountyEvent} from './bounties';
import type {RealmLedger} from './realm-rating';
import {month,type State} from './types';

export type PlayRow={id:string;rank:number;points:number;games:number;wins:number;net:number;days:Set<string>;weekly:number;streak:number;rebounds:number;deuceWins:number;deuceGames:number;routs:number;giants:number;dayWins:number;mvps:number;bounties:number;gain:number;last:number;first:number;scored:number;hosted:number;courts:number;balls:number;guests:number;partners:Map<string,{games:number;wins:number}>};
const dayFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid'});
const week=(day:string)=>Math.floor((Date.parse(day+'T00:00:00Z')/86400000+3)/7);
const percent=(part:number,all:number)=>Math.round(100*part/all)+'%';

/** 一段时间（几个月份）里每个人的表现。只数计入排行的已完成对局，和排行榜同一批 */
export function playRows(s:State,period:string[],board:{playerId:string;rank:number;points:number}[],now:number,ledger:RealmLedger):PlayRow[]{
 const months=new Set(period),events=new Map(s.events.map(e=>[e.id,e])),inSeason=(at:number)=>months.has(month(at));
 const rows=new Map<string,PlayRow>(board.map(b=>[b.playerId,{id:b.playerId,rank:b.rank,points:b.points,games:0,wins:0,net:0,days:new Set<string>(),weekly:0,streak:0,rebounds:0,deuceWins:0,deuceGames:0,routs:0,giants:0,dayWins:0,mvps:0,bounties:0,gain:0,last:0,first:0,scored:0,hosted:0,courts:0,balls:0,guests:0,partners:new Map()}]));
 const byAccount=new Map(s.accounts.map(a=>[a.id,rows.get(a.playerId)]));
 const matches=s.matches.filter(m=>{const e=events.get(m.eventId);return m.start!==null&&inSeason(m.start)&&(!e||eventRankingEnabled(e))&&gameFacts(m).length>0}).sort((a,b)=>a.end!-b.end!||a.id.localeCompare(b.id));
 const runs=new Map<string,{won:number;lost:number}>(),perDay=new Map<string,number>();
 for(const m of matches){
  const day=dayFormat.format(m.start!),target=eventGamePoints(events.get(m.eventId)),scorer=m.enteredBy?byAccount.get(m.enteredBy):undefined;
  if(scorer)scorer.scored++;
  for(const g of gameFacts(m))for(const side of ['a','b'] as const){
   const won=g.winner===side,mine=g[side],theirs=g[side==='a'?'b':'a'];
   for(const id of m[side]){
    const r=rows.get(id);if(!r)continue;
    const run=runs.get(id)??{won:0,lost:0};runs.set(id,run);
    r.games++;r.net+=mine-theirs;r.days.add(day);if(!r.first)r.first=m.start!;
    if(Math.min(mine,theirs)>=target-1){r.deuceGames++;if(won)r.deuceWins++}
    if(won){
     r.wins++;if(run.lost>=3)r.rebounds++;run.lost=0;run.won++;r.streak=Math.max(r.streak,run.won);
     if(theirs<=Math.floor(target/2))r.routs++;
     const key=id+'|'+day,count=(perDay.get(key)??0)+1;perDay.set(key,count);r.dayWins=Math.max(r.dayWins,count);
    }else{run.won=0;run.lost++}
    for(const mate of m[side])if(mate!==id&&rows.has(mate)){const pair=r.partners.get(mate)??{games:0,wins:0};pair.games++;if(won)pair.wins++;r.partners.set(mate,pair)}
   }
  }
 }
 for(const r of rows.values()){
  const games=(ledger.byPlayer.get(r.id)??[]).filter(g=>inSeason(g.start));
  if(games.length){r.gain=Math.round(games[games.length-1].after-games[0].before);r.last=Math.round(games[games.length-1].after)}
  r.giants=games.filter(g=>g.won&&g.opponent-g.team>=50).length;
  let run=0,previous=-9;for(const w of [...new Set([...r.days].map(week))].sort((a,b)=>a-b)){run=w===previous+1?run+1:1;previous=w;r.weekly=Math.max(r.weekly,run)}
 }
 for(const e of s.events){
  if(!inSeason(e.start)||e.end>now||e.deletedAt!==undefined||['draft','cancelled'].includes(e.status))continue;
  const host=e.creatorId?byAccount.get(e.creatorId):undefined;if(host)host.hosted++;
  if(canAwardMvpPoints(e))for(const id of mvpWinners(s,e,now)){const r=rows.get(id);if(r)r.mvps++}
  if(bountyEvent(e))for(const b of e.bounties??[]){const r=rows.get(b.playerId);if(r&&bountyOutcome(s,e,b,now,id=>ledger.byPlayer.get(id)??[])==='completed')r.bounties++}
  for(const b of s.bookings){
   if(b.eventId!==e.id||b.extra)continue;
   for(const id of new Set([b.advancedBy,...(b.handovers??[]).map(h=>h.advancedBy),...(b.claims??[]).map(c=>c.playerId)])){const r=id?rows.get(id):undefined;if(r)r.courts++}
  }
  for(const c of s.costs)if(c.eventId===e.id&&c.type==='ball'&&c.advancedBy){const r=rows.get(c.advancedBy);if(r)r.balls++}
  const played=new Set(s.matches.filter(m=>m.eventId===e.id&&m.status==='complete').flatMap(m=>[...m.a,...m.b]));
  for(const p of s.players)if(p.guestEventId===e.id&&played.has(p.id)){const r=byAccount.get(p.ownerId);if(r)r.guests++}
 }
 return [...rows.values()];
}

/** 能比名次的几项表现 */
export type PlayTrait='mvp'|'ace'|'streak'|'rise'|'clutch'|'giant'|'rout'|'bounty'|'iron'|'weekly'|'rebound'|'blaze'|'mixer'|'host'|'court'|'scribe'|'supply'|'guide';
export type Measure={trait:PlayTrait;/** 谁最多按它排 */lead?:(r:PlayRow)=>number;/** 本人这一项够不够突出，不够是 null */own?:(r:PlayRow)=>number|null;fact:(r:PlayRow)=>string};
const rate=(r:PlayRow)=>r.wins/r.games;
export const measures:Measure[]=[
 {trait:'mvp',lead:r=>r.mvps,own:r=>r.mvps>=2?r.mvps:null,fact:r=>`当选 ${r.mvps} 次全场 MVP`},
 {trait:'ace',lead:r=>r.games>=40?rate(r):0,own:r=>r.games>=40&&rate(r)>=.55?rate(r):null,fact:r=>`${r.games} 局赢 ${r.wins} 局，胜率 ${percent(r.wins,r.games)}`},
 {trait:'streak',lead:r=>r.streak,own:r=>r.streak>=8?r.streak:null,fact:r=>`连赢 ${r.streak} 局`},
 {trait:'rise',lead:r=>r.games>=40?r.gain:0,own:r=>r.games>=40&&r.gain>=80?r.gain:null,fact:r=>`修为涨了 ${r.gain}，现在 ${r.last}`},
 {trait:'clutch',lead:r=>r.deuceWins,own:r=>r.deuceGames>=5&&r.deuceWins*2>r.deuceGames?r.deuceWins/r.deuceGames:null,fact:r=>`${r.deuceGames} 局加分局赢了 ${r.deuceWins} 局`},
 {trait:'giant',lead:r=>r.giants,own:r=>r.giants>=3?r.giants/r.wins:null,fact:r=>`${r.giants} 次赢下修为高出一截的对手`},
 {trait:'rout',own:r=>r.routs>=3?r.routs/r.games:null,fact:r=>`大比分拿下 ${r.routs} 局`},
 {trait:'bounty',lead:r=>r.bounties,own:r=>r.bounties>=2?r.bounties:null,fact:r=>`完成 ${r.bounties} 张悬赏令`},
 {trait:'iron',lead:r=>r.games,own:r=>r.games>=250?r.games:null,fact:r=>`打了 ${r.games} 局，${r.days.size} 天到场`},
 {trait:'weekly',lead:r=>r.weekly,own:r=>r.weekly>=4?r.weekly:null,fact:r=>`连续 ${r.weekly} 周每周都来`},
 {trait:'rebound',lead:r=>r.rebounds,own:r=>r.rebounds>=5?r.rebounds/r.games:null,fact:r=>`${r.rebounds} 次连输三局以后打回来`},
 {trait:'blaze',lead:r=>r.dayWins,own:r=>r.dayWins>=10?r.dayWins:null,fact:r=>`一天赢了 ${r.dayWins} 局`},
 {trait:'mixer',lead:r=>r.partners.size,own:r=>r.partners.size>=12?r.partners.size/r.games:null,fact:r=>`${r.games} 局搭过 ${r.partners.size} 位道友`},
 {trait:'host',lead:r=>r.hosted,fact:r=>`开了 ${r.hosted} 场活动`},
 {trait:'court',lead:r=>r.courts,fact:r=>`订了 ${r.courts} 次场地`},
 {trait:'scribe',lead:r=>r.scored,fact:r=>`录了 ${r.scored} 场比分`},
 {trait:'supply',lead:r=>r.balls,fact:r=>`买了 ${r.balls} 次球`},
 {trait:'guide',lead:r=>r.guests,fact:r=>`带来 ${r.guests} 位朋友`},
];
