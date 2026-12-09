'use client';
import {useRef,type PointerEvent} from 'react';
import {hm,type RangeSpec} from './form-fields';
import {rangeCuts,snapRange} from './signup-range-model';
import './booking-claims.css';
import './signup-range.css';

const hoursText=(h:number)=>(Number.isInteger(h)?h:h.toFixed(1))+' 小时';

/** 接龙时间条 (docs/court-signup.md), drawn like the claim dialog's bar (app/booking-claims.tsx ClaimRange): the chosen
 * time in large type, the whole court below it with the chosen part between two grips. Dragging anywhere moves the
 * nearest end to a stop one step apart from the court's start (two hours, one for the owner and admins) (the court's end is always a stop); a tap moves it there.
 * Full stretches are hatched; choosing one warns that the signup will wait. */
export default function SignupRange({spec,arrival,departure,label,onChange}:{spec:RangeSpec;arrival?:number|string|null;departure?:number|string|null;label:string;onChange:(arrival:number,departure:number)=>void}){
 const cuts=rangeCuts(spec),last=cuts.length-1,[a,z]=snapRange(spec,arrival,departure),start=cuts[a],end=cuts[z];
 const span=spec.end-spec.start,pct=(t:number)=>(t-spec.start)/span*100,full=spec.full??[];
 const clash=full.some(f=>f.start<end&&f.end>start);
 const setEdge=(edge:0|1,i:number)=>{const na=edge===0?Math.max(0,Math.min(i,z-1)):a,nz=edge===1?Math.min(last,Math.max(i,a+1)):z;if(na!==a||nz!==z)onChange(cuts[na],cuts[nz])};
 const track=useRef<HTMLDivElement>(null),drag=useRef<{edge:0|1;x:number;moved:boolean}|null>(null);
 const at=(x:number)=>{const r=track.current?.getBoundingClientRect();if(!r||!r.width)return a;const t=spec.start+(x-r.left)/r.width*span;return cuts.reduce((best,c,i)=>Math.abs(c-t)<Math.abs(cuts[best]-t)?i:best,0)};
 const nearest=(i:number):0|1=>i<=a?0:i>=z?1:i-a<=z-i?0:1;
 const down=(ev:PointerEvent<HTMLDivElement>)=>{drag.current={edge:nearest(at(ev.clientX)),x:ev.clientX,moved:false};ev.currentTarget.setPointerCapture?.(ev.pointerId)};
 const move=(ev:PointerEvent<HTMLDivElement>)=>{const d=drag.current;if(!d)return;if(!d.moved&&Math.abs(ev.clientX-d.x)<6)return;d.moved=true;ev.preventDefault();setEdge(d.edge,at(ev.clientX))};
 const up=(ev:PointerEvent<HTMLDivElement>)=>{const d=drag.current;drag.current=null;if(d&&!d.moved)setEdge(d.edge,at(ev.clientX))};
 return <div className="signup-range">
  <div className="claim-range-pick" aria-live="polite"><strong>{hm(start)}–{hm(end)}</strong><span>{hoursText((end-start)/3600000)}</span></div>
  <div ref={track} className={'claim-range-track'+(last>1?'':' is-fixed')} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={()=>{drag.current=null}}>
   <div className="claim-range-bar" aria-hidden="true">
    {full.map(f=><span key={f.start} className="claim-range-taken signup-range-full" style={{left:pct(f.start)+'%',width:(pct(f.end)-pct(f.start))+'%'}}><small>已满</small></span>)}
    <span className={'claim-range-chosen'+(clash?' is-waiting':'')} style={{left:pct(start)+'%',width:(pct(end)-pct(start))+'%'}}/>
   </div>
   {[start,end].map((t,k)=><span key={k} className="claim-range-grip" aria-hidden="true" style={{left:pct(t)+'%'}}/>)}
   {/* Keyboard and screen-reader control of both ends; pointer input goes to the bar. */}
   {([0,1] as const).map(edge=><input key={edge} type="range" className="claim-range-handle" min={0} max={last} step={1} value={edge?z:a} aria-label={label+(edge?' 结束':' 开始')} aria-valuetext={hm(cuts[edge?z:a])} onChange={ev=>setEdge(edge,Number(ev.target.value))}/>)}
  </div>
  <div className="claim-range-ticks" aria-hidden="true">{cuts.map(t=><span key={t} style={{left:pct(t)+'%'}}>{hm(t)}</span>)}</div>
  <p className={clash?'warning signup-range-note':'signup-range-note'}>{clash?'选中的时间里有已满的时段，接龙会进入候补；同球馆别的场地这段时间有空位时，会直接接到那片场地。':last>1?`左右拖动两端选择参加时间，每次调整 ${hoursText(spec.step/3600000)}。`:`本场不超过 ${hoursText(spec.step/3600000)}，整段参加。`}</p>
 </div>;
}
