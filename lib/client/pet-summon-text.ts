import type {PetRarity} from '../domain/pet-catalog';

/** 灵蛋召唤的规则（app/pet-summon.tsx 的「规则」和新玩法教程共用）。数值都读服务端下发的 summon（lib/domain/pets.ts summonView）。 */
export type SummonFacts={price:number;ten:number;pity:number;odds:readonly {rarity:PetRarity;rate:number}[]};
export function summonRules(s:SummonFacts){
 const rate=s.odds.map(o=>`${o.rarity} ${o.rate}%`).join('、');
 return [
  `召唤一次 ${s.price} 灵兽币，十连 ${s.price*s.ten} 灵兽币；十连至少有一颗 SR 以上。`,
  `先按稀有度分档（${rate}），再在这一档里平分；每种灵宠的概率见「概率公示」。`,
  `连续 ${s.pity-1} 次没出 SSR 或 SP，第 ${s.pity} 次必出其一，出了就重新计数。召唤一次和十连一起算，计数跟着账号走。`,
  '召出来的是还没孵的灵蛋，直接放进仓库，孵化巢空着就开始孵；孵化规则和以前一样。',
  `召出的灵蛋可以卖回宗门，得 ${Math.floor(s.price/2)} 灵兽币（一次召唤价的一半）。`,
  '限定灵宠召不出来：谱尼和只由宗主赠送的灵宠；首领战的凶水八宠、圣诞四宠能召。',
  '灵兽币不够或仓库放不下时，这次召唤整次不执行；网络重发同一次只算一次。',
  '连星只是仪式：按下召唤的那一刻，服务器就定好了结果，连得快慢、跳不跳过都不影响。',
  '商店里原来卖的灵蛋已全部停售；手里的旧蛋照常孵化、出售。',
 ];
}
