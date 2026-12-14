'use client';
import {PawPrint} from 'lucide-react';
import type {ClubNavigation} from '../lib/client/club-navigation';
import './club-sections.css';

function Shuttle(){
 return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
  <path d="M5 13 8 3l4 2 3-2 2 4 4 2-2 3 2 4-10 3Z M5 13a4.25 4.25 0 1 0 6 6M8 16l9-9M6.5 14.5 12 5M9.5 17.5 19 12"/>
 </svg>;
}

/** 灵宠园顶栏的「切回约场」：只显示去向，和调色板分开。宝阁属于约场。 */
export default function ClubSectionButton({navigation,garden,notice}:{navigation:ClubNavigation|null;garden:boolean;notice:boolean}){
 const label=garden?'切回约场':'切到灵宠园';
 return <button type="button" className="club-switch" data-to={garden?'court':'pets'} disabled={!navigation}
  title={label+'，并记住此账号在这台设备上的选择'} onClick={()=>navigation?.switchSection()}>
  {garden?<Shuttle/>:<PawPrint size={17} aria-hidden="true"/>}
  <span>{label}</span>
  {!garden&&notice&&<i aria-hidden="true"/>}
  {!garden&&notice&&<span className="sr-only">，有游戏提醒</span>}
 </button>;
}

/** 约场底栏的「灵宠园」（2026-12-15 宗主）：和原来的顶栏按钮一样切过去，并记住这台设备上的选择；有游戏提醒带红点。 */
export function GardenNavButton({navigation,notice}:{navigation:ClubNavigation|null;notice:boolean}){
 return <button type="button" className="club-switch garden-nav" data-to="pets" disabled={!navigation} title="切到灵宠园，并记住此账号在这台设备上的选择" onClick={()=>navigation?.switchSection()}>
  <PawPrint size={22} aria-hidden="true"/><span>灵宠园</span>
  {notice&&<><i className="nav-dot" aria-hidden="true"/><span className="sr-only">，有游戏提醒</span></>}
 </button>;
}
