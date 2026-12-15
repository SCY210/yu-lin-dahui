'use client';
import {useSyncExternalStore} from 'react';
import {X} from 'lucide-react';
import type {ClubData} from '../lib/contracts/club';
import {petCatalog} from '../lib/domain/pet-catalog';

/** 「异兽灵蛋降临」（2026-12-15 宗主「然后有一个通知就是蛋降临」）：和凶水 · 九婴的通知一样只挂在灵宠园（app/pet-home.tsx），
 * 商店里有异兽灵蛋就显示。点「×」或「去商店」以后，这台设备上就不再显示；下次上新蛋换一个 key。 */
type PetsView=ClubData['treasureShop']['pets'];
const key='yulin-beast-egg-notice:1';
const changed='yulin-beast-egg-notice';
export function beastEggNoticeSeen(){try{return localStorage.getItem(key)==='1'}catch{return false}}
export function dismissBeastEggNotice(){
 try{localStorage.setItem(key,'1')}catch{/* private mode: shown again after a reload */}
 globalThis.dispatchEvent?.(new Event(changed));
}
const subscribe=(onChange:()=>void)=>{
 globalThis.addEventListener?.(changed,onChange);
 return()=>globalThis.removeEventListener?.(changed,onChange);
};
const name=(kind:string)=>petCatalog.find(p=>p.id===kind)?.label??kind;
export function BeastEggNotice({pets,onShop}:{pets:PetsView;onShop:()=>void}){
 const egg=pets.beastEgg;
 const hidden=useSyncExternalStore(subscribe,beastEggNoticeSeen,()=>false);
 if(!egg||hidden)return null;
 const rarest=[...egg.odds].sort((a,b)=>a.chance-b.chance)[0];
 return <div className="pet-card pet-xiongshui-notice pet-beast-notice" role="status">
  <span className="pet-dot gold egg-beast" aria-hidden="true"/>
  <div><b>异兽灵蛋降临</b>
   <small>{`宝阁新上架异兽灵蛋，${egg.price} 灵兽币一颗，开出${egg.odds.map(o=>name(o.kind)).join('、')}之一，${rarest?name(rarest.kind)+'最稀有（'+Math.round(rarest.chance*1000)/10+'%）':''}。图鉴里能看三阶造型和被动。`}</small></div>
  <button type="button" className="secondary" onClick={()=>{dismissBeastEggNotice();onShop()}}>去商店</button>
  <button type="button" className="pet-xiongshui-close" aria-label="关闭这条通知" title="关闭这条通知" onClick={dismissBeastEggNotice}><X size={15} aria-hidden="true"/></button>
 </div>;
}
