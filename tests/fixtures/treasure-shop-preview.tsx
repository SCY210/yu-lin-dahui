'use client';
import {useState} from 'react';
import TreasureShop from '../../app/treasure-shop';
import {Forms} from '../../app/ui';
import type {Form} from '../../app/form-fields';
import type {ClubData} from '../../lib/contracts/club';
import {emptyState,type Account} from '../../lib/domain/types';
import {projectClubState} from '../../lib/club-view';
import {applyTreasure,treasureGrant,treasureProduct,treasureRedeem} from '../../lib/domain/treasure-shop';

const now=1791712800000;
type Mode='owner'|'member'|'admin';
function initialState(){
 const s=emptyState();s.settings.initialized=true;s.settings.ownerAccountId='fixture-owner';
 for(const [i,role]of ['admin','member','admin'].entries()){
  const id=['fixture-owner','fixture-member','fixture-admin'][i],playerId='fixture-player-'+i;
  s.accounts.push({id,playerId,role:role as Account['role'],email:''});
  s.players.push({id:playerId,name:['虚构宗主甲','虚构球友乙','虚构副宗主丙'][i],ownerId:id,enabled:true,initialRating:1000,rating:1000,ratedGames:0,ratingReason:''});
 }
 const owner=s.accounts[0];
 for(const player of s.players)treasureGrant(s,owner,{playerId:player.id,amount:120,reason:'虚构测试发放',requestId:crypto.randomUUID()},now);
 treasureProduct(s,owner,{name:'虚构礼品 · 羽毛球挂件',description:'原创羽毛球小挂件。领取时间请联系宗主确认。',price:20,stock:8,kind:'physical',active:true},now);
 treasureProduct(s,owner,{name:'虚构礼品 · 网前小霸王称号',description:'专属趣味称号，由宗主安排发放。',price:60,stock:5,kind:'digital',active:true},now);
 treasureProduct(s,owner,{name:'虚构礼品 · 已兑完毛巾',description:'库存为零，不可继续兑换。',price:40,stock:0,kind:'physical',active:true},now);
 treasureProduct(s,owner,{name:'虚构礼品 · 库存保留款',description:'此宝物未上架，仅宗主可见。',price:80,stock:3,kind:'physical',active:false},now);
 treasureProduct(s,owner,{name:'虚构礼物 · 同心玉佩',description:'即时送达的道缘礼物。',price:10,stock:50,kind:'gift',active:true},now);
 for(const a of s.accounts)treasureRedeem(s,a,{productId:s.treasureProducts[0].id,quantity:1,expectedPrice:20,requestId:crypto.randomUUID()},now+60000);
 const horn=treasureProduct(s,owner,{name:'虚构传音玉简',description:'',price:1,stock:9,kind:'horn',active:true,hornSpecs:[{hours:1,price:10},{hours:24,price:30}]},now);
 // A horn the owner gave the member waits unused in the member's 储物戒.
 treasureRedeem(s,owner,{productId:horn.id,quantity:1,expectedPrice:10,hornHours:1,giftTo:'fixture-player-1',message:'虚构留言',requestId:crypto.randomUUID()},now+60000);
 treasureProduct(s,owner,{name:'虚构化名符',description:'',price:1,stock:5,kind:'alias',active:true,hornSpecs:[{hours:72,price:60},{hours:168,price:120}]},now);
 return s;
}
const actorFor=(s:ReturnType<typeof initialState>,mode:Mode)=>s.accounts[mode==='owner'?0:mode==='member'?1:2];
function projection(s:ReturnType<typeof initialState>,mode:Mode):ClubData{const a=actorFor(s,mode),isOwner=mode==='owner';return {...projectClubState(s,a,'2026-10',2026,now+120000),accountNotice:{required:false,currentVersion:'local-preview',contentHash:'',acceptedAt:null,acceptedVersion:null,currentConfirmed:false,receipts:[]},loginAccounts:[],auth:{method:'password',username:mode,passwordEnabled:true,isOwner,canChangeUsername:true,usernameChangedAt:null}}}
export function fixtureData(mode:Mode='owner'){return projection(initialState(),mode)}

/** Synthetic local fixture only: no fetch, credentials, or live persistence. */
export default function Preview({mode='owner',busy=false,fail=false,rewardPreview=false,managementOnly=false,onOpen,onAction}:{mode?:Mode;busy?:boolean;fail?:boolean;rewardPreview?:boolean;managementOnly?:boolean;onOpen?:(form:Form)=>void;onAction?:(action:string,payload:Record<string,unknown>)=>void}){
 const [state,setState]=useState(initialState),[form,setForm]=useState<Form|null>(null),[error,setError]=useState(''),[saved,setSaved]=useState('');
 const data=projection(state,mode);
 if(rewardPreview){
  const ownId=data.me.playerId;
  data.treasureShop.rewardPolicy={version:'win-points-v1',activatedAt:now};
  data.treasureShop.pendingCorrection=3;
  data.treasureShop.ledger.push({id:'fictional-automatic-credit',playerId:ownId,delta:8,balance:108,kind:'automatic_reward',reason:'虚构结束活动奖励',at:now+2,orderId:undefined},{id:'fictional-automatic-correction',playerId:ownId,delta:-3,balance:105,kind:'automatic_correction',reason:'虚构比分更正',at:now+3,orderId:undefined});
  data.treasureShop.wallets=data.treasureShop.wallets.map(w=>({...w,pendingCorrection:w.playerId===ownId?3:0}));
 }
 const open=(title:string,action:string,values:Record<string,unknown>,fields:Form['fields'],convert?:Form['convert'],description?:string)=>{const f={title,action,values,fields,convert,description};setError('');setSaved('');setForm(f);onOpen?.(f)};
 const action=async(command:string,payload:Record<string,unknown>)=>{
  onAction?.(command,payload);
  if(fail){setError('虚构测试：保存失败，请稍后重试。');throw Error('Fixture failure')}
  const next=structuredClone(state),input=['treasureGrant','treasureRedeem','treasureLottery','treasureGiftPack','treasureRedPacket'].includes(command)?{...payload,requestId:crypto.randomUUID()}:payload;
  try{applyTreasure(next,actorFor(next,mode),command,input,now+180000);setState(next);setForm(null);setSaved('虚构操作已保存。')}catch(e){setError(e instanceof Error?e.message:'Fixture failure');throw e}
 };
 return <main className="shell app-compact"><p className="hint">羽林宝阁 · 本地虚构验收（不访问线上数据）</p>{error&&<p role="alert" className="error">{error}</p>}{saved&&<p role="status">{saved}</p>}<TreasureShop data={data} open={open} busy={busy} managementOnly={managementOnly}/><Forms form={form} setForm={setForm} danger={null} setDanger={()=>{}} busy={busy} action={action}/></main>;
}
