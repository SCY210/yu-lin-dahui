import {DurableObject} from 'cloudflare:workers';
import type {AppUser} from './auth';
import {clubReadKinds,kindHeader,userHeader,writeKind,writerHeader,type ClubReadKind} from './club-reader';
import {clubWrite,type ClubWriteBody} from './club-write';
import {clubRefreshHeader,clubReceiptHeader,clubPartsHeader,clubPartsVersion} from './contracts/club-parts';
import {clubReadContext,clubFullRead} from './club-read';
import {answerDuelEntry,duelEntryKind} from './pet-duel-entry';
import {raidRead} from './pet-raid-read';
import {gardenRead} from './pet-garden-read';
import {writeErrorResponse} from './write-security';
import {executeRewardSchedules,rewardSweepKind} from './reward-schedule-sweep';

/** One read as the ClubReader answers it. */
export async function readHere(kind:ClubReadKind,req:Request,user:AppUser):Promise<Response>{
 if(kind==='raid')return raidRead(user);
 if(kind==='garden')return gardenRead(req,user);
 try{return await clubFullRead(req,user,await clubReadContext(req,user))}catch(error){return writeErrorResponse(error)}
}

// 只允许普通页面所需的范围。写入 URL、导出参数和外来身份头都不能参与这次读取。
async function withSavedView(req:Request,user:AppUser,body:ClubWriteBody,saved:Response):Promise<Response>{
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
  const view=await clubFullRead(read,user,await clubReadContext(read,user));
  if(!view.ok)return saved;
  view.headers.set(clubReceiptHeader,encodeURIComponent(receipt));
  return view;
 }catch{
  // 写入已经提交。附带读取失败时让客户端单独刷新，保留原回执及幂等语义。
  return saved;
 }
}

/** The club's one warm reader (lib/club-reader.ts says why). Kept apart from the routes, so only the Worker entry
 * (build/sites-worker.ts) loads the Durable Object class. */
export class ClubReader extends DurableObject<Cloudflare.Env>{
 /** Writes run one after another here: D1 calls do not hold other requests back, so two writes would otherwise
 * start from the same revision and one would lose it and start again. Reads are not queued. */
 private writes:Promise<unknown>=Promise.resolve();
 async fetch(req:Request):Promise<Response>{
  // Only the Worker reaches this Object (through its binding), after checking the sign-in; it names the member.
  const kind=req.headers.get(kindHeader),text=req.headers.get(userHeader);
  // 这个内部请求只由定时 Worker 通过绑定构造，不接受外部账号或时间。
  if(kind===rewardSweepKind&&req.method==='POST'){
   const done=this.writes.then(async()=>{try{await executeRewardSchedules(Date.now());return new Response(null,{status:204})}catch{return new Response(null,{status:503})}});
   this.writes=done.catch(()=>undefined);return done;
  }
  if(!kind||!text)return new Response('bad request',{status:400});
  const user=JSON.parse(decodeURIComponent(text)) as AppUser;
  // 写入转交（2026-12-12）：the Worker already checked the body; errors answer as the route would
  if(kind===duelEntryKind&&req.method==='POST')return answerDuelEntry(req,user);
  if(kind===writeKind&&req.method==='POST'){
   const body=await req.json() as ClubWriteBody;
   const done=this.writes.then(async()=>{try{return await clubWrite(user,body,req.url)}catch(error){return writeErrorResponse(error)}});
   this.writes=done.catch(()=>undefined);
   // 在写入队列外生成视图，后续写入无需排队等待上一份页面。
   const r=await withSavedView(req,user,body,await done);
   const out=new Response(r.body,r);out.headers.set(writerHeader,'1');return out;
  }
  if(!clubReadKinds.includes(kind as ClubReadKind))return new Response('bad request',{status:400});
  return readHere(kind as ClubReadKind,req,user);
 }
}
