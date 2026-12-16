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

type Scripts={querySelectorAll:(selector:string)=>ArrayLike<{src?:string;href?:string}>};
const chunkInMessage=/(https?:\/\/[^\s'"]+?\.(?:js|css)|\/(?:_next|assets)\/[^\s'"]+?\.(?:js|css))/;
/** 要核对的代码文件：报错里点名的那个，加上本页一开始加载的几个入口文件。 */
export function chunkUrls(error:unknown,doc:Scripts|null=typeof document==='undefined'?null:document){
 const message=error instanceof Error?error.message:String(error??'');
 const named=chunkInMessage.exec(message)?.[1];
 const page=doc?Array.from(doc.querySelectorAll('script[type="module"][src],link[rel="modulepreload"][href]')).map(el=>el.src||el.href||'').filter(url=>/\/(_next|assets)\//.test(url)):[];
 return [...new Set([...(named?[named]:[]),...page])].slice(0,4);
}

/** 代码加载失败不一定是发布了新版本：手机网络抖一下也会失败，这时整页刷新只会打断正在玩的东西（2026-12-16 宗主）。
 * 发布后旧的代码文件在服务器上是 404，只有核对到 404 才算新版本；文件都还在或者连不上（断网）都不算。
 * 页面上找不到可核对的文件时沿用原来的做法，算作新版本。 */
export async function versionReplaced(urls:string[],fetcher:Fetcher=(...args:Parameters<Fetcher>)=>fetch(...args)){
 if(!urls.length)return true;
 const gone=await Promise.all(urls.map(url=>fetcher(url,{method:'HEAD',cache:'no-store'}).then(response=>response.status===404,()=>false)));
 return gone.includes(true);
}

/** 代码加载失败后：确认是新版本才自动刷新（一分钟最多一次）；返回是否确认了新版本。 */
export async function reloadIfNewVersion(error:unknown,storage:Store|null,reload:()=>void,{fetcher,doc}:{fetcher?:Fetcher;doc?:Scripts|null}={}){
 if(!await versionReplaced(chunkUrls(error,doc),fetcher))return false;
 reloadOnceForNewVersion(storage,reload);
 return true;
}
