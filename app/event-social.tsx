'use client';
import {eventFormat,courtPlayers} from '../lib/domain/match-format';
import type {Booking,Event} from '../lib/domain/types';
import type {ClubData} from '../lib/contracts/club';
import type {Field} from './form-fields';
type PlayForm={eventId:string;playMode:string;identityMode:string;arenaCourtId:string;handicap:boolean};
type CourtScore={playerId:string;games:number;wins:number;margin:number;points:number};
import Disclosure from './disclosure';
import {useActivityClock} from '../lib/client/use-activity-clock';
import {canManageEvent} from '../lib/domain/permissions';
import EventAwards from './event-awards';
import Duels from './duels';
import {awardVotingClosesAt,isAwardVotingOpen} from '../lib/domain/activity-voting';
import {useSectionFocus} from './section-focus';
import {choice} from './form-fields';
type EventSocialContext={data:ClubData;name:(id:string)=>string;open:(title:string,action:string,values:unknown,fields:Field[],convert?:(value:PlayForm)=>unknown,description?:string)=>void;busy?:boolean;send:(action:string,payload:Record<string,unknown>)=>void};
export default function EventSocial({e,ctx}:{e:Event;ctx:EventSocialContext}){const {data,name,open}=ctx;const manager=canManageEvent(data.me,e);const arena=data.social.arenas[e.id],board=data.social.courtBoards[e.id]??[],plan=data.rotationPlans[e.id];const now=useActivityClock(e);const votingOpen=isAwardVotingOpen(data,e,now);
 // "去投 MVP", "看看结果" and the MVP reminder bring the vote into view, opening it once voting has closed (docs/JUMP_TO_MATCH.md).
 const awardsFocus=useSectionFocus(e.id,'awards','awards-'+e.id);
 return <>{votingOpen&&<div id={'awards-'+e.id} className="section-focus-target"><EventAwards key={e.id+':'+data.me.id} e={e} ctx={ctx} now={now}/></div>}<Duels e={e} ctx={ctx as unknown as Parameters<typeof Duels>[0]['ctx']}/><Disclosure key={e.id+':'+e.playMode} label="玩法与随机身份" defaultOpen={['arena','koc'].includes(e.playMode??'')&&!['ended','cancelled'].includes(e.status)}><section className="card"><div className="row"><h3>本场玩法</h3><span className="badge">{{balanced:'公平轮转',arena:'擂台模式',koc:'王者轮转'}[e.playMode as 'balanced']??'公平轮转'}</span></div><p className="hint">{plan?.description??'请先确认本活动正式报名名单。'}</p>{e.playMode!=='arena'&&plan&&plan.availableCourts>plan.usedCourts&&<p className="hint">可用{plan.availableCourts}片场，按每场{courtPlayers(e)}人使用{plan.usedCourts}片。</p>}{e.identityMode&&e.identityMode!=='off'&&<p>随机身份：{{cp:'本轮随机 搭档',mentor:'随机师徒',carry:'大腿带萌新'}[e.identityMode as 'cp']}</p>}{manager&&eventFormat(e)==='doubles'&&<button className="secondary" onClick={()=>open('设置本场玩法','playSettings',{eventId:e.id,playMode:e.playMode??'balanced',identityMode:e.identityMode??'off',arenaCourtId:e.arenaCourtId??'none',handicap:e.handicap??false},[choice('playMode','赛制',[['balanced','自动公平双打轮转'],['arena','擂台：胜者留场、败者下场'],['koc','王者轮转：个人积分轮转']]),choice('identityMode','社交身份',[['off','普通分组'],['cp','本轮随机 搭档'],['mentor','随机师徒'],['carry','大腿带萌新']]),choice('arenaCourtId','擂台场地',[['none','未选择'],...data.bookings.filter((b:Booking)=>b.eventId===e.id&&!b.extra).map((b:Booking)=>[b.id,b.name])]),{key:'handicap',label:'实力差较大时建议让分',type:'checkbox'}],(v:PlayForm)=>({...v,arenaCourtId:v.arenaCourtId==='none'?'':v.arenaCourtId}),'擂台固定赢家搭档；个人积分轮转优先换搭档。已应用让分的对局不计修为和赛季积分。')}>设置玩法与随机身份</button>}{e.playMode==='arena'&&<div className="arena-banner"><span>当前擂主</span><strong>{arena.holders.length?arena.holders.map(name).join(' / '):'等待第一场结果'}</strong><span>{arena.streak} 连胜</span></div>}{e.playMode==='koc'&&<><h3>个人轮转积分榜</h3>{board.map((r:CourtScore,i:number)=><div className="ranking-row" key={r.playerId}><b className="rank">{i+1}</b><div><strong>{name(r.playerId)}</strong><small>{r.games}场 · {r.wins}胜 · 净胜{r.margin}</small></div><strong>{r.points}分</strong></div>)}<p className="hint">各局本方实际得分累计到个人；同分依次看胜场、净胜分。每轮继续按可参与机会公平选人并优先换搭档。</p></>}</section></Disclosure>
 {!votingOpen&&<div id={'awards-'+e.id} className="section-focus-target"><Disclosure label={e.status==='cancelled'?'赛后MVP · 已关闭':now>=awardVotingClosesAt(e)?'赛后MVP · 评选结果':'赛后MVP · 结束后开放'} defaultOpen={!!awardsFocus&&e.status!=='cancelled'}><EventAwards key={e.id+':'+data.me.id} e={e} ctx={ctx} now={now}/></Disclosure></div>}


 </>}
