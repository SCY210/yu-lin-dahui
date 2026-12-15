import {clubOwnerId} from './ownership';
import {newPet,petStorage,storageClock} from './pets';
import {petSlots,receivePet,removePet} from './pet-storage';
import {affinityFor,type PetKind} from './pet-catalog';
import {emptyState,type State} from './types';

const releaseOwnerId=clubOwnerId(emptyState());
/** 宝可梦灵蛋里的种类（阿尔宙斯、皮皮、可达鸭、皮卡丘）不进神队（2026-12-15 用户：不要放阿尔宙斯，神队不能包括 pokemon 蛋里的）。 */
export const pokeEggKinds:readonly PetKind[]=['arceus','fairy','psyduck','pikachu'];
/** 宗主的首领战神队（2026-12-15 用户：给宗主配一个打 boss 神队，直接加进宗主背包里面）。
 * 用真实的首领战代码逐种模拟挑出来的（去掉宝可梦灵蛋和谱尼）：小谍、巴巴、朏朏打九婴最强，三种伤害只差几个百分点；
 * 朏朏打昆仑白泽也高，所以各放两只。 */
export const hostRaidTeam:readonly PetKind[]=['duck','duck','xiushe','xiushe','feifei','feifei'];

/** 只发一次（回执 settings.hostRaidTeam），随维护事务提交。都是已破壳、化形、100 级的宗主赠予灵宠；
 * 按「与仓库互换」的规则一进一出换进背包，背包里原来的灵宠放到仓库（一只不少），正在出战、约战的不动。
 * 第一版带了阿尔宙斯：已经发出去的那几只收回，再发这一版。 */
export function grantHostRaidTeam(s:State,now:number){
 const prior=s.settings.hostRaidTeam;
 if(prior?.version==='host-raid-v2'||!s.settings.initialized||clubOwnerId(s)!==releaseOwnerId)return false;
 const owner=s.accounts.find(a=>a.id===releaseOwnerId),p=owner&&s.players.find(x=>x.id===owner.playerId);
 if(!owner||!p)return false;
 const h=p.pets??={items:[]},clock=storageClock(s,p,now);
 let taken:{kind:string;petId:string}[]=[];
 if(prior){
  const ids=new Set(prior.petIds),mine=h.items.filter(x=>ids.has(x.id));
  if(mine.some(x=>Math.max(x.battleUntil??0,x.raidUntil??0)>now))return false;   // 第一版的灵宠正在出战：打完再换
  const old=mine.filter(x=>x.source==='gift'&&x.giftedBy===owner.id);
  for(const x of old){if(h.nest===x.id)delete h.nest;removePet(h,x,clock)}
  taken=old.map(x=>({kind:x.kind,petId:x.id}));
 }
 const made=hostRaidTeam.map(kind=>newPet(kind,'gift',now,{giftedBy:owner.id,hatchedAt:now,grownAt:now,ascendedAt:now,affinity:affinityFor(100,kind),curve:3}));
 for(const pet of made)receivePet(h,pet,clock);
 const team=new Set(made.map(x=>x.id));
 let swapped=0;
 for(const id of team){
  const {bag,stored}=petSlots(h);
  if(bag.some(x=>x.id===id)||!stored.some(x=>x.id===id))continue;
  for(const out of bag.filter(x=>!team.has(x.id))){
   try{petStorage(s,owner,{storeId:out.id,takeId:id},now);swapped++;break}catch{/* 这只正在出战或约战：换下一只 */}
  }
 }
 const inBag=petSlots(h).bag.filter(x=>team.has(x.id)).length;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:owner.id,action:'petGift',reason:`宗主首领战神队：${made.length} 只化形 100 级灵宠（小谍、巴巴、朏朏各两只），${inBag} 只在背包${taken.length?`；收回第一版的 ${taken.length} 只`:''}`,
  changes:{playerId:p.id,pets:made.map(x=>({kind:x.kind,petId:x.id})),swapped,...(taken.length?{taken}:{})}});
 s.settings.hostRaidTeam={version:'host-raid-v2',at:now,playerId:p.id,petIds:made.map(x=>x.id)};
 return true;
}
