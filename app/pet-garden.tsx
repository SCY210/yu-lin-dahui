'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import type {ClubData} from '../lib/contracts/club';
import type {PetGardenView} from '../lib/domain/pet-garden';
import {petHatchGames,petInfo,petStageNames} from '../lib/domain/pet-catalog';
import {elementOf,type FightStage} from '../lib/domain/pet-battle-rules';
import type {CardContext} from './match-card';
import {HpBar,askChallenge,askRescue,fightersOf,offReason,unfitFor} from './pet-battle';
import {PetMark,eggColor} from './pet-mark';
import './pet-home.css';
import './pet-battle.css';

/** 光顾灵宠园 (docs/PETS.md): another member's pets, their names, 气血 and records, and their eggs with how far each
 * has hatched; any of them in 3D to play with (no affinity is given, an egg cannot be warmed), and a challenge or a
 * rescue straight from there. Read from /api/pet-garden; nothing is saved
 * by looking. Opened from the 斗法 opponents and from a member's profile. */
type Ctx={data:ClubData;open:CardContext['open'];busy?:boolean};
type Pet=PetGardenView['pets'][number];
const label=(kind:string)=>petInfo(kind)?.label??'灵宠';
const title=(p:Pet)=>p.stage==='egg'?label(p.kind)+'灵蛋':p.name||label(p.kind);
const half=(n:number)=>Number.isInteger(n)?String(n):n.toFixed(1);
const count=(n:number)=>new Intl.NumberFormat('zh-CN').format(n);
function waitText(ms:number){const h=Math.floor(ms/3600000),m=Math.ceil(ms%3600000/60000);return h?`${h} 小时${m?` ${m} 分`:''}`:`${m} 分钟`}
const valid=(v:unknown):v is PetGardenView=>!!v&&typeof v==='object'&&'playerId' in v&&'pets' in v&&Array.isArray((v as PetGardenView).pets);

export default function PetGardenDialog({playerId,ctx,onClose}:{playerId:string;ctx:Ctx;onClose:()=>void}){
 const [garden,setGarden]=useState<PetGardenView|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[pick,setPick]=useState('');
 const active=useRef<AbortController|null>(null);
 const load=useCallback(async()=>{
  active.current?.abort();const controller=new AbortController();active.current=controller;
  try{
   const response=await fetch('/api/pet-garden?'+new URLSearchParams({playerId}),{cache:'no-store',signal:controller.signal}),result:unknown=await response.json();
   if(controller.signal.aborted)return;
   if(!response.ok)throw new Error(result&&typeof result==='object'&&'error' in result&&typeof result.error==='string'?result.error:'灵宠园读取失败');
   if(!valid(result)||result.playerId!==playerId)throw new Error('灵宠园已变化，请刷新重试');
   setGarden(result);setError('');
  }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'灵宠园读取失败')}
  finally{if(!controller.signal.aborted)setLoading(false)}
 },[playerId]);
 useEffect(()=>{let cancelled=false;queueMicrotask(()=>{if(!cancelled)void load()});return ()=>{cancelled=true;active.current?.abort()}},[load]);
 const pet=garden?.pets.find(x=>x.id===pick)??garden?.pets.find(x=>x.carried)??garden?.pets[0];
 return <Dialog open onOpenChange={o=>{if(!o)onClose()}}><DialogContent className="app-dialog pg-dialog">
  <DialogHeader className="text-left"><DialogTitle>{garden?garden.name+' 的灵宠园':'灵宠园'}</DialogTitle>
   <DialogDescription>来串门：看看 TA 的每只灵宠和灵蛋，逗它玩（不加亲密度），也可以直接派你的灵宠来挑战。</DialogDescription></DialogHeader>
  {loading&&<p role="status">正在推开园门…</p>}{error&&<p role="alert">{error}</p>}
  {garden&&(garden.pets.length?<>
   {pet&&<GardenStage pet={pet}/>}
   <div className="pg-pets" role="group" aria-label="TA 的灵宠">{garden.pets.map(x=><button key={x.id} type="button" aria-pressed={x.id===pet?.id} onClick={()=>setPick(x.id)}>
    {x.stage==='egg'?<span className="pet-dot" style={{background:eggColor[x.kind]}} aria-hidden="true"/>:<PetMark kind={x.kind} stage={x.stage} size="ring"/>}
    <span><b>{title(x)}</b><small>{x.stage==='egg'?(x.inNest?`孵化 ${half(x.hatch)}/${petHatchGames} 局`:'还没开始孵'):`${petStageNames[x.stage]} Lv.${x.level}${x.carried?' · 携带中':''}${x.away?' · 被羁押':''}`}</small></span></button>)}</div>
   {pet&&(pet.stage==='egg'?<EggCard pet={pet} garden={garden} ctx={ctx} onClose={onClose}/>:<PetCard pet={pet} garden={garden} ctx={ctx} onClose={onClose}/>)}
  </>:<p className="pet-note">{garden.name} 的灵宠园还空着，连一颗灵蛋都没有。</p>)}
  {garden&&garden.held.map(h=><p key={h.petId} className="pet-note pg-held"><PetMark kind={h.kind} stage={h.stage} size="ring"/>座下羁押：{h.ownerName} 的「{h.name||label(h.kind)}」，约 {waitText(h.left)}后回去。</p>)}
 </DialogContent></Dialog>;
}

/** The chosen pet: its 气血, record and state, and what this member may do about it. */
function PetCard({pet,garden,ctx,onClose}:{pet:Pet;garden:PetGardenView;ctx:Ctx;onClose:()=>void}){
 const battle=ctx.data.treasureShop.pets.battle,busy=!!ctx.busy;
 const fighters=battle?fightersOf(ctx.data,battle):[],[sendId,setSendId]=useState('');
 const mine=fighters.find(p=>p.id===sendId)??fighters.find(p=>p.carried)??fighters[0],v=mine&&battle?battle.pets[mine.id]:undefined;
 const o=battle?.opponents.find(x=>x.playerId===garden.playerId);
 // only the pet carried now answers a challenge
 const target=pet.carried&&o?o:undefined;
 const why=!battle||garden.self?'':!mine?'你还没有能出征的灵宠':unfitFor(battle,v)||(battle.block??'')||(target?offReason(target,mine.stage as FightStage):'');
 const rescues=battle?.capture?Object.entries(battle.capture.away).filter(([,a])=>a.byId===garden.playerId):[];
 const go=(f:()=>void)=>{onClose();f()};
 const status=pet.away?`被 ${pet.away.byName} 羁押着，约 ${waitText(pet.away.left)}后回来。`:pet.wounded?'重伤中，下一场活动要歇着。':pet.carried?'正跟着主人，别人挑战时由它迎战。':'在储物戒里歇着。';
 return <section className="pb-vitals pg-card" aria-label={(pet.name||label(pet.kind))+'的情况'}>
  <div className="pb-vitals-head"><b>{pet.name||label(pet.kind)}</b><span>{label(pet.kind)} · {elementOf(pet.kind as never)} · {petStageNames[pet.stage]} Lv.{pet.level}</span></div>
  <div className="pb-vitals-head"><b>气血 {pet.hp}/{pet.max}</b>{pet.wounded&&<em className="hurt">重伤</em>}{pet.away&&<em className="hurt">被羁押</em>}<span>{pet.wins} 胜 {pet.losses} 负</span></div>
  <HpBar hp={pet.hp} max={pet.max}/>
  <p className="pet-note">{status}</p>
  {!garden.self&&battle&&<>
   {fighters.length>1&&<label className="pet-desk-pick">出征的灵宠<select value={mine?.id??''} onChange={e=>setSendId(e.target.value)}>{fighters.map(p=><option key={p.id} value={p.id}>{p.name||label(p.kind)} · {petStageNames[p.stage]} · 气血 {battle.pets[p.id].hp}/{battle.pets[p.id].max}</option>)}</select></label>}
   <div className="pet-actions">
    {target&&<button type="button" className="primary" disabled={busy||!!why} onClick={()=>mine&&v&&go(()=>askChallenge(ctx.open,battle,mine,v,target))}>{why||`派「${mine?.name||label(mine?.kind??'')}」挑战它`}</button>}
    {rescues.map(([id,a])=><button key={id} type="button" className="secondary" disabled={busy||!mine||!v||a.triedToday||!a.guard||!!unfitFor(battle,v)} onClick={()=>mine&&v&&go(()=>askRescue(ctx.open,mine,v,id,a))}>{a.triedToday?'今天已营救过':`营救「${a.name||label(a.kind)}」`}</button>)}
   </div>
   {!target&&!pet.carried&&<p className="pet-note">只有 TA 正携带的那只会迎战{garden.pets.some(x=>x.carried)?'':'，TA 现在没有携带灵宠'}。</p>}
  </>}
 </section>;
}

/** An egg: how far it has hatched. It cannot be challenged or warmed by a visitor, but a visitor may give a 催灵火
 * for the egg in the nest, paid from their own coins (lib/domain/pets.ts petQuicken with playerId). */
function EggCard({pet,garden,ctx,onClose}:{pet:Pet;garden:PetGardenView;ctx:Ctx;onClose:()=>void}){
 const pct=Math.round(pet.hatch/petHatchGames*100),quicken=ctx.data.treasureShop.pets.quicken,balance=ctx.data.treasureShop.balance;
 const can=!garden.self&&pet.inNest&&pet.hatch<petHatchGames&&quicken;
 const give=()=>{if(!quicken)return;onClose();ctx.open(`送${quicken.name}`,'petQuicken',{petId:pet.id,playerId:garden.playerId,expectedPrice:quicken.price},[],v=>({petId:v.petId,playerId:v.playerId,expectedPrice:v.expectedPrice}),
  `花你自己的 ${count(quicken.price)} 羽币，在${garden.name}的孵化巢下烧一把${quicken.name}，这颗${title(pet)}马上孵好，TA 下次打开灵宠园就能看它破壳。囊中现有 ${count(balance)} 羽币。`)};
 return <section className="pet-panel pg-card" aria-label={title(pet)+'的情况'}>
  <div className="pet-hatch"><div><b>孵化进度</b><span>{half(pet.hatch)}/{petHatchGames} 局 · {pct}%</span></div><div className="pet-bar"><i style={{width:pct+'%'}}/></div></div>
  <p className="pet-note">{pet.inNest?pet.hatch>=petHatchGames?'已经孵好了，等主人打开灵宠园就破壳。':'正放在孵化巢里，主人打满局数就会破壳。':'还在储物戒里，没放进孵化巢。'}灵蛋不能被挑战。</p>
  {can&&<button type="button" className="secondary" disabled={!!ctx.busy||balance<quicken.price} onClick={give}>{balance<quicken.price?`${quicken.name} · 羽币不够`:`送 TA 一把${quicken.name} · ${count(quicken.price)} 羽币`}</button>}
 </section>;
}

/** The 3D stage in visitor mode: the pet plays along, and nothing is sent back. */
function GardenStage({pet}:{pet:Pet}){
 const frame=useRef<HTMLIFrameElement>(null),[ready,setReady]=useState(false),[flat,setFlat]=useState(false);
 useEffect(()=>{
  const listen=(e:MessageEvent)=>{if(e.origin!==location.origin||e.source!==frame.current?.contentWindow||!e.data)return;
   if(e.data.type==='lc:ready')setReady(true);else if(e.data.type==='lc:nowebgl')setFlat(true)};
  addEventListener('message',listen);return()=>removeEventListener('message',listen);
 },[]);
 useEffect(()=>{if(ready)frame.current?.contentWindow?.postMessage({type:'lc:state',visitor:true,warmedToday:true,pet:{id:pet.id,kind:pet.kind,stage:pet.stage,name:pet.name,hatch:pet.stage==='egg'?pet.hatch:petHatchGames,inNest:pet.inNest,canHatch:false,care:{}}},location.origin)},[ready,pet.id,pet.kind,pet.stage,pet.name,pet.hatch,pet.inNest]);
 return <div className="pet-stage pg-stage">
  <iframe ref={frame} src="/lingchong/stage.html" title={'和'+title(pet)+'玩'}/>
  {flat&&<p className="pet-flat">这台设备不支持 3D 显示，下面照样能看它的情况。</p>}
 </div>;
}
