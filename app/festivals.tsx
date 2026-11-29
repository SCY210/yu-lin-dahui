'use client';
import {useEffect,type CSSProperties} from 'react';
import {dragonBoatAt,midAutumnAt,newYearAt,type FestivalDay} from '../lib/festivals';
import {useSeason} from './festive-hooks';
import {FestiveFxSwitch,FestiveSky} from './festive-sky';
import './festivals.css';

/** 元旦、端午、中秋 (docs/FESTIVALS.md). Like Christmas and the Spring Festival, each season puts a class on <html> that
 * its decorations hang on (logo, bottom bar, activity cards, taps), draws its sky and dresses the home hero.
 * Decoration only: nothing takes pointer events except the effects switch, and with reduced motion nothing moves. */
function useHtmlClass(name:string,season:FestivalDay|null){
 useEffect(()=>{
  const root=document.documentElement;
  root.classList.toggle(name,!!season);
  if(season)root.dataset[name]=String(season.offset);else delete root.dataset[name];
  return ()=>{root.classList.remove(name);delete root.dataset[name]};
 },[name,season]);
}

/** Site-wide layers of the three seasons. */
export function FestivalLayers(){
 const ny=useSeason(newYearAt),dw=useSeason(dragonBoatAt),zq=useSeason(midAutumnAt);
 useHtmlClass('ny',ny);useHtmlClass('dw',dw);useHtmlClass('zq',zq);
 if(ny)return <FestiveSky kind="confetti" fireworks burstEvery={ny.offset===0?1400:2600}/>;
 if(zq)return <FestiveSky kind="osmanthus"/>;
 return null;
}

/** The home hero of whichever of the three seasons is on. */
export function FestivalHeroes(){
 const ny=useSeason(newYearAt),dw=useSeason(dragonBoatAt),zq=useSeason(midAutumnAt);
 if(ny)return <NewYearHero year={ny.year}/>;
 if(dw)return <DragonBoatHero/>;
 if(zq)return <MidAutumnHero/>;
 return null;
}

/** 元旦: gold bunting along the top with gold streamers curling down from it and gold stars swinging under it, sky
 * lanterns rising slowly over the mountains with the year's wishes, and the new year in large gold figures on a halo
 * of light, a gold shuttlecock standing in for its 0, under the fireworks. */
function NewYearHero({year}:{year:number}){
 const digits=String(year).split(''),zero=digits.indexOf('0');
 return <div className="fest-hero ny-hero">
  {[{right:'8%',size:30,delay:0},{right:'30%',size:22,delay:-6},{right:'18%',size:16,delay:-11},{right:'42%',size:14,delay:-3}].map((l,i)=><span key={'l'+i} className="ny-sky-lantern" style={{right:l.right,'--size':l.size+'px','--delay':l.delay+'s'} as CSSProperties} aria-hidden="true"/>)}
  <span className="ny-bunting" aria-hidden="true"/>
  {['6%','27%','49%','71%','93%'].map((left,i)=><span key={'s'+i} className="ny-streamer" style={{left,'--i':i} as CSSProperties} aria-hidden="true"/>)}
  {[{right:'34px',drop:18},{right:'96px',drop:34},{right:'150px',drop:12}].map((s,i)=><span key={i} className="ny-star" style={{right:s.right,'--drop':s.drop+'px','--i':i} as CSSProperties} aria-hidden="true"/>)}
  <span className="ny-glow" aria-hidden="true"/>
  <span className="ny-year" role="img" aria-label={year+'年'}>{digits.map((d,i)=>i===zero?<i key={i} className="ny-zero"/>:<b key={i}>{d}</b>)}</span>
  <FestiveFxSwitch className="fest-fx-switch"/>
 </div>;
}

/** 端午: a dragon boat rowed with badminton rackets riding ink waves along the foot, and mugwort and two embroidered
 * sachets hanging from the top. */
function DragonBoatHero(){
 return <div className="fest-hero dw-hero">
  <span className="dw-cord" aria-hidden="true"/>
  {dragonBoatHangings.map((h,i)=><span key={i} className="fest-hang dw-hang" style={{left:(h.at*100)+'%',top:cordY(h.at)-1+'px','--drop':h.drop+'px','--size':h.size+'px','--i':i} as CSSProperties} aria-hidden="true"><i className={'dw-'+h.art}/></span>)}
  <span className="dw-waves dw-waves-back" aria-hidden="true"/>
  <span className="dw-boat dw-boat-far" aria-hidden="true"/>
  <span className="dw-boat" aria-hidden="true"/>
  <span className="dw-waves" aria-hidden="true"/>
 </div>;
}
/** What hangs from the five-colour cord across the top of the 端午 hero, left to right; `at` is the position along the
 * sagging cord (0 to 1). Small things over the text on the left, the mugwort and big sachets on the right. */
const dragonBoatHangings:{at:number;drop:number;art:'aicao'|'sachet-red'|'sachet-green'|'zongzi';size:number}[]=[
 {at:.06,drop:3,art:'zongzi',size:18},{at:.21,drop:4,art:'sachet-green',size:16},{at:.37,drop:4,art:'zongzi',size:16},
 {at:.54,drop:5,art:'sachet-red',size:18},{at:.72,drop:6,art:'aicao',size:34},{at:.9,drop:4,art:'sachet-red',size:24},
];
const cordY=(at:number)=>6+21*4*at*(1-at);

/** 中秋: a gold cord across the top hung with warm round lanterns on the left, a full moon on the right with the jade
 * rabbit holding a racket and clouds drifting across it, an osmanthus branch reaching in under the moon and two
 * mooncakes at the foot, under falling osmanthus flowers. */
function MidAutumnHero(){
 return <div className="fest-hero zq-hero">
  <span className="zq-cord" aria-hidden="true"/>
  {midAutumnHangings.map((h,i)=><span key={i} className="fest-hang dw-hang" style={{left:(h.at*100)+'%',top:cordY(h.at)-1+'px','--drop':h.drop+'px','--size':h.size+'px','--i':i} as CSSProperties} aria-hidden="true"><i className="zq-lantern"/></span>)}
  <span className="zq-moon" aria-hidden="true"/>
  <span className="zq-cloud zq-cloud-a" aria-hidden="true"/>
  <span className="zq-cloud zq-cloud-b" aria-hidden="true"/>
  <span className="zq-osmanthus" aria-hidden="true"/>
  <span className="zq-mooncakes" aria-hidden="true"><i/><i/></span>
  <FestiveFxSwitch className="fest-fx-switch"/>
 </div>;
}
/** Round lanterns on the 中秋 cord, only left of the moon. */
const midAutumnHangings:{at:number;drop:number;size:number}[]=[
 {at:.07,drop:3,size:16},{at:.22,drop:6,size:22},{at:.38,drop:4,size:18},{at:.54,drop:8,size:24},
];
