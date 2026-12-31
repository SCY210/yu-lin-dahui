import {z} from 'zod';
import {parseDomainCommand} from './command-contract';
import {isClubOwner} from './ownership';
import {fail,type Account,type State} from './types';
import {guestHostPlayerId,guestIds,guestLevelAt} from './guests';
import {NEWBIE_BELOW} from './match-balance';

/** Hidden pairing odds for one future activity, set by the owner and administrators (docs/PAIRING_ODDS.md).
 * defaults: when one of `players` and one of `targets` share a court, they are partners with `percent` chance.
 * conditions: when both of `pair` share a court and one or two of `members` are the other two players, `pair` are
 * partners with `one` or `two` percent chance. A condition takes precedence over the defaults for the same two. */
export type PairingDefault={players:string[];targets:string[];percent:number};
export type PairingCondition={pair:[string,string];members:string[];one:number;two:number};
export type PairingOdds={eventId:string;defaults:PairingDefault[];conditions:PairingCondition[]};

const id=z.string().min(1).max(100),ids=z.array(id).min(1).max(60),percent=z.number().int().min(0).max(100);
const schemas={pairingOdds:z.object({eventId:id,
 defaults:z.array(z.object({players:ids,targets:ids,percent})).max(30),
 conditions:z.array(z.object({pair:z.tuple([id,id]),members:ids,one:percent,two:percent})).max(30)})};

export function eventPairingOdds(s:Pick<State,'settings'>,eventId:string){return s.settings.pairingOdds?.find(o=>o.eventId===eventId)}

/** Only the owner and administrators receive the odds, and only for activities that have not ended. */
export function pairingOddsView(s:State,a:Account,now:number){
 if(a.role!=='admin'&&!isClubOwner(s,a))return undefined;
 const open=new Set(s.events.filter(e=>e.deletedAt===undefined&&e.end>now&&!['ended','cancelled'].includes(e.status)).map(e=>e.id));
 const list=(s.settings.pairingOdds??[]).filter(o=>open.has(o.eventId));
 return list.length?list:undefined;
}

export function applyPairingOdds(s:State,a:Account,action:string,input:unknown,now:number){
 const command=parseDomainCommand(schemas,action,input);if(!command)return false;
 if(a.role!=='admin'&&!isClubOwner(s,a))fail('403: 仅副宗主可以执行此操作');
 const p=command.payload,e=s.events.find(x=>x.id===p.eventId&&x.deletedAt===undefined)??fail('活动不存在或已删除');
 if(e.end<=now||['ended','cancelled'].includes(e.status))fail('活动已结束');
 const known=new Set(s.players.map(x=>x.id)),check=(list:string[])=>{if(list.some(x=>!known.has(x)))fail('球友不存在')};
 const unique=(list:string[])=>[...new Set(list)];
 const defaults=p.defaults.map(d=>({players:unique(d.players),targets:unique(d.targets),percent:d.percent}));
 const conditions=p.conditions.map(c=>({pair:c.pair,members:unique(c.members),one:c.one,two:c.two}));
 for(const d of defaults){check(d.players);check(d.targets)}
 for(const c of conditions){check(c.pair);check(c.members);if(c.pair[0]===c.pair[1])fail('请选择两位不同的球友');if(c.members.some(x=>c.pair.includes(x)))fail('条件道友不能是选定的两人')}
 // Entries of activities that are over no longer matter.
 const open=new Set(s.events.filter(x=>x.deletedAt===undefined&&x.end>now).map(x=>x.id));
 const rest=(s.settings.pairingOdds??[]).filter(o=>o.eventId!==e.id&&open.has(o.eventId));
 const next=defaults.length||conditions.length?[...rest,{eventId:e.id,defaults,conditions}]:rest;
 if(next.length)s.settings.pairingOdds=next;else delete s.settings.pairingOdds;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action,reason:'更新临时排场',changes:{eventId:e.id}});
 return true;
}

type Wish={x:string;y:string;percent:number};
/** The odds that apply to two players of these four, strongest rule first. */
export function courtWishes(odds:PairingOdds|undefined,four:string[]){
 const wishes:Wish[]=[],seen=new Set<string>();
 if(!odds)return wishes;
 const add=(x:string,y:string,percent:number)=>{const key=x<y?x+'|'+y:y+'|'+x;if(x===y||seen.has(key)||!four.includes(x)||!four.includes(y))return;seen.add(key);wishes.push({x,y,percent})};
 for(const c of odds.conditions){
  const [x,y]=c.pair;if(!four.includes(x)||!four.includes(y))continue;
  const count=four.filter(v=>v!==x&&v!==y&&c.members.includes(v)).length;
  if(count)add(x,y,count===2?c.two:c.one);
 }
 for(const d of odds.defaults)for(const x of d.players)for(const y of d.targets)add(x,y,d.percent);
 return wishes;
}

/** A rule at 0% or 100% is a must (owner's instruction, 2026-11-21): when the two share a court they are always
 * opponents or always partners, in planned and live scheduling alike, even if balance would split them otherwise. Only
 * 锁组, 天机战帖 and fixed partners, which the organiser or the players set for this activity, come first. */
export const mustPercent=(percent:number)=>percent===0||percent===100;
export function hasMustWish(odds:PairingOdds|undefined,four:string[]){return courtWishes(odds,four).some(w=>mustPercent(w.percent))}

/** 萌新来宾和带他来的人 (owner's request, 2026-12-06; no page describes it, docs/PAIRING_ODDS.md): a guest whose chosen
 * level is 凡人 or 炼气 should not end up as a stranger's partner when the newbies present cannot fill a doubles game of
 * their own. So when fewer than three of the others present are newbies (guest level or member rating below 850), and
 * the guest's host is present too, the pair gets an extra 20% chance to be partners whenever they share a court. A
 * drawn chance holds even when the game becomes lopsided; only gender protection still comes first (owner's choice). */
export const NEWBIE_GUEST_HOST_PERCENT=20;
export function newbieGuestHostPairs(s:Pick<State,'players'|'accounts'>,present:readonly string[],rating:(id:string)=>number,at:number){
 const guests=guestIds(s),players=new Map(s.players.map(p=>[p.id,p]));
 const newbie=(id:string)=>guests.has(id)?guestLevelAt(players.get(id)??{},at)<NEWBIE_BELOW:rating(id)<NEWBIE_BELOW;
 const pairs:[string,string][]=[];
 for(const id of present){
  if(!guests.has(id)||!newbie(id))continue;
  const host=guestHostPlayerId(s,id);if(!host||host===id||!present.includes(host))continue;
  if(present.filter(other=>other!==id&&newbie(other)).length<3)pairs.push([id,host]);
 }
 return pairs;
}

/** The ways these four may split into two teams once the odds are drawn: each rule in turn keeps the splits where the
 * two are partners (with its chance) or opponents, unless no split is left. With no rule all three splits remain;
 * `start` narrows them first (the splits that keep 锁组 or a 天机战帖 together), so those always win. Then each pair of
 * `together` (newbieGuestHostPairs) in these four, unless a rule above already covers them, is kept together with an
 * extra 20% chance; otherwise the splits stay as they are. */
export function oddsSplits(odds:PairingOdds|undefined,four:string[],rand:()=>number,start?:string[][][]){return oddsDraw(odds,four,rand,start).splits}
/** oddsSplits, and whether a 萌新来宾 pair was drawn together: that split then only has to keep gender protection. */
export function oddsDraw(odds:PairingOdds|undefined,four:string[],rand:()=>number,start?:string[][][],together:readonly (readonly [string,string])[]=[]){
 const [a,b,c,d]=four;
 let splits=start??[[[a,b],[c,d]],[[a,c],[b,d]],[[a,d],[b,c]]];
 const wishes=courtWishes(odds,four),key=(x:string,y:string)=>x<y?x+'|'+y:y+'|'+x,ruled=new Set(wishes.map(w=>key(w.x,w.y)));
 let boosted=false;
 const keep=(x:string,y:string,partners:boolean)=>{const next=splits.filter(split=>split.some(team=>team.includes(x)&&team.includes(y))===partners);if(next.length)splits=next};
 for(const w of wishes)keep(w.x,w.y,rand()*100<w.percent);
 for(const [x,y] of together){
  if(!four.includes(x)||!four.includes(y)||ruled.has(key(x,y)))continue;
  if(rand()*100>=NEWBIE_GUEST_HOST_PERCENT)continue;
  const before=splits;keep(x,y,true);if(splits!==before)boosted=true;
 }
 return {splits,boosted};
}

/** A random stream for the draws, apart from the seeded lineup search so that search is unchanged. */
export function oddsRandom(seed:number){
 // Mix the seed first: neighbouring seeds (one per planned round) must not give neighbouring draws.
 let rng=seed>>>0;rng=Math.imul(rng^rng>>>16,0x85ebca6b);rng=Math.imul(rng^rng>>>13,0xc2b2ae35);rng=(rng^rng>>>16)>>>0;
 return ()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296}}
