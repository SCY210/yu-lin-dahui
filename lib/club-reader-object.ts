import {DurableObject} from 'cloudflare:workers';
import {clubReadContext,clubFullRead} from './club-read';
import {clubWrite} from './club-write';
import {gameReads} from './club-games';
import {executeRewardSchedules} from './reward-schedule-sweep';
import {writeErrorResponse} from './write-security';
import {createClubHandler,createGameHandler,routeReader} from './club-services/http';

// 只在此处把服务装入 Cloudflare 的常驻对象。保留现有类名、绑定、实例及单一写入队列。
export class ClubReader extends DurableObject<Cloudflare.Env>{
 private readonly handle=routeReader(
  createClubHandler({
   read:async(req,user)=>clubFullRead(req,user,await clubReadContext(req,user)),
   write:clubWrite,sweep:executeRewardSchedules,error:writeErrorResponse,
  }),
  createGameHandler(gameReads,writeErrorResponse),
 );
 fetch(request:Request){return this.handle(request)}
}
