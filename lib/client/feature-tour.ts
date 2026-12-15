/** Whether this account has seen the 新玩法教程 on this device (app/new-feature-tour.tsx). Kept apart so the page can check
 * without loading the tutorial. Bump tourVersion for the next tutorial: everyone sees that one once. */
export const tourVersion='pet-fields-1';
const seenKey=(accountId:string)=>`yulin-tour:${tourVersion}:${accountId}`;
export function tourSeen(accountId:string){try{return localStorage.getItem(seenKey(accountId))==='1'}catch{return false}}
export function rememberTour(accountId:string){try{localStorage.setItem(seenKey(accountId),'1')}catch{/* private mode: shown again next visit */}}
/** 斗法页「斗法场地」一条上的首次提示（app/pet-field.tsx FieldStrip）：点过「场地说明」就不再显示。 */
const fieldHintKey=(accountId:string)=>`yulin-hint:pet-fields-1:${accountId}`;
export function fieldHintSeen(accountId:string){try{return localStorage.getItem(fieldHintKey(accountId))==='1'}catch{return true}}
export function rememberFieldHint(accountId:string){try{localStorage.setItem(fieldHintKey(accountId),'1')}catch{/* private mode */}}
