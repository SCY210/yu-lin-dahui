import {petBagLimit,petStorageLimit,type PetHolding,type PetRecord} from './pet-catalog';

/** 旧存档只存一个列表。先留下携带、孵化和守家位置，再按获得顺序取已破壳的灵宠。
 * 读取时不改存档，维护时固定位置，之后腾出的背包格子由本人决定放谁。 */
export function petSlots(h?:PetHolding){
 const bag:PetRecord[]=[],stored:PetRecord[]=[],waiting:PetRecord[]=[];
 for(const x of h?.items??[]){
  if(x.storage==='waiting')waiting.push(x);
  else if(x.storage==='stored')stored.push(x);
  else bag.push(x);
 }
 if(bag.length>petBagLimit){
  const carry=[...(h?.carry??[])].sort((a,b)=>a.at-b.at).at(-1);
  const keep=new Set([carry?.petId,h?.nest,...(h?.guards??[])]);
  const rank=(x:PetRecord)=>keep.has(x.id)?0:x.hatchedAt?1:2;
  const chosen=new Set([...bag].sort((a,b)=>rank(a)-rank(b)).slice(0,petBagLimit));
  for(const x of bag.splice(0))(chosen.has(x)?bag:stored).push(x);
 }
 if(stored.length>petStorageLimit)waiting.push(...stored.splice(petStorageLimit));
 // 背包与仓库都满时发放的奖励等到有空位再放入，不能阻塞整场首领战结算。
 while(waiting.length&&(bag.length<petBagLimit||stored.length<petStorageLimit)){
  (bag.length<petBagLimit?bag:stored).push(waiting.shift()!);
 }
 return {bag,stored,waiting};
}
export function bagPets(h?:PetHolding){return petSlots(h).bag}

export function settlePetSlots(h:PetHolding){
 if(h.items.length<=petBagLimit&&!h.items.some(x=>x.storage))return false;
 const {bag,stored,waiting}=petSlots(h);
 let changed=false;
 for(const x of bag)if(x.storage){delete x.storage;changed=true}
 for(const x of stored)if(x.storage!=='stored'){x.storage='stored';changed=true}
 for(const x of waiting)if(x.storage!=='waiting'){x.storage='waiting';changed=true}
 return changed;
}

/** 所有获得入口共用。购买、领取、赠送在扣款前另查总上限。 */
export function receivePet(h:PetHolding,pet:PetRecord){
 settlePetSlots(h);
 const {bag,stored}=petSlots(h);
 if(bag.length<petBagLimit)delete pet.storage;
 else pet.storage=stored.length<petStorageLimit?'stored':'waiting';
 h.items.push(pet);
}

export function removePet(h:PetHolding,pet:PetRecord){
 settlePetSlots(h);
 h.items=h.items.filter(x=>x!==pet);
 if(h.guards?.includes(pet.id))h.guards=h.guards.filter(id=>id!==pet.id);
 settlePetSlots(h);
}
