'use client';
import {useEffect,useState,type ComponentType} from 'react';

/** 仅在真正选中暮羽时加载；失败可原地重试，不离开副本。 */
type Props={actor?:string;revision?:number};
export default function PetDailyDungeonEntry({actor,revision}:Props){
 const [Body,setBody]=useState<ComponentType<Props>|null>(null),[error,setError]=useState(false);
 const [attempt,retry]=useState(0);
 useEffect(()=>{void import('./pet-daily-dungeon').then(x=>setBody(()=>x.default),()=>setError(true))},[attempt]);
 return Body?<Body actor={actor} revision={revision}/>:error?<div role="alert">副本暂时加载失败。<button type="button" className="secondary" onClick={()=>{setError(false);retry(n=>n+1)}}>重新加载副本</button></div>:<p role="status">正在加载副本…</p>;
}
