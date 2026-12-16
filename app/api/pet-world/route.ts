import {getAppUser} from '../../../lib/auth';
import {loadClubState,loadClubStateForWrite} from '../../../lib/club-maintenance';
import {isGuest} from '../../../lib/domain/guests';
import {isClubOwner} from '../../../lib/domain/ownership';
import {madridWeek} from '../../../lib/domain/pet-buffs';
import {worldAction,worldOnly,worldRulesInput,worldRulesOf,type WorldEvent,type WorldRecord,type WorldRules} from '../../../lib/domain/pet-world';
import {currentWorld,freshWorld,worldBrew,worldBuy,worldDeco,worldExpand,worldFeed,worldForage,worldGame,worldHarvest,worldMark,worldPets,worldPlace,worldPlant,worldStatus,worldWater,type WorldClock} from '../../../lib/domain/pet-world-play';
import type {State} from '../../../lib/domain/types';
import {cleanExpiredRateLimits,consumeRateLimit,trustedClientIP} from '../../../lib/rate-limit';
import {readJsonBody,RequestError} from '../../../lib/request-body';
import {raw,save} from '../../../lib/store';
import {madridDateTime,madridEpoch} from '../../../lib/time-planning';
import {assertWriteRequest,releaseRejectedWriteBody,writeErrorResponse} from '../../../lib/write-security';

/** 灵兽世界 (docs/PET_WORLD.md)：GET 进世界读一次，POST 做动作，不轮询。每位球友一条记录（pet_world）。
 * 种、浇、收、采集点、地标、小游戏结算、摆摆件、换跟着的灵宠只按原内容条件写这一行，不取宗门的写入副本、不保存宗门主数据；
 * 买种子、扩灵田、买摆件、喂灵田果、炼丹和宗主改规则才在同一个乐观版本事务里写记录、灵兽币流水和灵宠道具，抢输了重读再来。 */
export const dynamic='force-dynamic';
const json=(d:unknown)=>Response.json(d,{headers:{'Cache-Control':'no-store'}});
const secureRandom=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
const dayAfter=(day:string,n:number)=>new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
function clockOf(now:number):WorldClock{
 const day=madridDateTime(now).slice(0,10),week=madridWeek(now);
 // 下周一零点（马德里）：往后找到第一天周数变了的
 let k=1;while(k<7&&madridWeek(madridEpoch(dayAfter(day,k)+'T12:00'))===week)k++;
 return {day,week,now,resetAt:madridEpoch(dayAfter(day,1)+'T00:00'),weekResetAt:madridEpoch(dayAfter(day,k)+'T00:00')};
}
function member(s:State,userId:string){
 const a=s.accounts.find(x=>x.id===userId),p=s.players.find(x=>x.id===a?.playerId);
 if(!a||!p?.enabled||isGuest(s,p.id))throw new RequestError('只有已启用的正式球友可以进灵兽世界',403);
 return {account:a,player:p};
}
async function stored(player:string){
 const row=await raw().prepare('SELECT payload FROM pet_world WHERE player_id=?').bind(player).first<{payload:string}>();
 return row?{text:row.payload,rec:JSON.parse(row.payload) as WorldRecord}:null;
}
const upsert=(player:string,rec:WorldRecord)=>raw().prepare('INSERT INTO pet_world(player_id,payload) VALUES(?,?) ON CONFLICT(player_id) DO UPDATE SET payload=excluded.payload').bind(player,JSON.stringify(rec));
/** 只动自己这条记录：按读到的内容条件写，被别的写入抢先就不写，重读再来。 */
async function writeRow(player:string,old:string|null,rec:WorldRecord){
 const text=JSON.stringify(rec);
 const r=old===null?await raw().prepare('INSERT INTO pet_world(player_id,payload) VALUES(?,?) ON CONFLICT(player_id) DO NOTHING').bind(player,text).run()
  :await raw().prepare('UPDATE pet_world SET payload=? WHERE player_id=? AND payload=?').bind(text,player,old).run();
 return (r.meta?.changes??0)>0;
}
/** 过期的限流记录顺手清一批：大约十次请求清一次就够，不必每个动作都多一次删除（灵兽世界的动作比别处密）。 */
const tidyRateLimits=()=>Math.random()<.1?cleanExpiredRateLimits():Promise.resolve();
const rulesText=(r:WorldRules)=>`灵兽世界规则：小游戏每天 ${r.gamesPerDay} 次有奖励、每只灵宠每天吃 ${r.fedPerDay} 个灵田果、扩田 ${r.plots.join('/')} 灵兽币`;

/** 进世界读一次。没有记录的不在这里建：第一次有结果的动作才写。 */
export async function GET(){try{
 const u=await getAppUser();if(!u)throw new RequestError('请先登录',401);
 const state=await loadClubState({incremental:true,shared:true}),{player,account}=member(state,u.userId),clock=clockOf(Date.now());
 const row=await stored(player.id);
 return json(worldStatus(state,player,currentWorld(row?.rec??freshWorld(),clock),clock,undefined,isClubOwner(state,account)));
}catch(error){return writeErrorResponse(error)}}

export async function POST(req:Request){try{
 assertWriteRequest(req);
 const u=await getAppUser();if(!u)throw new RequestError('请先登录',401);
 await tidyRateLimits();
 await consumeRateLimit('pet-world-ip:'+trustedClientIP(req),180,60000);
 await consumeRateLimit('pet-world:'+u.userId,60,60000);
 const cmd=worldAction.parse(await readJsonBody(req,4096));
 if(cmd.actor&&cmd.actor!==u.userId)throw new RequestError('登录账号已切换，请重新进入灵兽世界',409);
 const requestId='requestId' in cmd?cmd.requestId:'';
 if(worldOnly(cmd.action)){
  // 只读共享的宗门快照（认人、读规则），不取写入副本，也不保存宗门；抢输了只重读自己这一行，宗门快照读一次就够
  const s=await loadClubState({incremental:true,shared:true}),{player,account}=member(s,u.userId),owner=isClubOwner(s,account);
  for(let attempt=0;attempt<5;attempt++){
   const clock=clockOf(Date.now()),now=clock.now,row=await stored(player.id);
   let rec=currentWorld(row?.rec??freshWorld(),clock),ev:WorldEvent|undefined;
   if(cmd.action==='pet'){
    if(!worldPets(player,now).some(x=>x.id===cmd.petId))throw new RequestError('只能带背包里已破壳、没被羁押的灵宠',400);
    rec={...rec,petId:cmd.petId};
   }else{
    // 同一个请求重发：已经记下了，直接回这一次的结果
    const done=rec.log.find(e=>e.id===requestId);
    if(done)return json(worldStatus(s,player,rec,clock,done,owner));
    if(cmd.action==='plant')({rec,ev}=worldPlant(rec,cmd.plots,cmd.crop,requestId,now));
    else if(cmd.action==='water')({rec,ev}=worldWater(rec,cmd.plots,requestId,now));
    else if(cmd.action==='harvest')({rec,ev}=worldHarvest(rec,cmd.plots,requestId,now));
    else if(cmd.action==='forage')({rec,ev}=worldForage(rec,player.id,cmd.spot,requestId,clock,secureRandom));
    else if(cmd.action==='mark')({rec,ev}=worldMark(rec,cmd.mark,requestId,now));
    else if(cmd.action==='game')({rec,ev}=worldGame(rec,worldRulesOf(s),cmd.game,cmd.score,cmd.ms,requestId,now,secureRandom,cmd.level));
    else if(cmd.action==='place')({rec,ev}=worldPlace(rec,cmd.deco,cmd.on,requestId,now));
   }
   if(!await writeRow(player.id,row?.text??null,rec))continue;
   return json(worldStatus(s,player,rec,clock,ev,owner));
  }
  throw new RequestError('同时操作较多，请重试',409);
 }
 for(let attempt=0;attempt<5;attempt++){
  const {state:s,previous}=await loadClubStateForWrite('petWorld'),{player,account}=member(s,u.userId),clock=clockOf(Date.now()),now=clock.now;
  const row=await stored(player.id),owner=isClubOwner(s,account);
  let rec=currentWorld(row?.rec??freshWorld(),clock),ev:WorldEvent|undefined,key:string;
  if(cmd.action==='rules'){
   // 只有宗主：副宗主也不行
   if(!owner)throw new RequestError('只有宗主可以改灵兽世界的规则',403);
   const before=worldRulesOf(s),after=worldRulesInput.parse(cmd.rules) as WorldRules;
   s.settings.petWorld=after;
   s.audits.push({id:crypto.randomUUID(),at:now,actor:account.id,action:'petWorldRules',reason:rulesText(after),changes:{before,after}});
   key='pet-world-rules:'+crypto.randomUUID();
  }else{
   const done=rec.log.find(e=>e.id===requestId);
   if(done)return json(worldStatus(s,player,rec,clock,done,owner));
   if(cmd.action==='buy')({rec,ev}=worldBuy(s,player,account.id,rec,cmd.crop,cmd.count,cmd.price,requestId,now));
   else if(cmd.action==='expand')({rec,ev}=worldExpand(s,player,account.id,rec,cmd.price,requestId,now));
   else if(cmd.action==='deco')({rec,ev}=worldDeco(s,player,account.id,rec,cmd.deco,cmd.price,requestId,now));
   else if(cmd.action==='feed')({rec,ev}=worldFeed(s,player,rec,cmd.petId,cmd.crop,cmd.count,requestId,now));
   else if(cmd.action==='brew')({rec,ev}=worldBrew(s,player,rec,cmd.pill,requestId,now));
   else throw new RequestError('不认识的动作',400);
   key='pet-world:'+requestId;
  }
  try{
   // 记录和流水、道具同一个事务：抢输了重读最新的宗门和记录再来
   await save(s,key,previous,[upsert(player.id,rec)]);
   return json(worldStatus(s,player,rec,clock,ev,owner));
  }catch(error){if(!String(error).includes('UNIQUE constraint failed: commits'))throw error}
 }
 throw new RequestError('同时操作较多，请重试',409);
}catch(error){return writeErrorResponse(error)}finally{await releaseRejectedWriteBody(req)}}
