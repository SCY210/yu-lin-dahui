'use client';
import {useEffect,useRef,useState} from 'react';
import {Check,Coins,Sparkles} from 'lucide-react';
import type {ClubData} from '../lib/contracts/club';
import type {CardContext} from './match-card';
import {AvatarImage} from './avatar';
import {FramedAvatar} from './avatar-frame';
import {frameActions} from './frame-actions';
import {FrameDrawShow,FrameDrawTenShow,type DrawShowPrize,type DrawShowRect,type DrawTenItem} from './frame-draw-show';
import {FramePrizeArt,framePrizeItems,framePrizeKey,talismanEffect,type FramePrizeItem} from './frame-prize-art';
import {avatarFrames,frameBase,frameDrawOdds,frameDrawPity,frameDrawTotalWeight,frameName,framePotionEffects,framePotionNames,framePrizeCoins,framePrizeTiers,framesInBox,frameSellPrice,frameUpgradeFor,isAvatarFrame,openFrameBoxes,wornFrame,type AvatarFrameId,type FrameBoxId,type FrameDrawRecord,type FramePotion,type FramePrizeTier} from '../lib/domain/avatar-frame-catalog';
import {talismanName} from '../lib/domain/talisman-catalog';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import './frame-box.css';

const count=(n:number)=>new Intl.NumberFormat('zh-CN').format(n);
/** Each blind box (常驻、十二生肖、十二星座) has its own shelf, price and draw button; a box with no frames yet is not
 * shown, and with only one box on sale there are no tabs. */
const boxes=openFrameBoxes();
const boxOf=(id:AvatarFrameId)=>avatarFrames.find(f=>f.id===id)!.box;
/** 跑灯: the light walks the shelf in reading order and ends on the drawn frame, fast at first and slowing to a stop
 * over about 2.2 seconds; the last cell then flashes twice before the reveal. */
const RUN_MS=2200,HIT_MS=720;
/** `steps` defaults to about two laps; a 十连 runs one lap (every compartment once) and then shows all ten together. */
function lampRun(ids:string[],target:string,steps=Math.max(14,Math.min(ids.length*2,30))){
 const n=steps,end=ids.indexOf(target),len=ids.length;
 const path=Array.from({length:n},(_,k)=>ids[((end-(n-1-k))%len+len)%len]);
 const raw=Array.from({length:n-1},(_,k)=>45+380*(k/Math.max(1,n-2))**2.6),sum=raw.reduce((a,b)=>a+b,0);
 return {path,delays:raw.map(d=>Math.round(d*RUN_MS/sum)),step:0};
}
const tierName=(tier:FramePrizeTier)=>framePrizeTiers.find(t=>t.tier===tier)?.name??'';
const percent=(weight:number)=>(weight*100/frameDrawTotalWeight).toFixed(1).replace(/\.0$/,'')+'%';
const goldChance=percent(frameDrawOdds.filter(o=>o.tier==='gold').reduce((n,o)=>n+o.weight,0));
/** What one odds entry or one drawn prize is, in words. */
function prizeLabel(p:{tier:FramePrizeTier;frameId?:string;talisman?:string;coins?:number;potion?:FramePotion}|typeof frameDrawOdds[number],price:number){
 if('potion' in p&&p.potion)return framePotionNames[p.potion];
 if(p.tier==='gold')return 'frameId' in p&&p.frameId?`灵环「${frameName(p.frameId)}」`:'灵环（这个机缘匣里你还没有的款）';
 if(p.tier==='purple')return 'talisman' in p&&p.talisman?talismanName(p.talisman):'灵符';
 if(p.tier==='none')return '空空如也';
 return `${count('coins' in p&&p.coins?p.coins:'share' in p?framePrizeCoins(price,p.share):0)} 羽币`;
}
/** 开出灵环以外的奖品时，全屏演出（app/frame-draw-show.tsx）用的画面和文字。 */
function prizeShow(prize:FrameDrawRecord,price:number,left:number):DrawShowPrize{
 const tier=prize.tier==='gold'?'none':prize.tier,art=<FramePrizeArt prize={{tier,talisman:prize.talisman as FramePrizeItem['talisman'],potion:prize.potion}}/>;
 if(tier==='none')return {tier,art,title:'空空如也',kicker:'羽林宝阁 · 机缘未至',note:'这一抽什么也没开出，天道酬勤照常计数，机缘还在后头。',line:left===1?'下一抽必出灵环':`再抽 ${left} 次内必出灵环`,take:'再接再厉'};
 if(prize.talisman)return {tier,art,title:`道友喜得「${talismanName(prize.talisman)}」`,note:talismanEffect(prize.talisman),line:`${tierName(tier)}档 · 已收进储物戒，自己挑时间使用`};
 if(prize.potion)return {tier,art,title:`道友喜得「${framePotionNames[prize.potion]}」`,note:framePotionEffects[prize.potion],line:`${tierName(tier)}档 · 已收进储物戒，在灵宠的气血面板上服用`};
 return {tier,art,title:`道友喜得 ${prizeLabel(prize,price)}`,note:'羽币已到账，可以接着抽，也可以去宝阁换别的。',line:`${tierName(tier)}档 · 已存入你的羽币`};
}
/** 十连启匣 (2026-12-10 群主要求): ten draws in one go at ten times the price, no discount. */
const TEN=10;
const tierRank:Record<FramePrizeTier,number>={gold:0,purple:1,blue:2,green:3,white:4,none:5};
/** The short name of one drawn prize, for the 十连 grid. */
function prizeName(d:FrameDrawRecord,price:number){return d.frameId?frameName(d.frameId):prizeLabel(d,price)}
/** The compartment a 十连 lamp stops on: the new frame worn last, otherwise the rarest prize. */
function tenTarget(batch:FrameDrawRecord[]){
 const worn=batch.filter(d=>d.frameId).at(-1);if(worn)return worn.frameId!;
 return framePrizeKey([...batch].sort((x,y)=>tierRank[x.tier]-tierRank[y.tier])[0]);
}
/** The 十连 summary: new frames first (in the order drawn), then the other prizes rarest first; totals and the pity count. */
function tenShow(batch:FrameDrawRecord[],boxName:string,price:number,left:number,complete:boolean){
 const golds=batch.filter(d=>d.frameId),worn=golds.at(-1)?.frameId,rest=batch.filter(d=>!d.frameId).sort((x,y)=>tierRank[x.tier]-tierRank[y.tier]);
 const items:DrawTenItem[]=[...golds,...rest].map(d=>({key:d.requestId,tier:d.tier,name:prizeName(d,price),...(d.frameId?{frame:d.frameId,worn:d.frameId===worn}:{art:<FramePrizeArt prize={{tier:d.tier,talisman:d.talisman as FramePrizeItem['talisman'],potion:d.potion}}/>})}));
 const coins=batch.reduce((n,d)=>n+(d.coins??0),0),talismans=batch.filter(d=>d.talisman).length,potions=batch.filter(d=>d.potion).length,empty=batch.filter(d=>d.tier==='none').length;
 const got=[golds.length&&`新灵环 ${golds.length} 款`,talismans&&`灵符 ${talismans} 张`,potions&&`灵宠丹药 ${potions} 颗`,coins&&`羽币 +${count(coins)}`,empty&&`空空如也 ${empty} 次`].filter(Boolean).join(' · ');
 const lines=[
  batch.length<TEN?`${boxName}已集齐，启匣 ${batch.length} 次后停下，只扣 ${count(price*batch.length)} 羽币`:`启匣 ${TEN} 次，共 ${count(price*TEN)} 羽币`,
  got,
  ...(worn?[`已为你戴上「${frameName(worn)}」（这一批最后抽到的一款）`]:[]),
  complete?`${boxName}已全部集齐`:left===1?'天道酬勤：下一抽必出灵环':`天道酬勤：再抽 ${left} 次内必出灵环`,
 ].filter(Boolean);
 return {items,lines,title:golds.length?`十连机缘 · 喜得 ${golds.length} 款灵环`:'十连机缘 · 尽收囊中'};
}
const reducedMotion=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 机缘匣 in 羽林宝阁, laid out as a display cabinet: every frame sits in its own compartment wearing the member's
 * avatar. A draw gives one frame they do not own yet (lib/domain/avatar-frames.ts); when it lands, a lamp runs across
 * the compartments and stops on it, then FrameDrawShow reveals it full screen, flying out of that compartment (already
 * worn). Below the frames a second shelf shows the other prizes (灵符、灵宠丹药、羽币、空空如也); a draw that opens one of them
 * runs the same lamp over both shelves, stops on that prize and plays the same reveal in the prize's tier colours. A compartment opens the frame's details, where an owned frame can be worn, taken off or sold back for
 * frameSellPrice 羽币 (it can be drawn again later). */
export default function FrameBox({data,open,busy=false}:{data:ClubData;open:CardContext['open'];busy?:boolean}){
 const [revealed,setRevealed]=useState<{id?:AvatarFrameId;prize?:FrameDrawRecord;batch?:FrameDrawRecord[];from?:DrawShowRect}|null>(null),[picked,setPicked]=useState<AvatarFrameId|null>(null);
 const [peek,setPeek]=useState<AvatarFrameId|null>(null);
 const [run,setRun]=useState<ReturnType<typeof lampRun>&{box:FrameBoxId;prize?:FrameDrawRecord;batch?:FrameDrawRecord[]}|null>(null),[tab,setTab]=useState<FrameBoxId>(boxes[0].id),[pickedPrize,setPickedPrize]=useState<FramePrizeItem|null>(null);
 const box=boxes.find(b=>b.id===tab)??boxes[0],shelf=framesInBox(box.id),inBox=(id:string)=>shelf.some(f=>f.id===id);
 const priceOf=(id:FrameBoxId)=>data.treasureShop.frameBoxes?.find(b=>b.id===id)?.price??(id==='classic'?data.treasureShop.frameBox?.price:undefined)??boxes.find(b=>b.id===id)?.price??box.price;
 const me=data.players.find(p=>p.id===data.me.playerId),balance=data.treasureShop.balance;
 const price=priceOf(box.id),prizes=framePrizeItems(frameDrawOdds,price);
 // 跑灯走遍两层展柜：先灵环，再奖品格。
 const lampIds=(id:FrameBoxId)=>[...framesInBox(id).map(f=>f.id as string),...framePrizeItems(frameDrawOdds,priceOf(id)).map(p=>p.key as string)];
 // 升级款顶替原款的位置：持有沧溟神戟就算这一格已拥有。
 const owned=(me?.avatarFrames??[]).map(f=>f.id).filter(isAvatarFrame),ownedBase=owned.map(frameBase),ownedHere=ownedBase.filter(inBox),worn=wornFrame(me),complete=ownedHere.length>=shelf.length,poor=balance<price,poorTen=balance<price*TEN;
 const draws=data.treasureShop.frameDraws??[],latest=draws[0],luck=data.treasureShop.frameLuck?.[box.id]??0,left=Math.max(1,frameDrawPity-luck),recent=draws.filter(d=>d.box===box.id).slice(0,5);
 const drawnFrom=useRef<Set<string>|null>(null),lastDraw=useRef<string|undefined>(undefined),cells=useRef(new Map<string,HTMLElement>()),key=owned.join(',')+'|'+(latest?.requestId??'');
 const land=(id:string,prize?:FrameDrawRecord,batch?:FrameDrawRecord[])=>{if(batch){setRevealed({batch});return}const r=cells.current.get(id)?.getBoundingClientRect?.(),from=r&&{x:r.x,y:r.y,width:r.width,height:r.height};setRevealed(prize?{prize,from}:{id:id as AvatarFrameId,from})};
 // 点「启匣一次」时记下当时的收藏；之后收藏里出现记录外的款才揭晓。卖出只会减少收藏，卖掉再抽回同一款也能揭晓。
 useEffect(()=>{
  const from=drawnFrom.current;
  // 十连启匣：这一批的结果都带 batch。跑灯走一圈，停在最后戴上的灵环（没有就停在最稀有的奖品格），再一次揭晓全部结果。
  const batch=from&&latest?.batch&&latest.requestId!==lastDraw.current?draws.filter(d=>d.batch===latest.batch).reverse():undefined;
  // 新的一抽开出的不是灵环：跑灯停在下层对应的奖品格，再全屏揭晓。灵环照旧按收藏里新出现的款揭晓。
  const prize=!batch&&from&&latest&&latest.requestId!==lastDraw.current&&latest.tier!=='gold'?latest:undefined;
  const fresh=from&&!prize&&!batch?owned.find(id=>!from.has(id)):undefined,target=batch?tenTarget(batch):prize?framePrizeKey(prize):fresh;
  if(!target)return;
  drawnFrom.current=null;setPicked(null);
  const home=batch?batch[0].box:prize?prize.box:boxOf(fresh!),ids=lampIds(home);setTab(home);
  if(reducedMotion())land(target,prize,batch);else setRun({...lampRun(ids,target,batch?Math.max(14,ids.length):undefined),box:home,prize,batch});
 // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for the owned list.
 },[key]);
 // 每一步一个定时器，卸载或状态变化时清理；最后一格闪两下后，从这一格打开全屏揭晓（app/frame-draw-show.tsx）。
 // 跑灯期间抽中那格先不显示「已拥有」，免得提前剧透。
 useEffect(()=>{
  if(!run)return;
  const last=run.step>=run.path.length-1;
  const timer=setTimeout(()=>{if(last){setRun(null);land(run.path[run.step],run.prize,run.batch)}else setRun({...run,step:run.step+1})},last?HIT_MS:run.delays[run.step]);
  return()=>clearTimeout(timer);
 },[run]);
 // Each frame is a heavy animated SVG: a shelf of 6–12 moving at once dropped phones well under 30 fps, so the shelf
 // stays still apart from the frame being worn, and the detail dialog plays the chosen one.
 const face=(id:AvatarFrameId,size:string,still=false)=><FramedAvatar frame={id} size={size} still={still}><AvatarImage p={me} size="yf-avatar"/></FramedAvatar>;
 const draw=()=>{drawnFrom.current=new Set(owned);lastDraw.current=latest?.requestId;open(`抽${box.name}`,'frameDraw',{box:box.id,expectedPrice:price},[],v=>({box:v.box,expectedPrice:v.expectedPrice}),`花 ${count(price)} 羽币开启一次${box.name}：${goldChance} 开出灵环（只出你还没有的款，抽到后自动佩戴），否则开出灵符、灵宠丹药、羽币或空空如也。${left===1?'这一抽必出灵环。':`再抽 ${left} 次内必出灵环。`}囊中现有 ${count(balance)} 羽币，抽完剩余 ${count(balance-price)} 羽币（开出羽币另计）。`)};
 // 十连：同一个请求连抽 10 次，盒价 × 10；服务端事先要求囊中够 10 次，中途集齐就停、只扣已抽的次数。
 const drawTen=()=>{drawnFrom.current=new Set(owned);lastDraw.current=latest?.requestId;open(`十连启匣 · ${box.name}`,'frameDraw',{box:box.id,expectedPrice:price,count:TEN},[],v=>({box:v.box,expectedPrice:v.expectedPrice,count:TEN}),`花 ${count(price*TEN)} 羽币（每抽 ${count(price)} 羽币 × ${TEN} 次）连开${box.name} ${TEN} 次，每次和启匣一次的规则相同。连续 ${frameDrawPity-1} 次没出灵环第 ${frameDrawPity} 次必出，所以十连至少开出一款灵环。中途集齐${box.name}就停下，只扣已开的次数。抽到的新灵环依次戴上，最后戴着这一批最后抽到的一款。囊中现有 ${count(balance)} 羽币，十连扣 ${count(price*TEN)} 羽币后剩余 ${count(balance-price*TEN)} 羽币（开出羽币另计）。`)};
 const {wear,sell,upgrade}=frameActions(data,open),act=(go:()=>void)=>{setPicked(null);go()};
 const lamp=(id:string)=>{
  if(!run||run.box!==box.id)return '';
  const at=run.path.lastIndexOf(id,run.step),back=at<0?-1:run.step-at;
  if(run.step===run.path.length-1)return back===0?' fb-hit':'';
  return back===0?' fb-lit':back===1?' fb-trail':back===2?' fb-trail2':'';
 };
 const blank3=(3-shelf.length%3)%3,blank4=(4-shelf.length%4)%4,pblank3=(3-prizes.length%3)%3,pblank4=(4-prizes.length%4)%4;
 const cellRef=(id:string)=>(el:HTMLElement|null)=>{if(el)cells.current.set(id,el);else cells.current.delete(id)};
 const percentOf=(p:FramePrizeItem)=>percent(p.weight);
 const detail=picked&&avatarFrames.find(f=>f.id===picked);
 const upgradedTo=detail&&!owned.includes(detail.id)?avatarFrames.find(f=>owned.includes(f.id)&&frameBase(f.id)===detail.id&&f.id!==detail.id):undefined;
 const upNext=detail&&owned.includes(detail.id)?frameUpgradeFor(detail.id):undefined,upAvailable=upNext&&!owned.includes(upNext.to)?upNext:undefined;
 // 升级版预览: a frame with an upgrade can switch its detail stage to the upgraded frame, owned or not, so members see
 // what the 羽币 buy before drawing or upgrading.
 const upOf=detail?frameUpgradeFor(detail.id):undefined,peeking=!!upOf&&peek===detail?.id;
 const shown=peeking?avatarFrames.find(f=>f.id===upOf.to)!:detail;
 const upgradeButton=upAvailable&&<button type="button" className="primary fb-upgrade" disabled={busy||balance<upAvailable.price} onClick={()=>act(()=>upgrade(detail!.id))}>{balance<upAvailable.price?`升级需 ${count(upAvailable.price)} 羽币`:`升级为「${upAvailable.name}」· ${count(upAvailable.price)} 羽币`}</button>;
 const note=complete?`${box.name}已全部集齐；卖出一款后可再抽。`:poor?`囊中羽币不足，还差 ${count(price-balance)} 羽币。`:'抽到的灵环自动佩戴，所有显示你头像的地方都会显示它。';
 return <section className="fb" aria-labelledby="fb-title">
  {boxes.length>1&&<div className="fb-tabs fb-boxtabs" role="group" aria-label="选择机缘匣">{boxes.map(b=><button type="button" key={b.id} aria-pressed={box.id===b.id} disabled={!!run} onClick={()=>{setTab(b.id);setPicked(null)}}>{b.name} · {framesInBox(b.id).length} 款</button>)}</div>}
  <div className="fb-info">
   <h2 id="fb-title"><Sparkles size={18} aria-hidden="true"/>{boxes.length>1?box.name:'机缘匣'}</h2>
   <dl className="fb-stats">
    <div><dt>每抽</dt><dd><strong>{count(price)}</strong> 羽币</dd></div>
    <div><dt>囊中</dt><dd><strong>{count(balance)}</strong> 羽币</dd></div>
    <div><dt>已收集</dt><dd><strong>{ownedHere.length}</strong> / {shelf.length}</dd></div>
    <div><dt>天道酬勤</dt><dd>{complete?'—':left===1?<strong>本抽必出</strong>:<><strong>{left}</strong> 抽内</>}</dd></div>
   </dl>
   <p className="fb-rule">每抽 <b className="fb-gold-text">{goldChance}</b> 开出灵环（金），否则开出灵符（紫）、灵宠丹药（蓝 · 绿）、羽币（蓝 · 绿 · 白）或空空如也；连续 {frameDrawPity-1} 次没出灵环，第 {frameDrawPity} 次必出。灵环只出你还没有的款；不想要的可以卖出，每款得 {count(frameSellPrice)} 羽币。</p>
   <details className="fb-odds"><summary>天机公示</summary>
    <table><thead><tr><th scope="col">档位</th><th scope="col">奖励</th><th scope="col">概率</th></tr></thead><tbody>
     {frameDrawOdds.map((o,i)=><tr key={i} className={'fb-tier-'+o.tier}><td><span className="fb-chip">{tierName(o.tier)}</span></td><td>{prizeLabel(o,price)}</td><td>{percent(o.weight)}</td></tr>)}
    </tbody></table>
    <p>天道酬勤：同一个机缘匣连续 {frameDrawPity-1} 次没出灵环，第 {frameDrawPity} 次必出；出了灵环重新计数，各机缘匣分开算。灵符收进储物戒，羽币立即到账。</p>
   </details>
   {/* 跑灯期间先不列出这一抽，免得提前剧透。 */}
   {recent.length>0&&!run&&<div className="fb-recent"><span>最近开出</span><ul aria-label="最近开出">{recent.map(d=><li key={d.requestId} className={'fb-chip fb-tier-'+d.tier}>{prizeLabel(d,price)}</li>)}</ul></div>}
   <button type="button" className="fb-draw" disabled={busy||complete||poor||!!run||!!revealed} aria-describedby="fb-draw-note" onClick={draw}>
    {complete?(boxes.length>1?`已集齐${box.name}`:'已集齐全部灵环'):poor?<>羽币不足 · 需要 {count(price)}</>:<><Coins size={18} aria-hidden="true"/>启匣一次 · {count(price)} 羽币</>}
   </button>
   <p id="fb-draw-note" className={'fb-note'+(complete||poor?' fb-note-off':'')}>{note}</p>
   {!complete&&<><button type="button" className="fb-draw fb-ten" disabled={busy||poorTen||!!run||!!revealed} aria-describedby="fb-ten-note" onClick={drawTen}><Sparkles size={17} aria-hidden="true"/>十连启匣 · {count(price*TEN)} 羽币</button>
   <p id="fb-ten-note" className={'fb-note'+(poorTen?' fb-note-off':'')}>{poorTen?`十连需要 ${count(price*TEN)} 羽币，还差 ${count(price*TEN-balance)} 羽币。`:`连开 ${TEN} 次，十连必出至少一款灵环；中途集齐就停下，只扣已开的次数。`}</p></>}
  </div>
  <div className="fb-cabinet">
   <div className="fb-plaque" aria-hidden="true"><span>羽林宝阁 · 珍藏</span></div>
   <ul className="fb-shelf" aria-label={`${box.name} · ${shelf.length} 款`}>
    {shelf.map(f=>{const hidden=run?.path.at(-1)===f.id||!!run?.batch?.some(d=>d.frameId===f.id),has=!hidden&&ownedBase.includes(f.id),on=!hidden&&worn===f.id;return <li key={f.id} className={'fb-cell'+(has?' fb-owned':'')+lamp(f.id)}>
     <button type="button" ref={cellRef(f.id)} aria-label={`查看${f.name}${has?'（已拥有）':''}`} aria-haspopup="dialog" disabled={busy||!!run} onClick={()=>setPicked(f.id)}>
      <span className="fb-lamp" aria-hidden="true"/>
      {has&&<span className="fb-tag">已拥有</span>}
      <span className="fb-stage">{face(f.id,'fb-face',worn!==f.id)}</span>
      <span className="fb-name">{on&&<Check size={12} aria-label="佩戴中"/>}{f.name}</span>
     </button>
    </li>})}
    {Array.from({length:Math.max(blank3,blank4)},(_,i)=><li key={'blank'+i} className="fb-cell fb-blank" aria-hidden="true" data-c3={i<blank3?'':undefined} data-c4={i<blank4?'':undefined}><span className="fb-soon">虚位以待</span></li>)}
   </ul>
   <div className="fb-subplaque" aria-hidden="true"><span>奇珍 · 灵符丹药羽币</span></div>
   <ul className="fb-shelf fb-prize-shelf" aria-label={`其他奖品 · ${prizes.length} 样`}>
    {prizes.map(p=><li key={p.key} className={'fb-cell fb-pcell fb-tier-'+p.tier+lamp(p.key)}>
     <button type="button" ref={cellRef(p.key)} aria-label={`查看${p.name}（${tierName(p.tier)}档 · ${percentOf(p)}）`} aria-haspopup="dialog" disabled={busy||!!run} onClick={()=>setPickedPrize(p)}>
      <span className="fb-lamp" aria-hidden="true"/>
      <span className="fb-odd">{percentOf(p)}</span>
      <span className="fb-stage"><FramePrizeArt prize={p}/></span>
      <span className="fb-name">{p.name}</span>
     </button>
    </li>)}
    {Array.from({length:Math.max(pblank3,pblank4)},(_,i)=><li key={'pblank'+i} className="fb-cell fb-blank" aria-hidden="true" data-c3={i<pblank3?'':undefined} data-c4={i<pblank4?'':undefined}><span className="fb-soon">虚位以待</span></li>)}
   </ul>
  </div>
  {detail&&<Dialog open onOpenChange={next=>{if(!next)setPicked(null)}}><DialogContent className="app-dialog fb-detail">
   <DialogHeader><DialogTitle>{shown!.name}</DialogTitle><DialogDescription>{shown!.note}</DialogDescription></DialogHeader>
   {upOf&&<div className="fb-peek" role="group" aria-label="预览原款或升级版">
    <button type="button" aria-pressed={!peeking} onClick={()=>setPeek(null)}>{detail.name}</button>
    <button type="button" aria-pressed={peeking} onClick={()=>setPeek(detail.id)}><Sparkles size={13} aria-hidden="true"/>升级版 · {upOf.name}</button>
   </div>}
   <div className="fb-detail-stage">{face(shown!.id,'fb-detail-face')}</div>
   {peeking?<>
    <p className="fb-detail-state">{owned.includes(upOf.to)?(worn===upOf.to?'已拥有 · 佩戴中':'已拥有 · 收在储物戒'):owned.includes(detail.id)?`升级款不进机缘匣 · 用${detail.name}花 ${count(upOf.price)} 羽币升级得到`:`升级款不进机缘匣 · 抽到${detail.name}后可花 ${count(upOf.price)} 羽币升级`}</p>
    {upgradeButton}
   </>:owned.includes(detail.id)?<>
    <p className="fb-detail-state">{worn===detail.id?'已拥有 · 佩戴中':'已拥有 · 收在储物戒'}</p>
    <div className="fb-actions">
     <button type="button" className={worn===detail.id?'ghost fb-wear':'secondary fb-wear'} disabled={busy} onClick={()=>act(()=>wear(worn===detail.id?null:detail.id))}>{worn===detail.id?<><Check size={15} aria-hidden="true"/>佩戴中 · 卸下</>:'佩戴'}</button>
     <button type="button" className="ghost fb-sell" disabled={busy} aria-label={`卖出${detail.name} · ${count(frameSellPrice)} 羽币`} onClick={()=>act(()=>sell(detail.id))}>卖出 · {count(frameSellPrice)} 羽币</button>
    </div>
    {upgradeButton}
   </>:upgradedTo?<p className="fb-detail-state">已升级为「{upgradedTo.name}」· {worn===upgradedTo.id?'佩戴中':'收在储物戒'}</p>:<p className="fb-detail-state">尚未拥有 · 抽机缘匣随机可得</p>}
  </DialogContent></Dialog>}
  {pickedPrize&&<Dialog open onOpenChange={next=>{if(!next)setPickedPrize(null)}}><DialogContent className={'app-dialog fb-detail fb-prize-detail fb-tier-'+pickedPrize.tier}>
   <DialogHeader><DialogTitle>{pickedPrize.name}</DialogTitle><DialogDescription>{pickedPrize.talisman?talismanEffect(pickedPrize.talisman):pickedPrize.potion?framePotionEffects[pickedPrize.potion]:pickedPrize.tier==='none'?'什么也不出，天道酬勤照常计数。':`开出即到账 ${pickedPrize.name}。`}</DialogDescription></DialogHeader>
   <div className="fb-detail-stage"><FramePrizeArt prize={pickedPrize} className="fb-prize-big"/></div>
   <p className="fb-detail-state"><span className="fb-chip">{tierName(pickedPrize.tier)}</span> 每抽 {percentOf(pickedPrize)} · {pickedPrize.talisman||pickedPrize.potion?'开出后收进储物戒':pickedPrize.tier==='none'?'空空如也':'开出后存入羽币'}</p>
  </DialogContent></Dialog>}
  {revealed?.prize&&<FrameDrawShow prize={prizeShow(revealed.prize,priceOf(revealed.prize.box),Math.max(1,frameDrawPity-(data.treasureShop.frameLuck?.[revealed.prize.box]??0)))} from={revealed.from} onClose={()=>setRevealed(null)}/>}
  {revealed?.batch&&(()=>{const b=revealed.batch[0].box,name=boxes.find(x=>x.id===b)?.name??box.name,shown=tenShow(revealed.batch,name,priceOf(b),Math.max(1,frameDrawPity-(data.treasureShop.frameLuck?.[b]??0)),ownedBase.filter(id=>boxOf(id)===b).length>=framesInBox(b).length);return <FrameDrawTenShow items={shown.items} lines={shown.lines} title={shown.title} player={me} onClose={()=>setRevealed(null)}/>})()}
  {revealed?.id&&<FrameDrawShow frame={revealed.id} player={me} owned={ownedBase.filter(id=>boxOf(id)===boxOf(revealed.id!)).length} total={framesInBox(boxOf(revealed.id)).length} from={revealed.from} onClose={()=>setRevealed(null)}/>}
 </section>;
}
