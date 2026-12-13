import {isShanhaiKind,petGrade,petInfo,shanhaiBeasts,type PetKind,type ShanhaiKind} from './pet-catalog';

/** 演武场仍复用八兽的技能与造型；正式获取只走山海灵蛋。 */
export const shanhaiWaterSince=55;
export const shanhaiTrialWaterSince=56;
export const practiceBeasts=shanhaiBeasts;
/** 正式烛龙先转水，演武「山海试用」下一版跟进。回放与在途对战按开战版本。 */
export const battleElementAt=(kind:string,v?:number,practiceMyth=false)=>
 kind==='zhulong'&&v!==undefined&&v<(practiceMyth?shanhaiTrialWaterSince:shanhaiWaterSince)?'火':petInfo(kind)?.element;
export type TrialKind=ShanhaiKind;
export type BattleKind=PetKind;
export const isTrialKind=isShanhaiKind;
export const battleInfo=petInfo;
export const battleGrade=petGrade;
