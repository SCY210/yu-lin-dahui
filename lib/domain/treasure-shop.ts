import {z} from 'zod';
import {isClubOwner} from './ownership';
import {guestIds,isGuest} from './guests';
import {parseDomainCommand} from './command-contract';
import {attendanceStreakCoins,attendanceStreakLength,pendingAutomaticCorrection} from './automatic-coins';
import {treasureBalance,appendTreasureLedger,petCoinBalance} from './treasure-ledger';
import {frameBoxPrice,framesInBox,openFrameBoxes} from './avatar-frames';
import {giftMessageInput,giftParties,productGiftPoints} from './bonds';
import {treasureGiftPack,treasureGiftPackInput} from './gift-packs';
import {lotteryIsPet,treasureLottery,treasureLotteryInput} from './gift-lottery';
import {redPacketGrab,redPacketGrabInput,redPacketSend,redPacketSendInput} from './red-packets';
import {maybeCreateRewardSchedule,controlRewardSchedule,rewardScheduleControlInput,rewardScheduleView} from './reward-schedules';
import {checkAliasName,isTimedKind} from './alias';
import {hornDuration,hornEnd,hornSpecsInput,hornStartingPrice,hornTextInput,sortHornSpecs,treasureHornRemove,treasureHornRemoveInput,treasureHornUse,treasureHornUseInput} from './horn';
export {treasureBalance,petCoinBalance} from './treasure-ledger';
import {fail,type Account,type State,type TreasureLedger,type TreasureOrder,type TreasureProduct} from './types';

const identifier=z.string().min(1).max(100),amount=z.number().int().min(0).max(1000000);
export const treasureProductInput=z.object({id:identifier.optional(),name:z.string().trim().min(1).max(80),description:z.string().trim().max(1000),price:amount.min(1),stock:amount,kind:z.enum(['physical','digital','gift','horn','alias']),active:z.boolean(),hornSpecs:hornSpecsInput.optional(),expectedVersion:z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional()}).strict().superRefine((c,ctx)=>{if(isTimedKind(c.kind)&&!c.hornSpecs)ctx.addIssue({code:z.ZodIssueCode.custom,path:['hornSpecs'],message:c.kind==='alias'?'化名符需要设置时长和价格':'传音玉简需要设置保留时长和价格'});if(!isTimedKind(c.kind)&&c.hornSpecs)ctx.addIssue({code:z.ZodIssueCode.custom,path:['hornSpecs'],message:'只有传音玉简和化名符可以设置时长规格'});if(c.id&&c.expectedVersion===undefined)ctx.addIssue({code:z.ZodIssueCode.custom,path:['expectedVersion'],message:'编辑宝物需要原始版本，请重新打开编辑窗口'});if(!c.id&&c.expectedVersion!==undefined)ctx.addIssue({code:z.ZodIssueCode.custom,path:['expectedVersion'],message:'新增宝物不需要原始版本'})});
/** 宗主调整余额；currency: 'pet' 调整灵兽币，不写调整羽币。 */
export const treasureGrantInput=z.object({playerId:identifier,currency:z.literal('pet').optional(),amount:z.number().int().min(-1000000).max(1000000).refine(n=>n!==0,'调整数量不能为零'),reason:z.string().trim().min(1).max(300),requestId:z.string().uuid()}).strict();
/** `giftTo` redeems the product as a gift for another member (lib/domain/bonds.ts). */
export const treasureRedeemInput=z.object({productId:identifier,quantity:z.number().int().min(1).max(99).default(1),expectedPrice:amount.min(1),giftTo:identifier.optional(),expectedAffinity:z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional(),message:giftMessageInput.optional(),/** 传音玉简 only: the chosen duration and the banner text. */hornHours:z.number().int().min(1).max(100000).optional(),hornText:hornTextInput.optional(),requestId:z.string().uuid()}).strict();
export const treasureOrderInput=z.object({id:identifier,status:z.enum(['fulfilled','cancelled'])}).strict();
/** Coins for attending attendanceStreakLength points matches in a row; 0 turns the reward off. */
export const treasureStreakRewardInput=z.object({coins:z.number().int().min(0).max(1000)}).strict();
const schemas={treasureProduct:treasureProductInput,treasureGrant:treasureGrantInput,treasureRedeem:treasureRedeemInput,treasureOrder:treasureOrderInput,treasureStreakReward:treasureStreakRewardInput,treasureHornRemove:treasureHornRemoveInput,treasureHornUse:treasureHornUseInput,treasureGiftPack:treasureGiftPackInput,treasureLottery:treasureLotteryInput,treasureRedPacket:redPacketSendInput,treasureRedPacketGrab:redPacketGrabInput,treasureScheduleControl:rewardScheduleControlInput};
const actions=new Set(Object.keys(schemas));
export function isTreasureAction(action:string){return actions.has(action)}
function owner(s:State,a:Account){if(!isClubOwner(s,a))fail('403: 只有宗主可以管理羽林宝阁')}
function member(s:State,playerId:string){const p=s.players.find(p=>p.id===playerId);if(!p?.enabled||isGuest(s,playerId)||!s.accounts.some(a=>a.playerId===playerId))fail('请选择已启用的正式球友');return p}
function addLedger(s:State,row:Omit<TreasureLedger,'id'|'balance'|'sequence'>){return appendTreasureLedger(s,row)}
function audit(s:State,a:Account,action:string,reason:string,now:number,changes:unknown){s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action,reason,changes})}
function nextProductVersion(version:number|undefined){const next=(version??0)+1;if(!Number.isSafeInteger(next)||next<1)fail('宝物版本异常，请联系宗主');return next}

export function treasureProduct(s:State,a:Account,input:unknown,now:number){
 owner(s,a);const c=treasureProductInput.parse(input),existing=c.id?s.treasureProducts.find(p=>p.id===c.id):undefined;
 if(c.id&&!existing)fail('宝物不存在');
 const {expectedVersion,...fields}=c;
 if(existing&&expectedVersion!==(existing.version??0))fail('409: 宝物或库存已更新，请关闭并重新打开编辑窗口');
 const {hornSpecs,...plain}=fields,horn=isTimedKind(c.kind)&&hornSpecs?{hornSpecs:sortHornSpecs(hornSpecs),price:hornStartingPrice(hornSpecs)}:{};
 const p={...plain,...horn,id:existing?.id??crypto.randomUUID(),created:existing?.created??now,updated:now,version:nextProductVersion(existing?.version)};
 // Changing a 传音玉简 or 化名符 into another kind drops its duration options.
 if(existing){if(!isTimedKind(c.kind))delete existing.hornSpecs;Object.assign(existing,p)}else s.treasureProducts.push(p);
 audit(s,a,'treasureProduct','更新宝阁宝物',now,{productId:p.id});return p;
}
export function treasureGrant(s:State,a:Account,input:unknown,now:number){
 owner(s,a);const c=treasureGrantInput.parse(input),prior=s.treasureLedger.find(r=>r.actor===a.id&&r.requestId===c.requestId);
 if(prior){if(prior.kind!=='grant'||prior.playerId!==c.playerId||prior.delta!==c.amount||prior.reason!==c.reason||prior.currency!==c.currency)fail('此请求编号已经用于其他操作');return prior}
 member(s,c.playerId);const entry=addLedger(s,{playerId:c.playerId,delta:c.amount,kind:'grant',reason:c.reason,actor:a.id,at:now,requestId:c.requestId,...(c.currency?{currency:c.currency}:{})});
 audit(s,a,'treasureGrant',c.reason,now,{playerId:c.playerId,amount:c.amount,...(c.currency?{currency:c.currency}:{})});return entry;
}
export function treasureRedeem(s:State,a:Account,input:unknown,now:number){
 const c=treasureRedeemInput.parse(input);member(s,a.playerId);
 const prior=s.treasureOrders.find(o=>o.accountId===a.id&&o.requestId===c.requestId);
 if(prior){if(prior.productId!==c.productId||prior.quantity!==c.quantity||prior.giftTo!==c.giftTo||(prior.message??'')!==(c.message??'')||prior.hornHours!==c.hornHours||prior.hornText!==c.hornText)fail('此请求编号已经用于其他操作');return prior}
 if(s.treasureLedger.some(r=>r.actor===a.id&&r.requestId===c.requestId))fail('此请求编号已经用于其他操作');
 const gift=c.giftTo?giftParties(s,a,c.giftTo):undefined,note=c.message?{message:c.message}:{};
 const p=s.treasureProducts.find(p=>p.id===c.productId);if(!p?.active)fail('宝物已下架或不存在');
 if(isTimedKind(p.kind))return redeemHorn(s,a,p,c,now,gift);
 if(c.hornHours!==undefined||c.hornText!==undefined)fail('只有传音玉简和化名符可以选择时长和填写内容');
 if(p.price!==c.expectedPrice)fail('409: 宝物价格已更新，请刷新后重新确认');if(p.stock<c.quantity)fail('库存不足，请调整兑换数量');
 if(p.kind==='gift'&&!gift)fail('请选择接收礼物的球友');
 const giftAffinity=productGiftPoints(p,c.quantity);
 if(gift&&(p.kind==='gift'||c.expectedAffinity!==undefined)&&c.expectedAffinity!==giftAffinity)fail('409: 礼物缘值已更新，请刷新后重新确认');
 const total=p.price*c.quantity;if(!Number.isSafeInteger(total)||treasureBalance(s,a.playerId)<total)fail('囊中羽币不足');
 const version=nextProductVersion(p.version);
 const order:TreasureOrder={id:crypto.randomUUID(),playerId:a.playerId,accountId:a.id,productId:p.id,productName:p.name,kind:p.kind,price:p.price,quantity:c.quantity,total,status:p.kind==='gift'?'fulfilled' as const:'pending' as const,created:now,updated:now,requestId:c.requestId,...(gift?{giftTo:gift.to.id,giftAffinity,...note}:{})};
 addLedger(s,{playerId:a.playerId,delta:-total,kind:'redeem',reason:gift?`赠送 ${gift.to.name}：${p.name} × ${c.quantity}`:`兑换：${p.name} × ${c.quantity}`,actor:a.id,at:now,requestId:c.requestId,orderId:order.id,...(gift?{giftTo:gift.to.id,giftValue:total,giftAffinity,...note}:{})});
 // The receiver's row moves no coins; it carries the gift for their bond and their gift notice.
 if(gift)addLedger(s,{playerId:gift.to.id,delta:0,kind:'gift_received',reason:`${gift.from.name} 送你：${p.name} × ${c.quantity}`,actor:a.id,at:now,requestId:'gift:'+c.requestId,orderId:order.id,giftFrom:gift.from.id,giftValue:total,giftAffinity,giftItem:`${p.name} × ${c.quantity}`,...note});
 p.stock-=c.quantity;p.updated=now;p.version=version;s.treasureOrders.push(order);
 audit(s,a,'treasureRedeem','兑换宝阁宝物',now,{playerId:a.playerId,orderId:order.id});return order;
}
/** A 传音玉简 bought for oneself goes on the banner at once, for the bought duration; a 化名符 bought for oneself
 * changes the buyer's shown name at once (lib/domain/alias.ts). Given to another member, either waits unused in their
 * 储物戒 until they write their own text or name (`treasureHornUse`). Never more than one at a time. */
function redeemHorn(s:State,a:Account,p:TreasureProduct,c:z.infer<typeof treasureRedeemInput>,now:number,gift?:ReturnType<typeof giftParties>){
 if(!gift&&(c.message!==undefined||c.expectedAffinity!==undefined))fail('只有赠送时可以填写留言');
 const alias=p.kind==='alias',label0=alias?'化名符':'传音玉简';
 if(c.quantity!==1)fail(label0+'每次只能兑换 1 个');
 if(c.hornHours===undefined)fail(alias?'请选择化名时长':'请选择玉简保留时长');
 if(gift&&c.hornText!==undefined)fail(alias?'送出的化名符由对方自己起名':'送出的传音玉简由对方自己填写内容');
 if(!gift&&c.hornText===undefined)fail(alias?'请选择化名时长并填写化名':'请选择玉简保留时长并填写玉简内容');
 const spec=p.hornSpecs?.find(spec=>spec.hours===c.hornHours);if(!spec)fail(alias?'409: 化名符规格已更新，请刷新后重新选择':'409: 玉简规格已更新，请刷新后重新选择');
 if(spec.price!==c.expectedPrice)fail(alias?'409: 化名符价格已更新，请刷新后重新确认':'409: 玉简价格已更新，请刷新后重新确认');
 if(alias&&!gift)checkAliasName(s,a.playerId,c.hornText!,now);if(p.stock<1)fail('库存不足，请调整兑换数量');
 const giftAffinity=productGiftPoints({kind:'horn',price:spec.price});
 if(gift&&c.expectedAffinity!==undefined&&c.expectedAffinity!==giftAffinity)fail('409: 礼物缘值已更新，请刷新后重新确认');
 const total=spec.price;if(treasureBalance(s,a.playerId)<total)fail('囊中羽币不足');
 const version=nextProductVersion(p.version),label=hornDuration(spec.hours),note=c.message?{message:c.message}:{};
 const order:TreasureOrder={id:crypto.randomUUID(),playerId:a.playerId,accountId:a.id,productId:p.id,productName:p.name,kind:p.kind,price:spec.price,quantity:1,total,status:'fulfilled',created:now,updated:now,requestId:c.requestId,hornHours:spec.hours,
  ...(gift?{giftTo:gift.to.id,giftAffinity,...note}:{hornText:c.hornText,hornEnd:hornEnd(now,spec.hours)})};
 addLedger(s,{playerId:a.playerId,delta:-total,kind:'redeem',reason:gift?`赠送 ${gift.to.name}：${p.name} · ${label}`:`${label0}：${p.name} · ${label}`,actor:a.id,at:now,requestId:c.requestId,orderId:order.id,...(gift?{giftTo:gift.to.id,giftValue:total,giftAffinity,...note}:{})});
 if(gift)addLedger(s,{playerId:gift.to.id,delta:0,kind:'gift_received',reason:`${gift.from.name} 送你：${p.name} · ${label}`,actor:a.id,at:now,requestId:'gift:'+c.requestId,orderId:order.id,giftFrom:gift.from.id,giftValue:total,giftAffinity,giftItem:`${p.name} · ${label}`,...note});
 p.stock-=1;p.updated=now;p.version=version;s.treasureOrders.push(order);
 audit(s,a,'treasureRedeem',(gift?'赠送':'兑换')+label0,now,{playerId:a.playerId,orderId:order.id,hours:spec.hours,...(gift?{giftTo:gift.to.id}:{})});return order;
}
export function treasureOrder(s:State,a:Account,input:unknown,now:number){
 owner(s,a);const c=treasureOrderInput.parse(input),o=s.treasureOrders.find(o=>o.id===c.id);if(!o)fail('兑换记录不存在');
 if(o.status===c.status)return o;if(o.status!=='pending')fail('已处理的兑换不能再次变更');
 if(c.status==='cancelled'){
  const p=s.treasureProducts.find(p=>p.id===o.productId);if(!p)fail('宝物记录不存在，无法退回库存');
  if(!Number.isSafeInteger(p.stock+o.quantity))fail('库存数量异常');
  const version=nextProductVersion(p.version);
  // A free 宗门赏赐 order returns its stock and no coins.
  if(o.total)addLedger(s,{playerId:o.playerId,delta:o.total,kind:'refund',reason:`取消兑换：${o.productName} × ${o.quantity}`,actor:a.id,at:now,requestId:`refund:${o.id}`,orderId:o.id});p.stock+=o.quantity;p.updated=now;p.version=version;
 }
 o.status=c.status;o.updated=now;o.handledBy=a.id;audit(s,a,'treasureOrder',c.status==='fulfilled'?'已发放宝阁礼品':o.total?'取消兑换并退回羽币':'取消赏赐礼品并恢复库存',now,{playerId:o.playerId,orderId:o.id});return o;
}
/** The owner and administrators set the attendance-streak reward. Runs already awarded keep their amount. */
export function treasureStreakReward(s:State,a:Account,input:unknown,now:number){
 if(!isClubOwner(s,a)&&a.role!=='admin')fail('403: 只有宗主和副宗主可以调整连续到场奖励');
 const c=treasureStreakRewardInput.parse(input),before=attendanceStreakCoins(s);
 s.settings.attendanceStreakCoins=c.coins;
 audit(s,a,'treasureStreakReward',`连续 ${attendanceStreakLength} 次积分赛到场奖励：${before} → ${c.coins} 羽币`,now,{before,coins:c.coins});
}
export function applyTreasure(s:State,a:Account,action:string,input:unknown,now:number){
 if((action==="treasureGiftPack"||action==="treasureRedPacket")&&maybeCreateRewardSchedule(s,a,action==="treasureGiftPack"?"gift":"packet",input,now))return true;
 const parsed=parseDomainCommand(schemas,action,input);if(!parsed)return false;
 switch(parsed.action){case 'treasureScheduleControl':controlRewardSchedule(s,a,parsed.payload,now);break;case 'treasureProduct':treasureProduct(s,a,parsed.payload,now);break;case 'treasureLottery':treasureLottery(s,a,parsed.payload,now);break;case 'treasureGrant':treasureGrant(s,a,parsed.payload,now);break;case 'treasureRedeem':treasureRedeem(s,a,parsed.payload,now);break;case 'treasureOrder':treasureOrder(s,a,parsed.payload,now);break;case 'treasureStreakReward':treasureStreakReward(s,a,parsed.payload,now);break;case 'treasureHornRemove':treasureHornRemove(s,a,parsed.payload,now);break;case 'treasureHornUse':treasureHornUse(s,a,parsed.payload,now);break;case 'treasureGiftPack':treasureGiftPack(s,a,parsed.payload,now);break;case 'treasureRedPacket':redPacketSend(s,a,parsed.payload,now);break;case 'treasureRedPacketGrab':redPacketGrab(s,a,parsed.payload,now);break}return true;
}
/** 储物戒: what this member holds from the shop, newest first: gifts other members gave them and what they redeemed for
 * themselves (not what they gave away). Refunded orders are gone. No account identifiers leave this projection. */
export function storageRing(s:Pick<State,'treasureOrders'>,playerId:string){
 return s.treasureOrders.filter(o=>o.status!=='cancelled'&&(o.giftTo?o.giftTo===playerId:o.playerId===playerId))
  .sort((x,y)=>y.created-x.created||y.id.localeCompare(x.id)).slice(0,300)
  .map(o=>({id:o.id,productName:o.productName,kind:o.kind,quantity:o.quantity,status:o.status as 'pending'|'fulfilled',at:o.created,...(o.giftTo?{fromPlayerId:o.playerId}:{}),...(o.giftTo&&o.message?{message:o.message}:{}),...(o.packTitle?{packTitle:o.packTitle,...(o.message?{message:o.message}:{})}:{}),
   ...(isTimedKind(o.kind)?{hornHours:o.hornHours,...(o.hornText!==undefined?{hornText:o.hornText}:{}),...(o.hornEnd!==undefined?{hornEnd:o.hornEnd}:{}),...(o.hornRemovedAt!==undefined?{hornRemovedAt:o.hornRemovedAt}:{})}:{})}));
}
// 按钱包分组后仍走同一套余额、半枚羽币和待校正金额检查。保留账号和流水原序。
function ownerWallets(s:State){
 const guests=guestIds(s),enabled=new Set(s.players.filter(p=>p.enabled&&!guests.has(p.id)).map(p=>p.id));
 const claims=Map.groupBy(s.treasureRewardClaims??[],row=>row.playerId);
 const entries=Map.groupBy(s.treasureLedger,row=>row.playerId);
 return s.accounts.filter(a=>enabled.has(a.playerId)).map(({playerId})=>{
  const mine={...s,treasureRewardClaims:claims.get(playerId)??[],treasureLedger:entries.get(playerId)??[]};
  return {playerId,balance:treasureBalance(mine,playerId),petBalance:treasureBalance(mine,playerId,'pet'),pendingCorrection:pendingAutomaticCorrection(mine,playerId)};
 });
}

/** Only the owner sees all fulfilment records. No account identifiers leave the shop projection. */
export function treasureShopView(s:State,a:Account){
 const isOwner=isClubOwner(s,a),members=new Set(s.accounts.map(account=>account.playerId));
 const giftRecipients=s.players.filter(p=>p.enabled&&p.id!==a.playerId&&members.has(p.id)&&!p.guestEventId).map(p=>({id:p.id,name:p.name}));
 // 羽币和灵兽币的流水都给本人看，currency 分开列（lib/domain/treasure-ledger.ts）。
 const ledger=s.treasureLedger.filter(r=>r.playerId===a.playerId).map(r=>({...(r.currency?{currency:r.currency}:{}),id:r.id,playerId:r.playerId,delta:r.delta,balance:r.balance,kind:r.kind,reason:r.reason,at:r.at,orderId:r.orderId}));
 const orders=s.treasureOrders.filter(o=>isOwner||o.playerId===a.playerId).map(o=>({id:o.id,playerId:o.playerId,productId:o.productId,productName:o.productName,kind:o.kind,price:o.price,quantity:o.quantity,total:o.total,status:o.status,created:o.created,updated:o.updated,...(o.giftTo?{giftTo:o.giftTo}:{}),...(o.packTitle?{packTitle:o.packTitle}:{}),...(o.message?{message:o.message}:{}),...(isTimedKind(o.kind)?{hornText:o.hornText,hornHours:o.hornHours,hornEnd:o.hornEnd,...(o.hornRemovedAt!==undefined?{hornRemovedAt:o.hornRemovedAt}:{})}:{})}));
 const ring=storageRing(s,a.playerId);
 // 机缘匣天道酬勤计数和最近的抽盒结果只给本人看（公开的球友列表里去掉了这两项）。
 const me=s.players.find(p=>p.id===a.playerId);
 const policy=s.settings.automaticCoins,rewardPolicy=policy?{version:policy.version,activatedAt:policy.activatedAt}:null;
 const streakReward={coins:attendanceStreakCoins(s),length:attendanceStreakLength,canEdit:isClubOwner(s,a)||a.role==='admin'};
 return {frameBox:{price:frameBoxPrice},frameBoxes:openFrameBoxes().map(b=>({id:b.id,name:b.name,price:b.price,size:framesInBox(b.id).length})),frameLuck:me?.frameLuck??{},frameDraws:(me?.frameDraws??[]).slice(-10).reverse(),giftRecipients,ring,products:s.treasureProducts.filter(p=>isOwner||p.active),balance:treasureBalance(s,a.playerId),petBalance:petCoinBalance(s,a.playerId),pendingCorrection:pendingAutomaticCorrection(s,a.playerId),rewardPolicy,streakReward,ledger,orders,/** 宗主抽奖轮盘: the latest draws, newest first, for the owner's wheel */lotteries:isOwner?[...(s.settings.giftLotteries??[])].reverse().map(d=>lotteryIsPet(d.prize)?{...d,pet:true as const}:d):[],wallets:isOwner?ownerWallets(s):[],...(isOwner?{rewardSchedules:rewardScheduleView(s,a)}:{})};
}
