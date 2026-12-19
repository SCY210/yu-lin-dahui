'use client';
import {useEffect,useRef,useState} from 'react';
import {Swords,X} from 'lucide-react';
import type {ClubData} from '../lib/contracts/club';
import {raidProject,type RaidGo} from '../lib/domain/pet-raid-rules';
import {headsOf} from '../lib/domain/pet-raid-events';
import {coopAt} from '../lib/domain/pet-raid-xmas';
import {hideRaid,useRaidHidden} from '../lib/client/raid-hidden';
import './raid-banner.css';

/** 白泽降临 strip at the top of the game area while the 首领战 is on (docs/PET_RAID.md), and for a day after 白泽 falls the
 * news of who came first. Tapping it opens the 首领战. The 气血 shown is worked out on the clock like the 首领战 card. */
type RaidView=ClubData['treasureShop']['pets']['battle']['raid'];
type Raid=NonNullable<NonNullable<RaidView>['raid']>;
const span=(ms:number)=>{const m=Math.max(1,Math.ceil(ms/60000)),d=Math.floor(m/1440),h=Math.floor(m%1440/60),mm=m%60;return d?`${d} 天 ${h} 小时`:h?`${h} 小时 ${mm} 分`:`${mm} 分钟`};
/** 九婴活动的横幅按秒走（羿弓开弦的倒计时）：从数据生成的时刻起按本机时钟推；昆仑照旧用数据生成的时刻 */
function useTick(asOf:number,on:boolean){
 const skew=useRef(0),[now,setNow]=useState(asOf);
 useEffect(()=>{skew.current=asOf-Date.now()},[asOf]);
 useEffect(()=>{if(!on)return;const t=setInterval(()=>setNow(Date.now()+skew.current),15000);return()=>clearInterval(t)},[on]);
 return Math.max(now,asOf);
}
export default function RaidBanner({raid:view,name,onOpen}:{raid:RaidView|undefined;name:(id:string)=>string;onOpen:()=>void}){
 const r=view?.raid,hidden=useRaidHidden(r?.id),tick=useTick(r?.asOf??0,!!(r?.jiuying||r?.xmas)&&!!r.on);
 if(!r)return null;
 // as of when the data was made: the page refreshes it every few seconds while goes are on, every 15 otherwise
 const now=r.jiuying||r.xmas?tick:r.asOf;
 let text:string,bow=false;
 if(r.xmas){
  const x=xmasText(r,now,name);if(!x||x.over&&hidden)return null;
  text=x.text;bow=x.bow;
 }else if(r.jiuying){
  const j=jiuyingText(r,now,name);if(!j||j.over&&hidden)return null;
  text=j.text;bow=j.bow;
 }else{
 const lead=r.bosses.at(-1)?.name??'白泽';
 if(r.on&&now<r.endAt){
  const b=r.bosses[r.stage],hp=raidProject(b.hp,b.max,r.live.filter(g=>g.stage===r.stage) as RaidGo[],now).hp,ms=r.endAt-now,h=Math.floor(ms/3600000),m=Math.ceil(ms%3600000/60000);
  text=`${lead}降临昆仑！全宗门同心共斗首领，伤害排名领${lead}灵蛋 · 现在：${b.role} ${b.name} 剩 ${Math.max(1,Math.ceil(hp/b.max*100))}% · 还剩 ${h?`${h} 小时 ${m} 分`:`${m} 分钟`} · 点此参战`;
 }else if(r.wonAt&&now-r.wonAt<86400000&&!hidden){
  const top=r.prizes?.[0];
  text=`昆仑捷报：${lead}已被打倒！${top?`伤害第一 ${name(top.playerId)} 得${lead}灵蛋，`:''}共 ${r.players} 人参战 · 点此看排行榜`;
 }else return null;
 }
 const strip=<button type="button" className={'raid-banner'+(r.jiuying?' raid-banner-jy':r.xmas?' raid-banner-jy raid-banner-xm':'')+(bow?' raid-banner-bow':'')} aria-label={text} onClick={onOpen}>
  <span className="raid-banner-seal" aria-hidden="true"><Swords size={15}/></span>
  <span className="raid-banner-window"><span className="raid-banner-track"><span>{text}</span><span aria-hidden="true">{text}</span></span></span>
 </button>;
 // 打完以后的捷报可以关掉（2026-12-13 群主），「斗法」里的首领战也一起隐藏
 if(r.on&&now<r.endAt)return strip;
 return <div className="raid-banner-row">{strip}<button type="button" className="raid-banner-hide" aria-label="隐藏这场首领战" title="隐藏这场首领战" onClick={()=>hideRaid(r.id)}><X size={15} aria-hidden="true"/></button></div>;
}
/** 霜鹿劫礼（2026-12-19）：现在打到第几关、剩多少、协力开没开；钟声响了换成醒目的；结束以后提醒小铺还开着 */
function xmasText(r:Raid,now:number,name:(id:string)=>string):{text:string;bow:boolean;over?:boolean}|null{
 const x=r.xmas!;
 if(r.on&&now<r.endAt){
  const b=r.bosses[r.stage],{open}=coopAt(x.coop,now);if(!b)return null;
  const hp=raidProject(b.hp,b.max,r.live.filter(g=>g.stage===r.stage) as RaidGo[],now,undefined,{endless:!!b.endless}).hp,on=x.bow.until!==null&&x.bow.until>now;
  const parts=[b.down?'七关全破，正在追雪橇':`第 ${r.stage+1} 关 ${b.name} 剩 ${Math.max(1,Math.ceil(hp/b.max*100))}%`,...(open?[`挂灯、抓小贼开着，还剩 ${span(open.to-now)}`]:[]),`还剩 ${span(r.endAt-now)}`,'点此参战'];
  return {text:on?`圣诞钟声响了！全员伤害 ×${x.bow.mult}，还剩 ${span(x.bow.until!-now)}，快来出手 · ${parts.join(' · ')}`:`礼物被偷了，雪夜追鹿！${parts.join(' · ')}`,bow:on};
 }
 if(now<x.shop.until){const top=r.prizes?.[0];return {text:`礼物追回来了！${top?`功勋第一 ${name(top.playerId)}，`:''}共 ${r.players} 人参战 · 霜鹿小铺还开 ${span(x.shop.until-now)}，雪晶记得换`,bow:false,over:true}}
 return null;
}
/** 凶水 · 九婴（2026-12-15）：现在打到哪一位（不是最后一位金乌）、剩多少气血或几个头、潮汐弱点、羿弓进度；羿弓开弦时整条换成醒目的广播 */
function jiuyingText(r:Raid,now:number,name:(id:string)=>string):{text:string;bow:boolean;over?:boolean}|null{
 const j=r.jiuying!;
 if(r.on&&now<r.endAt){
  const b=r.bosses[r.stage];if(!b)return null;
  const hp=raidProject(b.hp,b.max,r.live.filter(g=>g.stage===r.stage) as RaidGo[],now,undefined,{endless:!!b.endless}).hp,pct=Math.max(1,Math.ceil(hp/b.max*100));
  const boss=b.endless?`射日：${b.name}当空，比射日伤害`:b.mech==='jiuying'?`${b.name} 剩 ${headsOf(hp,b.max)} 首（${pct}%）`:`${b.role} ${b.name} 剩 ${pct}%`;
  const on=j.bow.until!==null&&j.bow.until>now;
  const bowText=on?`羿弓开弦！还剩 ${span(j.bow.until!-now)}，全员伤害 ×${j.bow.mult}${j.bow.lastByName?`（${j.bow.lastByName}拉满了弓）`:''}，速来出手`:`羿弓蓄力 ${j.bow.charge}/${j.bow.need} 人`;
  const parts=[`现在：${boss}${j.sunOpen?'，金乌同时当空可射日':''}`,`潮汐弱点 ${j.tide.element} 系`,...(on?[]:[bowText]),`还剩 ${span(r.endAt-now)}`,'点此参战'];
  return {text:on?`${bowText} · ${parts.join(' · ')}`:`凶水滔天，随羿除害！${parts.join(' · ')}`,bow:on};
 }
 if(r.wonAt&&now-r.wonAt<86400000){
  const top=r.prizes?.[0],lead=r.bosses.find(b=>b.role==='首领')?.name??'九婴',sun=j.sun.board[0];
  return {text:`凶水捷报：${lead}伏诛，射日落幕！${top?`功勋第一 ${name(top.playerId)}，`:''}${sun?`射日第一 ${name(sun.playerId)}，`:''}共 ${r.players} 人参战 · 点此看排行榜`,bow:false,over:true};
 }
 return null;
}
