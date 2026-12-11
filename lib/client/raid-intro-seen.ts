/** Whether this account has seen the 白泽降临 popup for this 首领战 on this device (app/raid-intro.tsx). Kept apart so the
 * page can check without loading the popup. */
const seenKey=(raidId:string,accountId:string)=>`yulin-raid-intro:${raidId}:${accountId}`;
export function raidIntroSeen(raidId:string,accountId:string){try{return localStorage.getItem(seenKey(raidId,accountId))==='1'}catch{return false}}
export function rememberRaidIntro(raidId:string,accountId:string){try{localStorage.setItem(seenKey(raidId,accountId),'1')}catch{/* private mode: shown again next visit */}}
