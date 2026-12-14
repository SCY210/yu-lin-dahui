import {loadClubState} from './club-maintenance';
import {rewardScheduleLimits,settleRewardSchedule} from './domain/reward-schedules';
import {save} from './store';

export const rewardSweepKind='reward-schedule-sweep';
/** The idle cron path reads only the partial SQL index, without decoding the club row. */
export async function hasDueRewardSchedule(db:D1Database,now:number){
 const result=await db.prepare("SELECT 1 FROM settings INDEXED BY settings_reward_schedule_due WHERE id='club' AND json_extract(payload,'$.rewardScheduleNext') IS NOT NULL AND json_extract(payload,'$.rewardScheduleNext')<=? LIMIT 1").bind(now).first();
 return !!result;
}
export async function executeRewardSchedules(now:number){
 let previous=await loadClubState({incremental:true,shared:true}),completed=0;
 // Each plan is isolated in one D1 batch, no more than the maximum active plan count per tick.
 for(let conflicts=0;completed<rewardScheduleLimits.maxActive;){
  const result=settleRewardSchedule(previous,Math.max(now,Date.now()));
  if(!result)return completed>0;
  // A slow state read or local calculation may cross the end of a chosen ten-minute slot. Re-evaluate without persisting the draft.
  if(result.readyAtCommit&&!result.readyAtCommit(Math.max(now,Date.now())))continue;
  try{
   // save() uses a unique optimistic revision: stock, wallet, audits and cursor are one transaction.
   await save(result.state,result.key,previous);
   previous=result.state;completed++;
  }catch(error){
   if(++conflicts>=4||!String(error).includes('UNIQUE constraint failed: commits'))throw error;
   // Authoritative state decides what's still due after an intervening write, pause, or committed run.
   previous=await loadClubState({incremental:true,shared:true});
  }
 }
 return completed>0;
}
export async function sweepViaClubReader(ns:NonNullable<Cloudflare.Env["CLUB_READER"]>){
 const answer=await ns.get(ns.idFromName('club')).fetch('https://club-reader.internal/reward-schedule',{method:'POST',headers:{'X-Club-Reader-Kind':rewardSweepKind}});
 // An old reader returns 400 during rollout. Do not retry unknown or failed delivery in the Worker.
 // The next cron checks the persisted cursor again.
 if(answer.status!==204){await answer.body?.cancel();throw new Error('定时发放留待下次检查')}
}
