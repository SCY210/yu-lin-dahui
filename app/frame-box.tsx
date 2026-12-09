'use client';
import {useEffect,useRef,useState} from 'react';
import {Check,Coins,Sparkles} from 'lucide-react';
import type {ClubData} from '../lib/contracts/club';
import type {CardContext} from './match-card';
import {AvatarImage} from './avatar';
import {FramedAvatar} from './avatar-frame';
import {frameActions} from './frame-actions';
import {FrameDrawShow,type DrawShowRect} from './frame-draw-show';
import {avatarFrames,frameBase,framesInBox,frameSellPrice,frameUpgradeFor,isAvatarFrame,openFrameBoxes,wornFrame,type AvatarFrameId,type FrameBoxId} from '../lib/domain/avatar-frame-catalog';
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
function lampRun(ids:AvatarFrameId[],target:AvatarFrameId){
 const n=Math.max(14,Math.min(ids.length*2,30)),end=ids.indexOf(target),len=ids.length;
 const path=Array.from({length:n},(_,k)=>ids[((end-(n-1-k))%len+len)%len]);
 const raw=Array.from({length:n-1},(_,k)=>45+380*(k/Math.max(1,n-2))**2.6),sum=raw.reduce((a,b)=>a+b,0);
 return {path,delays:raw.map(d=>Math.round(d*RUN_MS/sum)),step:0};
}
const reducedMotion=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 头像框盲盒 in 羽林宝阁, laid out as a display cabinet: every frame sits in its own compartment wearing the member's
 * avatar. A draw gives one frame they do not own yet (lib/domain/avatar-frames.ts); when it lands, a lamp runs across
 * the compartments and stops on it, then FrameDrawShow reveals it full screen, flying out of that compartment (already
 * worn). A compartment opens the frame's details, where an owned frame can be worn, taken off or sold back for
 * frameSellPrice 羽币 (it can be drawn again later). */
export default function FrameBox({data,open,busy=false}:{data:ClubData;open:CardContext['open'];busy?:boolean}){
 const [revealed,setRevealed]=useState<{id:AvatarFrameId;from?:DrawShowRect}|null>(null),[picked,setPicked]=useState<AvatarFrameId|null>(null);
 const [peek,setPeek]=useState<AvatarFrameId|null>(null);
 const [run,setRun]=useState<ReturnType<typeof lampRun>&{box:FrameBoxId}|null>(null),[tab,setTab]=useState<FrameBoxId>(boxes[0].id);
 const box=boxes.find(b=>b.id===tab)??boxes[0],shelf=framesInBox(box.id),inBox=(id:string)=>shelf.some(f=>f.id===id);
 const me=data.players.find(p=>p.id===data.me.playerId),balance=data.treasureShop.balance;
 const price=data.treasureShop.frameBoxes?.find(b=>b.id===box.id)?.price??(box.id==='classic'?data.treasureShop.frameBox?.price:undefined)??box.price;
 // 升级款顶替原款的位置：持有沧溟神戟就算这一格已拥有。
 const owned=(me?.avatarFrames??[]).map(f=>f.id).filter(isAvatarFrame),ownedBase=owned.map(frameBase),ownedHere=ownedBase.filter(inBox),worn=wornFrame(me),complete=ownedHere.length>=shelf.length,poor=balance<price;
 const drawnFrom=useRef<Set<string>|null>(null),cells=useRef(new Map<string,HTMLElement>()),key=owned.join(',');
 const land=(id:AvatarFrameId)=>{const r=cells.current.get(id)?.getBoundingClientRect?.();setRevealed({id,from:r&&{x:r.x,y:r.y,width:r.width,height:r.height}})};
 // 点「抽一次」时记下当时的收藏；之后收藏里出现记录外的款才揭晓。卖出只会减少收藏，卖掉再抽回同一款也能揭晓。
 useEffect(()=>{
  const from=drawnFrom.current,fresh=from&&owned.find(id=>!from.has(id));
  if(!fresh)return;
  drawnFrom.current=null;setPicked(null);
  const home=boxOf(fresh);setTab(home);
  if(reducedMotion())land(fresh);else setRun({...lampRun(framesInBox(home).map(f=>f.id),fresh),box:home});
 // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for the owned list.
 },[key]);
 // 每一步一个定时器，卸载或状态变化时清理；最后一格闪两下后，从这一格打开全屏揭晓（app/frame-draw-show.tsx）。
 // 跑灯期间抽中那格先不显示「已拥有」，免得提前剧透。
 useEffect(()=>{
  if(!run)return;
  const last=run.step>=run.path.length-1;
  const timer=setTimeout(()=>{if(last){setRun(null);land(run.path[run.step])}else setRun({...run,step:run.step+1})},last?HIT_MS:run.delays[run.step]);
  return()=>clearTimeout(timer);
 },[run]);
 // Each frame is a heavy animated SVG: a shelf of 6–12 moving at once dropped phones well under 30 fps, so the shelf
 // stays still apart from the frame being worn, and the detail dialog plays the chosen one.
 const face=(id:AvatarFrameId,size:string,still=false)=><FramedAvatar frame={id} size={size} still={still}><AvatarImage p={me} size="yf-avatar"/></FramedAvatar>;
 const draw=()=>{drawnFrom.current=new Set(owned);open(`抽${box.name}`,'frameDraw',{box:box.id,expectedPrice:price},[],v=>({box:v.box,expectedPrice:v.expectedPrice}),`花 ${count(price)} 羽币抽一次${box.name}，随机得到这个盲盒里一款你还没有的头像框，抽到后自动佩戴。当前余额 ${count(balance)} 羽币，抽完剩余 ${count(balance-price)} 羽币。`)};
 const {wear,sell,upgrade}=frameActions(data,open),act=(go:()=>void)=>{setPicked(null);go()};
 const lamp=(id:AvatarFrameId)=>{
  if(!run||run.box!==box.id)return '';
  const at=run.path.lastIndexOf(id,run.step),back=at<0?-1:run.step-at;
  if(run.step===run.path.length-1)return back===0?' fb-hit':'';
  return back===0?' fb-lit':back===1?' fb-trail':back===2?' fb-trail2':'';
 };
 const blank3=(3-shelf.length%3)%3,blank4=(4-shelf.length%4)%4;
 const detail=picked&&avatarFrames.find(f=>f.id===picked);
 const upgradedTo=detail&&!owned.includes(detail.id)?avatarFrames.find(f=>owned.includes(f.id)&&frameBase(f.id)===detail.id&&f.id!==detail.id):undefined;
 const upNext=detail&&owned.includes(detail.id)?frameUpgradeFor(detail.id):undefined,upAvailable=upNext&&!owned.includes(upNext.to)?upNext:undefined;
 // 升级版预览: a frame with an upgrade can switch its detail stage to the upgraded frame, owned or not, so members see
 // what the 羽币 buy before drawing or upgrading.
 const upOf=detail?frameUpgradeFor(detail.id):undefined,peeking=!!upOf&&peek===detail?.id;
 const shown=peeking?avatarFrames.find(f=>f.id===upOf.to)!:detail;
 const upgradeButton=upAvailable&&<button type="button" className="primary fb-upgrade" disabled={busy||balance<upAvailable.price} onClick={()=>act(()=>upgrade(detail!.id))}>{balance<upAvailable.price?`升级需 ${count(upAvailable.price)} 羽币`:`升级为「${upAvailable.name}」· ${count(upAvailable.price)} 羽币`}</button>;
 const note=complete?`${box.name}已全部集齐；卖出一款后可再抽。`:poor?`余额不足，还差 ${count(price-balance)} 羽币。`:'抽到后自动佩戴，所有显示你头像的地方都会显示它。';
 return <section className="fb" aria-labelledby="fb-title">
  {boxes.length>1&&<div className="fb-tabs fb-boxtabs" role="group" aria-label="选择盲盒">{boxes.map(b=><button type="button" key={b.id} aria-pressed={box.id===b.id} disabled={!!run} onClick={()=>{setTab(b.id);setPicked(null)}}>{b.name} · {framesInBox(b.id).length} 款</button>)}</div>}
  <div className="fb-info">
   <h2 id="fb-title"><Sparkles size={18} aria-hidden="true"/>{boxes.length>1?box.name:'头像框盲盒'}</h2>
   <dl className="fb-stats">
    <div><dt>每抽</dt><dd><strong>{count(price)}</strong> 羽币</dd></div>
    <div><dt>余额</dt><dd><strong>{count(balance)}</strong> 羽币</dd></div>
    <div><dt>已收集</dt><dd><strong>{ownedHere.length}</strong> / {shelf.length}</dd></div>
   </dl>
   <p className="fb-rule">抽到的都是你还没有的款；不想要的可以卖出，每款得 {count(frameSellPrice)} 羽币。</p>
   <button type="button" className="fb-draw" disabled={busy||complete||poor||!!run} aria-describedby="fb-draw-note" onClick={draw}>
    {complete?(boxes.length>1?`已集齐${box.name}`:'已集齐全部头像框'):poor?<>羽币不足 · 需要 {count(price)}</>:<><Coins size={18} aria-hidden="true"/>抽一次 · {count(price)} 羽币</>}
   </button>
   <p id="fb-draw-note" className={'fb-note'+(complete||poor?' fb-note-off':'')}>{note}</p>
  </div>
  <div className="fb-cabinet">
   <div className="fb-plaque" aria-hidden="true"><span>羽林宝阁 · 珍藏</span></div>
   <ul className="fb-shelf" aria-label={`${box.name} · ${shelf.length} 款`}>
    {shelf.map(f=>{const hidden=run?.path.at(-1)===f.id,has=!hidden&&ownedBase.includes(f.id),on=!hidden&&worn===f.id;return <li key={f.id} className={'fb-cell'+(has?' fb-owned':'')+lamp(f.id)}>
     <button type="button" ref={el=>{if(el)cells.current.set(f.id,el);else cells.current.delete(f.id)}} aria-label={`查看${f.name}${has?'（已拥有）':''}`} aria-haspopup="dialog" disabled={busy||!!run} onClick={()=>setPicked(f.id)}>
      <span className="fb-lamp" aria-hidden="true"/>
      {has&&<span className="fb-tag">已拥有</span>}
      <span className="fb-stage">{face(f.id,'fb-face',worn!==f.id)}</span>
      <span className="fb-name">{on&&<Check size={12} aria-label="佩戴中"/>}{f.name}</span>
     </button>
    </li>})}
    {Array.from({length:Math.max(blank3,blank4)},(_,i)=><li key={'blank'+i} className="fb-cell fb-blank" aria-hidden="true" data-c3={i<blank3?'':undefined} data-c4={i<blank4?'':undefined}><span className="fb-soon">虚位以待</span></li>)}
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
    <p className="fb-detail-state">{owned.includes(upOf.to)?(worn===upOf.to?'已拥有 · 佩戴中':'已拥有 · 收在储物戒'):owned.includes(detail.id)?`升级款不进盲盒 · 用${detail.name}花 ${count(upOf.price)} 羽币升级得到`:`升级款不进盲盒 · 抽到${detail.name}后可花 ${count(upOf.price)} 羽币升级`}</p>
    {upgradeButton}
   </>:owned.includes(detail.id)?<>
    <p className="fb-detail-state">{worn===detail.id?'已拥有 · 佩戴中':'已拥有 · 收在储物戒'}</p>
    <div className="fb-actions">
     <button type="button" className={worn===detail.id?'ghost fb-wear':'secondary fb-wear'} disabled={busy} onClick={()=>act(()=>wear(worn===detail.id?null:detail.id))}>{worn===detail.id?<><Check size={15} aria-hidden="true"/>佩戴中 · 卸下</>:'佩戴'}</button>
     <button type="button" className="ghost fb-sell" disabled={busy} aria-label={`卖出${detail.name} · ${count(frameSellPrice)} 羽币`} onClick={()=>act(()=>sell(detail.id))}>卖出 · {count(frameSellPrice)} 羽币</button>
    </div>
    {upgradeButton}
   </>:upgradedTo?<p className="fb-detail-state">已升级为「{upgradedTo.name}」· {worn===upgradedTo.id?'佩戴中':'收在储物戒'}</p>:<p className="fb-detail-state">尚未拥有 · 抽盲盒随机可得</p>}
  </DialogContent></Dialog>}
  {revealed&&<FrameDrawShow frame={revealed.id} player={me} owned={ownedBase.filter(id=>boxOf(id)===boxOf(revealed.id)).length} total={framesInBox(boxOf(revealed.id)).length} from={revealed.from} onClose={()=>setRevealed(null)}/>}
 </section>;
}
