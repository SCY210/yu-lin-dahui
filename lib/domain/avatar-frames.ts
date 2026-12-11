import {z} from 'zod';
import {isGuest} from './guests';
import {parseDomainCommand} from './command-contract';
import {appendTreasureLedger,treasureBalance} from './treasure-ledger';
import {fail,type Account,type Player,type State} from './types';
import {hasOwnerPermissions} from './ownership';
import type {AvatarFrameId,FrameBoxId} from './avatar-frame-catalog';

import {avatarFrames,frameBase,frameBoxes,frameDrawOdds,framePotionNames,frameDrawPity,frameDrawTotalWeight,frameName,framePrizeCoins,frameSellPrice,frameUpgradeFor,framesInBox,isAvatarFrame,type FrameDrawOdd,type FrameDrawRecord} from './avatar-frame-catalog';
import {talismanName} from './talisman-catalog';
export {avatarFrames,frameBase,frameBoxes,frameBoxPrice,frameDrawOdds,frameDrawPity,frameDrawTotalWeight,framePrizeCoins,framePrizeTiers,type FrameDrawRecord,type FramePrizeTier,frameName,frameSellPrice,frameUpgradeFor,framesInBox,isAvatarFrame,openFrameBoxes,wornFrame,type AvatarFrameId,type FrameBoxId} from './avatar-frame-catalog';
const frameIds=avatarFrames.map(f=>f.id) as [AvatarFrameId,...AvatarFrameId[]],boxIds=frameBoxes.map(b=>b.id) as [FrameBoxId,...FrameBoxId[]];
/** `box` picks the blind box; older clients send none and draw from 常驻. `count` is 1 or 10 (十连启匣); older clients
 * send none and draw once. `expectedPrice` is the price of one draw either way. */
export const frameDrawInput=z.object({box:z.enum(boxIds).optional(),count:z.union([z.literal(1),z.literal(10)]).optional(),expectedPrice:z.number().int().min(1).max(1000000),requestId:z.string().uuid()}).strict();
export const frameEquipInput=z.object({frameId:z.enum(frameIds).nullable()}).strict();
export const frameSellInput=z.object({frameId:z.enum(frameIds),expectedPrice:z.number().int().min(1).max(1000000),requestId:z.string().uuid()}).strict();
/** 宗主调整灵环: `from` is the frame taken away ('' adds without taking one), `to` the frame given and worn. */
export const frameSwapInput=z.object({playerId:z.string().min(1).max(100),from:z.union([z.enum(frameIds),z.literal('')]),to:z.enum(frameIds)}).strict();
/** 升级灵环: `frameId` is the owned frame to upgrade; `expectedPrice` is the price the member confirmed. */
export const frameUpgradeInput=z.object({frameId:z.enum(frameIds),expectedPrice:z.number().int().min(1).max(1000000),requestId:z.string().uuid()}).strict();
const schemas={frameDraw:frameDrawInput,frameEquip:frameEquipInput,frameSell:frameSellInput,frameSwap:frameSwapInput,frameUpgrade:frameUpgradeInput};
export const frameActions=Object.keys(schemas);
export function isFrameAction(action:string){return frameActions.includes(action)}

function memberPlayer(s:State,a:Account,doing='抽灵环'){
 const p=s.players.find(p=>p.id===a.playerId);
 if(!p?.enabled||isGuest(s,p.id))fail(`只有已启用的正式球友可以${doing}`);
 return p;
}
export function ownedFrames(p:{avatarFrames?:{id:string}[]}|undefined){return (p?.avatarFrames??[]).map(f=>f.id).filter(isAvatarFrame)}
/** Uniform pick that does not lean on Math.random; `random` is injectable for tests. */
function pick<T>(items:readonly T[],random:()=>number){return items[Math.min(items.length-1,Math.floor(random()*items.length))]}
function secureRandom(){const value=new Uint32Array(1);crypto.getRandomValues(value);return value[0]/2**32}

/** Roll one prize: gold is forced once the box has gone frameDrawPity-1 draws without a frame. */
export function rollFramePrize(luck:number,random:()=>number):FrameDrawOdd{
 if(luck>=frameDrawPity-1)return frameDrawOdds[0];
 let roll=Math.min(frameDrawTotalWeight-1,Math.floor(random()*frameDrawTotalWeight));
 for(const odd of frameDrawOdds){if(roll<odd.weight)return odd;roll-=odd.weight}
 return frameDrawOdds.at(-1)!;
}
/** How many 空空如也 times a member keeps: enough to date the top 多谢惠顾 stage. */
export const frameEmptyKeep=100;
/** 启匣一次机缘匣：扣盒价，按 frameDrawOdds 开出一档奖励（金：这个机缘匣里还没有的灵环，抽到即佩戴；紫：一张灵符，收进储物戒；
 * 蓝绿白：羽币，另记一条奖励流水，或者一颗灵宠丹药，收进储物戒；空空如也：什么也不出）。同一机缘匣连续没出灵环的次数记在 frameLuck，满 frameDrawPity-1 次后下一抽必出灵环。
 * 每抽结果记在 frameDraws（只留最近 frameDrawKeep 条），同一请求编号重发只返回原结果，不重复扣费或发奖。
 * 十连启匣（count 10，2026-12-10 群主要求）：一条命令里按同样的规则连抽 10 次，盒价 × 10，不打折；事先要求囊中羽币够 10 次，
 * 不够就整单拒绝。中途集齐这个机缘匣就停下，只扣已抽的次数。第 1 抽沿用请求编号，第 k 抽用 frameDrawPartId 派生的编号记流水，
 * 每条结果带 batch（原请求编号），重发同一请求编号返回这一批的结果。抽到的新灵环依次戴上，最后戴着的是这一批最后抽到的那款。 */
export const frameDrawKeep=30;
export const frameDrawTen=10;
/** The request id of draw `i` (0-based) of a 十连: the first keeps the request id, so the replay check finds the batch. */
export const frameDrawPartId=(requestId:string,i:number)=>i?`${requestId}:${i+1}`:requestId;
/** One draw or a 十连, as one atomic command: returns the draws made, in order. */
export function frameDrawBatch(s:State,a:Account,input:unknown,now:number,random:()=>number=secureRandom):FrameDrawRecord[]{
 const c=frameDrawInput.parse(input),n=c.count??1,p=memberPlayer(s,a),box=frameBoxes.find(b=>b.id===(c.box??'classic'))!,price=box.price,pool=framesInBox(box.id);
 const prior=s.treasureLedger.find(r=>r.actor===a.id&&r.requestId===c.requestId);
 if(prior){
  if(prior.playerId!==p.id||prior.kind!=='redeem'||prior.delta!==-price)fail('此请求编号已经用于其他操作');
  const records=(p.frameDraws??[]).filter(d=>d.requestId===c.requestId||d.batch===c.requestId);if(records.length)return records;
  // 奖池上线前的抽盒只会抽到灵环。
  const frame=p.avatarFrames?.find(f=>f.requestId===c.requestId);return frame?[{requestId:c.requestId,box:box.id,at:frame.at,tier:'gold',frameId:frame.id as AvatarFrameId}]:[];
 }
 if(!pool.length)fail(`${box.name}还没有开放`);
 if(c.expectedPrice!==price)fail('409: 机缘匣价格已更新，请刷新后重新确认');
 const left=()=>{const owned=new Set(ownedFrames(p).map(frameBase));return pool.filter(f=>!owned.has(f.id))};
 if(!left().length)fail(`${box.name}的 ${pool.length} 款灵环你已全部集齐`);
 const balance=treasureBalance(s,p.id);
 if(balance<price*n)fail(n>1?`囊中羽币不足：十连启匣需要 ${price*n} 羽币，囊中只有 ${balance} 羽币`:'囊中羽币不足');
 const records:FrameDrawRecord[]=[];
 for(let i=0;i<n&&left().length;i++)records.push(drawOnce(s,a,p,box,frameDrawPartId(c.requestId,i),n>1?{batch:c.requestId,at:i+1,of:n}:undefined,now,random));
 return records;
}
/** 启匣一次 (older callers and tests): the only draw, or for a 十连 the last one. */
export function frameDraw(s:State,a:Account,input:unknown,now:number,random:()=>number=secureRandom):FrameDrawRecord|undefined{
 return frameDrawBatch(s,a,input,now,random).at(-1);
}
function drawOnce(s:State,a:Account,p:Player,box:typeof frameBoxes[number],requestId:string,part:{batch:string;at:number;of:number}|undefined,now:number,random:()=>number):FrameDrawRecord{
 const price=box.price,owned=new Set(ownedFrames(p).map(frameBase)),left=framesInBox(box.id).filter(f=>!owned.has(f.id));
 const luck=p.frameLuck?.[box.id]??0,odd=rollFramePrize(luck,random);
 // 天机匣沿用上线时的流水文案，其余机缘匣写明盒名；十连的每一抽写明是第几抽。
 const label=(box.id==='classic'?'机缘匣':box.name)+(part?`（十连 ${part.at}/${part.of}）`:''),record:FrameDrawRecord={requestId,box:box.id,at:now,tier:odd.tier,...(part?{batch:part.batch}:{})};
 let reason:string;
 if(odd.tier==='gold'){
  const frame=pick(left,random);record.frameId=frame.id;reason=`${label}：抽中「${frame.name}」`;
  p.avatarFrames=[...(p.avatarFrames??[]),{id:frame.id,at:now,requestId:requestId}];p.avatarFrame=frame.id;
 }else if(odd.tier==='purple'){
  record.talisman=odd.talisman;reason=`${label}：开出${talismanName(odd.talisman)}`;
  p.talismans=[...(p.talismans??[]),{id:crypto.randomUUID(),kind:odd.talisman,at:now,requestId:requestId}];
 }else if('potion' in odd){
  // 灵宠丹药 go where bought ones are kept (lib/domain/pet-battle.ts petPotionBuy); a prize may go past the buying limit
  record.potion=odd.potion;reason=`${label}：开出${framePotionNames[odd.potion]}`;
  const h=p.pets=p.pets??{items:[]};h.potions={...h.potions,[odd.potion]:(h.potions?.[odd.potion]??0)+1};
 }else if(odd.tier==='none')reason=`${label}：空空如也`;
 else{record.coins=framePrizeCoins(price,odd.share);reason=`${label}：开出 ${record.coins} 羽币`}
 appendTreasureLedger(s,{playerId:p.id,delta:-price,kind:'redeem',reason,actor:a.id,at:now,requestId:requestId});
 if(record.coins)appendTreasureLedger(s,{playerId:p.id,delta:record.coins,kind:'prize',reason:`${label}奖励：${record.coins} 羽币`,actor:a.id,at:now,requestId:'prize:'+requestId});
 p.frameLuck={...p.frameLuck,[box.id]:odd.tier==='gold'?0:luck+1};
 p.frameDraws=[...(p.frameDraws??[]),record].slice(-frameDrawKeep);
 // 「多谢惠顾」仙箓按累计次数推导；frameDraws 只留最近几条，所以另记总数和最早 100 次的时间（最高品阶 100 次）。
 if(odd.tier==='none'){const empty=p.frameEmpty??{count:0,at:[]};p.frameEmpty={count:empty.count+1,at:empty.at.length<frameEmptyKeep?[...empty.at,now]:empty.at}}
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'frameDraw',reason:'抽机缘匣',changes:{playerId:p.id,box:box.id,price,tier:odd.tier,...(part?{batch:part.batch}:{}),...(record.frameId?{frameId:record.frameId}:{}),...(record.talisman?{talisman:record.talisman}:{}),...(record.potion?{potion:record.potion}:{}),...(record.coins?{coins:record.coins}:{})}});
 return record;
}
export function frameEquip(s:State,a:Account,input:unknown){
 const c=frameEquipInput.parse(input),p=memberPlayer(s,a);
 if(c.frameId===null){delete p.avatarFrame;return}
 if(!ownedFrames(p).includes(c.frameId))fail('还没有抽到这款灵环');
 p.avatarFrame=c.frameId;
}
/** 卖回自己拥有的一款灵环：入账 frameSellPrice 羽币（记为退款流水），从收藏中移除，正戴着就一并卸下；之后可再从机缘匣抽到。
 * 同一请求编号重发只返回原结果，不重复入账。 */
export function frameSell(s:State,a:Account,input:unknown,now:number){
 const c=frameSellInput.parse(input),p=memberPlayer(s,a,'出售灵环'),reason=`出售灵环「${frameName(c.frameId)}」`;
 const prior=s.treasureLedger.find(r=>r.actor===a.id&&r.requestId===c.requestId);
 if(prior){if(prior.playerId!==p.id||prior.kind!=='refund'||prior.delta!==frameSellPrice||prior.reason!==reason)fail('此请求编号已经用于其他操作');return c.frameId}
 if(c.expectedPrice!==frameSellPrice)fail('409: 灵环卖回价格已更新，请刷新后重新确认');
 if(!ownedFrames(p).includes(c.frameId))fail('你没有这款灵环，无法出售');
 appendTreasureLedger(s,{playerId:p.id,delta:frameSellPrice,kind:'refund',reason,actor:a.id,at:now,requestId:c.requestId});
 p.avatarFrames=(p.avatarFrames??[]).filter(f=>f.id!==c.frameId);if(p.avatarFrame===c.frameId)delete p.avatarFrame;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'frameSell',reason:'出售灵环',changes:{playerId:p.id,frameId:c.frameId,price:frameSellPrice}});
 return c.frameId;
}
/** 宗主调整灵环：把球友的一款灵环换成另一款（或只添加一款），并给他戴上。不动羽币，记入宗门事务记录。
 * 换成的款式已经在收藏里时只换下原来那款并戴上它，不会重复。 */
export function frameSwap(s:State,a:Account,input:unknown,now:number){
 if(!hasOwnerPermissions(s,a))fail('403: 只有宗主或副宗主可以调整球友的灵环');
 const c=frameSwapInput.parse(input),p=s.players.find(p=>p.id===c.playerId);
 if(!p||isGuest(s,p.id))fail('找不到这位正式球友');
 const owned=ownedFrames(p);
 if(c.from&&!owned.includes(c.from))fail(`这位球友没有「${frameName(c.from)}」`);
 if(c.from===c.to)fail('换下和换上的是同一款灵环');
 if(!c.from&&owned.includes(c.to))fail(`这位球友已经有「${frameName(c.to)}」`);
 const kept=(p.avatarFrames??[]).filter(f=>f.id!==c.from);
 p.avatarFrames=kept.some(f=>f.id===c.to)?kept:[...kept,{id:c.to,at:now,requestId:crypto.randomUUID()}];p.avatarFrame=c.to;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'frameSwap',reason:c.from?`宗主把「${frameName(c.from)}」换成「${frameName(c.to)}」`:`宗主赠予「${frameName(c.to)}」`,changes:{playerId:p.id,from:c.from||null,to:c.to}});
 return c.to;
}
/** 升级灵环：花升级价把收藏里的一款换成它的升级款（原款不再保留，位置不变）并戴上。只有本人可以升级。
 * 同一请求编号重发只返回原结果，不重复扣费。 */
export function frameUpgrade(s:State,a:Account,input:unknown,now:number){
 const c=frameUpgradeInput.parse(input),p=memberPlayer(s,a,'升级灵环'),up=frameUpgradeFor(c.frameId);
 if(!up)fail(`「${frameName(c.frameId)}」没有升级款`);
 const reason=`灵环升级：「${frameName(c.frameId)}」升级为「${up.name}」`;
 const prior=s.treasureLedger.find(r=>r.actor===a.id&&r.requestId===c.requestId);
 if(prior){if(prior.playerId!==p.id||prior.kind!=='redeem'||prior.delta!==-up.price||prior.reason!==reason)fail('此请求编号已经用于其他操作');return up.to}
 if(c.expectedPrice!==up.price)fail('409: 升级价格已更新，请刷新后重新确认');
 const owned=ownedFrames(p);
 if(owned.includes(up.to))fail(`你已经有「${up.name}」`);
 if(!owned.includes(c.frameId))fail(`你还没有「${frameName(c.frameId)}」，无法升级`);
 if(treasureBalance(s,p.id)<up.price)fail('囊中羽币不足');
 appendTreasureLedger(s,{playerId:p.id,delta:-up.price,kind:'redeem',reason,actor:a.id,at:now,requestId:c.requestId});
 p.avatarFrames=(p.avatarFrames??[]).map(f=>f.id===c.frameId?{id:up.to,at:now,requestId:c.requestId}:f);p.avatarFrame=up.to;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'frameUpgrade',reason:'升级灵环',changes:{playerId:p.id,from:c.frameId,to:up.to,price:up.price}});
 return up.to;
}
export function applyFrames(s:State,a:Account,action:string,input:unknown,now:number){
 const parsed=parseDomainCommand(schemas,action,input);if(!parsed)return false;
 if(parsed.action==='frameDraw')frameDraw(s,a,parsed.payload,now);else if(parsed.action==='frameSell')frameSell(s,a,parsed.payload,now);else if(parsed.action==='frameSwap')frameSwap(s,a,parsed.payload,now);else if(parsed.action==='frameUpgrade')frameUpgrade(s,a,parsed.payload,now);else frameEquip(s,a,parsed.payload);
 return true;
}
