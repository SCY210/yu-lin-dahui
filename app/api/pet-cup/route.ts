import {env} from 'cloudflare:workers';
import {getAppUser} from '../../../lib/auth';
import {loadClubState} from '../../../lib/club-maintenance';
import {cupGameSetup,cupOf} from '../../../lib/domain/pet-cup';
import {readJsonBody,RequestError} from '../../../lib/request-body';
import {assertWriteRequest,writeErrorResponse} from '../../../lib/write-security';

/** 灵宠大赛 (docs/PET_CUP.md)：一局淘汰赛的房间票。两边排阵结束后，第一张票开房（lib/pet-duel-room.ts /cup），开房即开打；
 * 其他已启用的正式球友拿到的是观战票。阵容和种子只交给房间，绝不回给浏览器。 */
export const dynamic='force-dynamic';
export async function POST(req:Request){try{
 assertWriteRequest(req);
 const user=await getAppUser();if(!user)throw new RequestError('请先登录',401);
 const body=await readJsonBody(req,1024) as {matchId?:unknown;n?:unknown};
 if(typeof body?.matchId!=='string'||body.matchId.length>20||typeof body.n!=='number'||!Number.isInteger(body.n))throw new RequestError('比赛无效');
 const rooms=(env as Cloudflare.Env).PET_DUEL;if(!rooms)throw new RequestError('对战房间暂时不可用',503);
 const s=await loadClubState({incremental:true,shared:true}),now=Date.now();
 const playerId=s.accounts.find(a=>a.id===user.userId)?.playerId,p=s.players.find(x=>x.id===playerId);
 if(!p?.enabled)throw new RequestError('只有已启用的正式球友能进大赛房间',403);
 const c=cupOf(s);if(!c)throw new RequestError('现在没有灵宠大赛',404);
 const setup=cupGameSetup(s,c,body.matchId,body.n,now,true);
 if(!setup)throw new RequestError('这一局还没到开打的时候',409);
 const duelId=`cup:${c.id}:${body.matchId}:${body.n}`;
 const r=await rooms.get(rooms.idFromName(duelId)).fetch('https://pet-duel/cup',{method:'POST',body:JSON.stringify({...setup,playerId:p.id})});
 if(!r.ok)throw new RequestError('进不了大赛房间，请稍后重试',409);
 const {token}=await r.json() as {token:string};
 return Response.json({token,url:`/api/pet-duel/ws?duel=${encodeURIComponent(duelId)}&t=${token}`,watch:!setup.players.includes(p.id)},{headers:{'Cache-Control':'no-store'}});
}catch(error){return writeErrorResponse(error)}}
