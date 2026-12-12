import type {AppUser} from './auth';
import {clubReadVersion,loadWithRestore} from './store';
import {sharedRealmLedger} from './club-view-shared';
import {petGardenView} from './domain/pet-garden';
import {RequestError} from './request-body';
import {writeErrorResponse} from './write-security';

/** 光顾灵宠园 (GET /api/pet-garden): another member's pets, read only. */
export async function gardenRead(req:Request,user:AppUser):Promise<Response>{try{
 const version=await clubReadVersion(user.userId);
 if(!version.settings.initialized||!version.account)throw new RequestError('仅群组道友可以光顾灵宠园',403);
 const playerId=new URL(req.url).searchParams.get('playerId');
 if(!playerId||playerId.length>200)throw new RequestError('球友无效');
 const {state}=await loadWithRestore({incremental:true}),account=state.accounts.find(a=>a.id===user.userId);
 if(!state.settings.initialized||!account)throw new RequestError('仅群组道友可以光顾灵宠园',403);
 const now=Date.now();
 return Response.json(petGardenView(state,account,playerId,sharedRealmLedger(state,now),now),{headers:{'Cache-Control':'no-store'}});
}catch(error){return writeErrorResponse(error)}}
