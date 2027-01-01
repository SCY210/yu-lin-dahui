import {eventRankingEnabled} from './event-ranking';
import {gameFacts} from './game-facts';
import {annualLeaderboard} from './ranking';
import {realmByScore,realmLedger,realmPolicy,type RealmLedger} from './realm-rating';
import {measures,playRows,type PlayRow,type PlayTrait} from './season-plays';
import {month,type State} from './types';

/** 年度总结（docs/YEAR_REPORT.md，宗主 2027-01-01）：每人自己的一年，只有本人看得到。每次打开现算，不存数据、不发奖励。
 * 只写真实数字；局数不够的项目不出，不拿一两局下结论。 */
export type YearPair={playerId:string;games:number;wins:number};
export type YearGame={at:number;venue:string;mates:string[];foes:string[];mine:number;theirs:number;won:boolean};
export type YearDay={day:string;games:number;wins:number};
export type YearHelp={kind:'scored'|'hosted'|'courts'|'balls'|'guests';times:number};
export type YearReport={accountId:string;playerId:string;year:number;
 games:number;wins:number;/** 按先后每局一位，1 是赢 */results:string;points:number;minutes:number;mvps:number;partners:number;
 days:YearDay[];weeks:number;/** 打得最多的一天 */busy?:YearDay&{from:number;to:number};
 first?:YearGame;streak?:{length:number;from:number;to:number};
 /** 搭档和对手。坑搭档、克星只在真的输多赢少时才有 */
 best?:YearPair;worst?:YearPair;/** 没有坑搭档：常搭的这几位都至少赢一半 */steady?:number;usual?:YearPair;nemesis?:YearPair;prey?:YearPair;rival?:YearPair;
 tight?:YearGame;sweet?:YearGame;rough?:YearGame;
 realm?:{from:number;to:number;high:number;highAt:number;name:string;line:number[]};
 help:YearHelp[];word:{char:string;why:string}};

const dayFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid'});

/** 年度字：每个人取自己名次最靠前的一项 */
const words:Partial<Record<PlayTrait,string>>={
 mvp:'望',ace:'锋',streak:'势',rise:'飞',clutch:'稳',giant:'勇',rout:'破',bounty:'侠',
 iron:'铁',weekly:'恒',rebound:'韧',blaze:'燃',mixer:'缘',host:'聚',court:'守',scribe:'正',supply:'济',guide:'引',
};
function yearWord(rows:PlayRow[],mine:PlayRow|undefined):YearReport['word']{
 if(!mine?.games)return {char:'待',why:'这一年没有上场'};
 if(mine.rank===1&&mine.points>0)return {char:'冠',why:`年度积分 ${mine.points}，排第一`};
 const played=rows.filter(r=>r.games>0);let best:{at:number;m:typeof measures[number]}|undefined;
 for(const m of measures){
  const top=m.lead?Math.max(...played.map(m.lead)):0,own=m.own?.(mine)??null;
  const at=m.lead&&top>0&&m.lead(mine)===top?0:own===null?Infinity:1+played.filter(r=>(m.own!(r)??-Infinity)>own).length;
  if(words[m.trait]&&at<(best?.at??Infinity))best={at,m};
 }
 if(best){return {char:words[best.m.trait]!,why:best.m.fact(mine)}}
 return mine.days.size===1?{char:'新',why:`第一次来，打了 ${mine.games} 局`}:{char:'乐',why:`打了 ${mine.games} 局，赢了 ${mine.wins} 局`};
}

/** 先看一起打满 8 局的；这样的人不到三位，就放宽到 5 局 */
function regulars(pairs:Map<string,YearPair>){
 const list=[...pairs.values()],often=list.filter(p=>p.games>=8);
 return often.length>=3?often:list.filter(p=>p.games>=5);
}
const rate=(p:YearPair)=>p.wins/p.games;
const top=(list:YearPair[],score:(p:YearPair)=>number)=>[...list].sort((x,y)=>score(y)-score(x)||y.games-x.games||x.playerId.localeCompare(y.playerId))[0] as YearPair|undefined;

export function yearReport(s:State,accountId:string,year:number,now:number,ledger:RealmLedger=realmLedger(s,now)):YearReport|null{
 const playerId=s.accounts.find(a=>a.id===accountId)?.playerId;if(!playerId)return null;
 const months=Array.from({length:12},(_,i)=>year+'-'+String(i+1).padStart(2,'0')),inYear=new Set(months),events=new Map(s.events.map(e=>[e.id,e]));
 const members=new Set(s.players.filter(p=>!p.guestEventId&&!p.guestFriendId).map(p=>p.id));
 const matches=s.matches.filter(m=>{const e=events.get(m.eventId);return (m.a.includes(playerId)||m.b.includes(playerId))&&m.start!==null&&inYear.has(month(m.start))&&(!e||eventRankingEnabled(e))&&gameFacts(m).length>0}).sort((x,y)=>x.end!-y.end!||x.id.localeCompare(y.id));
 const days=new Map<string,YearDay&{from:number;to:number}>(),mates=new Map<string,YearPair>(),foes=new Map<string,YearPair>(),games:YearGame[]=[];
 const meet=(map:Map<string,YearPair>,id:string,won:boolean)=>{if(!members.has(id))return;const p=map.get(id)??{playerId:id,games:0,wins:0};p.games++;if(won)p.wins++;map.set(id,p)};
 let wins=0,points=0,minutes=0,run=0,runFrom=0,streak:YearReport['streak'];
 for(const m of matches){
  const side:'a'|'b'=m.a.includes(playerId)?'a':'b',other:'a'|'b'=side==='a'?'b':'a',day=dayFormat.format(m.start!);
  // 计时器忘了停的场次按 20 分钟封顶
  minutes+=Math.min(20,(m.end!-m.start!)/60000);
  const d=days.get(day)??{day,games:0,wins:0,from:m.start!,to:m.end!};days.set(day,d);d.from=Math.min(d.from,m.start!);d.to=Math.max(d.to,m.end!);
  for(const g of gameFacts(m)){
   const won=g.winner===side;d.games++;points+=g[side];
   if(won){wins++;d.wins++;if(!run)runFrom=m.start!;run++;if(run>(streak?.length??0))streak={length:run,from:runFrom,to:m.end!}}else run=0;
   for(const id of m[side])if(id!==playerId)meet(mates,id,won);
   for(const id of m[other])meet(foes,id,won);
   games.push({at:m.start!,venue:events.get(m.eventId)?.venue??'',mates:m[side].filter(id=>id!==playerId),foes:[...m[other]],mine:g[side],theirs:g[other],won});
  }
 }
 const rows=playRows(s,months,annualLeaderboard(s,year,now,ledger),now,ledger),mine=rows.find(r=>r.id===playerId);
 const margin=(g:YearGame)=>Math.abs(g.mine-g.theirs),total=(g:YearGame)=>g.mine+g.theirs;
 const pick=(list:YearGame[],order:(x:YearGame,y:YearGame)=>number)=>[...list].sort((x,y)=>order(x,y)||Number(y.won)-Number(x.won)||y.at-x.at)[0] as YearGame|undefined;
 const tight=pick(games.filter(g=>margin(g)<=2),(x,y)=>total(y)-total(x));
 const sweet=pick(games.filter(g=>g.won&&margin(g)>=5),(x,y)=>margin(y)-margin(x)),rough=pick(games.filter(g=>!g.won&&margin(g)>=5),(x,y)=>margin(y)-margin(x));
 const mateList=regulars(mates),foeList=regulars(foes),best=top(mateList,rate),worst=top(mateList,p=>-rate(p)),prey=top(foeList,rate),nemesis=top(foeList,p=>-rate(p));
 const often=(map:Map<string,YearPair>)=>{const p=top([...map.values()],x=>x.games);return p&&p.games>=3?p:undefined};
 const usual=often(mates),rival=often(foes),busy=[...days.values()].sort((x,y)=>y.games-x.games||y.wins-x.wins||x.day.localeCompare(y.day))[0];
 const rated=(ledger.byPlayer.get(playerId)??[]).filter(g=>inYear.has(month(g.start)));
 let realm:YearReport['realm'];
 if(rated.length>=realmPolicy.placementGames){
  const line=[rated[0].before,...rated.map(g=>g.after)],step=Math.max(1,line.length/72),high=rated.reduce((h,g)=>g.after>h.after?g:h);
  // 最多七十来个点画山脊，最高点和最后一点一定在里面
  const keep=new Set([0,line.length-1,1+rated.indexOf(high)]);for(let i=0;i<line.length;i+=step)keep.add(Math.floor(i));
  realm={from:Math.round(rated[0].before),to:Math.round(rated.at(-1)!.after),high:Math.round(high.after),highAt:high.end,name:realmByScore(high.after),line:[...keep].sort((x,y)=>x-y).map(i=>Math.round(line[i]))};
 }
 const help=mine?([['scored',mine.scored],['hosted',mine.hosted],['courts',mine.courts],['balls',mine.balls],['guests',mine.guests]] as const).filter(([,n])=>n>0).map(([kind,times])=>({kind,times})):[];
 return {accountId,playerId,year,games:games.length,wins,results:games.map(g=>g.won?'1':'0').join(''),points,minutes:Math.round(minutes),mvps:mine?.mvps??0,partners:mates.size,
  days:[...days.values()].map(({day,games,wins})=>({day,games,wins})).sort((x,y)=>x.day.localeCompare(y.day)),weeks:mine?.weekly??0,
  ...(busy?{busy}:{}),...(games[0]?{first:games[0]}:{}),...(streak&&streak.length>=2?{streak}:{}),
  ...(best&&rate(best)>=.5?{best}:{}),...(worst&&rate(worst)<.5&&worst.playerId!==best?.playerId?{worst}:{}),...(worst&&rate(worst)>=.5&&mateList.length>=3?{steady:mateList.length}:{}),...(usual?{usual}:{}),
  ...(nemesis&&rate(nemesis)<.5?{nemesis}:{}),...(prey&&rate(prey)>.5?{prey}:{}),...(rival?{rival}:{}),
  ...(tight?{tight}:{}),...(sweet?{sweet}:{}),...(rough?{rough}:{}),...(realm?{realm}:{}),help,word:yearWord(rows,mine)};
}
