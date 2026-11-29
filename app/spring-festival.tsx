'use client';
import {useEffect,type CSSProperties} from 'react';
import {springFestivalAt,springFireworks} from '../lib/spring-festival';
import {useSeason} from './festive-hooks';
import {FestiveFxSwitch,FestiveSky} from './festive-sky';
import './spring-festival.css';

/** 新春 (docs/SPRING_FESTIVAL.md): from seven days before 春节 to 元宵节 red plum petals drift down, fireworks fly on 除夕,
 * 初一 and 元宵, a Chinese knot hangs from the logo, small lanterns line the bottom bar, every activity card carries a
 * red band with a gold 福 coin, and the home hero gets an ink plum branch, swinging lanterns and a 福. Decoration only:
 * nothing takes pointer events except the effects switch, and with reduced motion nothing moves. */
export function useSpringFestival(){return useSeason(springFestivalAt)}

/** Site-wide: the `cny` class the decorations hang on, and the petals and fireworks. */
export function SpringLayer(){
 const season=useSpringFestival();
 useEffect(()=>{
  const root=document.documentElement;
  root.classList.toggle('cny',!!season);
  if(season)root.dataset.cny=season.phase;else delete root.dataset.cny;
  return ()=>{root.classList.remove('cny');delete root.dataset.cny};
 },[season]);
 return season?<FestiveSky kind="petals" fireworks={springFireworks(season)} burstEvery={season.phase==='eve'?1100:1600}/>:null;
}

/** What hangs from the cord across the top of the hero, left to right: knots and small lanterns over the text, the
 * shuttlecock lantern, and the big palace lanterns with 福 on the right, each swinging a little out of step. `at` is
 * the position along the cord (0 to 1); the cord sags, so things hang from its curve. */
const hangings:{at:number;drop:number;kind:'lantern'|'lantern-shuttle'|'knot';size:number}[]=[
 {at:.05,drop:3,kind:'knot',size:14},{at:.2,drop:4,kind:'lantern',size:22},{at:.36,drop:5,kind:'knot',size:16},
 {at:.53,drop:6,kind:'lantern-shuttle',size:24},{at:.71,drop:9,kind:'lantern',size:40},{at:.89,drop:4,kind:'lantern',size:30},
];
const cordY=(at:number)=>6+21*4*at*(1-at);
/** The home hero during the Spring Festival: a red festive evening; a red cord across the top hung with lanterns and
 * knots; at the bottom right a branch of red plum rising round a paper-cut medallion with the year's zodiac animal,
 * its 干支 on a gold tag (both change every year by themselves); gold 祥云 along the foot; and the switch for the
 * petals and fireworks. */
export function SpringHero(){
 const season=useSpringFestival();
 if(!season)return null;
 return <div className="cny-hero">
  <span className="cny-cord" aria-hidden="true"/>
  {hangings.map((h,i)=><span key={i} className={'cny-hang'+(h.kind==='lantern'?' has-fu':'')} data-kind={h.kind} style={{left:(h.at*100)+'%',top:cordY(h.at)-1+'px','--drop':h.drop+'px','--size':h.size+'px','--i':i} as CSSProperties} aria-hidden="true"><i/></span>)}
  <span className="cny-clouds" aria-hidden="true"/>
  <span className="cny-plum" aria-hidden="true"/>
  <span className="cny-zodiac" role="img" aria-label={season.ganzhi+season.zodiac+'年'}><b>{season.zodiac}</b><small>{season.ganzhi}年</small></span>
  <FestiveFxSwitch className="cny-fx-switch"/>
 </div>;
}
