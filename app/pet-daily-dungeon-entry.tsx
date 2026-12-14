'use client';
import {useEffect,useRef,useState,type ComponentType} from 'react';

/** No rule engine, data reads or package downloads on regular 灵宠园 views. */
type Props={actor?:string;revision?:number};
export default function PetDailyDungeonEntry({actor,revision}:Props){
 const [open,setOpen]=useState(false),[Body,setBody]=useState<ComponentType<Props>|null>(null),[error,setError]=useState(false);
 const title=useRef<HTMLHeadingElement>(null),entry=useRef<HTMLButtonElement>(null),closeFocus=useRef(false);
 const load=()=>{setError(false);void import('./pet-daily-dungeon').then(x=>setBody(()=>x.default),()=>setError(true))};
 useEffect(()=>{if(open)title.current?.focus();else if(closeFocus.current){closeFocus.current=false;entry.current?.focus()}},[open]);
 return <div className="pet-dungeon-entry" style={{minWidth:0}}>
  {!open?<button type="button" className="secondary" ref={entry} onClick={()=>{setOpen(true);if(!Body)load()}}>暮羽异闻 · 限时副本</button>:
   <section aria-labelledby="pet-dungeon-title" className="card">
    <div style={{display:'flex',flexWrap:'wrap',gap:8,alignItems:'center',justifyContent:'space-between'}}>
     <h2 id="pet-dungeon-title" style={{margin:0}} ref={title} tabIndex={-1}>暮羽异闻</h2>
     <button type="button" className="secondary" onClick={()=>{closeFocus.current=true;setOpen(false)}}>收起副本</button>
    </div>
    {Body?<Body actor={actor} revision={revision}/>:error?<div role="alert">副本暂时加载失败。<button type="button" className="secondary" onClick={load}>重新加载副本</button></div>:<p role="status">正在加载副本…</p>}
   </section>}
 </div>;
}
