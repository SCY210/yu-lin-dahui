import './game-icons.css';

/** 灵墟寻宝和灵园争霸棋盘上用的小图标：24×24 线稿，颜色跟着 currentColor，填充用 CSS 的 --icon-fill。 */
const paths:Record<string,React.ReactNode>={
 chest:<><path d="M3.5 11h17v8a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19z" className="fill"/><path d="M3.5 11a8.5 6 0 0 1 17 0"/><path d="M3.5 14.5h17"/><rect x="10.3" y="12.6" width="3.4" height="4" rx=".8"/></>,
 herb:<><path d="M12 21v-9"/><path d="M12 13.5C6.5 13.5 4 10 4 4.5c5.2 0 8 3.2 8 9z" className="fill"/><path d="M12 11.5c0-4.4 2.8-7.5 8-7.5 0 5.1-3 7.5-8 7.5z" className="fill"/><circle cx="16.5" cy="17.5" r="2.3" className="fill"/></>,
 beast:<><path d="M4 9l3-5 3 4h4l3-4 3 5v4a8 7 0 0 1-16 0z" className="fill"/><path d="M8.5 12.5l2 1M15.5 12.5l-2 1"/><path d="M10 17l1-1.4 1 1.4 1-1.4 1 1.4"/></>,
 portal:<><ellipse cx="12" cy="12" rx="8.5" ry="8.5" className="fill"/><path d="M12 7.2a4.8 4.8 0 1 1-4.8 4.8A3.2 3.2 0 0 1 10.4 8.8 2 2 0 0 1 12.4 10.8"/></>,
 trap:<><path d="M3 20.5h18"/><path d="M4.5 20.5L7 11l2.5 9.5M9.5 20.5L12 7.5l2.5 13M14.5 20.5L17 11l2.5 9.5" className="fill"/></>,
 fortune:<><path d="M12 2.8l2.3 6 6.2 2.2-6.2 2.3L12 19.5l-2.3-6.2L3.5 11l6.2-2.2z" className="fill"/><path d="M19 17.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></>,
 merchant:<><path d="M12 2v2.6"/><path d="M8.5 4.6h7"/><rect x="6.5" y="4.6" width="11" height="13.4" rx="5.5" className="fill"/><path d="M6.8 11.3h10.4M12 4.6v13.4"/><path d="M9.5 18v2.5h5V18"/></>,
 empty:<><path d="M5 15.5a3.5 3.5 0 0 1 3.4-3.5 4.6 4.6 0 0 1 8.9.8A2.9 2.9 0 0 1 17 18.5H8a3 3 0 0 1-3-3z" className="fill"/><path d="M3 9.5c2-1.6 4-1.6 6 0M15 7c1.6-1.2 3.4-1.2 5 0"/></>,
 end:<><path d="M2.5 9.5L12 3.5l9.5 6z" className="fill"/><path d="M5 9.5v10.5M19 9.5v10.5M2.8 20.5h18.4"/><path d="M9.3 20.5V14a2.7 2.7 0 0 1 5.4 0v6.5"/><path d="M7.5 13v3M16.5 13v3"/></>,
 start:<><path d="M2.8 5.5Q12 7.5 21.2 5.5" /><path d="M4.2 9h15.6"/><path d="M6.5 6.4V21M17.5 6.4V21"/><path d="M11 9v3.6h2V9" className="fill"/></>,
 dice:<><rect x="3.5" y="3.5" width="17" height="17" rx="4" className="fill"/><circle cx="8.3" cy="8.3" r="1.3" className="dot"/><circle cx="12" cy="12" r="1.3" className="dot"/><circle cx="15.7" cy="15.7" r="1.3" className="dot"/></>,
 coin:<><circle cx="12" cy="12" r="8.6" className="fill"/><rect x="9.6" y="9.6" width="4.8" height="4.8" rx=".5"/></>,
 jail:<><rect x="4" y="4" width="16" height="16" rx="2.5" className="fill"/><path d="M9.3 4v16M14.7 4v16M4 12h16"/></>,
 spring:<><path d="M12 3c4.3 5 6.5 8.3 6.5 11.2a6.5 6.5 0 0 1-13 0C5.5 11.3 7.7 8 12 3z" className="fill"/><path d="M9 14.5a3 3 0 0 0 3 3"/></>,
 doom:<><path d="M6 9.5a4 4 0 0 1 4-4 5 5 0 0 1 9 2.3A3 3 0 0 1 18 13.5H7A3 3 0 0 1 6 9.5z" className="fill"/><path d="M12.5 13.5l-2.5 4h3l-2 4.5"/></>,
 tax:<><circle cx="12" cy="12" r="8.6" className="fill"/><rect x="9.6" y="9.6" width="4.8" height="4.8" rx=".5"/><path d="M12 1.5v2M12 20.5v2"/></>,
 vein:<><path d="M12 2.5l6.5 7.2L12 21.5 5.5 9.7z" className="fill"/><path d="M5.5 9.7h13M9.2 9.7L12 21.5l2.8-11.8M9.2 9.7 12 2.5l2.8 7.2"/></>,
 ticket:<><path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z" className="fill"/><path d="M15 7v10" strokeDasharray="1.6 2"/><path d="M6.5 11h5M6.5 13.5h3.5"/></>,
 hall:<><path d="M3 10l9-6.5 9 6.5z" className="fill"/><path d="M5.5 10v9.5h13V10M3 19.5h18M10 19.5v-5h4v5"/></>,
};
export type GameIconName=keyof typeof paths;
export function GameIcon({name,className}:{name:string;className?:string}){
 const p=paths[name];
 if(!p)return null;
 return <svg className={'game-icon'+(className?' '+className:'')} viewBox="0 0 24 24" aria-hidden="true" focusable="false"
  fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">{p}</svg>;
}
