import {env} from 'cloudflare:workers';
import {getAppUser} from '../../../lib/auth';
import {loadClubState} from '../../../lib/club-maintenance';
import {duelsOf,liveDuel} from '../../../lib/domain/pet-duel-store';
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
 if(typeof body?.battleId==='string'){
  // 自己出招的斗法（2026-12-13）：只有出征的本人能进，房间第一次打开时拿到双方和种子（lib/pet-duel-room.ts）
  if(body.battleId.length>80)throw new RequestError('斗法无效');
  const s=await loadClubState({incremental:true,shared:true}),playerId=s.accounts.find(a=>a.id===user.userId)?.playerId,me=s.players.find(p=>p.id===playerId),m=me?.pets?.manual;
  if(!me||!m||m.id!==body.battleId)throw new RequestError('这场斗法已经打完了',404);
  const names=[me.name,s.players.find(p=>p.id===m.targetId)?.name??''] as [string,string],id='battle:'+m.id;
  const r=await rooms.get(rooms.idFromName(id)).fetch('https://pet-duel/battle',{method:'POST',body:JSON.stringify({battleId:m.id,playerId:me.id,names,attackers:m.attackers,defenders:m.defenders,seed:m.seed,v:m.v})});
  if(!r.ok)throw new RequestError('进不了斗法房间，请稍后重试',409);
  const {token}=await r.json() as {token:string};
  return Response.json({token,url:`/api/pet-duel/ws?duel=${encodeURIComponent(id)}&t=${token}`},{headers:{'Cache-Control':'no-store'}});
 }
 if(typeof body?.duelId!=='string'||body.duelId.length>80)throw new RequestError('约战无效');
 // the shared maintained state, read only (2026-12-12): no full read and decode of the club for each duel step
 const s=await loadClubState({incremental:true,shared:true}),account=s.accounts.find(a=>a.id===user.userId),playerId=account?.playerId,now=Date.now();
 const d=duelsOf(s).find(x=>x.id===body.duelId);
 if(!d||!playerId||(d.from!==playerId&&d.to!==playerId))throw new RequestError('没有这场约战',404);
 if(!liveDuel(d,now)||(d.status==='invited'&&d.to===playerId))throw new RequestError('这场约战已经结束或还没接受',409);
 const names=[d.from,d.to].map(id=>s.players.find(p=>p.id===id)?.name??'') as [string,string];
 const room=rooms.get(rooms.idFromName(d.id));
 const r=await room.fetch('https://pet-duel/ticket',{method:'POST',body:JSON.stringify({duelId:d.id,playerId,players:[d.from,d.to],names,size:d.size})});
 if(!r.ok)throw new RequestError('进不了对战房间，请稍后重试',409);
 const {token}=await r.json() as {token:string};
 return Response.json({token,url:`/api/pet-duel/ws?duel=${encodeURIComponent(d.id)}&t=${token}`},{headers:{'Cache-Control':'no-store'}});
}catch(error){return writeErrorResponse(error)}}
