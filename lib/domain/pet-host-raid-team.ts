import {clubOwnerId} from './ownership';
import {newPet,petStorage,storageClock} from './pets';
import {petSlots,receivePet,removePet} from './pet-storage';
import {affinityFor,petInfo,petPokeKinds,type PetKind} from './pet-catalog';
import {movesOf,skillMaxLevel,type ArtId,type SkillId} from './pet-battle-rules';
import {emptyState,type State} from './types';

const releaseOwnerId=clubOwnerId(emptyState());
/** 不进神队的种类（2026-12-15 用户：不要放阿尔宙斯，神队不能包括 pokemon 蛋里的；限定也不可以放；灵鸭也是限定）：
 * 宝可梦灵蛋里的，和所有只能宗主赠予、定向发放的（图鉴 pool 是 gift：谱尼、灵鸭、限定赠蛋、首领战奖励灵宠等）。
 * 剩下的都是免费领取、灵蛋里能抽到的。 */
export const hostTeamBanned=(kind:PetKind)=>petPokeKinds.includes(kind)||petInfo(kind)?.pool==='gift';
/** 2026-12-15 用户：技能也要升满，然后 Lv 到 25 级，模拟当前最强阵容。 */
export const hostTeamLevel=25;
/** 宗主的首领战神队（2026-12-15 用户：给宗主配一个打 boss 神队，直接加进宗主背包里面；要带秘术配最强的）。
 * 用真实的首领战代码模拟挑出来的（25 级、化形、技能和秘术全满，去掉 hostTeamBanned）。首领战只用携带技能里的秘术，
 * 所以种类、秘术和携带技能一起挑；只看现在还要打的九婴和射日（前面五害已经倒了），潮汐五种弱点各打一次取平均。
 * 六只小鲲各学风息、透甲针，带扶摇、九万里、风息、透甲针最高，比混进白虎、小闪、麟宝都高，
 * 打九婴平均是上一版六只小澜的三倍多（用户：才打了 2670）。 */
export const hostRaidTeam:readonly PetKind[]=['kun','kun','kun','kun','kun','kun'];
export const hostTeamArts:readonly ArtId[]=['stanceBreath','stancePierce'];
export const hostTeamLoadout:readonly SkillId[]=['soar','nine','stanceBreath','stancePierce'];

/** 只发一次（回执 settings.hostRaidTeam），随维护事务提交。都是已破壳、化形、25 级、技能全满的宗主赠予灵宠；
 * 按「与仓库互换」的规则一进一出换进背包，背包里原来的灵宠放到仓库（一只不少），正在出战、约战的不动。
 * 之前的版本（阿尔宙斯；小谍、巴巴、朏朏；小谍、小闪；小闪、昼夜；小澜）已经发出去的那几只收回，再发这一版。 */
export function grantHostRaidTeam(s:State,now:number){
 const prior=s.settings.hostRaidTeam;
 if(prior?.version==='host-raid-v6'||!s.settings.initialized||clubOwnerId(s)!==releaseOwnerId)return false;
 const owner=s.accounts.find(a=>a.id===releaseOwnerId),p=owner&&s.players.find(x=>x.id===owner.playerId);
 if(!owner||!p)return false;
 const h=p.pets??={items:[]},clock=storageClock(s,p,now);
 let taken:{kind:string;petId:string}[]=[];
 if(prior){
  const ids=new Set(prior.petIds),mine=h.items.filter(x=>ids.has(x.id));
  if(mine.some(x=>Math.max(x.battleUntil??0,x.raidUntil??0)>now))return false;   // 旧版的灵宠正在出战：打完再换
  const old=mine.filter(x=>x.source==='gift'&&x.giftedBy===owner.id);
  for(const x of old){if(h.nest===x.id)delete h.nest;removePet(h,x,clock)}
  taken=old.map(x=>({kind:x.kind,petId:x.id}));
 }
 const made=hostRaidTeam.map(kind=>newPet(kind,'gift',now,{giftedBy:owner.id,hatchedAt:now,grownAt:now,ascendedAt:now,affinity:affinityFor(hostTeamLevel,kind),curve:3,
  skills:Object.fromEntries([...movesOf({kind,stage:'ascend'}).map(m=>m.id),...hostTeamArts].map(id=>[id,skillMaxLevel])),
  arts:[...hostTeamArts],artOn:hostTeamArts[0],loadout:[...hostTeamLoadout]}));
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
 s.audits.push({id:crypto.randomUUID(),at:now,actor:owner.id,action:'petGift',reason:`宗主首领战神队：${made.length} 只化形 25 级、技能全满的灵宠（六只小鲲，风息、透甲针全满并带上），${inBag} 只在背包${taken.length?`；收回旧版的 ${taken.length} 只`:''}`,
  changes:{playerId:p.id,pets:made.map(x=>({kind:x.kind,petId:x.id})),swapped,...(taken.length?{taken}:{})}});
 s.settings.hostRaidTeam={version:'host-raid-v6',at:now,playerId:p.id,petIds:made.map(x=>x.id)};
 return true;
}
