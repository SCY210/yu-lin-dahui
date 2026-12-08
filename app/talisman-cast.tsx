'use client';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {createPortal} from 'react-dom';
import {fmt} from './form-fields';
import {talismanCatalog,type ActiveTalisman,type TalismanKind} from '../lib/domain/talisman-catalog';
import './talisman-cast.css';

/** When the reveal starts; talisman-cast.css uses the same moment (--tc-at). */
export const CAST_REVEAL_MS=1900;
/** A talisman counts as just used when it became active this recently, so a refresh never replays an old one. */
const FRESH_MS=120000;
const glyphs:Record<TalismanKind,string>={double:'聚',shield:'钟',streak:'脉',proxy:'替'};
const kickers:Record<TalismanKind,string>={double:'灵气汇聚 · 胜局倍增',shield:'金钟护体 · 败局不损',streak:'续脉不断 · 连胜长存',proxy:'替身受劫 · 悬赏免罚'};
const css=(vars:Record<string,string|number>)=>vars as CSSProperties;
const r1=(n:number)=>Math.round(n*10)/10;
/** Fixed scatter, no randomness: every render and test sees the same scene. */
const embers=Array.from({length:28},(_,i)=>css({'--a':r1((i*137.508)%360)+'deg','--r':(110+(i*43)%160)+'px','--t':(.8+((i*29)%50)/100)+'s','--d':((i*17)%12)/100+'s','--s':(4+(i%4)*1.5)+'px'}));
const runes=['敕','令','灵','符','乾','坤','雷','火'];
const clock={hour:'2-digit',minute:'2-digit'} as const;
function prefersStill(){return typeof window!=='undefined'&&typeof window.matchMedia==='function'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches}

/** 灵符生效的全屏演出，约 2.6 秒：
 * 1. 起符（0–0.7s）：幕布压暗，一张黄符从下方升到中央，朱砂符文亮起，外圈八个符字的法阵展开。
 * 2. 燃符（0.7–1.5s）：符纸从下往上化作火光，法阵加速旋转，光粒向符纸汇聚。
 * 3. 敕令（1.5–1.9s）：一声闪光，冲击波和火星四散，大字印章落下。
 * 4. 生效（1.9s 起）：印章定格，标题逐字浮现，再出现效果说明、生效时限和「领受」。
 * 点击任意处跳过直接显示结果；Esc 或「领受」关闭。系统要求减少动态效果时直接显示结果。只用 CSS 动画（transform、opacity）。 */
export function TalismanCastShow({talisman,onClose}:{talisman:ActiveTalisman;onClose:()=>void}){
 const [skipped,setSkipped]=useState(prefersStill),[revealed,setRevealed]=useState(prefersStill);
 const okRef=useRef<HTMLButtonElement>(null),closeRef=useRef(onClose);
 const info=talismanCatalog.find(t=>t.id===talisman.kind),name=info?.name??'灵符',title=`${name}已生效`;
 useEffect(()=>{closeRef.current=onClose},[onClose]);
 useEffect(()=>{
  const html=document.documentElement,body=document.body,before=[html.style.overflow,body.style.overflow],back=document.activeElement as HTMLElement|null;
  html.style.overflow='hidden';body.style.overflow='hidden';
  const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();closeRef.current()}else if(e.key==='Tab'){e.preventDefault();okRef.current?.focus({preventScroll:true})}};
  document.addEventListener('keydown',onKey);
  return()=>{document.removeEventListener('keydown',onKey);html.style.overflow=before[0];body.style.overflow=before[1];if(back&&back.isConnected&&typeof back.focus==='function')back.focus({preventScroll:true})};
 },[]);
 useEffect(()=>{okRef.current?.focus({preventScroll:true})},[revealed]);
 useEffect(()=>{if(revealed)return;const timer=setTimeout(()=>setRevealed(true),CAST_REVEAL_MS);return()=>clearTimeout(timer)},[revealed]);
 const skip=()=>{if(revealed)return;setSkipped(true);setRevealed(true)};
 if(typeof document==='undefined')return null;
 const glyph=glyphs[talisman.kind];
 return createPortal(<div className="tc" role="dialog" aria-modal="true" aria-label={title} data-kind={talisman.kind} data-phase={revealed?'reveal':'intro'} data-skip={skipped?'':undefined} onClick={()=>{if(revealed)okRef.current?.focus({preventScroll:true});else skip()}}>
  <div className="tc-veil" aria-hidden="true"/>
  <div className="tc-body" key={skipped?'skip':'play'}>
   <div className="tc-stage" aria-hidden="true">
    <div className="tc-glory"/>
    <div className="tc-array">{runes.map((r,i)=><span key={r} style={css({'--i':i})}>{r}</span>)}<i/><i/></div>
    {!skipped&&<>
     <div className="tc-paper tc-intro"><span>{glyph}</span><i className="tc-burn"/></div>
     <div className="tc-gather tc-intro">{embers.slice(0,14).map((s,i)=><i key={i} style={s}/>)}</div>
     <div className="tc-flash tc-intro"/>
     <div className="tc-shocks tc-intro"><i/><i/></div>
     <div className="tc-embers tc-intro">{embers.map((s,i)=><i key={i} style={s}/>)}</div>
    </>}
    <div className="tc-seal"><span>{glyph}</span></div>
   </div>
   <div className="tc-copy">
    <p className="tc-kicker">{kickers[talisman.kind]}</p>
    <h2 className="tc-title">{[...title].map((c,i)=><span key={i} style={css({'--i':i})}>{c}</span>)}</h2>
    {info&&<p className="tc-note">{info.effect}</p>}
    <p className="tc-until">{talisman.until?`生效至 ${fmt(talisman.until,clock)}，只对之后开打的比赛有效`:'生效到下一次触发为止，只对之后开打的比赛有效'}</p>
    <button ref={okRef} type="button" className="tc-ok" onClick={e=>{e.stopPropagation();if(revealed)onClose();else skip()}}>领受</button>
   </div>
  </div>
 </div>,document.body);
}

type Item={kind:TalismanKind;active:ActiveTalisman|null};
/** Mounted once for the whole app: when a talisman of the member's becomes active just now (they used it, here or in
 * another tab), the cast plays. Talismans already active when the page loads never replay. */
export default function TalismanCast({items,now=Date.now}:{items?:Item[];now?:()=>number}){
 const seen=useRef<Set<string>|null>(null),[show,setShow]=useState<ActiveTalisman|null>(null);
 const keys=(items??[]).flatMap(t=>t.active?[t.kind+':'+t.active.usedAt]:[]),signature=keys.join(',');
 useEffect(()=>{
  const active=(items??[]).flatMap(t=>t.active?[t.active]:[]);
  if(!seen.current){seen.current=new Set(keys);return}
  const fresh=active.find(t=>!seen.current!.has(t.kind+':'+t.usedAt)&&now()-t.usedAt<FRESH_MS);
  for(const key of keys)seen.current.add(key);
  if(fresh)setShow(fresh);
 // eslint-disable-next-line react-hooks/exhaustive-deps -- `signature` stands for the active list.
 },[signature]);
 return show?<TalismanCastShow talisman={show} onClose={()=>setShow(null)}/>:null;
}
