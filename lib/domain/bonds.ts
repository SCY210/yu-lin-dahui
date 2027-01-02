import {z} from 'zod';
import {parseDomainCommand} from './command-contract';
import {finished} from './social';
import {gameFacts} from './game-facts';
import {guestIds,isGuest} from './guests';
import {isClubOwner} from './ownership';
import {fail,type Account,type Match,type State} from './types';
import {battleMarks,carriedAt,markOf,petBondBonus,petCarriers} from './pet-buffs';
import type {OldBonuses,WithOldBonuses} from './old-bonuses';

import {bondTiers,bondTierIndex,bondGamePoints,bondWinPoints,giftNoticeDays,recordedGiftPoints,type BondRow,type BondPair,type GiftNotice,type GiftRecord,type MatchBondTiers,type MatchBondSide} from './bond-tiers';
export * from './bond-tiers';

/** A gift row of this member's own ledger: a shop gift they gave or received. Members cannot give coins to each other, so
 * nobody pools coins; coin gifts from the short time they were allowed stay in the ledger and still count. A cancelled shop
 * gift counts for nothing. */
function giftRows(s:Pick<State,'treasureLedger'|'treasureOrders'>,playerId:string){
 const cancelled=new Set(s.treasureOrders.filter(o=>o.status==='cancelled').map(o=>o.id));
 return s.treasureLedger.filter(r=>r.playerId===playerId&&(r.giftTo||r.giftFrom)&&!(r.orderId&&cancelled.has(r.orderId)));
}

/** Every member this player has a bond with, strongest first. Partner games and gifts are replayed in time order so each
 * game gets the boost of the stage the pair had reached by then. Both members of a pair derive the same score. */
type BondState=Pick<State,'matches'|'players'|'accounts'|'treasureLedger'|'treasureOrders'>&WithOldBonuses;
type BondGift=Pick<State['treasureLedger'][number],'playerId'|'giftTo'|'giftFrom'|'giftValue'|'giftAffinity'|'delta'|'at'|'requestId'>;
/** Only immutable replay facts enter the shared cache, never a request's State or mutable match arrays. */
/** `pets`: the players who carried a hatched pet when the match started, for the 灵宠 道缘 bonus (lib/domain/pet-buffs.ts);
 * once the 灵宠 records are gone, as written down in `old` (lib/domain/old-bonuses.ts). */
function bondMatches(matches:Match[],players:BondState['players'],old?:OldBonuses){
 const carriers:ReturnType<typeof petCarriers>=old?new Map():petCarriers(players),marks=carriers.size?battleMarks(players,matches):undefined;
 // 斗法: a pet knocked out sits its owner's next activity out (lib/domain/pet-buffs.ts battleMarks)
 const carrying=(id:string,m:Match)=>{const c=carriedAt(carriers.get(id),m.start??m.end!);return !!c&&!markOf(marks!,id,m.eventId,c.pet.id).wounded};
 return matches.map(m=>({id:m.id,eventId:m.eventId,end:m.end!,a:[...m.a],b:[...m.b],games:gameFacts(m).map(g=>({index:g.index,winner:g.winner})),
  pets:old?old.bonds[m.id]??[]:carriers.size?[...m.a,...m.b].filter(id=>carriers.has(id)&&carrying(id,m)):[]}));
}
/** Partners who both carry a pet and win a game together gain petBondBonus.points each, at most perEvent times an activity. */
function petBond(counts:Map<string,number>,m:BondMatch,x:string,y:string,won:boolean){
 if(!won||!m.pets.includes(x)||!m.pets.includes(y))return 0;
 const key=m.eventId+'|'+(x<y?x+'|'+y:y+'|'+x),used=counts.get(key)??0;
 if(used>=petBondBonus.perEvent)return 0;
 counts.set(key,used+1);return petBondBonus.points;
}
type BondMatch=ReturnType<typeof bondMatches>[number];
export function bondRows(s:BondState,playerId:string,matches:Match[]=finished(s as State)):BondRow[]{
 return replayBondRows(playerId,bondMatches(matches.filter(m=>m.a.includes(playerId)||m.b.includes(playerId)),s.players,s.settings?.oldBonuses),giftRows(s,playerId),guestIds(s));
}
function replayBondRows(playerId:string,matches:BondMatch[],gifts:BondGift[],guests:Set<string>):BondRow[]{
 const steps:{at:number;order:string;other:string;points:(score:number)=>number;game?:boolean;won?:boolean;sent?:number;received?:number}[]=[];
 const petCounts=new Map<string,number>();
 for(const m of matches){
  const side=m.a.includes(playerId)?'a':m.b.includes(playerId)?'b':null;if(!side)continue;
  const partners=m[side].filter(id=>id!==playerId);if(!partners.length)continue;
  for(const g of m.games)for(const other of partners){
   const won=g.winner===side;
   steps.push({at:m.end!,order:m.id+':'+String(g.index).padStart(3,'0'),other,game:true,won,points:score=>(bondGamePoints+(won?bondWinPoints:0))*bondTiers[bondTierIndex(score)].boost+petBond(petCounts,m,playerId,other,won)});
  }
 }
 for(const r of gifts){
  const value=r.giftValue??Math.abs(r.delta),other=(r.giftTo??r.giftFrom)!;
  steps.push({at:r.at,order:r.requestId.replace(/^gift:/,''),other,points:()=>recordedGiftPoints(r),...(r.giftTo?{sent:value}:{received:value})});
 }
 steps.sort((x,y)=>x.at-y.at||x.order.localeCompare(y.order)||x.other.localeCompare(y.other));
 const rows=new Map<string,BondRow>();
 for(const step of steps){
  if(step.other===playerId||guests.has(step.other))continue;
  const row=rows.get(step.other)??{playerId:step.other,score:0,games:0,wins:0,giftsSent:0,giftsReceived:0};
  row.score+=step.points(row.score);
  if(step.game){row.games++;if(step.won)row.wins++}
  row.giftsSent+=step.sent??0;row.giftsReceived+=step.received??0;rows.set(step.other,row);
 }
 return [...rows.values()].filter(r=>r.score>0).sort((a,b)=>b.score-a.score||a.playerId.localeCompare(b.playerId));
}

function member(s:State,playerId:string,message:string){const p=s.players.find(p=>p.id===playerId);if(!p?.enabled||isGuest(s,playerId)||!s.accounts.some(a=>a.playerId===playerId))fail(message);return p}
/** The giving member and the receiving member of a gift; a member cannot give to themselves. */
export function giftParties(s:State,a:Account,toPlayerId:string){
 if(toPlayerId===a.playerId)fail('不能送给自己');
 return {from:member(s,a.playerId,'只有已启用的正式球友可以送礼'),to:member(s,toPlayerId,'只能送给已启用的正式球友')};
}
const message=z.string().trim().max(60,'留言最多60字').default('');
export const giftMessageInput=message;
const schemas={giftSeen:z.object({ids:z.array(z.string().min(1).max(200)).min(1).max(50)}).strict()};
const actions=new Set(Object.keys(schemas));
export function isBondAction(action:string){return actions.has(action)}

/** Gifts this member received and has not acknowledged yet. */
export function giftNotices(s:Pick<State,'treasureLedger'|'treasureOrders'>,a:Pick<Account,'playerId'|'giftSeen'>,now:number):GiftNotice[]{
 const seen=new Set(a.giftSeen??[]),since=now-giftNoticeDays*86400000,instant=new Set(s.treasureOrders.filter(o=>(o.kind==='gift'||o.kind==='horn'||o.kind==='alias')&&o.status==='fulfilled').map(o=>o.id)),horns=new Set(s.treasureOrders.filter(o=>o.kind==='horn').map(o=>o.id)),aliases=new Set(s.treasureOrders.filter(o=>o.kind==='alias').map(o=>o.id));
 return giftRows(s,a.playerId).filter(r=>r.giftFrom&&r.at>=since&&r.at<=now&&!seen.has(r.id))
  .map(r=>({id:r.id,fromPlayerId:r.giftFrom!,coins:Math.max(0,r.delta),...(r.giftItem?{item:r.giftItem}:{}),...(r.orderId&&instant.has(r.orderId)?{instant:true}:{}),...(r.orderId&&horns.has(r.orderId)?{horn:true}:{}),...(r.orderId&&aliases.has(r.orderId)?{alias:true}:{}),value:r.giftValue??r.delta,...(r.giftAffinity!==undefined?{affinity:r.giftAffinity}:{}),...(r.message?{message:r.message}:{}),at:r.at}))
  .sort((x,y)=>x.at-y.at||x.id.localeCompare(y.id));
}

/** Every gift between members, newest first, from the giver's ledger row (the one naming the receiver). For the owner
 * and administrators only; a refunded shop gift stays in the list, marked cancelled. */
export function giftHistory(s:Pick<State,'treasureLedger'|'treasureOrders'>,limit=200):GiftRecord[]{
 const orders=new Map(s.treasureOrders.map(o=>[o.id,o]));
 return s.treasureLedger.filter(r=>r.giftTo).sort((x,y)=>y.at-x.at||y.id.localeCompare(x.id)).slice(0,limit).map(r=>{
  const order=r.orderId?orders.get(r.orderId):undefined,item=r.giftItem??(order&&`${order.productName} × ${order.quantity}`);
  return {id:r.id,from:r.playerId,to:r.giftTo!,...(item?{item}:{}),value:r.giftValue??Math.abs(r.delta),...(r.message?{message:r.message}:{}),at:r.at,...(order?.status==='cancelled'?{cancelled:true as const}:{})};
 });
}

/** Every pair of members with a bond, strongest first, replayed the same way as `bondRows` so both agree. */
export function bondPairs(s:BondState,matches:Match[]=finished(s as State)):BondPair[]{
 const cancelled=new Set(s.treasureOrders.filter(o=>o.status==='cancelled').map(o=>o.id));
 return replayBondPairs(bondMatches(matches,s.players,s.settings?.oldBonuses),s.treasureLedger.filter(r=>r.giftTo&&!(r.orderId&&cancelled.has(r.orderId))),guestIds(s));
}
function replayBondPairs(matches:BondMatch[],gifts:BondGift[],guests:Set<string>):BondPair[]{
 const steps:{at:number;order:string;key:string;game?:boolean;won?:boolean;gift?:number;giftPoints?:number;pet?:number}[]=[];
 const petCounts=new Map<string,number>();
 const key=(x:string,y:string)=>x<y?x+'|'+y:y+'|'+x;
 for(const m of matches)for(const side of ['a','b'] as const){
  const team=[...new Set(m[side])];if(team.length<2)continue;
  for(const g of m.games)for(let i=0;i<team.length;i++)for(let j=i+1;j<team.length;j++)
   steps.push({at:m.end!,order:m.id+':'+String(g.index).padStart(3,'0'),key:key(team[i],team[j]),game:true,won:g.winner===side,pet:petBond(petCounts,m,team[i],team[j],g.winner===side)});
 }
 // Each gift appears once, on the giver's row.
 for(const r of gifts)if(r.giftTo)
  steps.push({at:r.at,order:r.requestId.replace(/^gift:/,''),key:key(r.playerId,r.giftTo),gift:r.giftValue??Math.abs(r.delta),giftPoints:recordedGiftPoints(r)});
 steps.sort((x,y)=>x.at-y.at||x.order.localeCompare(y.order));
 const pairs=new Map<string,BondPair>();
 for(const step of steps){
  const [a,b]=step.key.split('|');if(a===b||guests.has(a)||guests.has(b))continue;
  const pair=pairs.get(step.key)??{a,b,score:0,games:0,wins:0,gifts:0};
  pair.score+=step.game?(bondGamePoints+(step.won?bondWinPoints:0))*bondTiers[bondTierIndex(pair.score)].boost+(step.pet??0):step.giftPoints!;
  if(step.game){pair.games++;if(step.won)pair.wins++}else pair.gifts+=step.gift!;
  pairs.set(step.key,pair);
 }
 return [...pairs.values()].filter(p=>p.score>0).sort((x,y)=>y.score-x.score||x.a.localeCompare(y.a)||x.b.localeCompare(y.b));
}

/** Viewer-independent indexed facts. Pair replay is shared by administrative views and visible-lineup tiers.
 * Keep each ledger side independent: legacy gifts may be asymmetric. Raw pair facts never become a public list. */
export function bondHistory(s:BondState){
 const matches=bondMatches(finished(s as State),s.players,s.settings?.oldBonuses),guests=guestIds(s),byPlayer=new Map<string,BondMatch[]>(),gifts=new Map<string,BondGift[]>(),allGifts:BondGift[]=[];
 for(const match of matches)for(const id of new Set([...match.a,...match.b])){
  const rows=byPlayer.get(id);if(rows)rows.push(match);else byPlayer.set(id,[match]);
 }
 const cancelled=new Set(s.treasureOrders.filter(o=>o.status==='cancelled').map(o=>o.id));
 for(const gift of s.treasureLedger)if((gift.giftTo||gift.giftFrom)&&!(gift.orderId&&cancelled.has(gift.orderId))){
  const {playerId,giftTo,giftFrom,giftValue,giftAffinity,delta,at,requestId}=gift,snapshot={playerId,giftTo,giftFrom,giftValue,giftAffinity,delta,at,requestId};allGifts.push(snapshot);
  const rows=gifts.get(playerId);if(rows)rows.push(snapshot);else gifts.set(playerId,[snapshot]);
 }
 const rows=new Map<string,BondRow[]>();let pairs:BondPair[]|undefined,tiers:Map<string,number>|undefined;
 const pairKey=(a:string,b:string)=>a<b?a+'|'+b:b+'|'+a;
 const allPairs=()=>pairs??=replayBondPairs(matches,allGifts,guests);
 return {
  rowFor(playerId:string){let value=rows.get(playerId);if(!value){value=replayBondRows(playerId,byPlayer.get(playerId)??[],gifts.get(playerId)??[],guests);rows.set(playerId,value)}return value},
  pairs:allPairs,
  tierFor(a:string,b:string){tiers??=new Map(allPairs().map(p=>[pairKey(p.a,p.b),bondTierIndex(p.score)]));return tiers.get(pairKey(a,b))??0},
 };
}
export type BondHistory=ReturnType<typeof bondHistory>;

/** Caller supplies only matches in this viewer's visible workspace. Exposes current tiers for actual teammates,
 * never all pairs, exact affinity, gift values or giver/recipient history. Singles and guests have no pair badge. */
export function matchBondView(s:Pick<State,'players'|'accounts'|'matches'>,history:BondHistory):MatchBondTiers{
 const accounts=new Set(s.accounts.map(a=>a.playerId)),members=new Set(s.players.filter(p=>p.enabled&&!p.guestEventId&&accounts.has(p.id)).map(p=>p.id));
 const side=(ids:string[]):MatchBondSide|null=>ids.length===2&&ids[0]!==ids[1]&&ids.every(id=>members.has(id))?{players:[ids[0],ids[1]],tier:history.tierFor(ids[0],ids[1])}:null;
 const result:MatchBondTiers={};
 for(const m of s.matches){if(m.status==='cancelled'||m.a.length!==2||m.b.length!==2||new Set([...m.a,...m.b]).size!==4)continue;const a=side(m.a),b=side(m.b);if(a||b)result[m.id]={a,b}}
 return result;
}

/** The viewer's own bonds; only the owner and administrators also see the bonds between every pair of members.
 * Shared history is internal only. Recheck authorization and return independent rows on every projection. */
export function bondView(s:State,a:Account,matches?:Match[],history?:Pick<BondHistory,'rowFor'|'pairs'>){
 const all=history?undefined:matches??finished(s),rows=history?history.rowFor(a.playerId):bondRows(s,a.playerId,all);
 return {rows:history?rows.map(row=>({...row})):rows,...(a.role==='admin'||isClubOwner(s,a)?{pairs:history?history.pairs().map(pair=>({...pair})):bondPairs(s,all),gifts:giftHistory(s)}:{})};
}

export function applyBond(s:State,a:Account,action:string,input:unknown){
 const command=parseDomainCommand(schemas,action,input);if(!command)return false;
 const account=s.accounts.find(x=>x.id===a.id)??fail('账号不存在');
 account.giftSeen=[...new Set([...(account.giftSeen??[]),...command.payload.ids])].slice(-300);
 return true;
}
