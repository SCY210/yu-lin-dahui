import type {Match,State} from './types';
import {guestRatings} from './guests';
import {eventRankingEnabled} from './event-ranking';
import {gameFacts} from './game-facts';
import {settledMatchFilter} from './event-lifecycle';
import {scoreRecordedBy} from './score-entry';
import {ratingAdjustments,type RatingAdjustment} from './point-grants';

/** 修为 (FIDE-style Elo): the default starting score is 1000 and each rated game moves it. */
export const realmPolicy={start:1000,k:16,provisionalK:32,provisionalGames:20,placementGames:10,demotionBuffer:30,band:150,inactivityMonths:3,doubles:'team'} as const;
/** team (the club's choice): both partners share the expectation of their team average against the
 * opponents' average, so all four scores enter through the two averages; each partner keeps their own K.
 * individual: each player's own score against the opponents' average. Kept only for comparison:
 * under balanced grouping it pulls everyone towards the club mean (see docs/REALM_PROGRESSION.md). */
export type DoublesExpectation='individual'|'team';
/** Each realm spans `band` (150) points. Promotion happens at the minimum; a held realm is only lost
 * below minimum − demotionBuffer, so a score hovering at a threshold does not flip the realm every week. */
export const realms=[
 {name:'凡人',minimum:-Infinity,range:'699 分及以下'},
 {name:'炼气',minimum:700,range:'700–849 分'},
 {name:'筑基',minimum:850,range:'850–999 分'},
 {name:'金丹',minimum:1000,range:'1000–1149 分'},
 {name:'元婴',minimum:1150,range:'1150–1299 分'},
 {name:'化神',minimum:1300,range:'1300–1449 分'},
 {name:'炼虚',minimum:1450,range:'1450 分及以上'},
] as const;
export type RealmName=typeof realms[number]['name'];
/** The highest realm, 炼虚, keeps 初期/中期/后期 across 1450–1599; from 1600 it shows 圆满. */
export const perfectionScore=1600;
const finite=(n:number,fallback:number)=>Number.isFinite(n)?n:fallback;
/** Half-away-from-zero, so a win and the mirrored loss always round to the same size. */
export const roundDelta=(x:number)=>Math.sign(x)*Math.round(Math.abs(x));
export const expectedScore=(own:number,opponent:number)=>1/(1+10**((opponent-own)/400));
export const kFactor=(ratedGames:number)=>ratedGames<realmPolicy.provisionalGames?realmPolicy.provisionalK:realmPolicy.k;
/** Change for one player who scored `result` (1 win, 0 loss) against an opponent rating. */
export function eloChange(own:number,opponent:number,result:0|1,ratedGames:number){return roundDelta(kFactor(ratedGames)*(result-expectedScore(own,opponent)))}
/** True once `inactivityMonths` calendar months have passed since the last rated game ended. */
/** Read paths ask for the deadline of every rated game several times (realm replays, clock boundaries); it depends
 * on the end time alone, so recent answers are remembered. */
const deadlines=new Map<number,number>();
export function inactivityDeadline(lastEnd:number){
 const known=deadlines.get(lastEnd);if(known!==undefined)return known;
 const due=new Date(lastEnd),day=due.getUTCDate();
 due.setUTCDate(1);due.setUTCMonth(due.getUTCMonth()+realmPolicy.inactivityMonths);
 const lastDay=new Date(Date.UTC(due.getUTCFullYear(),due.getUTCMonth()+1,0)).getUTCDate();
 due.setUTCDate(Math.min(day,lastDay));
 if(deadlines.size>=20000)deadlines.clear();
 deadlines.set(lastEnd,due.getTime());return due.getTime();
}
export function inactiveAt(lastEnd:number,at:number){return at>=inactivityDeadline(lastEnd)}
export function rawRealmIndex(score:number){let index=0;for(let i=1;i<realms.length;i++)if(finite(score,realmPolicy.start)>=realms[i].minimum)index=i;return index}
export function realmByScore(score:number):RealmName{return realms[rawRealmIndex(score)].name}
/** Hysteresis: promote at the threshold, keep the held realm (or the next one down) while within the buffer. */
export function settleRealmIndex(held:number,score:number){
 const raw=rawRealmIndex(score);if(raw>=held)return raw;
 for(let i=held;i>raw;i--)if(score>=realms[i].minimum-realmPolicy.demotionBuffer)return i;
 return raw;
}
export function realmProgress(score:number,held=rawRealmIndex(score)){
 const value=finite(score,realmPolicy.start),index=Math.max(0,Math.min(realms.length-1,held)),realm=realms[index],next=realms[index+1];
 const floor=index===0?(realms[1].minimum-realmPolicy.band):realm.minimum,ceiling=next?.minimum??perfectionScore;
 const progressPercent=Math.max(0,Math.min(next?99:100,Math.floor((value-floor)/(ceiling-floor)*100)));
 const perfect=!next&&value>=perfectionScore;
 const guarded=value<realm.minimum;
 return {realm:realm.name as RealmName,nextRealm:next?.name??null,stage:perfect?'圆满':progressPercent<34?'初期':progressPercent<67?'中期':'后期',progressPercent:perfect?100:progressPercent,
  score:Math.round(value),nextAt:next?.minimum??null,remaining:next?Math.max(0,Math.ceil(next.minimum-value)):0,
  /** Inside the demotion buffer the realm is kept; dropping below this score demotes. */
  demotionAt:index>0?realm.minimum-realmPolicy.demotionBuffer:null,guarded};
}

/** Rated games: complete, rated for strength and ranking, no applied handicap, distinct non-empty sides. */
/** A started match forfeited because these players did not show up. */
export function noShowPlayers(m:Pick<Match,'status'|'noShow'|'a'|'b'>){return m.status==='forfeit'&&m.noShow?.length?m.noShow.filter(id=>m.a.includes(id)||m.b.includes(id)):[]}
export function isRatedMatch(m:Match,now=Date.now()){
 if(noShowPlayers(m).length)return !!m.monthly&&!!m.elo&&!m.handicap?.applied&&m.start!==null&&m.end!==null&&Number.isFinite(m.end)&&m.end<=now&&!!m.a.length&&!!m.b.length&&new Set([...m.a,...m.b]).size===m.a.length+m.b.length;
 if(m.status!=='complete'||!m.monthly||!m.elo||m.handicap?.applied||!scoreRecordedBy(m,now))return false;
 if(!m.a.length||!m.b.length||new Set([...m.a,...m.b]).size!==m.a.length+m.b.length)return false;
 return gameFacts(m).length>0;
}
/** team: the player's own side average before the game (equal to `before` in singles); reset: the score restarted at
 * this game after a long break. */
export type RatedGame={matchId:string;eventId:string;gameIndex:number;playerId:string;side:'a'|'b';won:boolean;before:number;after:number;delta:number;k:number;expected:number;opponent:number;team:number;start:number;end:number;margin:number;settled:boolean;reset:boolean};
/** Optional, read-only replay trace. Normal rating calculations do not collect a history payload. */
export type RealmChange={kind:'game'|'adjustment'|'reset';playerId:string;at:number;before:number;after:number;delta:number;game?:RatedGame;adjustmentIndex?:number};
type Row={score:number;games:number;wins:number;losses:number;held:number;placed:boolean;last:number|null};
function settleRow(row:Row){
 // 首次定级低于炼气门槛时，不能把隐藏的起始境界当成已经取得的炼气。
 // 其余门槛沿用旧回放方式，避免新增凡人改变原有高境界的保级结果。
 const placed=row.games>=realmPolicy.placementGames;
 const canGuard=row.placed||row.score>=realms[1].minimum;
 row.held=placed&&canGuard?settleRealmIndex(row.held,row.score):rawRealmIndex(row.score);
 row.placed=placed;
}
type Rated={score:number;games:number};
/** One game, all changes computed from the scores before it. Each player's expectation compares
 * their team's average (or, in individual mode, their own score) with the opponents' average; each
 * player uses their own K. Singles is the standard one-to-one case of the same formula. */
export function gameChanges(a:Rated[],b:Rated[],winner:'a'|'b',doubles:DoublesExpectation=realmPolicy.doubles){
 return changesWithAverages(a,b,winner,doubles).changes;
}
function changesWithAverages(a:Rated[],b:Rated[],winner:'a'|'b',doubles:DoublesExpectation){
 const average=(team:Rated[])=>team.reduce((n,p)=>n+p.score,0)/team.length,avg={a:average(a),b:average(b)};
 const team=(players:Rated[],side:'a'|'b')=>{
  const opponent=avg[side==='a'?'b':'a'];
  const shared=doubles==='team'?expectedScore(avg[side],opponent):undefined;
  return players.map(p=>{
   const k=kFactor(p.games),expected=shared??expectedScore(p.score,opponent);
   return {delta:roundDelta(k*((winner===side?1:0)-expected)),k,expected,opponent};
  });
 };
 return {avg,changes:{a:team(a,'a'),b:team(b,'b')}};
}
// 只保留上一段已结算历史。保存的是最后一局之后、末尾调分和按当前时间重置之前的状态。
// 只有服务器的共享读取会更新它。回放明细复用只读行，分数表每次独立复制。
type Checkpoint={key:string;rows:Map<string,Row>;games:RatedGame[];nextAdjustment:number};
export type RealmReplayCache={prefix?:Checkpoint};
type Split={cache?:RealmReplayCache;done?:Map<string,Row>};
function copyRows(rows:Map<string,Row>){
 return new Map([...rows].map(([id,row])=>[id,{...row}]));
}
/** Deterministic replay of the given matches: match end time, match id, then game order.
 * A player whose previous rated game ended `inactivityMonths` before a match starts (or before `now`) restarts
 * at the start score with placement and the novice K again; otherwise the score never resets.
 * adjustments: the owner's 修为 grants, applied at their time (realm settles at once; they never count as games). */
export function replayRealmScores(s:Pick<State,'players'|'matches'>&Partial<Pick<State,'events'|'accounts'>>,include:(m:Match)=>boolean,settled:(m:Match)=>boolean=()=>true,doubles:DoublesExpectation=realmPolicy.doubles,now?:number,adjustments:RatingAdjustment[]=[],onChange?:(change:RealmChange)=>void){
 return replay(s,include,settled,doubles,now,adjustments,onChange);
}

function replay(s:Pick<State,'players'|'matches'>&Partial<Pick<State,'events'|'accounts'>>,include:(m:Match)=>boolean,settled:(m:Match)=>boolean,doubles:DoublesExpectation,now:number|undefined,adjustments:RatingAdjustment[],onChange?:(change:RealmChange)=>void,split?:Split){
 const fresh=(score:number=realmPolicy.start):Row=>({score,games:0,wins:0,losses:0,held:rawRealmIndex(score),placed:false,last:null});
 const reset=(playerId:string,row:Row)=>{const before=row.score,at=inactivityDeadline(row.last!);Object.assign(row,fresh());onChange?.({kind:'reset',playerId,at,before,after:row.score,delta:row.score-before})};
 // Friends brought by members keep their fixed level: members are rated against it, the friend never changes.
 const guests=guestRatings(s);
 // A member starts at the level picked for them (startScore), else 1000; a restart after a long break is at 1000.
 let rows=new Map<string,Row>(s.players.map(p=>[p.id,guests.has(p.id)?{...fresh(),score:guests.get(p.id)!(now),held:rawRealmIndex(guests.get(p.id)!(now))}:fresh(p.startScore??realmPolicy.start)]));
 const seen=new Set<string>();
 let games:RatedGame[]=[];
 const practice=new Set(s.events?.filter(e=>!eventRankingEnabled(e)).map(e=>e.id)??[]);
 const ordered=[...s.matches].sort((a,b)=>(a.end??Infinity)-(b.end??Infinity)||a.id.localeCompare(b.id)).filter(m=>{if(practice.has(m.eventId)||seen.has(m.id)||!include(m))return false;if(![...m.a,...m.b].every(id=>rows.has(id)))return false;seen.add(m.id);return true});
 // Realms settle once per activity: the last included match of an activity is its checkpoint.
 const last=new Map<string,number>();ordered.forEach((m,i)=>last.set(m.eventId,i));
 const participants=new Map<string,Set<string>>();
 let nextAdjustment=0;
 const adjust=(until:number)=>{for(;nextAdjustment<adjustments.length&&adjustments[nextAdjustment].at<until;nextAdjustment++){const g=adjustments[nextAdjustment],row=rows.get(g.playerId);if(!row)continue;if(row.last!==null&&inactiveAt(row.last,g.at))reset(g.playerId,row);const before=row.score;row.score+=g.delta;settleRow(row);onChange?.({kind:'adjustment',playerId:g.playerId,at:g.at,before,after:row.score,delta:g.delta,adjustmentIndex:nextAdjustment})}};
 const play=(m:Match,i:number)=>{
  adjust(m.end!);
  // A no-show only rates the absent players: one loss each against the other team, from the scores before it.
  const absent=noShowPlayers(m),counted=(absent.length?absent:[...m.a,...m.b]).filter(id=>!guests.has(id));
  const ids=participants.get(m.eventId)??new Set<string>();for(const id of counted)ids.add(id);participants.set(m.eventId,ids);
  for(const id of [...m.a,...m.b]){const level=guests.get(id);if(level)rows.get(id)!.score=level(m.start??m.end!)}
  const restarted=new Set<string>();
  for(const id of counted){const row=rows.get(id)!;if(row.last!==null&&inactiveAt(row.last,m.start??m.end!)){reset(id,row);restarted.add(id)}}
  const beforeMatch=absent.length?new Map([...m.a,...m.b].map(id=>[id,{...rows.get(id)!}])):rows;
  const facts=absent.length?(['a','b'] as const).filter(team=>m[team].some(id=>absent.includes(id))).map(team=>({index:0,a:0,b:0,winner:team==='a'?'b' as const:'a' as const})):gameFacts(m);
  for(const g of facts){
   const side=(ids:string[])=>ids.map(id=>beforeMatch.get(id)!);
   const {changes,avg}=changesWithAverages(side(m.a),side(m.b),g.winner,doubles);
   // 先按原顺序记录本局所有人的赛前分，再一起更新。复用回放列表，省掉每局的临时数组。
   const first=games.length;
   for(const team of ['a','b'] as const)for(let i=0;i<m[team].length;i++){
    const id=m[team][i];
    if(guests.has(id)||absent.length&&(!absent.includes(id)||g.winner===team))continue;
    const row=rows.get(id)!,c=changes[team][i];
    games.push({matchId:m.id,eventId:m.eventId,gameIndex:g.index,playerId:id,side:team,won:g.winner===team,before:row.score,after:row.score+c.delta,delta:c.delta,k:c.k,expected:c.expected,opponent:c.opponent,team:avg[team],start:m.start??m.end!,end:m.end!,margin:team==='a'?g.a-g.b:g.b-g.a,settled:settled(m),reset:restarted.delete(id)});
   }
   for(let j=first;j<games.length;j++){
    const game=games[j],row=rows.get(game.playerId)!;
    row.score=game.after;row.games++;if(game.won)row.wins++;else row.losses++;
    onChange?.({kind:'game',playerId:game.playerId,at:game.end,before:game.before,after:game.after,delta:game.delta,game});
   }
  }
  for(const id of counted)rows.get(id)!.last=m.end!;
  if(last.get(m.eventId)===i)for(const id of participants.get(m.eventId)!)settleRow(rows.get(id)!);
 };
 const finish=()=>{
  adjust(now===undefined?Infinity:now+1);
  for(const [id,level] of guests)rows.get(id)!.score=level(now);
  if(now!==undefined)for(const [id,row] of rows)if(row.last!==null&&inactiveAt(row.last,now))reset(id,row);
 };

 // 仅账本需要同时计算实时分和已结算分。若两类活动按时间交错，仍走两次独立回放。
 const pending=split?ordered.findIndex(m=>!settled(m)):-1;
 const cut=pending<0?ordered.length:pending;
 if(!split||ordered.some((m,i)=>i>=cut&&settled(m))){
  ordered.forEach(play);
  finish();
  return {rows,games};
 }

 // 先按本次时间、计分开关和参赛资格筛选排序，再逐字比较整段对局与全部起始条件。
 // 键过大时不保留。来宾当前分和各时点水平、调分顺序都参与比较。
 const cache=split.cache;
 const key=cache&&cut>0&&cut<=8192?JSON.stringify([
  s.players.map(p=>[p.id,rows.get(p.id)!.score,guests.has(p.id),p.guestLevels]),
  adjustments,ordered.slice(0,cut),
 ]):null;
 if(key&&cache?.prefix?.key===key){
  rows=copyRows(cache.prefix.rows);
  games=cache.prefix.games.slice();
  nextAdjustment=cache.prefix.nextAdjustment;
 }else{
  for(let i=0;i<cut;i++)play(ordered[i],i);
  if(cache){
   cache.prefix=undefined;
   if(key&&key.length<=2*1024*1024&&games.length<=32768){
    for(const game of games)Object.freeze(game);
    cache.prefix={key,rows:copyRows(rows),games:games.slice(),nextAdjustment};
   }
  }
 }
 if(cut<ordered.length){
  // 已结算分在此处分支，不能把末尾调分、长期未参赛重置提前应用到还在打的对局。
  const resume=copyRows(rows),position=nextAdjustment;
  finish();split.done=rows;
  rows=resume;nextAdjustment=position;
  for(let i=cut;i<ordered.length;i++)play(ordered[i],i);
 }
 finish();
 split.done??=rows;
 return {rows,games};
}
export type RealmSnapshot=ReturnType<typeof realmProgress>&{ratedGames:number;wins:number;losses:number;placement:boolean;pendingGames:number;pendingChange:number};
/** Visible realm and 修为 include only activities that have concluded; running ones show as pending. */
type LedgerState=Pick<State,'players'|'matches'|'events'>&Partial<Pick<State,'audits'>>;
export function realmLedger(s:LedgerState,now=Date.now()){
 return replayWithLedger(s,now).ledger;
}
/** 排场实力与实时积分取自同一次回放。已结算境界仍单独排除未结束活动。 */
export function replayWithLedger(s:LedgerState,now:number,cache?:RealmReplayCache){
 const adjustments=ratingAdjustments(s);
 const settled=settledMatchFilter(s,now),rated=(m:Match)=>isRatedMatch(m,now);
 const split:Split={cache};
 const live=replay(s,rated,settled,realmPolicy.doubles,now,adjustments,undefined,split);
 const done=split.done??replayRealmScores(s,m=>rated(m)&&settled(m),()=>true,realmPolicy.doubles,now,adjustments).rows;
 const byPlayer=new Map<string,RatedGame[]>();
 for(const g of live.games){const list=byPlayer.get(g.playerId);if(list)list.push(g);else byPlayer.set(g.playerId,[g])}
 const snapshot=new Map(s.players.map(p=>{const row=done.get(p.id)!,liveRow=live.rows.get(p.id)!,pendingGames=(byPlayer.get(p.id)??[]).filter(g=>!g.settled).length;
  return [p.id,{...realmProgress(row.score,row.held),ratedGames:row.games,wins:row.wins,losses:row.losses,placement:row.games<realmPolicy.placementGames,pendingGames,pendingChange:pendingGames?liveRow.score-row.score:0} satisfies RealmSnapshot]}));
 /** games: every completed rated game, including running activities, for the live leaderboards. */
 return {live,ledger:{snapshot,games:live.games,byPlayer}};
}
export type RealmLedger=ReturnType<typeof realmLedger>;
/** What members see during placement: no realm, stage or realm progress, only the settled count and 修为. */
export type PlacementRealm={placement:true;ratedGames:number;placementGames:number;score:number;wins:number;losses:number;pendingGames:number;pendingChange:number;realm:null;stage:null};
export type VisibleRealm=PlacementRealm|(RealmSnapshot&{placement:false;placementGames:number});
/** Placement counts only settled rated games (the same settle-after-activity rule as the realm), so
 * games of a running activity stay pending and the realm first appears once the 10th game settles.
 * The full snapshot stays internal for replay, the migration audit and tests. */
export function visibleRealm(r:RealmSnapshot):VisibleRealm{
 const placementGames=realmPolicy.placementGames;
 if(!r.placement)return {...r,placement:false,placementGames};
 return {placement:true,ratedGames:r.ratedGames,placementGames,score:r.score,wins:r.wins,losses:r.losses,pendingGames:r.pendingGames,pendingChange:r.pendingChange,realm:null,stage:null};
}
export function realmSnapshot(s:Pick<State,'players'|'matches'|'events'>&Partial<Pick<State,'audits'>>,now=Date.now()){return realmLedger(s,now).snapshot}
export function playerRealm(s:Pick<State,'players'|'matches'|'events'>&Partial<Pick<State,'audits'>>,id:string,now=Date.now()){return realmSnapshot(s,now).get(id)!}

/** One-time switch from the old cumulative growth rule to the Elo-based 修为. Scores are derived from match
 * history on every read, so the marker only records the switch and its audit. */
export function enableEloRealms(s:State,now=Date.now()){
 if(!s.settings.initialized||s.settings.realmVersion==='elo-v1')return null;
 const snapshot=realmSnapshot(s,now);s.settings.realmVersion='elo-v1';
 return {version:'elo-v1',start:realmPolicy.start,players:s.players.map(p=>{const r=snapshot.get(p.id)!;return {playerId:p.id,score:r.score,realm:r.realm,ratedGames:r.ratedGames,legacyBase:p.cultivationBase??null}})};
}

/** Match cards label each team with the realm of its average settled 修为; a team with a player in placement shows 定级中. */
export function teamRealmLabel(scores:{score:number;placement:boolean}[]){return scores.some(r=>r.placement)?'定级中':realmByScore(scores.reduce((n,r)=>n+r.score,0)/scores.length)}
