/** Whether this account has seen the 新玩法教程 on this device (app/new-feature-tour.tsx). Kept apart so the page can check
 * without loading the tutorial. Bump tourVersion for the next tutorial: everyone sees that one once. */
export const tourVersion='pet-summon-1';
const seenKey=(accountId:string)=>`yulin-tour:${tourVersion}:${accountId}`;
export function tourSeen(accountId:string){try{return localStorage.getItem(seenKey(accountId))==='1'}catch{return false}}
export function rememberTour(accountId:string){try{localStorage.setItem(seenKey(accountId),'1')}catch{/* private mode: shown again next visit */}}
/** 斗法页「斗法场地」一条上的首次提示（app/pet-field.tsx FieldStrip）：点过「场地说明」就不再显示。 */
const fieldHintKey=(accountId:string)=>`yulin-hint:pet-fields-1:${accountId}`;
export function fieldHintSeen(accountId:string){try{return localStorage.getItem(fieldHintKey(accountId))==='1'}catch{return true}}
export function rememberFieldHint(accountId:string){try{localStorage.setItem(fieldHintKey(accountId),'1')}catch{/* private mode */}}
/** 灵宠大赛页的首次提示（app/pet-cup.tsx Hint）：每一句点过「知道了」就不再显示。 */
const cupHintKey=(accountId:string,id:string)=>`yulin-hint:pet-cup-1:${id}:${accountId}`;
export function cupHintSeen(accountId:string,id:string){try{return localStorage.getItem(cupHintKey(accountId,id))==='1'}catch{return true}}
export function rememberCupHint(accountId:string,id:string){try{localStorage.setItem(cupHintKey(accountId,id),'1')}catch{/* private mode */}}
/** 斗法页「人机傀儡」的首次提示（app/pet-bots.tsx）：点过「知道了」就不再显示。 */
const botHintKey=(accountId:string)=>`yulin-hint:pet-bots-1:${accountId}`;
export function botHintSeen(accountId:string){try{return localStorage.getItem(botHintKey(accountId))==='1'}catch{return true}}
export function rememberBotHint(accountId:string){try{localStorage.setItem(botHintKey(accountId),'1')}catch{/* private mode */}}
/** 灵兽世界的首次提示（app/pet-world.tsx）：三页引导、每个地方的一句话、每个小游戏的第一次说明，看过就不再显示。 */
const worldHintKey=(accountId:string,id:string)=>`yulin-hint:world-${id}-1:${accountId}`;
export function worldHintSeen(accountId:string,id:string){try{return localStorage.getItem(worldHintKey(accountId,id))==='1'}catch{return true}}
export function rememberWorldHint(accountId:string,id:string){try{localStorage.setItem(worldHintKey(accountId,id),'1')}catch{/* private mode */}}
/** 灵蛋召唤台的首次提示（app/pet-summon.tsx）：点过「知道了」就不再显示。 */
const summonHintKey=(accountId:string)=>`yulin-hint:pet-summon-1:${accountId}`;
export function summonHintSeen(accountId:string){try{return localStorage.getItem(summonHintKey(accountId))==='1'}catch{return true}}
export function rememberSummonHint(accountId:string){try{localStorage.setItem(summonHintKey(accountId),'1')}catch{/* private mode */}}
