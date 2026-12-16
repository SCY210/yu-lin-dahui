// 全屏世界没有自己的轮询。只拉长下一次常规轮询，不延迟唤醒、主动操作、推送和离线恢复。
let openWorlds=0;
export function enterWorldView(){
 openWorlds++;
 let open=true;return ()=>{if(open){openWorlds--;open=false}};
}
export const worldRefreshFloor=()=>openWorlds?60000:0;
type RefreshPort={automaticFloor?:()=>number;refresh:(urgent:boolean)=>Promise<unknown>;available:()=>boolean;schedule:(callback:()=>void,delay:number)=>unknown;cancel:(timer:unknown)=>void};
export type RefreshPolicy={base:number;maximum:number;version:(result:unknown)=>string|null};

/** 只让定时刷新搭上同一页面正在进行的读取。手动、写入后、推送等主动读取总是重新发起。
 * 仅保存最后一个未完成的请求，范围变化或退出时立即丢弃。 */
export function createPendingRead<T>(){
 let pending:{key:string;result:Promise<T>}|undefined;
 return {
  reset(){pending=undefined},
  run(key:string,automatic:boolean,load:()=>Promise<T>){
   if(automatic&&pending?.key===key)return pending.result;
   const result=load().finally(()=>{if(pending?.result===result)pending=undefined});
   pending={key,result};
   return result;
  },
 };
}

/** A live match stays at 3 seconds. Quiet browsing backs off only after successful unchanged reads. */
export function createRefreshDelay(policy:RefreshPolicy){
 let previous:string|null=null,quiet=0,failures=0;
 return {
  reset(){previous=null;quiet=0;failures=0},
  next(result:unknown,failed=false){
   if(failed||result===undefined){quiet=0;return Math.min(60000,policy.base*2**Math.min(++failures,6))}
   failures=0;const version=policy.version(result);
   quiet=version!==null&&version===previous?quiet+1:0;previous=version;
   return Math.min(policy.maximum,policy.base*2**Math.min(Math.floor(quiet/2),3));
  },
 };
}

/** The 「暂时无法同步」 banner waits for trouble that persists: two failures in a row, or a failure while the
 * shown data is over 30 seconds old. A manual refresh, or nothing yet to show, reports at once. */
export function syncFailureVisible({manual=false,hasData=true,failures,lastSyncedAt,now=Date.now()}:{manual?:boolean;hasData?:boolean;failures:number;lastSyncedAt:number;now?:number}){
 return manual||!hasData||failures>=2||now-lastSyncedAt>30000;
}

/** Spread scheduled polls so clients that started together drift apart: about ±20%, but never more than
 * 500 ms either way, so a 3 second live poll stays near 3 seconds. */
export function jitterDelay(delay:number,random:()=>number=Math.random){
 const spread=delay<=5000?Math.min(500,delay*0.2):delay*0.2;
 return Math.max(0,Math.round(delay+(random()*2-1)*spread));
}

/** One request at a time, with a quiet background and one refresh on returning. */
export function createClubRefresh(port:RefreshPort,interval:number|RefreshPolicy=15000,{random=Math.random,wakeSpread=1500}:{random?:()=>number;wakeSpread?:number}={}){
 let stopped=false,running=false,pending=false,timer:unknown=null;
 const adaptive=typeof interval==='number'?null:createRefreshDelay(interval);
 const clear=()=>{if(timer!==null)port.cancel(timer);timer=null};
 const run=async(urgent=false)=>{
  if(stopped)return;
  if(running){pending=true;return}
  clear();running=true;
  let result:unknown,failed=false;
  try{result=await port.refresh(urgent)}catch{failed=true;/* The caller displays the connection status. */}
  finally{
   running=false;
   if(stopped||!port.available()){pending=false;return}
   if(pending){pending=false;void run(true)}else{
    const base=adaptive?adaptive.next(result,failed):interval as number;
    timer=port.schedule(()=>{timer=null;if(port.available())void run()},jitterDelay(Math.max(base,port.automaticFloor?.()??0),random));
   }
  }
 };
 void run(); // Load once even when opened in the background.
 return {
  wake(){clear();adaptive?.reset();if(port.available())void run(true);else pending=false},
  /** A wake from the background (focus, online, pageshow, visibility): refresh after a random short delay so
   * every client does not hit the server in the same instant. A request already running covers it. */
  wakeSoon(){
   clear();adaptive?.reset();
   if(stopped||!port.available()){pending=false;return}
   if(running)return;
   timer=port.schedule(()=>{timer=null;if(port.available())void run()},Math.round(random()*wakeSpread));
  },
  stop(){stopped=true;pending=false;clear()},
 };
}
