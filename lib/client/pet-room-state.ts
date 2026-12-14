/** 灵宠约战 (docs/PET_DUEL.md) on the page: which duel room is open. Only opened from the game area (the invitation popup, the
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
// 切到约场只释放当前展示，不主动离开房间，也不删去本标签页可恢复的房间标记。
export function suspendDuelRoom(){
 if(!openRoom)return;
 openRoom=null;listeners.forEach(f=>f());
}
// 先判断本账号的有效房间，防止首次渲染先弹出红包、抢走房间的焦点和返回栈。
export function restorableDuelRoom(live:string|undefined,store:TabStore=tabStore()){
 try{return live&&store?.getItem(roomKey)===live?live:null}catch{return null}
}
export function resumeDuelRoom(live:string|undefined,store:TabStore=tabStore()){
 let kept:string|null=null;try{kept=store?.getItem(roomKey)??null}catch{return}
 if(!kept)return;
 if(kept!==live){try{store?.removeItem(roomKey)}catch{/* nothing to forget */}return}
 if(openRoom!==live){openRoom=live;listeners.forEach(f=>f())}
}
