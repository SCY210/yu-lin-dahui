import {puniPassives,skillMaxLevel,type SkillId} from './pet-battle-rules';
import type {State} from './types';

/** v25 封印改为天生被动：原先修炼封印用掉的悟道丹原数退回，不删除主动招式或秘术的等级。 */
export function refundPuniSealTraining(s:State,now:number){
 let changed=false;const ids=new Set<SkillId>(puniPassives.map(x=>x.id));
 for(const p of s.players){const h=p.pets;if(!h)continue;
  for(const pet of h.items){if(pet.kind!=='puni')continue;
   const old=[...ids].filter(id=>Object.hasOwn(pet.skills??{},id)),stale=pet.loadout?.some(id=>ids.has(id));if(!old.length&&!stale)continue;
   let refund=0;const skills={...pet.skills};
   for(const id of old){const level=Math.min(skillMaxLevel,Math.max(1,Math.floor(skills[id]??1)));if(id!=='seal_cycle')refund+=level*(level-1)/2;delete skills[id]}
   pet.skills=skills;if(stale)pet.loadout=pet.loadout!.filter(id=>!ids.has(id));
   if(refund)h.potions={...h.potions,wisdom:(h.potions?.wisdom??0)+refund};
   s.audits.push({id:crypto.randomUUID(),at:now,actor:'system:puni-soul',action:'puniSoulMigration',reason:'七道封印改为天生魂印，退回旧封印修炼消耗',changes:{playerId:p.id,petId:pet.id,wisdom:refund}});changed=true;
  }
 }
 return changed;
}
