import type {ClubPartShape} from '../contracts/club-parts';
import {rememberHeld} from './early-read';

/** 宗门资料本机缓存 (docs/PERFORMANCE_BUDGET.md).
 *
 * The last view read in parts (lib/client/club-parts.ts) is kept in this browser's IndexedDB, so opening the app again
 * asks the server only for the parts that changed since, instead of the whole view (about 390 KB compressed, 4.4 MB of
 * JSON in December 2026). The cache is never shown by itself: it only completes a read that the server has just
 * answered for a signed-in account, and a view completed for another account is read again in full. It is dropped on
 * sign-out, when the session ends or changes, and when it is older than `clubCacheMaxAge`. */
export type CachedClubRead={data:Record<string,unknown>;shapes:Record<string,ClubPartShape>;period:string;year:number;scope:string;accountId:string;savedAt:number};
export const clubCacheMaxAge=14*24*3600e3;
const database='yulin-club-cache',store='reads',key='last';

function openCache():Promise<IDBDatabase|null>{
 return new Promise(resolve=>{
  try{
   if(typeof indexedDB==='undefined'){resolve(null);return}
   const request=indexedDB.open(database,1);
   request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(store))request.result.createObjectStore(store)};
   request.onsuccess=()=>resolve(request.result);
   request.onerror=()=>resolve(null);request.onblocked=()=>resolve(null);
  }catch{resolve(null)}
 });
}
async function withStore<T>(mode:IDBTransactionMode,run:(objects:IDBObjectStore)=>IDBRequest|null,fallback:T):Promise<T>{
 const db=await openCache();
 if(!db)return fallback;
 return new Promise<T>(resolve=>{
  try{
   const transaction=db.transaction(store,mode),request=run(transaction.objectStore(store));
   transaction.oncomplete=()=>{db.close();resolve(request?request.result as T:fallback)};
   transaction.onerror=transaction.onabort=()=>{db.close();resolve(fallback)};
  }catch{db.close();resolve(fallback)}
 });
}

const isRecord=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);
/** A stored read, or null when there is none, it is malformed, or it is too old to be worth completing. */
export function validClubCache(value:unknown,now=Date.now()):CachedClubRead|null{
 if(!isRecord(value)||!isRecord(value.data)||!isRecord(value.shapes)||!isRecord(value.data.me))return null;
 const {period,year,scope,accountId,savedAt}=value;
 if(typeof period!=='string'||typeof year!=='number'||typeof scope!=='string'||typeof accountId!=='string'||!accountId||typeof savedAt!=='number')return null;
 if(value.data.me.id!==accountId||savedAt>now+60e3||now-savedAt>clubCacheMaxAge)return null;
 return value as CachedClubRead;
}
export async function readClubCache():Promise<CachedClubRead|null>{
 return validClubCache(await withStore<unknown>('readonly',objects=>objects.get(key),null));
}
export async function writeClubCache(entry:CachedClubRead):Promise<boolean>{
 const saved=await withStore<unknown>('readwrite',objects=>objects.put(entry,key),null)!==null;
 rememberHeld(saved?entry:null);
 return saved;
}
export function clearClubCache():Promise<boolean>{
 rememberHeld(null);
 return withStore('readwrite',objects=>{objects.delete(key);return null},true);
}

/** Saves the latest view once the browser is idle: one write at a time, later views replacing an unsaved earlier one. */
export function createClubCacheWriter(write=writeClubCache,idle:(run:()=>void)=>void=run=>typeof requestIdleCallback==='function'?void requestIdleCallback(run,{timeout:10000}):void setTimeout(run,2000)){
 let next:CachedClubRead|null=null,scheduled=false,stopped=false;
 const flush=async()=>{scheduled=false;const entry=next;next=null;if(!entry||stopped)return;await write(entry)};
 return {
  save(entry:CachedClubRead){if(stopped)return;next=entry;if(!scheduled){scheduled=true;idle(()=>void flush())}},
  /** Drops any unsaved view (the session ended: the cache is being cleared) and keeps saving later ones. */
  reset(){next=null},
  /** Drops any unsaved view and stops saving (sign-out, session change). */
  stop(){stopped=true;next=null},
 };
}
