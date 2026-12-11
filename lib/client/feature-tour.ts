/** Whether this account has seen the 新玩法教程 on this device (app/new-feature-tour.tsx). Kept apart so the page can check
 * without loading the tutorial. Bump tourVersion for the next tutorial: everyone sees that one once. */
export const tourVersion='pet-duel-skills-1';
const seenKey=(accountId:string)=>`yulin-tour:${tourVersion}:${accountId}`;
export function tourSeen(accountId:string){try{return localStorage.getItem(seenKey(accountId))==='1'}catch{return false}}
export function rememberTour(accountId:string){try{localStorage.setItem(seenKey(accountId),'1')}catch{/* private mode: shown again next visit */}}
