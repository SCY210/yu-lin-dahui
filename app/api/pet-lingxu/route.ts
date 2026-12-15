import {getAppUser} from '../../../lib/auth';
import {loadClubState,loadClubStateForWrite} from '../../../lib/club-maintenance';
import {lingxuAction,lingxuRulesInput,type LingxuEvent,type LingxuRecord} from '../../../lib/domain/lingxu';
import {freshRecord,lingxuBuy,lingxuOffer,lingxuPets,lingxuRoll,lingxuStatus,refreshDay} from '../../../lib/domain/lingxu-play';
import {lingxuRulesOf} from '../../../lib/domain/lingxu';
import {isGuest} from '../../../lib/domain/guests';
import {isClubOwner} from '../../../lib/domain/ownership';
import type {State} from '../../../lib/domain/types';
import {cleanExpiredRateLimits,consumeRateLimit,trustedClientIP} from '../../../lib/rate-limit';
import {readJsonBody,RequestError} from '../../../lib/request-body';
import {raw,save} from '../../../lib/store';
import {madridDateTime,madridEpoch} from '../../../lib/time-planning';
import {assertWriteRequest,releaseRejectedWriteBody,writeErrorResponse} from '../../../lib/write-security';

/** 灵墟寻宝 (docs/LINGXU.md)：GET 看棋盘，POST 掷骰子、买骰子、和游方商人买卖、换带去的灵宠，宗主还能改骰子规则。
 * 每位球友一条记录（pet_lingxu），和灵兽币流水、灵宠道具在同一个乐观版本事务里保存，失败重读再来，不会重复发奖。 */
export const dynamic='force-dynamic';
const json=(d:unknown)=>Response.json(d,{headers:{'Cache-Control':'no-store'}});
const secureRandom=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
function clockOf(now:number){
 const day=madridDateTime(now).slice(0,10),tomorrow=new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString().slice(0,10);
 return {day,now,resetAt:madridEpoch(tomorrow+'T00:00')};
}
function member(s:State,userId:string){
 const a=s.accounts.find(x=>x.id===userId),p=s.players.find(x=>x.id===a?.playerId);
 if(!a||!p?.enabled||isGuest(s,p.id))throw new RequestError('只有已启用的正式球友可以去灵墟寻宝',403);
 return {account:a,player:p};
}
async function stored(player:string){
 const row=await raw().prepare('SELECT payload FROM pet_lingxu WHERE player_id=?').bind(player).first<{payload:string}>();
 return row?{text:row.payload,rec:JSON.parse(row.payload) as LingxuRecord}:null;
}
const upsert=(player:string,rec:LingxuRecord)=>raw().prepare('INSERT INTO pet_lingxu(player_id,payload) VALUES(?,?) ON CONFLICT(player_id) DO UPDATE SET payload=excluded.payload').bind(player,JSON.stringify(rec));
/** 只动自己这条记录（第一次进来、新的一天送骰子、换灵宠）：按原来的内容条件更新，被别的写入抢先就不写，下次再说。 */
async function writeRow(player:string,old:string|null,rec:LingxuRecord){
 const text=JSON.stringify(rec);
 const r=old===null?await raw().prepare('INSERT INTO pet_lingxu(player_id,payload) VALUES(?,?) ON CONFLICT(player_id) DO NOTHING').bind(player,text).run()
  :await raw().prepare('UPDATE pet_lingxu SET payload=? WHERE player_id=? AND payload=?').bind(text,player,old).run();
 return (r.meta?.changes??0)>0;
}

export async function GET(){try{
 const u=await getAppUser();if(!u)throw new RequestError('请先登录',401);
 const state=await loadClubState({incremental:true,shared:true}),{player,account}=member(state,u.userId),clock=clockOf(Date.now());
 const row=await stored(player.id),rules=lingxuRulesOf(state);
 const rec=refreshDay(row?.rec??freshRecord(secureRandom,clock.day),clock.day,rules);
 if(!row||JSON.stringify(rec)!==row.text)await writeRow(player.id,row?.text??null,rec);
 // 并发的第一次进来可能各自生成一张棋盘：以存下来的那张为准
 const kept=row?rec:(await stored(player.id))?.rec??rec;
 return json(lingxuStatus(state,player,kept,clock,undefined,isClubOwner(state,account)));
}catch(error){return writeErrorResponse(error)}}

export async function POST(req:Request){try{
 assertWriteRequest(req);
 const u=await getAppUser();if(!u)throw new RequestError('请先登录',401);
 await cleanExpiredRateLimits();
 await consumeRateLimit('pet-lingxu-ip:'+trustedClientIP(req),120,60000);
 await consumeRateLimit('pet-lingxu:'+u.userId,40,60000);
 const cmd=lingxuAction.parse(await readJsonBody(req,4096));
 if(cmd.actor&&cmd.actor!==u.userId)throw new RequestError('登录账号已切换，请重新打开灵墟寻宝',409);
 for(let attempt=0;attempt<5;attempt++){
  const {state:s,previous}=await loadClubStateForWrite('petLingxu'),{player,account}=member(s,u.userId),clock=clockOf(Date.now()),now=clock.now;
  const row=await stored(player.id),rules=lingxuRulesOf(s);
  let rec=refreshDay(row?.rec??freshRecord(secureRandom,clock.day),clock.day,rules),ev:LingxuEvent|undefined,key:string;
  if(cmd.action==='pet'){
   const pet=lingxuPets(player,now).find(x=>x.id===cmd.petId);if(!pet)throw new RequestError('只能带背包里已破壳、没被羁押的灵宠',400);
   rec={...rec,petId:pet.id};
   // 按读到的内容条件写：中间刚掷过骰子就重来，不能用旧记录盖掉
   if(!await writeRow(player.id,row?.text??null,rec))continue;
   return json(lingxuStatus(s,player,rec,clock,undefined,isClubOwner(s,account)));
  }
  if(cmd.action==='rules'){
   if(!isClubOwner(s,account))throw new RequestError('只有宗主可以改灵墟寻宝的规则',403);
   const before=rules,after=lingxuRulesInput.parse(cmd.rules);
   s.settings.lingxu=after;
   s.audits.push({id:crypto.randomUUID(),at:now,actor:account.id,action:'petLingxuRules',reason:`灵墟寻宝规则：每天送 ${after.freePerDay} 个、最多攒 ${after.hold} 个、${after.price} 灵兽币一个、每天最多买 ${after.buyPerDay} 个`,changes:{before,after}});
   key='pet-lingxu-rules:'+crypto.randomUUID();
  }else{
   // 同一个请求重发：已经记下了，直接回这一次的结果
   const done=rec.log.find(e=>e.id===cmd.requestId);
   if(done)return json(lingxuStatus(s,player,rec,clock,done,isClubOwner(s,account)));
   if(cmd.action==='roll')({rec,ev}=lingxuRoll(s,player,account.id,rec,cmd.requestId,now,secureRandom));
   else if(cmd.action==='buy')({rec,ev}=lingxuBuy(s,player,account.id,rec,cmd.count,cmd.requestId,now));
   else ({rec,ev}=lingxuOffer(s,player,account.id,rec,cmd.accept,cmd.requestId,now));
   key='pet-lingxu:'+cmd.requestId;
  }
  try{
   // 记录和流水、道具同一个事务：抢输了重读最新的宗门和记录再来
   await save(s,key,previous,[upsert(player.id,rec)]);
   return json(lingxuStatus(s,player,rec,clock,ev,isClubOwner(s,account)));
  }catch(error){if(!String(error).includes('UNIQUE constraint failed: commits'))throw error}
 }
 throw new RequestError('同时操作较多，请重试',409);
}catch(error){return writeErrorResponse(error)}finally{await releaseRejectedWriteBody(req)}}

