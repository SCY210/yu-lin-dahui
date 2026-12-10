import {clubOwnerId} from './ownership';
import {isGuest} from './guests';
import {petGift,petHoldLimit,type PetKind} from './pets';
import {emptyState,type State} from './types';

/** 当前站点宗主授权的一次性赠蛋。只认原有已验证宗主，其他站点和测试俱乐部不自动执行。 */
const releaseOwnerId=clubOwnerId(emptyState());
export function grantPetLaunchGifts(s:State,now:number){
 if(s.settings.petLaunchGifts||!s.settings.initialized||clubOwnerId(s)!==releaseOwnerId)return false;
 const owner=s.accounts.find(a=>a.id===releaseOwnerId);if(!owner)return false;
 const players=new Map(s.players.map(p=>[p.id,p]));
 const formal=(id:string)=>players.get(id)?.enabled&&!isGuest(s,id);
 if(!formal(owner.playerId))return false;
 const deputies=s.accounts.filter(a=>a.role==='admin'&&a.id!==owner.id&&formal(a.playerId));
 if(deputies.length!==1||deputies[0].playerId===owner.playerId)return false;
 const deputy=deputies[0],targets:[string,PetKind][]=[[deputy.playerId,'fairy'],[owner.playerId,'psyduck']];
 // 两笔都能完成才改变状态，空间不足不影响网站读取；下一次有空位时再尝试。
 if(targets.some(([id,kind])=>{const h=players.get(id)!.pets;return !h?.items.some(p=>p.kind===kind)&&(h?.items.length??0)>=petHoldLimit}))return false;
 const petIds=targets.map(([playerId,kind])=>players.get(playerId)!.pets?.items.find(p=>p.kind===kind)?.id??petGift(s,owner,{playerId,kind},now).id);
 s.settings.petLaunchGifts={version:'fairy-psyduck-v1',at:now,ownerPlayerId:owner.playerId,deputyPlayerId:deputy.playerId,petIds};
 return true;
}
