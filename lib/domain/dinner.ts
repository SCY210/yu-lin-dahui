import {z} from 'zod';
import {parseDomainCommand} from './command-contract';
import {blockedWordMasker} from './blocked-words';
import {authorizeEventAction,canManageEvent} from './permissions';
import {isClubOwner} from './ownership';
import {businessTimestamp} from './timestamp';
import {fail,type Account,type DinnerBill,type DinnerRelay,type Event,type State} from './types';

/** 赛后聚餐接龙 (docs/DINNER_RELAY.md): who goes to eat after the activity, and where. The activity's creator (or 宗主 /
 * 副宗主) opens it; any enabled member then signs up from their own account. It is stored on the activity itself. */
export const maxDinnerPlaces=8,maxDinnerGuests=9,maxDinnerBills=10,maxBillPhotos=6;
const id=z.string().min(1).max(100),cents=z.number().int().min(1,'金额要大于 0').max(1000000,'金额不能超过 10000 欧元');
const schemas={
 dinnerSave:z.object({eventId:id,places:z.array(z.string().trim().min(1).max(100,'每家店名最多100个字')).max(maxDinnerPlaces,`最多填 ${maxDinnerPlaces} 家店`),time:businessTimestamp,note:z.string().trim().max(300,'说明最多300个字').default('')}),
 dinnerOpen:z.object({eventId:id,open:z.boolean()}),
 dinnerPick:z.object({eventId:id,placeId:id.nullable()}),
 dinnerRemove:z.object({eventId:id}),
 /** The payer's bill; with billId, a change to it. */
 dinnerBill:z.object({eventId:id,billId:id.optional(),cents,note:z.string().trim().max(100,'说明最多100个字').default('')}),
 dinnerBillRemove:z.object({eventId:id,billId:id}),
 /** One's own amount; null takes it back. */
 dinnerShare:z.object({eventId:id,billId:id,cents:cents.nullable()}),
 dinnerSharePaid:z.object({eventId:id,billId:id,playerId:id,paid:z.boolean()}),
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
/** Where dinner is: the place the organiser settled on, or the only one named. */
export function settledPlace(relay:Pick<DinnerRelay,'places'|'selectedId'>){
 return relay.places.find(place=>place.id===relay.selectedId)??(relay.places.length===1?relay.places[0]:undefined);
}
/** A notice about where and when is of no use this long after the dinner's time. */
export const dinnerOver=3*3600000;
/** What a dinner notice is about: a settled place at a time, or one bill (lib/reminder-contract.ts). */
export type DinnerSubject={placeId?:string;dinnerTime?:number;billId?:string};
/** Whether a dinner notice still tells this member something: the place and time are still those, or the bill is there
 * and waits for their amount. Checked when a phone notice is sent and before the popup opens. */
export function dinnerNoticeStands(relay:DinnerRelay|undefined,about:DinnerSubject,playerId:string,now:number){
 if(!relay)return false;
 const listed=relay.entries.some(entry=>entry.playerId===playerId);
 if(about.billId!==undefined){const bill=relay.bills?.find(bill=>bill.id===about.billId);return !!bill&&listed&&!bill.shares.some(share=>share.playerId===playerId)}
 return about.placeId!==undefined&&settledPlace(relay)?.id===about.placeId&&relay.time===about.dinnerTime&&(relay.open||listed)&&relay.time+dinnerOver>now;
}
/** What a bill still lacks: the entered amounts, the difference to the total (negative when they exceed it), and who on
 * the dinner list has not entered theirs. */
export function dinnerBillState(relay:Pick<DinnerRelay,'entries'>,bill:DinnerBill){
 const entered=bill.shares.reduce((sum,share)=>sum+share.cents,0),filled=new Set(bill.shares.map(share=>share.playerId));
 return {entered,left:bill.cents-entered,waiting:relay.entries.map(entry=>entry.playerId).filter(playerId=>!filled.has(playerId))};
}
/** The payers of the bills this member entered an amount on: this member may read those payers' phones to transfer (lib/club-view.ts). */
export function dinnerPayers(events:readonly Pick<Event,'dinner'|'deletedAt'>[],playerId:string){
 return events.flatMap(e=>e.deletedAt===undefined?(e.dinner?.bills??[]).filter(bill=>bill.shares.some(share=>share.playerId===playerId)).map(bill=>bill.playerId):[]);
}
/** Where an uploaded receipt goes: a member on the dinner list may add pictures to any of its bills (app/api/photos/route.ts). */
export function billForPhoto(s:State,a:Account,eventId:string,billId:string){
 const e=s.events.find(e=>e.id===eventId&&e.deletedAt===undefined&&e.status!=='cancelled')??fail('活动不存在或已取消');
 const bill=e.dinner?.bills?.find(bill=>bill.id===billId)??fail('这份账单已被删除，请刷新后重试');
 if(!e.dinner!.entries.some(entry=>entry.playerId===a.playerId)||!s.players.some(p=>p.id===a.playerId&&p.enabled))fail('403: 在聚餐接龙名单里才能加照片，请先接龙');
 if(s.photos.filter(photo=>photo.billId===billId).length>=maxBillPhotos)fail(`一份账单最多 ${maxBillPhotos} 张照片`);
 return bill;
}
const memberActions=new Set(['dinnerJoin','dinnerBill','dinnerBillRemove','dinnerShare','dinnerSharePaid']);
export function canJoinDinner(s:{players:Pick<State['players'][number],'id'|'enabled'>[]},a:Pick<Account,'playerId'>,e:Pick<Event,'dinner'|'status'|'deletedAt'>){
 return !!e.dinner?.open&&e.deletedAt===undefined&&e.status!=='cancelled'&&s.players.some(p=>p.id===a.playerId&&p.enabled);
}
export function applyDinner(s:State,a:Account,action:string,input:unknown,now:number){
 const command=parseDomainCommand(schemas,action,input);
 if(!command)return false;
 if(!memberActions.has(command.action))authorizeEventAction(s,a,action,command.payload);
 const e=s.events.find(e=>e.id===command.payload.eventId&&e.deletedAt===undefined)??fail('活动不存在或已删除');
 if(e.status==='cancelled')fail('活动已取消，不能接龙聚餐');
 const relay=()=>e.dinner??fail('聚餐接龙不存在，请刷新后重试');
 const billOf=(billId:string)=>relay().bills?.find(bill=>bill.id===billId)??fail('这份账单已被删除，请刷新后重试');
 const onList=()=>{if(!relay().entries.some(entry=>entry.playerId===a.playerId)||!s.players.some(p=>p.id===a.playerId&&p.enabled))fail('403: 在聚餐接龙名单里才能记账，请先接龙')};
 switch(command.action){
  case 'dinnerSave':{
   const p=command.payload,old=e.dinner,mask=blockedWordMasker(s.settings.blockedWords);
   const names=dinnerPlaceNames(p.places.join('\n'));
   // A place kept by name keeps its id, so the choices already made for it stay. The form shows masked names.
   const places=names.map(name=>old?.places.find(place=>place.name===name||mask(place.name)===name)??{id:crypto.randomUUID(),name});
   const kept=new Set(places.map(place=>place.id));
   e.dinner={createdAt:old?.createdAt??now,open:old?.open??true,places,note:old&&p.note===mask(old.note)?old.note:p.note,time:p.time,
    ...(old?.selectedId&&kept.has(old.selectedId)?{selectedId:old.selectedId}:{}),
    entries:(old?.entries??[]).map(({placeId,...entry})=>placeId!==undefined&&kept.has(placeId)?{...entry,placeId}:entry),...(old?.bills?{bills:old.bills}:{})};
   break;
  }
  case 'dinnerOpen':relay().open=command.payload.open;break;
  case 'dinnerPick':{
   const {placeId}=command.payload,dinner=relay();
   if(placeId===null)delete dinner.selectedId;
   else{if(!dinner.places.some(place=>place.id===placeId))fail('这家店已被移除，请刷新后重试');dinner.selectedId=placeId}
   break;
  }
  case 'dinnerRemove':if(relay().bills?.length)fail('还有 AA 账单，请先删除账单');delete e.dinner;break;
  case 'dinnerBill':{
   const p=command.payload,dinner=relay();onList();
   if(p.billId!==undefined){
    const bill=billOf(p.billId);
    if(bill.playerId!==a.playerId)fail('403: 只有付钱的人可以修改这份账单');
    bill.cents=p.cents;if(p.note!==blockedWordMasker(s.settings.blockedWords)(bill.note))bill.note=p.note;
    break;
   }
   if((dinner.bills?.length??0)>=maxDinnerBills)fail(`一次聚餐最多 ${maxDinnerBills} 份账单`);
   (dinner.bills??=[]).push({id:crypto.randomUUID(),playerId:a.playerId,cents:p.cents,note:p.note,at:now,shares:[]});
   break;
  }
  case 'dinnerBillRemove':{
   const dinner=relay(),bill=billOf(command.payload.billId);
   if(bill.playerId!==a.playerId&&!canManageEvent({...a,isOwner:isClubOwner(s,a)},e))fail('403: 只有付钱的人或活动管理者可以删除账单');
   dinner.bills=dinner.bills!.filter(x=>x!==bill);if(!dinner.bills.length)delete dinner.bills;
   // Its pictures go too; the stored files follow once this is saved (lib/bill-photo-files.ts).
   for(const photo of s.photos.filter(photo=>photo.billId===bill.id))s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'photoDelete',reason:'随账单删除照片',changes:{photoId:photo.id,billId:bill.id,storageKey:photo.key}});
   s.photos=s.photos.filter(photo=>photo.billId!==bill.id);
   break;
  }
  case 'dinnerShare':{
   const p=command.payload,bill=billOf(p.billId),at=bill.shares.findIndex(share=>share.playerId===a.playerId);
   if(p.cents===null){if(at>=0)bill.shares.splice(at,1);break}
   onList();
   // A different amount has to be paid again; entering the same one changes nothing.
   if(at<0)bill.shares.push({playerId:a.playerId,cents:p.cents,at:now});
   else if(bill.shares[at].cents!==p.cents)bill.shares[at]={playerId:a.playerId,cents:p.cents,at:now};
   break;
  }
  case 'dinnerSharePaid':{
   const p=command.payload,bill=billOf(p.billId),share=bill.shares.find(share=>share.playerId===p.playerId)??fail('对方还没填金额，请刷新后重试');
   if(share.playerId===bill.playerId)fail('付钱的人不用转给自己');
   if(![share.playerId,bill.playerId].includes(a.playerId))fail('403: 只有本人或付钱的人可以标记转账');
   if(p.paid)share.paid=true;else delete share.paid;
   break;
  }
  case 'dinnerJoin':{
   const {joined,guests,placeId}=command.payload,dinner=relay();
   if(!dinner.open)fail('聚餐接龙已截止，请联系活动创建者');
   if(!canJoinDinner(s,a,e))fail('403: 请使用本人已启用的账号接龙');
   if(joined&&placeId!==null&&!dinner.places.some(place=>place.id===placeId))fail('这家店已被移除，请刷新后重试');
   const at=dinner.entries.findIndex(entry=>entry.playerId===a.playerId);
   if(!joined&&dinner.bills?.some(bill=>bill.playerId===a.playerId||bill.shares.some(share=>share.playerId===a.playerId)))fail('你在 AA 账单里有记录，先清掉再退出');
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
