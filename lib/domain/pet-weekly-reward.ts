export const weeklyDefaultCoins=800,weeklyMaxCoins=10000;
export const weeklyPrizeLabel=(coins:number|null)=>coins===null?'化形丹 ×1（旧奖励）':coins===0?'无灵兽币奖励':coins+' 灵兽币';
