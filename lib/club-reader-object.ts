import {DurableObject} from 'cloudflare:workers';
import type {AppUser} from './auth';
import {clubReadKinds,kindHeader,userHeader,type ClubReadKind} from './club-reader';
import {clubReadContext,clubFullRead} from './club-read';
import {raidRead} from './pet-raid-read';
import {gardenRead} from './pet-garden-read';
import {writeErrorResponse} from './write-security';

/** One read as the ClubReader answers it. */
export async function readHere(kind:ClubReadKind,req:Request,user:AppUser):Promise<Response>{
 if(kind==='raid')return raidRead(user);
 if(kind==='garden')return gardenRead(req,user);
 try{return await clubFullRead(req,user,await clubReadContext(req,user))}catch(error){return writeErrorResponse(error)}
}

/** The club's one warm reader (lib/club-reader.ts says why). Kept apart from the routes, so only the Worker entry
 * (build/sites-worker.ts) loads the Durable Object class. */
export class ClubReader extends DurableObject<Cloudflare.Env>{
 async fetch(req:Request):Promise<Response>{
  // Only the Worker reaches this Object (through its binding), after checking the sign-in; it names the member.
  const kind=req.headers.get(kindHeader) as ClubReadKind|null,text=req.headers.get(userHeader);
  if(!kind||!clubReadKinds.includes(kind)||!text)return new Response('bad request',{status:400});
  return readHere(kind,req,JSON.parse(decodeURIComponent(text)) as AppUser);
 }
}
