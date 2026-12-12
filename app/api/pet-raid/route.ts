import {getAppUser} from '../../../lib/auth';
import {RequestError} from '../../../lib/request-body';
import {writeErrorResponse} from '../../../lib/write-security';
import {readViaClubReader} from '../../../lib/club-reader';
import {raidRead} from '../../../lib/pet-raid-read';

/** 首领战 (docs/PET_RAID.md): just the raid, for the 斗法 page to follow a live go (2026-12-11: CPU). The whole club view is
 * rebuilt whenever anything is saved, and during a raid that is every go; this reads the same shared, maintained state and
 * builds only the raid part, so watchers need the whole view far less often. Read by the club's warm ClubReader when
 * there is one (lib/club-reader.ts). */
export const dynamic='force-dynamic';
export async function GET(req:Request){try{
 const user=await getAppUser();if(!user)throw new RequestError('请先登录',401);
 return await readViaClubReader('raid',req,user)??await raidRead(user);
}catch(error){return writeErrorResponse(error)}}
