'use client';
import {useEffect,useState} from 'react';
import {ClipboardList,ClipboardPen,Trophy,Radio,CalendarClock,UserCheck} from 'lucide-react';
import type {ClubData} from '../lib/contracts/club';
import {courtLine,homeTodos,liveActivities,recentlyEnded} from '../lib/client/home-today';
import {isPractice} from '../lib/domain/match-format';
import {hm} from './form-fields';
import PointsMatchBadge from './points-match-badge';
import {requestScoreEntry} from '../lib/client/score-reminder';
import './home-today.css';

type Tab='overview'|'rounds'|'fees'|'social';
/** Home "today": things to do, running activities (one highlighted card each) and activities that just ended. */
/** onScore: open the activity's rounds at that match with its score form (docs/JUMP_TO_MATCH.md); without it the form
 * opens over home. */
export default function HomeToday({data,onOpen,onBrowse,hasUnpaid,onScore,renderUpcoming,children}:{data:ClubData;children?:React.ReactNode;renderUpcoming?:(event:ClubData['events'][number])=>React.ReactNode;onOpen:(eventId:string,tab:Tab,section?:'mine'|'awards')=>void;onBrowse:()=>void;hasUnpaid:boolean;onScore?:(eventId:string,matchId:string)=>void}){
 const score=(eventId:string,matchId:string)=>onScore?onScore(eventId,matchId):requestScoreEntry(matchId);
 const [now,setNow]=useState(Date.now);
 useEffect(()=>{
  const update=()=>setNow(Date.now()),timer=setInterval(update,15000);
  document.addEventListener('visibilitychange',update);window.addEventListener('focus',update);
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',update);window.removeEventListener('focus',update)};
 },[]);
 const name=(id:string)=>data.players.find(p=>p.id===id)?.name??'球友';
 const team=(ids:string[])=>ids.map(name).join(' / ');
 const todos=homeTodos(data,now),live=liveActivities(data,now),ended=recentlyEnded(data,now);
 // 复用活动页的报名状态、时段容量和详情入口，沿用本页已有的时钟。
 const upcoming=renderUpcoming?data.events.filter(e=>e.start>now&&!e.deletedAt&&e.status!=='draft'&&e.status!=='cancelled'&&e.status!=='ended')
  .sort((a,b)=>a.start-b.start).slice(0,2):[];
 const icons={score:ClipboardList,signup:CalendarClock,promoted:UserCheck};
 return <>
  {todos.length>0&&<section className="card home-todos" aria-label="需要你处理">
   <h2>需要你处理</h2>
   {todos.map(t=>{const Icon=icons[t.kind];return <button type="button" className="home-todo" key={t.kind+t.eventId} onClick={()=>t.matchId?score(t.eventId,t.matchId):onOpen(t.eventId,t.tab,t.kind==='promoted'?'mine':undefined)}><Icon size={18} aria-hidden="true"/><span><strong>{t.title}</strong><small>{t.detail}</small></span><span aria-hidden="true">›</span></button>})}
  </section>}
  {live.map(({event,matches,myMatch,registered})=><section className="card home-live-activity" key={event.id} aria-label={event.title+' 进行中'}>
   <div className="home-live-head"><span className="home-live-badge"><span className="home-live-dot" aria-hidden="true"/>{isPractice(event)?'练球中':'进行中'}</span><PointsMatchBadge e={event}/><small>{hm(event.start)}–{hm(event.end)} · {event.venue}</small></div>
   <h2>{event.title}</h2>
   {isPractice(event)?<p className="prewrap">{event.note}</p>:myMatch?<div className="home-live-mine"><Radio size={18} aria-hidden="true"/><span><strong>{courtLine(myMatch.court?.name)}</strong><small>{myMatch.partners.length?'你和 '+team(myMatch.partners):'你'} 对阵 {team(myMatch.opponents)}</small></span>{myMatch.canScore&&<button type="button" className="primary" onClick={()=>score(event.id,myMatch.match.id)}><ClipboardPen size={16} aria-hidden="true"/> 录入比分</button>}</div>
    :registered&&<p className="hint">{matches.length?'你这一轮轮休，留意下一轮安排。':'还没有开始排场，稍后查看分组。'}</p>}
   {matches.length>0&&<ul className="home-live-courts">{matches.map(({match,court,canScore})=><li key={match.id}><strong>{court?.name??'场地'}</strong><span>{team(match.a)} <em>对阵</em> {team(match.b)}</span>{canScore&&match.id!==myMatch?.match.id&&<button type="button" className="secondary home-live-score" aria-label={'录入'+(court?.name??'这块场地')+'的比分'} onClick={()=>score(event.id,match.id)}><ClipboardPen size={15} aria-hidden="true"/>录比分</button>}</li>)}</ul>}
   <button type="button" className="primary" onClick={()=>onOpen(event.id,isPractice(event)?'overview':'rounds')}>{isPractice(event)?'查看练球安排':'查看本场对局'}</button>
  </section>)}
  {ended.map(({event,canVote,voted})=><section className={'card home-ended'+(canVote&&!voted?' needs-vote':'')} key={event.id}>
   <div className="home-live-head"><span className="badge">刚结束</span><small>{hm(event.end)} 结束 · {event.venue}</small></div>
   <h2>{event.title}</h2>
   {canVote&&!voted?<><p className="hint">比赛结束了，选出本场 MVP 吧。</p><button type="button" className="primary" onClick={()=>onOpen(event.id,'social','awards')}><Trophy size={17} aria-hidden="true"/> 去投 MVP</button></>
    :<button type="button" className="secondary" onClick={()=>onOpen(event.id,isPractice(event)?'overview':'social',isPractice(event)?undefined:'awards')}>{isPractice(event)?'查看练球记录':voted?'已投票 · 看看结果':'查看本场结果'}</button>}
  </section>)}
  {renderUpcoming&&upcoming.length>0&&<section className="home-next-courts" aria-label="近期球局">
   <div className="section-title"><h2>近期球局</h2><button type="button" className="ghost" onClick={onBrowse}>全部活动</button></div>
   {upcoming.map(renderUpcoming)}
  </section>}
  {children}
  {!upcoming.length&&!todos.length&&!live.length&&!ended.length&&!hasUnpaid&&<section className="card home-quiet"><p>现在没有进行中的活动。</p><button type="button" className="secondary" onClick={onBrowse}>查看全部活动</button></section>}
 </>;
}
