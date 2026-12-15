/** 斗法人机的难度和默认奖励（lib/domain/pet-bots.ts 生成傀儡、结算）。单独放着，战报列表只要名字，不用带上生成傀儡的代码。 */
export const botTiers=['easy','normal','hard'] as const;
export type BotTier=typeof botTiers[number];
/** 等级差按模拟定（同阶、技能未修炼时胜率约九成、五成多、不到三成）；困难用稀有和山海的种类。 */
export const botTierInfo:Record<BotTier,{name:string;puppet:string;levelGap:number}>={
 easy:{name:'简单',puppet:'木傀儡',levelGap:-4},
 normal:{name:'普通',puppet:'铜傀儡',levelGap:-1},
 hard:{name:'困难',puppet:'玄铁傀儡',levelGap:2},
};
/** 赢了得、输了扣的灵兽币，按简单、普通、困难的顺序。宗主可改（petBotRewards）。 */
export type BotRewards={win:[number,number,number];fine:[number,number,number]};
export const defaultBotRewards:BotRewards={win:[6,15,35],fine:[2,5,10]};
export const botRewardMax=1000;
/** 「换一批」之间要等多久；打赢的那一档马上换新的，不受这个限制。 */
export const botRefreshMs=20*60000;
export const botLogLimit=12;
