import {clubPartsHeader,clubPartsVersion} from '../contracts/club-parts';
import {month} from '../domain/types';
import type {CachedClubRead} from './club-cache';
import {clubPartsRequest,type HeldClubParts} from './club-parts';

/** 打开网站后的第一次读取（docs/PERFORMANCE_BUDGET.md）。
 *
 * 以前要等整个应用下载、执行完才向服务器要资料。现在网页开头的一小段脚本就先发出去，应用画第一屏时接手这份回答。
 * 只用一次，网址和本机底稿都要对得上；对不上、等太久或没读到，应用照旧自己读，原有的检查一项不少。 */
type EarlyRead={url:string;parts:string;at:number;response:Promise<Response|null>};
type Holder={__yulinEarlyRead?:EarlyRead};
export const earlyReadMaxAge=13_000;
/** 本机底稿对应的网址和片段清单，和底稿（club-cache.ts）同时写、同时清。脚本来不及读 IndexedDB，只看这一条。 */
const heldKey='yulin-club-held';

export function clubReadUrl(period:string,year:number|string,scope:string){
 return '/api/club?month='+period+'&year='+year+(scope?'&activity='+encodeURIComponent(scope):'');
}
export const matchingCache=(disk:CachedClubRead|null,period:string,year:number,scope:string)=>
 disk&&disk.period===period&&disk.year===year&&disk.scope===scope?disk:null;

export function rememberHeld(entry:CachedClubRead|null){
 try{
  if(entry)localStorage.setItem(heldKey,JSON.stringify({url:clubReadUrl(entry.period,entry.year,entry.scope),parts:clubPartsRequest(entry)}));
  else localStorage.removeItem(heldKey);
 }catch{/* 存不了就当没有底稿，读整份 */}
}

/** 放进网页的脚本。选活动的规则与 readClubRoute、requestedActivity 一致（tests/early-read.test.ts 对着检查）。 */
export function earlyReadScript(period=month(Date.now())){
 const base=JSON.stringify(clubReadUrl(period,period.slice(0,4),''));
 return `(function(){try{var q=new URLSearchParams(location.search),e=q.get('event')||'',p=q.get('page')||(e?'events':'home');if(p==='simulation')return;`+
  `var u=${base}+(p==='events'&&e&&e.length<=150?'&activity='+encodeURIComponent(e):''),h='${clubPartsVersion}:';`+
  `try{var k=JSON.parse(localStorage.getItem('${heldKey}')||'null');if(k&&k.url===u&&typeof k.parts==='string')h=k.parts}catch(_){}`+
  `window.__yulinEarlyRead={url:u,parts:h,at:Date.now(),response:fetch(u,{cache:'no-store',headers:{'${clubPartsHeader}':h}}).catch(function(){return null})}}catch(_){}})()`;
}

/** 取走提前读到的回答。`held` 必须和提问时报的底稿一致，否则缺的片段补不齐。 */
export async function takeEarlyRead(url:string,held:HeldClubParts|null,now=Date.now()):Promise<Response|null>{
 const holder=globalThis as Holder,early=holder.__yulinEarlyRead;
 if(!early)return null;
 delete holder.__yulinEarlyRead;
 const drop=()=>{void early.response.then(r=>r?.body?.cancel()).catch(()=>{});return null};
 const left=early.at+earlyReadMaxAge-now;
 if(early.url!==url||early.parts!==clubPartsRequest(held)||left<=0)return drop();
 let timer:ReturnType<typeof setTimeout>|undefined;
 const response=await Promise.race([early.response,new Promise<null>(resolve=>{timer=setTimeout(()=>resolve(null),left)})]);
 clearTimeout(timer);
 // 服务器暂时答不上来时，由应用按原来的办法重试。
 return response&&response.status!==429&&response.status<500?response:drop();
}
