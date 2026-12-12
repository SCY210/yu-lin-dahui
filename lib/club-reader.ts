import {env} from 'cloudflare:workers';
import type {AppUser} from './auth';
import {clubPartsHeader} from './club-parts';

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
