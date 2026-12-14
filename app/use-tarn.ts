import {useCallback,useEffect,useRef,useState} from 'react';
import {createTarnProgress} from '../lib/client/tarn-progress';
import type {TarnCommand,TarnView} from '../lib/tarn-session';
import * as T from '../lib/domain/tarn';
import {initialTarnExchange,type TarnExchange} from '../lib/domain/tarn-exchange';
import {fiveRewards,initialTarnRewards,type TarnRewards} from '../lib/domain/tarn-rewards';

export type Shot={a:NonNullable<ReturnType<typeof T.action>>;en:ReturnType<typeof T.intent>;before:{armor:boolean};after:{hp:number;enemy:number};lost:number;heal:number};
type Message={actor:string;command:TarnCommand|T.MenuCommand};
type Reply={state:TarnView|null;pets?:T.RosterPet[];rewards?:TarnRewards;exchange?:TarnExchange;at:number};
type Port=ReturnType<typeof createTarnProgress>;
export function memory(){
 return {getItem:(k:string)=>localStorage.getItem(k),setItem:(k:string,v:string)=>localStorage.setItem(k,v),removeItem:(k:string)=>localStorage.removeItem(k)};
}
export function localGet(key:string){try{return localStorage.getItem(key)}catch{return null}}
export function localSet(key:string,v:string){try{localStorage.setItem(key,v)}catch{/* 关闭浏览器存储时仍可使用 */}}
class ExchangeConflict extends Error{}
async function post(message:Message):Promise<Reply>{
 const res=await fetch('/api/pet-tarn',{method:'POST',credentials:'same-origin',cache:'no-store',
  headers:{'Content-Type':'application/json'},body:JSON.stringify(message.command.type==='enter'?{...message,price:T.cost}:message),
  signal:AbortSignal.timeout(16000)});
 const body=await res.json() as Reply&{error?:string};
 if(res.status===409&&message.command.type==='buy')throw new ExchangeConflict(body.error||'兑换条件已变，请重新选择');
 if(!res.ok)throw new Error(body.error||'暂时无法连接，请同步进度');
 return body;
}
/** 冷启动时重放本波草稿。过波才能看见奇遇，最后的奖励只认服务端回执。 */
function restore(value:TarnView|null,port:Port){
 if(!value?.run)return null;
 const r=structuredClone(value.run) as T.Run,draft=port.state().draft;
 if(draft?.choice&&!T.choose(r,draft.choice))throw Error('本波奇遇已变化，请重新同步');
 for(const m of draft?.moves??[])if(!T.advance(r,m,()=>0))throw Error('本机草稿与已确认进度不同，请重新同步');
 return r;
}
export function useTarn(actor:string,liveRewards?:TarnRewards,liveExchange?:TarnExchange){
 const [catalog,setCatalog]=useState(initialTarnExchange),[exchangeError,setExchangeError]=useState('');
 const exchange=liveExchange&&liveExchange.revision>=catalog.revision?liveExchange:catalog;
 const [seen,setSeen]=useState(initialTarnRewards);
 const rewards=fiveRewards(liveRewards&&liveRewards.revision>=seen.revision?liveRewards:seen);
 const [pets,setPets]=useState<T.RosterPet[]>([]),[progress,setProgress]=useState<T.Profile>(()=>T.profile(T.fresh()));
 const [run,setRun]=useState<T.Run|null>(null),[shot,setShot]=useState<Shot|null>(null);
 const [result,setResult]=useState<T.Result|null>(null),[trial,setTrial]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[loaded,setLoaded]=useState(false);
 const [persistent,setPersistent]=useState(true),[offset,setOffset]=useState(0);
 const [visible,setVisible]=useState(()=>!document.hidden);
 const [auto,setAuto]=useState(false);
 const lock=useRef(false),mounted=useRef(false),purchase=useRef<T.MenuCommand|null>(null);
 const send=useCallback(async(msg:Message)=>{
  const reply=await post(msg);
  if(mounted.current){
   setOffset(reply.at-Date.now());
   if(reply.pets)setPets(reply.pets);
   if(reply.rewards)setSeen(reply.rewards);
   if(reply.exchange)setCatalog(reply.exchange);
  }
  return reply.state;
 },[]);
 const [port]=useState(()=>createTarnProgress({accountId:actor,storage:memory(),send}));
 const accept=useCallback((value:TarnView|null,settled=false)=>{
  if(!mounted.current)return;
  setPersistent(port.state().persistent);
  setProgress(value?.profile??T.profile(T.refresh(T.fresh())));
  setLoaded(true);setTrial(false);
  const next=restore(value,port);setRun(next);
  setResult(settled&&!next?value?.result as T.Result??null:null);
  if(!next)setAuto(false);
 },[port]);
 const task=useCallback(async(fn:()=>Promise<void>)=>{
  if(lock.current)return false;
  lock.current=true;setBusy(true);setError('');
  try{await fn();return true}
  catch(e){setAuto(false);setError(e instanceof Error?e.message:'灵讯中断，请同步后重试');return false}
  finally{lock.current=false;if(mounted.current)setBusy(false)}
 },[]);
 const sync=useCallback((discard=false)=>task(async()=>{
  setShot(null);setAuto(false);purchase.current=null;
  const value=discard?await port.discardDraft():await port.resume();
  accept(value);
  if(port.state().pending)throw Error('上一次操作尚未确认，请重试原操作或重新同步');
  const draft=port.state().draft,r=restore(value,port);
  if(r&&draft?.moves.length&&r.phase!=='fight')accept(await port.checkpoint(),true);
 }),[accept,task,port]);
 useEffect(()=>{
  mounted.current=true;
  const visibility=()=>setVisible(!document.hidden);
  document.addEventListener('visibilitychange',visibility);
  void sync();
  return ()=>{mounted.current=false;document.removeEventListener('visibilitychange',visibility)};
 },[sync]);
 function enter(zone:number,lead:T.RosterPet,ally:T.RosterPet|undefined,free:boolean,tide:number){
  setShot(null);setResult(null);setAuto(false);
  if(free){setTrial(true);setRun(T.start(progress,{lead,ally},zone,tide));return}
  void task(async()=>accept(await port.enter({zone,lead:lead.id,ally:ally?.id??'',rewardRevision:rewards.revision})));
 }
 function play(id:string){
  if(!run||lock.current||error)return;
  const a=T.action(run,id);
  if(!a)return;
  const r=structuredClone(run),en=T.intent(run);
  if(!T.advance(r,id,trial?Math.random:()=>0))return;
  if(!trial)port.move(id);
  setShot({a,en,before:{armor:run.armor},after:{hp:r.hp,enemy:r.enemy},lost:run.enemy-r.enemy,heal:Math.min(run.max-run.hp,a.heal)});
  setRun(r);
  if(r.phase==='fight')return;
  if(!trial){void task(async()=>accept(await port.checkpoint(),true));return}
  if(r.phase==='choice')return;
  endTrial(r);
 }
 function endTrial(r:T.Run){
  setResult({win:r.phase==='won',quit:r.phase==='quit',zone:r.zone,wave:r.wave,risks:r.risks,turns:r.spent,
   at:0,base:0,bonus:0,risk:0,extra:0,gain:0,drops:[],luna:false,first:false});
  setRun(null);setAuto(false);
 }
 function pick(id:string){
  if(!run||lock.current||error)return;
  const r=structuredClone(run);
  if(!T.choose(r,id))return;
  if(!trial)port.choose(id);
  setShot(null);setRun(r);
 }
 function quit(){
  if(!run||lock.current)return;
  setAuto(false);
  if(trial)endTrial({...run,phase:'quit'});
  else void task(async()=>accept(await port.checkpoint(true),true));
 }
 function retry(){
  if(purchase.current)return manage(purchase.current);
  if(!port.state().pending)return sync();
  return task(async()=>accept(await port.retry(),true));
 }
 async function manage(command:T.MenuCommand){
  let refused=false;
  const done=await task(async()=>{
   purchase.current=command;setExchangeError('');
   try{
    const result=await send({actor,command});
    purchase.current=null;accept(result);
   }catch(e){
    // 只有明确拒绝才丢弃订单、同步新货架。网络中断仍保留原编号，重试不重复扣款。
    if(!(e instanceof ExchangeConflict))throw e;
    refused=true;purchase.current=null;setExchangeError(e.message);
    accept(await port.resume());
   }
  });
  return done&&!refused;
 }
 function clear(){setResult(null);setShot(null);setTrial(false)}
 return {loaded,pets,progress,run,result,trial,shot,busy,visible,auto,setAuto,persistent,error,rewards,exchange,exchangeError,
  sync,enter,play,pick,quit,retry,manage,clear,offset};
}
