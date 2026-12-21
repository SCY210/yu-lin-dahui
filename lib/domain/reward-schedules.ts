import {z} from 'zod';
import {packPetItems,packRecipient,treasureGiftPack,treasureGiftPackInput} from './gift-packs';
import {redPacketSend,redPacketSendInput,redPacketTakers} from './red-packets';
import {clubOwnerId,isClubOwner} from './ownership';
import {DomainError,fail,type Account,type State} from './types';
import {ropeRemoved} from './pet-capture-rules';
import {firstRandomPacketWindow,followingRandomPacketWindow,randomPacketRules,randomPacketStillValid,type RandomPacketWindow} from './reward-random-window';
import {talismanName} from './talisman-catalog';

const hour=3_600_000,minute=60_000,day=24*hour,maximumAge=180*day;
const grace=30*minute;
export const rewardScheduleLimits={minHours:1,maxHours:720,maxCount:24,maxDays:180,maxActive:8,maxRandom:2} as const;
const fixedScheduleInput=z.object({
 firstAt:z.number().int().safe(),
 repeat:z.object({hours:z.number().int().min(rewardScheduleLimits.minHours).max(rewardScheduleLimits.maxHours),count:z.number().int().min(2).max(rewardScheduleLimits.maxCount)}).strict().optional(),
}).strict();
const scheduleInput=z.union([z.object({random:randomPacketRules}).strict(),fixedScheduleInput]);
export const rewardScheduleControlInput=z.object({id:z.string().uuid(),operation:z.enum(['pause','resume','cancel'])}).strict();
type Kind='gift'|'packet';
type Reward=({kind:'gift'}&Omit<z.output<typeof treasureGiftPackInput>,'requestId'>)|({kind:'packet'}&Omit<z.output<typeof redPacketSendInput>,'requestId'>);
type Status='active'|'paused'|'cancelled'|'finished';
type RecordStatus='sent'|'skipped'|'failed';
export type RewardSchedule={
 id:string;ownerId:string;createdAt:number;reward:Reward;firstAt:number;interval:number;count:number;cursor:number;
 random?:RandomPacketWindow;status:Status;history:{at:number;due:number;status:RecordStatus;slots?:number;reason?:string}[];
};
type Control=z.output<typeof rewardScheduleControlInput>;
const dueAt=(plan:RewardSchedule)=>plan.random?.slots[0]??plan.firstAt+plan.interval*plan.cursor;
const finalAt=(plan:RewardSchedule)=>plan.firstAt+plan.interval*(plan.count-1);
const titleOf=(plan:RewardSchedule)=>plan.reward.title||(plan.reward.kind==='packet'?'宗主红包':'宗门赏赐');
function record(s:State,actor:string,plan:RewardSchedule,action:string,summary:string,now:number,extra:Record<string,unknown>={}){
 s.audits.push({id:crypto.randomUUID(),actor,at:now,action,reason:summary+'「'+titleOf(plan)+'」',changes:{scheduleId:plan.id,kind:plan.reward.kind,...extra}});
}
function refresh(s:State){
 const plans=s.settings.rewardSchedules??[];
 const open=plans.filter(p=>p.status==='active'||p.status==='paused');
 const closed=plans.filter(p=>p.status==='cancelled'||p.status==='finished').slice(-24);
 const active=open.filter(p=>p.status==='active');
 s.settings.rewardSchedules=plans.filter(p=>open.includes(p)||closed.includes(p));
 if(active.length)s.settings.rewardScheduleNext=Math.min(...active.map(dueAt));
 else delete s.settings.rewardScheduleNext;
}
function authorized(s:State,a:Account){
 if(!isClubOwner(s,a)||!s.players.some(p=>p.id===a.playerId&&p.enabled))fail('403: 只有已启用的宗主可以管理定时发放');
}
function validateReward(s:State,a:Account,reward:Reward,now:number){
 if(reward.kind==='gift'){
  reward.playerIds.forEach(id=>packRecipient(s,id));
  if(reward.petItem==='ward'&&ropeRemoved(now))fail('缚灵索玩法已经取消，不能再发护主符');
  if(reward.productId){
   const product=s.treasureProducts.find(p=>p.id===reward.productId);
   if(!product)fail('宝物不存在，请刷新后重新选择');
   if(product.kind==='horn'||product.kind==='alias')fail('传音玉简和化名符不能放进赏赐');
  }
 }else{
  const takers=redPacketTakers(s,a.playerId).length;
  if(!takers||reward.count>takers)fail('可以抢红包的正式球友不足，请调整份数');
 }
}

/** Existing immediate commands stay unchanged. Only a payload explicitly containing a valid plan takes this path. */
export function maybeCreateRewardSchedule(s:State,a:Account,kind:Kind,input:unknown,now:number){
 if(!input||typeof input!=='object'||!Object.hasOwn(input,'schedule'))return false;
 authorized(s,a);
 const {schedule:raw,...payload}=input as {schedule:unknown};
 const schedule=scheduleInput.parse(raw);
 const parsed=kind==='gift'?{kind,...treasureGiftPackInput.parse(payload)} as const:{kind,...redPacketSendInput.parse(payload)} as const;
 const {requestId,...reward}=parsed;
 if(reward.kind==='gift')reward.playerIds=[...new Set(reward.playerIds)];
 const plans=s.settings.rewardSchedules??[];
 if(plans.some(p=>p.id===requestId))return true;
 const random='random'in schedule;
 if(random&&kind!=='packet')fail('只有红包可以使用每日随机时段');
 const count=random?0:schedule.repeat?.count??1,interval=random?0:(schedule.repeat?.hours??0)*hour;
 if(!random){
  if(schedule.firstAt<=now||schedule.firstAt%minute!==0)fail('请选择马德里时间至少下一整分钟之后的发送时间');
  if(schedule.firstAt+interval*(count-1)>now+maximumAge)fail('最后一次发放不能超过未来 180 天');
 }
 if(plans.filter(p=>p.status==='active'||p.status==='paused').length>=rewardScheduleLimits.maxActive)fail('最多保留 8 个待发或暂停的计划，请先取消旧计划');
 if(random&&plans.filter(p=>p.random&&(p.status==='active'||p.status==='paused')).length>=rewardScheduleLimits.maxRandom)fail('最多保留 2 个待发或暂停的每日随机红包计划');
 validateReward(s,a,reward,now);
 const window=random?firstRandomPacketWindow(schedule.random,now):undefined;
 // A legacy reader must not mistake a new-format random plan for an immediately due fixed plan.
 const plan:RewardSchedule={id:requestId,ownerId:a.id,createdAt:now,reward,firstAt:random?Number.MAX_SAFE_INTEGER:schedule.firstAt,interval,count,cursor:0,status:'active',history:[],...(window?{random:window}:{})};
 s.settings.rewardSchedules=[...plans,plan];refresh(s);
 record(s,a.id,plan,'rewardScheduleCreate','创建定时发放',now,{firstAt:dueAt(plan),interval,count,...(random?{random:schedule.random}:{})});
 return true;
}
function skip(s:State,plan:RewardSchedule,now:number,through:number,reason:string){
 const due=dueAt(plan),slots=through-plan.cursor;
 if(slots<=0)return;
 plan.history.push({at:now,due,status:'skipped',slots,reason});
 plan.cursor=through;
 if(plan.cursor>=plan.count)plan.status='finished';
 record(s,plan.ownerId,plan,'rewardScheduleSkip','跳过定时发放',now,{due,slots});
}
const throughNow=(plan:RewardSchedule,now:number)=>Math.min(plan.count,plan.interval?Math.floor((now-plan.firstAt)/plan.interval)+1:1);
function consumeRandom(plan:RewardSchedule,now:number,slots:number,sent=false){
 const r=plan.random!;
 const next={...r,slots:r.slots.slice(slots),sent:r.sent+(sent?1:0)};
 plan.cursor+=slots;
 plan.random=next.slots.length?next:followingRandomPacketWindow(next,now);
 // Indefinite plans retain bounded history; total sent is stored separately.
 plan.history=plan.history.slice(-24);
}
function skipRandom(s:State,plan:RewardSchedule,now:number,reason:string,includeCurrent:boolean){
 const stale=(due:number)=>due<=now&&(includeCurrent||!randomPacketStillValid(plan.random!,now,due));
 const due=dueAt(plan);
 let n=0;
 // At most the stored date and today's draw can contain past slots.
 for(let i=0;i<2&&stale(dueAt(plan));i++){
  const count=plan.random!.slots.filter(stale).length;
  consumeRandom(plan,now,count);n+=count;
 }
 if(!n)return;
 plan.history.push({at:now,due,status:'skipped',slots:n,reason});
 plan.history=plan.history.slice(-24);
 record(s,plan.ownerId,plan,'rewardScheduleSkip','跳过定时发放',now,{due,slots:n});
}
export function controlRewardSchedule(s:State,a:Account,input:Control,now:number){
 authorized(s,a);
 const original=s.settings.rewardSchedules?.find(p=>p.id===input.id);
 if(!original)fail('找不到这个定时计划');
 if(original.ownerId!==a.id&&input.operation!=='cancel')fail('原发布宗主已变更，只能取消这条计划');
 if(original.status==='finished'||original.status==='cancelled')fail('此计划已经结束');
 if(input.operation==='pause'&&original.status!=='active')fail('此计划已经暂停');
 if(input.operation==='resume'&&original.status!=='paused')fail('此计划未暂停');
 // Replace rather than mutating: the previous store snapshot may share the old plan and history.
 const plan={...original,history:original.history.slice()};
 s.settings.rewardSchedules=s.settings.rewardSchedules!.map(p=>p.id===plan.id?plan:p);
 if(input.operation==='cancel')plan.status='cancelled';
 else if(input.operation==='pause')plan.status='paused';
 else{
  // Restoring is not permission to send missed gifts now.
  if(plan.random){
   skipRandom(s,plan,now,'暂停期间未发放，不补发',true);
   plan.status='active';
  }else{
   if(dueAt(plan)<=now)skip(s,plan,now,throughNow(plan,now),'暂停期间未发放，不补发');
   if(plan.cursor<plan.count)plan.status='active';
  }
 }
 refresh(s);
 record(s,a.id,plan,'rewardScheduleControl',input.operation==='cancel'?'取消定时发放':input.operation==='pause'?'暂停定时发放':'恢复定时发放',now,{operation:input.operation,status:plan.status});
}
function writableCopy(s:State):State{
 // Reward actions modify settings, recipients, stock and append records; leave expensive historical rows shared.
 return {...s,settings:structuredClone(s.settings),players:structuredClone(s.players),treasureProducts:structuredClone(s.treasureProducts),treasureLedger:s.treasureLedger.slice(),treasureOrders:s.treasureOrders.slice(),audits:s.audits.slice()};
}

/** One plan per SQLite transaction: don't combine the write cost or failures of all active plans. */
export function settleRewardSchedule(previous:State,now:number,leaveOut?:(plan:RewardSchedule)=>boolean){
 const pending=(previous.settings.rewardSchedules??[]).filter(p=>p.status==='active'&&dueAt(p)<=now&&!leaveOut?.(p))
  .sort((a,b)=>dueAt(a)-dueAt(b)||a.id.localeCompare(b.id))[0];
 if(!pending)return null;
 const next=writableCopy(previous),plan=next.settings.rewardSchedules!.find(p=>p.id===pending.id)!;
 const planned=dueAt(plan),key='reward-schedule:'+plan.id+':'+plan.cursor;
 const window=plan.random;
 if(plan.random&&!randomPacketStillValid(plan.random,now,planned)){
  skipRandom(next,plan,now,'错过随机时点或已离开当日时段，不补发',false);
  refresh(next);return {state:next,key};
 }
 if(!plan.random&&now-planned>=grace){
  skip(next,plan,now,throughNow(plan,now),'超过 30 分钟未发放，不补发');
  refresh(next);return {state:next,key};
 }
 try{
  const owner=next.accounts.find(a=>a.id===plan.ownerId&&a.id===clubOwnerId(next));
  if(!owner)fail('原发布宗主已变更，未发放');
  authorized(next,owner);
  const {kind,...reward}=plan.reward,requestId=crypto.randomUUID();
  if(kind==='gift')treasureGiftPack(next,owner,{...reward,requestId},now);
  else redPacketSend(next,owner,{...reward,requestId},now);
  plan.history.push({at:now,due:planned,status:'sent'});
  if(plan.random)consumeRandom(plan,now,1,true);
  else if(++plan.cursor>=plan.count)plan.status='finished';
  record(next,owner.id,plan,'rewardScheduleSent','定时发放成功',now,{due:planned,rewardId:requestId});
  refresh(next);return {state:next,key,...(window?{readyAtCommit:(actual:number)=>randomPacketStillValid(window,actual,planned)}:{})};
 }catch(error){
  if(!(error instanceof DomainError||error instanceof z.ZodError))throw error;
  const clean=writableCopy(previous),failed=clean.settings.rewardSchedules!.find(p=>p.id===pending.id)!;
  const reason=error instanceof DomainError?error.message.replace(/^403: /,'').slice(0,200):'保存的发放内容已不适用，请重新创建计划';
  failed.status='paused';failed.history.push({at:now,due:planned,status:'failed',reason});if(failed.random)failed.history=failed.history.slice(-24);
  record(clean,failed.ownerId,failed,'rewardScheduleFailure','定时发放失败并暂停',now,{due:planned,reason});
  refresh(clean);return {state:clean,key};
 }
}
export function rewardScheduleView(s:State,a:Account){
 if(!isClubOwner(s,a))return [];
 return [...(s.settings.rewardSchedules??[])].reverse().map(plan=>{
  const {kind,...r}=plan.reward;
  const details=kind==='packet'&&'total'in r?`${r.total} ${r.currency==='pet'?'灵兽币':'羽币'} / ${r.count} 份`:
   'playerIds'in r?`${r.playerIds.length} 位球友${r.coins!==undefined?` · 每人 ${r.coins} ${r.currency==='pet'?'灵兽币':'羽币'}`:` · 每人 ${r.quantity??1} 件「${r.productId?s.treasureProducts.find(p=>p.id===r.productId)?.name??'已移除宝物':r.petItem?packPetItems[r.petItem]:r.talisman?talismanName(r.talisman):'赏赐'}」`}`:'';
  const playerIds='playerIds'in r?r.playerIds:[];
  // 灵兽币、灵宠道具的计划在灵宠园的宗主面板里列，其余（羽币、宝物、灵符）在宝阁。
  const pet=('currency'in r&&r.currency==='pet')||('petItem'in r&&!!r.petItem);
  return {id:plan.id,kind,title:titleOf(plan),details,status:plan.status,intervalHours:plan.interval/hour,count:plan.count,
   ...(plan.random?{random:{days:plan.random.days,perDay:plan.random.perDay,start:plan.random.start,end:plan.random.end}}:{}),
   sent:plan.random?.sent??plan.history.filter(h=>h.status==='sent').length,nextAt:plan.status==='active'||plan.status==='paused'?dueAt(plan):null,lastAt:plan.random?null:finalAt(plan),
   history:plan.history.slice().reverse(),playerIds,pet,canControl:plan.ownerId===a.id};
 });
}
