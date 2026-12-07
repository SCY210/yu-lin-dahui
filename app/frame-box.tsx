'use client';
import {useEffect,useRef,useState} from 'react';
import {Check,Coins,Sparkles} from 'lucide-react';
import type {ClubData} from '../lib/contracts/club';
import type {CardContext} from './match-card';
import {AvatarImage} from './avatar';
import {FramedAvatar} from './avatar-frame';
import {avatarFrames,isAvatarFrame,wornFrame,type AvatarFrameId} from '../lib/domain/avatar-frame-catalog';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import './frame-box.css';

const count=(n:number)=>new Intl.NumberFormat('zh-CN').format(n);

/** 头像框盲盒 in 羽林宝阁: every frame is on show, wearing the member's own avatar. A draw gives one frame they do not
 * own yet (lib/domain/avatar-frames.ts); when it lands, the new frame is revealed and already worn. */
export default function FrameBox({data,open,busy=false}:{data:ClubData;open:CardContext['open'];busy?:boolean}){
 const me=data.players.find(p=>p.id===data.me.playerId),price=data.treasureShop.frameBox?.price??250,balance=data.treasureShop.balance;
 const owned=(me?.avatarFrames??[]).map(f=>f.id).filter(isAvatarFrame),worn=wornFrame(me),complete=owned.length>=avatarFrames.length;
 const [revealed,setRevealed]=useState<AvatarFrameId|null>(null),known=useRef<Set<string>|null>(null),key=owned.join(',');
 useEffect(()=>{
  const now=new Set(owned);
  if(known.current){const fresh=owned.find(id=>!known.current!.has(id));if(fresh)setRevealed(fresh)}
  known.current=now;
 // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for the owned list.
 },[key]);
 const face=(id:AvatarFrameId,size:string)=><FramedAvatar frame={id} size={size}><AvatarImage p={me} size="yf-avatar"/></FramedAvatar>;
 const draw=()=>open('抽头像框盲盒','frameDraw',{expectedPrice:price},[],v=>({expectedPrice:v.expectedPrice}),`花 ${count(price)} 羽币抽一次，随机得到一款你还没有的头像框，抽到后自动佩戴。当前余额 ${count(balance)} 羽币，抽完剩余 ${count(balance-price)} 羽币。`);
 const wear=(id:AvatarFrameId|null)=>open(id?'佩戴头像框':'卸下头像框','frameEquip',{frameId:id},[],v=>({frameId:v.frameId??null}),id?`换上「${avatarFrames.find(f=>f.id===id)?.name}」，你的主页、球友档案和排行榜领奖台都会显示它。`:'卸下后头像恢复原样，已抽到的头像框仍然保留，随时可以再戴上。');
 const reveal=revealed?avatarFrames.find(f=>f.id===revealed):undefined;
 return <section className="fb" aria-labelledby="fb-title">
  <div className="fb-hero">
   <div className="fb-hero-text">
    <h2 id="fb-title"><Sparkles size={20} aria-hidden="true"/>头像框盲盒</h2>
    <p>每次随机抽到一款你还没有的动态头像框，{avatarFrames.length} 次必定集齐。抽到后自动佩戴，显示在你的主页、球友档案和排行榜领奖台上。</p>
    <p className="fb-progress">已收集 <strong>{owned.length}</strong> / {avatarFrames.length}</p>
   </div>
   <button type="button" className="primary fb-draw" disabled={busy||complete||balance<price} onClick={draw}>
    {complete?'已集齐全部头像框':balance<price?<>羽币不足 · 需要 {count(price)}</>:<><Coins size={16} aria-hidden="true"/>抽一次 · {count(price)} 羽币</>}
   </button>
  </div>
  <div className="fb-grid">
   {avatarFrames.map(f=>{const has=owned.includes(f.id),on=worn===f.id;return <article key={f.id} className={'fb-card'+(has?' fb-owned':'')+(on?' fb-worn':'')}>
    <div className="fb-stage">{face(f.id,'fb-face')}</div>
    <strong>{f.name}</strong>
    <p>{f.note}</p>
    {has?<button type="button" className={on?'ghost fb-wear':'secondary fb-wear'} disabled={busy} onClick={()=>wear(on?null:f.id)}>{on?<><Check size={15} aria-hidden="true"/>佩戴中 · 卸下</>:'佩戴'}</button>:<span className="fb-locked">盲盒可得</span>}
   </article>})}
  </div>
  {reveal&&<Dialog open onOpenChange={next=>{if(!next)setRevealed(null)}}><DialogContent className="app-dialog fb-reveal">
   <DialogHeader><DialogTitle>恭喜获得「{reveal.name}」</DialogTitle><DialogDescription>{reveal.note} 已为你戴上。</DialogDescription></DialogHeader>
   <div className="fb-reveal-stage"><span className="fb-burst" aria-hidden="true"/>{face(reveal.id,'fb-reveal-face')}</div>
   <p className="fb-reveal-count">已收集 {owned.length} / {avatarFrames.length}</p>
   <button type="button" className="primary" onClick={()=>setRevealed(null)}>收下</button>
  </DialogContent></Dialog>}
 </section>;
}
