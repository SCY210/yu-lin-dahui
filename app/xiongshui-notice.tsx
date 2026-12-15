'use client';
import {useSyncExternalStore} from 'react';
import {X} from 'lucide-react';
import type {ClubData} from '../lib/contracts/club';

/** 凶水 · 九婴的灵宠园通知（2026-12-15 宗主「通知只在灵兽园看到」）：只挂在灵宠园（app/pet-home.tsx），首页、通知中心、
 * 顶上的横幅都不出。活动进行中提示开打，打完提示凶水灵蛋已上架（lib/domain/pets.ts xiongshuiEggOpen）。点「×」或点进去以后，
 * 这台设备上这一场的这一条就不再显示；和首领战捷报的隐藏（lib/client/raid-hidden.ts）一样按场记，下一场照常显示。 */
type PetsView=ClubData['treasureShop']['pets'];
export type XiongshuiPhase='on'|'egg';
const key=(raidId:string,phase:XiongshuiPhase)=>`yulin-xiongshui-notice:${raidId}:${phase}`;
const changed='yulin-xiongshui-notice';
export function xiongshuiNoticeSeen(raidId:string,phase:XiongshuiPhase){try{return localStorage.getItem(key(raidId,phase))==='1'}catch{return false}}
export function dismissXiongshuiNotice(raidId:string,phase:XiongshuiPhase){
 try{localStorage.setItem(key(raidId,phase),'1')}catch{/* private mode: shown again after a reload */}
 globalThis.dispatchEvent?.(new Event(changed));
}
const subscribe=(onChange:()=>void)=>{
 globalThis.addEventListener?.(changed,onChange);
 return()=>globalThis.removeEventListener?.(changed,onChange);
};
/** Which notice is due: the 凶水 · 九婴 首领战 on now, or the 凶水灵蛋 on sale after it. */
export function xiongshuiNoticeOf(pets:PetsView):{raidId:string;phase:XiongshuiPhase}|null{
 const r=pets.battle?.raid?.raid;
 if(r?.event==='jiuying'&&r.on&&r.asOf<r.endAt)return {raidId:r.id,phase:'on'};
 if(pets.xiongshuiEgg)return {raidId:pets.xiongshuiEgg.raidId,phase:'egg'};
 return null;
}
export function XiongshuiNotice({pets,onRaid,onShop}:{pets:PetsView;onRaid:()=>void;onShop:()=>void}){
 const due=xiongshuiNoticeOf(pets);
 const hidden=useSyncExternalStore(subscribe,()=>!!due&&xiongshuiNoticeSeen(due.raidId,due.phase),()=>false);
 if(!due||hidden)return null;
 const on=due.phase==='on',close=()=>dismissXiongshuiNotice(due.raidId,due.phase);
 return <div className="pet-card pet-xiongshui-notice" role="status">
  <span className="pet-dot gold egg-xiongshui" aria-hidden="true"/>
  <div><b>{on?'凶水 · 九婴首领战开打':'凶水灵蛋已上架'}</b>
   <small>{on?'全宗门一起打五害、九婴，再比射日。什么时候打完，商店就什么时候上架凶水灵蛋。'
    :`凶水 · 九婴首领战打完了，商店里有凶水灵蛋，${pets.xiongshuiEgg?.price??''} 灵兽币一颗，开出凶水八宠之一，九婴、金乌稀有。`}</small></div>
  <button type="button" className="secondary" onClick={()=>{close();if(on)onRaid();else onShop()}}>{on?'去参战':'去商店'}</button>
  <button type="button" className="pet-xiongshui-close" aria-label="关闭这条通知" title="关闭这条通知" onClick={close}><X size={15} aria-hidden="true"/></button>
 </div>;
}
