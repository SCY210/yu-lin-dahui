import {env} from 'cloudflare:workers';
import {getAppUser} from '../../../lib/auth';
import {duelEntry} from '../../../lib/pet-duel-entry';
import {readJsonBody,RequestError} from '../../../lib/request-body';
import {assertWriteRequest,writeErrorResponse} from '../../../lib/write-security';

/** 灵宠约战 (docs/PET_DUEL.md): a ticket into the duel's room. The challenger may wait there before the answer comes; the
 * other side once they have accepted. The ticket opens the room's WebSocket at /api/pet-duel/ws (lib/pet-duel-socket.ts). */
export const dynamic='force-dynamic';
export async function POST(req:Request){try{
 assertWriteRequest(req);
 const user=await getAppUser();if(!user)throw new RequestError('请先登录',401);
 const body=await readJsonBody(req,1024) as {duelId?:unknown;battleId?:unknown};
 const rooms=(env as Cloudflare.Env).PET_DUEL;if(!rooms)throw new RequestError('约战暂时不可用',503);
 const manual=typeof body?.battleId==='string';
 const id=manual?body.battleId:body?.duelId;
 if(typeof id!=='string'||id.length>80)throw new RequestError(manual?'斗法无效':'约战无效');
 const entry=await duelEntry(user,manual?{battleId:id}:{duelId:id});
 if(entry instanceof Response)return entry;
 if(entry.kind!==(manual?'battle':'duel'))throw new RequestError('进不了对战房间，请稍后重试',409);
 const room=rooms.get(rooms.idFromName(entry.id));
 const r=await room.fetch(manual?'https://pet-duel/battle':'https://pet-duel/ticket',{method:'POST',body:JSON.stringify(entry.payload)});
 if(!r.ok)throw new RequestError(manual?'进不了斗法房间，请稍后重试':'进不了对战房间，请稍后重试',409);
 const {token}=await r.json() as {token:string};
 return Response.json({token,url:`/api/pet-duel/ws?duel=${encodeURIComponent(entry.id)}&t=${token}`},{headers:{'Cache-Control':'no-store'}});
}catch(error){return writeErrorResponse(error)}}
