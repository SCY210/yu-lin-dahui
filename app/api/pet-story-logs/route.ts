import {getAppUser} from '../../../lib/auth';
import {storyLogPage} from '../../../lib/pet-story-logs';
import {RequestError} from '../../../lib/request-body';
import {writeErrorResponse} from '../../../lib/write-security';

export const dynamic='force-dynamic';
export async function GET(req:Request){
 try{
  const actor=await getAppUser();
  if(!actor)throw new RequestError('请先登录',401);
  const page=await storyLogPage(actor.userId,new URL(req.url).searchParams);
  return Response.json(page,{headers:{'Cache-Control':'private, no-store'}});
 }catch(error){return writeErrorResponse(error)}
}
