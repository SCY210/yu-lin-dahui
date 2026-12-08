import {z} from 'zod';
import {isGuest} from './guests';
import {parseDomainCommand} from './command-contract';
import {appendTreasureLedger,treasureBalance} from './treasure-ledger';
import {fail,type Account,type State} from './types';
import {isClubOwner} from './ownership';
import type {AvatarFrameId,FrameBoxId} from './avatar-frame-catalog';

import {avatarFrames,frameBase,frameBoxes,frameName,frameSellPrice,frameUpgradeFor,framesInBox,isAvatarFrame} from './avatar-frame-catalog';
export {avatarFrames,frameBase,frameBoxes,frameBoxPrice,frameName,frameSellPrice,frameUpgradeFor,framesInBox,isAvatarFrame,openFrameBoxes,wornFrame,type AvatarFrameId,type FrameBoxId} from './avatar-frame-catalog';
const frameIds=avatarFrames.map(f=>f.id) as [AvatarFrameId,...AvatarFrameId[]],boxIds=frameBoxes.map(b=>b.id) as [FrameBoxId,...FrameBoxId[]];
/** `box` picks the blind box; older clients send none and draw from 常驻. */
export const frameDrawInput=z.object({box:z.enum(boxIds).optional(),expectedPrice:z.number().int().min(1).max(1000000),requestId:z.string().uuid()}).strict();
export const frameEquipInput=z.object({frameId:z.enum(frameIds).nullable()}).strict();
export const frameSellInput=z.object({frameId:z.enum(frameIds),expectedPrice:z.number().int().min(1).max(1000000),requestId:z.string().uuid()}).strict();
/** 宗主调整头像框: `from` is the frame taken away ('' adds without taking one), `to` the frame given and worn. */
export const frameSwapInput=z.object({playerId:z.string().min(1).max(100),from:z.union([z.enum(frameIds),z.literal('')]),to:z.enum(frameIds)}).strict();
/** 升级头像框: `frameId` is the owned frame to upgrade; `expectedPrice` is the price the member confirmed. */
export const frameUpgradeInput=z.object({frameId:z.enum(frameIds),expectedPrice:z.number().int().min(1).max(1000000),requestId:z.string().uuid()}).strict();
const schemas={frameDraw:frameDrawInput,frameEquip:frameEquipInput,frameSell:frameSellInput,frameSwap:frameSwapInput,frameUpgrade:frameUpgradeInput};
export const frameActions=Object.keys(schemas);
export function isFrameAction(action:string){return frameActions.includes(action)}

function memberPlayer(s:State,a:Account,doing='抽头像框'){
 const p=s.players.find(p=>p.id===a.playerId);
 if(!p?.enabled||isGuest(s,p.id))fail(`只有已启用的正式球友可以${doing}`);
 return p;
}
export function ownedFrames(p:{avatarFrames?:{id:string}[]}|undefined){return (p?.avatarFrames??[]).map(f=>f.id).filter(isAvatarFrame)}
/** Uniform pick that does not lean on Math.random; `random` is injectable for tests. */
function pick<T>(items:readonly T[],random:()=>number){return items[Math.min(items.length-1,Math.floor(random()*items.length))]}
function secureRandom(){const value=new Uint32Array(1);crypto.getRandomValues(value);return value[0]/2**32}

export function frameDraw(s:State,a:Account,input:unknown,now:number,random:()=>number=secureRandom){
 const c=frameDrawInput.parse(input),p=memberPlayer(s,a),box=frameBoxes.find(b=>b.id===(c.box??'classic'))!,price=box.price,pool=framesInBox(box.id);
 const prior=s.treasureLedger.find(r=>r.actor===a.id&&r.requestId===c.requestId);
 if(prior){if(prior.playerId!==p.id||prior.kind!=='redeem'||prior.delta!==-price)fail('此请求编号已经用于其他操作');return p.avatarFrames?.find(f=>f.requestId===c.requestId)?.id}
 if(!pool.length)fail(`${box.name}还没有开放`);
 if(c.expectedPrice!==price)fail('409: 盲盒价格已更新，请刷新后重新确认');
 const owned=new Set(ownedFrames(p).map(frameBase)),left=pool.filter(f=>!owned.has(f.id));
 if(!left.length)fail(`${box.name}的 ${pool.length} 款头像框你已全部集齐`);
 if(treasureBalance(s,p.id)<price)fail('羽币余额不足');
 const frame=pick(left,random);
 // 常驻盲盒沿用上线时的流水文案，其余盲盒写明盒名。
 appendTreasureLedger(s,{playerId:p.id,delta:-price,kind:'redeem',reason:`${box.id==='classic'?'头像框盲盒':box.name}：抽中「${frame.name}」`,actor:a.id,at:now,requestId:c.requestId});
 p.avatarFrames=[...(p.avatarFrames??[]),{id:frame.id,at:now,requestId:c.requestId}];p.avatarFrame=frame.id;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'frameDraw',reason:'抽头像框盲盒',changes:{playerId:p.id,box:box.id,frameId:frame.id,price}});
 return frame.id;
}
export function frameEquip(s:State,a:Account,input:unknown){
 const c=frameEquipInput.parse(input),p=memberPlayer(s,a);
 if(c.frameId===null){delete p.avatarFrame;return}
 if(!ownedFrames(p).includes(c.frameId))fail('还没有抽到这款头像框');
 p.avatarFrame=c.frameId;
}
/** 卖回自己拥有的一款头像框：入账 frameSellPrice 羽币（记为退款流水），从收藏中移除，正戴着就一并卸下；之后可再从盲盒抽到。
 * 同一请求编号重发只返回原结果，不重复入账。 */
export function frameSell(s:State,a:Account,input:unknown,now:number){
 const c=frameSellInput.parse(input),p=memberPlayer(s,a,'出售头像框'),reason=`出售头像框「${frameName(c.frameId)}」`;
 const prior=s.treasureLedger.find(r=>r.actor===a.id&&r.requestId===c.requestId);
 if(prior){if(prior.playerId!==p.id||prior.kind!=='refund'||prior.delta!==frameSellPrice||prior.reason!==reason)fail('此请求编号已经用于其他操作');return c.frameId}
 if(c.expectedPrice!==frameSellPrice)fail('409: 头像框卖回价格已更新，请刷新后重新确认');
 if(!ownedFrames(p).includes(c.frameId))fail('你没有这款头像框，无法出售');
 appendTreasureLedger(s,{playerId:p.id,delta:frameSellPrice,kind:'refund',reason,actor:a.id,at:now,requestId:c.requestId});
 p.avatarFrames=(p.avatarFrames??[]).filter(f=>f.id!==c.frameId);if(p.avatarFrame===c.frameId)delete p.avatarFrame;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'frameSell',reason:'出售头像框',changes:{playerId:p.id,frameId:c.frameId,price:frameSellPrice}});
 return c.frameId;
}
/** 宗主调整头像框：把球友的一款头像框换成另一款（或只添加一款），并给他戴上。不动羽币，记入宗门事务记录。
 * 换成的款式已经在收藏里时只换下原来那款并戴上它，不会重复。 */
export function frameSwap(s:State,a:Account,input:unknown,now:number){
 if(!isClubOwner(s,a))fail('403: 只有宗主可以调整球友的头像框');
 const c=frameSwapInput.parse(input),p=s.players.find(p=>p.id===c.playerId);
 if(!p||isGuest(s,p.id))fail('找不到这位正式球友');
 const owned=ownedFrames(p);
 if(c.from&&!owned.includes(c.from))fail(`这位球友没有「${frameName(c.from)}」`);
 if(c.from===c.to)fail('换下和换上的是同一款头像框');
 if(!c.from&&owned.includes(c.to))fail(`这位球友已经有「${frameName(c.to)}」`);
 const kept=(p.avatarFrames??[]).filter(f=>f.id!==c.from);
 p.avatarFrames=kept.some(f=>f.id===c.to)?kept:[...kept,{id:c.to,at:now,requestId:crypto.randomUUID()}];p.avatarFrame=c.to;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'frameSwap',reason:c.from?`宗主把「${frameName(c.from)}」换成「${frameName(c.to)}」`:`宗主赠予「${frameName(c.to)}」`,changes:{playerId:p.id,from:c.from||null,to:c.to}});
 return c.to;
}
/** 升级头像框：花升级价把收藏里的一款换成它的升级款（原款不再保留，位置不变）并戴上。只有本人可以升级。
 * 同一请求编号重发只返回原结果，不重复扣费。 */
export function frameUpgrade(s:State,a:Account,input:unknown,now:number){
 const c=frameUpgradeInput.parse(input),p=memberPlayer(s,a,'升级头像框'),up=frameUpgradeFor(c.frameId);
 if(!up)fail(`「${frameName(c.frameId)}」没有升级款`);
 const reason=`头像框升级：「${frameName(c.frameId)}」升级为「${up.name}」`;
 const prior=s.treasureLedger.find(r=>r.actor===a.id&&r.requestId===c.requestId);
 if(prior){if(prior.playerId!==p.id||prior.kind!=='redeem'||prior.delta!==-up.price||prior.reason!==reason)fail('此请求编号已经用于其他操作');return up.to}
 if(c.expectedPrice!==up.price)fail('409: 升级价格已更新，请刷新后重新确认');
 const owned=ownedFrames(p);
 if(owned.includes(up.to))fail(`你已经有「${up.name}」`);
 if(!owned.includes(c.frameId))fail(`你还没有「${frameName(c.frameId)}」，无法升级`);
 if(treasureBalance(s,p.id)<up.price)fail('羽币余额不足');
 appendTreasureLedger(s,{playerId:p.id,delta:-up.price,kind:'redeem',reason,actor:a.id,at:now,requestId:c.requestId});
 p.avatarFrames=(p.avatarFrames??[]).map(f=>f.id===c.frameId?{id:up.to,at:now,requestId:c.requestId}:f);p.avatarFrame=up.to;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'frameUpgrade',reason:'升级头像框',changes:{playerId:p.id,from:c.frameId,to:up.to,price:up.price}});
 return up.to;
}
export function applyFrames(s:State,a:Account,action:string,input:unknown,now:number){
 const parsed=parseDomainCommand(schemas,action,input);if(!parsed)return false;
 if(parsed.action==='frameDraw')frameDraw(s,a,parsed.payload,now);else if(parsed.action==='frameSell')frameSell(s,a,parsed.payload,now);else if(parsed.action==='frameSwap')frameSwap(s,a,parsed.payload,now);else if(parsed.action==='frameUpgrade')frameUpgrade(s,a,parsed.payload,now);else frameEquip(s,a,parsed.payload);
 return true;
}
