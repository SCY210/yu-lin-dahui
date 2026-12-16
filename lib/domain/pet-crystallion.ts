import type {Skill,Side,StrikeOptions,FightStage} from './pet-battle-rules';
import type {ScrollSide} from './pet-practice-books';
import {isCrystalLion} from './pet-catalog';

export const lion={since:71,strike:1,wall:.35,pounce:1.30,power:1.55,bonus:.30,lit:1.85} as const;
export const lionStatLean={atk:1,def:1.04,spd:.97,hp:1.03};
export const lionAttackStages:[number,number,number]=[1,1,1];
export const lionPowerCurve:{since:number;p:[number,number,number]}[]=[{since:lion.since,p:[.95,1.08,1.30]}];
export const lionLearnScale=.7;
export type LionMove='lionClaw'|'lionWing'|'lionPounce'|'lionBreak';
export const lionGuard='打空也开盾。对手下一招首段有效直击减伤 '+lion.wall*100+'%，辅助或全空也耗盾';
export const lionSkills:[Skill,Skill,Skill,Skill]=[
 {id:'lionClaw',name:'银鬃轻爪',cd:0,effect:'无属性普通攻击，伤害 ×1'},
 {id:'lionWing',name:'晶翼折光',cd:3,effect:'先轻击一次 ×'+lion.strike.toFixed(2)+'。'+lionGuard},
 {id:'lionPounce',name:'裂晶扑',cd:3,effect:'伤害 ×'+lion.pounce.toFixed(2)},
 {id:'lionBreak',name:'天翼破晶',cd:4,effect:'伤害 ×'+lion.power+'。亮核后立刻用这招，基础倍率改为 ×'+lion.lit},
];
export const lionGuide='晶翼只挡一段，和其他减伤取高。巧势可先拆盾，破障能穿盾。持续伤害、反伤、回响、追击和反击都不点亮晶核。';
export const lionTiming='化形后，带上天翼破晶，晶翼实际减伤才亮核。紧接着用天翼破晶；换宠、换招、跳过或打空都不保留。与蓄力取高。落羽潭只减当次来伤，不点亮晶核。';
/** 展示本命招式的基础倍率，修炼和配招后的实际效果以技能栏为准。 */
export function crystalGuide(stage:'baby'|'adult'|'ascend'){
 const wing='晶翼折光先打一次土系攻击（固定 ×'+lion.strike.toFixed(2)+'），打空也开盾。对手下一招的首段有效直击减伤 '+Math.round(lion.wall*100)+'%。';
 if(stage==='baby')return wing+'对手打空或用辅助也会耗掉护翼。';
 if(stage==='adult')return wing+'成年解锁裂晶扑，基础伤害 ×'+lion.pounce.toFixed(2)+'。';
 return wing+'实际挡下伤害才亮核，下一招接天翼破晶，基础伤害从 ×'+lion.power.toFixed(2)+' 提到 ×'+lion.lit.toFixed(2)+'。';
}

export type Crystal='core'|{linked:boolean;saved?:number};
export function lionLinked(stage:FightStage,ids:readonly string[],sheet?:Side['f']['sheet']){
 return stage==='ascend'&&ids.includes('lionWing')&&ids.includes('lionBreak')&&!sheet?.lionWing?.replace&&
  !sheet?.lionBreak?.replace&&sheet?.lionBreak?.power===undefined;
}
type Note={note?:string};
const note=(s:Note,part:string)=>{s.note=s.note?s.note+'，'+part:part};

/** 晶核只留给紧接的一手。控制跳过也耗掉，不能靠没命中把它存到下一次。 */
export function beginLion(me:Side,v:number){
 const lit=v>=lion.since&&isCrystalLion(me.f.kind)&&me.f.stage==='ascend'&&me.crystal==='core';
 delete me.crystal;return lit;
}
/** 晶核改变的是本命基础倍率，仍走本招成长；另有预置蓄力时只取更高的那一份。 */
export function crystalBase(me:Side,step:Note){
 if(me.charged||me.tiger==='ready'){note(step,'晶核与蓄力取高');return lion.power}
 note(step,'晶核·破晶 ×'+lion.lit);return lion.lit;
}
/** 已经过闪避、免疫、护体、御势和三势。整招只占首段正伤；取高后没多挡下一点，不点亮。
 * 首领取原始来伤与既有保命上限中更低的结果，不能重复减免或扩大保命上限。 */
export function interceptWing(foe:ScrollSide,raw:number,damage:number,opts:StrikeOptions,previous=0){
 const shield=foe.crystal;
 if(!shield||shield==='core'||shield.saved!==undefined||damage<=0||opts.claw)return damage;
 const after=opts.breakWard?damage:Math.min(damage,Math.max(1,Math.round(raw*(1-lion.wall))));
 shield.saved=Math.min(foe.hp,damage)-Math.min(foe.hp,after);
 const ward=foe.scrollGuard;
 if(shield.saved&&ward&&ward.saved>previous)ward.covered=(ward.covered??0)+ward.saved-previous;
 return after;
}
/** 打完整招再亮核，保留原有「正在护体」判定。没挡伤也耗掉，不能留给追击或下一只宠。 */
export function finishWing(foe:Side,step:Note){
 if(!foe.crystal||foe.crystal==='core')return;
 const {saved,linked}=foe.crystal;delete foe.crystal;
 if(!saved)return;
 if(linked&&foe.hp>0)foe.crystal='core';
 note(step,'晶翼减伤 '+saved+(foe.crystal?'，晶核点亮':''));
}
