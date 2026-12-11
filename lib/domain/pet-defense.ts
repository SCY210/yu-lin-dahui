import {petDefense,type FightStage} from './pet-battle-rules';
import type {PetKind} from './pet-catalog';
import {isClubOwner} from './ownership';
import type {State} from './types';

/** 仅由存储中的账号身份计算，页面不接收身份加成标记。普通属性面板和开战快照使用同一个实际防御。 */
export function petDefenseFactor(s:State,playerId:string){
 const account=s.accounts.find(a=>a.playerId===playerId);
 return account&&(account.role==='admin'||isClubOwner(s,account))?2:1;
}
export const petDefenseOf=(s:State,playerId:string,kind:PetKind,stage:FightStage,level:number)=>petDefense(kind,stage,level)*petDefenseFactor(s,playerId);
