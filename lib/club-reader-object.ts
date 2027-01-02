import {DurableObject} from 'cloudflare:workers';
import {clubReadContext,clubFullRead} from './club-read';
import {clubWrite} from './club-write';
import {loadClubState} from './club-maintenance';
import {gameReads} from './club-games';
import {executeRewardSchedules} from './reward-schedule-sweep';
import {writeErrorResponse} from './write-security';
import {createClubHandler,createGameHandler,routeReader} from './club-services/http';

/** 计费按留在内存的时长算，不宜再长。平台自己也会收走一两分钟没人用的对象（docs/PERFORMANCE_BUDGET.md）。 */
export const keepWarm=3*60_000;

// 只在此处把服务装入 Cloudflare 的常驻对象。保留现有类名、绑定、实例及单一写入队列。
export class ClubReader extends DurableObject<Cloudflare.Env>{
 private readonly handle=routeReader(
  createClubHandler({
   read:async(req,user)=>clubFullRead(req,user,await clubReadContext(req,user)),
   write:clubWrite,sweep:executeRewardSchedules,error:writeErrorResponse,
   warm:()=>loadClubState({incremental:true,shared:true}),
  }),
  createGameHandler(gameReads,writeErrorResponse),
 );
 private idle:ReturnType<typeof setTimeout>|undefined;
 fetch(request:Request){
  // 没有请求约 10 秒后，常驻对象会被收走，整份宗门数据要重读。挂一个计时器，最后一次使用后能多留一分多钟。
  clearTimeout(this.idle);
  this.idle=setTimeout(()=>{this.idle=undefined},keepWarm);
  (this.idle as {unref?:()=>void}).unref?.();
  return this.handle(request);
 }
}
