import type {AppUser} from './auth';
import {clubReadVersion} from './store';
import {loadClubState} from './club-maintenance';
import {petRaidView} from './domain/pet-raid';
import {RequestError} from './request-body';
import {writeErrorResponse} from './write-security';

/** 首领战 (GET /api/pet-raid): just the raid, for the 斗法 page to follow a live go. */
export async function raidRead(user:AppUser):Promise<Response>{try{
 const version=await clubReadVersion(user.userId);
 if(!version.settings.initialized||!version.account)throw new RequestError('仅群组道友可以看首领战',403);
 const s=await loadClubState({incremental:true,shared:true}),account=s.accounts.find(a=>a.id===user.userId);
 if(!s.settings.initialized||!account)throw new RequestError('仅群组道友可以看首领战',403);
 return Response.json(petRaidView(s,account,Date.now()),{headers:{'Cache-Control':'no-store'}});
}catch(error){return writeErrorResponse(error)}}
