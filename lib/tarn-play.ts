import {z} from 'zod';
import {current,encode,membership,tarnCommand,type TarnVersions,type TarnRules,type TarnState} from './tarn-session';
import {loadClubState} from './club-maintenance';
import {raw,save} from './store';
import {RequestError} from './request-body';
import {petFruitItem,petPeachItem,type PetHolding} from './domain/pet-catalog';
import {bagPets} from './domain/pet-storage';
import {potionHoldLimit} from './domain/pet-battle-rules';
import {wisdomHoldLimit} from './domain/pet-skills';
import {tarnPet} from './tarn-roster';
import * as T from './domain/tarn';
import {exchangeGoods,exchangeIds,exchangeLimits,initialTarnExchange,permanent,type ExchangeId,type TarnExchange} from './domain/tarn-exchange';
import {fiveRewards,type TarnRewards} from './domain/tarn-rewards';

const version='tarn-2',legacy='tarn-1';
function game(state:TarnState){
 const s=state as T.State;
 if(!Array.isArray(s.counts)||s.counts.length!==6||!Array.isArray(s.wins)||![3,T.zones.length].includes(s.wins.length))
  throw new RequestError('副本存档版本不匹配',409);
 return s;
}
const play:TarnRules={
 fee:T.cost,pets:{},byId:true,fresh:T.fresh,
 refresh:s=>T.refresh(game(s)),
 begin:(s,tide,at,random,rewards)=>T.begin(game(s),tide,at,random,rewards),
 choose:(r,pick)=>T.choose(r as T.Run,pick),
 advance:(r,id,random)=>T.advance(r as T.Run,id,random),
 finish:(s,random,at)=>T.finish(game(s),random,at)
};
export const tarnVersions:TarnVersions={
 // 前三境的出招、奇遇与奖励算法没变，旧局按原 zone 和入潭快照重演。新局只走 tarn-2。
 current:version,rules:new Map([[version,play],[legacy,play]]),
 publicProfile:s=>T.profile(T.refresh({...game(s)})),
 lockLoadout(state,member,v,studio,now){
  const s=game(state),items=bagPets(member.pets);
  function load(id:string){
   const pet=items.find(p=>p.id===id);
   return pet&&tarnPet(pet,studio,now);
  }
  const lead=load(s.lead),ally=s.ally?load(s.ally):null;
  if(v!==version||!lead||s.ally&&(!ally||ally.id===lead.id))return false;
  s.team=ally?{lead,ally}:{lead};return true;
 }
};
const change=z.discriminatedUnion('type',[
 z.object({type:z.literal('wear'),equipped:z.array(z.number().int().min(0).max(5)).max(2),aura:z.enum(['','luna','firefly','sun'])}).strict(),
 z.object({type:z.literal('buy'),item:z.enum(exchangeIds),price:z.number().int().min(1).max(exchangeLimits.price),
  week:z.number().int(),exchangeRevision:z.number().int().nonnegative().safe().optional(),id:z.string().uuid()}).strict()
]);
const mismatch=()=>new RequestError('副本进度已变化，请重新同步',409);
async function roster(userId:string){
 const row=await raw().prepare(`SELECT json_object('items',p.payload->'$.pets.items','carry',p.payload->'$.pets.carry',
  'nest',p.payload->'$.pets.nest','guards',p.payload->'$.pets.guards') AS holding,
  json_extract(c.payload,'$.petStudio') AS studio,json_extract(c.payload,'$.tarnRewards') AS rewards,
  json_extract(c.payload,'$.tarnExchange') AS catalog
  ${membership}`).bind(userId).first<{holding:string;studio:string|null;rewards:string|null;catalog:string|null}>();
 if(!row)throw new RequestError('仅已启用的正式球友可以进入副本',403);
 const pets=bagPets(JSON.parse(row.holding) as PetHolding),studio=JSON.parse(row.studio??'null')??undefined;
 const now=Date.now();
 const rewards:TarnRewards=fiveRewards(row.rewards?JSON.parse(row.rewards):undefined);
 const exchange:TarnExchange=row.catalog?JSON.parse(row.catalog):initialTarnExchange;
 return {pets:pets.map(p=>tarnPet(p,studio,now)).filter((p):p is T.RosterPet=>!!p),rewards,exchange};
}
type Order=Extract<z.infer<typeof change>,{type:'buy'}>;
/** 用提交键同时定位新兑换的审计回执，重发只核对原订单，不再按新货架扣款。旧回执沿用原有幂等键。 */
async function bought(request:string,cmd:Order){
 const row=await raw().prepare('SELECT a.payload AS receipt FROM commits c LEFT JOIN audits a ON a.id=c.key WHERE c.key=?')
  .bind(request).first<{receipt:string|null}>();
 if(!row)return false;
 if(row.receipt){
  const {changes}=JSON.parse(row.receipt);
  if(changes.item!==cmd.item||changes.cost!==cmd.price||changes.week!==cmd.week||changes.exchangeRevision!==(cmd.exchangeRevision??0))
   throw new RequestError('兑换编号已用于其他订单，请核对已兑记录',409);
 }
 return true;
}
/** 不改共享快照；丹药兑入储物戒，不代为服用或解除每周使用限制。 */
function deliver(held:PetHolding|undefined,id:ExchangeId):PetHolding{
 const h={...held,items:held?.items??[]},name=exchangeGoods[id].name;
 const add=(count=0,limit=Number.MAX_SAFE_INTEGER)=>{
  if(count>=limit)throw new RequestError(name+'已满，请先使用',409);
  return count+1;
 };
 switch(id){
  case 'fruit':return {...h,fruits:add(h.fruits,petFruitItem.holdLimit)};
  case 'peach':return {...h,peaches:add(h.peaches,petPeachItem.holdLimit)};
  case 'break':return {...h,breaks:add(h.breaks)};
  case 'heal':case 'revive':case 'learn':{
   const kind=id==='learn'?'wisdom':id;
   return {...h,potions:{...h.potions,[kind]:add(h.potions?.[kind],kind==='wisdom'?wisdomHoldLimit:potionHoldLimit)}};
  }
  default:throw mismatch();
 }
}
async function manage(userId:string,cmd:z.infer<typeof change>){
 const {player,payload,record}=await current(userId);
 if(!record||!tarnVersions.rules.has(record.rules))throw mismatch();
 const s=game(record.state),key='tarn:v1:'+player;
 T.refresh(s);
 if(cmd.type==='wear'){
  if(!T.wear(s,cmd))throw new RequestError('暂时不能更换羽印或光环',409);
  const updated=await raw().prepare(`UPDATE settings SET payload=? WHERE id=? AND payload=?
   AND EXISTS(SELECT 1 ${membership} AND p.id=?) RETURNING id`).bind(encode(record),key,payload,userId,player).first();
  if(!updated)throw mismatch();
  return;
 }
 const request='tarn:buy:'+player+':'+cmd.id;
 if(await bought(request,cmd))return;
 const previous=await loadClubState({incremental:true,shared:true});
 const member=previous.players.find(p=>p.id===player);
 if(!member?.enabled||!previous.accounts.some(a=>a.id===userId&&a.playerId===player))throw mismatch();
 const exchange=previous.settings.tarnExchange??initialTarnExchange;
 if(exchange.revision!==(cmd.exchangeRevision??0))throw new RequestError('月羽小筑已更新，请按新货架重新选择',409);
 if(!T.buy(s,cmd,exchange))throw new RequestError('月羽不足、已达限额或兑换条件已变，请核对后重试',409);
 const name=exchangeGoods[cmd.item].name;
 const next={...previous,players:permanent(cmd.item)?previous.players:
  previous.players.map(p=>p===member?{...p,pets:deliver(p.pets,cmd.item)}:p),
  audits:[...previous.audits,{id:request,actor:userId,at:Date.now(),action:'tarnExchange',reason:'月羽小筑兑换'+name,
   changes:{playerId:player,item:cmd.item,cost:cmd.price,requestId:cmd.id,week:cmd.week,exchangeRevision:exchange.revision}}]};
 // 个人余额、周限额、背包和回执必须同时成功。发生并发时，整个批次一起回滚。
 const guard=raw().prepare(`INSERT INTO settings(id,payload) VALUES(?,CASE WHEN
  (SELECT payload FROM settings WHERE id=?) IS ? AND EXISTS(SELECT 1 ${membership} AND p.id=?
   AND COALESCE(json_extract(c.payload,'$.tarnExchange.revision'),0)=?)
  THEN ? ELSE NULL END) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload`)
  .bind(key,key,payload,userId,player,exchange.revision,encode(record));
 try{await save(next,request,previous,[guard])}catch(e){
  if(!/UNIQUE constraint failed: commits\.|NOT NULL constraint failed: settings.payload/.test(String(e)))throw e;
  if(!await bought(request,cmd))throw mismatch();
 }
}
export async function playTarn(userId:string,rawBody:unknown){
 const body=z.object({actor:z.string().min(1).max(200),command:z.object({type:z.string()}).passthrough(),price:z.number().optional()}).strict().parse(rawBody);
 if(body.actor!==userId)throw new RequestError('登录账号已切换，请重新打开副本',409);
 const {type}=body.command;
 if(type==='enter'&&body.price!==T.cost)throw new RequestError('入潭费用已变化，请刷新',409);
 const menu=type==='buy'||type==='wear';
 if(menu)await manage(userId,change.parse(body.command));
 const message={actor:userId,command:menu?{type:'resume'}:body.command};
 const state=await tarnCommand({userId},message,tarnVersions);
 const options=type==='resume'?await roster(userId):undefined;
 return {state,...options,at:Date.now()};
}
