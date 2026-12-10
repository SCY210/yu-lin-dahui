'use client';
import {useId} from 'react';
import {framePotionNames,framePrizeCoins,type FrameDrawOdd,type FrameDrawRecord,type FramePotion,type FramePrizeTier} from '../lib/domain/avatar-frame-catalog';
import {talismanCatalog,talismanName,type TalismanKind} from '../lib/domain/talisman-catalog';
import {talismanGlyph} from './talismans';
import './frame-prize-art.css';

/** 机缘匣里灵环以外的奖品：四种灵符、两种灵宠丹药、三档羽币和空空如也。展柜下层每样一格，开出时跑灯停在这一格，再全屏揭晓。 */
export type FramePrizeKey=`prize:${TalismanKind|FramePotion|'blue'|'green'|'white'|'none'}`;
export type FramePrizeItem={key:FramePrizeKey;tier:FramePrizeTier;name:string;talisman?:TalismanKind;potion?:FramePotion;coins?:number;weight:number};

/** The non-frame prizes of a box of this price, in the order of the odds table. */
export function framePrizeItems(odds:readonly FrameDrawOdd[],price:number):FramePrizeItem[]{
 return odds.flatMap((o):FramePrizeItem[]=>{
  if(o.tier==='gold')return [];
  if(o.tier==='none')return [{key:'prize:none',tier:'none',name:'空空如也',weight:o.weight}];
  if(o.tier==='purple')return [{key:`prize:${o.talisman as TalismanKind}`,tier:'purple',name:talismanName(o.talisman),talisman:o.talisman as TalismanKind,weight:o.weight}];
  if('potion' in o)return [{key:`prize:${o.potion}`,tier:o.tier,name:framePotionNames[o.potion],potion:o.potion,weight:o.weight}];
  const coins=framePrizeCoins(price,o.share);
  return [{key:`prize:${o.tier}`,tier:o.tier,name:`${coins} 羽币`,coins,weight:o.weight}];
 });
}
/** Which prize compartment a non-frame draw landed on. */
export function framePrizeKey(d:FrameDrawRecord):FramePrizeKey{return d.talisman?`prize:${d.talisman as TalismanKind}`:d.potion?`prize:${d.potion}`:`prize:${d.tier==='gold'?'none':d.tier as 'blue'|'green'|'white'|'none'}`}
export const talismanEffect=(id?:string)=>talismanCatalog.find(t=>t.id===id)?.effect;

/** 方孔铜钱叠成一摞：白档一枚、绿档两枚、蓝档三枚，顶上一枚带档位颜色的光点。 */
function CoinStack({tier}:{tier:FramePrizeTier}){
 const id=useId().replace(/:/g,''),n=tier==='blue'?3:tier==='green'?2:1,base=n===3?50:n===2?46:42;
 return <svg viewBox="0 0 64 64" focusable="false">
  <defs>
   <linearGradient id={id+'f'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff1b8"/><stop offset=".45" stopColor="#f3c552"/><stop offset="1" stopColor="#c58a22"/></linearGradient>
   <linearGradient id={id+'s'} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8a5512"/><stop offset=".5" stopColor="#d49a32"/><stop offset="1" stopColor="#7a4a10"/></linearGradient>
  </defs>
  <ellipse cx="32" cy={base+8} rx="24" ry="5" fill="#000" opacity=".22"/>
  {Array.from({length:n},(_,i)=>{const y=base-i*8,dx=i===1?-2:i===2?1.5:0;return <g key={i} transform={`translate(${dx} 0)`}>
   <path d={`M10 ${y}v5a22 9 0 0 0 44 0v-5`} fill={`url(#${id}s)`}/>
   <ellipse cx="32" cy={y} rx="22" ry="9" fill={`url(#${id}f)`} stroke="#9a6416" strokeWidth=".8"/>
   <ellipse cx="32" cy={y} rx="15.5" ry="6.2" fill="none" stroke="#b07a1e" strokeWidth="1.1" opacity=".75"/>
   <rect x="27.6" y={y-1.9} width="8.8" height="3.8" rx=".6" fill="#5b360b"/>
   <path d={`M23 ${y-3.4}q4-2.6 9-2.9`} stroke="#fffbe8" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity=".85"/>
  </g>})}
  <path className="fpa-glint" d={`M47 ${base-(n-1)*8-11}l1.6 3.6 3.6 1.6-3.6 1.6-1.6 3.6-1.6-3.6-3.6-1.6 3.6-1.6z`}/>
 </svg>;
}
/** 黄纸朱砂符，和符箓柜台同一个字（聚、钟、脉、替）。 */
function Talisman({kind}:{kind:TalismanKind}){
 const id=useId().replace(/:/g,'');
 return <svg viewBox="0 0 64 64" focusable="false">
  <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe995"/><stop offset="1" stopColor="#f1c13f"/></linearGradient></defs>
  <g transform="rotate(-6 32 34)">
   <rect x="17" y="5" width="30" height="54" rx="2.5" fill={`url(#${id})`} stroke="#b7862a" strokeWidth=".8"/>
   <rect x="19.6" y="7.6" width="24.8" height="48.8" rx="1.2" fill="none" stroke="#c0392b" strokeWidth="1.2"/>
   <path d="M26 13h12M26 50h12" stroke="#c0392b" strokeWidth="2" strokeLinecap="round"/>
   <path d="M32 16v4M32 44v3" stroke="#c0392b" strokeWidth="1" strokeLinecap="round" opacity=".7"/>
   <text x="32" y="38.5" textAnchor="middle" fontSize="17" fontWeight="800" fill="#b3261e" fontFamily="STKaiti,KaiTi,'Kaiti SC',serif">{talismanGlyph[kind]}</text>
  </g>
 </svg>;
}
/** 空空如也：敞口的空锦囊，口里飘出一缕轻烟。 */
function EmptyPouch(){
 const id=useId().replace(/:/g,'');
 return <svg viewBox="0 0 64 64" focusable="false">
  <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e2716a"/><stop offset="1" stopColor="#a8322c"/></linearGradient></defs>
  <ellipse cx="32" cy="58" rx="20" ry="3.6" fill="#000" opacity=".2"/>
  <path d="M20 25C13 34 11 52 32 57 53 52 51 34 44 25Z" fill={`url(#${id})`}/>
  <path d="M23 40q9 4 18 0" stroke="#f3c45a" strokeWidth="1" fill="none" opacity=".65"/>
  <path d="M21 30q11 4.5 22 0" stroke="#f3c45a" strokeWidth="2.6" strokeLinecap="round" fill="none"/>
  <circle cx="43.5" cy="31" r="2.2" fill="#f3c45a"/><path d="M43.5 33l-2 7M43.5 33l1.8 7" stroke="#f3c45a" strokeWidth="1.2" strokeLinecap="round"/>
  <ellipse cx="32" cy="25" rx="12.5" ry="4.6" fill="#4a1512" stroke="#f3c45a" strokeWidth="1.2"/>
  <text x="32" y="51" textAnchor="middle" fontSize="11" fontWeight="800" fill="#ffd98a" fontFamily="STKaiti,KaiTi,'Kaiti SC',serif">空</text>
  <g className="fpa-puff" fill="#e9e2d8"><circle cx="28" cy="16" r="3"/><circle cx="34.5" cy="11" r="3.8"/><circle cx="40" cy="16.5" r="2.4"/></g>
 </svg>;
}

/** 灵宠丹药：一颗圆丹，回春丹青绿、还魂丹朱红，各带一个字。 */
function Pill({kind}:{kind:FramePotion}){
 const id=useId().replace(/:/g,''),[hi,mid,lo]=kind==='heal'?['#e9ffe4','#6cc77a','#2f8a4a']:['#ffe6e0','#e4605a','#a3242a'];
 return <svg viewBox="0 0 64 64" focusable="false">
  <defs><radialGradient id={id} cx=".36" cy=".34" r=".75"><stop offset="0" stopColor={hi}/><stop offset=".55" stopColor={mid}/><stop offset="1" stopColor={lo}/></radialGradient></defs>
  <ellipse cx="32" cy="56" rx="16" ry="3.4" fill="#000" opacity=".2"/>
  <circle cx="32" cy="33" r="19" fill={`url(#${id})`} stroke={lo} strokeWidth="1"/>
  <ellipse cx="25" cy="25" rx="6" ry="3.6" fill="#fff" opacity=".55" transform="rotate(-30 25 25)"/>
  <text x="32" y="39.5" textAnchor="middle" fontSize="16" fontWeight="800" fill="#fffbe8" fontFamily="STKaiti,KaiTi,'Kaiti SC',serif">{kind==='heal'?'春':'魂'}</text>
  <path className="fpa-glint" d="M47 13l1.6 3.6 3.6 1.6-3.6 1.6-1.6 3.6-1.6-3.6-3.6-1.6 3.6-1.6z"/>
 </svg>;
}

/** One prize's picture, used in its compartment and, larger, in the full-screen reveal. */
export function FramePrizeArt({prize,className=''}:{prize:Pick<FramePrizeItem,'tier'|'talisman'|'potion'>;className?:string}){
 return <span className={'fpa fpa-'+prize.tier+(className?' '+className:'')} aria-hidden="true">
  {prize.talisman?<Talisman kind={prize.talisman}/>:prize.potion?<Pill kind={prize.potion}/>:prize.tier==='none'?<EmptyPouch/>:<CoinStack tier={prize.tier}/>}
 </span>;
}
