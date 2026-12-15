/** 历史版本 (docs/PERFORMANCE_BUDGET.md, 2026-12-11): which stored changes leave alone everything the history-only results
 * read (the boards, 修为 and 境界, achievements, bonds, talisman and pet effects on season points). A 首领战 go saves twice
 * (it starts, it is settled), and before this every such save made each Worker isolate replay the whole club history again
 * (about 0.8 s of CPU per full read in production). Only these changes are neutral, judged row by row from the stored text:
 * - the club settings, where nothing but the 首领战 itself (`petRaid`), 灵宠大赛 (`petCup`, `petCupHall`) and 发放元数据 (`redPackets`, `rewardSchedules`, `rewardScheduleNext`) changed;
 * - a member, where nothing changed but pet fields the history never reads (2026-12-12: feeding, care, visits, the 防守阵容,
 *   skills, battle and duel logs, 气血, potions and the like). The history reads of pets only what lib/domain/pet-buffs.ts
 *   and pet-capture-rules.ts read for the season-point effects (`historyPets`): which pets there are, in order, their kind
 *   and stage times, captures, wounds and spirits, and what is carried. Every field outside `pets` stays strict;
 * - signup rows and new signup/cancellation audit entries. The actual attendance, availability, fees, reward claims,
 *   acknowledgement visibility, MVP ballot eligibility and current offers use the full revision, not this key;
 * - a new 羽币 record that is no gift (gifts feed the bonds);
 * - a new 灵宠 or 红包 audit record (`pet…`, 首领战 included, `treasureRedPacket`): the history reads only the points audits (grantPoints,
 *   notificationPoints, pointsLate, pointsPresence).
 * Anything else, a deletion, a row that does not parse, or a table not listed, is a history change. */
const without=(row:Record<string,unknown>,...keys:string[])=>{const copy={...row};for(const key of keys)delete copy[key];return copy};
const pick=(value:unknown,keys:string[])=>value&&typeof value==='object'&&!Array.isArray(value)?Object.fromEntries(keys.map(k=>[k,(value as Record<string,unknown>)[k]])):value;
const each=(value:unknown,keys:string[])=>Array.isArray(value)?value.map(x=>pick(x,keys)):value;
/** What the history results read of a member's pets (lib/domain/pet-buffs.ts petCarriers/carriedAt/talentAt/battleMarks,
 * lib/domain/pet-capture-rules.ts activeCapture/captureEnd). A field added there must be added here too. */
function historyPets(pets:unknown){
 if(!pets||typeof pets!=='object'||!Array.isArray((pets as {items?:unknown}).items))return pets;
 const {items,carry}=pets as {items:unknown[];carry?:unknown};
 return {items:items.map(x=>x&&typeof x==='object'&&!Array.isArray(x)?{...pick(x,['id','kind','hatchedAt','grownAt','ascendedAt','spirits']) as object,
  captures:each((x as {captures?:unknown}).captures,['by','at','until','lv','how']),wounds:each((x as {wounds?:unknown}).wounds,['at','cured','heals'])}:x),
  carry:each(carry,['petId','at','from','cap'])};
}
const stripPets=(row:Record<string,unknown>)=>'pets' in row?{...row,pets:historyPets(row.pets)}:row;
function parse(payload:string):Record<string,unknown>|null{
 try{const value=JSON.parse(payload);return value&&typeof value==='object'&&!Array.isArray(value)?value:null}catch{return null}
}
export function historyNeutral(table:string,before:string|undefined,after:string|null):boolean{
 if(after===null)return false;
 const next=parse(after);if(!next)return false;
 if(table==='settings'||table==='players'){
  if(before===undefined)return false;
  const prior=parse(before);if(!prior)return false;
  if(table==='settings')return JSON.stringify(without(prior,'petRaid','petCup','petCupHall','redPackets','rewardSchedules','rewardScheduleNext'))===JSON.stringify(without(next,'petRaid','petCup','petCupHall','redPackets','rewardSchedules','rewardScheduleNext'));
  // 首次光顾未养灵宠的球友只会新增空园与访问记录。不放宽其它字段或已有灵宠的比较。
  const garden=next.pets as {items?:unknown;visits?:unknown}|undefined;
  if(!('pets' in prior)&&garden&&Array.isArray(garden.items)&&!garden.items.length&&Array.isArray(garden.visits)
     &&Object.keys(garden).every(key=>key==='items'||key==='visits')){
   return JSON.stringify(prior)===JSON.stringify(without(next,'pets'));
  }
  return JSON.stringify(stripPets(prior))===JSON.stringify(stripPets(next));
 }
 // 各种榜单和成就只读比赛、投票结果和积分类审计。报名相关视图仍按本次存储版本重建。
 if(table==='registrations')return true;
 if(before!==undefined)return false;
 if(table==='treasureLedger')return !('giftTo' in next)&&!('giftFrom' in next)&&!('giftValue' in next)&&!('giftAffinity' in next);
 if(table==='audits')return typeof next.action==='string'&&(next.action.startsWith('pet')||['treasureRedPacket','treasureGiftPack','rewardScheduleCreate','rewardScheduleControl','rewardScheduleSkip','rewardScheduleFailure','rewardScheduleSent'].includes(next.action)||['register','cancel','courtRegister','courtCancel'].includes(next.action));
 return false;
}

/** The history version of a state decoded from the incremental snapshot (lib/store.ts), while that state is still exactly
 * what was stored: whoever changes it forgets the version first (lib/club-maintenance.ts). A state without one keys its
 * history-only results by its revision, as before. */
const keys=new WeakMap<object,string>();
export const rememberHistoryKey=(s:object,key:string)=>{keys.set(s,key)};
export const forgetHistoryKey=(s:object)=>{keys.delete(s)};
export const historyKeyOf=(s:object)=>keys.get(s);
