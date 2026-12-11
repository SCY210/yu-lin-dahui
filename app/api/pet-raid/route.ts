import {getAppUser} from '../../../lib/auth';
import {clubReadVersion} from '../../../lib/store';
import {loadClubState} from '../../../lib/club-maintenance';
import {petRaidView} from '../../../lib/domain/pet-raid';
import {RequestError} from '../../../lib/request-body';
import {writeErrorResponse} from '../../../lib/write-security';

/** 首领战 (docs/PET_RAID.md): just the raid, for the 斗法 page to follow a live go (2026-12-11: CPU). The whole club view is
 * rebuilt whenever anything is saved, and during a raid that is every go; this reads the same shared, maintained state and
 * builds only the raid part, so watchers need the whole view far less often. */
export const dynamic='force-dynamic';
export async function GET(){try{
 const user=await getAppUser();if(!user)throw new RequestError('请先登录',401);
 const version=await clubReadVersion(user.userId);
 if(!version.settings.initialized||!version.account)throw new RequestError('仅群组道友可以看首领战',403);
 const s=await loadClubState({incremental:true,shared:true}),account=s.accounts.find(a=>a.id===user.userId);
 if(!s.settings.initialized||!account)throw new RequestError('仅群组道友可以看首领战',403);
 return Response.json(petRaidView(s,account,Date.now()),{headers:{'Cache-Control':'no-store'}});
}catch(error){return writeErrorResponse(error)}}
