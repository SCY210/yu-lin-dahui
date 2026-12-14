'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {PawPrint,X} from 'lucide-react';
import type {ClubData} from '../lib/contracts/club';
import {petHatchGames,petInfo} from '../lib/domain/pet-catalog';
import type {PetRun} from './pet-home';
import './desk-pet.css';

/** 桌宠 (docs/PETS.md): one of the player's pets, or an egg, wanders the screen in the game shop, not on court pages or 灵宠园, where the
 * big stage already shows it, and goes back to the bottom bar to doze. By default it is the carried pet; with several, the player picks one. The 3D drawing is public/lingchong/desk.html in a small iframe that ignores the pointer; this
 * component owns position and behaviour and sends the iframe what to do. Tap: it hops and says a line; hold: it is
 * stroked; drag: it is carried and dropped; the bubble offers 灵宠园 and 收起. Taps and strokes count as care, sent a few
 * at a time like on the stage, and the server caps them per day; an egg only rocks and talks. Whether it is shown and which
 * one it is are kept on this device only. */

export const deskPetKey='lc-desk-pet';
export const deskPetEvent='lc-desk-pet-change';
export function deskPetShown(){try{return localStorage.getItem(deskPetKey)!=='off'}catch{return true}}
export function setDeskPetShown(on:boolean){try{localStorage.setItem(deskPetKey,on?'on':'off')}catch{}dispatchEvent(new Event(deskPetEvent))}
export const deskPetPickKey='lc-desk-pet-pick';
export function deskPetPick(){try{return localStorage.getItem(deskPetPickKey)??''}catch{return ''}}
export function setDeskPetPick(id:string){try{localStorage.setItem(deskPetPickKey,id)}catch{}dispatchEvent(new Event(deskPetEvent))}
type DeskItem={id:string;kind:string;stage:string;carried?:boolean;inNest?:boolean;hatch?:number};
/** the picked pet if it is still in the ring, else the carried one, else the egg in the nest, else the first. */
export function deskPetOf<T extends DeskItem>(items:T[],pick:string){return items.find(p=>p.id===pick)??items.find(p=>p.carried)??items.find(p=>p.inNest)??items[0]}

const SIZE=100,SPEED=42,GRAVITY=2400,SLEEP_AFTER=60,TOP=56,DROP=28,SHAKE=900;
type Mode='idle'|'walk'|'held'|'fall'|'sleep';
type Press={id:number;x:number;y:number;t:number;moved:boolean;travel:number;lx:number;ly:number;hold?:ReturnType<typeof setTimeout>;stroke?:ReturnType<typeof setInterval>};

export default function DeskPet({data,page,onOpen,run}:{data:ClubData;page:string;onOpen:()=>void;run:PetRun}){
 const [shown,setShown]=useState(true),[pick,setPick]=useState(''),[failedSrc,setFailedSrc]=useState(''),[bubble,setBubble]=useState<string|null>(null);
 const pet=deskPetOf([...(data.treasureShop.pets?.items??[]),...(data.treasureShop.pets?.eggs??[])],pick),egg=pet?.stage==='egg';
 useEffect(()=>{const sync=()=>{setShown(deskPetShown());setPick(deskPetPick())};sync();addEventListener(deskPetEvent,sync);addEventListener('storage',sync);return()=>{removeEventListener(deskPetEvent,sync);removeEventListener('storage',sync)}},[]);
 const src=!pet?'':egg?`/lingchong/desk.html?kind=${pet.kind}&stage=egg&hatch=${Math.round(Math.min(1,(pet.hatch??0)/petHatchGames)*100)/100}`:`/lingchong/desk.html?kind=${pet.kind}&stage=${pet.stage}`;
 const failed=!!src&&failedSrc===src;
 const active=!!pet&&shown&&!failed&&page!=='pets';
 const frame=useRef<HTMLIFrameElement>(null),box=useRef<HTMLDivElement>(null),tip=useRef<HTMLDivElement>(null);
 const M=useRef({x:-1,y:0,vy:0,wx:0,wy:0,gx:0,gy:0,home:false,land:0,shaken:false,mode:'idle' as Mode,until:0,touched:0,ground:0,held:{dx:0,dy:0},pet:false});
 const placeRef=useRef<()=>void>(()=>undefined),resumeRef=useRef<()=>void>(()=>undefined);
 const P=useRef<Press|null>(null);
 const care=useRef<{tap:number;stroke:number;timer?:ReturnType<typeof setTimeout>;petId?:string;run:PetRun}>({tap:0,stroke:0,run});
 const send=useCallback((m:Record<string,unknown>)=>{frame.current?.contentWindow?.postMessage(m,location.origin)},[]);
 const sync=useCallback(()=>{const m=M.current;const w=m.mode==='walk';send({type:'desk:state',walk:w?Math.round(m.wx*100)/100:0,depth:w?Math.round(m.wy*100)/100:0,held:m.mode==='held'||m.mode==='fall',sleep:m.mode==='sleep',pet:m.pet,hidden:document.hidden})},[send]);
 const petId=egg?undefined:pet?.id;
 useEffect(()=>{care.current.petId=petId;care.current.run=run},[petId,run]);
 const flushCare=useCallback(()=>{const c=care.current;if(c.timer)clearTimeout(c.timer);c.timer=undefined;if(!c.petId||!(c.tap||c.stroke))return;
  const payload={petId:c.petId,...(c.tap?{tap:c.tap}:{}),...(c.stroke?{stroke:c.stroke}:{})};c.tap=0;c.stroke=0;void c.run('petCare',payload).catch(()=>undefined)},[]);
 const addCare=useCallback((k:'tap'|'stroke')=>{const c=care.current;if(!c.petId)return;c[k]++;if(!c.timer)c.timer=setTimeout(flushCare,4000)},[flushCare]);
 useEffect(()=>()=>flushCare(),[flushCare]);

 /* lines come back from the iframe, which knows the pet's own lines */
 useEffect(()=>{
  if(!active)return;
  const on=(e:MessageEvent)=>{
   if(e.origin!==location.origin||e.source!==frame.current?.contentWindow||!e.data||typeof e.data.type!=='string')return;
   if(e.data.type==='desk:ready')sync();
   else if(e.data.type==='desk:line'&&typeof e.data.text==='string')setBubble(e.data.text);
   else if(e.data.type==='desk:nowebgl'||e.data.type==='desk:error')setFailedSrc(src);
  };
  addEventListener('message',on);return()=>removeEventListener('message',on);
 },[active,sync,src]);
 useEffect(()=>{if(!bubble)return;const t=setTimeout(()=>setBubble(null),3600);return()=>clearTimeout(t)},[bubble]);

 // 放出或换宠时开始计时。切换普通页面仍可打招呼，但不唤醒或延长清醒时间。
 useEffect(()=>{if(active){const m=M.current;m.touched=performance.now()/1000;if(m.mode==='sleep'){m.mode='idle';m.until=m.touched+2;sync();resumeRef.current()}}},[active,pet?.id,sync]);
 useEffect(()=>{if(active&&M.current.mode!=='sleep')send({type:'desk:act',act:'hop'})},[page,active,send]);

 /* movement: wander anywhere on the screen between the top bar and the bottom bar, land a little lower after a drop,
  * and when left alone walk back to the bottom bar before dozing, so a sleeping pet never sits on a button for long */
 useEffect(()=>{
  if(!active)return;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0;
  let raf=0,last=performance.now()/1000,stopped=false;
  let timer:ReturnType<typeof setTimeout>|undefined;
  /* where the bottom bar is: measured twice a second rather than every frame, so the page is not asked for layout 60 times a second */
  let groundAt=-1;
  const groundY=()=>{const nav=document.querySelector('.bottom-nav');const top=nav?nav.getBoundingClientRect().top:innerHeight;return Math.min(innerHeight,top)-SIZE+6};
  const groundNow=(now:number)=>{if(now-groundAt>0.5){groundAt=now;m.ground=groundY()}return m.ground};
  const m=M.current;m.ground=groundY();if(m.x<0){m.x=Math.max(8,innerWidth-SIZE-24);m.y=m.ground}m.until=last+2;
  const walkTo=(x:number,y:number,home=false)=>{const dx=x-m.x,dy=y-m.y,d=Math.hypot(dx,dy);if(d<(home?0.5:20))return false;m.gx=x;m.gy=y;m.wx=dx/d;m.wy=dy/d;m.home=home;m.mode='walk';return true};
  let placedX=NaN,placedY=NaN;
  const place=()=>{const px=Math.round(m.x),py=Math.round(m.y);if(px===placedX&&py===placedY&&!tip.current)return;placedX=px;placedY=py;
   if(box.current)box.current.style.transform=`translate3d(${px}px,${py}px,0)`;
   /* the bubble sits above the pet, or below it when the pet is near the top */
   if(tip.current){const w=tip.current.offsetWidth,h=tip.current.offsetHeight,above=py-h-2;tip.current.style.transform=`translate3d(${Math.round(Math.max(6,Math.min(innerWidth-w-6,m.x+SIZE/2-w/2)))}px,${above<6?py+SIZE+2:above}px,0)`}};
  const resume=()=>{
   clearTimeout(timer);timer=undefined;
   if(!stopped&&!document.hidden&&!raf)raf=requestAnimationFrame(tick);
  };
  const tick=()=>{
   raf=0;if(stopped||document.hidden)return;
   const now=performance.now()/1000;
   if(touch&&now-last<0.031&&now>=last&&m.mode==='walk'){resume();return}
   const dt=Math.max(0,Math.min(0.05,now-last));last=now;
   groundNow(now);const maxX=innerWidth-SIZE-4,top=Math.min(TOP,m.ground);let changed=false;
   if(m.mode==='fall'){m.vy+=GRAVITY*dt;m.y+=m.vy*dt;if(m.y>=m.land){m.y=m.land;if(m.shaken){send({type:'desk:act',act:'dizzy'});send({type:'desk:say',about:'drop'})}else send({type:'desk:act',act:'hop'});m.vy=0;m.shaken=false;m.mode='idle';m.until=now+2.5;changed=true}}
   else if(m.mode!=='held'&&!P.current){
    if(m.y>m.ground)m.y+=(m.ground-m.y)*Math.min(1,dt*10); /* the bar moved up (keyboard, smaller window) */
    const remaining=SLEEP_AFTER-(now-m.touched);
    // 把返程算进这一分钟，不让随机散步或待机计时推迟入睡。
    if(remaining<=0){
     m.y=m.ground;
     if(m.mode!=='sleep'){m.mode='sleep';changed=true}
    }
    else if(remaining<=(m.ground-m.y)/SPEED+1 && !(m.mode==='walk'&&m.home)){
     if(walkTo(m.x,m.ground,true))changed=true;
     else if(m.mode==='walk'){m.mode='idle';changed=true}
    }
    else if(m.mode==='walk'){
     m.x+=m.wx*SPEED*dt;m.y+=m.wy*SPEED*dt;
     if((m.gx-m.x)*m.wx+(m.gy-m.y)*m.wy<=0||(!m.home&&(m.x<=4||m.x>=maxX))){if(m.home)m.y=m.ground;m.mode='idle';m.until=now+(m.home?0:3+Math.random()*5);changed=true}
    }
    else if(m.mode==='idle'&&now>m.until){
     if(!reduce&&Math.random()<0.7){
      /* mostly somewhere on the screen, sometimes along the bottom bar */
      const x=8+Math.random()*(maxX-8),y=Math.random()<0.35?m.ground:top+Math.random()*(m.ground-top);
      if(walkTo(x,y))changed=true;else m.until=now+2;
     }
     else{m.until=now+4+Math.random()*4;send({type:'desk:act',act:Math.random()<0.5?'flap':'hop'})}
    }
   }
   m.x=Math.max(4,Math.min(maxX,m.x));if(m.mode!=='held'&&m.mode!=='fall')m.y=Math.max(top,Math.min(m.ground,m.y));
   if(changed)sync();
   place();
   // 睡着后不再逐帧测量底栏或移动容器。拖动直接由指针事件定位。
   if(m.mode==='sleep'||m.mode==='held')return;
   if(touch&&m.mode==='idle'&&!P.current)timer=setTimeout(resume,180);
   else resume();
  };
  place();placeRef.current=place;resumeRef.current=resume;
  const resize=()=>{groundAt=-1;resume()};
  const vis=()=>{
   sync();clearTimeout(timer);cancelAnimationFrame(raf);raf=0;
   if(!document.hidden){last=performance.now()/1000;resize()}
  };
  document.addEventListener('visibilitychange',vis);addEventListener('resize',resize);resume();
  return()=>{stopped=true;clearTimeout(timer);cancelAnimationFrame(raf);resumeRef.current=()=>undefined;
   document.removeEventListener('visibilitychange',vis);removeEventListener('resize',resize)};
 },[active,send,sync]);

 /* pointer: tap, hold to stroke, drag to carry */
 const wake=()=>{const m=M.current;m.touched=performance.now()/1000;if(m.mode==='sleep'){m.mode='idle';m.until=m.touched+3;resumeRef.current();send({type:'desk:act',act:'wake'});send({type:'desk:say',about:'wake'});sync();return true}return false};
 const down=(e:React.PointerEvent)=>{
  if(P.current)return;try{e.currentTarget.setPointerCapture(e.pointerId)}catch{/* a pointer the browser no longer tracks */}
  const p={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now(),moved:false,travel:0,lx:e.clientX,ly:e.clientY} as Press;P.current=p;
  p.hold=setTimeout(()=>{if(P.current!==p||p.moved)return;wake();M.current.pet=true;sync();addCare('stroke');p.stroke=setInterval(()=>addCare('stroke'),700)},420);
 };
 const move=(e:React.PointerEvent)=>{
  const p=P.current;if(!p||p.id!==e.pointerId)return;const m=M.current;
  if(!p.moved&&Math.hypot(e.clientX-p.x,e.clientY-p.y)>8&&!m.pet){p.moved=true;clearTimeout(p.hold);wake();m.mode='held';m.held={dx:e.clientX-m.x,dy:e.clientY-m.y};setBubble(null);sync()}
  p.travel+=Math.hypot(e.clientX-p.lx,e.clientY-p.ly);p.lx=e.clientX;p.ly=e.clientY;
  if(m.mode==='held'){m.x=Math.max(4,Math.min(innerWidth-SIZE-4,e.clientX-m.held.dx));m.y=Math.max(0,Math.min(m.ground,e.clientY-m.held.dy));placeRef.current()}
 };
 const up=(e:React.PointerEvent)=>{
  const p=P.current;if(!p||p.id!==e.pointerId)return;P.current=null;clearTimeout(p.hold);if(p.stroke)clearInterval(p.stroke);
  const m=M.current;m.touched=performance.now()/1000;
  if(m.pet){m.pet=false;sync();send({type:'desk:say',about:'pet'});return}
  /* let go: it drops a little and lands; swung around a lot, it lands dizzy */
  if(m.mode==='held'){m.land=Math.max(Math.min(TOP,m.ground),Math.min(m.ground,m.y+DROP));m.shaken=p.travel>SHAKE;m.mode=m.y<m.land-2?'fall':'idle';m.vy=0;m.until=m.touched+2;sync();resumeRef.current();return}
  if(e.type==='pointercancel')return;
  if(wake())return;
  m.mode='idle';m.until=m.touched+3;sync();
  send({type:'desk:act',act:Math.random()<0.25?'spin':'hop'});send({type:'desk:say',about:'head'});addCare('tap');
 };
 const hide=()=>{setBubble(null);setDeskPetShown(false)};

 if(!pet||failed||page==='pets')return null;
 const name=pet.name||(egg?`${petInfo(pet.kind)?.name??''}灵蛋`:petInfo(pet.kind)?.name)||'灵宠';
 if(!shown)return <button type="button" className="desk-pet-tab" onClick={()=>setDeskPetShown(true)} aria-label={`放出桌宠${name}`} title={`放出${name}`}><PawPrint size={18} aria-hidden="true"/></button>;
 return <>
  <div ref={box} className="desk-pet" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} role="button" tabIndex={0} aria-label={`桌宠${name}：点一下打招呼，按住抚摸，拖动带它走`}
   onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();wake();send({type:'desk:act',act:'hop'});send({type:'desk:say',about:'head'});addCare('tap')}}}>
   <iframe key={src} ref={frame} src={src} title={`桌宠${name}`} tabIndex={-1} aria-hidden="true"/>
  </div>
  {bubble&&<div ref={tip} className="desk-pet-bubble" role="status"><span>{bubble}</span><button type="button" onClick={()=>{setBubble(null);onOpen()}}>灵宠园</button><button type="button" className="desk-pet-close" onClick={hide} aria-label="收起桌宠"><X size={14} aria-hidden="true"/></button></div>}
 </>;
}
