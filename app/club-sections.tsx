'use client';
import {PawPrint} from 'lucide-react';
import type {ClubNavigation} from '../lib/client/club-navigation';
import './club-sections.css';

function Shuttle(){
 return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
  <path d="M5 13 8 3l4 2 3-2 2 4 4 2-2 3 2 4-10 3Z M5 13a4.25 4.25 0 1 0 6 6M8 16l9-9M6.5 14.5 12 5M9.5 17.5 19 12"/>
 </svg>;
}

/** 只显示去向，和调色板、通知按钮分开。进入宝阁也属于灵宠园。 */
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
