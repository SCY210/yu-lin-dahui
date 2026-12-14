import {z} from 'zod';
import {madridWeek} from './pet-buffs';
import {activeCapture} from './pet-capture-rules';
import {petSlots} from './pet-storage';
import {fail,type Account,type Player,type State} from './types';
import {replayTrial,trialLimit,trialSkills,weeklyChallenge,weeklyLoans,weeklyPrize} from './pet-weekly';

const pick=z.string().min(1).max(80).nullable();
const turn=z.object({slot:z.union([z.literal(0),z.literal(1),z.literal(2)]),skill:z.enum(trialSkills)}).strict();
const week=z.number().int().nonnegative();
export const weeklyCommands={
 petWeeklyClear:z.object({week,roster:z.tuple([pick,pick,pick]),moves:z.array(turn).min(1).max(trialLimit)}).strict(),
 petWeeklyClaim:z.object({week}).strict(),
};
export function weeklyView(p:Player,now:number){
 const week=madridWeek(now),record=p.pets?.weeklyTrial;
 const cleared=record?.week===week;
 return {week,cleared,claimed:cleared&&record.claimedAt!==undefined};
}
function requireWeek(p:Player,requested:number,now:number){
 const status=weeklyView(p,now);
 // 重试写入也要重新检查，不能把周日的证明算到周一或覆盖更新的一周。
 if(requested!==status.week||(p.pets?.weeklyTrial?.week??0)>requested)fail('409: 试炼已轮换，请重新打开本周试炼');
 return status;
}
/** 不保存阵容与逐轮日志。服务器还原固定借宠、本人背包或仓库的灵宠，不认客户端提供的招式数值或通关标志。 */
export function clearWeekly(s:State,a:Account,p:Player,input:z.infer<typeof weeklyCommands.petWeeklyClear>,now:number){
 const {week,roster,moves}=input;
 if(requireWeek(p,week,now).cleared)fail('409: 本周已通关，无需再次存档');
 const {bag,stored}=petSlots(p.pets),available=bag.concat(stored),used=new Set<string>();
 const pick=(slot:0|1|2)=>{
  const id=roster[slot];
  if(id===null)return weeklyLoans[slot];
  const pet=available.find(x=>x.id===id);
  if(!pet?.hatchedAt||activeCapture(pet,now)||used.has(id))fail('请选择本人背包或仓库里不同的已破壳灵宠，羁押中不可选');
  used.add(id);
  return pet.kind;
 };
 const challenge=weeklyChallenge(week);
 const result=replayTrial(challenge,[pick(0),pick(1),pick(2)],moves);
 if(result.invalid||result.phase!=='win')fail(result.invalid||result.reason||'本周试炼目标尚未完成');
 const h=p.pets??(p.pets={items:[]});
 h.weeklyTrial={week,clearedAt:now};
 s.audits.push({id:crypto.randomUUID(),actor:a.id,at:now,action:'petWeeklyClear',reason:'山海试炼通关：'+challenge.name,changes:{playerId:p.id,week,turns:result.turn}});
}
/** 与俱乐部版本及请求回执同一事务提交。记录按球友而非账号、灵宠或请求编号限领。 */
export function claimWeekly(s:State,a:Account,p:Player,input:z.infer<typeof weeklyCommands.petWeeklyClaim>,now:number){
 const {week}=input,status=requireWeek(p,week,now),h=p.pets;
 if(!status.cleared||!h?.weeklyTrial)fail('请先通关本周山海试炼');
 if(status.claimed)fail('409: 本周试炼奖励已经领取');
 h.weeklyTrial.claimedAt=now;
 h.pills=(h.pills??0)+1;
 s.audits.push({id:crypto.randomUUID(),actor:a.id,at:now,action:'petWeeklyClaim',reason:'领取山海试炼奖励：'+weeklyPrize+'一颗',changes:{playerId:p.id,week,pills:1}});
}
