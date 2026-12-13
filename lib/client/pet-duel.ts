import {battleInfo as petInfo} from '../domain/pet-trial';
import type {DuelStep} from '../domain/pet-duel-rules';
import {hitNotice} from './pet-hit';

/** 灵宠约战 (docs/PET_DUEL.md) on the page: which duel room is open. Any page may open it (the invitation popup, the
 * 斗法 section); app/club-app.tsx shows the room for it. */
let openRoom:string|null=null;const listeners=new Set<()=>void>();
export const duelRoomNow=()=>openRoom;
export function subscribeDuelRoom(f:()=>void){listeners.add(f);return ()=>{listeners.delete(f)}}
/** The open room is kept for the tab too: when opening it reloads the page (its code changed with a new version of the
 * site, usually while waiting in 匹配), the room opens again once the page is back (resumeDuelRoom). */
const roomKey='yulin-duel-room';
const tabStore=()=>{try{return typeof sessionStorage==='undefined'?null:sessionStorage}catch{return null}};
export function openDuelRoom(id:string|null){
 openRoom=id;
 try{const s=tabStore();if(id)s?.setItem(roomKey,id);else s?.removeItem(roomKey)}catch{/* private mode: only no resuming */}
 listeners.forEach(f=>f());
}
/** With the club data: `live` is this member's duel under way (accepted), if any. The room this tab had open opens again;
 * once that duel is no longer under way, it is forgotten. */
type TabStore=Pick<Storage,'getItem'|'removeItem'>|null;
export function resumeDuelRoom(live:string|undefined,store:TabStore=tabStore()){
 let kept:string|null=null;try{kept=store?.getItem(roomKey)??null}catch{return}
 if(!kept)return;
 if(kept!==live){try{store?.removeItem(roomKey)}catch{/* nothing to forget */}return}
 if(openRoom!==live){openRoom=live;listeners.forEach(f=>f())}
}

export const duelEndText={knockout:'全部击倒',limit:'打满回合比剩余气血',forfeit:'认输',left:'离开房间超过 20 秒'} as const;
const label=(kind:string)=>petInfo(kind)?.label??'灵宠';

/** One line per step, from the reader's side: 「你的焰团用狐火：35（克制，会心）」. `pets` are both sides' pets in order. */
export function duelStepText(step:DuelStep,you:0|1,names:[string,string],pets:[{name:string;kind:string}[],{name:string;kind:string}[]]){
 const who=(side:0|1,k:number)=>`${side===you?'你的':names[side]+'的'}${pets[side][k]?.name||label(pets[side][k]?.kind??'')}`;
 const me=who(step.by,step.pet);
 if(step.kind==='switch')return `${step.by===you?'你':names[step.by]}换上了${me}`;
 if(step.kind==='replace')return `${step.by===you?'你':names[step.by]}派${me}上场`;
 if(step.kind==='forfeit')return `${step.by===you?'你':names[step.by]}离场认输`;
 if(step.kind==='burn')return `${me}受${step.name}，−${step.burn}${step.rise&&step.note?.startsWith('瑞兽重生')?'，'+step.note:''}${step.down?'，倒下了':''}`;
 if(step.kind==='skip')return `${me}${step.note??'这一招落空'}`;
 const hits=(step.hits??[]).map(h=>hitNotice(h,step.by===you?'对方':'我方')??`${h.damage}${[h.strong?'克制':'',h.weak?'被克':'',h.plateGuard?'石板护身':'',h.crit?'会心':''].filter(Boolean).join('、').replace(/^(.+)$/,'（$1）')}`).join('、');
 return `${me}用${step.name}${hits?`：${hits}`:''}${step.heal?`，回复 ${step.heal}`:''}${step.note&&!step.rise?`，${step.note}`:''}${step.rise?'，对方'+(step.note?.startsWith('瑞兽重生')?step.note:'涅槃重生'):''}${step.down?'，对方倒下了':''}`;
}
