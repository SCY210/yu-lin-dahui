import {z} from 'zod';
import {current,encode,membership,tarnCommand,type TarnVersions,type TarnRules,type TarnState} from './tarn-session';
import {loadClubState} from './club-maintenance';
import {committed,raw,save} from './store';
import {RequestError} from './request-body';
import {petFruitItem,type PetHolding} from './domain/pet-catalog';
import {bagPets} from './domain/pet-storage';
import {potionHoldLimit} from './domain/pet-battle-rules';
import {wisdomHoldLimit} from './domain/pet-skills';
import {tarnPet} from './tarn-roster';
import * as T from './domain/tarn';
import {initialTarnRewards,type TarnRewards} from './domain/tarn-rewards';

const version='tarn-1';
function game(state:TarnState){
 const s=state as T.State;
 if(!Array.isArray(s.counts)||s.counts.length!==6||!Array.isArray(s.wins)||s.wins.length!==3)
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
 current:version,rules:new Map([[version,play]]),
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
 z.object({type:z.literal('buy'),item:z.enum(['fruit','heal','learn','firefly','sun']),price:z.number().int().positive(),week:z.number().int(),id:z.string().uuid()}).strict()
]);
const mismatch=()=>new RequestError('副本进度已变化，请重新同步',409);
async function roster(userId:string){
 const row=await raw().prepare(`SELECT json_object('items',p.payload->'$.pets.items','carry',p.payload->'$.pets.carry',
  'nest',p.payload->'$.pets.nest','guards',p.payload->'$.pets.guards') AS holding,
  json_extract(c.payload,'$.petStudio') AS studio,json_extract(c.payload,'$.tarnRewards') AS rewards
  ${membership}`).bind(userId).first<{holding:string;studio:string|null;rewards:string|null}>();
 if(!row)throw new RequestError('仅已启用的正式球友可以进入副本',403);
 const pets=bagPets(JSON.parse(row.holding) as PetHolding),studio=JSON.parse(row.studio??'null')??undefined;
 const now=Date.now();
 const rewards:TarnRewards=row.rewards?JSON.parse(row.rewards):initialTarnRewards;
 return {pets:pets.map(p=>tarnPet(p,studio,now)).filter((p):p is T.RosterPet=>!!p),rewards};
}
async function manage(userId:string,cmd:z.infer<typeof change>){
 const {player,payload,record}=await current(userId);
 if(!record||record.rules!==version)throw mismatch();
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
 if(await committed(request))return;
 if(!T.buy(s,cmd))throw new RequestError('月羽不足、已达限额或兑换条件已变，请同步后重试',409);
 const previous=await loadClubState({incremental:true,shared:true});
 const member=previous.players.find(p=>p.id===player);
 if(!member?.enabled||!previous.accounts.some(a=>a.id===userId&&a.playerId===player))throw mismatch();
 const h={...member.pets,items:member.pets?.items??[],potions:{...member.pets?.potions}};
 if(cmd.item==='fruit'){
  if((h.fruits??0)>=petFruitItem.holdLimit)throw new RequestError('灵果已满，请先使用',409);
  h.fruits=(h.fruits??0)+1;
 }else if(cmd.item==='heal'||cmd.item==='learn'){
  const item=cmd.item==='heal'?'heal':'wisdom';
  if((h.potions[item]??0)>=(item==='heal'?potionHoldLimit:wisdomHoldLimit))throw new RequestError('储物戒中该丹药已满，请先使用',409);
  h.potions[item]=(h.potions[item]??0)+1;
 }
 const item=T.shop.find(x=>x.id===cmd.item)!;
 const next={...previous,players:item.limit?previous.players.map(p=>p===member?{...p,pets:h}:p):previous.players,
  audits:[...previous.audits,{id:crypto.randomUUID(),actor:userId,at:Date.now(),action:'tarnExchange',reason:'月羽小筑兑换'+item.name,
   changes:{playerId:player,item:item.id,cost:item.price,requestId:cmd.id}}]};
 // 个人余额、周限额、背包和回执必须同时成功。发生并发时，整个批次一起回滚。
 const guard=raw().prepare(`INSERT INTO settings(id,payload) VALUES(?,CASE WHEN
  (SELECT payload FROM settings WHERE id=?) IS ? AND EXISTS(SELECT 1 ${membership} AND p.id=?)
  THEN ? ELSE NULL END) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload`)
  .bind(key,key,payload,userId,player,encode(record));
 try{await save(next,request,previous,[guard])}catch(e){
  if(!/UNIQUE constraint failed: commits\.|NOT NULL constraint failed: settings.payload/.test(String(e)))throw e;
  if(!await committed(request))throw mismatch();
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
