/** 只包含能展示给玩家的掉落数字。历史对局未带配置时使用最初的固定表。 */
type Row=[number,number,number]|[number,number,number,number,number];
export type TarnRewards={
 revision:number;base:Row;marks:Row;chance:Row;
 daily:number;risk:number;doubleMarks:number;overflow:number;lunaChance:number;lunaPity:number
};
export const initialTarnRewards:TarnRewards={
 revision:0,base:[4,12,30],marks:[1,2,3],chance:[0,35,70],
 daily:6,risk:2,doubleMarks:1,overflow:2,lunaChance:2,lunaPity:40
};
/** 旧三境配置和进行中快照不改写。后两境的初始值单列，不按宗主早期设置的月渊数值放大。 */
export function fiveRewards(saved:TarnRewards=initialTarnRewards):TarnRewards{
 if(saved.base.length===5)return saved;
 const extend=(row:Row,a:number,b:number):Row=>[row[0],row[1],row[2],a,b];
 return {...saved,base:extend(saved.base,33,36),marks:extend(saved.marks,3,3),chance:extend(saved.chance,70,70)};
}
export const prizeLimits={moon:9999,marks:10,percent:100,pity:500};
export function rewardPreview(rewards:TarnRewards,z:number,daily:boolean,risks=0){
 if(z>=3)rewards=fiveRewards(rewards);
 const base=rewards.base[z],bonus=daily?rewards.daily:0,risk=risks*rewards.risk;
 return {base,bonus,risk,moons:base+bonus+risk,marks:rewards.marks[z]+(risks===2?rewards.doubleMarks:0),chance:rewards.chance[z]};
}
