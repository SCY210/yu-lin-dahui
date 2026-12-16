import {isCrystalLion,isDesignKind,isShanhaiKind,petGrade,petInfo,shanhaiBeasts,type PetKind,type ShanhaiKind} from './pet-catalog';

export const lionDualSince=73;

/** 演武场仍复用八兽的技能与造型；正式获取只走山海灵蛋。 */
export const shanhaiWaterSince=55;
export const shanhaiTrialWaterSince=56;
export const practiceBeasts=shanhaiBeasts;
/** 正式烛龙先转水，演武「山海试用」下一版跟进。回放与在途对战按开战版本。 */
export const battleElementAt=(kind:string,v?:number,practiceMyth=false)=>
 isCrystalLion(kind)&&v!==undefined&&v<lionDualSince?'土':kind==='zhulong'&&v!==undefined&&v<(practiceMyth?shanhaiTrialWaterSince:shanhaiWaterSince)?'火':petInfo(kind)?.element;
export type TrialKind=ShanhaiKind;
export type BattleKind=PetKind;
/** 设计稿的五只新灵宠和山海八兽一样，正式斗法直接用本命机制。 */
export const isTrialKind=(kind:string)=>isShanhaiKind(kind)||isDesignKind(kind);
export const battleInfo=petInfo;
export const battleGrade=petGrade;
