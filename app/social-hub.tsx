'use client';
import Disclosure from './disclosure';
import type {relationships} from '../lib/domain/social';
type Relation=ReturnType<typeof relationships>['partners'][number];
import Deferred from './deferred';
import {lazy,useState} from 'react';
import {ArrowLeft,UsersRound} from 'lucide-react';
import {Tabs,TabsList,TabsTrigger} from '@/components/ui/tabs';
import {choice,fmt,Pick,labels} from './ui';
import FeatureGuide from './feature-guide';
const PlayerProfile=lazy(()=>import('./player-profile'));
import CultivationOrnament from './cultivation-ornament';
import './player-list.css';
import PlayerSocialCard from './player-social-card';
import PlayerCardCarousel from './player-card-carousel';
import PlayerDirectory from './player-directory';
import SocialRelations from './social-relations';
import {canManageEvent} from '../lib/domain/permissions';
import {Avatar} from './avatar';
import type {ClubData} from '../lib/contracts/club';
type Challenge=ClubData['challenges'][number];
type SocialStat=ClubData['social']['stats'][number];
export {Avatar} from './avatar';
export default function SocialHub({ctx,year,initialPlayerId,activeTab='players',onTabChange,onPlayerSelect,onBackToPlayers,backLabel='返回球友列表'}:any){
 const {data,name,admin,open,send}=ctx;
 const challengeMatches=(c:any)=>data.matches.filter((m:any)=>canManageEvent(data.me,data.events.find((e:any)=>e.id===m.eventId)??{})&&['draft','published'].includes(m.status)&&((m.a.includes(c.challengerId)&&m.b.includes(c.targetId))||(m.b.includes(c.challengerId)&&m.a.includes(c.targetId))));
 const tab=activeTab==='annual'?'players':activeTab;
 const selected=initialPlayerId||null;
 const [centerId,setCenterId]=useState(data.me.playerId||data.players[0]?.id||'');
 const [relation,setRelation]=useState('partners');
 const p=selected?data.players.find((player:{id:string;guestEventId?:string;guest?:boolean})=>player.id===selected&&!player.guestEventId&&!player.guest):null;
 const isOwn=!!p&&p.id===data.me.playerId;
 const perspective=isOwn?'你':'这位球友';
 const stats=data.social.stats.find((row:any)=>row.playerId===p?.id)??{partners:[],opponents:[]};
 const center=data.players.find((player:any)=>player.id===centerId)??data.players[0];
 const centerStats=data.social.stats.find((row:any)=>row.playerId===center?.id)??{partners:[],opponents:[]};
 const roster=data.players.filter((player:{enabled:boolean;guestEventId?:string;guest?:boolean})=>player.enabled&&!player.guestEventId&&!player.guest);
 const [rosterCardId,setRosterCardId]=useState(roster[0]?.id??'');
 const openPlayer=(id:string)=>onPlayerSelect(id);
 const returnToPlayers=()=>onBackToPlayers();
 const changeTab=(value:string)=>onTabChange(value==='annual'?'players':value);
 const relationRow=(r:Relation,challenge=false)=><div className="relation-row" key={r.playerId}><button type="button" className="ghost pl-relation-link" disabled={!!data.players.find((p:{id:string;guestEventId?:string;guest?:boolean})=>p.id===r.playerId)?.guest} onClick={()=>openPlayer(r.playerId)}>{name(r.playerId)}</button><span>{r.wins}胜 {r.losses}负 · {r.games}局 · {Math.round(r.rate*100)}%</span>{challenge&&selected===data.me.playerId&&r.matchLosses>0&&<button className="secondary" onClick={()=>send('challenge',{targetId:r.playerId})}>发起复仇</button>}</div>;
 return <div className="pl-hub">
 {p?<header className="pl-detail-heading"><button type="button" className="pl-back" onClick={returnToPlayers}><ArrowLeft size={18} aria-hidden="true"/>{backLabel}</button><div><p className="eyebrow">球友档案</p><h1>球员档案</h1></div></header>:<><div className="heading"><div><p className="eyebrow">羽林同修</p><h1>球友</h1></div><CultivationOrnament variant="hero"/></div><Tabs value={tab==='annual'?'players':tab} onValueChange={changeTab}><TabsList className="social-tabs">{[['players','球友'],['network','关系图'],['challenges','复仇局'],['funny','趣味榜'],['records','极境榜']].map(([v,l])=><TabsTrigger key={v} value={v}>{l}</TabsTrigger>)}</TabsList></Tabs><div className="feature-actions">{tab==='players'&&<><FeatureGuide rules={data.settings.rules} topic="rating" label="境界说明"/><FeatureGuide rules={data.settings.rules} topic="state" label="状态值"/></>}{!p&&tab==='network'&&<FeatureGuide rules={data.settings.rules} topic="partners" label="关系图说明"/>}{!p&&tab==='challenges'&&<FeatureGuide rules={data.settings.rules} topic="challenges" label="复仇规则"/>}{!p&&tab==='funny'&&<FeatureGuide rules={data.settings.rules} topic="titles" label="趣味称号规则"/>}</div></>}
 {tab==='players'&&!p&&<section className="pl-directory" aria-labelledby="pl-roster-title"><header className="pl-directory-heading"><div><h2 id="pl-roster-title"><UsersRound size={20} aria-hidden="true"/>球友列表</h2><p>搜索名字找人，名录一屏看很多位；切到名帖可翻看战拍。</p></div><span className="pl-count">{roster.length} 位球友</span></header><PlayerDirectory roster={roster} stats={(id:string)=>data.social.stats.find((item:{playerId:string})=>item.playerId===id)} bonds={data.bonds?.rows??[]} meId={data.me.playerId} onProfile={openPlayer} cards={list=><PlayerCardCarousel players={list} activeId={list.some(player=>player.id===rosterCardId)?rosterCardId:list[0]?.id??''} onActiveId={setRosterCardId} renderCard={(player:{id:string;name:string})=>{const row=data.social.stats.find((item:{playerId:string})=>item.playerId===player.id),photo=data.photos.filter((item:{kind:string;playerIds:string[]})=>item.kind==='racket'&&item.playerIds.includes(player.id)).sort((a:{created:number},b:{created:number})=>b.created-a.created)[0];return <PlayerSocialCard key={player.id} player={player} stats={row} photo={photo} avatar={<Avatar p={player}/>} self={player.id===data.me.playerId} onProfile={()=>openPlayer(player.id)}/>}}/>}/></section>} {tab==='players'&&p&&<div className="pl-detail"><Deferred><PlayerProfile key={p.id} p={p} stats={stats} ctx={ctx}/></Deferred>
 <Disclosure label="搭档与交手"><SocialRelations stats={stats} players={data.players} name={name} perspective={perspective} isOwn={isOwn} onOpen={openPlayer} onChallenge={(id:string)=>send('challenge',{targetId:id})}/><div className="feature-actions"><FeatureGuide rules={data.settings.rules} topic="titles" label="MVP与比赛数据"/><FeatureGuide rules={data.settings.rules} topic="partners" label="搭档与克制"/></div></Disclosure></div>}
 {!p&&tab==='network'&&<section className="card"><div className="section-title"><h2>球友关系图</h2><div className="actions"><Pick label="中心球友" value={centerId} onChange={setCenterId} options={data.players.filter((p:{guestEventId?:string;guest?:boolean})=>!p.guestEventId&&!p.guest).map((p:{id:string;name:string})=>[p.id,p.name])}/><Pick label="关系类型" value={relation} onChange={setRelation} options={[["partners","经常搭档"],["opponents","经常交手"]]}/></div></div><p className="hint">选一位球友作为中心，点击关系节点查看其档案。线越粗，交手 / 组队次数越多。</p><Network rows={centerStats[relation]} center={center} name={name} onSelect={openPlayer}/>{centerStats[relation].map((r:Relation)=>relationRow(r))}</section>}
 {!p&&tab==='challenges'&&<><section className="card"><h3>复仇挑战</h3><p>在球友档案的交手战绩中，向曾击败你的球友发起挑战。双方接受后，由活动创建者或副宗主安排到一场未开始的双打比赛。</p></section>{data.challenges.slice().reverse().map((c:Challenge)=>{const m=data.matches.find((m:ClubData['matches'][number])=>m.id===c.matchId),resolved=m?.status==='complete',cancelled=m&&['cancelled','forfeit'].includes(m.status),isTarget=data.players.find((p:ClubData['players'][number])=>p.id===c.targetId)?.ownerId===data.me.id;return <section className="card" key={c.id}><div className="row"><h3>{name(c.challengerId)} 对阵 {name(c.targetId)}</h3><span className="badge">{resolved?'已交手':cancelled?'比赛未完成':{pending:'待回应',accepted:'已接受',declined:'已婉拒',cancelled:'已撤回'}[c.status as 'pending']}</span></div><p className="muted">{fmt(c.created)} · {data.social.stats.find((s:SocialStat)=>s.playerId===c.challengerId)?.opponents.find((r:SocialStat['opponents'][number])=>r.playerId===c.targetId)?.wins??0}胜 {data.social.stats.find((s:SocialStat)=>s.playerId===c.challengerId)?.opponents.find((r:SocialStat['opponents'][number])=>r.playerId===c.targetId)?.losses??0}负</p>{resolved&&<p className="warning">{m.a.includes(c.challengerId)===(m.scoreA>m.scoreB)?'复仇成功！':'再战一场，故事继续。'}</p>}{c.status==='pending'&&(isTarget||admin)&&<div className="actions"><button className="primary" onClick={()=>send('challengeRespond',{challengeId:c.id,status:'accepted'})}>接受挑战</button><button className="ghost" onClick={()=>send('challengeRespond',{challengeId:c.id,status:'declined'})}>婉拒</button></div>}{!c.matchId&&['pending','accepted'].includes(c.status)&&(c.challengerId===data.me.playerId||admin)&&<button className="ghost" onClick={()=>send('challengeRespond',{challengeId:c.id,status:'cancelled'})}>撤回</button>}{challengeMatches(c).length>0&&c.status==='accepted'&&!c.matchId&&<button className="secondary" onClick={()=>open('安排复仇局','challengeMatch',{challengeId:c.id,matchId:''},[choice('matchId','双方分居两队的未开始比赛',challengeMatches(c).map((m:ClubData['matches'][number])=>[m.id,m.a.map(name).join('/')+' 对阵 '+m.b.map(name).join('/')]))])}>关联比赛</button>}{m&&<p className="hint">已关联：{m.a.map(name).join('/')} 对阵 {m.b.map(name).join('/')} · {labels[m.status]??'比赛记录'}</p>}</section>})}{!data.challenges.length&&<section className="card"><p className="muted">还没有复仇挑战。</p></section>}</>}
 {!p&&tab==='records'&&<RealmRecords stats={data.social.stats} name={name} onOpen={openPlayer}/>}
 {!p&&tab==='funny'&&<><section className="card"><h2>本月搞笑数据 · {data.period}</h2><div className="highlights">{[['closeLosses','最常输21:19'],['threeGames','最爱打三局'],['maxLosses','最长连败'],['overtime','加班局之王'],['longestMinutes','最长一场（分钟）']].map(([key,label])=>{const list=[...data.social.funny].filter((r:any)=>r[key]>0).sort((a:any,b:any)=>b[key]-a[key]);return <section className="mini-stat" key={key}><span>{label}</span><strong>{list[0]?list.filter((r:any)=>r[key]===list[0][key]).map((r:any)=>name(r.playerId)).join(' / '):'暂无记录'}</strong><small>{list[0]?Number(list[0][key]).toFixed(key==='longestMinutes'?1:0):'—'}</small></section>})}</div><p className="hint">21:19按决胜局失利统计；加班局指超过21分的局。三局榜只使用实际录入的三局数据。</p></section><section className="card"><h2>活动人格 · {year}</h2><div className="highlights">{[['early','早到王'],['onTime','压线王'],['fastSignup','报名最快的人'],['promoted','候补逆袭王']].map(([key,label])=>{const rows=[...data.social.personality].filter((r:any)=>r[key]>0).sort((a:any,b:any)=>b[key]-a[key]);return <section className="mini-stat" key={key}><span>{label}</span><strong>{rows[0]?rows.filter((r:any)=>r[key]===rows[0][key]).map((r:any)=>name(r.playerId)).join(' / '):'暂无记录'}</strong><small>{rows[0]?rows[0][key]+'次':'—'}</small></section>})}</div><p className="hint">早到与压线仅使用已经发生的历史到场记录，默认参加不会凭预计时间生成称号；最快报名使用第1位报名记录。旧记录缺少时间戳时不补造统计。</p></section></>}
 </div>}
function Network({rows,center,name,onSelect}:any){const peers=rows.slice(0,6);if(!peers.length)return <p className="empty">比赛完成后自动生成关系网络。</p>;return <svg className="network" viewBox="0 0 600 470" role="img" aria-label={center.name+'的球友关系图'}><title>{center.name}的搭档或交手关系</title>{peers.map((r:any,i:number)=>{const angle=i/peers.length*2*Math.PI-Math.PI/2,x=300+200*Math.cos(angle),y=235+165*Math.sin(angle);return <g key={r.playerId}><line x1={300} y1={235} x2={x} y2={y} stroke="#b1aed4" strokeWidth={Math.min(8,1+r.games)}/><g role="button" tabIndex={0} aria-label={name(r.playerId)+' '+r.games+'场 '+r.wins+'胜'+r.losses+'负'} onClick={()=>onSelect(r.playerId)} onKeyDown={e=>{if(['Enter',' '].includes(e.key))onSelect(r.playerId)}}><circle cx={x} cy={y} r={38} fill="#e6e5f3" stroke="#4f46e5"/><text x={x} y={y+5} textAnchor="middle" fontSize={24} fill="#221e54">{name(r.playerId).slice(0,4)}</text><text x={x} y={y+57} textAnchor="middle" fontSize={23} fill="#4f4c6d">{r.games}场 · {Math.round(r.rate*100)}%</text></g></g>})}<circle cx={300} cy={235} r={48} fill="#4f46e5"/><text x={300} y={240} textAnchor="middle" fill="white" fontSize={26}>{center.name.slice(0,4)}</text></svg>}

const records=[
 {key:'maxWins',title:'长虹贯日',label:'最长连胜'},
 {key:'maxLosses',title:'百折不挠',label:'最长连败'},
 {key:'wins',title:'百战扬威',label:'累计胜局'},
 {key:'losses',title:'历劫修心',label:'累计负局'},
 {key:'games',title:'踏遍诸峰',label:'出战总数'},
] as const;

export function RealmRecords({stats,name,onOpen}:{
 stats:SocialStat[];
 name:(id:string)=>string;
 onOpen:(id:string)=>void;
}){
 return <section className="card realm-records">
  <h2>宗门极境榜 · 历代题名</h2>
  <p className="hint">自开宗以来，凡有实录的对局皆计入。一场三局按三局算，连胜连败可跨场、跨月。并列者一同题名。</p>
  <div className="highlights">
   {records.map(({key,title,label})=>{
    const best=stats.reduce((highest,row)=>Math.max(highest,row[key]),0);
    const holders=best?stats.filter(row=>row[key]===best):[];
    return <section className="mini-stat" key={key}>
     <span>{label}</span>
     <strong>{title}</strong>
     {best>0?<><b>{best} 局</b>
      <div className="record-holders">{holders.map(({playerId})=>
       <button type="button" className="ghost pl-relation-link" key={playerId} onClick={()=>onOpen(playerId)}>{name(playerId)}</button>
      )}</div></>:<small>尚待道友题名</small>}
    </section>;
   })}
  </div>
 </section>;
}
