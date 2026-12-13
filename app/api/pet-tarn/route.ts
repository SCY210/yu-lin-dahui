import {getAppUser} from '../../../lib/auth';
import {readJsonBody,RequestError} from '../../../lib/request-body';
import {assertWriteRequest,writeErrorResponse} from '../../../lib/write-security';
import {cleanExpiredRateLimits,consumeRateLimit,trustedClientIP} from '../../../lib/rate-limit';
import {playTarn} from '../../../lib/tarn-play';

export const dynamic='force-dynamic';
export async function POST(req:Request){
 try{
  assertWriteRequest(req);
  const user=await getAppUser();
  if(!user)throw new RequestError('请先登录',401);
  await cleanExpiredRateLimits();
  await consumeRateLimit('tarn-net:'+trustedClientIP(req),600,5*60000);
  await consumeRateLimit('tarn-user:'+user.userId,100,5*60000);
  const result=await playTarn(user.userId,await readJsonBody(req,8192));
  return Response.json(result,{headers:{'Cache-Control':'private, no-store'}});
 }catch(error){return writeErrorResponse(error)}
}
