import {affinityFor,petAffinityOf,petLevelOf,type PetHolding,type PetRecord} from './pet-catalog';
import {madridWeek} from './pet-buffs';
import type {Account,Player,State} from './types';

export const supportGoal=3,supportLevel=10,supportDays=3,supportPills=3;
export const wisdomLimit=60;
export function trained(h:PetHolding|undefined,level=supportLevel){
 let n=0;
 for(const pet of h?.items??[])if(pet.ascendedAt&&petLevelOf(pet)>=level)n++;
 return n;
}
export function graduate(h:PetHolding,now:number){
 if(h.support?.ended||trained(h)<supportGoal)return false;
 h.support={...h.support,ended:'graduate',endedAt:now};
 return true;
}
/** 首次上线一次性排除已成熟的老阵容。之后进阶到八级的参与者仍按十级毕业。 */
export function settlePetSupport(s:State,now:number){
 if(!s.settings.initialized)return false;
 const first=s.settings.petSupportStartedAt===undefined;
 if(first&&!s.players.some(p=>p.pets?.items.length))return false;
 let changed=false,excluded=0;
 for(const p of s.players){
  const h=p.pets;
  if(!h||h.support?.ended)continue;
  if(first&&trained(h,8)>=supportGoal){
   h.support={...h.support,ended:'veteran',endedAt:now};excluded++;
  }else if(!first&&h.items.length>=supportGoal&&graduate(h,now))changed=true;
 }
 if(first){
  s.settings.petSupportStartedAt=now;
  s.audits.push({id:crypto.randomUUID(),actor:'system:pet-support',at:now,action:'petSupportStart',
   reason:'开启灵宠扶持计划，原有三只八级化形灵宠的球友不参加',changes:{excluded}});
 }
 return changed||first;
}
export function supportActive(s:Pick<State,'settings'>,h?:PetHolding){
 return s.settings.petSupportStartedAt!==undefined&&!h?.support?.ended&&trained(h)<supportGoal;
}
/** 未孵化、仓库和待安置均占名额。尚无灵宠的新账号先计入原有的一颗免费灵蛋。 */
export function supportEggCount(h?:PetHolding){
 if(h?.support?.eggs)return 0;
 return Math.max(0,supportGoal-((h?.items.length??0)||(!h?.claimedAt?1:0)));
}
/** 只加成每日免费照顾，不把库存灵果、蟠桃、斗法或喂蛋获得的亲密翻倍。
 * 以未满十级的整对亲密计算，即使分批提交也不会多给。 */
export function supportBonus(pet:PetRecord,freeGain:number){
 const remaining=affinityFor(supportLevel,pet.kind)-petAffinityOf(pet);
 return Math.max(0,Math.min(freeGain,Math.floor(remaining/2)));
}
export function fillSupportWisdom(h:PetHolding){
 const pending=h.support?.pendingWisdom??0;
 if(!pending)return;
 const held=h.potions?.wisdom??0,n=Math.min(pending,wisdomLimit-held);
 if(n<1)return;
 h.potions={...h.potions,wisdom:held+n};
 if(n===pending)delete h.support!.pendingWisdom;else h.support!.pendingWisdom=pending-n;
}
/** 记录得到实际亲密的日期。一天只计一次，第三天的奖励和本次照顾在同一事务中保存。 */
export function recordSupportDay(s:State,a:Account,p:Player,now:number,day:string){
 const h=p.pets!,plan=h.support??(h.support={}),week=madridWeek(now);
 if(!plan.care||plan.care.week<week)plan.care={week,days:[]};
 const care=plan.care;
 if(care.week!==week||care.paidAt!==undefined||care.days.includes(day))return;
 care.days.push(day);
 if(care.days.length<supportDays)return;
 care.paidAt=now;
 h.breaks=(h.breaks??0)+1;
 plan.pendingWisdom=(plan.pendingWisdom??0)+supportPills;
 fillSupportWisdom(h);
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petSupportWeek',
  reason:'灵宠扶持：本周照顾满三天，获得破境丹一颗、悟道丹三颗',
  changes:{playerId:p.id,week,breaks:1,wisdom:supportPills,pending:plan.pendingWisdom??0}});
}
export function supportView(s:Pick<State,'settings'>,h:PetHolding|undefined,now:number,day:string){
 if(s.settings.petSupportStartedAt===undefined||h?.support?.ended==='veteran')return;
 const trainedCount=trained(h);
 const active=!h?.support?.ended&&trainedCount<supportGoal;
 const thisWeek=h?.support?.care;
 const care=thisWeek&&thisWeek.week===madridWeek(now)?thisWeek:undefined;
 if(!active&&!h?.support?.pendingWisdom&&care?.paidAt===undefined)return;
 return {active,trained:Math.min(supportGoal,trainedCount),need:active?supportEggCount(h):0,
  granted:h?.support?.eggs?.count??0,days:care?.days.length??0,today:care?.days.includes(day)??false,
  paid:care?.paidAt!==undefined,pending:h?.support?.pendingWisdom??0};
}
