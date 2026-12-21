import type {ClubStorage} from './storage';
import {rewardScheduleLimits,settleRewardSchedule} from '../domain/reward-schedules';

export async function runRewardSchedules(store:Pick<ClubStorage,'load'|'commit'|'conflict'>,now:number,skip?:Parameters<typeof settleRewardSchedule>[2]){
 let previous=await store.load({incremental:true,shared:true}),completed=0;
 // Each plan is isolated in one D1 batch, no more than the maximum active plan count per tick.
 for(let conflicts=0;completed<rewardScheduleLimits.maxActive;){
  const result=settleRewardSchedule(previous,Math.max(now,Date.now()),skip);
  if(!result)return completed>0;
  // A slow state read or local calculation may cross the end of a chosen ten-minute slot. Re-evaluate without persisting the draft.
  if(result.readyAtCommit&&!result.readyAtCommit(Math.max(now,Date.now())))continue;
  try{
   // 库存、钱包、审计和游标必须在同一次带版本检查的事务中提交。
   await store.commit({state:result.state,key:result.key,previous});
   previous=result.state;completed++;
  }catch(error){
   if(++conflicts>=4||!store.conflict(error))throw error;
   // Authoritative state decides what's still due after an intervening write, pause, or committed run.
   previous=await store.load({incremental:true,shared:true});
  }
 }
 return completed>0;
}
