'use client';
import {CloudRain,HeartHandshake,ShieldAlert,Swords,type LucideIcon} from 'lucide-react';
import {useState,type CSSProperties,type ReactNode} from 'react';
import {Avatar} from './avatar';
import type {relationships} from '../lib/domain/social';
import './social-relations.css';

type Relation=ReturnType<typeof relationships>['partners'][number];
type Person={id:string;name:string;avatarId?:string;avatarFrame?:string;avatarFrames?:{id:string}[];guest?:boolean;guestEventId?:string};
type Stats={partners:Relation[];opponents:Relation[];regularPartners?:number;regularOpponents?:number;bestPartner?:Relation|null;worstPartner?:Relation|null;dominates?:Relation|null;nemesis?:Relation|null};

const percent=(r:Relation)=>Math.round(r.rate*100);
const meter=(r:Relation)=>({'--sr-rate':percent(r)+'%'}) as CSSProperties;

/** 搭档与交手: four tags, then one list that switches between partners and opponents, regulars first. */
export default function SocialRelations({stats,players,name,perspective,isOwn,onOpen,onChallenge}:{stats:Stats;players:Person[];name:(id:string)=>string;perspective:string;isOwn:boolean;onOpen:(id:string)=>void;onChallenge?:(id:string)=>void}){
 const [view,setView]=useState<'partners'|'opponents'>('partners');
 const person=(id:string)=>players.find(p=>p.id===id);
 const face=(id:string)=>{const p=person(id);return <Avatar p={{name:name(id),avatarId:p?.avatarId,avatarFrame:p?.avatarFrame,avatarFrames:p?.avatarFrames}} size="sr-face"/>};
 const openable=(id:string)=>{const p=person(id);return !!p&&!p.guest&&!p.guestEventId};
 const who=(id:string,children:ReactNode,className:string)=>openable(id)?<button type="button" className={className} onClick={()=>onOpen(id)}>{children}</button>:<span className={className}>{children}</span>;
 const tag=(kind:string,Icon:LucideIcon,title:string,r:Relation|null|undefined,empty:string)=><section className={'sr-tag sr-'+kind} key={kind}>
  <span className="sr-tag-title"><Icon size={15} aria-hidden="true"/>{title}</span>
  {r?<>{who(r.playerId,<>{face(r.playerId)}<strong>{name(r.playerId)}</strong></>,'sr-tag-who')}
   <span className="sr-meter" style={meter(r)} aria-hidden="true"><i/></span>
   <small><b>{percent(r)}%</b> · {r.wins}胜{r.losses}负 · {r.games}局</small></>
  :<><strong className="sr-tag-empty">暂无</strong><small>{empty}</small></>}
 </section>;
 const lists={partners:{rows:stats.partners,regular:stats.regularPartners,unit:'搭档',empty:'有完整比赛后才能计算默契度。',hint:'同队时的双打小局胜率'},opponents:{rows:stats.opponents,regular:stats.regularOpponents,unit:'交手',empty:'还没有有效交手记录。',hint:'分在两边时的小局胜率，含各自搭档的影响'}} as const;
 const current=lists[view],top=current.rows.slice(0,current.regular??current.rows.length),rest=current.rows.slice(top.length);
 const row=(r:Relation)=><li key={r.playerId} className={'sr-row'+(r.rate>=.6?' sr-good':r.rate<.4?' sr-bad':'')}>
  {who(r.playerId,<>{face(r.playerId)}<span className="sr-row-name"><strong>{name(r.playerId)}</strong><small>{r.games}局 · {r.wins}胜{r.losses}负</small></span></>,'sr-row-who')}
  <span className="sr-row-rate"><b>{percent(r)}%</b><span className="sr-meter" style={meter(r)} aria-hidden="true"><i/></span></span>
  {view==='opponents'&&isOwn&&onChallenge&&r.matchLosses>0&&<button type="button" className="secondary sr-revenge" aria-label={'向'+name(r.playerId)+'发起复仇'} onClick={()=>onChallenge(r.playerId)}>复仇</button>}
 </li>;
 return <div className="sr">
  <div className="sr-tags">
   {tag('best',HeartHandshake,'最佳搭档',stats.bestPartner,'常搭档里还没有满 3 局的')}
   {tag('worst',CloudRain,'最坑搭档',stats.worstPartner,'要有两位常搭档满 3 局')}
   {tag('dominates',Swords,perspective+'最克谁',stats.dominates,'常交手里还没有胜率过半的')}
   {tag('nemesis',ShieldAlert,'谁最克'+perspective,stats.nemesis,'常交手里还没有胜率不到一半的')}
  </div>
  <section className="sr-list" aria-label={isOwn?'你的搭档与交手战绩':'这位球友的搭档与交手战绩'}>
   <div className="sr-switch" role="tablist">
    {(['partners','opponents'] as const).map(key=><button key={key} type="button" role="tab" aria-selected={view===key} className={view===key?'active':''} onClick={()=>setView(key)}>{key==='partners'?'搭档默契':'对位交手'}<span>{lists[key].rows.length}</span></button>)}
   </div>
   <p className="sr-list-note">{current.hint}</p>
   {top.length?<ol>{top.map(row)}</ol>:<p className="muted">{current.empty}</p>}
   {rest.length>0&&<details className="sr-more" key={view}><summary>其余 {rest.length} 位偶尔{current.unit}</summary><ol>{rest.map(row)}</ol></details>}
  </section>
 </div>;
}
