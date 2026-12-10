type Fetcher=(input:string,init?:RequestInit)=>Promise<Response>;
type Wait=(ms:number)=>Promise<void>;
const pause:Wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));

/** iOS home-screen apps often fail the first request after waking from the
 * background ("Load failed"). Retry a network failure once; HTTP responses are
 * returned as they are. The server de-duplicates writes per account and
 * requestId, so a write may only be resent while `canRetry` confirms the same
 * signed-in account is still on this page; it is checked before and after the pause. */
export async function fetchWithWakeRetry(input:string,init?:RequestInit,{retries=1,delay=700,fetcher=(...args:Parameters<Fetcher>)=>fetch(...args),wait=pause,canRetry=()=>true}:{retries?:number;delay?:number;fetcher?:Fetcher;wait?:Wait;canRetry?:()=>boolean}={}){
 const allowed=()=>!init?.signal?.aborted&&canRetry();
 for(let attempt=0;;attempt++){
  try{return await fetcher(input,init)}
  catch(error){
   if(attempt>=retries||!allowed())throw error;
   await wait(delay);
   if(!allowed())throw error;
  }
 }
}

const transientStatus=new Set([429,502,503,504]);

/** Seconds or an HTTP date from Retry-After, as milliseconds capped at `maximum`; null when absent or unusable. */
export function retryAfterDelay(response:Response,maximum:number,now=Date.now()){
 const raw=response.headers.get('Retry-After')?.trim();
 if(!raw)return null;
 const ms=/^\d+(\.\d+)?$/.test(raw)?Number(raw)*1000:Date.parse(raw)-now;
 return Number.isFinite(ms)?Math.min(maximum,Math.max(0,ms)):null;
}

/** Background GET reads: a request timeout, plus quiet retries with jittered backoff after a network
 * error, a timeout, 429 or 502/503/504 (honouring Retry-After). The timeout covers the wait for the
 * response headers. Any non-GET request keeps the single wake retry of `fetchWithWakeRetry`. A caller
 * signal still cancels everything and stops retrying. */
export async function fetchReadWithRetry(input:string,init?:RequestInit,{retries=2,delay=500,timeout=13000,maxRetryAfter=5000,random=Math.random,fetcher=(...args:Parameters<Fetcher>)=>fetch(...args),wait=pause}:{retries?:number;delay?:number;timeout?:number;maxRetryAfter?:number;random?:()=>number;fetcher?:Fetcher;wait?:Wait}={}){
 const method=(init?.method??'GET').toUpperCase();
 if(method!=='GET'&&method!=='HEAD')return fetchWithWakeRetry(input,init,{fetcher,wait});
 const caller=init?.signal;
 const once=async()=>{
  const controller=new AbortController(),abort=()=>controller.abort();let timedOut=false;
  if(caller?.aborted)abort();else caller?.addEventListener('abort',abort,{once:true});
  const timer=setTimeout(()=>{timedOut=true;abort()},timeout);
  try{return await fetcher(input,{...init,signal:controller.signal})}
  catch(error){throw timedOut&&!caller?.aborted?new Error('请求超时，请稍后重试'):error}
  finally{clearTimeout(timer);caller?.removeEventListener('abort',abort)}
 };
 for(let attempt=0;;attempt++){
  let response:Response|undefined,failure:unknown;
  try{response=await once()}catch(error){failure=error}
  if(response&&!transientStatus.has(response.status))return response;
  if(caller?.aborted||attempt>=retries){if(response)return response;throw failure}
  const advised=response?retryAfterDelay(response,maxRetryAfter):null;
  await wait(advised!==null?advised+random()*250:delay*2**attempt*(0.75+random()*0.5));
  if(caller?.aborted){if(response)return response;throw failure}
 }
}

/** A lazily loaded screen whose file disappeared because a new version was deployed. */
export function isChunkLoadError(error:unknown){
 const message=error instanceof Error?error.message:String(error??'');
 return /dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS|ChunkLoadError/i.test(message);
}

type Store={getItem:(key:string)=>string|null;setItem:(key:string,value:string)=>void};
const reloadKey='yulin-version-reload';

/** Reload into the new version at most once a minute, so a broken deployment never loops.
 * Without storage the guard cannot hold, so the caller shows a manual refresh instead. */
export function reloadOnceForNewVersion(storage:Store|null,reload:()=>void,now=Date.now()){
 try{
  if(!storage)return false;
  const last=Number(storage.getItem(reloadKey));
  if(Number.isFinite(last)&&now-last<60000)return false;
  storage.setItem(reloadKey,String(now));
 }catch{return false}
 reload();
 return true;
}

export function sessionStore():Store|null{try{return window.sessionStorage}catch{return null}}
