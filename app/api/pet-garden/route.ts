import {getAppUser} from '../../../lib/auth';
import {clubReadVersion,loadWithRestore} from '../../../lib/store';
import {sharedRealmLedger} from '../../../lib/club-view-shared';
import {petGardenView} from '../../../lib/domain/pet-garden';
import {RequestError} from '../../../lib/request-body';
import {writeErrorResponse} from '../../../lib/write-security';

/** 光顾灵宠园 (docs/PETS.md): another member's pets, read only. */
export const dynamic='force-dynamic';
export async function GET(req:Request){try{
 const user=await getAppUser();if(!user)throw new RequestError('请先登录',401);
 const version=await clubReadVersion(user.userId);
 if(!version.settings.initialized||!version.account)throw new RequestError('仅群组道友可以光顾灵宠园',403);
 const playerId=new URL(req.url).searchParams.get('playerId');
 if(!playerId||playerId.length>200)throw new RequestError('球友无效');
 const {state}=await loadWithRestore({incremental:true}),account=state.accounts.find(a=>a.id===user.userId);
 if(!state.settings.initialized||!account)throw new RequestError('仅群组道友可以光顾灵宠园',403);
 const now=Date.now();
 return Response.json(petGardenView(state,account,playerId,sharedRealmLedger(state,now),now),{headers:{'Cache-Control':'no-store'}});
}catch(error){return writeErrorResponse(error)}}
