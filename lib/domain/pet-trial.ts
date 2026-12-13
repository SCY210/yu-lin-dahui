import {isShanhaiKind,petGrade,petInfo,shanhaiBeasts,type PetKind,type ShanhaiKind} from './pet-catalog';

/** 演武场仍复用八兽的技能与造型；正式获取只走山海灵蛋。 */
export const practiceBeasts=shanhaiBeasts;
export type TrialKind=ShanhaiKind;
export type BattleKind=PetKind;
export const isTrialKind=isShanhaiKind;
export const battleInfo=petInfo;
export const battleGrade=petGrade;
