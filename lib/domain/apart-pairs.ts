import {z} from 'zod';
import {parseDomainCommand} from './command-contract';
import {isClubOwner} from './ownership';
import {fail,type Account,type State} from './types';

/** 不同场 (docs/APART_PAIRS.md): two players the owner or an administrator keeps apart are never put in the same game by
 * the automatic scheduling, neither as partners nor as opponents. The list is club-wide and hidden like the pairing odds:
 * only the owner and administrators see or change it. Hand-made lineups and swaps are not restricted. */
export type ApartPair=[string,string];

const id=z.string().min(1).max(100);
const schemas={apartPairs:z.object({pairs:z.array(z.tuple([id,id])).max(30)})};

/** Who each player is kept apart from. */
export function apartOf(s:Pick<State,'settings'>){
 const apart=new Map<string,Set<string>>();
 for(const [a,b] of s.settings.apartPairs??[]){
  if(!apart.has(a))apart.set(a,new Set());if(!apart.has(b))apart.set(b,new Set());
  apart.get(a)!.add(b);apart.get(b)!.add(a);
 }
 return apart;
}

/** A queue (most due first) with at most one of each kept-apart pair: the later, less due one waits. Whatever is then
 * picked from it, and any swap that only uses it, never puts the two in one game. */
export function keepApart<T extends string>(order:readonly T[],apart:ReadonlyMap<string,ReadonlySet<string>>):T[]{
 if(!apart.size)return [...order];
 const kept:T[]=[];
 for(const x of order){const away=apart.get(x);if(!away||!kept.some(k=>away.has(k)))kept.push(x)}
 return kept;
}

/** Whether two kept-apart players are among these ids (one game). */
export function clashes(ids:readonly string[],apart:ReadonlyMap<string,ReadonlySet<string>>){
 if(!apart.size)return false;
 for(const x of ids){const away=apart.get(x);if(away&&ids.some(y=>away.has(y)))return true}
 return false;
}

/** Only the owner and administrators receive the list. */
export function apartPairsView(s:State,a:Account){
 if(a.role!=='admin'&&!isClubOwner(s,a))return undefined;
 return s.settings.apartPairs?.length?s.settings.apartPairs:undefined;
}

export function applyApartPairs(s:State,a:Account,action:string,input:unknown,now:number){
 const command=parseDomainCommand(schemas,action,input);if(!command)return false;
 if(a.role!=='admin'&&!isClubOwner(s,a))fail('403: 仅副宗主可以执行此操作');
 const known=new Set(s.players.map(x=>x.id)),seen=new Set<string>(),pairs:ApartPair[]=[];
 for(const [x,y] of command.payload.pairs){
  if(!known.has(x)||!known.has(y))fail('球友不存在');
  if(x===y)fail('请选择两位不同的球友');
  const key=x<y?x+'|'+y:y+'|'+x;if(seen.has(key))continue;seen.add(key);pairs.push([x,y]);
 }
 if(pairs.length)s.settings.apartPairs=pairs;else delete s.settings.apartPairs;
 // Like the pairing odds, the audit records that the list changed, not who is kept apart.
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action,reason:'更新不同场名单',changes:{count:pairs.length}});
 return true;
}
