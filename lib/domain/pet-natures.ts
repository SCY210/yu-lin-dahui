/** 性格 (docs/PETS.md, 2026-12-11, 宗主): every hatched pet has one, and it changes its 斗法 and 约战 numbers a little from
 * 斗法规则第 18 版 (natureSince). Most trade one thing for another; the rare ones only add, and 天纵 adds to all three.
 * A pet that never had its 性格 changed has the one its id picks (natureOf), so every pet already has one without a
 * record being written; 洗心丹 (lib/domain/pets.ts petNature) draws a new one by the same odds, never the same as before. */
export type NatureId='brave'|'steady'|'nimble'|'fierce'|'calm'|'tough'|'swift'|'genius';
export type NatureTier='common'|'rare'|'legend';
/** atk, def and spd are shares added (0.08 is +8%); crit is added to the chance of a 会心 (0.18 to begin with). */
export type Nature={name:string;tier:NatureTier;weight:number;atk?:number;def?:number;spd?:number;crit?:number};
export const petNatures:Record<NatureId,Nature>={
 brave:{name:'勇猛',tier:'common',weight:14,atk:0.05,def:-0.06},
 steady:{name:'沉稳',tier:'common',weight:14,def:0.07,spd:-0.06},
 nimble:{name:'灵动',tier:'common',weight:14,spd:0.12,crit:0.05,def:-0.04},
 fierce:{name:'刚烈',tier:'common',weight:14,crit:0.06,def:-0.04},
 calm:{name:'温和',tier:'common',weight:14},
 tough:{name:'坚毅',tier:'rare',weight:12,atk:0.03,def:0.04},
 swift:{name:'迅捷',tier:'rare',weight:12,spd:0.1,crit:0.09},
 genius:{name:'天纵',tier:'legend',weight:6,atk:0.06,def:0.06,spd:0.06},
};
export const natureIds=Object.keys(petNatures) as NatureId[];
export const natureTierNames:Record<NatureTier,string>={common:'普通',rare:'稀有',legend:'传说'};
export const isNature=(x:unknown):x is NatureId=>typeof x==='string'&&Object.hasOwn(petNatures,x);
const totalWeight=natureIds.reduce((n,id)=>n+petNatures[id].weight,0);
/** 几率 of each 性格, a share of 1. */
export const natureOdds=(id:NatureId)=>petNatures[id].weight/totalWeight;
/** The 性格 a number from 0 up to 1 picks, by the weights; `not` is left out (洗心丹 never gives the same one back). */
export function drawNature(r:number,not?:NatureId):NatureId{
 const pool=natureIds.filter(id=>id!==not),sum=pool.reduce((n,id)=>n+petNatures[id].weight,0);
 let x=Math.max(0,Math.min(0.999999,r))*sum;
 for(const id of pool){x-=petNatures[id].weight;if(x<0)return id}
 return pool.at(-1)!;
}
/** The same number from a pet id every time (FNV-1a, then mixed like murmur3 so ids that differ by one letter land far
 * apart), for the 性格 of a pet whose 性格 was never drawn. */
function idShare(id:string){
 let h=0x811c9dc5;for(let i=0;i<id.length;i++){h^=id.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}
 h^=h>>>16;h=Math.imul(h,0x85ebca6b)>>>0;h^=h>>>13;h=Math.imul(h,0xc2b2ae35)>>>0;h^=h>>>16;
 return (h>>>0)/4294967296;
}
export const natureOf=(pet:{id:string;nature?:string}):NatureId=>isNature(pet.nature)?pet.nature:drawNature(idShare(pet.id));
const pct=(x:number)=>`${x>0?'+':'−'}${Math.round(Math.abs(x)*100)}%`;
/** 「攻击 +8%，防御 −5%」 for the page; 「没有增减」 for 温和. */
export function natureEffect(id:NatureId){
 const n=petNatures[id],parts=[n.atk&&`攻击 ${pct(n.atk)}`,n.def&&`防御 ${pct(n.def)}`,n.spd&&`速度 ${pct(n.spd)}`,n.crit&&`会心几率 ${n.crit>0?'+':'−'}${Math.round(Math.abs(n.crit)*100)} 点`].filter(Boolean);
 return parts.length?parts.join('，'):'没有增减';
}
/** 洗心丹: drawn again at once for 灵兽币; the owner may change the price (petPotionPrices.nature). */
export const petNatureItem={name:'洗心丹',price:100} as const;
