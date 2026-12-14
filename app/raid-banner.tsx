'use client';
import {Swords,X} from 'lucide-react';
import type {ClubData} from '../lib/contracts/club';
import {raidProject,type RaidGo} from '../lib/domain/pet-raid-rules';
import {hideRaid,useRaidHidden} from '../lib/client/raid-hidden';
import './raid-banner.css';

/** 白泽降临 strip at the top of the game area while the 首领战 is on (docs/PET_RAID.md), and for a day after 白泽 falls the
 * news of who came first. Tapping it opens the 首领战. The 气血 shown is worked out on the clock like the 首领战 card. */
type RaidView=ClubData['treasureShop']['pets']['battle']['raid'];
export default function RaidBanner({raid:view,name,onOpen}:{raid:RaidView|undefined;name:(id:string)=>string;onOpen:()=>void}){
 const r=view?.raid,hidden=useRaidHidden(r?.id);
 if(!r)return null;
 // as of when the data was made: the page refreshes it every few seconds while goes are on, every 15 otherwise
 const now=r.asOf;
 const lead=r.bosses.at(-1)?.name??'白泽';
 let text:string;
 if(r.on&&now<r.endAt){
  const b=r.bosses[r.stage],hp=raidProject(b.hp,b.max,r.live as RaidGo[],now).hp,ms=r.endAt-now,h=Math.floor(ms/3600000),m=Math.ceil(ms%3600000/60000);
  text=`${lead}降临昆仑！全宗门同心共斗首领，伤害排名领${lead}灵蛋 · 现在：${b.role} ${b.name} 剩 ${Math.max(1,Math.ceil(hp/b.max*100))}% · 还剩 ${h?`${h} 小时 ${m} 分`:`${m} 分钟`} · 点此参战`;
 }else if(r.wonAt&&now-r.wonAt<86400000&&!hidden){
  const top=r.prizes?.[0];
  text=`昆仑捷报：${lead}已被打倒！${top?`伤害第一 ${name(top.playerId)} 得${lead}灵蛋，`:''}共 ${r.players} 人参战 · 点此看排行榜`;
 }else return null;
 const strip=<button type="button" className="raid-banner" aria-label={text} onClick={onOpen}>
  <span className="raid-banner-seal" aria-hidden="true"><Swords size={15}/></span>
  <span className="raid-banner-window"><span className="raid-banner-track"><span>{text}</span><span aria-hidden="true">{text}</span></span></span>
 </button>;
 // 打完以后的捷报可以关掉（2026-12-13 群主），「斗法」里的首领战也一起隐藏
 if(r.on&&now<r.endAt)return strip;
 return <div className="raid-banner-row">{strip}<button type="button" className="raid-banner-hide" aria-label="隐藏这场首领战" title="隐藏这场首领战" onClick={()=>hideRaid(r.id)}><X size={15} aria-hidden="true"/></button></div>;
}
