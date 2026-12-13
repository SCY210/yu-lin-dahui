import {DurableObject} from 'cloudflare:workers';
import type {AppUser} from './auth';
import {clubReadKinds,kindHeader,userHeader,writeKind,writerHeader,type ClubReadKind} from './club-reader';
import {clubWrite,type ClubWriteBody} from './club-write';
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
   const r=await done,out=new Response(r.body,r);out.headers.set(writerHeader,'1');return out;
  }
  if(!clubReadKinds.includes(kind as ClubReadKind))return new Response('bad request',{status:400});
  return readHere(kind as ClubReadKind,req,user);
 }
}
