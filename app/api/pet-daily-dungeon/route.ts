import {z} from 'zod';
import {getAppUser} from '../../../lib/auth';
import {loadClubState,loadClubStateForWrite} from '../../../lib/club-maintenance';
import {createDungeonTicket,dungeonClock,dungeonReward,dungeonStatus,type DungeonRecord} from '../../../lib/domain/pet-daily-dungeon';
import {manualFight,type ManualMove} from '../../../lib/domain/pet-manual-battle';
import {isGuest} from '../../../lib/domain/guests';
import {appendTreasureLedger} from '../../../lib/domain/treasure-ledger';
import type {State} from '../../../lib/domain/types';
import {cleanExpiredRateLimits,consumeRateLimit,trustedClientIP} from '../../../lib/rate-limit';
import {readJsonBody,RequestError} from '../../../lib/request-body';
import {raw,save} from '../../../lib/store';
import {assertWriteRequest,releaseRejectedWriteBody,writeErrorResponse} from '../../../lib/write-security';

export const dynamic='force-dynamic';
const json=(d:unknown)=>Response.json(d,{headers:{'Cache-Control':'no-store'}});
const id=z.string().uuid();
const actor=z.string().min(1).max(200).optional();
const move=z.discriminatedUnion('type',[z.object({type:z.literal('skill'),skill:z.string().min(1).max(40)}).strict(),z.object({type:z.literal('forfeit')}).strict()]);
const payload=z.discriminatedUnion('action',[
 z.object({action:z.literal('enter'),scenario:z.enum(['mist','tower','woods']),actor}).strict(),
 z.object({action:z.literal('finish'),ticket:id,moves:z.array(move).min(1).max(55),actor}).strict(),
]);
function member(s:State,userId:string){
 const a=s.accounts.find(x=>x.id===userId),p=s.players.find(x=>x.id===a?.playerId);
 if(!a||!p?.enabled||isGuest(s,p.id))throw new RequestError('只有已启用的正式球友可以参加暮羽异闻',403);
 return {user:a.id,player:p.id};
}
async function stored(player:string){
 const row=await raw().prepare('SELECT payload FROM pet_daily_dungeon WHERE player_id=?').bind(player).first<{payload:string}>();
 return row?JSON.parse(row.payload) as DungeonRecord:null;
}
export async function GET(){try{
 const u=await getAppUser();if(!u)throw new RequestError('请先登录',401);
 const state=await loadClubState({incremental:true,shared:true}),{player}=member(state,u.userId),row=await stored(player);
 return json(dungeonStatus(dungeonClock(Date.now(),state.settings.petDungeonHours?.windows),row));
}catch(error){return writeErrorResponse(error)}}
export async function POST(req:Request){try{
 assertWriteRequest(req);
 const u=await getAppUser();if(!u)throw new RequestError('请先登录',401);
 await cleanExpiredRateLimits();
 await consumeRateLimit('pet-dungeon-ip:'+trustedClientIP(req),100,60000);
 await consumeRateLimit('pet-dungeon:'+u.userId,24,60000);
 const cmd=payload.parse(await readJsonBody(req,8192));
 if(cmd.actor&&cmd.actor!==u.userId)throw new RequestError('登录账号已切换，请重新打开副本',409);
 for(let attempt=0;attempt<5;attempt++){
  const {state:s,previous}=await loadClubStateForWrite('petDailyDungeon'),{player,user}=member(s,u.userId),now=Date.now(),clock=dungeonClock(now,s.settings.petDungeonHours?.windows);
  const old=await stored(player),row=old?.day===clock.day?old:null;
  let next:DungeonRecord,key:string;
  if(cmd.action==='enter'){
   // 已发回执按开场时的截止继续；关门或改表后仅禁止创建新回执。
   if(row?.ticket&&row.ticket.expires>now)return json(dungeonStatus(clock,row));
   if(!clock.open)throw new RequestError(clock.windows.length?'暮羽异闻现在未开放':'暮羽异闻已暂停入场',409);
   const ticket=createDungeonTicket(cmd.scenario,clock);
   next={...row,day:clock.day,ticket};
   key='pet-dungeon-enter:'+ticket.id;
  }else{
   if(row?.last?.id===cmd.ticket||row?.won?.id===cmd.ticket)return json(dungeonStatus(clock,row));
   const t=row?.ticket;
   if(!row||!t||t.id!==cmd.ticket||t.expires<=now)throw new RequestError('入场回执已失效，请回到副本入口',409);
   let won=false;
   try{
    const fight=manualFight([t.ally],[t.enemy],t.seed,t.version,cmd.moves as ManualMove[]);
    if(!fight.end)throw new RequestError('挑战尚未结束，不能领取奖励',409);
    won=fight.end.winner===0;
   }catch(error){if(error instanceof RequestError)throw error;throw new RequestError('出招记录无效，请重试这场挑战',400)}
   const result={id:t.id,scenario:t.scenario,won,reward:won&&!row.won?dungeonReward:0};
   next={day:row.day,last:result,...(row.won||won?{won:row.won??result}:{})};
   key='pet-dungeon-finish:'+t.id;
   if(result.reward)appendTreasureLedger(s,{playerId:player,actor:user,at:now,kind:'prize',reason:'暮羽异闻首通',requestId:key,delta:result.reward});
  }
  try{
   // The receipt and the wallet share one optimistic D1 revision transaction; losing
   // racing writes are retried from both the newest club and receipt snapshots.
   await save(s,key,previous,[raw().prepare('INSERT INTO pet_daily_dungeon(player_id,payload) VALUES(?,?) ON CONFLICT(player_id) DO UPDATE SET payload=excluded.payload').bind(player,JSON.stringify(next))]);
   return json(dungeonStatus(clock,next));
  }catch(error){if(!String(error).includes('UNIQUE constraint failed: commits'))throw error}
 }
 throw new RequestError('同时操作较多，请重试',409);
}catch(error){return writeErrorResponse(error)}finally{await releaseRejectedWriteBody(req)}}
