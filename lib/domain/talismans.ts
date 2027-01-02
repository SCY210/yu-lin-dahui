import {z} from 'zod';
import {isGuest} from './guests';
import {isClubOwner} from './ownership';
import {parseDomainCommand} from './command-contract';
import {eventRankingEnabled} from './event-ranking';
import {bountyEvent,bountyOutcome} from './bounties';
import {realmLedger,type RatedGame,type RealmLedger} from './realm-rating';
import {seasonGameScope,seasonPointsPolicy} from './season-points';
import {rankingQuarter} from '../ranking-quarter';
import {fail,month,type Account,type State} from './types';
import {battleMarks,petCarriers} from './pet-buffs';
import {pointBonusAt,type OldPointBonus,type WithOldBonuses} from './old-bonuses';
import {defaultTalismanUsesPerQuarter,doubleTalismanHours,talismanCatalog,talismanKinds,talismanName,type ActiveTalisman,type TalismanKind,type TalismanRecord,type TalismanSettings} from './talisman-catalog';
export * from './talisman-catalog';

const price=z.number().int().min(1).max(1000000);
export const talismanBuyInput=z.object({kind:z.enum(talismanKinds),expectedPrice:price,requestId:z.string().uuid()}).strict();
export const talismanUseInput=z.object({kind:z.enum(talismanKinds)}).strict();
/** `prices` is optional: 灵符 are no longer sold (2026-12-10), so the shop only sends `perQuarter`; older clients still send prices. */
export const talismanSettingsInput=z.object({prices:z.object(Object.fromEntries(talismanKinds.map(k=>[k,price])) as Record<TalismanKind,typeof price>).strict().optional(),perQuarter:z.number().int().min(0).max(100)}).strict();
const schemas={talismanBuy:talismanBuyInput,talismanUse:talismanUseInput,talismanSettings:talismanSettingsInput};
export const talismanActions=Object.keys(schemas);
export function isTalismanAction(action:string){return talismanActions.includes(action)}

export function talismanSettings(s:Pick<State,'settings'>):TalismanSettings{
 const saved=s.settings.talismans;
 return {prices:Object.fromEntries(talismanCatalog.map(t=>[t.id,saved?.prices?.[t.id]??t.price])) as Record<TalismanKind,number>,perQuarter:saved?.perQuarter??defaultTalismanUsesPerQuarter};
}
export const gameKey=(g:Pick<RatedGame,'matchId'|'gameIndex'|'playerId'>)=>g.matchId+':'+g.gameIndex+':'+g.playerId;
export const bountyKey=(eventId:string,playerId:string)=>eventId+':'+playerId;

/** What every used talisman did, replayed from the records like the points themselves, so a corrected score moves
 * the effect with it. `doubled`, `shielded` and `kept` hold game keys (gameKey); `spared` holds bounty keys
 * (bountyKey). `consumed` lists the talismans already spent on a game or bounty.
 * The 灵宠 talents replay here too (lib/domain/pet-buffs.ts): 再生 adds its game to `kept` and to `revived`; 潜伏 puts the
 * first lost game of an activity in `lurked` with the share of a win's base points it earns; 月华 puts the first game won
 * after a loss in the same activity in `moonlit` with the share of a win's base points it adds. A talent goes before a
 * talisman, so the talisman stays for a later game. Once the 灵宠 records are gone the bonuses come from the written-down
 * results instead (lib/domain/old-bonuses.ts). */
export type TalismanEffects={doubled:Set<string>;shielded:Set<string>;kept:Set<string>;spared:Set<string>;consumed:Set<string>;revived:Set<string>;lurked:Map<string,number>;moonlit:Map<string,number>;spirited:Set<string>};
type Use={id:string;kind:TalismanKind;usedAt:number};
function usesOf(s:Pick<State,'players'>){
 const uses=new Map<string,Use[]>();
 for(const p of s.players){const list=(p.talismans??[]).filter((t):t is TalismanRecord&{usedAt:number}=>t.usedAt!==undefined).map(t=>({id:t.id,kind:t.kind,usedAt:t.usedAt})).sort((a,b)=>a.usedAt-b.usedAt||a.id.localeCompare(b.id));if(list.length)uses.set(p.id,list)}
 return uses;
}
const replayOrder=(a:RatedGame,b:RatedGame)=>a.end-b.end||a.matchId.localeCompare(b.matchId)||a.gameIndex-b.gameIndex;
/** The first unspent talisman of a kind that was used before the game began. */
function claim(list:Use[]|undefined,kind:TalismanKind,start:number,consumed:Set<string>){
 const use=list?.find(u=>u.kind===kind&&u.usedAt<=start&&!consumed.has(u.id));
 if(use)consumed.add(use.id);
 return !!use;
}
type EffectState=Pick<State,'players'|'events'|'matches'|'audits'>&WithOldBonuses;
export function talismanEffects(s:EffectState,games:RatedGame[],now:number):TalismanEffects{
 const effects:TalismanEffects={doubled:new Set(),shielded:new Set(),kept:new Set(),spared:new Set(),consumed:new Set(),revived:new Set(),lurked:new Map(),moonlit:new Map(),spirited:new Set()};
 const uses=usesOf(s),old=s.settings?.oldBonuses,pets:ReturnType<typeof petCarriers>=old?new Map():petCarriers(s.players);
 const withBonus=old?new Set(Object.values(old.points).flatMap(row=>Object.keys(row))):new Set(pets.keys());if(!uses.size&&!withBonus.size)return effects;
 const marks=battleMarks(pets.size?s.players:[],s.matches),none:OldPointBonus={};
 const events=new Map(s.events.map(e=>[e.id,e])),matches=new Map(s.matches.map(m=>[m.id,m])),window=doubleTalismanHours*3600000;
 // The same games and order as the season points (lib/domain/ranking.ts): practice activities never count.
 const counted=games.filter(g=>(uses.has(g.playerId)||withBonus.has(g.playerId))&&matches.has(g.matchId)&&(()=>{const e=events.get(g.eventId);return !e||eventRankingEnabled(e)})()).sort(replayOrder);
 const streaks=new Map<string,Map<string,number>>(),lost=new Set<string>(),revivedIn=new Set<string>(),moonIn=new Set<string>();
 for(const g of counted){
  const list=uses.get(g.playerId),key=gameKey(g),activity=g.eventId+'|'+g.playerId;
  // 斗法: a pet knocked out sits the activity out (no 潜伏 or 再生); one that won adds points to each game won in it
  const bonus=old?old.points[g.eventId]?.[g.playerId]??none:pets.has(g.playerId)?pointBonusAt(pets.get(g.playerId),g.playerId,g.eventId,events.get(g.eventId)?.start??g.start,marks):none;
  if(g.won&&bonus.spirit)effects.spirited.add(key);
  if(g.won){
   if(list?.some(u=>u.kind==='double'&&u.usedAt<=g.start&&g.start<u.usedAt+window))effects.doubled.add(key);
   if(bonus.rally!==undefined&&lost.has(activity)&&!moonIn.has(activity)){effects.moonlit.set(key,bonus.rally);moonIn.add(activity)}
  }else if(bonus.lurk!==undefined&&!lost.has(activity))effects.lurked.set(key,bonus.lurk);
  else if(claim(list,'shield',g.start,effects.consumed))effects.shielded.add(key);
  if(!g.won)lost.add(activity);
  let runs=streaks.get(g.playerId);
  if(!runs)streaks.set(g.playerId,runs=new Map());
  const scope=seasonGameScope(g,matches.get(g.matchId)!),wins=runs.get(scope)??0;
  if(g.won)runs.set(scope,wins+1);
  else if(bonus.keep!==undefined&&wins>=bonus.keep&&!revivedIn.has(activity)){effects.kept.add(key);effects.revived.add(key);revivedIn.add(activity)}
  else if(wins>=seasonPointsPolicy.streak.start&&claim(list,'streak',g.start,effects.consumed))effects.kept.add(key);
  else runs.set(scope,0);
 }
 // 替死符: the next bounty accepted after it that fails, in the order the bounties were accepted.
 const byPlayer=new Map<string,RatedGame[]>();for(const g of games){const list=byPlayer.get(g.playerId);if(list)list.push(g);else byPlayer.set(g.playerId,[g])}
 const failed=s.events.filter(bountyEvent).flatMap(e=>(e.bounties??[]).filter(b=>uses.get(b.playerId)?.some(u=>u.kind==='proxy')&&bountyOutcome(s,e,b,now,id=>byPlayer.get(id)??[])==='failed').map(b=>({eventId:e.id,playerId:b.playerId,at:b.at})))
  .sort((a,b)=>a.at-b.at||a.eventId.localeCompare(b.eventId));
 for(const b of failed)if(claim(uses.get(b.playerId),'proxy',b.at,effects.consumed))effects.spared.add(bountyKey(b.eventId,b.playerId));
 return effects;
}
/** One replay per realm ledger: the boards, the avatars and the shop all read the same result. */
const cache=new WeakMap<RealmLedger,{s:unknown;now:number;effects:TalismanEffects}>();
export function ledgerTalismanEffects(s:EffectState,ledger:RealmLedger,now:number){
 const hit=cache.get(ledger);if(hit&&hit.s===s&&hit.now===now)return hit.effects;
 const effects=talismanEffects(s,ledger.games,now);cache.set(ledger,{s,now,effects});return effects;
}
/** The talismans a member has in force: 聚灵符 for its window, the others until they are spent. */
export function activeTalismans(p:{talismans?:TalismanRecord[]}|undefined,effects:TalismanEffects,now:number):ActiveTalisman[]{
 return (p?.talismans??[]).filter((t):t is TalismanRecord&{usedAt:number}=>t.usedAt!==undefined).flatMap((t):ActiveTalisman[]=>{
  if(t.kind==='double'){const until=t.usedAt+doubleTalismanHours*3600000;return now<until?[{kind:t.kind,usedAt:t.usedAt,until}]:[]}
  return effects.consumed.has(t.id)?[]:[{kind:t.kind,usedAt:t.usedAt}];
 }).sort((a,b)=>talismanKinds.indexOf(a.kind)-talismanKinds.indexOf(b.kind));
}
export function usedThisQuarter(p:{talismans?:TalismanRecord[]}|undefined,kind:TalismanKind,now:number){
 const quarter=rankingQuarter(month(now));
 return (p?.talismans??[]).filter(t=>t.kind===kind&&t.usedAt!==undefined&&rankingQuarter(month(t.usedAt))===quarter).length;
}
export const heldTalismans=(p:{talismans?:TalismanRecord[]}|undefined,kind:TalismanKind)=>(p?.talismans??[]).filter(t=>t.kind===kind&&t.usedAt===undefined);

function memberPlayer(s:State,a:Account,doing:string){
 const p=s.players.find(p=>p.id===a.playerId);
 if(!p?.enabled||isGuest(s,p.id)||!s.accounts.some(x=>x.playerId===p.id))fail(`只有已启用的正式球友可以${doing}`);
 return p;
}
export const talismanNotForSale='灵符只能从机缘匣抽到，宝阁不再出售';
/** 买灵符已停售（2026-12-10 群主要求）：灵符只能从机缘匣抽到。旧客户端发来的购买一律拒绝，不扣羽币；
 * 停售前已经成功的同一请求编号重发时仍返回原来那张，不重复扣费。 */
export function talismanBuy(s:State,a:Account,input:unknown){
 const c=talismanBuyInput.parse(input),p=memberPlayer(s,a,'购买灵符'),name=talismanName(c.kind);
 const prior=s.treasureLedger.find(r=>r.actor===a.id&&r.requestId===c.requestId);
 if(prior){if(prior.playerId!==p.id||prior.kind!=='redeem'||prior.reason!==`灵符：${name}`)fail('此请求编号已经用于其他操作');return p.talismans?.find(t=>t.requestId===c.requestId)}
 fail(talismanNotForSale);
}
/** 使用灵符：用掉储物戒里最早买的一张。同一种灵符一次只能有一张生效，每个排名季度每种最多用 perQuarter 张。 */
export function talismanUse(s:State,a:Account,input:unknown,now:number){
 const c=talismanUseInput.parse(input),p=memberPlayer(s,a,'使用灵符'),name=talismanName(c.kind),limit=talismanSettings(s).perQuarter;
 const held=heldTalismans(p,c.kind).sort((x,y)=>x.at-y.at||x.id.localeCompare(y.id))[0];
 if(!held)fail(`储物戒里没有${name}`);
 if(usedThisQuarter(p,c.kind,now)>=limit)fail(limit?`本季度${name}已用满 ${limit} 张，下个季度再用`:`宗主暂时关闭了${name}`);
 const ledger=realmLedger(s,now);
 if(activeTalismans(p,talismanEffects(s,ledger.games,now),now).some(t=>t.kind===c.kind))fail(`${name}还在生效中，生效结束后才能再用一张`);
 held.usedAt=now;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'talismanUse',reason:'使用灵符',changes:{playerId:p.id,kind:c.kind,talismanId:held.id}});
 return held;
}
/** 宗主调整每季可用张数；已抽到和已用的灵符不变。灵符停售后宝阁不再发价格，没发价格时保留原来存的价格（只有旧客户端还会发）。 */
export function updateTalismanSettings(s:State,a:Account,input:unknown,now:number){
 if(!isClubOwner(s,a))fail('403: 只有宗主可以调整灵符');
 const c=talismanSettingsInput.parse(input),before=talismanSettings(s),prices=c.prices??s.settings.talismans?.prices;
 s.settings.talismans={...(prices?{prices}:{}),perQuarter:c.perQuarter} as TalismanSettings;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'talismanSettings',reason:c.prices?'调整灵符价格与每季次数':'调整灵符每季次数',changes:{before,after:s.settings.talismans}});
}
export function applyTalismans(s:State,a:Account,action:string,input:unknown,now:number){
 const parsed=parseDomainCommand(schemas,action,input);if(!parsed)return false;
 if(parsed.action==='talismanBuy')talismanBuy(s,a,parsed.payload);
 else if(parsed.action==='talismanUse')talismanUse(s,a,parsed.payload,now);
 else updateTalismanSettings(s,a,parsed.payload,now);
 return true;
}
/** The shop's 符箓 counter and the member's own talismans. */
export function talismanShopView(s:State,a:Account,effects:TalismanEffects,now:number){
 const settings=talismanSettings(s),p=s.players.find(p=>p.id===a.playerId),active=activeTalismans(p,effects,now);
 return {perQuarter:settings.perQuarter,canEdit:isClubOwner(s,a),items:talismanCatalog.map(t=>({kind:t.id,name:t.name,effect:t.effect,price:settings.prices[t.id],held:heldTalismans(p,t.id).length,used:usedThisQuarter(p,t.id,now),active:active.find(x=>x.kind===t.id)??null}))};
}
