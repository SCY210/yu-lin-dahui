import {env} from 'cloudflare:workers';
import type {AppUser} from './auth';
import {kindHeader,userHeader} from './club-reader';
import {loadClubState} from './club-maintenance';
import {sharedRealmLedger} from './club-view-shared';
import {duelMatchBlock} from './domain/pet-duel';
import {duelsOf,liveDuel} from './domain/pet-duel-store';
import {countedGames} from './domain/pets';
import {RequestError} from './request-body';
import {writeErrorResponse} from './write-security';

type Input={size:1|2|3}|{battleId:string}|{duelId:string};
export const duelEntryKind='duel-entry';
const answered='X-Club-Duel-Entry';

// 只核对入场资格，保留原来的状态维护、账号查找和时钟判断。组队与签票仍由大厅或房间处理。
async function prepare(userId:string,input:Input){
 const s=await loadClubState({incremental:true,shared:true});
 const playerId=s.accounts.find(a=>a.id===userId)?.playerId,now=Date.now();
 if('size' in input){
  const p=s.players.find(x=>x.id===playerId),size=input.size;
  const games=p&&Object.isFrozen(s)?countedGames(s,sharedRealmLedger(s,now).byPlayer.get(p.id)):undefined;
  const why=duelMatchBlock(s,p,size,now,games);
  if(why||!p)throw new RequestError(why??'只有已启用的正式球友能约战',409);
  return {kind:'match' as const,payload:{playerId:p.id,name:p.name,size}};
 }
 if('battleId' in input){
  const me=s.players.find(p=>p.id===playerId),m=me?.pets?.manual;
  if(!me||!m||m.id!==input.battleId)throw new RequestError('这场斗法已经打完了',404);
  const names=[me.name,s.players.find(p=>p.id===m.targetId)?.name??''];
  return {kind:'battle' as const,id:'battle:'+m.id,payload:{battleId:m.id,playerId:me.id,names,attackers:m.attackers,defenders:m.defenders,seed:m.seed,v:m.v,...(m.field?{field:m.field}:{})}};
 }
 const d=duelsOf(s).find(x=>x.id===input.duelId);
 if(!d||!playerId||(d.from!==playerId&&d.to!==playerId))throw new RequestError('没有这场约战',404);
 if(!liveDuel(d,now)||(d.status==='invited'&&d.to===playerId))throw new RequestError('这场约战已经结束或还没接受',409);
 const players=[d.from,d.to],names=players.map(id=>s.players.find(p=>p.id===id)?.name??'');
 return {kind:'duel' as const,id:d.id,payload:{duelId:d.id,playerId,players,names,size:d.size}};
}
type Entry=Awaited<ReturnType<typeof prepare>>;

// 仅供内部绑定。阵容与随机种子只能转交房间，绝不能作为成功响应返回浏览器。
export async function answerDuelEntry(req:Request,user:AppUser){
 let res:Response;
 try{res=Response.json(await prepare(user.userId,await req.json() as Input))}
 catch(error){res=writeErrorResponse(error)}
 res.headers.set(answered,'1');
 return res;
}
export async function duelEntry(user:AppUser,input:Input):Promise<Entry|Response>{
 const ns=(env as Cloudflare.Env).CLUB_READER;
 if(ns)try{
  const headers=new Headers({[userHeader]:encodeURIComponent(JSON.stringify({userId:user.userId})),[kindHeader]:duelEntryKind,'Content-Type':'application/json'});
  const request=new Request('https://club-reader/duel-entry',{method:'POST',headers,body:JSON.stringify(input)});
  const res=await ns.get(ns.idFromName('club')).fetch(request);
  if(res.headers.get(answered)==='1'){
   if(res.ok)return await res.json() as Entry;
   const error=new Response(res.body,res);error.headers.delete(answered);return error;
  }
  await res.body?.cancel();
 }catch{console.warn('Club reader unavailable; check duel entry in the Worker')}
 // 旧对象或传输失败时仍然核对全部资格。到此尚未申请任何票据。
 return prepare(user.userId,input);
}
