'use client';
import {Snowflake} from 'lucide-react';
import {useEffect,useRef,type CSSProperties} from 'react';
import {christmasAt} from '../lib/christmas';
import {useFestiveFx,useSeason} from './festive-hooks';
import './christmas.css';

/** 圣诞季 (docs/CHRISTMAS.md): throughout December the app snows, the logo wears a Santa hat, the bottom bar hangs fairy
 * lights and the home hero gets a pine garland and a Christmas tree with presents under it. Decoration only:
 * nothing takes pointer events except the snow switch, and with reduced motion nothing moves. */
export function useChristmas(){return useSeason(christmasAt)}
/** Site-wide: the `xmas` class the decorations hang on, and the snow. */
export function ChristmasLayer(){
 const season=useChristmas(),[snow]=useFestiveFx();
 useEffect(()=>{
  const root=document.documentElement;
  root.classList.toggle('xmas',!!season);
  if(season)root.dataset.xmas=season.phase;else delete root.dataset.xmas;
  return ()=>{root.classList.remove('xmas');delete root.dataset.xmas};
 },[season]);
 return season&&snow?<SnowFall heavy={season.phase==='eve'||season.phase==='day'}/>:null;
}

type Flake={x:number;y:number;r:number;vy:number;sway:number;phase:number;spin:number;angle:number;crystal:boolean;alpha:number};
/** Falling snow on one canvas: soft dots and a few six-armed crystals, each with a faint grey edge so they show on
 * rice paper as well as on the ink hero. Stops while the page is hidden and never runs with reduced motion. */
function SnowFall({heavy}:{heavy:boolean}){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const canvas=ref.current,ctx=canvas?.getContext('2d');
  if(!canvas||!ctx||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
  const mobile=window.matchMedia?.('(pointer: coarse)').matches||navigator.maxTouchPoints>0;
  let width=0,height=0,frame=0,last=0,due=0;
  let timer:ReturnType<typeof setTimeout>|undefined;
  const flakes:Flake[]=[];
  const make=(top:boolean):Flake=>{const crystal=Math.random()<.16,r=crystal?3.4+Math.random()*3:1+Math.random()*2.4;return {x:Math.random()*width,y:top?-10-Math.random()*40:Math.random()*height,r,vy:(crystal?16:20)+r*7+Math.random()*12,sway:6+Math.random()*16,phase:Math.random()*Math.PI*2,spin:(Math.random()-.5)*.9,angle:Math.random()*Math.PI,crystal,alpha:.6+Math.random()*.4}};
  const resize=()=>{
   const dpr=Math.min(mobile?1:2,window.devicePixelRatio||1);width=window.innerWidth;height=window.innerHeight;
   canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
   const count=mobile
    ?Math.round(Math.min(heavy?40:26,Math.max(14,width*height/(heavy?11000:18000))))
    :Math.round(Math.min(heavy?150:95,Math.max(28,width*height/(heavy?5200:8200))));
   while(flakes.length<count)flakes.push(make(false));flakes.length=count;
  };
  const crystal=(f:Flake)=>{
   ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.angle);ctx.beginPath();
   for(let i=0;i<6;i++){ctx.rotate(Math.PI/3);ctx.moveTo(0,0);ctx.lineTo(0,-f.r);ctx.moveTo(0,-f.r*.55);ctx.lineTo(-f.r*.28,-f.r*.8);ctx.moveTo(0,-f.r*.55);ctx.lineTo(f.r*.28,-f.r*.8)}
   ctx.lineCap='round';ctx.strokeStyle='rgba(96,110,128,.35)';ctx.lineWidth=2.4;ctx.stroke();ctx.strokeStyle='rgba(255,255,255,'+f.alpha+')';ctx.lineWidth=1.1;ctx.stroke();ctx.restore();
  };
  const draw=(time:number)=>{
   frame=0;if(document.hidden)return;
   if(mobile&&time+1<due){frame=requestAnimationFrame(draw);return}
   const dt=Math.min(.1,last?(time-last)/1000:0);last=time;ctx.clearRect(0,0,width,height);
   for(const f of flakes){
    f.y+=f.vy*dt;f.phase+=dt*.9;f.angle+=f.spin*dt;const x=f.x+Math.sin(f.phase)*f.sway;
    if(f.y>height+12)Object.assign(f,make(true));
    if(f.crystal){crystal({...f,x});continue}
    ctx.beginPath();ctx.arc(x,f.y,f.r+.7,0,Math.PI*2);ctx.fillStyle='rgba(96,110,128,.22)';ctx.fill();
    ctx.beginPath();ctx.arc(x,f.y,f.r,0,Math.PI*2);ctx.fillStyle='rgba(255,255,255,'+f.alpha+')';ctx.fill();
   }
   if(mobile){
    due=due&&time-due<50?due+50:time+50;
    timer=setTimeout(()=>{if(!document.hidden)frame=requestAnimationFrame(draw)},Math.max(0,due-time-16));
   }else frame=requestAnimationFrame(draw);
  };
  const visible=()=>{clearTimeout(timer);cancelAnimationFrame(frame);last=due=0;if(!document.hidden)frame=requestAnimationFrame(draw)};
  resize();visible();
  window.addEventListener('resize',resize);document.addEventListener('visibilitychange',visible);
  return ()=>{clearTimeout(timer);cancelAnimationFrame(frame);window.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',visible)};
 },[heavy]);
 return <canvas ref={ref} className="xmas-snow" aria-hidden="true"/>;
}

/** One shuttlecock, cork up, as a garland ornament: cork, feather skirt with ribs and scalloped tips, and the red
 * thread ring. */
function Shuttle({cx,top,cork,topWidth,bottomWidth,bottom}:{cx:number;top:number;cork:number;topWidth:number;bottomWidth:number;bottom:number}){
 const feathers=Math.max(5,Math.round(bottomWidth/9)),skirtTop=top+cork,l=cx-topWidth/2,rt=cx+topWidth/2,bl=cx-bottomWidth/2,step=bottomWidth/feathers;
 const tips=Array.from({length:feathers},(_,i)=>`Q${(bl+step*(i+.5)).toFixed(1)} ${(bottom+step*.55).toFixed(1)} ${(bl+step*(i+1)).toFixed(1)} ${bottom}`).join(' ');
 const ringY=skirtTop+(bottom-skirtTop)*.36,ringHalf=(topWidth+(bottomWidth-topWidth)*.36)/2,ring={y:ringY,half:ringHalf};
 return <g>
  <path d={`M${l} ${skirtTop} L${bl} ${bottom} ${tips} L${rt} ${skirtTop} Z`} fill="#fbf8f0" stroke="#4b5246" strokeWidth=".9" strokeLinejoin="round"/>
  {Array.from({length:feathers-1},(_,i)=><path key={i} d={`M${(l+topWidth*(i+1)/feathers).toFixed(1)} ${skirtTop} L${(bl+step*(i+1)).toFixed(1)} ${bottom}`} stroke="#b9b6a6" strokeWidth=".7"/>)}
  <path d={`M${cx-ring.half} ${ring.y} Q${cx} ${ring.y+4} ${cx+ring.half} ${ring.y}`} fill="none" stroke="#b3261e" strokeWidth="2.2" strokeLinecap="round"/>
  <path d={`M${l} ${skirtTop} C${l} ${top-cork*.35} ${rt} ${top-cork*.35} ${rt} ${skirtTop} Z`} fill="#d8b46a" stroke="#7a5b2c" strokeWidth=".9"/>
  <path d={`M${l+1.5} ${skirtTop-1.4} H${rt-1.5}`} stroke="#b3261e" strokeWidth="1.4"/>
 </g>;
}

/** The tree on the home hero, drawn by scripts/build-christmas-tree.py: the brush-textured tree and presents
 * (public/festive/tree.svg) under a separate layer of twinkling lights (tree-lights.svg), so the textured part is
 * never repainted. Its animations stop with reduced motion. */
function ChristmasTree(){
 return <><span className="xmas-tree" aria-hidden="true"/><span className="xmas-tree xmas-tree-lights" aria-hidden="true"/></>;
}

/** Ornaments hanging from the garland: shuttlecocks and round baubles on gold threads, each swinging a little. */
const ornaments:{left:string;drop:number;kind:'shuttle'|'ball';color?:string}[]=[
 {left:'8%',drop:10,kind:'ball',color:'#b3261e'},{left:'23%',drop:20,kind:'shuttle'},{left:'39%',drop:6,kind:'ball',color:'#d5a645'},
 {left:'55%',drop:16,kind:'shuttle'},{left:'70%',drop:8,kind:'ball',color:'#2f6b45'},{left:'85%',drop:18,kind:'ball',color:'#b3261e'},
];
function Ornament({kind,color}:{kind:'shuttle'|'ball';color?:string}){
 if(kind==='shuttle')return <svg viewBox="0 0 24 30" className="xmas-ornament-art"><Shuttle cx={12} top={3} cork={5} topWidth={8} bottomWidth={20} bottom={24}/></svg>;
 return <svg viewBox="0 0 24 26" className="xmas-ornament-art"><rect x="9" y="1" width="6" height="4" rx="1" fill="#d6b45e" stroke="#8a6a26" strokeWidth=".6"/><circle cx="12" cy="15" r="9.5" fill={color} stroke="#00000030" strokeWidth=".8"/><path d="M4.5 13.5 Q12 17.5 19.5 13.5" stroke="#f3d37c" strokeWidth="1.3" fill="none"/><ellipse cx="8.6" cy="11" rx="2.4" ry="3.2" fill="#fff" opacity=".45"/></svg>;
}

/** The home hero in December: garland with ornaments and snow cap, the Christmas tree with presents under it, and the
 * switch for the snow. */
export function ChristmasHero(){
 const season=useChristmas(),[snow,setSnow]=useFestiveFx();
 if(!season)return null;
 return <div className="xmas-hero">
  <div className="xmas-garland" aria-hidden="true">
   {ornaments.map((o,i)=><span key={i} className="xmas-ornament" style={{left:o.left,'--drop':o.drop+'px','--i':i} as CSSProperties}><Ornament kind={o.kind} color={o.color}/></span>)}
  </div>
  <ChristmasTree/>
  <span className="xmas-snowbank" aria-hidden="true"/>
  <span className="xmas-mist" aria-hidden="true"/>
  <button type="button" className={'xmas-snow-switch'+(snow?' is-on':'')} aria-pressed={snow} aria-label={snow?'让雪停下':'下点雪'} title={snow?'让雪停下':'下点雪'} onClick={()=>setSnow(!snow)}><Snowflake size={16} aria-hidden="true"/></button>
 </div>;
}
