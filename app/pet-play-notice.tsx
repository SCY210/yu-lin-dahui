'use client';
import {useSyncExternalStore} from 'react';
import {petCarryDayGames,petNestDayGames} from '../lib/domain/pet-activity-shared';
import {petGrowth,petHatchGames,petWarmGain} from '../lib/domain/pet-catalog';

/** 「打球与灵宠分开」（2026-12-18 宗主决定，lib/domain/pet-activity-shared.ts petPlayCutoff）：改了玩法要给说明。第一次进灵宠园
 * 时挂在最上面（app/pet-home.tsx），点「知道了」以后这台设备上不再显示；规则在「新玩法教程」里随时能再看
 * （app/new-feature-tour.tsx playPages，用的是同一份文字）。 */
const key='yulin-pet-play-notice:1';
const changed='yulin-pet-play-notice';
export function petPlayNoticeSeen(){try{return localStorage.getItem(key)==='1'}catch{return false}}
export function dismissPetPlayNotice(){
 try{localStorage.setItem(key,'1')}catch{/* private mode: shown again after a reload */}
 globalThis.dispatchEvent?.(new Event(changed));
}
const subscribe=(onChange:()=>void)=>{
 globalThis.addEventListener?.(changed,onChange);
 return()=>globalThis.removeEventListener?.(changed,onChange);
};
export const petPlayNotice={
 title:'天机有变：打球与灵宠，自此各修各的',
 lead:'道友，从 12-18 起打球不再影响灵宠，灵宠的成长改看陪它的天数。',
 items:[
  '12-18 起开始的活动：携带灵宠不再有陪伴羽币、天赋奖励、战意加成和灵宠的道缘加成，打球也不再给灵宠回气血。',
  `孵蛋：蛋在孵化巢里每满一天，孵化进度加 ${petNestDayGames}；每天捂蛋照旧加 ${petWarmGain}；满 ${petHatchGames} 破壳。`,
  `长大和化形：每携带满一天，陪伴进度加 ${petCarryDayGames}；长大要 ${petGrowth.adult.games} 和亲密 Lv.${petGrowth.adult.level}，化形要 ${petGrowth.ascend.games} 和亲密 Lv.${petGrowth.ascend.level}，亲密要求不变。`,
  '12-18 以前到手的羽币、积分、道缘、孵化进度和陪伴局数全部保留，不会扣回。',
 ],
} as const;
export function PetPlayNotice(){
 const hidden=useSyncExternalStore(subscribe,petPlayNoticeSeen,()=>false);
 if(hidden)return null;
 return <div className="pet-card pet-xiongshui-notice pet-play-notice" role="status">
  <span className="pet-dot gold" aria-hidden="true"/>
  <div><b>{petPlayNotice.title}</b>
   <small>{petPlayNotice.lead}</small>
   <ul>{petPlayNotice.items.map(x=><li key={x}>{x}</li>)}</ul></div>
  <button type="button" className="secondary" onClick={dismissPetPlayNotice}>知道了</button>
 </div>;
}
