import type {ClubActor} from './storage';
import type {ClubWriteBody} from './commands';
import type {DuelInput,GameReads} from './games';
import {month} from '../domain/types';
import {clubRefreshHeader,clubReceiptHeader,clubPartsHeader,clubPartsVersion} from '../contracts/club-parts';
import {duelEntryKind,duelHeader,kindHeader,rewardSweepKind,warmKind,userHeader,writerHeader,isClubExport,type Transport} from './protocol';

type Failure=(error:unknown)=>Response;
type ClubHandlers={
 read:(req:Request,user:ClubActor)=>Promise<Response>;
 write:(user:ClubActor,body:ClubWriteBody,url:string)=>Promise<Response>;
 sweep:(now:number)=>Promise<boolean>;
 error:Failure;
};
const invalid=()=>new Response('bad request',{status:400});

// 这些入口只供已验证的服务间调用。身份来自网关，不接受公开请求直接访问。
function actor(req:Request):Pick<ClubActor,'userId'>|null{
 const text=req.headers.get(userHeader);
 if(!text)return null;
 try{
  const user=JSON.parse(decodeURIComponent(text));
  return typeof user?.userId==='string'&&user.userId?user:null;
 }catch{return null}
}

function isClubActor(user:Pick<ClubActor,'userId'>|null):user is ClubActor{
  return !!user&&'method' in user&&(user.method==='password'||user.method==='chatgpt')&&
   'username' in user&&(typeof user.username==='string'||user.username===null)&&
   'displayName' in user&&typeof user.displayName==='string'&&'email' in user&&typeof user.email==='string';
}

export function createGameHandler(games:GameReads,error:Failure):Transport{
 return async req=>{
  const kind=req.headers.get(kindHeader),user=actor(req);
  if(!user)return invalid();
  if(kind===duelEntryKind&&req.method==='POST'){
   // 资格数据只交给房间签票，不能直接返回浏览器。
   let out:Response;
   try{out=Response.json(await games.duel(user.userId,await req.json() as DuelInput))}
   catch(e){out=error(e)}
   out.headers.set(duelHeader,'1');
   return out;
  }
  if(req.method!=='GET')return invalid();
  try{
   if(kind==='raid')return await games.raid(user.userId);
   if(kind==='garden')return await games.garden(user.userId,new URL(req.url).searchParams.get('playerId'));
   return invalid();
  }catch(e){return error(e)}
 };
}

// 只允许普通页面所需的范围。写入 URL、导出参数和外来身份头都不能参与这次读取。
async function withSavedView(render:ClubHandlers['read'],req:Request,user:ClubActor,body:ClubWriteBody,saved:Response):Promise<Response>{
 const query=req.headers.get(clubRefreshHeader),parts=req.headers.get(clubPartsHeader);
 if(!saved.ok||!query||!parts?.startsWith(clubPartsVersion+':')||body.actor!==user.userId||body.action==='historyPreview')return saved;
 try{
  const args=new URLSearchParams(query);
  if(!args.has('month')||!args.has('year')||[...args.keys()].some(k=>!['month','year','activity'].includes(k)||args.getAll(k).length!==1))return saved;
  const receipt=await saved.text();
  saved=new Response(receipt,saved);
  const result=JSON.parse(receipt);
  if(result.ok!==true||!Number.isSafeInteger(result.revision)||receipt.length>1024)return saved;
  const url=new URL('/api/club',req.url);url.search=args.toString();
  const read=new Request(url,{headers:{[clubPartsHeader]:parts}});
  const view=await render(read,user);
  if(!view.ok)return saved;
  view.headers.set(clubReceiptHeader,encodeURIComponent(receipt));
  return view;
 }catch{
  // 写入已经提交。附带读取失败时让客户端单独刷新，保留原回执及幂等语义。
  return saved;
 }
}

// 一份宗门数据只建一次处理器。普通写入和定时发奖共用队列；查询、写后视图不占用写队列。
export function createClubHandler(handlers:ClubHandlers):Transport{
 let writes=Promise.resolve(),loaded=false;
 function enqueue(run:()=>Promise<Response>){
  const job=writes.then(run);
  writes=job.then(()=>undefined,()=>undefined);
  return job;
 }
 return async req=>{
  const kind=req.headers.get(kindHeader);
  if(kind===rewardSweepKind&&req.method==='POST'){
   return enqueue(async()=>{
    try{await handlers.sweep(Date.now());return new Response(null,{status:204})}
    catch{return new Response(null,{status:503})}
   });
  }
  const user=actor(req);
  if(!isClubActor(user))return invalid();
  // 刚醒来还没读过资料时才预热：按本人本月的普通读取走一遍，丢掉结果。只读、不占写队列，也不返回资料。
  if(kind===warmKind&&req.method==='POST'){
   if(!loaded)try{
    const now=month(Date.now()),view=await handlers.read(new Request('https://club-reader.internal/api/club?month='+now+'&year='+now.slice(0,4),{headers:{[clubPartsHeader]:clubPartsVersion+':'}}),user);
    loaded||=view.ok;await view.body?.cancel();
   }catch{/* 随后的正常读取会照常报错 */}
   return new Response(null,{status:204});
  }
  if(kind==='club'&&req.method==='GET'&&!isClubExport(new URL(req.url))){
   try{const view=await handlers.read(req,user);loaded||=view.ok;return view}catch(e){return handlers.error(e)}
  }
  if(kind!=='write'||req.method!=='POST')return invalid();
  let body:ClubWriteBody;
  try{body=await req.json() as ClubWriteBody}catch{return invalid()}
  if(!body||typeof body.action!=='string'||typeof body.requestId!=='string'||!body.requestId||
     (body.actor!==undefined&&body.actor!==user.userId))return invalid();
  const saved=await enqueue(async()=>{
   try{return await handlers.write(user,body,req.url)}catch(e){return handlers.error(e)}
  });
  const result=await withSavedView(handlers.read,req,user,body,saved);
  const out=new Response(result.body,result);
  out.headers.set(writerHeader,'1');
  return out;
 };
}

// 兼容当前同一绑定的部署，也可由不同宿主分别挂载两个内部处理器。
export function routeReader(club:Transport,games:Transport):Transport{
 return request=>{
  const kind=request.headers.get(kindHeader);
  return (kind==='raid'||kind==='garden'||kind===duelEntryKind?games:club)(request);
 };
}
