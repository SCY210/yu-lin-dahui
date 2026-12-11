import {petDefense,type FightStage} from './pet-battle-rules';
import type {PetKind} from './pet-catalog';
import {isClubOwner} from './ownership';
import type {State} from './types';

/** 仅由存储中的账号身份计算，页面不接收身份加成标记。普通属性面板和开战快照使用同一个实际防御。 */
export function petDefenseFactor(s:State,playerId:string){
 const account=s.accounts.find(a=>a.playerId===playerId);
 return account&&(account.role==='admin'||isClubOwner(s,account))?2:1;
}
/** 实际防御：宗主和管理员的灵宠只有守家（被挑战）时翻倍；出征、约战和属性面板都按原值（2026-12-11 宗主指示）。 */
export const petDefenseOf=(s:State,playerId:string,kind:PetKind,stage:FightStage,level:number,home:boolean)=>petDefense(kind,stage,level)*(home?petDefenseFactor(s,playerId):1);
