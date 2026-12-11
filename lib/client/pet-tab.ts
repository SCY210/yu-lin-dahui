/** Asking the 灵宠园 (app/pet-home.tsx) to show a tab, from anywhere: the 首领战 banner and its intro (app/raid-intro.tsx)
 * open 斗法 and bring the 首领战 into view. Read once when the page mounts, or at once by an open page. */
export type PetTabAsk='battle';
let asked:PetTabAsk|null=null;
const event='yulin:pet-tab';
export function askPetTab(tab:PetTabAsk){asked=tab;try{dispatchEvent(new CustomEvent(event,{detail:tab}))}catch{/* no window: read on mount */}}
export function takePetTab(){const t=asked;asked=null;return t}
export function onPetTab(listen:(tab:PetTabAsk)=>void){
 const f=(e:Event)=>{asked=null;listen((e as CustomEvent<PetTabAsk>).detail)};
 addEventListener(event,f);return()=>removeEventListener(event,f);
}
/** Scroll the 首领战 (app/pet-raid.tsx) into view once it is on the page. */
export function showRaid(){let n=0;const go=()=>{const el=document.querySelector('[aria-label="首领战"]');if(el)el.scrollIntoView({behavior:'smooth',block:'start'});else if(++n<20)setTimeout(go,100)};setTimeout(go,60)}
