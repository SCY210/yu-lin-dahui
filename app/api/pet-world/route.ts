import {getAppUser} from '../../../lib/auth';
import {loadClubState,loadClubStateForWrite} from '../../../lib/club-maintenance';
import {isGuest} from '../../../lib/domain/guests';
import {isClubOwner} from '../../../lib/domain/ownership';
import {petBuff} from '../../../lib/domain/pet-battle';
import {madridWeek} from '../../../lib/domain/pet-buffs';
import {worldAction,worldOnly,worldRulesInput,worldRulesOf,defaultWorldRules,type WorldAction,type WorldEvent,type WorldRecord,type WorldRules} from '../../../lib/domain/pet-world';
import {currentWorld,freshWorld,worldBrew,worldBuy,worldClaim,worldBasis,worldStep,worldUsed,worldDeco,worldExpand,worldFeed,worldForage,worldGame,worldHarvest,worldMark,worldPets,worldPlace,worldPlant,worldStatus,worldWater,type WorldClock} from '../../../lib/domain/pet-world-play';
import type {State} from '../../../lib/domain/types';
import {cleanExpiredRateLimits,consumeRateLimit,trustedClientIP} from '../../../lib/rate-limit';
import {readJsonBody,RequestError} from '../../../lib/request-body';
import {raw,save} from '../../../lib/store';
import {madridDateTime,madridEpoch} from '../../../lib/time-planning';
import {assertWriteRequest,releaseRejectedWriteBody,writeErrorResponse} from '../../../lib/write-security';

/** 灵兽世界 (docs/PET_WORLD.md)：GET 在进入和跨日时读取，POST 只结算动作，不轮询。每位球友一条记录（pet_world）。
 * 种、浇、收、采集点、地标、小游戏结算、领取暂存、摆摆件、换跟着的灵宠只按原内容条件写这一行，不取宗门的写入副本、不保存宗门主数据；
 * 买种子、扩灵田、买摆件、喂灵田果、炼丹、服丹和宗主改规则才在同一个乐观版本事务里写记录、灵兽币流水和灵宠道具，抢输了重读再来。 */
export const dynamic='force-dynamic';
const json=(d:unknown)=>Response.json(d,{headers:{'Cache-Control':'no-store'}});
const secureRandom=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
const dayAfter=(day:string,n:number)=>new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
// 只复用马德里民用日的边界，不缓存个人进度。用当地日期求下一个周一，夏令时不能直接加 24 小时。
let calendar:Omit<WorldClock,'now'>|undefined;
function clockOf(now:number):WorldClock{
 const day=madridDateTime(now).slice(0,10);
 if(calendar?.day!==day){
  const weekday=new Date(day+'T00:00:00Z').getUTCDay()||7;
  calendar={day,week:madridWeek(now),resetAt:madridEpoch(dayAfter(day,1)+'T00:00'),weekResetAt:madridEpoch(dayAfter(day,8-weekday)+'T00:00')};
 }
 return {...calendar,now};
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
/** 在跨账本的原子批次中也比较个人存档。直接 UPDATE 影响零行不会让 D1 回滚。
 * 同一语句内比较旧原文（新玩家比较 NULL），不相等时由现有的 payload NOT NULL 约束
 * 中止整个事务。批次回滚后连同余额、药品和个人记录一起重读，避免后写覆盖先写。 */
const checkedWorld=(player:string,old:string|null,rec:WorldRecord)=>raw().prepare(
 'INSERT INTO pet_world(player_id,payload) VALUES(?, CASE WHEN (SELECT payload FROM pet_world WHERE player_id=?) IS ? THEN ? END) ON CONFLICT(player_id) DO UPDATE SET payload=excluded.payload'
).bind(player,player,old,JSON.stringify(rec));

type StepCommand=Exclude<WorldAction,{action:'pet'|'buy'|'brew'|'expand'|'feed'|'deco'|'rules'|'use'}>;
function step(cmd:StepCommand,rec:WorldRecord,player:string,rules:WorldRules,clock:WorldClock){
 const id=cmd.requestId,now=clock.now;
 switch(cmd.action){
  case 'plant':return worldPlant(rec,cmd.plots,cmd.crop,id,now);
  case 'water':return worldWater(rec,cmd.plots,id,now);
  case 'harvest':return worldHarvest(rec,cmd.plots,id,now);
  case 'forage':return worldForage(rec,player,cmd.spot,id,clock,secureRandom);
  case 'mark':return worldMark(rec,cmd.mark,id,now);
  case 'game':return worldGame(rec,rules,cmd.game,cmd.score,cmd.ms,id,now,secureRandom,cmd.level);
  case 'place':return worldPlace(rec,cmd.deco,cmd.on,id,now);
  case 'claim':return worldClaim(rec,cmd.game,cmd.parcel,!!cmd.release,id,now);
 }
}
function isStep(cmd:WorldAction):cmd is StepCommand{return cmd.action!=='pet'&&worldOnly(cmd.action)}

/** 只在登录身份、本人存档、宗门版本和马德里日期都对得上时返回增量。
 * 登录和两道限流仍逐次执行。用服务端账号和绑定球员做主键连接，临时来宾没有自己的绑定账号。
 * 规则只从库中取。不同版本、旧客户端、多窗口、重复请求和重试都走完整校验。 */
async function fastStep(userId:string,base:string,cmd:StepCommand){
 const row=await raw().prepare(`SELECT p.id AS playerId, w.payload AS payload,
  json_extract(s.payload,'$.petWorld') AS rules,(SELECT COALESCE(MAX(revision),0) FROM commits) AS revision
  FROM accounts a JOIN players p ON p.id=json_extract(a.payload,'$.playerId')
  JOIN settings s ON s.id='club' LEFT JOIN pet_world w ON w.player_id=p.id
  WHERE a.id=? AND json_extract(a.payload,'$.id')=a.id AND json_extract(p.payload,'$.id')=p.id
  AND json_type(p.payload,'$.enabled')='true'`).bind(userId)
  .first<{playerId:string;payload:string|null;revision:number;rules:string|null}>();
 if(!row)return;
 const clock=clockOf(Date.now()),rec=currentWorld(row.payload?JSON.parse(row.payload) as WorldRecord:freshWorld(),clock);
 if(base!==worldBasis(row.revision,rec,clock)||rec.log.some(e=>e.id===cmd.requestId))return;
 const rules:WorldRules=row.rules?worldRulesInput.parse(JSON.parse(row.rules)) as WorldRules:defaultWorldRules;
 const next=step(cmd,rec,row.playerId,rules,clock);
 if(next.rec!==rec&&!await writeRow(row.playerId,row.payload,next.rec))return;
 return json({...worldStep(row.playerId,row.revision,rules,next.rec,clock),patch:true,last:next.ev});
}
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
 const base=req.headers.get('x-pet-world-base');
 if(base&&cmd.actor===u.userId&&isStep(cmd)){
  const reply=await fastStep(u.userId,base,cmd);
  if(reply)return reply;
 }
 if(cmd.action==='pet'||isStep(cmd)){
  // 完整回退只加载一次共享宗门快照，抢输了只重读自己的存档。
  const s=await loadClubState({incremental:true,shared:true}),{player,account}=member(s,u.userId),owner=isClubOwner(s,account);
  for(let attempt=0;attempt<5;attempt++){
   const clock=clockOf(Date.now()),now=clock.now,row=await stored(player.id);
   let rec=currentWorld(row?.rec??freshWorld(),clock),ev:WorldEvent|undefined;
   if(cmd.action==='pet'){
    if(!worldPets(player,now).some(x=>x.id===cmd.petId))throw new RequestError('只能带背包里已破壳、没被羁押的灵宠',400);
    if(rec.petId===cmd.petId)return json(worldStatus(s,player,rec,clock,undefined,owner));
    rec={...rec,petId:cmd.petId,seq:(rec.seq??0)+1};
   }else{
    // 同一个请求重发：已经记下了，直接回这一次的结果
    const done=rec.log.find(e=>e.id===requestId);
    if(done)return json(worldStatus(s,player,rec,clock,done,owner));
    const next=step(cmd,rec,player.id,worldRulesOf(s),clock);
    if(next.rec===rec)return json(worldStatus(s,player,rec,clock,next.ev,owner));
    rec=next.rec;ev=next.ev;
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
   // 老版页面没有数量字段，仍按它已提示的方式直接服下时效丹。新版明确传数量，五种都先存。
   else if(cmd.action==='brew')({rec,ev}=worldBrew(s,player,rec,cmd.pill,requestId,now,cmd.count,cmd.count===undefined));
   else if(cmd.action==='use'){
    petBuff(s,account,{kind:cmd.pill,useHeld:true,requestId},now);
    ({rec,ev}=worldUsed(rec,cmd.pill,requestId,now));
   }
   else throw new RequestError('不认识的动作',400);
   key='pet-world:'+requestId;
  }
  try{
   // 记录和流水、道具同一个事务：抢输了重读最新的宗门和记录再来
   await save(s,key,previous,cmd.action==='rules'?[]:[checkedWorld(player.id,row?.text??null,rec)]);
   return json(worldStatus(s,player,rec,clock,ev,owner));
  }catch(error){if(!/UNIQUE constraint failed: commits|NOT NULL constraint failed: pet_world\.payload/.test(String(error)))throw error}
 }
 throw new RequestError('同时操作较多，请重试',409);
}catch(error){return writeErrorResponse(error)}finally{await releaseRejectedWriteBody(req)}}
