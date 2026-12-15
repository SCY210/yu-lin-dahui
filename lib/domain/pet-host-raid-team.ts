import {clubOwnerId} from './ownership';
import {newPet,petStorage,storageClock} from './pets';
import {petSlots,receivePet} from './pet-storage';
import {affinityFor,type PetKind} from './pet-catalog';
import {emptyState,type State} from './types';

const releaseOwnerId=clubOwnerId(emptyState());
/** 宗主的首领战神队（2026-12-15 用户：给宗主配一个打 boss 神队，直接加进宗主背包里面）。
 * 用真实的首领战代码逐种模拟挑出来的：六只阿尔宙斯打九婴各关的伤害最高；昆仑白泽那一关五只阿尔宙斯加一只猰貐更高，猰貐放仓库备换。 */
export const hostRaidTeam:readonly PetKind[]=['arceus','arceus','arceus','arceus','arceus','arceus','yayu'];

/** 只发一次（回执 settings.hostRaidTeam），随维护事务提交。都是已破壳、化形、100 级的宗主赠予灵宠；
 * 六只阿尔宙斯按「与仓库互换」的规则一进一出换进背包，背包里原来的灵宠放到仓库（一只不少），正在出战、约战的不动。 */
export function grantHostRaidTeam(s:State,now:number){
 if(s.settings.hostRaidTeam||!s.settings.initialized||clubOwnerId(s)!==releaseOwnerId)return false;
 const owner=s.accounts.find(a=>a.id===releaseOwnerId),p=owner&&s.players.find(x=>x.id===owner.playerId);
 if(!owner||!p)return false;
 const h=p.pets??={items:[]};
 const made=hostRaidTeam.map(kind=>newPet(kind,'gift',now,{giftedBy:owner.id,hatchedAt:now,grownAt:now,ascendedAt:now,affinity:affinityFor(100,kind),curve:3}));
 for(const pet of made)receivePet(h,pet,storageClock(s,p,now));
 const team=new Set(made.filter(x=>x.kind==='arceus').map(x=>x.id));
 let swapped=0;
 for(const id of team){
  const {bag,stored}=petSlots(h);
  if(bag.some(x=>x.id===id)||!stored.some(x=>x.id===id))continue;
  for(const out of bag.filter(x=>!team.has(x.id))){
   try{petStorage(s,owner,{storeId:out.id,takeId:id},now);swapped++;break}catch{/* 这只正在出战或约战：换下一只 */}
  }
 }
 const inBag=petSlots(h).bag.filter(x=>team.has(x.id)).length;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:owner.id,action:'petGift',reason:`宗主首领战神队：${made.length} 只化形 100 级灵宠（六只阿尔宙斯、一只猰貐），${inBag} 只阿尔宙斯在背包`,
  changes:{playerId:p.id,pets:made.map(x=>({kind:x.kind,petId:x.id})),swapped}});
 s.settings.hostRaidTeam={version:'host-raid-v1',at:now,playerId:p.id,petIds:made.map(x=>x.id)};
 return true;
}
