import {blockedWordMasker} from './blocked-words';
import {hornStart} from './horn';
import {fail,type HornSpec,type State,type TreasureOrder} from './types';

/** 化名符 (docs/ALIAS_TALISMAN.md): a timed 宝阁 product (`kind: 'alias'`). Its user goes by another name everywhere
 * names show until the bought duration ends, then the real name comes back by itself. It shares the 传音玉简 fields
 * and flows (lib/domain/horn.ts): `hornSpecs` are its durations, `hornText` holds the chosen name and
 * `hornStart`/`hornEnd` the window; bought for oneself it starts at once, given away it waits in the receiver's 储物戒.
 * The owner and administrators can take a name back early (`treasureHornRemove`). Stored names never change. */
export const aliasNameMax=12;
/** Suggested options for a new 化名符; the owner changes them freely. */
export const defaultAliasSpecs:HornSpec[]=[{hours:72,price:60},{hours:168,price:120},{hours:720,price:360}];
/** Products sold by duration: 传音玉简 and 化名符. */
export const isTimedKind=(kind?:string)=>kind==='horn'||kind==='alias';
/** Whose name a 化名符 changes: the receiver of a gift, otherwise the buyer. */
export const aliasUser=(o:Pick<TreasureOrder,'playerId'|'giftTo'>)=>o.giftTo??o.playerId;

/** Names in force now: used, not taken back and not yet expired. */
export function activeAliases(orders:readonly TreasureOrder[],now:number){
 return orders.filter(o=>o.kind==='alias'&&o.status==='fulfilled'&&o.hornText&&o.hornEnd!==undefined&&hornStart(o)<=now&&now<o.hornEnd&&o.hornRemovedAt===undefined)
  .sort((a,b)=>hornStart(a)-hornStart(b)||a.id.localeCompare(b.id));
}
/** One name per member; should two ever overlap, the later one shows. */
export function aliasesByPlayer(s:Pick<State,'treasureOrders'>,now:number){
 const map=new Map<string,{orderId:string;name:string;start:number;end:number}>();
 for(const o of activeAliases(s.treasureOrders,now))map.set(aliasUser(o),{orderId:o.id,name:o.hornText!,start:hornStart(o),end:o.hornEnd!});
 return map;
}
/** A name changes back without a write when its duration ends: shared views and the conditional read expire then. */
export function nextAliasEnd(s:Pick<State,'treasureOrders'>,now:number){
 let next=Infinity;for(const o of activeAliases(s.treasureOrders,now))next=Math.min(next,o.hornEnd!);return next;
}
/** Presentation only, on a projection's own copy of the state: every player with a name in force shows it, so the
 * boards, lists and cards built from this state all agree. Returns the real names for the 「原名」 note. */
export function applyAliases(s:Pick<State,'players'|'treasureOrders'>,now:number){
 const aliases=aliasesByPlayer(s,now),shown=new Map<string,{trueName:string;aliasEnd:number;aliasOrderId:string}>();
 if(!aliases.size)return shown;
 s.players=s.players.map(p=>{const alias=aliases.get(p.id);if(!alias)return p;shown.set(p.id,{trueName:p.name,aliasEnd:alias.end,aliasOrderId:alias.orderId});return {...p,name:alias.name}});
 return shown;
}

const key=(name:string)=>name.normalize('NFKC').replace(/\s+/gu,'').toLowerCase();
/** A name in force must not pass for someone else: not any member's real name, not another name in force, not the
 * user's own name, no blocked words, and at most aliasNameMax characters. One 化名符 at a time per member. */
export function checkAliasName(s:Pick<State,'players'|'treasureOrders'|'settings'>,playerId:string,name:string,now:number){
 if([...name].length>aliasNameMax)fail(`化名最多 ${aliasNameMax} 个字`);
 const mine=aliasesByPlayer(s,now).get(playerId);
 if(mine)fail(`你的化名「${mine.name}」还在生效中，到期或被收回后才能再用化名符`);
 const wanted=key(name);
 if(s.players.some(p=>key(p.name)===wanted))fail(p0(s,playerId,wanted)?'化名不能和自己的名字相同':'化名不能和其他道友的名字相同');
 for(const [id,alias] of aliasesByPlayer(s,now))if(id!==playerId&&key(alias.name)===wanted)fail('这个化名已经有道友在用');
 const words=s.settings.blockedWords??[];
 if(words.length&&blockedWordMasker(words)(name)!==name.normalize('NFC'))fail('化名含有屏蔽词，请换一个');
}
const p0=(s:Pick<State,'players'>,playerId:string,wanted:string)=>s.players.some(p=>p.id===playerId&&key(p.name)===wanted);
