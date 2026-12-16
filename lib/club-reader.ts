import {env} from 'cloudflare:workers';
import type {AppUser} from './auth';
import {clubPartsHeader,clubRefreshHeader} from './contracts/club-parts';
import type {ClubWriteBody} from './club-write';

/** One warm reader for the club (docs/PERFORMANCE_BUDGET.md, 2026-12-12). Reads spread over many isolates, and most
 * landed on a cold one: it decoded the whole club and replayed every history result (rankings, 修为, achievements,
 * bonds, strength) again, about 0.7 s of CPU per full read, more during a 首领战 since every go saves twice. The Worker
 * still checks the sign-in (and answers the club's 304s); the full reads it then hands to this one Durable Object,
 * whose caches stay warm while members poll, so each save is worked through once. The Object reads and writes nothing
 * of its own: the same D1 reads as the Worker, the same responses. Without the binding (Sites, local tests) or when the
 * Object fails, the Worker reads as before. */
export type ClubReadKind='club'|'raid'|'garden';
export const userHeader='X-Club-Reader-User',kindHeader='X-Club-Reader-Kind';
export const clubReadKinds:readonly ClubReadKind[]=['club','raid','garden'];
/** 写入转交（2026-12-12）：the kind header of a write the Worker hands to the ClubReader. */
export const writeKind='write';
/** Set on every answer of a write the ClubReader handled: an older Object (during a deploy) answers 400 without it and
 * without saving anything, so the Worker then writes itself. */
export const writerHeader='X-Club-Writer';

/** The read answered by the club's ClubReader; null when there is none or it failed, and the caller reads here. */
export async function readViaClubReader(kind:ClubReadKind,req:Request,user:AppUser):Promise<Response|null>{
 const ns=(env as Cloudflare.Env).CLUB_READER;if(!ns)return null;
 try{
  // Header values must be ASCII; names are not.
  const headers=new Headers({[userHeader]:encodeURIComponent(JSON.stringify(user)),[kindHeader]:kind});
  const parts=req.headers.get(clubPartsHeader);if(parts!==null)headers.set(clubPartsHeader,parts);
  const read=await ns.get(ns.idFromName('club')).fetch(new Request(req.url,{headers}));
  // A Durable Object's response has immutable headers; the Worker adds its security headers to the copy.
  return new Response(read.body,read);
 }catch{
  console.warn('Club reader unavailable; read in the Worker');
  return null;
 }
}

/** A club write (POST /api/club) done by the club's ClubReader, after the Worker checked the sign-in, the rate limits and
 * the body: the Object holds the decoded state of the latest revision, so the write does not read and decode the whole
 * club again (lib/club-maintenance.ts loadClubStateForWrite). Null when there is no binding or the call failed; the
 * Worker then writes itself. A write the Object already saved is safe to send again: its request key is committed, so
 * the second attempt answers as a duplicate. */
export async function writeViaClubReader(user:AppUser,body:ClubWriteBody,req:Request):Promise<Response|null>{
 const ns=(env as Cloudflare.Env).CLUB_READER;if(!ns)return null;
 try{
  const headers=new Headers({[userHeader]:encodeURIComponent(JSON.stringify(user)),[kindHeader]:writeKind,'Content-Type':'application/json'});
  const refresh=req.headers.get(clubRefreshHeader),parts=req.headers.get(clubPartsHeader);
  if(body.actor===user.userId&&refresh&&refresh.length<=2048&&parts&&parts.length<=8194){
   headers.set(clubRefreshHeader,refresh);headers.set(clubPartsHeader,parts);
  }
  const done=await ns.get(ns.idFromName('club')).fetch(new Request(req.url,{method:'POST',headers,body:JSON.stringify(body)}));
  if(done.headers.get(writerHeader)!=='1'){await done.body?.cancel();return null}
  const out=new Response(done.body,done);out.headers.delete(writerHeader);return out;
 }catch{
  console.warn('Club reader unavailable; write in the Worker');
  return null;
 }
}
