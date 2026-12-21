/** Asking the 灵宠园 (app/pet-home.tsx) to show a tab, from anywhere: the 首领战 banner and its intro (app/raid-intro.tsx)
 * open 斗法 and bring the 首领战 into view. Read once when the page mounts, or at once by an open page. */
export type PetTabAsk='battle'|'cup'|/** 灵蛋召唤台（app/pet-summon.tsx），在商店里打开 */'summon';
let asked:PetTabAsk|null=null;
const event='yulin:pet-tab';
export function askPetTab(tab:PetTabAsk){asked=tab;try{dispatchEvent(new CustomEvent(event,{detail:tab}))}catch{/* no window: read on mount */}}
export function takePetTab(){const t=asked;asked=null;return t}
export function onPetTab(listen:(tab:PetTabAsk)=>void){
 const f=(e:Event)=>{asked=null;listen((e as CustomEvent<PetTabAsk>).detail)};
 addEventListener(event,f);return()=>removeEventListener(event,f);
}
// 保留旧活动横幅的目的地，跨页打开时等斗法挂载。普通打开斗法不再自动展开旧首领战。
let raidUntil=0;
const raidEvent='yulin:raid-open';
export function showRaid(){
 raidUntil=Date.now()+10000;
 dispatchEvent(new Event(raidEvent));
}
export function onRaidAsked(open:()=>void){
 const visit=()=>{if(raidUntil>Date.now()){raidUntil=0;open()}};
 addEventListener(raidEvent,visit);visit();
 return ()=>removeEventListener(raidEvent,visit);
}
