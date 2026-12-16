import type {State} from '../domain/types';
import {sharedRealmLedger} from '../club-view-shared';
import {petGardenView} from '../domain/pet-garden';
import {petRaidView} from '../domain/pet-raid';
import {duelMatchBlock} from '../domain/pet-duel';
import {duelsOf,liveDuel} from '../domain/pet-duel-store';
import {countedGames} from '../domain/pets';
import {RequestError} from '../request-body';

const view=(value:unknown)=>Response.json(value,{headers:{'Cache-Control':'no-store'}});
export type DuelInput={size:1|2|3}|{battleId:string}|{duelId:string};
export type GameReads=ReturnType<typeof createGameReads>;
export type DuelEntry=Awaited<ReturnType<GameReads['duel']>>;

// 游戏查询只需要当前账号和已维护快照，不读凭据、不接收写入能力。权限在快照内再核对一次。
export type GameQuery={kind:'raid';userId:string}|{kind:'garden';userId:string;playerId:string}|{kind:'duel';userId:string;input:DuelInput};
export interface GameSource {
 hasMember(userId:string):Promise<boolean>;
 snapshot(query:GameQuery):Promise<State>;
}
export function createGameReads(source:GameSource){
 async function member(query:Exclude<GameQuery,{kind:'duel'}>,message:string){
  if(!await source.hasMember(query.userId))throw new RequestError(message,403);
  if(query.kind==='garden'&&(!query.playerId||query.playerId.length>200))throw new RequestError('球友无效');
  const state=await source.snapshot(query),account=state.accounts.find(a=>a.id===query.userId);
  if(!state.settings.initialized||!account)throw new RequestError(message,403);
  return {state,account};
 }
 async function raid(userId:string){
  const {state,account}=await member({kind:'raid',userId},'仅群组道友可以看首领战');
  return view(petRaidView(state,account,Date.now()));
 }
 async function garden(userId:string,playerId:string|null){
  const target=playerId??'';
  const {state,account}=await member({kind:'garden',userId,playerId:target},'仅群组道友可以光顾灵宠园');
  const now=Date.now();
  return view(petGardenView(state,account,target,sharedRealmLedger(state,now),now));
 }
 // 只核对入场资格，保留原来的状态维护、账号查找和时钟判断。组队与签票仍由大厅或房间处理。
 async function duel(userId:string,input:DuelInput){
  const s=await source.snapshot({kind:'duel',userId,input});
  const playerId=s.accounts.find(a=>a.id===userId)?.playerId,now=Date.now();
  if('size' in input){
   const p=s.players.find(x=>x.id===playerId),size=input.size;
   const games=p&&Object.isFrozen(s)?countedGames(s,sharedRealmLedger(s,now).byPlayer.get(p.id)):undefined;
   const why=duelMatchBlock(s,p,size,now,games);
   if(why||!p)throw new RequestError(why??'只有已启用的正式球友能约战',409);
   return {kind:'match' as const,payload:{playerId:p.id,name:p.name,size}};
  }
  if('battleId' in input){
   const me=s.players.find(p=>p.id===playerId),m=me?.pets?.manual;
   if(!me||!m||m.id!==input.battleId)throw new RequestError('这场斗法已经打完了',404);
   const names=[me.name,s.players.find(p=>p.id===m.targetId)?.name??''];
   return {kind:'battle' as const,id:'battle:'+m.id,payload:{battleId:m.id,playerId:me.id,names,attackers:m.attackers,defenders:m.defenders,seed:m.seed,v:m.v,...(m.field?{field:m.field}:{})}};
  }
  const d=duelsOf(s).find(x=>x.id===input.duelId);
  if(!d||!playerId||(d.from!==playerId&&d.to!==playerId))throw new RequestError('没有这场约战',404);
  if(!liveDuel(d,now)||(d.status==='invited'&&d.to===playerId))throw new RequestError('这场约战已经结束或还没接受',409);
  const players=[d.from,d.to],names=players.map(id=>s.players.find(p=>p.id===id)?.name??'');
  return {kind:'duel' as const,id:d.id,payload:{duelId:d.id,playerId,players,names,size:d.size}};
 }
 return {raid,garden,duel};
}
