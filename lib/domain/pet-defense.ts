import {petDefense,type FightStage} from './pet-battle-rules';
import type {PetKind} from './pet-catalog';

/** 实际防御：所有人一样，按原值。之前宗主和管理员的灵宠守家（被挑战）时翻倍，2026-12-11 按宗主要求去掉；
 * 战报各自保存开战时的防御（PetBattleSide.defense），所以那以前翻倍的战报照原样回放。 */
export const petDefenseOf=(kind:PetKind,stage:FightStage,level:number)=>petDefense(kind,stage,level);
