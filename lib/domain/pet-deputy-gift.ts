import {clubOwnerId} from './ownership';
import {isGuest} from './guests';
import {newPet,storageClock} from './pets';
import {receivePet} from './pet-storage';
import {petHoldLimit} from './pet-catalog';
import {emptyState,type State} from './types';

const releaseOwnerId=clubOwnerId(emptyState());
/** 按已保存的角色向唯一副宗主发一次谱尼蛋。与原来皮皮、可达鸭的回执独立，随维护事务原子提交。 */
export function grantPetDeputyGift(s:State,now:number){
 return grantOnce(s,now,'puni');
}
/** 九尾狐单独记账，谱尼已发放或已收回都不影响本次赠蛋。 */
export function grantFeiyueDeputyGift(s:State,now:number){
 return grantOnce(s,now,'feiyue');
}
function grantOnce(s:State,now:number,kind:'puni'|'feiyue'){
 const receipt=kind==='puni'?s.settings.petDeputyGift:s.settings.feiyueDeputyGift;
 if(receipt||!s.settings.initialized||clubOwnerId(s)!==releaseOwnerId)return false;
 const owner=s.accounts.find(a=>a.id===releaseOwnerId);if(!owner)return false;
 const players=new Map(s.players.map(p=>[p.id,p]));
 const deputies=s.accounts.filter(a=>a.role==='admin'&&a.id!==owner.id&&a.playerId!==owner.playerId&&players.get(a.playerId)?.enabled&&!isGuest(s,a.playerId));
 if(deputies.length!==1)return false;
 const p=players.get(deputies[0].playerId)!,prior=p.pets?.items.find(x=>x.kind===kind);
 if(!prior&&(p.pets?.items.length??0)>=petHoldLimit)return false;
 const pet=prior??newPet(kind,'gift',now,{giftedBy:owner.id});
 if(!prior){
  const h=p.pets??={items:[]};receivePet(h,pet,storageClock(s,p,now));
  if(pet.storage!=='waiting'&&!pet.hatchedAt&&!h.nest){h.nest=pet.id;pet.nestAt=now}
  s.audits.push({id:crypto.randomUUID(),at:now,actor:owner.id,action:'petGift',reason:kind==='puni'?'赠予专属灵蛋':'副宗主一次性赠予绯月九尾灵蛋',changes:{playerId:p.id,kind:pet.kind,petId:pet.id}});
 }
 const issued={at:now,playerId:p.id,petId:pet.id};
 if(kind==='puni')s.settings.petDeputyGift={version:'puni-v1',...issued};
 else s.settings.feiyueDeputyGift={version:'feiyue-v1',...issued};
 return true;
}
