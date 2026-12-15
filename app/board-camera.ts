import {useEffect,useRef,useState} from 'react';

/** 灵墟寻宝和灵园争霸共用的棋盘镜头：棋盘画得比屏幕大，跟着棋子平移，「看全图」时缩回一屏。 */
export function useWidth(initial=340){
 const ref=useRef<HTMLDivElement|null>(null),[w,setW]=useState(initial);
 useEffect(()=>{
  const el=ref.current;if(!el||typeof ResizeObserver==='undefined')return;
  const ro=new ResizeObserver(([e])=>{const x=Math.round(e.contentRect.width);if(x>0)setW(x)});ro.observe(el);return ()=>ro.disconnect();
 },[]);
 return [ref,w] as const;
}
/** n×n 的棋盘按视口宽度的 zoom 倍画；镜头对准第 row 行第 col 列（从 1 数），四周留半格边，后仰之后靠边的格子也不会被切掉 */
export function camera(cell:{row:number;col:number},n:number,w:number,h:number,zoom:number,whole:boolean){
 const size=Math.round(w*zoom);
 if(whole){const s=Math.min(w,h)/size;return {size,s,x:(w-size*s)/2,y:(h-size*s)/2}}
 const cx=(cell.col-.5)/n*size,cy=(cell.row-.5)/n*size,pad=size/n/2,clamp=(v:number,min:number)=>Math.min(pad,Math.max(min-pad,v));
 return {size,s:1,x:clamp(w/2-cx,w-size),y:clamp(h/2-cy,h-size)};
}
