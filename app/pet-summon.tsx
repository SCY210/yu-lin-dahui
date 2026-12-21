'use client';
import {useEffect,useLayoutEffect,useRef,useState,type PointerEvent as ReactPointerEvent} from 'react';
import type {ClubData} from '../lib/contracts/club';
import {petHoldLimit,petInfo,petRarity,petStorageLimit,type PetKind,type PetRarity} from '../lib/domain/pet-catalog';
import {useDialogHistory} from '../lib/client/club-navigation-react';
import {rememberSummonHint,summonHintSeen} from '../lib/client/feature-tour';
import {summonRules} from '../lib/client/pet-summon-text';
import {eggColor} from './pet-mark';
import './pet-summon.css';

/** 灵蛋召唤（docs/PET_SUMMON.md，lib/domain/pets.ts petSummon）：照《寻灵》召唤台的「引星」仪式，竖屏优先，横屏和电脑也能用。
 * 按下召唤时请求就发出去，种类、稀有度和保底由服务器定好；这里只演出：灵种升进月环 → 镜中连星 → 月门按最高稀有度变色 →
 * 灵蛋在莲台上凝成（十连是十颗流星落成两排）。轻触到下一段，右上「跳过」直接看结果，减弱动态时不演。
 * 结果从自己的召唤记录里读（这次请求之前没有的那一条），中途关掉也不影响入仓。画面全用代码画，不引外部素材。 */
type PetsView=ClubData['treasureShop']['pets'];
type Summon=PetsView['summon'];
type Egg={kind:string;guaranteed:boolean};
type Run=(action:string,payload:Record<string,unknown>)=>Promise<unknown>;
type Phase='idle'|'seed'|'trace'|'gate'|'reveal'|'done';
type Sheet='odds'|'log'|'rules';
const count=(n:number)=>new Intl.NumberFormat('zh-CN').format(n);
const label=(kind:string)=>petInfo(kind)?.label??'灵宠';
const rarityOf=(kind:string):PetRarity=>petRarity[kind as PetKind]??'R';
const tiers:readonly PetRarity[]=['R','SR','SSR','SP'];
const rank=(r:PetRarity)=>tiers.indexOf(r);
/** 月门的光：蓝 R、紫 SR、金 SSR、红 SP（和《寻灵》一样）。 */
export const gateColor:Record<PetRarity,string>={R:'#62a8ff',SR:'#b585ff',SSR:'#ffc94d',SP:'#ff5468'};
const when=new Intl.DateTimeFormat('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
const calm=()=>{try{return typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches}catch{return false}};
const pct=(x:number)=>`${Math.round(x*1000)/1000}%`;

/** 还放得下几颗新灵蛋：灵蛋只放仓库，背包加仓库也有总数上限（和服务器 roomFor 一样）。 */
export function summonRoom(pets:Pick<PetsView,'items'|'storage'|'waiting'>){
 const stored=(pets.storage?.length??0)+(pets.waiting?.length??0);
 return Math.max(0,Math.min(petStorageLimit-stored,petHoldLimit-stored-pets.items.length));
}

/** 商店「灵蛋」里的入口：价格、保底进度和停售说明。 */
export function PetSummonCard({data,busy,onOpen}:{data:ClubData;busy:boolean;onOpen:()=>void}){
 // 旧版本存下的页面数据里没有召唤（换版本后第一次刷新前），先不显示
 const s=data.treasureShop.pets.summon as Summon|undefined;if(!s)return null;
 return <>
  <div className="pet-card pet-summon-entry"><span className="ps-mini" aria-hidden="true"/>
   <div><b>灵蛋召唤 <em>新</em></b><small>{`一次 ${count(s.price)} · 十连 ${count(s.price*s.ten)} 灵兽币 · 再召 ${s.left} 次必出 SSR 以上`}</small></div>
   <button type="button" className="primary" disabled={busy} onClick={onOpen}>进入召唤台</button></div>
  <p className="pet-note pet-summon-delisted">商店里的灵蛋已全部停售，新灵蛋只能召唤；手里的旧蛋照常孵化、出售。</p>
 </>;
}

/** 镜中的星宿，一笔连完。坐标以月心为原点。 */
const constellations:readonly {name:string;stars:readonly [number,number][]}[]=[
 {name:'北斗',stars:[[-52,-22],[-32,-30],[-13,-22],[0,-4],[24,2],[30,30],[54,24]]},
 {name:'参宿',stars:[[-30,-44],[-6,-8],[-26,40],[4,0],[30,44],[14,8],[26,-40]]},
 {name:'尾宿',stars:[[-50,-30],[-30,-18],[-12,-14],[4,0],[10,22],[30,34],[50,22]]},
 {name:'毕宿',stars:[[-46,-36],[-24,-14],[0,6],[24,-14],[46,-36],[10,34]]},
 {name:'柳宿',stars:[[-50,10],[-30,-10],[-8,-20],[14,-12],[30,8],[50,0]]},
];
const moon={x:180,y:196,r:80};
/** 夜空：固定的一组星，每次打开都一样。 */
const sky=Array.from({length:70},(_,i)=>{const a=Math.sin(i*12.9898)*43758.5453,b=Math.sin(i*78.233)*12345.678;return {x:(a-Math.floor(a))*360,y:(b-Math.floor(b))*330,r:.5+((i*7)%5)/4,d:(i%9)/3}});
const egg='M0,-30C17,-30 26,-8 26,8C26,24 14,32 0,32C-14,32 -26,24 -26,8C-26,-8 -17,-30 0,-30Z';
/** SSR、SP 灵蛋四周一闪一闪的小星。 */
const spark='M0,-7L1.6,-1.6L7,0L1.6,1.6L0,7L-1.6,1.6L-7,0L-1.6,-1.6Z',sparks=[[-30,-28],[31,-20],[-28,24],[29,30]] as const;
/** 十连两排五颗：月环下面，莲台上方。 */
const tenSpot=(i:number)=>({x:52+(i%5)*64,y:i<5?314:414});

function EggShape({kind,x,y,scale,delay,big}:{kind:string;x:number;y:number;scale:number;delay:number;big?:boolean}){
 const r=rarityOf(kind),color=gateColor[r];
 return <g className={'ps-egg-at r-'+r.toLowerCase()} transform={`translate(${x} ${y})`}>
  <g className={big?'ps-egg ps-egg-big':'ps-egg ps-egg-fall'} style={{animationDelay:`${delay}ms`}} transform={`scale(${scale})`}>
   {rank(r)>=2&&<circle className="ps-egg-halo" r="40" fill={color} opacity=".34"/>}
   <path d={egg} fill={eggColor[kind]??'#f2ead8'} stroke={color} strokeWidth={rank(r)>=2?4:3} filter={`url(#ps-glow-${r})`}/>
   <ellipse cx="-9" cy="-12" rx="6" ry="10" fill="#fff" opacity=".5"/>
   {rank(r)>=2&&<g className="ps-sparkle" aria-hidden="true">{sparks.map(([sx,sy],i)=><path key={i} d={spark} transform={`translate(${sx} ${sy})`} fill={i%2?'#fff':color} style={{animationDelay:`${i*230}ms`}}/>)}</g>}
  </g>
 </g>;
}

/** 召唤台：一个铺满屏幕的对话框。 */
export function PetSummonScreen({data,run,busy,exit}:{data:ClubData;run:Run;busy:boolean;exit:()=>void}){
 const pets=data.treasureShop.pets,summon:Summon=pets.summon,balance=data.treasureShop.petBalance,accountId=data.me?.id??'';
 const screen=useRef<HTMLDialogElement>(null),svg=useRef<SVGSVGElement>(null);
 const [stage,setPhase]=useState<Phase>('idle'),[times,setTimes]=useState(1),[sheet,setSheet]=useState<Sheet|null>(null),[error,setError]=useState('');
 const [known,setKnown]=useState<ReadonlySet<string>|null>(null),[settled,setSettled]=useState(false),[skip,setSkip]=useState(false);
 const [star,setStar]=useState(0),[lit,setLit]=useState(0),[dir,setDir]=useState<1|-1>(1),[auto,setAuto]=useState(false),[gateAt,setGate]=useState(-1),[shownAt,setShown]=useState(0);
 const [hint,setHint]=useState(()=>!!accountId&&!summonHintSeen(accountId));
 const moved=useRef(false),last=useRef(0);
 useDialogHistory(true,open=>{if(!open)exit()});
 useLayoutEffect(()=>{
  const dialog=screen.current;
  if(dialog&&!dialog.open)dialog.showModal?.();
  return ()=>dialog?.close?.();
 },[]);
 // 演出没完时，囊中和保底先停在召唤前的数，不提前露出结果
 const [frozen,setFrozen]=useState<{balance:number;left:number}|null>(null);
 const room=summonRoom(pets),pity=summon.pity;
 const blockOf=(n:number)=>balance<summon.price*n?'灵兽币不够':room<n?(room?`仓库只剩 ${room} 格`:'仓库已满'):'';
 // 结果：这次请求之前没有的那一条召唤记录（召唤完重新拉到的数据里）
 const entry=known?summon.log.find(x=>!known.has(x.id))??null:null,eggs:Egg[]|null=entry?.eggs??null;
 // 跳过或减弱动态：结果一到就直接看
 const phase:Phase=skip&&eggs&&stage!=='idle'?'done':stage;
 const shape=constellations[star],best=eggs?.reduce<PetRarity>((top,e)=>rank(rarityOf(e.kind))>rank(top)?rarityOf(e.kind):top,'R')??null;
 const playing=phase!=='idle'&&phase!=='done';
 // 出了 SSR 或 SP：结果一出先闪光、放光芒、弹一张「金光乍现 / 天降赤光」卡专门提醒，点「收下」再看整批结果
 const [cheered,setCheered]=useState<string|null>(null);
 const highs=(eggs??[]).map((e,i)=>({...e,i})).filter(e=>rank(rarityOf(e.kind))>=2).sort((a,b)=>rank(rarityOf(b.kind))-rank(rarityOf(a.kind))||a.i-b.i);
 const cheer=phase==='done'&&entry&&highs.length&&cheered!==entry.id?rarityOf(highs[0].kind):null;
 useEffect(()=>{
  if(!cheer||calm())return;
  try{navigator.vibrate?.(cheer==='SP'?[90,60,90,60,260]:[70,50,150])}catch{/* 不支持震动就只看画面 */}
 },[cheer]);
 const shownBalance=playing&&frozen?frozen.balance:balance,left=playing&&frozen?frozen.left:summon.left,done=Math.max(0,pity-left);
 const gate=phase==='done'?rank(best??'R'):gateAt,shown=phase==='done'?eggs?.length??0:shownAt;
 const start=async(n:number)=>{
  if(blockOf(n)||busy||playing)return;
  setKnown(new Set(summon.log.map(x=>x.id)));setFrozen({balance,left:summon.left});
  setError('');setTimes(n);setSettled(false);setSkip(calm());setSheet(null);
  setStar((summon.total+summon.log.length+n)%constellations.length);setLit(0);setAuto(false);setGate(-1);setShown(0);setPhase('seed');
  try{await run('petSummon',{count:n,expectedPrice:summon.price});setSettled(true)}
  catch(e){setError((e instanceof Error&&e.message)||'召唤没有成功，请再试一次');setPhase('idle');setKnown(null)}
 };
 // 结果一直没到：多半是别的页面刷新晚了，提示去看记录
 useEffect(()=>{
  if(phase==='idle'||eggs||!settled)return;
  const late=setTimeout(()=>{setError('召唤已经完成，结果请看「召唤记录」');setPhase('idle');setKnown(null)},4000);
  return ()=>clearTimeout(late);
 },[phase,settled,eggs]);
 // 灵种入月
 useEffect(()=>{if(phase!=='seed')return;const t=setTimeout(()=>setPhase('trace'),1100);return ()=>clearTimeout(t)},[phase]);
 // 连星：2.4 秒没有进展就自动连完；自动连时一颗接一颗
 useEffect(()=>{
  if(phase!=='trace')return;
  if(lit>=shape.stars.length){const t=setTimeout(()=>setPhase('gate'),420);return ()=>clearTimeout(t)}
  const t=setTimeout(()=>{setAuto(true);setLit(x=>x+1)},auto?130:2400);
  return ()=>clearTimeout(t);
 },[phase,lit,auto,shape.stars.length]);
 // 月门：从蓝往上一档一档跳，停在这次最高的一档；结果没到就等着
 useEffect(()=>{
  if(phase!=='gate'||!eggs||!best)return;
  if(gate>=rank(best)){const t=setTimeout(()=>setPhase('reveal'),gate<0?0:700);return ()=>clearTimeout(t)}
  const t=setTimeout(()=>setGate(x=>x+1),gate<0?250:430);
  return ()=>clearTimeout(t);
 },[phase,eggs,best,gate]);
 // 灵蛋一颗接一颗落定
 useEffect(()=>{
  if(phase!=='reveal'||!eggs)return;
  if(shown>=eggs.length){const t=setTimeout(()=>setPhase('done'),eggs.length>1?500:900);return ()=>clearTimeout(t)}
  const t=setTimeout(()=>setShown(x=>x+1),shown===0?120:170);
  return ()=>clearTimeout(t);
 },[phase,eggs,shown]);
 /** 轻触到下一段。 */
 const next=()=>{
  if(phase==='seed')setPhase('trace');
  else if(phase==='trace'){setAuto(true);setLit(x=>Math.max(x,1))}
  else if(phase==='gate'&&eggs){setGate(rank(best??'R'));setPhase('reveal')}
  else if(phase==='reveal'&&eggs){setShown(eggs.length);setPhase('done')}
 };
 const at=(e:ReactPointerEvent)=>{
  const s=svg.current,m=s?.getScreenCTM?.();if(!s||!m)return null;
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());return {x:p.x-moon.x,y:p.y-moon.y};
 };
 const touch=(e:ReactPointerEvent,first:boolean)=>{
  if(phase!=='trace'||auto||!first&&e.pointerType==='mouse'&&!e.buttons)return;
  const p=at(e);if(!p)return;
  const near=(i:number)=>{const s=shape.stars[i];return !!s&&Math.hypot(p.x-s[0],p.y-s[1])<17};
  if(lit===0){
   const end=shape.stars.length-1;
   if(near(0)){setDir(1);setLit(1);moved.current=true}else if(near(end)){setDir(-1);setLit(1);moved.current=true}
   return;
  }
  const index=dir===1?lit:shape.stars.length-1-lit;
  if(near(index)){setLit(lit+1);moved.current=true}
 };
 const down=(e:ReactPointerEvent<SVGSVGElement>)=>{
  moved.current=false;last.current=Date.now();
  if(phase==='trace'){try{e.currentTarget.setPointerCapture(e.pointerId)}catch{/* 不支持也能连 */}touch(e,true)}
 };
 const up=()=>{
  // 轻点（没有连上新的星）就到下一段
  if(!moved.current&&Date.now()-last.current<350)next();
  moved.current=false;
 };
 const order=(i:number)=>dir===1?i:shape.stars.length-1-i;
 const litStars=shape.stars.filter((_,i)=>{const k=dir===1?i:shape.stars.length-1-i;return k<lit});
 const path=Array.from({length:lit},(_,k)=>shape.stars[order(k)]).filter(Boolean);
 const glow=gate>=0?gateColor[tiers[Math.min(gate,3)]]:'#f3d58a';
 const closeHint=()=>{if(accountId)rememberSummonHint(accountId);setHint(false)};
 const toggle=(s:Sheet)=>setSheet(x=>x===s?null:s);
 const summary=eggs&&phase==='done'?[...tiers].reverse().map(r=>[r,eggs.filter(e=>rarityOf(e.kind)===r).length] as const).filter(([,n])=>n).map(([r,n])=>`${r} ×${n}`).join(' · '):'';
 const caption=phase==='seed'?'灵种升入月环…':phase==='trace'?(auto?'星宿自成…':`连星 · ${shape.name}：按住从一头划过镜中的星点，轻点一下自动连完`)
  :phase==='gate'?(eggs?'月门开启':'月门将开，稍候…'):phase==='reveal'?'灵蛋降临':'';
 const one=eggs?.length===1?eggs[0]:null;
 return <dialog ref={screen} className="pet-summon-screen" aria-label="灵蛋召唤" onCancel={e=>{e.preventDefault();if(sheet)setSheet(null);else exit()}}>
  <div className="ps-page" data-phase={phase} data-best={phase==='done'||phase==='reveal'?best??undefined:undefined} style={{'--ps-glow':glow} as React.CSSProperties}>
   <header className="ps-bar">
    <h2>灵蛋召唤</h2>
    <p className="ps-purse">囊中 <b>{count(shownBalance)}</b></p>
    {playing?<button type="button" className="ps-ghost" onClick={()=>setSkip(true)}>跳过</button>
     :<><button type="button" className="ps-ghost" aria-expanded={sheet==='rules'} onClick={()=>toggle('rules')}>规则</button>
      <button type="button" className="ps-ghost" onClick={exit}>返回</button></>}
   </header>
   {hint&&!playing&&<div className="ps-hint" role="note"><p><b>初来乍到：</b>{`点「召唤一次」或「十连」，再按住划过镜中的星点连成星宿（不想连就轻点一下）。召出来的是灵蛋，直接进仓库去孵；连续 ${pity} 次内必出 SSR 或 SP。`}</p>
    <button type="button" className="ps-ghost" onClick={closeHint}>知道了</button></div>}
   <div className="ps-pity" role="group" aria-label="保底进度">
    <p>{`再召 ${left} 次必出 SSR 以上`}<small>{`已连续 ${done}/${pity} 次没出`}</small></p>
    <div className="ps-pity-bar" role="progressbar" aria-valuemin={0} aria-valuemax={pity} aria-valuenow={done} aria-label="保底进度"><i style={{width:done/pity*100+'%'}}/></div>
   </div>
   <div className="ps-stage-wrap">
    <div className="ps-stage">
     <svg ref={svg} viewBox="0 0 360 520" role="img" aria-label={phase==='done'&&eggs?`召唤结果：${eggs.map(e=>label(e.kind)+'灵蛋 '+rarityOf(e.kind)).join('，')}`:'召唤台：月环、星空和莲台'}
      onPointerDown={down} onPointerMove={e=>touch(e,false)} onPointerUp={up} onPointerCancel={()=>{moved.current=false}}>
      <defs>
       <radialGradient id="ps-sky" cx="50%" cy="34%" r="80%"><stop offset="0" stopColor="#24346a"/><stop offset=".55" stopColor="#121c3f"/><stop offset="1" stopColor="#070b1d"/></radialGradient>
       <radialGradient id="ps-moon" cx="40%" cy="36%" r="70%"><stop offset="0" stopColor="#fffaf0"/><stop offset=".7" stopColor="#efe3c4"/><stop offset="1" stopColor="#d9c493"/></radialGradient>
       <radialGradient id="ps-mirror" cx="50%" cy="50%" r="60%"><stop offset="0" stopColor="#0d1733"/><stop offset=".8" stopColor="#0a1027"/><stop offset="1" style={{stopColor:'var(--ps-glow)'}}/></radialGradient>
       <radialGradient id="ps-gate" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#fff" stopOpacity=".95"/><stop offset=".35" style={{stopColor:'var(--ps-glow)',stopOpacity:.8}}/><stop offset="1" style={{stopColor:'var(--ps-glow)',stopOpacity:0}}/></radialGradient>
       <linearGradient id="ps-petal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff4f6"/><stop offset="1" stopColor="#e9a9bf"/></linearGradient>
       {tiers.map(r=><filter key={r} id={`ps-glow-${r}`} x="-80%" y="-80%" width="260%" height="260%"><feDropShadow dx="0" dy="0" stdDeviation={2+rank(r)*2} floodColor={gateColor[r]} floodOpacity=".95"/></filter>)}
      </defs>
      <rect width="360" height="520" fill="url(#ps-sky)"/>
      <g className="ps-sky">{sky.map((s,i)=><circle key={i} cx={s.x} cy={s.y} r={s.r} style={{animationDelay:`${s.d}s`}}/>)}</g>
      {/* 远山 */}
      <path d="M0 392L40 352L74 372L118 318L160 360L196 326L238 366L282 330L322 362L360 340V520H0Z" fill="#141f42"/>
      <path d="M0 430L52 396L96 416L140 384L188 414L236 380L288 410L330 392L360 404V520H0Z" fill="#0d1532"/>
      {/* 月环 */}
      <g className="ps-gate-light"><circle cx={moon.x} cy={moon.y} r="150" fill="url(#ps-gate)"/></g>
      <g className="ps-ring" style={{transformOrigin:`${moon.x}px ${moon.y}px`}}>
       <circle cx={moon.x} cy={moon.y} r={moon.r+16} fill="none" stroke="#e7c77d" strokeWidth="2.5"/>
       <circle cx={moon.x} cy={moon.y} r={moon.r+24} fill="none" stroke="#e7c77d" strokeWidth=".8" strokeDasharray="2 7"/>
       {Array.from({length:28},(_,i)=>{const a=i/28*Math.PI*2,r1=moon.r+16,r2=moon.r+(i%7===0?32:22);
        return <line key={i} x1={moon.x+Math.cos(a)*r1} y1={moon.y+Math.sin(a)*r1} x2={moon.x+Math.cos(a)*r2} y2={moon.y+Math.sin(a)*r2} stroke="#e7c77d" strokeWidth={i%7===0?2:1}/>})}
      </g>
      <circle className="ps-moon" cx={moon.x} cy={moon.y} r={moon.r} fill="url(#ps-moon)"/>
      <circle className="ps-mirror" cx={moon.x} cy={moon.y} r={moon.r} fill="url(#ps-mirror)"/>
      {/* 连星 */}
      {phase==='trace'&&<g className="ps-stars" transform={`translate(${moon.x} ${moon.y})`}>
       {path.length>1&&<polyline points={path.map(p=>p.join(',')).join(' ')} fill="none" stroke="#ffe7a8" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>}
       {shape.stars.map((s,i)=>{const on=litStars.includes(s),end=lit===0&&(i===0||i===shape.stars.length-1);
        return <g key={i}><circle cx={s[0]} cy={s[1]} r={end?11:8} className={end?'ps-star-end':'ps-star-ring'} fill="none"/><circle cx={s[0]} cy={s[1]} r={on?4.5:3} fill={on?'#fff3c4':'#9fb4e6'}/></g>})}
      </g>}
      {/* 莲台 */}
      <g className="ps-lotus" transform={`translate(180 ${eggs&&eggs.length>1&&(phase==='reveal'||phase==='done')?514:470})`}>
       <ellipse cx="0" cy="18" rx="92" ry="12" fill="#000" opacity=".35"/>
       {[-62,-40,-18,18,40,62].map(x=><path key={x} d={`M${x} 10C${x-14} -6 ${x-6} -26 ${x*0.5} -30C${x*0.2} -16 ${x*0.4} 4 ${x} 10Z`} fill="url(#ps-petal)" stroke="#e7c77d" strokeWidth=".8" opacity=".92"/>)}
       {[-30,0,30].map(x=><path key={x} d={`M${x} 6C${x-16} -16 ${x-8} -40 ${x} -46C${x+8} -40 ${x+16} -16 ${x} 6Z`} fill="url(#ps-petal)" stroke="#e7c77d" strokeWidth="1"/>)}
       <ellipse cx="0" cy="8" rx="56" ry="9" fill="#d98aa6" stroke="#e7c77d"/>
      </g>
      {/* 灵种 */}
      {(phase==='idle'||phase==='seed')&&<g className="ps-seed" transform="translate(180 432)"><circle r="9" fill="#fffdf6"/><circle r="16" fill="#fffdf6" opacity=".25"/></g>}
      {/* 灵蛋 */}
      {eggs&&(phase==='reveal'||phase==='done')&&(one?<g>{shown>0&&<EggShape kind={one.kind} x={180} y={410} scale={1.7} delay={0} big/>}
       {phase==='done'&&<text className="ps-egg-name" x="180" y="330" textAnchor="middle">{label(one.kind)}灵蛋</text>}
       {phase==='done'&&<text className={'ps-egg-tag r-'+rarityOf(one.kind).toLowerCase()} x="180" y="352" textAnchor="middle">{rarityOf(one.kind)+(one.guaranteed?' · 保底':'')}</text>}</g>
       :<g>{eggs.slice(0,shown).map((e,i)=>{const p=tenSpot(i);return <g key={i}>
        <EggShape kind={e.kind} x={p.x} y={p.y} scale={.82} delay={0}/>
        {phase==='done'&&<text className="ps-egg-small" x={p.x} y={p.y+40} textAnchor="middle">{label(e.kind).slice(0,4)}</text>}
        {phase==='done'&&<text className={'ps-egg-tag small r-'+rarityOf(e.kind).toLowerCase()} x={p.x} y={p.y-31} textAnchor="middle">{rarityOf(e.kind)+(e.guaranteed?'·保底':'')}</text>}
       </g>})}</g>)}
     </svg>
     {caption&&<p className="ps-caption" aria-live="polite">{caption}</p>}
     {(best==='SP'||best==='SSR')&&phase==='done'&&!cheer&&<p className={'ps-banner r-'+best.toLowerCase()} role="status">{best==='SP'?'天降赤光 · SP 灵蛋降临':'金光乍现 · SSR 灵蛋降临'}</p>}
     {cheer&&entry&&<div className={'ps-cheer r-'+cheer.toLowerCase()} role="alertdialog" aria-labelledby="ps-cheer-title" aria-describedby="ps-cheer-list">
      <i className="ps-cheer-rays" aria-hidden="true"/><i className="ps-cheer-flash" aria-hidden="true"/>
      <div className="ps-cheer-card">
       <p className="ps-cheer-kicker">{cheer==='SP'?'天降赤光':'金光乍现'}</p>
       <h3 id="ps-cheer-title">{`${cheer} 灵蛋降临${highs.length>1?` · 共 ${highs.length} 颗`:''}`}</h3>
       <ul id="ps-cheer-list">{highs.map(e=>{const r=rarityOf(e.kind);return <li key={e.i} className={'r-'+r.toLowerCase()}>
        <svg viewBox="-34 -38 68 76" aria-hidden="true"><path d={egg} fill={eggColor[e.kind]??'#f2ead8'} stroke={gateColor[r]} strokeWidth="4"/><ellipse cx="-9" cy="-12" rx="6" ry="10" fill="#fff" opacity=".5"/></svg>
        <span><i className="ps-rarity">{r}</i>{`${label(e.kind)}灵蛋${e.guaranteed?'（保底）':''}`}</span></li>})}</ul>
       <button type="button" className="ps-main" autoFocus onClick={()=>setCheered(entry.id)}>收下</button>
      </div>
     </div>}
    </div>
   </div>
   {error&&<p className="ps-error" role="alert">{error}</p>}
   {phase==='done'&&<p className="ps-result" role="status">{`${summary} · 灵蛋已放进仓库`}</p>}
   {phase==='trace'&&!auto?<div className="ps-actions"><button type="button" className="ps-main alt" onClick={next}>自动连星</button></div>
    :playing?<div className="ps-actions"><p className="ps-wait">{times>1?'十连召唤中':'召唤中'} · 轻触画面到下一段</p></div>
    :<div className="ps-actions">
     {([1,summon.ten] as const).map(n=>{const why=blockOf(n);return <button type="button" key={n} className={n>1?'ps-main':'ps-main alt'} disabled={busy||!!why} onClick={()=>void start(n)}>
      <b>{n>1?'十连':'召唤一次'}</b><small>{why||`${count(summon.price*n)} 灵兽币`+(n>1?' · 至少一颗 SR':'')}</small></button>})}
    </div>}
   {!playing&&<div className="ps-foot" role="group" aria-label="公示与记录">
    <button type="button" className="ps-ghost" aria-expanded={sheet==='odds'} onClick={()=>toggle('odds')}>概率公示</button>
    <button type="button" className="ps-ghost" aria-expanded={sheet==='log'} onClick={()=>toggle('log')}>召唤记录</button>
    {phase==='done'&&<button type="button" className="ps-ghost" onClick={()=>{setPhase('idle');setKnown(null);setSkip(false)}}>收起结果</button>}
   </div>}
   {sheet&&<section className="ps-sheet" aria-label={sheet==='odds'?'概率公示':sheet==='log'?'我的召唤记录':'灵蛋召唤规则'}>
    <header><h3>{sheet==='odds'?'概率公示':sheet==='log'?'我的召唤记录':'灵蛋召唤规则'}</h3><button type="button" className="ps-ghost" onClick={()=>setSheet(null)}>收起</button></header>
    {sheet==='odds'?<div className="ps-odds">
     <p>{`先按稀有度分档，再在这一档里平分。连续 ${pity-1} 次没出 SSR 或 SP，第 ${pity} 次必出其一；十连至少一颗 SR 以上。宗主赠送的限定灵宠不在池里，首领战的能召。`}</p>
     {summon.odds.map(o=><section key={o.rarity} className={'ps-odds-tier r-'+o.rarity.toLowerCase()}>
      <h4><i className="ps-rarity">{o.rarity}</i>{`${o.rate}% · 共 ${o.kinds.length} 种 · 每种 ${pct(o.each)}`}</h4>
      <ul>{o.kinds.map(kind=><li key={kind}><span className="ps-dot" style={{background:eggColor[kind]}} aria-hidden="true"/>{label(kind)}</li>)}</ul>
     </section>)}
    </div>:sheet==='log'?(summon.log.length?<ol className="ps-log">{summon.log.map(x=><li key={x.id}>
     <p><b>{x.eggs.length>1?'十连':'召唤一次'}</b><time dateTime={new Date(x.at).toISOString()}>{when.format(x.at)}</time></p>
     <ul>{x.eggs.map((e,i)=>{const r=rarityOf(e.kind);return <li key={i} className={'r-'+r.toLowerCase()}><i className="ps-rarity">{r}</i>{`${label(e.kind)}${e.guaranteed?'（保底）':''}`}</li>})}</ul>
    </li>)}</ol>:<p className="ps-empty">还没有召唤过。</p>)
    :<ol className="ps-rules">{summonRules(summon).map(x=><li key={x}>{x}</li>)}</ol>}
   </section>}
  </div>
 </dialog>;
}
