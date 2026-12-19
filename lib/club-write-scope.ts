// 只修改球友、设置，或在流水及审计列表追加行。首领战的顺带结算也在这些范围内。
const limitedWrites=new Set(['petBattle','petBotBattle','petBotRefresh','petDuelInvite','petDuelAnswer','petDuelCancel','petDuelMatch','petDuelSettle','petVisit','petRaidHit','petRaidSkip','petRaidSnow','petRaidLamp','petRaidSearch','petRaidShop','petHeal','petHealGrant','petGuards','petStorage','petSoulRelease','petRename','petCare','petSupportEggs','petBattleSeen','petPracticeStart','petWeeklyClear','petWeeklyClaim','petDailyDungeon','petLingxu','petWorld','petLingyuan','treasureRedPacket','treasureRedPacketGrab']);
export const changesOnlyMemberData=(action?:string)=>limitedWrites.has(action??'');
export function usesUnchangedRatings(action:string){
 return changesOnlyMemberData(action)||['register','cancel','courtRegister','courtCancel'].includes(action);
}
