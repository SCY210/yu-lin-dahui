import {clubStorage} from './club-d1';
import {runRewardSchedules} from './club-services/rewards';
import {isPetRewardPlan,petsFrozen} from './pet-freeze';
export {sweepViaClubReader} from './club-reader';

/** The idle cron path reads only the partial SQL index, without decoding the club row. */
export async function hasDueRewardSchedule(db:D1Database,now:number){
 const result=await db.prepare("SELECT 1 FROM settings INDEXED BY settings_reward_schedule_due WHERE id='club' AND json_extract(payload,'$.rewardScheduleNext') IS NOT NULL AND json_extract(payload,'$.rewardScheduleNext')<=? LIMIT 1").bind(now).first();
 return !!result;
}
// 灵宠搬到寻灵以后，灵兽币和灵宠道具的定时发放归寻灵发，这里跳过（lib/pet-freeze.ts）。
export const executeRewardSchedules=async(now:number)=>runRewardSchedules(clubStorage,now,await petsFrozen()?isPetRewardPlan:undefined);
