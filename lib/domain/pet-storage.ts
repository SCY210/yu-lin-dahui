import {fightStage,maxOf,petHp} from './pet-health';
import {msToReach,woundLine} from './pet-battle-rules';
import type {RatedGame} from './realm-rating';
import {petBagLimit,petStorageLimit,type PetHolding,type PetRecord} from './pet-catalog';

/** 旧存档只存一个列表。先留下携带、孵化和守家位置，再按获得顺序取已破壳的灵宠。
 * 读取时不改存档，维护时固定位置，不足六只时按仓库列表顺序补入，之后才安置排队的奖励。
 * 灵蛋只放仓库（2026-12-13 宗主）：没破壳的一律算仓库，在仓库里放进孵化巢孵；背包只放破壳的灵宠，补位也只补破壳的。 */
export function petSlots(h?:PetHolding){
 const bag:PetRecord[]=[],stored:PetRecord[]=[],waiting:PetRecord[]=[];
 for(const x of h?.items??[]){
  if(x.storage==='waiting')waiting.push(x);
  else if(x.storage==='stored'||!x.hatchedAt)stored.push(x);
  else bag.push(x);
 }
 if(bag.length>petBagLimit){
  const carry=[...(h?.carry??[])].sort((a,b)=>a.at-b.at).at(-1);
  const keep=new Set([carry?.petId,h?.nest,...(h?.guards??[])]);
  const rank=(x:PetRecord)=>keep.has(x.id)?0:1;
  const chosen=new Set([...bag].sort((a,b)=>rank(a)-rank(b)).slice(0,petBagLimit));
  for(const x of bag.splice(0))(chosen.has(x)?bag:stored).push(x);
  // 仓库按获得顺序排，整理前后一样（灵蛋一开始就在仓库里）
  const at=new Map((h?.items??[]).map((x,i)=>[x,i]));stored.sort((a,b)=>at.get(a)!-at.get(b)!);
 }
 // 老版本允许单独入库。旧存档和卖蛋、喂养等腾出的位置都按相同规则补齐。
 if(bag.length<petBagLimit&&stored.length){
  const fill=new Set(stored.filter(x=>x.hatchedAt).slice(0,petBagLimit-bag.length));
  if(fill.size){
   for(let i=stored.length-1;i>=0;i--)if(fill.has(stored[i]))stored.splice(i,1);
   // 保留原获得顺序，避免第一次整理前后背包的显示顺序变化。
   const was=new Set(bag);bag.length=0;
   for(const x of h?.items??[])if(was.has(x)||fill.has(x))bag.push(x);
  }
 }
 if(stored.length>petStorageLimit)waiting.push(...stored.splice(petStorageLimit));
 // 背包与仓库都满时发放的奖励等到有空位再放入，不能阻塞整场首领战结算。
 while(waiting.length&&(bag.length<petBagLimit||stored.length<petStorageLimit)){
  const x=waiting[0];
  if(x.hatchedAt&&bag.length<petBagLimit)bag.push(x);
  else if(stored.length<petStorageLimit)stored.push(x);
  else break;
  waiting.shift();
 }
 return {bag,stored,waiting};
}
export function bagPets(h?:PetHolding){return petSlots(h).bag}

/** 只在第一次冻结受伤灵宠时读取陪伴局数，常规读取无需重算赛程。 */
export type StorageClock={now:number;rate:number;games:()=>readonly RatedGame[]};

/** 入库和自动补位走同一个时钟。旧存档首次整理时保留当时已经恢复的气血。 */
export function placePet(h:PetHolding,pet:PetRecord,storage:PetRecord['storage'],clock:StorageClock){
 const stage=fightStage(pet);
 let changed=pet.storage!==storage;
 if(storage){
  if(stage&&pet.fight&&!pet.fight.paused){
   const {now,rate}=clock;
   const {hp,max}=petHp(pet,h,clock.games(),now,rate);
   pet.fight={hp,at:now,paused:true};
   // 暂停未结束的重伤。已经痊愈的只固定原有结束时间，避免再次入库时被判重伤。
   for(const w of pet.wounds??[])if(w.cured===undefined){
    if(hp>=woundLine(max))w.cured=Math.max(w.at,Math.min(w.heals??now,now));
    else delete w.heals;
   }
   changed=true;
  }
  if(changed)pet.storage=storage;
 }else{
  if(stage&&pet.fight?.paused){
   const {now,rate}=clock,max=maxOf(pet,stage),hp=pet.fight.hp;
   pet.fight={hp,at:now};
   for(const w of pet.wounds??[])if(w.cured===undefined){
    w.heals=now+msToReach(hp,woundLine(max),max,rate,now,h.buffs?.regen);
   }
   changed=true;
  }
  if(changed)delete pet.storage;
 }
 return changed;
}

export function settlePetSlots(h:PetHolding,clock:StorageClock){
 if(h.items.length<=petBagLimit&&!h.items.some(x=>x.storage||x.fight?.paused||!x.hatchedAt))return false;
 const {bag,stored,waiting}=petSlots(h);
 let changed=false;
 for(const x of bag)if(placePet(h,x,undefined,clock))changed=true;
 for(const x of stored)if(placePet(h,x,'stored',clock))changed=true;
 for(const x of waiting)if(placePet(h,x,'waiting',clock))changed=true;
 return changed;
}

/** 所有获得入口共用。购买、领取、赠送在扣款前另查总上限。 */
export function receivePet(h:PetHolding,pet:PetRecord,clock:StorageClock){
 settlePetSlots(h,clock);
 const {bag,stored}=petSlots(h);
 placePet(h,pet,pet.hatchedAt&&bag.length<petBagLimit?undefined:stored.length<petStorageLimit?'stored':'waiting',clock);
 h.items.push(pet);
}

export function removePet(h:PetHolding,pet:PetRecord,clock:StorageClock){
 settlePetSlots(h,clock);
 h.items=h.items.filter(x=>x!==pet);
 if(h.guards?.includes(pet.id))h.guards=h.guards.filter(id=>id!==pet.id);
 settlePetSlots(h,clock);
}
