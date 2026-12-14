import {appendTreasureLedger} from './domain/treasure-ledger';
import {storyCoins} from './domain/pet-story-script';
import {committed,loadWithRestore,raw,save} from './store';
import {membership as clubMember} from './tarn-session';
import {RequestError} from './request-body';
import type {StoryState} from './domain/pet-story';

export const firstStoryVolume={id:'namefall-1',ordinal:1} as const;
export type StoryVolume={id:string;ordinal:number};
export const volumeReward=(volume:StoryVolume)=>volume.ordinal*200;
export const storyMembership=clubMember+" AND json_extract(p.payload,'$.guestEventId') IS NULL AND json_extract(p.payload,'$.guestFriendId') IS NULL";
const legacyKey=(player:string)=>'story:first-match:v1:'+player;
const legacyLedger=(player:string)=>'story:first-match:reward:v1:'+player;
const memberKey=(volume:StoryVolume,player:string)=>'story:volume:reward:v1:'+volume.id+':'+player;
const accountKey=(volume:StoryVolume,actor:string)=>'story:volume:account:v1:'+volume.id+':'+actor;
async function legacyState(player:string){
 const row=await raw().prepare('SELECT payload FROM settings WHERE id=?').bind(legacyKey(player)).first<{payload:string}>();
 return row?.payload?JSON.parse(row.payload) as StoryState:null;
}
export async function storyRewardStatus(actor:string,player:string,volume=firstStoryVolume as StoryVolume){
 const isFirst=volume.id===firstStoryVolume.id;
 const [legacy,receipt]=await Promise.all([
  isFirst?legacyState(player):null,
  raw().prepare('SELECT EXISTS(SELECT 1 FROM commits WHERE key=?) AS memberPaid, EXISTS(SELECT 1 FROM settings WHERE id=?) AS accountPaid, EXISTS(SELECT 1 FROM commits WHERE key=?) AS oldPaid')
   .bind(memberKey(volume,player),accountKey(volume,actor),isFirst?legacyLedger(player):'').first<{memberPaid:number;accountPaid:number;oldPaid:number}>()
 ]);
 const paid=!!(receipt?.memberPaid||receipt?.accountPaid),oldPaid=!!receipt?.oldPaid;
 const eligible=legacy?.version===1&&legacy.node==='done';
 const conflict=isFirst&&!paid&&(oldPaid!==!!legacy?.claimed||(oldPaid&&!eligible));
 return {paid,oldPaid,legacy,legacyView:{eligible,claimed:paid,remaining:eligible&&!paid&&!conflict?volumeReward(volume)-(oldPaid?storyCoins:0):0,conflict}};
}

type ClaimSource={key:string;payload:string;next:StoryState};
const conflict=()=>new RequestError('历史剧情奖励记录不一致，请联系宗主核对；没有重复发放。',409);
export async function payStoryVolume(actor:string,player:string,volume:StoryVolume,source:ClaimSource){
 if(source.next.node!=='done'||!source.next.claimed)throw new RequestError('请先正式通关，试阅不算',409);
 const key=memberKey(volume,player),receiptKey=accountKey(volume,actor);
 for(let retry=0;retry<3;retry++){
  const status=await storyRewardStatus(actor,player,volume);
  if(status.paid)return;
  if(status.legacyView.conflict)throw conflict();
  const {state:previous}=await loadWithRestore({incremental:true});
  if(volume.id===firstStoryVolume.id){
   // The old system keyed by player. If this account was credited on a different profile,
   // its member and account histories disagree: do not infer a new full payout after a rebind.
   if(previous.treasureLedger.some(r=>r.actor===actor&&r.playerId!==player&&r.requestId===legacyLedger(r.playerId)))throw conflict();
   const oldRows=previous.treasureLedger.filter(r=>r.requestId===legacyLedger(player));
   if(status.oldPaid?(oldRows.length!==1||oldRows[0].playerId!==player||oldRows[0].kind!=='prize'||oldRows[0].delta!==storyCoins):oldRows.length>0){
    // One writer could have committed between status query and this full snapshot. Retry an authoritative read.
    if(retry<2)continue;
    throw conflict();
   }
  }
  const coins=volumeReward(volume)-(status.oldPaid?storyCoins:0);
  const next={...previous,treasureLedger:[...previous.treasureLedger]};
  appendTreasureLedger(next,{playerId:player,delta:coins,kind:'prize',reason:'剧情第 '+volume.ordinal+' 卷'+(status.oldPaid?'奖励补领':'结卷奖励'),actor,at:Date.now(),requestId:key});
  const claim=raw().prepare(`INSERT INTO settings(id,payload) VALUES(?,CASE WHEN
   (SELECT payload FROM settings WHERE id=?) IS ? AND EXISTS(SELECT 1 ${storyMembership} AND p.id=?)
   THEN ? ELSE NULL END) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload`)
   .bind(source.key,source.key,source.payload,actor,player,JSON.stringify(source.next));
  const guard=raw().prepare('INSERT INTO settings(id,payload) VALUES(?,?)').bind(receiptKey,JSON.stringify({volume:volume.id,coins,source:source.key===legacyKey(player)?'legacy':volume.id}));
  try{await save(next,key,previous,[claim,guard]);return}
  catch(error){
   if(!/UNIQUE constraint failed: (commits\.|settings\.id)|NOT NULL constraint failed: settings.payload/i.test(String(error)))throw error;
   if(await committed(key))return;
   const fresh=await storyRewardStatus(actor,player,volume);
   if(fresh.paid)return;
   if(/NOT NULL constraint/i.test(String(error)))throw new RequestError('剧情进度已变化，请同步后继续',409);
  }
 }
 throw new RequestError('剧情奖励正在同步，请稍后重试',409);
}
