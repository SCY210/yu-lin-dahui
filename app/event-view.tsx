'use client';
import EventManage from './event-manage';
import {eventFormat,formatLabel,isPractice} from '../lib/domain/match-format';
import Deferred from './deferred';
import EventCourtSignup from './event-court-signup';
import {SignupOccupancy} from './court-occupancy';
import GuestLevels from './guest-levels';
import CancelledSignups from './cancelled-signups';
import EventScheduling from './event-scheduling';
import EventStatusBadge from './event-status-badge';
import PointsMatchBadge from './points-match-badge';
import {eventCapacitySummary} from '../lib/client/event-capacity';
import {NoShowHold} from './match-no-show';
import {EventBounty} from './bounty-card';
import PracticeInfo from './practice-info';
import {useActivityClock} from '../lib/client/use-activity-clock';
import {eventStatusAt} from '../lib/domain/event-lifecycle';
import {canManageEvent} from '../lib/domain/permissions';
import {lazy} from 'react';
import {useTabSwipe} from './swipe-gestures';
import {Tabs,TabsList,TabsTrigger} from '@/components/ui/tabs';
import {ChevronLeft,MapPin} from 'lucide-react';
import {fmt,hm} from './ui';
const Fees=lazy(()=>import('./fees'));
const TournamentFees=lazy(()=>import('./tournament-fees'));
const EventSocial=lazy(()=>import('./event-social'));
const EventShuttles=lazy(()=>import('./event-shuttles'));
import './event-registration.css';
import './event-overview-signup.css';
import './event-head.css';
import FeatureGuide from './feature-guide';
import EventRecap from './event-recap';
import EventDinner from './event-dinner';
import {month} from '../lib/domain/types';
import {eventScoreRules} from '../lib/domain/game-points';
import {findVenue,googleMapsUrl} from '../lib/venues';
export default function EventView({e,ctx,tab,setTab,back}:any){const {data,open,send,setDanger}=ctx;
const clock=useActivityClock(e);e={...e,status:eventStatusAt(e,clock)};
const practice=isPractice(e);
const activityTab=practice&&['rounds','matches','social'].includes(tab)?'signup':tab==='overview'?'signup':tab==='matches'?'rounds':tab;
const tabOrder=practice?['signup','fees']:['signup','rounds','fees','social'];useTabSwipe(tabOrder,activityTab,setTab);
const manager=canManageEvent(data.me,e);const eventRules=data.seasons.find((s:any)=>s.id===month(e.start))?.rules??data.settings.rules;
const scoreRules=eventScoreRules(eventRules,e);
// Once play has started the courts are settled, so dinner moves above them.
const dinner=<EventDinner e={e} ctx={ctx}/>,dinnerFirst=['live','ended'].includes(e.status);
const venueAddress=findVenue(e.venue)?.address||e.address||'';
// The automatic title already names the day ("11月19日 · 双打"), so the line below it only adds the weekday.
const titleHasDate=e.title.includes(fmt(e.start,{month:'long',day:'numeric'}));
return <><div className="event-toolbar event-head"><button type="button" className="ghost event-back" onClick={back} aria-label="返回全部活动" title="全部活动"><ChevronLeft size={22}/></button><div className="event-heading"><h1>{e.title}</h1></div>{manager&&<EventManage e={e} ctx={{...ctx,open,setDanger}}/>}<div className="meta event-head-meta"><span className="event-head-time">{titleHasDate?'':fmt(e.start,{month:'numeric',day:'numeric'})+' '}{fmt(e.start,{weekday:'short'})} {hm(e.start)}–{hm(e.end)}</span><a href={e.mapUrl??googleMapsUrl(e.venue,venueAddress)} target="_blank" rel="noopener noreferrer" className="venue-heading-link" title={'地图导航：'+e.venue} aria-label={'地图导航：'+e.venue}><MapPin size={14}/><bdi className="venue-name">{e.venue}</bdi></a>{!e.title.includes(formatLabel(eventFormat(e)))&&<span className="badge">{formatLabel(eventFormat(e))}</span>}<EventStatusBadge e={e} capacity={eventCapacitySummary(e,data.bookings,data.registrations)}/><PointsMatchBadge e={e}/></div></div>{e.note&&!practice&&<p className="prewrap event-note">{e.note}</p>}<EventBounty e={e} data={data} busy={ctx.busy} respond={(o,accept)=>send('bountyRespond',{eventId:o.eventId,playerId:o.playerId,accept})}/><Tabs value={activityTab} onValueChange={setTab}><TabsList className="event-tabs" variant="line">{(practice?[['signup','练球接龙'],['fees','费用']]:[['signup',e.tournament?'比赛报名':'活动接龙'],['rounds',e.tournament?'赛事对战表':'分组 / 比赛'],['fees','费用'],['social','玩法']]).map(([v,l])=><TabsTrigger key={v} value={v}>{l}</TabsTrigger>)}</TabsList></Tabs><div className={!practice&&tab==='social'?'feature-actions':'event-guides-empty'}>{!practice&&tab==='social'&&<><FeatureGuide rules={scoreRules} topic="modes" label="玩法规则"/><FeatureGuide rules={scoreRules} topic="titles" label="最佳球员与称号"/></>}</div>
{activityTab==='signup'&&<div className="ev-combined">{e.status==='ended'&&<EventRecap e={e} data={data} name={ctx.name} now={clock}/>}{dinnerFirst&&dinner}{practice&&<PracticeInfo e={e}/>}<EventCourtSignup e={e} ctx={ctx} rules={scoreRules}/>{!dinnerFirst&&dinner}<GuestLevels e={e} ctx={ctx}/><CancelledSignups e={e} ctx={ctx}/><SignupOccupancy e={e} bookings={data.bookings} registrations={data.registrations} name={ctx.name}/></div>}
{!practice&&(tab==='rounds'||tab==='matches')&&<><NoShowHold e={e} ctx={ctx}/><EventScheduling e={e} ctx={ctx}/>{/* Guides sit at the bottom: read once, not needed while scoring. */}<div className="feature-actions rounds-guides"><FeatureGuide rules={scoreRules} topic="grouping" label="分组规则"/><FeatureGuide rules={scoreRules} topic="matches" label="比分与计分"/></div></>}
{activityTab==='fees'&&<Deferred>{e.tournament?<TournamentFees e={e} ctx={ctx}/>:<><Fees e={e} ctx={ctx}/><EventShuttles e={e} ctx={ctx}/><div className="feature-actions fee-guides"><FeatureGuide topic="fees" label="费用怎么算"/></div></>}</Deferred>}
{!practice&&tab==='social'&&<Deferred><EventSocial e={e} ctx={ctx}/></Deferred>}</>}
