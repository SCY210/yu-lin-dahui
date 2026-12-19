/** 霜鹿劫礼各页签第一次出现的一句说明（app/raid-xmas.tsx）：点过「知道了」就记在这台设备上，不发给服务器。 */
export type XmasHint='go'|'help'|'shop';
const key=(id:XmasHint)=>'yulin-xmas-hint:'+id,changed='yulin-xmas-hint';
export function xmasHintSeen(id:XmasHint){try{return localStorage.getItem(key(id))==='1'}catch{return false}}
export function rememberXmasHint(id:XmasHint){
 try{localStorage.setItem(key(id),'1')}catch{/* 无痕模式：刷新后会再出现 */}
 window.dispatchEvent(new Event(changed));
}
export function subscribeXmasHints(cb:()=>void){window.addEventListener(changed,cb);return()=>window.removeEventListener(changed,cb)}
