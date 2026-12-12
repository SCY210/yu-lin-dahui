// 服务器校验码、红包弹窗和宝阁记录共用相同的过期时间。
export const redPacketRules={keep:20,hours:24,maxTotal:100000,maxCount:200,showDays:3} as const;
export const redPacketHiddenAt=(packet:{at:number})=>packet.at+redPacketRules.showDays*86400000;
