import {battleRulesVersion,side} from './pet-battle-rules';
import {speedUnits} from './pet-initiative';
import {isNature} from './pet-natures';
import {battleInfo} from './pet-trial';

export type SpeedPet={kind:string;stage:string;nature?:unknown};
const speeds=new Map<string,number>();
/** 只取实际开战面板的速度，不复制种类系数或性格表。等级、气血不参与速度。
 * 缓存只用名录、阶段和已知性格，不存玩家信息，最多每种 3 ×（性格数 + 1）项。 */
export function petBattleSpeed({kind,stage,nature}:SpeedPet,version=battleRulesVersion,options?:{raid?:true}){
 if(stage!=='baby'&&stage!=='adult'&&stage!=='ascend')return;
 const n=isNature(nature)?nature:undefined,key=kind+':'+stage+':'+(n??'')+':'+Math.min(version,battleRulesVersion)+':'+(options?.raid?1:0);
 const cached=speeds.get(key);if(cached!==undefined)return cached;
 const entry=battleInfo(kind);if(!entry)return;
 const {spd}=side({kind:entry.id,stage,nature:n,level:1,hp:0,max:0},version,options);
 const speed=speedUnits(spd)/speedUnits(1);
 speeds.set(key,speed);
 return speed;
}
/** 至少三位。个别山海灵兽叠加性格后有第四位，保留它，避免把不同速度显示成同速。 */
export function speedText(speed:number|undefined){
 return typeof speed==='number'&&Number.isFinite(speed)?speed.toFixed(4).replace(/0$/,''):'';
}
export function petSpeedLabel(pet:SpeedPet,version=battleRulesVersion,options?:{raid?:true}){
 const value=speedText(petBattleSpeed(pet,version,options));
 return value?(isNature(pet.nature)?'速度 ':'基础速度 ')+value:'';
}
