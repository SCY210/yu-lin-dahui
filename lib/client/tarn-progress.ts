import type {TarnCommand,TarnView} from '../tarn-session';

type Enter=Extract<TarnCommand,{type:'enter'}>;
type Wave=Extract<TarnCommand,{type:'wave'}>;
type Pending=Enter|Wave;
type Draft={id:string;wave:number;choice?:string;moves:string[];quit?:true};
type Port={
 accountId:string;
 storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>;
 send:(message:{actor:string;command:TarnCommand})=>Promise<TarnView|null>;
};

// 每步只记招式编号。连击、动画帧、打开说明和刷新页面都不会发出战斗写入。
export function createTarnProgress({accountId,storage,send}:Port){
 const key='tarn:actions:v1:'+accountId;
 let confirmed:TarnView|null=null,draft:Draft|null=null,unsent:Pending|null=null;
 let busy:Promise<TarnView|null>|null=null,persistent=true;
 function persist(){
  try{
   if(!draft&&!unsent)storage.removeItem(key);
   else storage.setItem(key,JSON.stringify({draft,unsent}));
   persistent=true;
  }catch{persistent=false}
 }
 function state(){
  return {confirmed:structuredClone(confirmed),draft:structuredClone(draft),pending:!!unsent,busy:!!busy,persistent};
 }
 function accept(value:TarnView|null){
  confirmed=value;
  if(!value?.run||draft?.id!==value.id||draft.wave!==value.next){
   draft=value?.run?{id:value.id,wave:value.next,moves:[]}:null;
  }
 }
 function dispatch(command:TarnCommand){
  if(busy)return busy;
  const task=Promise.resolve().then(()=>send({actor:accountId,command})).then(value=>{
   if(command.type!=='resume'){
    if(!value||value.id!==command.id||(command.type==='wave'&&value.next<=command.wave))
     throw new Error('副本进度未确认，请重试');
    unsent=null;
   }
   accept(value);persist();
   return value;
  }).finally(()=>{busy=null});
  busy=task;
  return task;
 }
 function queue(command:Pending){
  if(busy)return busy;
  if(unsent)throw new Error('上次提交尚未确认，请重试或同步');
  unsent=command;
  persist();
  return dispatch(command);
 }
 function editable(){
  if(!draft||unsent||busy)throw new Error('当前无法继续出招');
  return draft;
 }
 return {
  state,
  // 冷启动先读服务端。绝不因为打开页面或切换账号而自动扣费。
  async resume(){
   if(busy)return busy;
   let raw:string|null=null;
   if(persistent)try{raw=storage.getItem(key)}catch{persistent=false}
   if(raw){
    try{
     const saved=JSON.parse(raw);
     draft=Array.isArray(saved?.draft?.moves)&&saved.draft.moves.length<=80?saved.draft:null;
     unsent=['enter','wave'].includes(saved?.unsent?.type)?saved.unsent:null;
    }catch{draft=null;unsent=null}
   }
   const result=await dispatch({type:'resume'});
   if(unsent&&result&&(unsent.id===result.id
      ?unsent.type==='enter'||result.next>unsent.wave||!result.run
      :!!result.run||unsent.type==='wave')){
    unsent=null;persist();
   }
   return result;
  },
  enter(selection:Pick<Enter,'zone'|'lead'|'ally'|'rewardRevision'>){
   if(confirmed?.run)throw new Error('请先完成当前副本');
   return queue({type:'enter',id:crypto.randomUUID(),zone:selection.zone,lead:selection.lead,ally:selection.ally,
    ...(selection.rewardRevision===undefined?{}:{rewardRevision:selection.rewardRevision})});
  },
  choose(choice:string){
   const current=editable();
   if(current.choice||current.moves.length||!confirmed?.run?.picks.includes(choice))throw new Error('奇遇选择无效');
   current.choice=choice;persist();
  },
  move(code:string){
   const current=editable();
   if(current.moves.length>=80||!/^[a-zA-Z][a-zA-Z0-9_-]{0,47}$/.test(code))throw new Error('招式无效');
   current.moves.push(code);persist();
  },
  // 只在本波打完、落败或主动退出时调用。丢包后沿用相同局号和相同招式重试。
  checkpoint(quit=false){
   if(busy)return busy;
   const current=editable();
   return queue({type:'wave',id:current.id,wave:current.wave,choice:current.choice,moves:[...current.moves],...(quit?{quit:true}:{})});
  },
  retry(){
   if(!unsent)throw new Error('没有待重试的操作');
   persist();
   return dispatch(unsent);
  },
  // 确认放弃本机未提交的操作后，按服务端上次存档恢复。
  discardDraft(){
   if(busy)throw new Error('请等待当前操作完成');
   draft=null;unsent=null;persist();
   return dispatch({type:'resume'});
  }
 };
}
