import {getAppUser} from '../../../lib/auth';
import {RequestError} from '../../../lib/request-body';
import {writeErrorResponse} from '../../../lib/write-security';
import {readViaClubReader} from '../../../lib/club-reader';
import {gardenRead} from '../../../lib/pet-garden-read';

/** 光顾灵宠园 (docs/PETS.md): another member's pets, read only; by the club's warm ClubReader when there is one
 * (lib/club-reader.ts). */
export const dynamic='force-dynamic';
export async function GET(req:Request){try{
 const user=await getAppUser();if(!user)throw new RequestError('请先登录',401);
 return await readViaClubReader('garden',req,user)??await gardenRead(req,user);
}catch(error){return writeErrorResponse(error)}}
