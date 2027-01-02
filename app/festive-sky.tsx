'use client';
import {Sparkles} from 'lucide-react';
import {useEffect,useRef} from 'react';
import {useFestiveFx} from './festive-hooks';

/** The falling particles and fireworks of the festive seasons (docs/FESTIVALS.md), on one canvas over the page:
 * red plum petals (春节), gold and red confetti (元旦) or tiny osmanthus flowers (中秋), and, on the big days,
 * fireworks bursting across the top of the screen. Stops while the page is hidden; never runs with reduced motion or
 * when the device turned the effects off. */
export type SkyKind='petals'|'confetti'|'osmanthus'|'none';
type Bit={x:number;y:number;size:number;vy:number;sway:number;phase:number;spin:number;angle:number;color:string};
type Spark={x:number;y:number;vx:number;vy:number;life:number;max:number;color:string};
const palettes:Record<Exclude<SkyKind,'none'>,string[]>={
 petals:['#d8343a','#e8606a','#f3a0a8','#c42531','#f7c3c3'],
 confetti:['#f3c654','#ffe7a0','#d6342c','#f6efe0','#c9a24c','#2f5aa8'],
 osmanthus:['#f4b23e','#f8c654','#e89a2c','#ffd97a'],
};
const sparkColors=['#ffd36b','#ff8a4c','#ff5a5f','#fff1b8','#f7b267','#9fd8ff'];

export function FestiveSky({kind,fireworks=false,burstEvery=1600}:{kind:SkyKind;fireworks?:boolean;burstEvery?:number}){
 const [fx]=useFestiveFx();
 return fx&&(kind!=='none'||fireworks)?<SkyCanvas kind={kind} fireworks={fireworks} burstEvery={burstEvery}/>:null;
}

function SkyCanvas({kind,fireworks,burstEvery}:{kind:SkyKind;fireworks:boolean;burstEvery:number}){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const canvas=ref.current,ctx=canvas?.getContext('2d');
  if(!canvas||!ctx||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
  // 手机上每秒画 30 次就够顺。高刷新率的屏幕不限的话一秒要画 120 次，整屏清空重画很费电。
  const gap=window.matchMedia?.('(pointer: coarse)').matches?1000/30:0;
  let width=0,height=0,frame=0,timer:ReturnType<typeof setTimeout>|undefined,last=0,due=0,nextBurst=0;
  const bits:Bit[]=[],sparks:Spark[]=[],colors=kind==='none'?[]:palettes[kind];
  const bit=(top:boolean):Bit=>{
   const small=kind==='osmanthus';
   return {x:Math.random()*width,y:top?-12-Math.random()*40:Math.random()*height,size:small?1.6+Math.random()*1.4:kind==='confetti'?2.6+Math.random()*2.6:3+Math.random()*3.4,vy:(small?16:24)+Math.random()*24,sway:8+Math.random()*20,phase:Math.random()*Math.PI*2,spin:(Math.random()-.5)*(kind==='confetti'?6:2.4),angle:Math.random()*Math.PI*2,color:colors[Math.floor(Math.random()*colors.length)]};
  };
  const resize=()=>{
   const dpr=Math.min(2,window.devicePixelRatio||1);width=window.innerWidth;height=window.innerHeight;
   canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
   const count=kind==='none'?0:Math.round(Math.min(kind==='osmanthus'?60:46,Math.max(18,width*height/(kind==='osmanthus'?10000:14000))));
   while(bits.length<count)bits.push(bit(false));bits.length=count;
  };
  const burst=()=>{
   // On a phone the hero's text fills the left, so bursts stay to its right; wider screens use the whole width.
   const x=width<700?width*(.45+Math.random()*.47):width*(.12+Math.random()*.76),y=height*(.08+Math.random()*.26),color=sparkColors[Math.floor(Math.random()*sparkColors.length)],n=46;
   for(let i=0;i<n;i++){const a=i/n*Math.PI*2+Math.random()*.1,v=70+Math.random()*90;sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:0,max:1.1+Math.random()*.6,color:Math.random()<.25?'#fff4d0':color})}
  };
  const shape=(b:Bit)=>{
   ctx.beginPath();
   if(kind==='confetti'){ctx.rect(-b.size,-b.size*.45,b.size*2,b.size*.9);return}
   if(kind==='osmanthus'){for(let k=0;k<4;k++){const a=k*Math.PI/2;ctx.ellipse(Math.cos(a)*b.size*.55,Math.sin(a)*b.size*.55,b.size*.5,b.size*.34,a,0,Math.PI*2)}return}
   ctx.moveTo(0,-b.size);ctx.bezierCurveTo(b.size*.9,-b.size*.7,b.size*.8,b.size*.6,0,b.size);ctx.bezierCurveTo(-b.size*.8,b.size*.6,-b.size*.9,-b.size*.7,0,-b.size);
  };
  const next=(time:number)=>{
   if(!gap){frame=requestAnimationFrame(draw);return}
   due=due&&time-due<gap?due+gap:time+gap;
   timer=setTimeout(()=>{if(!document.hidden)frame=requestAnimationFrame(draw)},Math.max(0,due-time-8));
  };
  const draw=(time:number)=>{
   const dt=Math.min(.05,last?(time-last)/1000:0);last=time;ctx.clearRect(0,0,width,height);
   for(const b of bits){
    b.y+=b.vy*dt;b.phase+=dt*1.4;b.angle+=b.spin*dt;const x=b.x+Math.sin(b.phase)*b.sway;
    if(b.y>height+12)Object.assign(b,bit(true));
    ctx.save();ctx.translate(x,b.y);ctx.rotate(b.angle);ctx.scale(1,.55+.45*Math.abs(Math.sin(b.phase*1.7)));
    shape(b);ctx.fillStyle=b.color;ctx.globalAlpha=kind==='osmanthus'?.95:.85;ctx.fill();ctx.restore();
   }
   if(fireworks){
    if(time>nextBurst){burst();nextBurst=time+burstEvery*(.6+Math.random()*.8)}
    ctx.globalCompositeOperation='lighter';
    for(let i=sparks.length-1;i>=0;i--){
     const s=sparks[i];s.life+=dt;if(s.life>s.max){sparks.splice(i,1);continue}
     s.vx*=1-dt*1.6;s.vy=s.vy*(1-dt*1.6)+46*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;
     const fade=1-s.life/s.max;ctx.globalAlpha=fade;ctx.fillStyle=s.color;
     ctx.beginPath();ctx.arc(s.x,s.y,1.1+fade*1.4,0,Math.PI*2);ctx.fill();
    }
    ctx.globalCompositeOperation='source-over';
   }
   ctx.globalAlpha=1;
   next(time);
  };
  const stop=()=>{clearTimeout(timer);cancelAnimationFrame(frame)};
  const visible=()=>{stop();last=due=0;if(!document.hidden)frame=requestAnimationFrame(draw)};
  resize();visible();
  window.addEventListener('resize',resize);document.addEventListener('visibilitychange',visible);
  return ()=>{stop();window.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',visible)};
 },[kind,fireworks,burstEvery]);
 return <canvas ref={ref} className="festive-sky" aria-hidden="true"/>;
}

/** The hero's switch for the falling effects and fireworks, shared by every season. */
export function FestiveFxSwitch({className}:{className:string}){
 const [fx,setFx]=useFestiveFx();
 return <button type="button" className={className+(fx?' is-on':'')} aria-pressed={fx} aria-label={fx?'停下飘落和烟花':'打开飘落和烟花'} title={fx?'停下飘落和烟花':'打开飘落和烟花'} onClick={()=>setFx(!fx)}><Sparkles size={16} aria-hidden="true"/></button>;
}
