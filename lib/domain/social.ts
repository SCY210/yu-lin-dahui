import {month,type State,type Match} from './types';
import {realmSnapshot,playerRealm,teamRealmLabel,realmPolicy} from './realm-rating';
import {sameFrozenRows} from './shared-rows';
import {gameFacts,gameRecord} from './game-facts';
export const awardNames={mvp:'MVP · 最佳球员'};
export function winner(m:Match){if(m.games?.length>1)return m.games.filter(g=>g.a>g.b).length>m.games.filter(g=>g.b>g.a).length?'a':'b';return m.scoreA!>m.scoreB!?'a':'b'}
export function points(m:Match,side:'a'|'b'){return m.games?.length?m.games.reduce((n,g)=>n+g[side],0):side==='a'?m.scoreA!:m.scoreB!}
export function won(m:Match,id:string){return m[winner(m)].includes(id)}
export function finished(s:State){return s.matches.filter(m=>m.status==='complete'&&m.start!==null&&m.end!==null).sort((a,b)=>a.start!-b.start!||a.id.localeCompare(b.id))}
export function relationships(s:State,id:string,matches=finished(s)){
 const partners=new Map<string,{playerId:string;games:number;wins:number;losses:number;rate:number;matches:number;matchLosses:number}>(),opponents=new Map<string,{playerId:string;games:number;wins:number;losses:number;rate:number;matches:number;matchLosses:number}>();
 for(const m of matches){const side=m.a.includes(id)?'a':m.b.includes(id)?'b':null;if(!side)continue;const facts=gameRecord(m,id);if(!facts.games)continue;for(const [map,ids]of [[partners,m[side].filter(p=>p!==id)],[opponents,m[side==='a'?'b':'a']]] as const)for(const other of ids){const row=map.get(other)??{playerId:other,games:0,wins:0,losses:0,rate:0,matches:0,matchLosses:0};row.games+=facts.games;row.wins+=facts.wins;row.losses+=facts.losses;row.matches++;row.matchLosses+=won(m,id)?0:1;row.rate=row.wins/row.games;map.set(other,row)}}
 return {partners:[...partners.values()].sort((a,b)=>b.games-a.games||a.playerId.localeCompare(b.playerId)),opponents:[...opponents.values()].sort((a,b)=>b.games-a.games||a.playerId.localeCompare(b.playerId))};
}
/** 搭档与交手 only picks from the people someone plays with most, so a rare visitor's lucky 3–0 never becomes 最佳搭档. */
export const REGULAR_PARTNERS=5,REGULAR_OPPONENTS=6;
/** How many of the rows (already sorted by games, most first) are regulars: the top `top`, plus anyone tied with the last of them. */
export function regularCount(rows:readonly {games:number}[],top:number){const cut=rows[top-1]?.games??0;let n=0;while(n<rows.length&&rows[n].games>=cut)n++;return n}
/** 最佳搭档、最坑搭档、最克谁、谁最克：只从常搭档和常交手的人里挑。档案和年度总结（docs/YEAR_REPORT.md）都用它，两边才对得上 */
export function relationPicks(rel:ReturnType<typeof relationships>){
 const regularPartners=regularCount(rel.partners,REGULAR_PARTNERS),regularOpponents=regularCount(rel.opponents,REGULAR_OPPONENTS),best=rel.partners.slice(0,regularPartners).filter(r=>r.games>=3).sort((a,b)=>b.rate-a.rate||b.games-a.games||a.playerId.localeCompare(b.playerId)),worst=[...best].sort((a,b)=>a.rate-b.rate||b.games-a.games||a.playerId.localeCompare(b.playerId)),opp=rel.opponents.slice(0,regularOpponents).filter(r=>r.games>=3);
 return {regularPartners,regularOpponents,bestPartner:best[0]??null,worstPartner:worst.length>1?worst[0]:null,dominates:[...opp].filter(r=>r.rate>.5).sort((a,b)=>b.rate-a.rate||b.games-a.games)[0]??null,nemesis:[...opp].filter(r=>r.rate<.5).sort((a,b)=>a.rate-b.rate||b.games-a.games)[0]??null};
}
export function streaks(matches:Match[],id:string){let w=0,l=0,maxWins=0,maxLosses=0;for(const m of matches.filter(m=>[...m.a,...m.b].includes(id)))for(const g of gameFacts(m)){if(m[g.winner].includes(id)){w++;l=0;maxWins=Math.max(maxWins,w)}else{l++;w=0;maxLosses=Math.max(maxLosses,l)}}return {maxWins,maxLosses,currentWins:w,currentLosses:l}}
export function playerStats(s:State,id:string,growth=playerRealm(s,id),all=finished(s)){
 const ms=all.filter(m=>[...m.a,...m.b].includes(id)),facts=ms.flatMap(gameFacts),recent=facts.slice(-10),wins=facts.filter(g=>g.match[g.winner].includes(id)).length,formValue=recent.length?Math.round(recent.filter(g=>g.match[g.winner].includes(id)).length/recent.length*100):null;
 const rel=relationships(s,id,ms);
 return {playerId:id,games:facts.length,matches:ms.length,wins,losses:facts.length-wins,rate:facts.length?wins/facts.length:0,tier:growth.realm,realmScore:growth,provisional:growth.placement,formValue,formGames:recent.length,form:recent.length<5?'样本不足':formValue!>=70?'🔥 火热':formValue!<=30?'低迷':'正常',...streaks(ms,id),...rel,...relationPicks(rel)};
}
export function arenaStatus(s:State,eventId:string,all=finished(s)){const e=s.events.find(e=>e.id===eventId);const ms=all.filter(m=>m.eventId===eventId&&m.playMode==='arena'&&s.bookings.find(b=>b.id===m.courtId)?.name===s.bookings.find(b=>b.id===e?.arenaCourtId)?.name);const latest=ms.at(-1);if(!latest)return {holders:[],streak:0,matchId:null};const holders=latest[winner(latest)];let count=0;for(const m of [...ms].reverse()){const team=m[winner(m)];if(team.length===holders.length&&holders.every(id=>team.includes(id)))count++;else break}return {holders,streak:count,matchId:latest.id}}
export function courtLeaderboard(s:State,eventId:string,all=finished(s)){const koc=all.filter(m=>m.eventId===eventId&&m.playMode==='koc');if(!koc.length)return [];return s.players.map(p=>{const ms=koc.filter(m=>[...m.a,...m.b].includes(p.id));return {playerId:p.id,games:ms.length,wins:ms.filter(m=>won(m,p.id)).length,points:ms.reduce((n,m)=>n+points(m,m.a.includes(p.id)?'a':'b'),0),margin:ms.reduce((n,m)=>n+(m.a.includes(p.id)?1:-1)*(points(m,'a')-points(m,'b')),0)}}).filter(r=>r.games).sort((a,b)=>b.points-a.points||b.wins-a.wins||b.margin-a.margin||a.playerId.localeCompare(b.playerId))}
export function annual(s:State,id:string,year:number,all=finished(s)){const ms=all.filter(m=>[...m.a,...m.b].includes(id)&&Number(month(m.start!).slice(0,4))===year);const rel=relationships(s,id,ms);return {year,games:ms.reduce((n,m)=>n+gameRecord(m,id).games,0),wins:ms.reduce((n,m)=>n+gameRecord(m,id).wins,0),activities:new Set(ms.map(m=>m.eventId)).size,favoritePartner:rel.partners[0]??null,dominates:[...rel.opponents].filter(r=>r.games>=3).sort((a,b)=>b.rate-a.rate||b.games-a.games)[0]??null,...streaks(ms,id),minutes:ms.reduce((n,m)=>n+Math.max(0,m.end!-m.start!)/60000,0)}}
export function funnyStats(s:State,period:string,all=finished(s)){const ms=all.filter(m=>month(m.start!)===period);return s.players.map(p=>{const mine=ms.filter(m=>[...m.a,...m.b].includes(p.id));return {playerId:p.id,closeLosses:mine.filter(m=>{const g=m.games.at(-1)??{a:m.scoreA!,b:m.scoreB!};return !won(m,p.id)&&Math.max(g.a,g.b)===21&&Math.min(g.a,g.b)===19}).length,threeGames:mine.filter(m=>m.games.length===3).length,overtime:mine.filter(m=>m.games.some(g=>Math.max(g.a,g.b)>21)).length,longestMinutes:mine.reduce((n,m)=>Math.max(n,(m.end!-m.start!)/60000),0),...streaks(mine,p.id)}})}
export function personality(s:State,year:number,now=Date.now()){
 const events=s.events.filter(e=>Number(month(e.start).slice(0,4))===year);
 const eventIds=new Set(events.map(e=>e.id));
 const empty=()=>({early:0,onTime:0,promoted:0,fastSignup:0,signupSamples:0});
 const totals=new Map<string,ReturnType<typeof empty>>();
 const row=(id:string)=>{let value=totals.get(id);if(!value){value=empty();totals.set(id,value)}return value};
 // Only the earliest manual arrival counts; automatic and future attendance never become punctuality samples.
 const arrivals=new Map<string,Map<string,State['attendance'][number]>>();
 for(const a of s.attendance){
  if(a.source==='automatic'||!(a.start<=now)||!eventIds.has(a.eventId))continue;
  let players=arrivals.get(a.eventId);if(!players){players=new Map();arrivals.set(a.eventId,players)}
  const first=players.get(a.playerId);if(!first||a.start<first.start)players.set(a.playerId,a);
 }
 for(const e of events)for(const [id,a] of arrivals.get(e.id)??[]){
  const count=row(id);if(a.start<e.start)count.early++;else if(a.start<=e.start+5*60000)count.onTime++;
 }
 // Index visible registrations once, rather than searching the activity history for every player's registration.
 for(const r of s.registrations){
  if(r.status==='cancelled'||!eventIds.has(r.eventId))continue;
  const count=row(r.playerId);
  if(r.bookingSignups?r.bookingSignups.some(x=>x.status!=='cancelled'&&x.joinedAsWaitlist&&x.promotedAt):r.joinedAsWaitlist&&r.promotedAt)count.promoted++;
  if(r.bookingSignups?r.bookingSignups.some(x=>x.status!=='cancelled'&&x.registeredAt&&x.sequence===1):r.registeredAt&&r.sequence===1)count.fastSignup++;
  if(r.registeredAt)count.signupSamples++;
 }
 return s.players.map(p=>({playerId:p.id,...(totals.get(p.id)??empty())}));
}
/** matchLevels: each team's realm from settled 修为 (定级中 while a player is in placement). */
/** Every finished match list is filtered and sorted once and shared by the helpers below (they used to redo it per
 * player and per activity). Outputs are unchanged. */
/** The parts computed from the full history only, the same for every viewer (the club view shares them per revision). */
type PlayerHistory={matches:Match[];stats:ReturnType<typeof playerStats>;annual:ReturnType<typeof annual>};
export type SocialHistoryCache={players?:Map<string,PlayerHistory>};
export function socialHistoryParts(history:State,period:string,year:number,realms:ReturnType<typeof realmSnapshot>,cache?:SocialHistoryCache){
 const all=finished(history),byPlayer=new Map<string,Match[]>();
 for(const match of all)for(const id of new Set([...match.a,...match.b])){const rows=byPlayer.get(id);if(rows)rows.push(match);else byPlayer.set(id,[match])}
 // 每人只保留上一份战绩。别人的改分也会连带改变修为，所以境界始终取新账本。
 const next=new Map<string,PlayerHistory>();
 for(const {id} of history.players){
  const matches=byPlayer.get(id)??[],old=cache?.players?.get(id),growth=realms.get(id)!;
  const hit=old&&sameFrozenRows(old.matches,matches);
  const stats=hit?{...old.stats,tier:growth.realm,realmScore:growth,provisional:growth.placement}:playerStats(history,id,growth,matches);
  const season=hit&&old.annual.year===year?old.annual:annual(history,id,year,matches);
  next.set(id,{matches,stats,annual:season});
 }
 if(cache)cache.players=next;
 return {stats:history.players.map(p=>next.get(p.id)!.stats),funny:funnyStats(history,period,all),
  annual:history.players.map(p=>({playerId:p.id,...next.get(p.id)!.annual}))};
}
export function socialSnapshot(s:State,period:string,year:number,now=Date.now(),history=s,realms=realmSnapshot(history,now),parts=socialHistoryParts(history,period,year,realms)){
 const growth=realms,level=(team:string[])=>teamRealmLabel(team.map(id=>growth.get(id)??{score:realmPolicy.start,placement:true}));
 const byEvent=new Map<string,Match[]>();
 for(const match of finished(s)){const rows=byEvent.get(match.eventId);if(rows)rows.push(match);else byEvent.set(match.eventId,[match])}
 return {stats:parts.stats,funny:parts.funny,personality:personality(s,year,now),annual:parts.annual,arenas:Object.fromEntries(s.events.map(e=>[e.id,arenaStatus(s,e.id,byEvent.get(e.id)??[])])),courtBoards:Object.fromEntries(s.events.map(e=>[e.id,courtLeaderboard(s,e.id,byEvent.get(e.id)??[])])),matchLevels:Object.fromEntries(s.matches.map(m=>[m.id,{a:level(m.a),b:level(m.b)}]))};
}
