'use client';
import AppSelect from './app-select';
import {useEffect,useRef,useState} from 'react';
import {ArrowUpRight,Check,Coins,Gift,PackageOpen,Megaphone,Minus,Package,Plus,ShoppingBag,Sparkles,VenetianMask} from 'lucide-react';
import type {ClubData} from '../lib/contracts/club';
import type {CardContext} from './match-card';
import {choice,fmt,type Field} from './form-fields';
import {randomPacketClock,randomPacketWeekdays} from '../lib/domain/reward-random-window';
import {randomPacketDefaults,randomPacketHelp,redPacketScheduleFields,scheduleDefaults,scheduleFields,scheduleFromForm,scheduleHelp} from './reward-schedule-form';
import Disclosure from './disclosure';
import GiftArt,{productArtKind} from './gift-art';
import StorageRing,{hornUse} from './storage-ring';
import FrameBox from './frame-box';
import FrameBackpack,{ownedFrameCount} from './frame-backpack';
import TalismanCounter,{TalismanBag} from './talismans';
import {talismanCatalog} from '../lib/domain/talisman-catalog';
import {productGiftPoints} from '../lib/domain/bond-tiers';
import {defaultHornSpecs,formatHornSpecs,hornDuration,hornTextMax,parseHornSpecs} from '../lib/domain/horn';
import {aliasNameMax,defaultAliasSpecs,isTimedKind} from '../lib/domain/alias';
import {showError} from './error-dialog';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import './treasure-shop.css';
import {RecordTag,RecordTime} from './owner-record';
import './owner-treasury.css';
import AliasNote from './alias-note';
import LotteryWheel from './gift-lottery-wheel';
import {RedPacketGrabs,useCurrentPackets} from './red-packet';

type Product=ClubData['treasureShop']['products'][number];
type Order=ClubData['treasureShop']['orders'][number];
type Ledger=ClubData['treasureShop']['ledger'][number];
type Props={data:ClubData;open:CardContext['open'];busy?:boolean;name?:(id:string)=>string;managementOnly?:boolean};
const count=(n:number)=>new Intl.NumberFormat('zh-CN').format(n);
const statusName={pending:'待领取',fulfilled:'已完成',cancelled:'已取消'};
const ledgerNames:Record<string,string>={grant:'宗主调整',redeem:'礼品兑换',refund:'兑换退款',prize:'机缘匣奖励',automatic_reward:'活动奖励',automatic_correction:'奖励校正',gift_sent:'赠送球友',gift_received:'收到赠礼'};
const kindNames={physical:'实物礼品',digital:'虚拟礼品',gift:'道缘礼物',horn:'传音玉简',alias:'化名符'} as const;
const productFields:Field[]=[{key:'name',label:'宝物名称'},{key:'description',label:'宝物介绍与领取说明',type:'textarea',required:false},choice('kind','宝物类型',[['physical','实物礼品'],['digital','虚拟礼品'],['gift','道缘礼物'],['horn','传音玉简'],['alias','化名符']]),{key:'price',label:'兑换价格 · 羽币',type:'number',min:1,max:1000000,step:1,whenNot:{key:'kind',value:['horn','alias']}},{key:'hornSpecs',label:'保留时长与价格（每行一个规格，如「1小时 10」「1天 30」）',type:'textarea',when:{key:'kind',value:'horn'},requiredWhen:{key:'kind',value:'horn'}},{key:'aliasSpecs',label:'化名时长与价格（每行一个规格，如「3天 60」「7天 120」）',type:'textarea',when:{key:'kind',value:'alias'},requiredWhen:{key:'kind',value:'alias'}},{key:'stock',label:'可兑换库存',type:'number',min:0,max:1000000,step:1},{key:'active',label:'上架宝物',type:'checkbox'}];

function ProductCard({product,busy,onOpen}:{product:Product;busy:boolean;onOpen:()=>void}){
 const available=product.active&&product.stock>0;
 return <article className={'ts-product'+(!available?' ts-product-unavailable':'')}><button type="button" className="ts-product-open" disabled={busy} aria-label={'查看'+product.name+'详情'} aria-haspopup="dialog" onClick={onOpen}>
  <span className="ts-product-meta"><span className="ts-product-kind">{product.kind==='physical'?<Gift size={18} aria-hidden="true"/>:product.kind==='horn'?<Megaphone size={18} aria-hidden="true"/>:product.kind==='alias'?<VenetianMask size={18} aria-hidden="true"/>:<Sparkles size={18} aria-hidden="true"/>}{product.kind==='gift'?'道缘礼物':product.kind==='horn'?'传音玉简':product.kind==='alias'?'化名符':product.kind==='physical'?'实物':'虚拟'}</span><span>{available?'余 '+count(product.stock):'已兑完'}</span></span>
  {(product.kind==='gift'||isTimedKind(product.kind))&&<GiftArt name={product.name} kind={productArtKind(product.kind)} className="ts-product-art"/>}
  <strong className="ts-product-name">{product.name}</strong>
  <span className="ts-product-footer"><span className="ts-price"><Coins size={14} aria-hidden="true"/><strong>{count(product.price)}</strong><span>羽币{isTimedKind(product.kind)&&(product.hornSpecs?.length??0)>1?' 起':''}</span></span><span className="ts-product-cta">{available?(product.kind==='horn'?'传音':product.kind==='alias'?'化名':'兑换'):'详情'}<ArrowUpRight size={13} aria-hidden="true"/></span></span>
 </button></article>;
}

function ProductDetails({product,balance,busy,recipients,onClose,onRedeem}:{product:Product;balance:number;busy:boolean;recipients:{id:string;name:string}[];onClose:()=>void;onRedeem:(product:Product,quantity:number,giftTo?:string,message?:string)=>void}){
 const [giftTo,setGiftTo]=useState(''),[message,setMessage]=useState('');
 const instant=product.kind==='gift',recipient=recipients.find(p=>p.id===giftTo),needsRecipient=instant&&!recipient;
 const [quantity,setQuantity]=useState(1),max=Math.min(product.stock,99),selected=Math.min(quantity,Math.max(1,max)),total=product.price*selected,available=product.active&&max>0,affordable=balance>=total;
 return <Dialog open onOpenChange={next=>{if(!next)onClose()}}><DialogContent className="app-dialog ts-product-dialog">
  <DialogHeader><DialogTitle>{product.name}</DialogTitle><DialogDescription className="ts-product-description">{product.description||'选择兑换数量，再确认兑换。'}</DialogDescription></DialogHeader>
  {product.kind==='gift'&&<GiftArt name={product.name} className="ts-detail-art"/>}
  <div className="ts-detail-meta"><span>{product.kind==='gift'?'道缘礼物 · 即时送达':product.kind==='physical'?'实物礼品':'虚拟礼品'} · {available?'剩余 '+count(product.stock)+' 件':'暂时兑完'}</span><span>{count(product.price)} 羽币 / 件</span></div>
  {available&&<div className="ts-detail-quantity"><span>兑换数量</span><div className="ts-stepper" role="group" aria-label={product.name+'兑换数量'}><button type="button" aria-label={'减少'+product.name+'数量'} disabled={busy||selected<=1} onClick={()=>setQuantity(selected-1)}><Minus size={15}/></button><output aria-label="当前数量">{selected}</output><button type="button" aria-label={'增加'+product.name+'数量'} disabled={busy||selected>=max} onClick={()=>setQuantity(selected+1)}><Plus size={15}/></button></div></div>}
  <label className="ts-gift-field">{instant?'送给球友':'送给谁'}<AppSelect aria-label="礼物接收人" value={giftTo} disabled={busy} onChange={e=>setGiftTo(e.target.value)}><option value="">{instant?'请选择球友':'不送人，自己兑换'}</option>{recipients.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</AppSelect></label>
  {(instant||recipient)&&<><label className="ts-gift-field">留言（选填）<textarea aria-label="赠礼留言" maxLength={60} value={message} disabled={busy} onChange={e=>setMessage(e.target.value)} placeholder="写一句送给对方的话，最多60字"/></label><p className="ts-gift-affinity">赠送后，你和{recipient?.name??'对方'}的道缘 +{count(productGiftPoints(product,selected))} 缘值{instant?'，礼物即时送达。':'，礼品由宗主安排发放。'}</p></>}
  <div className="ts-detail-total"><span>合计</span><strong>{count(total)} <small>羽币</small></strong></div><p className="ts-detail-balance">囊中现有 {count(balance)} 羽币{available&&affordable?' · 兑换后剩余 '+count(balance-total)+' 羽币':''}</p>
  <button type="button" className="primary ts-redeem" disabled={busy||!available||!affordable||needsRecipient||!!giftTo&&!recipient} onClick={()=>onRedeem(product,selected,recipient?.id,recipient?message.trim():undefined)}>{!product.active?'已下架':!available?'库存已兑完':!affordable?'羽币不足':needsRecipient?'请选择收礼球友':(recipient?'赠送 · ':'兑换 · ')+count(total)+' 羽币'}</button>
 </DialogContent></Dialog>;
}

function HornDetails({product,balance,busy,recipients,onClose,onRedeem}:{product:Product;balance:number;busy:boolean;recipients:{id:string;name:string}[];onClose:()=>void;onRedeem:(product:Product,hours:number,price:number,text:string,giftTo?:string,message?:string)=>void}){
 const specs=product.hornSpecs??[],[hours,setHours]=useState(specs[0]?.hours??0),[text,setText]=useState(''),[giftTo,setGiftTo]=useState(''),[message,setMessage]=useState('');
 const spec=specs.find(s=>s.hours===hours),available=product.active&&product.stock>0&&!!spec,total=spec?.price??0,affordable=balance>=total,trimmed=text.trim(),length=[...trimmed].length;
 const alias=product.kind==='alias',max=alias?aliasNameMax:hornTextMax,thing=alias?'化名':'玉简内容';
 const recipient=recipients.find(p=>p.id===giftTo),textOk=!!recipient||!!length&&length<=max;
 return <Dialog open onOpenChange={next=>{if(!next)onClose()}}><DialogContent className="app-dialog ts-product-dialog">
  <DialogHeader><DialogTitle>{product.name}</DialogTitle><DialogDescription className="ts-product-description">{product.description||(alias?'起一个化名，买下后排行、名单和名帖上立刻显示这个名字，名字旁小字标原名，到期自动恢复。也可以送给球友，由对方自己起名。':'写下一句话，买下后立刻在所有道友页面顶部滚动传音，到期自动停止。也可以送给球友，由对方从储物戒里使用。')}</DialogDescription></DialogHeader>
  <GiftArt name={product.name} kind={alias?'alias':'horn'} className="ts-detail-art"/>
  <div className="ts-detail-meta"><span>{alias?'化名符':'传音玉简'} · {recipient?'送入对方储物戒':alias?'即时生效':'即时上线'} · {product.stock>0?'剩余 '+count(product.stock)+' 个':'暂时兑完'}</span></div>
  <div className="ts-horn-specs" role="radiogroup" aria-label={alias?'化名时长':'保留时长'}>{specs.map(s=><button type="button" key={s.hours} role="radio" aria-checked={s.hours===hours} disabled={busy} onClick={()=>setHours(s.hours)}><strong>{hornDuration(s.hours)}</strong><span>{count(s.price)} 羽币</span></button>)}</div>
  <label className="ts-gift-field">送给谁<AppSelect aria-label="礼物接收人" value={giftTo} disabled={busy} onChange={e=>setGiftTo(e.target.value)}><option value="">{alias?'不送人，自己用':'不送人，自己传音'}</option>{recipients.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</AppSelect></label>
  {recipient?<><label className="ts-gift-field">留言（选填）<textarea aria-label="赠礼留言" maxLength={60} value={message} disabled={busy} onChange={e=>setMessage(e.target.value)} placeholder="写一句送给对方的话，最多60字"/></label><p className="ts-gift-affinity">{alias?`化名符放进${recipient.name}的储物戒，对方自己起名、自己决定何时用。`:`玉简放进${recipient.name}的储物戒，对方自己写内容、自己决定何时传音。`}你们的道缘 +{count(productGiftPoints({kind:product.kind,price:total}))} 缘值。</p></>:alias?<>
   <label className="ts-gift-field">化名<input aria-label="化名" maxLength={aliasNameMax*2} value={text} disabled={busy} onChange={e=>setText(e.target.value)} placeholder={`最多 ${aliasNameMax} 个字，不能和道友重名`}/></label>
   <p className="ts-horn-count" aria-live="polite">{length}/{aliasNameMax} 字 · 不能含屏蔽词，一次只能有一个化名；宗主或副宗主可提前收回，收回不自动退还羽币。</p>
   {trimmed&&<p className="ts-horn-preview"><VenetianMask size={14} aria-hidden="true"/><span>预览：{trimmed}<small> 原名 我</small></span></p>}
  </>:<>
   <label className="ts-gift-field">玉简内容<textarea aria-label="玉简内容" rows={2} maxLength={hornTextMax*2} value={text} disabled={busy} onChange={e=>setText(e.target.value.replace(/[\r\n]+/g,' '))} placeholder={`最多 ${hornTextMax} 个字，所有道友都会看到`}/></label>
   <p className="ts-horn-count" aria-live="polite">{length}/{hornTextMax} 字 · 屏蔽词会显示为 *；宗主或副宗主可提前撤下不当内容，撤下不自动退还羽币。</p>
   {trimmed&&<p className="ts-horn-preview"><Megaphone size={14} aria-hidden="true"/><span>预览：我 传音：{trimmed}</span></p>}
  </>}
  <div className="ts-detail-total"><span>合计</span><strong>{count(total)} <small>羽币</small></strong></div><p className="ts-detail-balance">囊中现有 {count(balance)} 羽币{available&&affordable?' · 兑换后剩余 '+count(balance-total)+' 羽币':''}</p>
  <button type="button" className="primary ts-redeem" disabled={busy||!available||!affordable||!textOk||!!giftTo&&!recipient} onClick={()=>spec&&onRedeem(product,spec.hours,spec.price,trimmed,recipient?.id,recipient?message.trim():undefined)}>{!product.active?'已下架':!available?'库存已兑完':!affordable?'羽币不足':recipient?'赠送 '+hornDuration(hours)+' · '+count(total)+' 羽币':!length?'请填写'+thing:length>max?`最多 ${max} 个字`:(alias?'化名 ':'传音 ')+hornDuration(hours)+' · '+count(total)+' 羽币'}</button>
 </DialogContent></Dialog>;
}

/** On air means listed in the server's banner projection, so the row follows the same refresh as the banner. */
function hornStatus(order:Order,onAir:boolean){
 if(order.hornText===undefined)return '对方尚未使用';
 if(order.kind==='alias'){if(order.hornRemovedAt!==undefined)return '已被收回';return onAir&&order.hornEnd!==undefined?'化名中，至 '+fmt(order.hornEnd):'已到期'}
 if(order.hornRemovedAt!==undefined)return '已被撤下';
 return onAir&&order.hornEnd!==undefined?'传音中，至 '+fmt(order.hornEnd):'已结束';
}

function OrderRow({order,owner,busy,name,onAir=false,onHandle}:{order:Order;owner?:boolean;busy:boolean;name:(id:string)=>string;onAir?:boolean;onHandle?:(order:Order,status:'fulfilled'|'cancelled')=>void}){return <article className="ts-order"><div className="ts-order-main"><span className="ts-order-icon" aria-hidden="true">{order.kind==='gift'||isTimedKind(order.kind)?<GiftArt name={order.productName} kind={productArtKind(order.kind)}/>:<Package size={20}/>}</span><div><strong>{order.productName}</strong><small>{owner?name(order.playerId)+' · ':''}{isTimedKind(order.kind)?'':order.quantity+' 件 · '}{order.packTitle?'赏赐赠送':count(order.total)+' 羽币'}</small>{order.packTitle&&<small className="ts-order-gift">宗门赏赐「{order.packTitle}」{order.message?' · “'+order.message+'”':''}</small>}{order.giftTo&&<small className="ts-order-gift">送给 {name(order.giftTo)}{order.message?' · “'+order.message+'”':''}</small>}{isTimedKind(order.kind)&&<small className="ts-order-gift">{order.hornText!==undefined?(order.kind==='alias'?'化名「'+order.hornText+'」 · ':'“'+order.hornText+'” · '):''}{order.hornHours?hornDuration(order.hornHours):''} · {hornStatus(order,onAir)}</small>}<small>{fmt(order.created)}</small></div><span className={'ts-order-status ts-order-status-'+order.status}>{statusName[order.status]}</span></div>{order.status==='pending'&&<div className="ts-order-next">{owner?<div className="ts-order-actions"><button type="button" className="secondary" disabled={busy} onClick={()=>onHandle?.(order,'fulfilled')}><Check size={15}/>确认完成</button><button type="button" className="ghost" disabled={busy} onClick={()=>onHandle?.(order,'cancelled')}>取消并退还羽币</button></div>:<span>{order.giftTo?'已为对方兑换，宗主会把礼物交给对方。':order.kind==='physical'?'兑换成功，请联系宗主安排领取。':'兑换成功，等待宗主为你安排。'}</span>}</div>}{order.status==='cancelled'&&<p className="ts-order-note">羽币已退回，库存已恢复。</p>}</article>}

type StreakReward=ClubData['treasureShop']['streakReward'];
function RewardRules({policy,pendingCorrection,streak,onEditStreak}:{policy:ClubData['treasureShop']['rewardPolicy'];pendingCorrection:number;streak:StreakReward;onEditStreak?:()=>void}){
 return <div className="ts-rewards">
  {pendingCorrection>0&&<p className="ts-correction" role="status"><strong>待校正 {count(pendingCorrection)} 羽币</strong><span>后续自动奖励先抵扣待校正部分，手动发币和兑换退款不受影响；囊中羽币不会变成负数。</span></p>}
  <Disclosure label="羽币奖励规则" className="ts-reward-rules">
   <p className="ts-reward-timing">{policy?'活动结束后自动结算，羽币明细可查看每笔记录。':'自动奖励尚未启用，启用前结束的活动不补发。'}</p>
   <dl className="ts-reward-rates"><div><dt>赢球得分</dt><dd>1 积分 <span>奖励</span> 1 羽币</dd></div><div><dt>参加活动</dt><dd>每场活动 <strong>5 羽币</strong></dd></div><div><dt>连续到场</dt><dd>{streak.coins?<>连续 {streak.length} 场积分赛 <strong>{count(streak.coins)} 羽币</strong></>:'已关闭'}</dd></div><div><dt>输球扣分</dt><dd>羽币不扣</dd></div></dl>
   <p>胜局积分包含逆袭和连胜奖励，每获得 1 积分奖励 1 羽币；宗主调分、投票和通知等奖励不自动发币。马德里时间 2026 年 11 月 10 日 11:00 起结束的 15 分制积分赛，胜局积分减半，羽币按减半后的积分发放，支持 0.5 羽币；更早结束的活动不变。兑换只消耗羽币，不影响排行积分或修为。</p>
   <p>参与奖励每场活动只发一次，多场地、多时段不重复发放；仅候补、未实际参加的取消报名、缺席和临时来宾不计入。整场取消的活动不发奖励。</p>
   <p>连续到场奖励：俱乐部举办的积分赛（单打、双打合并计算）每连续 {streak.length} 场都按时到场，在第 {streak.length} 场结束后发放，之后重新计数。缺席其中任何一场，或在某一场被报告迟到，都从 0 重新计；被误标迟到、撤销后不影响。普通活动、练球和赛事不计入。</p>
   {onEditStreak&&<p className="ts-streak-edit"><button type="button" className="secondary" onClick={onEditStreak}>调整连续到场奖励</button><span>只影响之后满 {streak.length} 场的奖励，已发出的不变。</span></p>}
   <p>同一场比赛不会重复奖励。比分修正或作废时，可收回尚未使用的自动奖励；已花掉的部分从后续自动奖励中抵扣，手动发币和兑换退款不受影响，不向你收费。</p>
   <p className="ts-reward-start">{policy?<>从 {fmt(policy.activatedAt)} 启用，仅限此后结束的活动；更早结束的活动不补发。</>:'宗主仍可单独发放羽币，手动发放与自动奖励分别记录。'}</p>
  </Disclosure>
 </div>;
}

function LedgerRow({row}:{row:Ledger}){
 return <div className="ts-ledger-row"><div><span className="ts-ledger-kind">{ledgerNames[row.kind]??'羽币变动'}</span><strong>{row.reason}</strong><small>{fmt(row.at)}</small></div><div><b className={row.delta>0?'ts-credit':''}>{row.delta>0?'+':''}{count(row.delta)}</b><small>囊中 {count(row.balance)}</small></div></div>;
}

export default function TreasureShop({data,open,busy=false,name,managementOnly=false}:Props){
 const [filter,setFilter]=useState<'all'|'physical'|'digital'|'gift'|'horn'|'alias'>('all'),[selectedId,setSelectedId]=useState<string|null>(null);
 const shop=data.treasureShop,owner=!!data.me.isOwner,ownId=data.me.playerId,playerName=name??((id:string)=>data.players.find(p=>p.id===id)?.name??'已移除球友');
 const products:Product[]=shop.products,orders:Order[]=shop.orders,ledger:Ledger[]=shop.ledger;

 const walletPlayers=owner?data.players.filter(p=>shop.wallets.some(wallet=>wallet.playerId===p.id)):[];
 const pending=orders.filter(o=>o.status==='pending').sort((a,b)=>a.created-b.created||a.id.localeCompare(b.id));
 const editProduct=(p?:Product)=>open(p?'编辑宝物':'添加宝物','treasureProduct',p?{id:p.id,expectedVersion:p.version??0,name:p.name,description:p.description,kind:p.kind,price:p.price,stock:p.stock,active:p.active,hornSpecs:formatHornSpecs(p.kind==='horn'&&p.hornSpecs?p.hornSpecs:defaultHornSpecs),aliasSpecs:formatHornSpecs(p.kind==='alias'&&p.hornSpecs?p.hornSpecs:defaultAliasSpecs)}:{name:'',description:'',kind:'physical',price:10,stock:1,active:true,hornSpecs:formatHornSpecs(defaultHornSpecs),aliasSpecs:formatHornSpecs(defaultAliasSpecs)},productFields,v=>{
  let horn={};
  if(isTimedKind(String(v.kind))){const parsed=parseHornSpecs(String((v.kind==='alias'?v.aliasSpecs:v.hornSpecs)??''));if('error' in parsed){showError(parsed.error);throw new Error(parsed.error)}horn={hornSpecs:parsed.specs,price:Math.min(...parsed.specs.map(s=>s.price))}}
  return {...v.id?{id:v.id,expectedVersion:v.expectedVersion}:{},name:v.name,description:v.description,kind:v.kind,price:v.price,stock:v.stock,active:v.active,...horn};
 },'价格使用整数羽币。库存是当前可兑换数量；下架后不再开放新兑换，已有兑换记录会保留。道缘礼物需选择球友，购买后即时送达；实物和其他虚拟礼品由宗主安排发放。传音玉简按保留时长分档定价（时长写「小时」或「天」，最长 30 天），买下后文字立刻在所有页面顶部滚动，到期自动停止；送给球友的玉简进入对方储物戒，由对方使用。化名符同样按时长分档（建议 3 天 60、7 天 120、30 天 360 羽币），买下后排行、名单和名帖上显示化名并小字标原名，到期自动恢复；送给球友的由对方自己起名。所有宝物都可以送给球友。');
 const redeem=(p:Product,quantity:number,giftTo?:string,message?:string)=>open(giftTo?'确认赠送':'确认兑换','treasureRedeem',{productId:p.id,quantity,expectedPrice:p.price,...(giftTo?{giftTo,message,expectedAffinity:productGiftPoints(p,quantity)}: {})},[],v=>({productId:v.productId,quantity:v.quantity,expectedPrice:v.expectedPrice,...(v.giftTo?{giftTo:v.giftTo,message:v.message,expectedAffinity:v.expectedAffinity}: {})}),`兑换「${p.name}」${quantity} 件，共 ${count(p.price*quantity)} 羽币。囊中现有 ${count(shop.balance)} 羽币，兑换后剩余 ${count(shop.balance-p.price*quantity)} 羽币。${giftTo?'送给 '+playerName(giftTo)+'，双方道缘 +'+count(productGiftPoints(p,quantity))+' 缘值。'+(message?'留言：'+message+'。':''):''}${p.kind==='gift'?'虚拟礼物即时送达。':p.kind==='physical'?'实物礼品由宗主安排领取。':'虚拟礼品由宗主安排发放。'}`);
 const redeemHorn=(p:Product,hours:number,price:number,text:string,giftTo?:string,message?:string)=>p.kind==='alias'?(giftTo
  ?open('确认赠送','treasureRedeem',{productId:p.id,quantity:1,expectedPrice:price,hornHours:hours,giftTo,message,expectedAffinity:productGiftPoints({kind:'alias',price})},[],v=>({productId:v.productId,quantity:1,expectedPrice:v.expectedPrice,hornHours:v.hornHours,giftTo:v.giftTo,message:v.message,expectedAffinity:v.expectedAffinity}),`把「${p.name}」${hornDuration(hours)}送给 ${playerName(giftTo)}，共 ${count(price)} 羽币。囊中现有 ${count(shop.balance)} 羽币，兑换后剩余 ${count(shop.balance-price)} 羽币。化名符放进对方的储物戒，由对方自己起名并决定何时用；双方道缘 +${count(productGiftPoints({kind:'alias',price}))} 缘值。${message?'留言：'+message+'。':''}`)
  :open('确认化名','treasureRedeem',{productId:p.id,quantity:1,expectedPrice:price,hornHours:hours,hornText:text},[],v=>({productId:v.productId,quantity:1,expectedPrice:v.expectedPrice,hornHours:v.hornHours,hornText:v.hornText}),`兑换「${p.name}」${hornDuration(hours)}，共 ${count(price)} 羽币。囊中现有 ${count(shop.balance)} 羽币，兑换后剩余 ${count(shop.balance-price)} 羽币。确认后 ${hornDuration(hours)} 内大家看到你的名字都是「${text}」，名字旁小字标原名，到期自动恢复。`))
  :giftTo
  ?open('确认赠送','treasureRedeem',{productId:p.id,quantity:1,expectedPrice:price,hornHours:hours,giftTo,message,expectedAffinity:productGiftPoints({kind:'horn',price})},[],v=>({productId:v.productId,quantity:1,expectedPrice:v.expectedPrice,hornHours:v.hornHours,giftTo:v.giftTo,message:v.message,expectedAffinity:v.expectedAffinity}),`把「${p.name}」${hornDuration(hours)}送给 ${playerName(giftTo)}，共 ${count(price)} 羽币。囊中现有 ${count(shop.balance)} 羽币，兑换后剩余 ${count(shop.balance-price)} 羽币。玉简放进对方的储物戒，由对方写内容并决定何时传音；双方道缘 +${count(productGiftPoints({kind:'horn',price}))} 缘值。${message?'留言：'+message+'。':''}`)
  :open('确认传音','treasureRedeem',{productId:p.id,quantity:1,expectedPrice:price,hornHours:hours,hornText:text},[],v=>({productId:v.productId,quantity:1,expectedPrice:v.expectedPrice,hornHours:v.hornHours,hornText:v.hornText}),`兑换「${p.name}」${hornDuration(hours)}，共 ${count(price)} 羽币。囊中现有 ${count(shop.balance)} 羽币，兑换后剩余 ${count(shop.balance-price)} 羽币。确认后立刻在所有页面顶部滚动：${text}`);
 const useHorn=hornUse(open);
 const horns=data.hornBroadcasts??[],canRemoveHorn=owner||data.me.role==='admin';
 // 化名符 in force come with the players (lib/domain/alias.ts); they count as on air like a broadcast.
 const aliases=data.players.filter(p=>p.trueName&&p.aliasOrderId&&p.aliasEnd),onAir=new Set([...horns.map(h=>h.id),...aliases.map(p=>p.aliasOrderId!)]);
 const revokeAlias=(p:typeof aliases[number])=>open('收回化名','treasureHornRemove',{orderId:p.aliasOrderId},[],v=>({orderId:v.orderId}),`收回 ${p.trueName} 的化名「${p.name}」？收回后立即恢复原名，不会自动退还羽币；如需补偿，请宗主另行调整羽币。`);
 const removeHorn=(h:typeof horns[number])=>open('撤下传音','treasureHornRemove',{orderId:h.id},[],v=>({orderId:v.orderId}),`撤下 ${playerName(h.playerId)} 的传音「${h.hornText}」？撤下后立即从顶部横幅消失，不会自动退还羽币；如需补偿，请宗主另行调整羽币。`);
 const handleOrder=(o:Order,status:'fulfilled'|'cancelled')=>open(status==='fulfilled'?'确认礼品已完成':'取消兑换并退款','treasureOrder',{id:o.id,status},[],v=>({id:v.id,status:v.status}),status==='fulfilled'?`确认已向 ${playerName(o.giftTo??o.playerId)} 发放「${o.productName}」${o.quantity} 件？完成后将保留兑换记录。`:o.packTitle?`取消 ${playerName(o.playerId)} 在赏赐「${o.packTitle}」里的「${o.productName}」${o.quantity} 件并恢复库存。赏赐是免费发放的，没有羽币可退。`:`取消 ${playerName(o.playerId)} 的「${o.productName}」${o.quantity} 件，退回 ${count(o.total)} 羽币并恢复库存。`);
 const grant=()=>open('调整球友羽币或灵兽币','treasureGrant',{playerId:'',currency:'coin',operation:'add',amount:10,adjustmentReason:''},[choice('playerId','球友',walletPlayers.map(p=>[p.id,p.name])),choice('currency','币种',[['coin','羽币（打球、宝阁）'],['pet','灵兽币（灵宠园）']]),choice('operation','操作',[['add','发放'],['subtract','扣除']]),{key:'amount',label:'数量（整数）',type:'number',min:1,max:1000000,step:1},{key:'adjustmentReason',label:'调整原因',type:'textarea',required:true}],v=>({playerId:v.playerId,...(v.currency==='pet'?{currency:'pet'}:{}),amount:(v.operation==='subtract'?-1:1)*Number(v.amount),reason:String(v.adjustmentReason??'').trim()}),'只允许宗主操作，原因会出现在球友自己的明细中。羽币和灵兽币分开记、不能互换，都独立于排行积分和修为，不能扣成负数。');
 const packProducts=products.filter(p=>!isTimedKind(p.kind));
 // 灵宠道具 and 灵符 a pack can carry (lib/domain/gift-packs.ts): straight into each member's records
 const packItemChoices:[string,string][]=[['pet:quicken','催灵火（灵蛋马上破壳）'],['pet:fruit','灵果'],['pet:pill','化形丹'],['pet:break','破境丹（灵宠直接升下一阶）'],['pet:heal','回春丹'],['pet:revive','还魂丹'],
  ...talismanCatalog.map(t=>['talisman:'+t.id,'灵符 · '+t.name] as [string,string])];
 // 宗主抽奖轮盘 (宗主 2026-12-12): the same gift choices, drawn for one of the members picked; the wheel spins once it lands
 const lotteries=shop.lotteries??[],armed=useRef<string|null|undefined>(undefined),[wheel,setWheel]=useState<{draw:typeof lotteries[number];replay:boolean}|null>(null);
 const latestDraw=lotteries[0];
 useEffect(()=>{if(armed.current===undefined||!latestDraw||latestDraw.id===armed.current)return;armed.current=undefined;setWheel({draw:latestDraw,replay:false})},[latestDraw]);
 const giftPack=(draw=false)=>{if(draw)armed.current=lotteries[0]?.id??null;open(draw?'宗主抽奖轮盘':'发放宗门赏赐',draw?'treasureLottery':'treasureGiftPack',{title:'',form:'coins',currency:'coin',coins:10,productId:packProducts[0]?.id??'',quantity:1,quickens:1,message:'',playerIds:[],...(!draw?scheduleDefaults():{})},[
  {key:'title',label:draw?'抽奖名称（最多30字）':'赏赐名称（最多30字）'},
  choice('form','赏赐内容',[['coins','羽币或灵兽币'],...(packProducts.length?[['product','宝阁宝物']]:[]),...packItemChoices]),
  {...choice('currency','发什么币',[['coin','羽币'],['pet','灵兽币（灵宠园用）']]),when:{key:'form',value:'coins'}},
  {key:'coins',label:draw?'奖品数量（整数）':'每人几枚（整数）',type:'number',min:1,max:100000,step:1,when:{key:'form',value:'coins'}},
  {...choice('productId','宝物',packProducts.map(p=>[p.id,p.name+'（'+(p.active?'':'已下架 · ')+'库存 '+count(p.stock)+'）'])),when:{key:'form',value:'product'}},
  {key:'quantity',label:draw?'件数':'每人件数',type:'number',min:1,max:99,step:1,when:{key:'form',value:'product'}},
  {key:'quickens',label:draw?'几件（灵宠道具、灵符）':'每人几件（灵宠道具、灵符）',type:'number',min:1,max:99,step:1,whenNot:{key:'form',value:['coins','product']}},
  {key:'message',label:'留言（可选，最多60字）',type:'textarea',required:false},
  {key:'playerIds',label:draw?'从哪些球友里抽（至少 2 位）':'发给哪些球友',type:'checklist',options:walletPlayers.map(p=>[p.id,p.name]),selectAll:true},
  ...(!draw?scheduleFields:[]),
 ],v=>{
  const playerIds:string[]=Array.isArray(v.playerIds)?v.playerIds:[],message=String(v.message??'').trim(),title=String(v.title??'').trim();
  const stop=(text:string)=>{showError(text);throw new Error(text)};
  if(!playerIds.length)stop('请至少选择一位球友');
  if(draw&&playerIds.length<2)stop('抽奖至少要选 2 位球友');
  const timing=draw?{}:scheduleFromForm(v,stop);
  if(v.form==='product'){
   const p=packProducts.find(p=>p.id===v.productId);if(!p)stop('请选择宝物');
   const need=Number(v.quantity)*(draw?1:playerIds.length);if(p&&need>p.stock&&!('schedule' in timing))stop('库存不足：'+(draw?'奖品':'赏赐共')+'需 '+count(need)+' 件，「'+p.name+'」只剩 '+count(p.stock)+' 件');
   return {title,playerIds,productId:v.productId,quantity:Number(v.quantity),...(message?{message}:{}),...timing};
  }
  const form=String(v.form);
  if(form.startsWith('pet:'))return {title,playerIds,petItem:form.slice(4),quantity:Number(v.quickens),...(message?{message}:{}),...timing};
  if(form.startsWith('talisman:'))return {title,playerIds,talisman:form.slice(9),quantity:Number(v.quickens),...(message?{message}:{}),...timing};
  return {title,playerIds,coins:Number(v.coins),...(v.currency==='pet'?{currency:'pet'}:{}),...(message?{message}:{}),...timing};
 },draw?'从勾选的球友里随机抽 1 位，奖品只发给抽中的那位：确认后服务器当场抽签，轮盘转到抽中的人，奖品立即送达，对方打开网站会收到赏赐提醒。奖品和发赏赐一样可以是羽币、灵兽币、宝阁宝物（从库存扣，已下架的也行）、灵宠道具或灵符。':'给选中的每位球友发同一份赏赐，发出后，对方打开网站时会收到赏赐提醒。羽币直接存入囊中，灵兽币存入灵兽币（灵宠园用，和羽币分开）；宝物免费发放，从库存扣除（每人件数 × 人数），实物和虚拟礼品进入待处理兑换由宗主发放，道缘礼物直接进储物戒。已下架的宝物也可以放进赏赐；传音玉简和化名符不能放进赏赐。灵宠道具（催灵火、灵果、化形丹、破境丹、回春丹、还魂丹、护主符）和灵符直接进对方的储物戒，不用库存。赏赐不加道缘。'+scheduleHelp)};
 // 宗主红包 (宗主 2026-12-12, lib/domain/red-packets.ts): some 羽币 cut into shares at random; every other member opens it once
 const takers=walletPlayers.filter(p=>p.id!==ownId).length,packets=useCurrentPackets(owner?data.redPackets:undefined);
 const redPacket=()=>open('发红包','treasureRedPacket',{title:'',currency:'coin',total:100,count:Math.min(10,Math.max(1,takers)),message:'',...scheduleDefaults(),...randomPacketDefaults()},[
  {key:'title',label:'红包名称（可选，最多20字，默认「宗主红包」）',required:false},
  choice('currency','发什么币',[['coin','羽币'],['pet','灵兽币（灵宠园用）']]),
  {key:'total',label:'红包总额（整数）',type:'number',min:1,max:100000,step:1},
  {key:'count',label:`分成几份（最多 ${takers} 份）`,type:'number',min:1,max:Math.max(1,Math.min(200,takers)),step:1},
  {key:'message',label:'祝福语（可选，最多60字）',type:'textarea',required:false},
  ...redPacketScheduleFields,
 ],v=>{
  const total=Number(v.total),parts=Number(v.count),title=String(v.title??'').trim(),message=String(v.message??'').trim();
  const stop=(text:string)=>{showError(text);throw new Error(text)};
  const pet=v.currency==='pet',unit=pet?'灵兽币':'羽币';
  if(parts>total)stop(`每份至少 1 ${unit}：份数不能多于${unit}数`);
  return {total,count:parts,...(pet?{currency:'pet'}:{}),...(title?{title}:{}),...(message?{message}:{}),...scheduleFromForm(v,stop,true)};
 },'拼手气红包：发出后，每位球友（不含宗主）打开网站会弹出红包，点「開」就能抢，每人只能抢 1 次，可以发羽币或灵兽币，抢到的直接存入对应的币。每份金额在发出时随机分好，至少 1 枚。24 小时内没抢完的份额作废，不会发出。红包和发赏赐一样由宗门出，不从宗主的囊中扣。'+scheduleHelp+' '+randomPacketHelp);
 const schedules=shop.rewardSchedules??[];
 const scheduleState={active:'待发放',paused:'已暂停',finished:'已结束',cancelled:'已取消'} as const;
 const resultLabel={sent:'已发放',failed:'发放失败',skipped:'已跳过'} as const;
 const scheduleTime=(time:number)=>fmt(time,{year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
 const nextScheduleCheck=(time:number)=>Math.ceil(time/600_000)*600_000;
 const scheduleOp=(plan:typeof schedules[number],operation:'pause'|'resume'|'cancel')=>{
  const label={pause:'暂停',resume:'恢复',cancel:'取消'}[operation];
  open(label+'定时发放','treasureScheduleControl',{id:plan.id,operation},[],v=>({id:v.id,operation:v.operation}),
   label+'「'+plan.title+'」？已发出的不会收回。'+(operation==='resume'?'只恢复未来的发放时间，不补发暂停期间错过的次数。':'成功保存后，尚未处理的发放不会再执行。'));
 };
 const editStreak=()=>open('调整连续到场奖励','treasureStreakReward',{coins:shop.streakReward.coins},[{key:'coins',label:`每连续 ${shop.streakReward.length} 场积分赛奖励的羽币（0 为关闭）`,type:'number',min:0,max:1000,step:1}],v=>({coins:Number(v.coins)}),`修改后只影响之后满 ${shop.streakReward.length} 场的奖励，已经发出的连续到场奖励不变。`);
 // 两个入口共用同一组宗主管理控件、表单及抽奖状态。灵宠园只显示管理区，不加载第二套兑换界面。
 const management=owner&&<>
   <div className="ts-owner-heading"><h2>宝阁管理</h2><div className="actions"><button type="button" className="primary" disabled={busy} onClick={()=>editProduct()}><Plus size={17}/>添加宝物</button><button type="button" className="secondary" disabled={busy||!walletPlayers.length} onClick={grant}><Coins size={17}/>调整羽币</button><button type="button" className="secondary" disabled={busy||!walletPlayers.length} onClick={()=>giftPack()}><PackageOpen size={17}/>发赏赐</button><button type="button" className="secondary" disabled={busy||walletPlayers.length<2} onClick={()=>giftPack(true)}><Sparkles size={17}/>抽奖轮盘</button><button type="button" className="secondary" disabled={busy||!takers} onClick={redPacket}><Gift size={17}/>发红包</button></div></div>
   <Disclosure label={'定时发放 · '+schedules.filter(p=>p.status==='active'||p.status==='paused').length+' 个待处理'}>
    <p className="muted">时间为马德里时间。定时任务每 10 分钟检查一次，定时一次和按间隔重复超过 30 分钟不补发；每日随机不会在所选时段外补发。</p>
    {!schedules.length&&<p className="muted">还没有定时计划，可以从「发赏赐」或「发红包」设置。</p>}
    <div className="ts-management-products">{schedules.map(plan=><section className="ts-management-product om-schedule" key={plan.id}>
     <div>
      <div className="om-row"><strong>{plan.title} · {plan.kind==='gift'?'赏赐':'红包'}</strong>
       <RecordTag tone={plan.status==='paused'?'warn':plan.status==='active'?'pending':'plain'}>{scheduleState[plan.status]}</RecordTag>
      </div>
      <small>{plan.details} · 已发 {plan.sent}{plan.random?'':' / '+plan.count} 次</small>
      <small>{plan.random?'每日随机 · '+[...plan.random.days].sort((a,b)=>a-b).map(i=>randomPacketWeekdays[i-1]).join('、')+' · '+randomPacketClock(plan.random.start)+'–'+randomPacketClock(plan.random.end)+' · 每天 '+plan.random.perDay+' 个':plan.intervalHours?'每 '+plan.intervalHours+' 小时，末次 '+scheduleTime(plan.lastAt!):'定时一次'}</small>
      {plan.status==='paused'&&plan.history[0]?.status==='failed'&&<small className="om-failure">失败原因：{plan.history[0].reason}</small>}
      {plan.playerIds.length>0&&<Disclosure label={'收件名单 · '+plan.playerIds.length+' 人'}><small>{plan.playerIds.map(playerName).join('、')}</small></Disclosure>}
      {plan.nextAt!==null&&<small>{plan.status==='paused'?'暂停前待发':'下次计划'}：{scheduleTime(plan.nextAt)}{plan.status==='active'&&nextScheduleCheck(plan.nextAt)!==plan.nextAt?' · 最早检查 '+scheduleTime(nextScheduleCheck(plan.nextAt)):''}</small>}
      {plan.history.length>0&&<Disclosure label={'执行记录 · '+plan.history.length}>
       {()=><ul className="om-list">{plan.history.map((h,i)=><li key={h.at+':'+i}>
        <div className="om-row">
         <RecordTag tone={h.status==='sent'?'ok':h.status==='failed'?'warn':'pending'}>{resultLabel[h.status]}{h.slots&&h.slots>1?' '+h.slots+' 次':''}</RecordTag>
         <RecordTime at={h.at} full/>
        </div>
        <small>计划 {scheduleTime(h.due)}{h.reason?' · '+h.reason:''}</small>
       </li>)}</ul>}
      </Disclosure>}
     </div>
     {(plan.status==='active'||plan.status==='paused')&&<div className="actions">
      {plan.canControl&&(plan.status==='active'?<button className="secondary" type="button" disabled={busy} onClick={()=>scheduleOp(plan,'pause')}>暂停</button>:<button className="secondary" type="button" disabled={busy} onClick={()=>scheduleOp(plan,'resume')}>恢复</button>)}
      <button className="ghost" type="button" disabled={busy} onClick={()=>scheduleOp(plan,'cancel')}>取消</button>
     </div>}
    </section>)}</div>
   </Disclosure>
   <h3>待处理兑换 · {pending.length}</h3>{pending.length?pending.map(order=><OrderRow key={order.id} order={order} owner busy={busy} name={playerName} onHandle={handleOrder}/>):<p className="muted">当前没有待处理的兑换。</p>}
   <h3>发放与兑换记录</h3>
   <Disclosure label="已处理兑换"><div className="ts-history">{orders.filter(o=>o.status!=='pending').sort((a,b)=>b.updated-a.updated).map(order=><OrderRow key={order.id} order={order} owner busy={busy} name={playerName} onAir={onAir.has(order.id)}/>)}{!orders.some(o=>o.status!=='pending')&&<p className="muted">暂无已处理记录。</p>}</div></Disclosure>
   {lotteries.length>0&&<Disclosure label={'抽奖记录 · '+lotteries.length}>
    {()=><ul className="om-list lottery-history">{lotteries.map(d=>
     <li key={d.id} className="om-draw">
      <div>
       <div className="om-row"><strong>{playerName(d.winnerId)} 中奖</strong><RecordTime at={d.at}/></div>
       <span>{d.title} · {d.prize}</span><span className="om-prize">{d.candidates.length} 人参与</span>
      </div>
      <button type="button" className="ghost" onClick={()=>setWheel({draw:d,replay:true})}>回放</button>
     </li>
    )}</ul>}
   </Disclosure>}
   {packets.length>0&&<Disclosure label={'红包记录 · '+packets.length}>
    {()=><ul className="om-list rp-history">{packets.map(p=>{
     const title=<>
      <span className="om-row"><strong>{p.title}</strong><RecordTime at={p.at}/></span>
      <span className="om-row"><span>{count(p.total)} 羽币 · {p.count} 份</span>
       <RecordTag tone={p.left===0?'ok':p.open?'pending':'plain'}>{p.left===0?'已抢完':p.open?'还剩 '+p.left+' 份':'已过期，'+p.left+' 份没人抢'}</RecordTag>
      </span>
     </>;
     return <li key={p.id}>{p.grabs.length>0?<details className="om-expand">
      <summary>{title}<span className="sr-only">领取名单</span></summary>
      <RedPacketGrabs packet={p} name={playerName}/>
     </details>:title}</li>;
    })}</ul>}
   </Disclosure>}
   <h3>库存管理</h3><div className="ts-management-products">{products.length?products.map(p=><div className="ts-management-product" key={p.id}><div><strong>{p.name}</strong><small>{p.active?'已上架':'已下架'} · {kindNames[p.kind]} · {isTimedKind(p.kind)&&p.hornSpecs?p.hornSpecs.map(s=>hornDuration(s.hours)+' '+count(s.price)).join(' / ')+' 羽币':count(p.price)+' 羽币'} · 库存 {count(p.stock)}</small></div><button type="button" className="secondary" disabled={busy} onClick={()=>editProduct(p)}>编辑</button></div>):<p className="muted">还没有宝物。</p>}</div>
   <Disclosure label="球友囊中羽币"><div className="ts-owner-wallets">{(shop.wallets??[]).map(wallet=><div key={wallet.playerId}><span>{playerName(wallet.playerId)}</span><div><strong>{count(wallet.balance)} 羽币</strong>{wallet.pendingCorrection>0&&<small>待校正 {count(wallet.pendingCorrection)} 羽币</small>}</div></div>)}</div></Disclosure>
 </>;
 const wheelView=wheel&&<LotteryWheel key={wheel.draw.id} draw={wheel.draw} replay={wheel.replay} name={playerName} onClose={()=>setWheel(null)}/>;
 if(managementOnly)return owner?<div className="treasure-shop ts-owner-garden">
  <section className="ts-management" aria-label="宝阁管理">{management}</section>
  {wheelView}
 </div>:null;
 const catalog=products.filter(p=>p.active&&(filter==='all'||p.kind===filter)),selectedProduct=products.find(p=>p.id===selectedId&&p.active);
 const ownOrders=orders.filter(o=>o.playerId===ownId).sort((a,b)=>b.created-a.created||b.id.localeCompare(a.id));
 const allOwn=ledger.filter(l=>l.playerId===ownId).sort((a,b)=>b.at-a.at||b.id.localeCompare(a.id));
 const ownLedger=allOwn.filter(l=>l.currency!=='pet'),petLedger=allOwn.filter(l=>l.currency==='pet');
 return <div className="treasure-shop">
  <header className="ts-header"><h1>羽林宝阁</h1><div className="ts-wallet" aria-label={'我的囊中羽币 '+count(shop.balance)} title="羽币来自活动奖励或宗主发放，用于兑换礼品；不影响排行积分与修为。"><Coins size={18} aria-hidden="true"/><strong>{count(shop.balance)}</strong><span>羽币</span></div></header>
  <RewardRules policy={shop.rewardPolicy} pendingCorrection={shop.pendingCorrection} streak={shop.streakReward} onEditStreak={shop.streakReward.canEdit?editStreak:undefined}/>
  <FrameBox data={data} open={open} busy={busy}/>
  <TalismanCounter data={data} open={open} busy={busy}/>
  <div className="ts-catalog-heading"><h2><ShoppingBag size={20}/>兑换宝物</h2><span>{catalog.length} 件宝物</span></div>
  <div className="ts-filters" role="group" aria-label="宝物类型">{([['all','全部'],['gift','道缘礼物'],['horn','传音玉简'],['alias','化名符'],['physical','实物礼品'],['digital','虚拟礼品']] as const).map(([key,label])=><button type="button" key={key} aria-pressed={filter===key} onClick={()=>setFilter(key)}>{label}</button>)}</div>
  {catalog.length?<div className="ts-products">{catalog.map(product=><ProductCard key={product.id} product={product} busy={busy} onOpen={()=>setSelectedId(product.id)}/>)}</div>:<div className="ts-empty"><Gift size={34} strokeWidth={1.25}/><strong>{products.some(p=>p.active)?'这一类还没有礼品':'宝物正在准备中'}</strong><p>{owner?'添加宝物、设置价格和库存，即可开放兑换。':'等宗主上架宝物，再来看看吧。'}</p>{owner&&<button type="button" className="secondary" disabled={busy} onClick={()=>editProduct()}><Plus size={17}/>添加宝物</button>}</div>}
  <StorageRing items={shop.ring??[]} busy={busy} name={playerName} onAir={onAir} onUseHorn={useHorn} shelves={{frames:<FrameBackpack data={data} open={open} busy={busy}/>,frameCount:ownedFrameCount(data),talismans:shop.talismans&&<TalismanBag data={data} open={open} busy={busy}/>,talismanCount:(shop.talismans?.items??[]).reduce((n,t)=>n+t.held,0)}}/>
  {horns.length>0&&<section className="ts-horns" aria-label="正在传音"><h2><Megaphone size={18}/>正在传音 · {horns.length}</h2>{horns.map(h=><div className="ts-horn-row" key={h.id}><div><strong>{playerName(h.playerId)}：{h.hornText}</strong><small>至 {fmt(h.end)}</small></div>{canRemoveHorn&&<button type="button" className="ghost" disabled={busy} onClick={()=>removeHorn(h)}>撤下</button>}</div>)}</section>}
  {aliases.length>0&&<section className="ts-horns ts-aliases" aria-label="正在化名"><h2><VenetianMask size={18}/>正在化名 · {aliases.length}</h2>{aliases.map(p=><div className="ts-horn-row" key={p.id}><div><strong>{p.name}<AliasNote p={p}/></strong><small>至 {fmt(p.aliasEnd!)}</small></div>{canRemoveHorn&&<button type="button" className="ghost" disabled={busy} onClick={()=>revokeAlias(p)}>收回</button>}</div>)}</section>}
  <div className="ts-tools"><Disclosure label={'我的兑换 · '+ownOrders.length+' 笔'} className="ts-disclosure"><div className="ts-history">{ownOrders.length?ownOrders.map(order=><OrderRow key={order.id} order={order} busy={busy} name={playerName} onAir={onAir.has(order.id)}/>):<p className="muted">还没有兑换记录，遇到喜欢的礼品再出手。</p>}</div></Disclosure>
  <Disclosure label="羽币明细" className="ts-disclosure"><div className="ts-ledger">{ownLedger.length?ownLedger.map(row=><LedgerRow key={row.id} row={row}/>):<p className="muted">暂无羽币收支记录。</p>}</div></Disclosure>
  {/* 灵兽币（2026-12-14）：灵宠园用，和羽币分开、不能互换。 */}
  {petLedger.length>0&&<Disclosure label={'灵兽币明细 · 囊中 '+count(shop.petBalance)} className="ts-disclosure"><div className="ts-ledger">{petLedger.map(row=><LedgerRow key={row.id} row={row}/>)}</div></Disclosure>}
  {owner&&<Disclosure label={'宗主管理'+(pending.length?' · '+pending.length+' 笔待处理':'')} className="ts-disclosure ts-management">{management}</Disclosure>}</div>
  {wheelView}
  {selectedProduct&&isTimedKind(selectedProduct.kind)&&<HornDetails key={selectedProduct.id} product={selectedProduct} balance={shop.balance} busy={busy} onClose={()=>setSelectedId(null)} recipients={shop.giftRecipients} onRedeem={(product,hours,price,text,giftTo,message)=>{setSelectedId(null);redeemHorn(product,hours,price,text,giftTo,message)}}/>}
  {selectedProduct&&!isTimedKind(selectedProduct.kind)&&<ProductDetails key={selectedProduct.id} product={selectedProduct} balance={shop.balance} busy={busy} recipients={shop.giftRecipients} onClose={()=>setSelectedId(null)} onRedeem={(product,quantity,giftTo,message)=>{setSelectedId(null);redeem(product,quantity,giftTo,message)}}/>}
 </div>;
}

