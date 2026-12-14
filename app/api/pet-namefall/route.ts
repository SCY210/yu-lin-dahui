import {getAppUser} from '../../../lib/auth';
import {readJsonBody,RequestError} from '../../../lib/request-body';
import {assertWriteRequest,writeErrorResponse} from '../../../lib/write-security';
import {consumeRateLimit} from '../../../lib/rate-limit';
import {namefallRead,namefallWrite} from '../../../lib/pet-namefall-play';

export const dynamic='force-dynamic';
const json=(data:unknown)=>Response.json(data,{headers:{'Cache-Control':'private, no-store'}});
async function user(){
 const account=await getAppUser();if(!account)throw new RequestError('请先登录',401);
 return account.userId;
}
export async function GET(){try{return json(await namefallRead(await user()))}catch(error){return writeErrorResponse(error)}}
export async function POST(req:Request){
 try{
  assertWriteRequest(req);
  const id=await user();
  await consumeRateLimit('pet-namefall:'+id,200,60000);
  return json(await namefallWrite(id,await readJsonBody(req,2048)));
 }catch(error){return writeErrorResponse(error)}
}
