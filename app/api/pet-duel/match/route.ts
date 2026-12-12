import {env} from 'cloudflare:workers';
import {getAppUser} from '../../../../lib/auth';
import {loadClubState} from '../../../../lib/club-maintenance';
import {duelMatchBlock} from '../../../../lib/domain/pet-duel';
import {readJsonBody,RequestError} from '../../../../lib/request-body';
import {assertWriteRequest,writeErrorResponse} from '../../../../lib/write-security';

/** 约战匹配 (docs/PET_DUEL.md, lib/pet-duel-lobby.ts). GET: how many are looking right now, for each size. POST {size}: a
 * ticket into the lobby, for a member who may duel now; it opens the lobby's WebSocket at /api/pet-duel/match-ws. */
export const dynamic='force-dynamic';
const lobby=()=>{const ns=(env as Cloudflare.Env).PET_DUEL_LOBBY;if(!ns)throw new RequestError('约战暂时不可用',503);return ns.get(ns.idFromName('lobby'))};
export async function GET(){try{
 if(!await getAppUser())throw new RequestError('请先登录',401);
 const r=await lobby().fetch('https://pet-duel/count');
 return Response.json(await r.json(),{headers:{'Cache-Control':'no-store'}});
}catch(error){return writeErrorResponse(error)}}
export async function POST(req:Request){try{
 assertWriteRequest(req);
 const user=await getAppUser();if(!user)throw new RequestError('请先登录',401);
 const body=await readJsonBody(req,512) as {size?:unknown};
 const size=body?.size;if(size!==1&&size!==2&&size!==3)throw new RequestError('约战只能比 1～3 只');
 // the shared maintained state, read only (2026-12-12): no full read and decode of the club for each duel step
 const room=lobby(),s=await loadClubState({incremental:true,shared:true}),playerId=s.accounts.find(a=>a.id===user.userId)?.playerId,p=s.players.find(x=>x.id===playerId);
 const why=duelMatchBlock(s,p,size,Date.now());if(why||!p)throw new RequestError(why??'只有已启用的正式球友能约战',409);
 const r=await room.fetch('https://pet-duel/ticket',{method:'POST',body:JSON.stringify({playerId:p.id,name:p.name,size})});
 if(!r.ok)throw new RequestError('进不了匹配大厅，请稍后重试',409);
 const {token}=await r.json() as {token:string};
 return Response.json({url:`/api/pet-duel/match-ws?t=${token}`},{headers:{'Cache-Control':'no-store'}});
}catch(error){return writeErrorResponse(error)}}
