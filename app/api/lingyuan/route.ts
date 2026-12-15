import {env} from 'cloudflare:workers';
import {z} from 'zod';
import {getAppUser} from '../../../lib/auth';
import {loadClubState,loadClubStateForWrite} from '../../../lib/club-maintenance';
import {elementOf} from '../../../lib/domain/lingyuan';
import {lingyuanRulesInput,lingyuanRulesOf,ticketCount,ticketsOn,type TicketRecord} from '../../../lib/domain/lingyuan-tickets';
import {isGuest} from '../../../lib/domain/guests';
import {isClubOwner} from '../../../lib/domain/ownership';
import {petInfo} from '../../../lib/domain/pet-catalog';
import {petCoinBalance,appendPetLedger} from '../../../lib/domain/treasure-ledger';
import {lingxuPets} from '../../../lib/domain/lingxu-play';
import {fightStage} from '../../../lib/domain/pet-health';
import type {State} from '../../../lib/domain/types';
import {roundChoices,ticketRaced,ticketWrite,type PetChoice,type RoomInfo} from '../../../lib/lingyuan-room';
import {cleanExpiredRateLimits,consumeRateLimit,trustedClientIP} from '../../../lib/rate-limit';
import {readJsonBody,RequestError} from '../../../lib/request-body';
import {raw,save} from '../../../lib/store';
import {madridDateTime} from '../../../lib/time-planning';
import {assertWriteRequest,releaseRejectedWriteBody,writeErrorResponse} from '../../../lib/write-security';

/** 灵园争霸 (docs/LINGYUAN.md)：GET 看开着的桌子和自己的灵园帖；POST 开桌、入座（拿进房的票）、买帖子，宗主改奖励。
 * 桌上的一切在房间里（lib/lingyuan-room.ts），这里只发票和管帖子。 */
export const dynamic='force-dynamic';
const json=(d:unknown)=>Response.json(d,{headers:{'Cache-Control':'no-store'}});
const actor=z.string().min(1).max(200).optional();
const input=z.discriminatedUnion('action',[
 z.object({action:z.literal('create'),maxRounds:z.number().int(),actor}).strict(),
 z.object({action:z.literal('join'),room:z.string().uuid(),actor}).strict(),
 z.object({action:z.literal('buy'),count:z.number().int().min(1).max(20),requestId:z.string().uuid(),actor}).strict(),
 z.object({action:z.literal('rules'),rules:lingyuanRulesInput,actor}).strict(),
]);
const ns=()=>{const n=(env as Cloudflare.Env).LINGYUAN;if(!n)throw new RequestError('灵园争霸暂时不可用',503);return n};
const room=(id:string)=>ns().get(ns().idFromName(id));
const dayOf=(t:number)=>madridDateTime(t).slice(0,10);
function member(s:State,userId:string){
 const a=s.accounts.find(x=>x.id===userId),p=s.players.find(x=>x.id===a?.playerId);
 if(!a||!p?.enabled||isGuest(s,p.id))throw new RequestError('只有已启用的正式球友可以玩灵园争霸',403);
 return {account:a,player:p};
}
async function stored(player:string){
 const row=await raw().prepare('SELECT payload FROM pet_lingyuan WHERE player_id=?').bind(player).first<{payload:string}>();
 return row?{text:row.payload,rec:JSON.parse(row.payload) as TicketRecord}:null;
}
/** 能带上桌的灵宠：背包里已破壳、没被羁押的，最多 12 只 */
function petsOf(p:State['players'][number],now:number):PetChoice[]{
 return lingxuPets(p,now).slice(0,12).map(x=>{const info=petInfo(x.kind);return {id:x.id,kind:x.kind,stage:fightStage(x)!,name:x.name??info?.name??'灵宠',el:elementOf(info?.element)}});
}
async function status(s:State,player:State['players'][number],canEdit:boolean){
 const now=Date.now(),rec=ticketsOn((await stored(player.id))?.rec,dayOf(now)),rules=lingyuanRulesOf(s);
 let rooms:RoomInfo[]=[];
 try{const r=await room('hall').fetch('https://lingyuan/hall/list');if(r.ok)rooms=await r.json() as RoomInfo[]}catch{/* list unavailable: still playable by link */}
 return {me:player.id,tickets:ticketCount(rec),freeUsed:rec.freeUsed,boughtToday:rec.boughtToday,rewardsLeft:Math.max(0,rules.rewardGames-rec.rewarded),
  rules,balance:petCoinBalance(s,player.id),rooms,roundChoices,...(canEdit?{canEdit:true}:{})};
}

export async function GET(){try{
 const u=await getAppUser();if(!u)throw new RequestError('请先登录',401);
 const s=await loadClubState({incremental:true,shared:true}),{player,account}=member(s,u.userId);
 return json(await status(s,player,isClubOwner(s,account)));
}catch(error){return writeErrorResponse(error)}}

export async function POST(req:Request){try{
 assertWriteRequest(req);
 const u=await getAppUser();if(!u)throw new RequestError('请先登录',401);
 await cleanExpiredRateLimits();
 await consumeRateLimit('lingyuan-ip:'+trustedClientIP(req),120,60000);
 await consumeRateLimit('lingyuan:'+u.userId,30,60000);
 const cmd=input.parse(await readJsonBody(req,4096));
 if(cmd.actor&&cmd.actor!==u.userId)throw new RequestError('登录账号已切换，请重新打开灵园争霸',409);
 if(cmd.action==='create'||cmd.action==='join'){
  const s=await loadClubState({incremental:true,shared:true}),{player}=member(s,u.userId),now=Date.now();
  const me={playerId:player.id,name:player.name,pets:petsOf(player,now)};
  if(cmd.action==='create'){
   if(!roundChoices.includes(cmd.maxRounds))throw new RequestError('局数不对',400);
   const id=crypto.randomUUID(),r=await room(id).fetch('https://lingyuan/open',{method:'POST',body:JSON.stringify({id,maxRounds:cmd.maxRounds,player:me})});
   if(!r.ok)throw new RequestError('开桌失败，请重试',503);
   return json({room:id,...await r.json() as object});
  }
  const r=await room(cmd.room).fetch('https://lingyuan/ticket',{method:'POST',body:JSON.stringify({player:me})}),out=await r.json() as {error?:string};
  if(!r.ok)throw new RequestError(out.error??'进不去这一桌',r.status===404?404:409);
  return json({room:cmd.room,...out});
 }
 for(let attempt=0;attempt<5;attempt++){
  const {state:s,previous}=await loadClubStateForWrite('petLingyuan'),{player,account}=member(s,u.userId),now=Date.now(),rules=lingyuanRulesOf(s);
  let statements:D1PreparedStatement[]=[],key:string;
  if(cmd.action==='rules'){
   if(!isClubOwner(s,account))throw new RequestError('只有宗主可以改灵园争霸的奖励',403);
   const after=lingyuanRulesInput.parse(cmd.rules);
   s.settings.lingyuan=after;
   s.audits.push({id:crypto.randomUUID(),at:now,actor:account.id,action:'petLingyuanRules',reason:`灵园争霸：帖子 ${after.ticketPrice} 灵兽币，每天最多买 ${after.buyPerDay} 张，名次奖励 ${after.rewards.join('/')}，每天前 ${after.rewardGames} 局有奖励`,changes:{before:rules,after}});
   key='lingyuan-rules:'+crypto.randomUUID();
  }else{
   // 同一个请求重发：已经买过了
   if(s.treasureLedger.some(r=>r.playerId===player.id&&r.requestId==='lingyuan-buy:'+cmd.requestId))return json(await status(s,player,isClubOwner(s,account)));
   const row=await stored(player.id),rec=ticketsOn(row?.rec,dayOf(now));
   if(rec.boughtToday+cmd.count>rules.buyPerDay)throw new RequestError(rules.buyPerDay?`今天最多买 ${rules.buyPerDay} 张，还能买 ${Math.max(0,rules.buyPerDay-rec.boughtToday)} 张`:'现在不能买灵园帖',400);
   const cost=rules.ticketPrice*cmd.count;
   if(petCoinBalance(s,player.id)<cost)throw new RequestError(`灵兽币不够：${cmd.count} 张要 ${cost}`,400);
   appendPetLedger(s,{playerId:player.id,delta:-cost,kind:'redeem',reason:`灵园争霸：买 ${cmd.count} 张灵园帖`,actor:account.id,at:now,requestId:'lingyuan-buy:'+cmd.requestId});
   statements=ticketWrite(player.id,row?.text??null,{...rec,bought:rec.bought+cmd.count,boughtToday:rec.boughtToday+cmd.count});
   key='lingyuan-buy:'+cmd.requestId;
  }
  try{await save(s,key,previous,statements);return json(await status(s,player,isClubOwner(s,account)))}
  catch(error){if(!ticketRaced(error))throw error}
 }
 throw new RequestError('同时操作较多，请重试',409);
}catch(error){return writeErrorResponse(error)}finally{await releaseRejectedWriteBody(req)}}
