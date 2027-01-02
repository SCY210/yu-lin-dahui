'use client';
import {useEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react';
import {seasonPointsPolicy,type WinningStreaks} from '../lib/domain/season-points';
import {useVisibleAvatarMotion} from '../lib/client/visible-avatar-motion';
import {photoUrl} from '../lib/photo-url';
import {FramedAvatar} from './avatar-frame';
import {frameName,wornFrame} from '../lib/domain/avatar-frame-catalog';
import './avatar-fire.css';
type AvatarPlayer={name?:string;avatarId?:string;avatarFrame?:string;avatarFrames?:{id:string}[];winningStreak?:WinningStreaks;losingStreak?:WinningStreaks};
// 列表共用一个观察器。接近屏幕才提供受保护的照片地址，离开后仍保留已加载的头像。
// 不支持观察器的浏览器沿用原生延迟加载。档案、领奖台等明确优先的头像始终直接加载。
const waiting=new WeakMap<Element,()=>void>();
let portraits:IntersectionObserver|undefined;
function observePortrait(image:HTMLImageElement|null,ready:()=>void){
 if(!image||typeof IntersectionObserver==='undefined'){ready();return}
 portraits??=new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){
   const show=waiting.get(entry.target);if(!show)continue;
   waiting.delete(entry.target);portraits?.unobserve(entry.target);show();
  }
 },{rootMargin:'240px 0px'});
 waiting.set(image,ready);portraits.observe(image);
 return ()=>{if(waiting.get(image)===ready){waiting.delete(image);portraits?.unobserve(image)}};
}
export function AvatarImage({p,size='',eager=false}:{p?:AvatarPlayer;size?:string;eager?:boolean}){
 const [failedId,setFailedId]=useState<string|null>(null);
 const name=p?.name??'球友',avatarId=p?.avatarId;
 const image=useRef<HTMLImageElement>(null);
 const [readyId,setReadyId]=useState<string>();
 useEffect(()=>{
  if(!avatarId||eager||readyId===avatarId||failedId===avatarId)return;
  return observePortrait(image.current,()=>setReadyId(avatarId));
 },[avatarId,eager,readyId,failedId]);
 const custom=!!avatarId&&avatarId!==failedId&&(eager||readyId===avatarId);
 // eslint-disable-next-line @next/next/no-img-element -- Protected photos require the browser's session cookies on the same-origin URL.
 return <img ref={image} className={'avatar '+size} src={custom?photoUrl(avatarId!,'avatar'):'/default-avatar.svg'} alt={name+'的头像'} loading={eager?'eager':'lazy'} fetchPriority={eager?'high':'auto'} decoding="async" onError={custom?()=>setFailedId(avatarId!):undefined}/>;
}

/** A winning streak shows a different cultivation sign as it grows, each with its own word on the seal:
 * 灵气护体 (jade qi and auspicious clouds), 剑意凌空 (orbiting flying swords), 八卦天阵 (a bagua array with thunder). */
export const streakTiers=[
 {wins:seasonPointsPolicy.streak.start,name:'灵气护体',word:'连胜'},
 {wins:4,name:'剑意凌空',word:'连斩'},
 {wins:6,name:'八卦天阵',word:'连霸'},
] as const;
export function streakTier(wins:number){let tier=0;streakTiers.forEach((t,i)=>{if(wins>=t.wins)tier=i+1});return tier}

const r1=(n:number)=>Math.round(n*10)/10;
/** 会动的部件各占一层，由显卡直接挪动。画在同一张 svg 里的话，每一帧都要在主线程重画整个头像。
 * 每层都铺满头像外圈，坐标仍是 100×100，一个单位正好是 1%。 */
function Layer({on='',style,children}:{on?:string;style?:CSSProperties;children:ReactNode}){
 return <svg className={'af-layer'+(on&&' '+on)} viewBox="0 0 100 100" focusable="false" style={style}>{children}</svg>;
}
/** The frame follows the avatar: round in the classic theme, square in 水墨江湖 (CSS shows one of the two). */
function Frame({className}:{className:string}){
 return <><circle className={className+' af-round'} cx="50" cy="50" r="37.5"/><rect className={className+' af-square'} x="12.5" y="12.5" width="75" height="75" rx="3"/></>;
}
/** 沿边框流动的光。圆框整圈转动；方框用一长一短两道光沿四边走。 */
function Flow({tone}:{tone:'qi'|'gold'|'violet'}){
 const flow='af-flow af-flow-'+tone;
 return <><Layer on={flow+' af-round'}><circle cx="50" cy="50" r="37.5"/></Layer><Layer on={flow+' af-square af-beam'}><path d="M-7 0H7"/></Layer><Layer on={flow+' af-square af-beam af-beam-late'}><path d="M-3 0H3"/></Layer></>;
}
/** 如意云头: an auspicious cloud with a curl, drawn at the origin. */
const CLOUD='M0 6 C-1 2 2 -1 5 0 C6 -3 10 -4 12 -1 C15 -3 19 0 17 4 C20 5 19 9 16 9 L2 9 C-1 9 -2 7 0 6Z';
const CLOUD_CURL='M5.5 5.5 C5.5 3.2 9 3.2 9 5.4 C9 7 6.8 7 6.8 5.8';
/** A flying sword lying along the orbit at the top, point forward (clockwise). */
const SWORD_BLADE='M41 3.9 L58.5 3.9 L62 5 L58.5 6.1 L41 6.1Z';
/** 先天八卦 from 乾 to 坤; 1 is a solid line, 0 a broken one, inner line first. */
const TRIGRAMS=['111','011','101','001','110','010','100','000'];

function QiArt(){
 return <>
  <Layer on="af-breathe"><Frame className="af-qi-ring"/></Layer>
  <Flow tone="qi"/>
  <Layer on="af-cloud-a"><g className="af-cloud" transform="translate(3 5) scale(1.25)"><path d={CLOUD}/><path className="af-curl" d={CLOUD_CURL}/></g></Layer>
  <Layer on="af-cloud-b"><g className="af-cloud" transform="translate(97 84) scale(-1.15 1.15)"><path d={CLOUD}/><path className="af-curl" d={CLOUD_CURL}/></g></Layer>
  {[[24,20],[86,40],[16,70],[64,92]].map(([x,y],i)=><Layer key={i} on="af-mote" style={{'--af-delay':(i*0.6)+'s'} as CSSProperties}><circle cx={x} cy={y} r="1.5"/></Layer>)}
 </>;
}

function SwordArt(){
 return <>
  <Layer><Frame className="af-sword-frame-outer"/></Layer>
  <Flow tone="gold"/>
  <Layer><g transform="translate(50 50) scale(.93) translate(-50 -50)"><Frame className="af-sword-frame-inner"/></g></Layer>
  <Layer on="af-swords"><g className="af-sword-light">
   {[0,120,240].map(angle=><g key={angle} transform={'rotate('+angle+' 50 50)'}>
    <path className="af-sword-trail" d="M34 5 A45 45 0 0 0 16 12"/>
    <path className="af-sword-blade" d={SWORD_BLADE}/>
    <path className="af-sword-edge" d="M42 5 L59 5"/>
    <rect className="af-sword-guard" x="39" y="2.2" width="2" height="5.6" rx=".8"/>
    <rect className="af-sword-hilt" x="34.5" y="4.2" width="4.6" height="1.6" rx=".6"/>
    <circle className="af-sword-guard" cx="34" cy="5" r="1.3"/>
   </g>)}
  </g></Layer>
 </>;
}

/** The bagua array sits behind the avatar, so its disc never tints the face. The octagon stays upright and
 * centred; only the trigrams and the rune ring turn, so the array never looks lopsided mid-turn. */
function BaguaBack(){
 const octagon=Array.from({length:8},(_,i)=>{const a=(-90+22.5+i*45)*Math.PI/180;return r1(50+46*Math.cos(a))+','+r1(50+46*Math.sin(a))}).join(' ');
 return <>
  <Layer on="af-rune-ring"><circle className="af-runes" cx="50" cy="50" r="49.5" strokeDasharray=".6 2.4 2.6 2.4"/></Layer>
  <Layer><polygon className="af-octagon" points={octagon}/></Layer>
  <Layer on="af-bagua"><g className="af-trigrams">
   {TRIGRAMS.map((lines,i)=><g key={i} transform={'rotate('+(i*45)+' 50 50)'}>
    {[...lines].map((line,j)=>{const y=r1(12.2-j*2.1);return line==='1'?<rect key={j} className="af-yao" x="46.6" y={y} width="6.8" height="1.25" rx=".4"/>:<g key={j}><rect className="af-yao" x="46.6" y={y} width="2.9" height="1.25" rx=".4"/><rect className="af-yao" x="50.5" y={y} width="2.9" height="1.25" rx=".4"/></g>})}
   </g>)}
  </g></Layer>
 </>;
}
function BaguaArt(){
 return <>
  <Layer><Frame className="af-bagua-frame"/></Layer>
  <Flow tone="violet"/>
  {['M8 22 L14 27 L10 30 L17 36','M92 70 L85 74 L89 78 L81 84'].map((d,i)=><Layer key={i} on={'af-strike'+(i?' af-strike-late':'')}><path className="af-thunder" d={d}/></Layer>)}
 </>;
}

/** A losing streak brings weather instead, lightly teased and xianxia in spirit: 乌云罩顶 (a grey cloud and drizzle),
 * 风雨交加 (a dark storm cloud, driving rain and flashes) and 天劫加身 (a turning tribulation cloud whose lightning
 * strikes the avatar). The projection keeps only the format of the player's latest rated game, so the avatar shows
 * the live state and a broken run disappears; if both ever arrive, the winning streak is shown. */
export const losingTiers=[
 {losses:2,name:'乌云罩顶',seal:(n:number)=>n+'连败'},
 {losses:4,name:'风雨交加',seal:(n:number)=>n+'连跪'},
 {losses:6,name:'天劫加身',seal:(n:number)=>'渡劫·'+n},
] as const;
export function losingTier(losses:number){let tier=0;losingTiers.forEach((t,i)=>{if(losses>=t.losses)tier=i+1});return tier}
/** A rain cloud drawn above the avatar's top edge. */
const RAIN_CLOUD='M22 17 C17 17 15 12 19 9.5 C18 4.5 24 2 28 4.6 C30 -0.6 39 -1.4 42 3.4 C45 -1 54 -0.8 56 4 C60 0.6 68 2 68 7.4 C73 6.6 77 10.4 75 14 C78 16 76 19.4 72 19.4 L24 19.4 C22.6 19.4 22 18.4 22 17Z';
const BOLT='M52 18 L46 31 L51.5 31 L44 47 L57 27.5 L51 27.5 L56 18Z';
function StormArt({tier}:{tier:number}){
 const drops=tier===1?[30,42,56,68]:[26,34,42,50,58,66,74];
 return <>
  {tier===3&&<Layer on="al-vortex"><ellipse cx="49" cy="10" rx="31" ry="9" /><ellipse cx="49" cy="10" rx="20" ry="5.5"/></Layer>}
  <Layer on="al-drift"><g className="al-cloud"><path d={RAIN_CLOUD}/><path className="al-cloud-shade" d="M24 19.4 C30 15 40 18 46 15.5 C53 18.5 64 14.6 72 19.4Z"/></g></Layer>
  {tier>=2&&<Layer on="al-flash"><path className="al-cloud-flash" d={RAIN_CLOUD}/></Layer>}
  {drops.map((x,i)=><Layer key={x} on="al-rain" style={{'--al-delay':(i*0.17)+'s'} as CSSProperties}><line x1={x} y1="21" x2={x-(tier===1?0:3)} y2={tier===1?27:30}/></Layer>)}
  {tier===3&&<Layer on="al-hit"><path className="al-bolt" d={BOLT}/></Layer>}
 </>;
}

/** Every avatar shows the member's worn 灵环 (lib/domain/avatar-frames.ts). `frame` picks how: 'still' (the default)
 * draws it without animation, for lists, match cards and rosters where many avatars share the screen; true animates it,
 * for the large spots (my page, the profile, the podium); false leaves it off. A winning or losing streak sign shows
 * together with the frame: the framed avatar takes the photo's place inside the sign, so the sign's motif and seal stay
 * on top and the 八卦 array stays behind. */
export function Avatar({p,size='',eager=false,frame='still'}:{p?:AvatarPlayer;size?:string;eager?:boolean;frame?:boolean|'still'}){
 const streak=p?.winningStreak,wins=streak?Math.max(streak.singles,streak.doubles):0,onFire=wins>=seasonPointsPolicy.streak.start;
 const lost=p?.losingStreak,losses=lost?Math.max(lost.singles,lost.doubles):0,stormy=!onFire&&losses>=losingTiers[0].losses;
 const ref=useRef<HTMLSpanElement>(null),moving=useVisibleAvatarMotion(ref,onFire||stormy);
 const tier=streakTier(wins),info=streakTiers[tier-1],worn=frame?wornFrame(p):undefined,still=frame==='still';
 /** The face inside a streak sign: the photo, or the photo in its worn frame. */
 const face=(name:string)=>worn?<FramedAvatar frame={worn} size="af-framed" still={still}><AvatarImage p={{...p,name}} size="yf-avatar" eager={eager}/></FramedAvatar>:<AvatarImage p={{...p,name}} size="avatar-fire-image" eager={eager}/>;
 const label=onFire&&streak&&info?info.name+' · '+[streak.singles>=seasonPointsPolicy.streak.start?'单打 '+streak.singles+' 连胜':'',streak.doubles>=seasonPointsPolicy.streak.start?'双打 '+streak.doubles+' 连胜':''].filter(Boolean).join(' · '):'';
 if(stormy&&lost){
  const lossTier=losingTier(losses),loss=losingTiers[lossTier-1];
  const lossLabel=loss.name+' · '+[lost.singles>=losingTiers[0].losses?'单打 '+lost.singles+' 连败':'',lost.doubles>=losingTiers[0].losses?'双打 '+lost.doubles+' 连败':''].filter(Boolean).join(' · ');
  return <span ref={ref} className={'avatar avatar-fire-shell '+size} title={lossLabel} data-moving={moving?'true':'false'} data-mood="loss" data-tier={lossTier}>
   {face((p?.name??'球友')+' · '+lossLabel)}
   {lossTier===3&&<span className="al-strike" aria-hidden="true"/>}
   <span className="avatar-fire-art" aria-hidden="true"><StormArt tier={lossTier}/></span>
   <span className="avatar-fire-seal" aria-hidden="true"><span className="af-seal-word">{loss.seal(losses)}</span></span>
  </span>;
 }
 if(!onFire||!info)return worn?<FramedAvatar frame={worn} size={size} title={frameName(worn)} still={still}><AvatarImage p={p} size="yf-avatar" eager={eager}/></FramedAvatar>:<AvatarImage p={p} size={size} eager={eager}/>;
 const img=face((p?.name??'球友')+' · '+label);
 return <span ref={ref} className={'avatar avatar-fire-shell '+size} title={label} data-moving={moving?'true':'false'} data-tier={tier}>
  {tier===3&&<span className="avatar-fire-art avatar-fire-back" aria-hidden="true"><BaguaBack/></span>}
  {img}<span className="avatar-fire-art" aria-hidden="true">
   {tier===1?<QiArt/>:tier===2?<SwordArt/>:<BaguaArt/>}
  </span>
  {/* Own spans with fixed type so page rules for b or small (ranking rows, podium) never resize or recolour it. */}
  <span className="avatar-fire-seal" aria-hidden="true"><span className="af-seal-count">{wins}</span><span className="af-seal-word">{info.word}</span></span>
 </span>;
}
