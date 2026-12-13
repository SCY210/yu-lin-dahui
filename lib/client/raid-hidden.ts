import {useSyncExternalStore} from 'react';

/** 首领战结束以后可以隐藏（2026-12-13 群主）：记在这台设备上，按每一场首领战分开记，下一场开打照常显示。顶上的捷报条
 * (app/raid-banner.tsx) 和「斗法」里的「首领战」(app/pet-battle.tsx) 一起隐藏。 */
const key=(raidId:string)=>`yulin-raid-hidden:${raidId}`;
const changed='yulin-raid-hidden';
export function raidHidden(raidId:string){try{return localStorage.getItem(key(raidId))==='1'}catch{return false}}
export function hideRaid(raidId:string){
 try{localStorage.setItem(key(raidId),'1')}catch{/* private mode: shown again after a reload */}
 globalThis.dispatchEvent?.(new Event(changed));
}
const subscribe=(onChange:()=>void)=>{
 globalThis.addEventListener?.(changed,onChange);
 return()=>globalThis.removeEventListener?.(changed,onChange);
};
/** Whether this 首领战 is hidden here; follows hideRaid calls from anywhere on the page. */
export function useRaidHidden(raidId:string|undefined){
 return useSyncExternalStore(subscribe,()=>!!raidId&&raidHidden(raidId),()=>false);
}
