/** 历史版本 (docs/PERFORMANCE_BUDGET.md, 2026-12-11): which stored changes leave alone everything the history-only results
 * read (the boards, 修为 and 境界, achievements, bonds, talisman and pet effects on season points). A 首领战 go saves twice
 * (it starts, it is settled), and before this every such save made each Worker isolate replay the whole club history again
 * (about 0.8 s of CPU per full read in production). Only these changes are neutral, judged row by row from the stored text:
 * - the club settings, where nothing but the 首领战 itself (`petRaid`) changed;
 * - a member, where nothing but a pet's `raidUntil` (busy in a go) and `fight` (its 气血 after one) changed: a pet's wounds,
 *   spirits, carrying or anything else feed the season points (lib/domain/pet-buffs.ts), so they are not neutral;
 * - a new 羽币 record that is no gift (gifts feed the bonds);
 * - a new 首领战 audit record (`petRaid…`).
 * Anything else, a deletion, a row that does not parse, or a table not listed, is a history change. */
const without=(row:Record<string,unknown>,...keys:string[])=>{const copy={...row};for(const key of keys)delete copy[key];return copy};
const stripPets=(row:Record<string,unknown>)=>{
 const pets=row.pets as {items?:Record<string,unknown>[]}|undefined;
 if(!pets||!Array.isArray(pets.items))return row;
 return {...row,pets:{...pets,items:pets.items.map(pet=>without(pet,'raidUntil','fight'))}};
};
function parse(payload:string):Record<string,unknown>|null{
 try{const value=JSON.parse(payload);return value&&typeof value==='object'&&!Array.isArray(value)?value:null}catch{return null}
}
export function historyNeutral(table:string,before:string|undefined,after:string|null):boolean{
 if(after===null)return false;
 const next=parse(after);if(!next)return false;
 if(table==='settings'||table==='players'){
  if(before===undefined)return false;
  const prior=parse(before);if(!prior)return false;
  if(table==='settings')return JSON.stringify(without(prior,'petRaid'))===JSON.stringify(without(next,'petRaid'));
  return JSON.stringify(stripPets(prior))===JSON.stringify(stripPets(next));
 }
 if(before!==undefined)return false;
 if(table==='treasureLedger')return !('giftTo' in next)&&!('giftFrom' in next)&&!('giftValue' in next)&&!('giftAffinity' in next);
 if(table==='audits')return typeof next.action==='string'&&next.action.startsWith('petRaid');
 return false;
}

/** The history version of a state decoded from the incremental snapshot (lib/store.ts), while that state is still exactly
 * what was stored: whoever changes it forgets the version first (lib/club-maintenance.ts). A state without one keys its
 * history-only results by its revision, as before. */
const keys=new WeakMap<object,string>();
export const rememberHistoryKey=(s:object,key:string)=>{keys.set(s,key)};
export const forgetHistoryKey=(s:object)=>{keys.delete(s)};
export const historyKeyOf=(s:object)=>keys.get(s);
