'use client';
import {Check,Clock,MapPin,Minus,Pencil,Plus,Trash2,Utensils} from 'lucide-react';
import {canManageEvent} from '../lib/domain/permissions';
import {canJoinDinner,dinnerCounts,dinnerPlaceNames,maxDinnerGuests,maxDinnerPlaces} from '../lib/domain/dinner';
import {ceilHalfHour,plannedEpoch} from '../lib/time-planning';
import {googleMapsUrl} from '../lib/venues';
import type {Event} from '../lib/domain/types';
import type {SchedulingContext} from './event-scheduling';
import {Avatar} from './avatar';
import EventDinnerBills from './event-dinner-bills';
import {useSectionFocus} from './section-focus';
import {dt,fmt,halfTimed,hm} from './form-fields';
import './event-dinner.css';

type SaveForm={eventId:string;places:string;time:string;note:string};

/** 赛后聚餐接龙 (docs/DINNER_RELAY.md): the organiser opens it and names one or more places; members say whether they
 * come, how many friends they bring and which place they want. */
export default function EventDinner({e,ctx}:{e:Event;ctx:SchedulingContext}){
 const {data,busy,readOnly,open,send,setDanger,name}=ctx,relay=e.dinner;
 const editable=!readOnly&&e.status!=='cancelled'&&canManageEvent(data.me,e);
 // A dinner notice brings the bill still waiting for the viewer's amount into view, else the dinner itself.
 useSectionFocus(e.id,'dinner',()=>{const me=data.me.playerId,bill=relay?.entries.some(entry=>entry.playerId===me)?relay.bills?.find(bill=>bill.playerId!==me&&!bill.shares.some(share=>share.playerId===me)):undefined;return bill?'dinner-bill-'+bill.id:'dinner-'+e.id});
 // Only the scheduling sandbox passes its own live scores; it has no dinners.
 if(!relay&&(!editable||ctx.live))return null;
 const edit=()=>{
  const time=relay?.time??ceilHalfHour(e.end);
  open(relay?'修改聚餐接龙':'发起赛后聚餐接龙','dinnerSave',{eventId:e.id,places:relay?.places.map(p=>p.name).join('\n')??'',time:dt(time),note:relay?.note??''},[
   {key:'places',label:`去哪里吃（一行一家，最多 ${maxDinnerPlaces} 家；没想好可以先空着）`,type:'textarea'},
   halfTimed('time','几点吃'),
   {key:'note',label:'说明（可不填）'},
  ],values=>{const v=values as SaveForm;return {eventId:v.eventId,places:dinnerPlaceNames(v.places),time:plannedEpoch(v.time,time),note:v.note}},
  relay?'改店名会清掉选了原来那家的人的选择，接龙名单不变。定下的店或时间有改动会发通知。':'只填一家就算定了，会通知报名的道友。填了几家，道友接龙时选，点「定这家」后再通知。');
 };
 if(!relay)return <section className="event-dinner-start"><button type="button" className="secondary full" disabled={busy} onClick={edit}><Utensils size={17} aria-hidden="true"/>发起赛后聚餐接龙</button></section>;
 const counts=dinnerCounts(relay),picked=relay.places.find(p=>p.id===relay.selectedId);
 const mine=relay.entries.find(entry=>entry.playerId===data.me.playerId),canJoin=!readOnly&&canJoinDinner(data,data.me,e);
 const join=(change:{guests?:number;placeId?:string|null}={})=>send('dinnerJoin',{eventId:e.id,joined:true,guests:mine?.guests??0,placeId:mine?.placeId??null,...change});
 const leave=()=>send('dinnerJoin',{eventId:e.id,joined:false});
 const remove=()=>setDanger({action:'dinnerRemove',payload:{eventId:e.id},title:'删除聚餐接龙',description:`删除后 ${counts.total} 人的接龙一起清掉，不能恢复。活动本身不受影响。`,reason:'删除聚餐接龙'});
 // With the place settled there is nothing left to choose; the organiser can still change their mind.
 const choosing=relay.places.length>1&&!picked,placeName=(id?:string)=>relay.places.find(p=>p.id===id)?.name;
 const sameDay=fmt(relay.time,{month:'numeric',day:'numeric'})===fmt(e.start,{month:'numeric',day:'numeric'});
 return <section className="card event-dinner" id={'dinner-'+e.id} aria-label="赛后聚餐接龙">
  <header><h3><Utensils size={18} aria-hidden="true"/>赛后聚餐接龙</h3><span className="badge">{relay.open?'':'已截止 · '}{counts.total} 人</span></header>
  <p className="dinner-when"><Clock size={15} aria-hidden="true"/>{sameDay?'':fmt(relay.time,{month:'numeric',day:'numeric',weekday:'short'})+' '}{hm(relay.time)}</p>
  {picked?<PlaceLink name={picked.name} label="就去这家"/>:relay.places.length===1?<PlaceLink name={relay.places[0].name}/>:!relay.places.length?<p className="dinner-when"><MapPin size={15} aria-hidden="true"/>地点还没定</p>:null}
  {relay.note&&<p className="dinner-note">{relay.note}</p>}
  {relay.places.length>1&&(choosing||editable)&&<ul className="dinner-places">{relay.places.map(place=>{const chosen=mine?.placeId===place.id,settled=picked?.id===place.id;return <li key={place.id} className={settled||chosen&&choosing?'is-chosen':''}>
   <div><a href={googleMapsUrl(place.name,'')} target="_blank" rel="noopener noreferrer">{place.name}</a><small>{counts.places[place.id]} 人想去</small></div>
   {choosing&&canJoin&&<button type="button" className={chosen?'primary':'secondary'} aria-pressed={chosen} aria-label={(chosen?'取消选择':'想去')+place.name} disabled={busy} onClick={()=>join({placeId:chosen?null:place.id})}>{chosen?<><Check size={15} aria-hidden="true"/>已选</>:'想去'}</button>}
   {editable&&<button type="button" className="ghost" disabled={busy} aria-label={(settled?'取消定下':'定下')+place.name} onClick={()=>send('dinnerPick',{eventId:e.id,placeId:settled?null:place.id})}>{settled?'取消':'定这家'}</button>}
  </li>})}</ul>}
  {canJoin&&<div className="dinner-mine">{mine?<>
   <span className="dinner-guests"><span>带朋友</span><button type="button" className="secondary" aria-label="少带一位朋友" disabled={busy||mine.guests<=0} onClick={()=>join({guests:mine.guests-1})}><Minus size={16}/></button><b aria-live="polite">{mine.guests}</b><button type="button" className="secondary" aria-label="多带一位朋友" disabled={busy||mine.guests>=maxDinnerGuests} onClick={()=>join({guests:mine.guests+1})}><Plus size={16}/></button></span>
   <button type="button" className="ghost" disabled={busy} onClick={leave}>不去了</button>
  </>:<button type="button" className="primary full" disabled={busy} onClick={()=>join()}>我去吃</button>}</div>}
  {relay.entries.length?<ol className="dinner-list">{relay.entries.map((entry,i)=><li key={entry.playerId} className={entry.playerId===data.me.playerId?'is-me':''}>
   <span className="dinner-number">{i+1}</span><Avatar p={data.players.find(p=>p.id===entry.playerId)??{name:name(entry.playerId)}} size="signup-avatar"/><strong>{name(entry.playerId)}</strong>
   {entry.guests>0&&<span className="dinner-extra">+{entry.guests}</span>}{choosing&&entry.placeId&&<small>{placeName(entry.placeId)}</small>}
  </li>)}</ol>:<p className="hint">还没有人接龙。</p>}
  <EventDinnerBills e={e} relay={relay} ctx={ctx} manager={editable}/>
  {editable&&<footer>
   <button type="button" className="ghost" disabled={busy} onClick={edit}><Pencil size={14} aria-hidden="true"/>修改</button>
   <button type="button" className="ghost" disabled={busy} onClick={()=>send('dinnerOpen',{eventId:e.id,open:!relay.open})}>{relay.open?'截止接龙':'重新开放'}</button>
   <button type="button" className="ghost danger" disabled={busy} onClick={remove}><Trash2 size={14} aria-hidden="true"/>删除</button>
  </footer>}
 </section>;
}

function PlaceLink({name,label}:{name:string;label?:string}){
 return <p className="dinner-where"><MapPin size={16} aria-hidden="true"/><a href={googleMapsUrl(name,'')} target="_blank" rel="noopener noreferrer">{name}</a>{label&&<span className="badge">{label}</span>}</p>;
}
