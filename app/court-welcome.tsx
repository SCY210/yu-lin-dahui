'use client';
import {useEffect,useState,type ReactNode} from 'react';
import Image from 'next/image';
import {ChevronRight,UsersRound} from 'lucide-react';
import {courtGreeting,courtScenes,type CourtScene} from '../lib/court-scenes';
// 样式由站点按访问范围加载，避免将未启用的主题随页面下发。

type Props = {
  scene:CourtScene;
  name:string;
  artwork:string;
  openProfile:()=>void;
  festive?:ReactNode;
};

export default function CourtWelcome({scene,name,artwork,openProfile,festive}:Props){
  const {label,heading}=courtScenes[scene];
  const [greeting,setGreeting]=useState('你好');
  useEffect(()=>{
    const refresh=()=>setGreeting(courtGreeting(Date.now()));
    refresh();
    window.addEventListener('focus',refresh);
    return ()=>window.removeEventListener('focus',refresh);
  },[]);

  return <section className="court-welcome" aria-label={label}>
    {/* 等站点确认当前主题后再请求这一幅，不为其他主题预载。 */}
    <Image unoptimized loading="eager" className="court-art" src={artwork} width={1672} height={941} alt="" decoding="async" fetchPriority="high"/>
    <div className="court-sky" aria-hidden="true"><i/><i/><i/></div>
    <div className="court-copy">
      <p className="court-greeting"><bdi title={name}>{name}</bdi>，{greeting}</p>
      <h1>{heading[0]}<br/>{heading[1]}</h1>
      <button type="button" className="court-friends" onClick={openProfile}>
        <UsersRound size={17} aria-hidden="true"/>球友圈<ChevronRight size={15} aria-hidden="true"/>
      </button>
    </div>
    {festive&&<div className="court-festival">{festive}</div>}
  </section>;
}
