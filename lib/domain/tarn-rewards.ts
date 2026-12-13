/** 只包含能展示给玩家的掉落数字。历史对局未带配置时使用最初的固定表。 */
export type TarnRewards={
 revision:number;base:[number,number,number];marks:[number,number,number];chance:[number,number,number];
 daily:number;risk:number;doubleMarks:number;overflow:number;lunaChance:number;lunaPity:number
};
export const initialTarnRewards:TarnRewards={
 revision:0,base:[4,12,30],marks:[1,2,3],chance:[0,35,70],
 daily:6,risk:2,doubleMarks:1,overflow:2,lunaChance:2,lunaPity:40
};
export const prizeLimits={moon:9999,marks:10,percent:100,pity:500};
export function rewardPreview(rewards:TarnRewards,z:number,daily:boolean,risks=0){
 const base=rewards.base[z],bonus=daily?rewards.daily:0,risk=risks*rewards.risk;
 return {base,bonus,risk,moons:base+bonus+risk,marks:rewards.marks[z]+(risks===2?rewards.doubleMarks:0),chance:rewards.chance[z]};
}
