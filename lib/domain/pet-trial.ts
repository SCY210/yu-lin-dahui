import {isShanhaiKind,petGrade,petInfo,shanhaiBeasts,type PetKind,type ShanhaiKind} from './pet-catalog';

/** 演武场仍复用八兽的技能与造型；正式获取只走山海灵蛋。 */
export const shanhaiWaterSince=55;
const oldZhulong='火' as const;
export const practiceBeasts=shanhaiBeasts.map(p=>p.id==='zhulong'?{...p,element:oldZhulong}:p);
/** 同名的山海试用不改系，回放与在途对战按开战版本。正式名录也用于喂蛋。 */
export const battleElementAt=(kind:string,v?:number,practiceMyth=false)=>
 kind==='zhulong'&&(practiceMyth||v!==undefined&&v<shanhaiWaterSince)?oldZhulong:petInfo(kind)?.element;
export type TrialKind=ShanhaiKind;
export type BattleKind=PetKind;
export const isTrialKind=isShanhaiKind;
export const battleInfo=petInfo;
export const battleGrade=petGrade;
