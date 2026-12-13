'use client';
import {useId,type ReactNode} from 'react';

/** 丹药和灵果的小图标 (宗主 2026-12-13「服用丹药用 icon 代替」): one round pill per kind, its colour and a small sign
 * telling them apart, so a row of them reads at a glance; 灵果、蟠桃 and 灵蛋 keep their own shapes. */
export type ItemKind='heal'|'revive'|'raid'|'regen'|'wisdom'|'nature'|'break'|'ascend'|'quicken'|'fruit'|'peach'|'egg';
const tones:Record<Exclude<ItemKind,'fruit'|'peach'|'egg'>,[string,string,string]>={
 heal:['#eaffe6','#5cbf6c','#237a3c'],revive:['#ffe4e0','#d8434a','#86171f'],raid:['#fff0d6','#e8862c','#7a3a0a'],
 regen:['#e2f7ff','#3fa9d6','#125673'],wisdom:['#f3e8ff','#9b6fe0','#4f2f8c'],nature:['#ffe8f1','#ee7fae','#a3335f'],
 break:['#e6e9ff','#4d5fd1','#1f2a7a'],ascend:['#fff6cf','#e2b03c','#8a5a0e'],quicken:['#fff0d0','#f07a2a','#8f2c08'],
};
const signs:Record<keyof typeof tones,ReactNode>={
 // 回春：一片叶子
 heal:<><path d="M20 12.5c4.6 2.6 5.6 7.6 0 14.5c-5.6-6.9-4.6-11.9 0-14.5z"/><path d="M20 15.5v10" stroke="currentColor" strokeWidth="1.1" fill="none" opacity=".45"/></>,
 // 还魂：一团魂火
 revive:<path d="M20.5 11.5c3.2 3.7 5.3 6.2 5.3 9.4a5.8 5.8 0 0 1-11.6 0c0-2 1-3.5 2.3-4.7c.1 1.8 1 2.9 2.2 3.1c-.3-2.9.1-5.3 1.8-7.8z"/>,
 // 伏魔：一柄剑
 raid:<><path d="M19 11h2l.4 11h-2.8z"/><rect x="15.3" y="21.6" width="9.4" height="2.1" rx="1"/><rect x="19.1" y="23.4" width="1.8" height="4.6" rx=".8"/></>,
 // 回元：一滴灵露
 regen:<><path d="M20 11.5c3.4 4.1 5.6 7.2 5.6 10.3a5.6 5.6 0 0 1-11.2 0c0-3.1 2.2-6.2 5.6-10.3z"/><path d="M17.6 22.4a2.6 2.6 0 0 0 2.6 2.6" stroke="currentColor" strokeWidth="1.2" fill="none" opacity=".45"/></>,
 // 悟道：一只眼
 wisdom:<><path d="M11.5 20c4.3-5.6 12.7-5.6 17 0c-4.3 5.6-12.7 5.6-17 0z"/><circle cx="20" cy="20" r="2.6" fill="currentColor" opacity=".7"/></>,
 // 洗心：一颗心
 nature:<path d="M20 27.4c-6-3.9-8.2-7-8.2-9.9a4.1 4.1 0 0 1 8.2-1.3a4.1 4.1 0 0 1 8.2 1.3c0 2.9-2.2 6-8.2 9.9z"/>,
 // 破境：一道雷
 break:<path d="M22.6 10.8l-7.4 10.4h4.3l-2.2 8l7.6-10.6h-4.4z"/>,
 // 化形：一颗星
 ascend:<path d="M20 10.8l2.3 6.9l6.9 2.3l-6.9 2.3L20 29.2l-2.3-6.9l-6.9-2.3l6.9-2.3z"/>,
 // 催灵火：一朵火苗
 quicken:<path d="M20 11c2.8 3 5.6 5.8 5.6 9.6a5.6 5.6 0 0 1-11.2 0c0-2.3 1.2-4 2.7-5.3c0 2 .9 3.2 2 3.5c-.4-3 .1-5.4.9-7.8z"/>,
};

export function ItemIcon({kind,color,size=34}:{kind:ItemKind;color?:string;size?:number}){
 const id=useId().replace(/[^a-zA-Z0-9_-]/g,'');
 const svg=(body:ReactNode)=><svg className="pet-item-icon" width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false">{body}</svg>;
 if(kind==='fruit')return svg(<>
  <defs><radialGradient id={id} cx=".36" cy=".34" r=".75"><stop offset="0" stopColor="#fff0f3"/><stop offset=".55" stopColor="#ff8fa6"/><stop offset="1" stopColor="#c23d5c"/></radialGradient></defs>
  <circle cx="20" cy="22.5" r="11.5" fill={`url(#${id})`} stroke="#9a2b46" strokeOpacity=".45"/>
  <path d="M20 11.5c.2-2 1-3.2 2.4-4" stroke="#7a4a1e" strokeWidth="1.6" fill="none" strokeLinecap="round"/>
  <path d="M21.4 10.4c2.4-2.8 5.6-3 7.6-2.2c-1.4 2.8-4.4 3.8-7.6 2.2z" fill="#56b06a"/>
  <ellipse cx="15.6" cy="18.2" rx="3.4" ry="2.1" fill="#fff" opacity=".6" transform="rotate(-32 15.6 18.2)"/></>);
 if(kind==='peach')return svg(<>
  <defs><radialGradient id={id} cx=".38" cy=".3" r=".8"><stop offset="0" stopColor="#fffaf0"/><stop offset=".42" stopColor="#ffc7a6"/><stop offset=".75" stopColor="#ff7f8f"/><stop offset="1" stopColor="#b8405f"/></radialGradient></defs>
  <path d="M20 32c-7.4 0-11.5-4.6-11.5-10.4C8.5 15.4 13.6 11 20 12.6C26.4 11 31.5 15.4 31.5 21.6C31.5 27.4 27.4 32 20 32z" fill={`url(#${id})`} stroke="#9a3550" strokeOpacity=".45"/>
  <path d="M20 13.2c-1.6 4.6-1.6 12.6 0 18" stroke="#c4506c" strokeWidth="1.1" fill="none" opacity=".55"/>
  <path d="M20 12.6c1-3.2 4-4.8 7.6-4.4c-1.2 3.2-4.2 4.8-7.6 4.4z" fill="#56b06a"/>
  <ellipse cx="14.8" cy="18.6" rx="3" ry="2" fill="#fff" opacity=".55" transform="rotate(-35 14.8 18.6)"/></>);
 if(kind==='egg')return svg(<>
  <defs><radialGradient id={id} cx=".36" cy=".3" r=".8"><stop offset="0" stopColor="#fff"/><stop offset=".5" stopColor={color??'#f3dca0'}/><stop offset="1" stopColor={color??'#f3dca0'} stopOpacity=".95"/></radialGradient></defs>
  <path d="M20 7.5c6 0 10.5 9.2 10.5 15.4A10.5 10.5 0 0 1 9.5 22.9C9.5 16.7 14 7.5 20 7.5z" fill={`url(#${id})`} stroke="#1c2422" strokeOpacity=".4"/>
  <path d="M10.6 24.4c2.2 1.4 4.4-1.2 6.6.2s4.4 1.4 6.6 0s4.4-1.2 6.6-.2" stroke="#1c2422" strokeOpacity=".22" fill="none"/>
  <ellipse cx="16" cy="15.4" rx="2.6" ry="3.6" fill="#fff" opacity=".55" transform="rotate(18 16 15.4)"/></>);
 const [light,base,dark]=tones[kind];
 return svg(<>
  <defs><radialGradient id={id} cx=".36" cy=".32" r=".78"><stop offset="0" stopColor={light}/><stop offset=".55" stopColor={base}/><stop offset="1" stopColor={dark}/></radialGradient></defs>
  <circle cx="20" cy="20.5" r="16" fill={base} opacity=".16"/>
  <circle cx="20" cy="20" r="13" fill={`url(#${id})`} stroke={dark} strokeOpacity=".5"/>
  <g fill="#fff" fillOpacity=".9" color={dark}>{signs[kind]}</g>
  <ellipse cx="14.4" cy="13.6" rx="3.8" ry="2.2" fill="#fff" opacity=".5" transform="rotate(-35 14.4 13.6)"/></>);
}

/** One square tile in a row of things to take or feed: the icon, its name, and under it what is held or what it costs.
 * The aria-label says the whole thing (the confirmation dialog then says it again with the numbers). */
export function ItemTile({kind,color,name,sub,label,disabled,onClick,ready}:{kind:ItemKind;color?:string;name:string;sub?:string;label:string;disabled?:boolean;onClick:()=>void;ready?:boolean}){
 return <button type="button" className={'pet-tile'+(ready?' ready':'')} aria-label={label} title={label} disabled={disabled} onClick={onClick}>
  <ItemIcon kind={kind} color={color} size={38}/>
  <b>{name}</b>{sub&&<small>{sub}</small>}
 </button>;
}
