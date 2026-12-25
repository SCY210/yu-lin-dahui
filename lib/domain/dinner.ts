import {z} from 'zod';
import {parseDomainCommand} from './command-contract';
import {blockedWordMasker} from './blocked-words';
import {authorizeEventAction} from './permissions';
import {businessTimestamp} from './timestamp';
import {fail,type Account,type DinnerRelay,type Event,type State} from './types';

/** 赛后聚餐接龙 (docs/DINNER_RELAY.md): who goes to eat after the activity, and where. The activity's creator (or 宗主 /
 * 副宗主) opens it; any enabled member then signs up from their own account. It is stored on the activity itself. */
export const maxDinnerPlaces=8,maxDinnerGuests=9;
const id=z.string().min(1).max(100);
const schemas={
 dinnerSave:z.object({eventId:id,places:z.array(z.string().trim().min(1).max(100,'每家店名最多100个字')).max(maxDinnerPlaces,`最多填 ${maxDinnerPlaces} 家店`),time:businessTimestamp,note:z.string().trim().max(300,'说明最多300个字').default('')}),
 dinnerOpen:z.object({eventId:id,open:z.boolean()}),
 dinnerPick:z.object({eventId:id,placeId:id.nullable()}),
 dinnerRemove:z.object({eventId:id}),
 dinnerJoin:z.object({eventId:id,joined:z.boolean(),guests:z.number().int().min(0).max(maxDinnerGuests).default(0),placeId:id.nullable().default(null)}),
};
/** One textarea line per place; blank lines and repeats are dropped. */
export function dinnerPlaceNames(value:string){
 const seen=new Set<string>();
 return value.split(/\r?\n/).map(line=>line.trim()).filter(name=>{const key=name.toLowerCase();if(!name||seen.has(key))return false;seen.add(key);return true});
}
/** People coming, friends included: all of them, and those who picked each place. */
export function dinnerCounts(relay:Pick<DinnerRelay,'entries'|'places'>){
 const places:Record<string,number>=Object.fromEntries(relay.places.map(p=>[p.id,0]));
 let total=0;
 for(const entry of relay.entries){const people=1+entry.guests;total+=people;if(entry.placeId!==undefined&&Object.hasOwn(places,entry.placeId))places[entry.placeId]+=people}
 return {total,places};
}
export function canJoinDinner(s:{players:Pick<State['players'][number],'id'|'enabled'>[]},a:Pick<Account,'playerId'>,e:Pick<Event,'dinner'|'status'|'deletedAt'>){
 return !!e.dinner?.open&&e.deletedAt===undefined&&e.status!=='cancelled'&&s.players.some(p=>p.id===a.playerId&&p.enabled);
}
export function applyDinner(s:State,a:Account,action:string,input:unknown,now:number){
 const command=parseDomainCommand(schemas,action,input);
 if(!command)return false;
 if(command.action!=='dinnerJoin')authorizeEventAction(s,a,action,command.payload);
 const e=s.events.find(e=>e.id===command.payload.eventId&&e.deletedAt===undefined)??fail('活动不存在或已删除');
 if(e.status==='cancelled')fail('活动已取消，不能接龙聚餐');
 const relay=()=>e.dinner??fail('聚餐接龙不存在，请刷新后重试');
 switch(command.action){
  case 'dinnerSave':{
   const p=command.payload,old=e.dinner,mask=blockedWordMasker(s.settings.blockedWords);
   const names=dinnerPlaceNames(p.places.join('\n'));
   // A place kept by name keeps its id, so the choices already made for it stay. The form shows masked names.
   const places=names.map(name=>old?.places.find(place=>place.name===name||mask(place.name)===name)??{id:crypto.randomUUID(),name});
   const kept=new Set(places.map(place=>place.id));
   e.dinner={createdAt:old?.createdAt??now,open:old?.open??true,places,note:old&&p.note===mask(old.note)?old.note:p.note,time:p.time,
    ...(old?.selectedId&&kept.has(old.selectedId)?{selectedId:old.selectedId}:{}),
    entries:(old?.entries??[]).map(({placeId,...entry})=>placeId!==undefined&&kept.has(placeId)?{...entry,placeId}:entry)};
   break;
  }
  case 'dinnerOpen':relay().open=command.payload.open;break;
  case 'dinnerPick':{
   const {placeId}=command.payload,dinner=relay();
   if(placeId===null)delete dinner.selectedId;
   else{if(!dinner.places.some(place=>place.id===placeId))fail('这家店已被移除，请刷新后重试');dinner.selectedId=placeId}
   break;
  }
  case 'dinnerRemove':relay();delete e.dinner;break;
  case 'dinnerJoin':{
   const {joined,guests,placeId}=command.payload,dinner=relay();
   if(!dinner.open)fail('聚餐接龙已截止，请联系活动创建者');
   if(!canJoinDinner(s,a,e))fail('403: 请使用本人已启用的账号接龙');
   if(joined&&placeId!==null&&!dinner.places.some(place=>place.id===placeId))fail('这家店已被移除，请刷新后重试');
   const at=dinner.entries.findIndex(entry=>entry.playerId===a.playerId);
   if(!joined){if(at>=0)dinner.entries.splice(at,1);break}
   // Changing friends or place keeps one's number in the list.
   const entry={playerId:a.playerId,guests,at:at>=0?dinner.entries[at].at:now,...(placeId===null?{}:{placeId})};
   if(at>=0)dinner.entries[at]=entry;else dinner.entries.push(entry);
   break;
  }
 }
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action,reason:'赛后聚餐接龙',changes:command.payload});
 return true;
}
