import {getAppUser} from '../../../lib/auth';
import {readJsonBody,RequestError} from '../../../lib/request-body';
import {assertWriteRequest,writeErrorResponse} from '../../../lib/write-security';
import {consumeRateLimit} from '../../../lib/rate-limit';
import {readFreeDays,writeFreeDays} from '../../../lib/free-days-store';

export const dynamic='force-dynamic';
const json=(data:unknown)=>Response.json(data,{headers:{'Cache-Control':'private, no-store'}});
async function user(){
 const account=await getAppUser();if(!account)throw new RequestError('请先登录',401);
 return account.userId;
}
export async function GET(){try{return json(await readFreeDays(await user()))}catch(error){return writeErrorResponse(error)}}
export async function POST(req:Request){
 try{
  assertWriteRequest(req);
  const id=await user();
  await consumeRateLimit('free-days:'+id,60,60000);
  return json(await writeFreeDays(id,await readJsonBody(req,8192)));
 }catch(error){return writeErrorResponse(error)}
}
