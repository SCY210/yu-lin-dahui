import type {ClubActor} from './storage';
import type {ClubWriteBody} from './commands';
import type {DuelEntry,DuelInput} from './games';
import {clubPartsHeader,clubRefreshHeader} from '../contracts/club-parts';
import {kindHeader,userHeader,writerHeader,duelEntryKind,duelHeader,rewardSweepKind,warmKind,type ClubReadKind,type ReaderTargets} from './protocol';

function headersFor(kind:string,user:Pick<ClubActor,'userId'>){
 return new Headers({[userHeader]:encodeURIComponent(JSON.stringify(user)),[kindHeader]:kind});
}
// 老会话有时没有邮箱或登录名。只传处理器使用的字段，空值不影响账号及登录方式的校验。
type Session=Pick<ClubActor,'userId'|'method'|'displayName'>&Partial<Pick<ClubActor,'username'|'email'>>;
function clubIdentity({userId,method,displayName,username=null,email=''}:Session):ClubActor{
 return {userId,method,displayName,username,email};
}

// 不依赖具体宿主；注入两个调用函数即可独立放置游戏查询。已确认的业务错误不能触发第二次写入。
export function createReaderClient(targets:ReaderTargets){
 async function read(kind:ClubReadKind,req:Request,user:Session){
  const headers=headersFor(kind,kind==='club'?clubIdentity(user):{userId:user.userId});
  const parts=req.headers.get(clubPartsHeader);
  if(kind==='club'&&parts!==null)headers.set(clubPartsHeader,parts);
  const send=kind==='club'?targets.club:targets.games;
  const url=new URL(req.url);
  if(kind!=='club'){
   const playerId=url.searchParams.get('playerId');
   url.search='';
   if(kind==='garden'&&playerId!==null)url.searchParams.set('playerId',playerId);
  }
  const result=await send(new Request(url,{headers}));
  return new Response(result.body,result);
 }
 async function write(user:Session,body:ClubWriteBody,req:Request){
  const headers=headersFor('write',clubIdentity(user));
  headers.set('Content-Type','application/json');
  const refresh=req.headers.get(clubRefreshHeader),parts=req.headers.get(clubPartsHeader);
  if(body.actor===user.userId&&refresh&&refresh.length<=2048&&parts&&parts.length<=8194){
   headers.set(clubRefreshHeader,refresh);headers.set(clubPartsHeader,parts);
  }
  const done=await targets.club(new Request(req.url,{method:'POST',headers,body:JSON.stringify(body)}));
  if(done.headers.get(writerHeader)!=='1'){await done.body?.cancel();return null}
  const out=new Response(done.body,done);out.headers.delete(writerHeader);return out;
 }
 async function duel(userId:string,input:DuelInput):Promise<DuelEntry|Response|null>{
  const headers=headersFor(duelEntryKind,{userId});
  headers.set('Content-Type','application/json');
  const result=await targets.games(new Request('https://club-reader/duel-entry',{method:'POST',headers,body:JSON.stringify(input)}));
  if(result.headers.get(duelHeader)!=='1'){await result.body?.cancel();return null}
  if(result.ok)return await result.json() as DuelEntry;
  const error=new Response(result.body,result);error.headers.delete(duelHeader);return error;
 }
 async function sweep(){
  const req=new Request('https://club-reader.internal/reward-schedule',{method:'POST',headers:{[kindHeader]:rewardSweepKind}});
  const answer=await targets.club(req);
  // 投递情况未知时等下一次定时检查，绝不在调用端再次发奖。
  if(answer.status!==204){await answer.body?.cancel();throw new Error('定时发放留待下次检查')}
 }
 /** 提前把宗门数据读进常驻对象，不返回任何资料。失败时随后的正常读取照旧。 */
 async function warm(user:Session){
  const answer=await targets.club(new Request('https://club-reader.internal/warm',{method:'POST',headers:headersFor(warmKind,clubIdentity(user))}));
  await answer.body?.cancel();
 }
 return {read,write,duel,sweep,warm};
}
