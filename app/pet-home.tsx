'use client';
import {petSpeedLabel} from '../lib/domain/pet-speed';
import {SpeedHelp} from './pet-speed';
import {onPetTab,showRaid,takePetTab} from '../lib/client/pet-tab';
import {XiongshuiNotice} from './xiongshui-notice';
import {BeastEggNotice} from './beast-egg-notice';
import {PetPlayNotice} from './pet-play-notice';
import {useCallback,useEffect,useEffectEvent,useLayoutEffect,useRef,useState,type ComponentType,type CSSProperties} from 'react';
import type {ClubData} from '../lib/contracts/club';
import type {CardContext} from './match-card';
import {legacySpiritEggName,isLegacySpiritEgg,petWarmGain,petBagLimit,petStorageLimit,petSoulCoins,affinityFor,affinityRemaining,fedAffinity,feedGainOf,petCareRules,petTrainingCapMessage,petTrainingMaxLevel,petCatalog,petFeedAffinity,petLevel,petDrawPool,petElementsOf,petGrowth,petHatchGames,petInfo,petRaidKinds,isRaidPet,isXiongshuiPet,isXmasPet,xmasPetKinds,petStageNames,levelProgress,petNameMax,type PetStage} from '../lib/domain/pet-catalog';
import {petTalents} from '../lib/domain/pet-buffs';
import {petCarryDayGames,petNestDayGames} from '../lib/domain/pet-activity-shared';
import {FamilyStage,StageModeSwitch,atHome,useStageMode} from './pet-family';
import {natureEffect,natureIds,natureOdds,natureTierNames,petNatures} from '../lib/domain/pet-natures';
import {PetMark,PetOption,eggColor} from './pet-mark';
import {deskPetEvent,deskPetOf,deskPetPick,deskPetShown,setDeskPetPick,setDeskPetShown} from './desk-pet';
import {PetBattleSection,PetOwnerTools,PetVitals,battleNews} from './pet-battle';
import {ItemIcon,ItemTile} from './pet-items';
import {feedHint} from '../lib/client/pet-feed-hint';
import {PetSkillPanel,WisdomCard} from './pet-skills';
import {TourButton} from './new-feature-tour';
import {CupNotice,PetCupSection} from './pet-cup';
import {battleElementLabel,battleRecovery,edgeOf} from '../lib/domain/pet-battle-rules';
import {NatureTable,RarityBadge} from './pet-rarity';
import {useMinuteClock} from './use-minute-clock';
import {usePetLandscape} from './use-pet-landscape';
import './pet-home.css';
import './pet-landscape.css';
import {useDialogHistory} from '../lib/client/club-navigation-react';
import {Backpack,BookOpen,ChevronDown,Coins,Mountain,ShoppingBag,Store,Swords,Trees,Trophy,Warehouse} from 'lucide-react';
import './pet-portals.css';
import './pet-compact.css';

/** 灵宠 (docs/PETS.md): the member's eggs and pets. The 3D stage is public/lingchong/stage.html in an iframe; it sends
 * care, warming and hatching back by postMessage and the server checks every one of them (lib/domain/pets.ts). */
export type PetRun=(action:string,payload:Record<string,unknown>)=>Promise<unknown>;
type Props={data:ClubData;open:CardContext['open'];run:PetRun;busy?:boolean;onTreasure?:()=>void;shopManagement?:React.ReactNode};
type WorldGo='treasure'|'battle'|'raid'|'book'|'storage';
type WorldView=ComponentType<{actor?:string;onExit:()=>void;onGo?:(to:WorldGo)=>void}>;
type PetsView=ClubData['treasureShop']['pets'];
type Pet=PetsView['items'][number];
const count=(n:number)=>new Intl.NumberFormat('zh-CN').format(n);
const half=(n:number)=>Number.isInteger(n)?String(n):n.toFixed(1);
const label=(kind:string)=>petInfo(kind)?.label??'灵宠';
const eggLabel=(kind:Pet['kind'])=>isLegacySpiritEgg(kind)?legacySpiritEggName+' · '+label(kind):label(kind)+'灵蛋';
const title=(p:Pet)=>p.stage==='egg'?eggLabel(p.kind):p.name||label(p.kind);
const drawNames=petDrawPool.map(label).join('、');

/** Pet actions are small and frequent: one at a time, and a save already in flight is retried quietly. */
function useQueue(run:PetRun){
 const chain=useRef<Promise<unknown>>(Promise.resolve());
 return useCallback((action:string,payload:Record<string,unknown>)=>{
  const attempt=async(left:number):Promise<unknown>=>{
   try{return await run(action,payload)}
   catch(e){if(left>0&&String((e as Error)?.message).includes('正在保存')){await new Promise(r=>setTimeout(r,1500));return attempt(left-1)}throw e}
  };
  const next=chain.current.then(()=>attempt(6)).catch(()=>undefined);chain.current=next;return next;
 },[run]);
}
/** 背包 order: the carried pet, the other hatched ones as they came, the egg in the nest, the other eggs. */
const ringRank=(p:Pet)=>p.stage==='egg'?(p.inNest?2:3):p.carried?0:1;
const ringOrder=(items:Pet[])=>[...items].sort((a,b)=>ringRank(a)-ringRank(b));
type BattleView=NonNullable<PetsView['battle']>;
/** 背包优先放满，两个入口共用同一个互换确认面板。 */
type Stored=PetsView['storage'][number];
// 背包、待安置和仓库共用展示与互换字段，返魂仍接收完整的仓库记录。
type StorageEntry=Pick<Stored,'id'|'kind'|'stage'|'name'|'hatch'|'level'|'bound'|'away'>;
type StorageProps={pets:PetsView;open:Props['open'];busy:boolean};
const storageName=(x:StorageEntry)=>x.stage==='egg'?eggLabel(x.kind):x.name||label(x.kind);
const storageNote=(x:StorageEntry)=>(x.bound?'绑定 · ':'')+(x.stage==='egg'?(x.hatch?'已孵 '+half(x.hatch)+'/'+petHatchGames:'灵蛋'):petStageNames[x.stage]+' · Lv.'+x.level);
function PetSupport({pets,open,busy}:StorageProps){
 const plan=pets.support;
 if(!plan)return null;
 const claim=()=>open('领取绑定基础灵蛋','petSupportEggs',{},[],()=>({}),
  `免费补领 ${plan.need} 颗绑定灵蛋，使用宝阁 50 灵兽币基础灵蛋的概率。每人只能领取一次，破壳后仍绑定，不能出售、喂掉或当破境材料。`);
 return <details className="pet-support">
  <summary><b>灵宠扶持</b><span>{!plan.active?'已毕业':plan.paid?'本周奖励已到账':`本周照顾 ${plan.days}/3 天`}</span>
   <strong>{plan.need?`可领 ${plan.need} 颗蛋`:'查看'}</strong></summary>
  <div className="pet-support-body">
   {plan.active&&<><div className="pet-support-head"><b>10 级化形灵宠　{plan.trained}/3</b><small>{plan.today?'今日已照顾':'今日尚未照顾'}</small></div>
    <p>10 级以下免费照顾得双倍亲密，加成到 10 级为止。拥有 3 只 10 级化形灵宠后毕业，仓库也计入。</p></>}
   <p>{plan.paid?'本周已获得':'每周照顾满 3 天，自动获得'} 1 颗破境丹和 3 颗悟道丹。每周一马德里时间零点重置。</p>
   {plan.pending>0&&<p>悟道丹已满，余下 {plan.pending} 颗用后自动补入。</p>}
   {plan.need>0&&<><p>背包和仓库合计补至 3 只，未破壳的蛋也算。仅限宝阁 50 灵兽币的基础灵蛋，每人一次。</p>
    <button type="button" className="secondary" disabled={busy} onClick={claim}>免费领取 {plan.need} 颗绑定基础灵蛋</button></>}
   {plan.granted>0&&<small>已领 {plan.granted} 颗绑定基础灵蛋 · 前往仓库孵化</small>}
  </div>
 </details>;
}
/** 灵蛋只放仓库（2026-12-13）：新蛋要仓库有空位（待安置的也算），服务器 roomFor 同样检查。 */
function storageFull(pets:PetsView){return (pets.storage?.length??0)+(pets.waiting?.length??0)>=petStorageLimit}
/** 背包里的灵宠和仓库里的灵蛋：选中、喂养、破境都在这里面找。 */
const allOf=(pets:PetsView)=>[...pets.items,...(pets.eggs??[])];
function bagFull(pets:PetsView){return pets.items.length>=petBagLimit}
function storageAction({pets,open}:StorageProps,x:StorageEntry,store:boolean){
 if(!bagFull(pets))return;
 // 灵蛋只放仓库：从仓库换回背包的只能是破壳的
 const other:StorageEntry[]=(store?(pets.storage??[]).filter(y=>y.stage!=='egg'):pets.items).filter(y=>!y.away);
 const key=store?'takeId':'storeId';
 const role=(y:StorageEntry)=>[pets.nest===y.id?'孵化中':'',pets.items.some(z=>z.id===y.id&&z.carried)?'携带中':'',pets.battle?.guards?.includes(y.id)?'守家':''].filter(Boolean).join(' · ');
 const note=(y:StorageEntry)=>[storageNote(y),role(y)].filter(Boolean).join(' · ');
 const choice=other.find(y=>!role(y))??other[0];
 if(!choice)return;
 const name='「'+storageName(x)+'」';
 const desc=store?'从仓库选一只，与背包里的'+name+'互换。':'从背包选一只，换回仓库里的'+name+'。';
 open('互换灵宠','petStorage',
  {[store?'storeId':'takeId']:x.id,[key]:choice.id},
  [{key,label:store?'从仓库取回':'从背包存入',type:'select',options:other.map(y=>[y.id,storageName(y)+' · '+note(y)]),
   optionView:id=>{const y=other.find(o=>o.id===id)!;return <PetOption kind={y.kind} stage={y.stage} name={storageName(y)} note={note(y)}/>}}],
  v=>({storeId:v.storeId,takeId:v.takeId}),
  desc+'入库会退出守家、停止携带或暂停孵化，保留已孵进度。');
}
function PetWarehouse(props:StorageProps&{pick:(id:string)=>void;picked?:string}){
 const {pets,busy,pick,picked}=props,stored=pets.storage??[],waiting=pets.waiting??[];
 const releaseLeft=pets.soulReleaseLeft??0;
 const release=(x:Stored)=>props.open('确认返魂','petSoulRelease',{petId:x.id,confirm:false},[
  {key:'confirm',type:'checkbox',label:'我确认永久移除此灵宠，不可找回',invalid:value=>value!==true},
 ],v=>({petId:x.id,confirm:v.confirm}),`返魂「${storageName(x)}」后，它会永久离开仓库。按稀有度返还 ${petSoulCoins(x.kind)} 灵兽币，不返还道具或灵蛋。本周还可返魂 ${releaseLeft} 次；马德里时间周一 00:00 重置。`);
 return <section className="pet-warehouse" aria-label="灵宠仓库">
  <div className="pet-store-head"><b>灵宠仓库 <span>{stored.length}/{petStorageLimit}</span></b><small>背包 {pets.items.length}/{petBagLimit}</small></div>
  <details className="pet-store-notes"><summary>仓库与返魂说明</summary>
   <p className="pet-note">灵蛋都放在仓库，也在仓库里放进孵化巢孵；孵出来背包有空位就进背包。背包只放破壳的灵宠，最多 {petBagLimit} 只，有空位时按下方顺序自动补齐。仓库里的灵宠不出战、不守家，气血和重伤恢复暂停。</p>
   <p className="pet-note">本周可返魂 {releaseLeft}/3 次 · 永久移除 · 按稀有度返还灵兽币 · 马德里周一 00:00 重置</p>
  </details>
  {waiting.length>0&&<p className="pet-store-wait">待安置 {waiting.length} 只 · 腾出空位后自动放入<br/>{waiting.map(storageName).join('、')}</p>}
  {stored.length?<div className="pet-store-grid">{stored.map(x=>
   <div className={'pet-store-card'+(picked===x.id?' on':'')} key={x.id}>
    <PetOption kind={x.kind} stage={x.stage} name={storageName(x)} note={x.stage==='egg'&&pets.nest===x.id?`孵化中 · ${half(x.hatch)}/${petHatchGames}`:storageNote(x)}/>
    {x.health&&<small className="pet-store-hp">气血 {x.health.hp}/{x.health.max}{x.health.hp<x.health.max?' · 暂停恢复':''}</small>}
    {x.stage==='egg'?<button className={picked===x.id?'primary':'secondary'} type="button" aria-pressed={picked===x.id} onClick={()=>pick(x.id)}>{pets.nest===x.id?'看孵化':'孵化与详情'}</button>
     :<button className="secondary" type="button" disabled={busy||x.away||!bagFull(pets)||pets.items.every(p=>p.away)}
     onClick={()=>storageAction(props,x,false)}>{x.away?'暂时无法互换':'换入背包'}</button>}
    {x.stage!=='egg'&&(x.releaseBlock?<small>{x.releaseBlock}</small>:<button className="ghost" type="button" disabled={busy||!releaseLeft} onClick={()=>release(x)}>返魂</button>)}
   </div>)}</div>:<div className="pet-store-empty"><b>仓库空着</b><span>灵蛋和第 {petBagLimit+1} 只起的灵宠放在这里。</span></div>}
 </section>;
}
function RingStrip({pets,pet,battle,view,open,busy}:{pet:Pet|null;battle:BattleView|undefined;view:(id:string)=>void}&StorageProps){
 const [all,setAll]=useState(false);

 return <section className={'pet-strip'+(all?' all':'')} aria-label="灵宠背包">
  <div className="pet-strip-head"><b>灵宠背包 {pets.items.length}/{petBagLimit}</b><small>出战与守家</small>
   {pets.items.length>1&&<button type="button" className="pet-strip-more" aria-expanded={all} onClick={()=>setAll(x=>!x)}>{all?'收起':'展开全部'}</button>}</div>
  {pets.items.length>1&&<div className="pet-strip-list">{ringOrder(pets.items).map(p=>{
   const tags:[string,string][]=[];
   if(battle?.guards?.includes(p.id))tags.push(['守家',''])
   if(p.carried)tags.push(['携带中',''])
   if(p.inNest)tags.push(['孵化巢中','nest'])
   if(p.source==='support')tags.push(['绑定',''])
   if(p.away)tags.push(['被羁押','away']);else if(battle?.pets[p.id]?.wounded)tags.push(['重伤','away'])
   if(p.hidden&&pets.canHide)tags.push(['已隐藏','hid'])
   return <button type="button" key={p.id} className="pet-chip" aria-pressed={p.id===pet?.id} onClick={()=>view(p.id)}>
    <span className="pet-chip-art">{p.stage==='egg'?<span className="pet-dot" style={{background:eggColor[p.kind]}} aria-hidden="true"/>:<PetMark kind={p.kind} stage={p.stage} size="ring"/>}</span>
    <b>{title(p)}</b>
    <small>{p.stage==='egg'?(p.inNest?`孵化 ${half(p.hatch)}/${petHatchGames}`:p.hatch>0?`已孵 ${half(p.hatch)}/${petHatchGames}`:'还没开始孵'):`${petStageNames[p.stage]} · Lv.${p.level}`}</small>
    {tags.length>0&&<span className="pet-chip-tags">{tags.map(([t,c])=><em key={t} className={c}>{t}</em>)}</span>}
    {all&&p.stats&&<small className="pet-ring-stats" aria-label="属性">{label(p.kind)} · 陪伴进度 {p.games} · 攻击 {p.stats.atk} · 防御 {p.stats.def} · 气血 {p.stats.hp} · {petSpeedLabel(p)}</small>}
   </button>})}</div>}
  {pet&&pet.stage!=='egg'&&bagFull(pets)&&!!pets.storage?.some(y=>y.stage!=='egg')&&<div className="pet-store-row"><span>{title(pet)} · {pet.inNest?'孵化中':pet.carried?'携带中':storageNote(pet)}</span>
   <button className="secondary" type="button" disabled={busy||pet.away||pets.storage.filter(y=>y.stage!=='egg').every(y=>y.away)}
    onClick={()=>storageAction({pets,busy,open},pet,true)}>与仓库互换</button></div>}
 </section>;
}
function pickView(pets:PetsView,wanted:string|null){
 const items=allOf(pets);
 return items.find(p=>p.id===wanted)??items.find(p=>p.carried)??items.find(p=>p.inNest)??items.find(p=>p.stage!=='egg')??items[0]??null;
}

/** The 3D stage. It is told what to show, and reports care back to the app. */
function PetStage({pet,warmedToday,wounded=false,fruits=0,queue}:{pet:Pet|null;warmedToday:boolean;wounded?:boolean;fruits?:number;queue:ReturnType<typeof useQueue>}){
 const frame=useRef<HTMLIFrameElement>(null),[ready,setReady]=useState(false),[flat,setFlat]=useState(false);
 const state=useRef({pet,warmedToday,wounded,fruits});
 // Kept current after each render; effects below run after this one, so they send the latest state.
 useEffect(()=>{state.current={pet,warmedToday,wounded,fruits}});
 const send=useCallback(()=>{
  const p=state.current.pet,w=frame.current?.contentWindow;if(!w)return;
  w.postMessage({type:'lc:state',warmedToday:state.current.warmedToday,pet:p&&{id:p.id,kind:p.kind,stage:p.stage,name:p.name,hatch:p.hatch,inNest:p.inNest,canHatch:p.canHatch,wounded:state.current.wounded,away:!!p.away,fruits:state.current.fruits,trainingCapped:p.level>=petTrainingMaxLevel,trainingRoom:affinityRemaining(p.affinity,p.kind),fruitForHealing:p.fruitForHealing,care:{...p.care}}},location.origin);
 },[]);
 const saveCare=useEffectEvent((d:Record<string,unknown>)=>{
  if(typeof d.petId!=='string'||state.current.pet?.away)return;
  const counts=Object.fromEntries(['tap','stroke','fruit','catch'].map(k=>[k,Math.max(0,Math.min(100,Math.floor(Number(d[k])||0)))]).filter(([,n])=>n));
  if(Object.keys(counts).length)void queue('petCare',{petId:d.petId,...counts});
 });
 // 切换到图鉴前收好这只灵宠尚未结算的抚摸。预览舞台没有这个接口，也不接入 queue。
 useLayoutEffect(()=>{
  const el=frame.current;
  return ()=>{
   if(!el?.contentDocument)return;
   const w=el.contentWindow as (Window&{lcTakeCare?:()=>Record<string,unknown>|undefined})|null;
   const pending=w?.lcTakeCare?.();
   if(pending&&pending.petId===state.current.pet?.id)saveCare(pending);
  };
 },[]);
 useEffect(()=>{
  const listen=(e:MessageEvent)=>{
   if(e.origin!==location.origin||e.source!==frame.current?.contentWindow||!e.data||typeof e.data.type!=='string')return;
   const d=e.data as {type:string;petId?:string}&Record<string,unknown>;
   if(d.type==='lc:ready'){setReady(true);send()}
   else if(d.type==='lc:nowebgl')setFlat(true);
   else if(typeof d.petId!=='string')return;
   // a pet away in 羁押 takes no care until it is home
   else if(d.type==='lc:care')saveCare(d);
   else if(d.type==='lc:warm')void queue('petWarm',{petId:d.petId});
   else if(d.type==='lc:hatched')void queue('petHatch',{petId:d.petId});
  };
  addEventListener('message',listen);return()=>removeEventListener('message',listen);
 },[queue,send]);
 const key=pet?[pet.id,pet.stage,pet.hatch,pet.inNest,pet.canHatch,pet.name,pet.level,pet.affinity,!!pet.away,pet.fruitForHealing,fruits,warmedToday,wounded,JSON.stringify(pet.care)].join('|'):'none';
 useEffect(()=>{if(ready)send()},[ready,key,send]);
 // 破壳 is confirmed when the stage has played it (lc:hatched); a device without 3D cannot play it, so it confirms here
 const hatchAsked=useRef<string|null>(null);
 useEffect(()=>{if(flat&&pet&&pet.stage==='egg'&&pet.canHatch&&hatchAsked.current!==pet.id){hatchAsked.current=pet.id;void queue('petHatch',{petId:pet.id})}},[flat,pet,queue]);
 return <div className="pet-stage">
  <iframe ref={frame} src="/lingchong/stage.html" data-pet-kind={pet?.kind} title={pet?'和'+title(pet)+'互动':'孵化巢'} loading="lazy"/>
  {flat&&<p className="pet-flat">这台设备不支持 3D 显示，灵宠的孵化、成长和照顾都照常记录。</p>}
 </div>;
}

function Check({ok,children}:{ok:boolean;children:React.ReactNode}){return <li className={ok?'ok':''}>{ok?'✓ ':'○ '}{children}</li>}
type Info='skills'|'buffs'|'notes';
const infoNames:[Info,string][]=[['skills','技能'],['buffs','增益'],['notes','说明']];

/** Everything about one pet under the stage: 气血 and pills first, then growth, carrying and renaming; its moves, buffs
 * and the notes on care are folded behind 「技能」「增益」「说明」, one at a time. */
function PetPanel({pet,pets,open,run,busy,balance,skills}:{pet:Pet;pets:PetsView;run:PetRun;open:Props['open'];busy:boolean;balance:number;skills?:boolean}){
 const [info,setInfo]=useState<Info|null>(null);
 const nestBusy=!!pets.nest&&pets.nest!==pet.id;
 const rename=()=>open('给灵宠起名','petRename',{petId:pet.id,name:pet.name},[{key:'name',label:`名字（最多 ${petNameMax} 个字）`}],v=>({petId:v.petId,name:String(v.name??'').trim()}),'球友光顾你的灵宠园时能看到名字。');
 const carry=()=>open('携带灵宠','petCarry',{petId:pet.id},[],v=>({petId:v.petId}),`改为携带「${title(pet)}」。从现在起每携带满一天，它的陪伴进度加 ${petCarryDayGames}；换下来的那只先停着，已有的进度保留。携带随时可以换。`);
 const ascend=()=>open('服下化形丹','petAscend',{petId:pet.id},[],v=>({petId:v.petId}),`让「${title(pet)}」服下 1 颗化形丹，化形后是它的最终形态，不能变回。储物戒里有 ${pets.pills} 颗。`);
 const inNest=nestBusy?allOf(pets).find(x=>x.id===pets.nest):undefined;
 const nest=()=>inNest?open('换蛋','petNest',{petId:pet.id},[],v=>({petId:v.petId}),`把${title(inNest)}从孵化巢放回仓库，换${title(pet)}进去。拿出来的蛋保留已有的 ${Math.round(inNest.hatch*10)/10} 点孵化进度，以后放回去接着算。蛋在孵化巢里每满一天加 ${petNestDayGames}，满 ${petHatchGames} 破壳。`)
  :open('放入孵化巢','petNest',{petId:pet.id},[],v=>({petId:v.petId}),`把${title(pet)}放进孵化巢。蛋在孵化巢里每满一天，孵化进度加 ${petNestDayGames}，满 ${petHatchGames} 破壳。`);
 // 移出孵化巢 (宗主 2026-12-12): the only egg can be taken back out too, so it can be fed or sold like any other
 const nestOut=()=>open('移出孵化巢','petNestOut',{petId:pet.id},[],v=>({petId:v.petId}),`把${title(pet)}从孵化巢放回仓库。已有的 ${Math.round(pet.hatch*10)/10} 点孵化进度保留，以后放回去接着算。`+(pet.source==='support'?'绑定灵蛋不能出售或当材料。':'拿出来后可以喂给同属性的灵宠。'));
 if(pet.stage==='egg'){
  const pct=Math.round(pet.hatch/petHatchGames*100),quicken=pets.quicken;
  const held=quicken?.held??0;
  const useHeld=()=>quicken&&open(`烧${quicken.name}`,'petQuicken',{petId:pet.id,useHeld:true},[],v=>({petId:v.petId,useHeld:true}),
   `用一把宗门赏赐的${quicken.name}（还有 ${held} 把），不花灵兽币，${title(pet)}不用再等孵化进度，马上破壳。`);
  const hurry=()=>quicken&&open(`烧${quicken.name}`,'petQuicken',{petId:pet.id,expectedPrice:quicken.price},[],v=>({petId:v.petId,expectedPrice:v.expectedPrice}),
   `花 ${count(quicken.price)} 灵兽币在孵化巢下烧一把${quicken.name}，${title(pet)}不用再等孵化进度，马上破壳。囊中现有 ${count(balance)} 灵兽币。`);
  return <div className="pet-panel">
   <div className="pet-hatch"><div><b>孵化进度</b><span>{half(pet.hatch)}/{petHatchGames} · {pct}%</span></div><div className="pet-bar"><i style={{width:pct+'%'}}/></div></div>
   <p className="pet-note">{pet.inNest?`放在孵化巢里，每满一天孵化进度加 ${petNestDayGames}，满 ${petHatchGames} 破壳；打球不再影响孵蛋。`:(pet.hatch>0?`在仓库里等着，已有 ${Math.round(pet.hatch*10)/10} 点孵化进度，放回孵化巢接着算。`:'还没放进孵化巢。')}每天第一次在上面长按把蛋捂热，再加 {petWarmGain}{pets.warmedToday?'，今天已经捂过了':''}。</p>
   {!pet.inNest&&<button type="button" className="primary" disabled={busy} onClick={nest}>{nestBusy?'换进孵化巢':'放入孵化巢'}</button>}
   {/* 催灵火 (lib/domain/pets.ts petQuicken): the egg in the nest hatches at once; the stage then plays the hatching */}
   {pet.inNest&&!pet.canHatch&&held>0&&<button type="button" className="primary" disabled={busy} onClick={useHeld}>{`烧${quicken!.name}（宗门赏赐，还有 ${held} 把），马上破壳`}</button>}
   {!pet.inNest&&held>0&&<p className="pet-note">你有 {held} 把宗门赏赐的{quicken!.name}，放进孵化巢后可以烧，蛋马上破壳。</p>}
   {pet.inNest&&!pet.canHatch&&held<1&&quicken&&<button type="button" className="secondary" disabled={busy||balance<quicken.price} onClick={hurry}>{balance<quicken.price?`${quicken.name} · 灵兽币不够`:`烧${quicken.name} · ${count(quicken.price)} 灵兽币，马上破壳`}</button>}
   <div className="pet-actions">{pet.inNest&&<button type="button" className="ghost" disabled={busy} onClick={nestOut}>移出孵化巢</button>}<HideButton pet={pet} pets={pets} open={open} busy={busy}/><EggSellButton pet={pet} open={open} busy={busy}/></div>
  </div>;
 }
 const stage=pet.stage as Exclude<PetStage,'egg'>;
 // 灵果、蟠桃、喂灵蛋 as icons, in the row with 回春丹 and 还魂丹 (app/pet-battle.tsx PetVitals)
 const feed=<><FeedTiles pet={pet} pets={pets} open={open} busy={busy}/><FeedButton pet={pet} pets={pets} open={open} busy={busy}/></>;
 return <div className="pet-panel">
  <PetVitals pet={pet} battle={pets.battle} run={run} balance={balance} open={open} busy={busy} feed={feed}/>
  {!pets.battle?.pets[pet.id]&&<div className="pet-tray" role="group" aria-label="喂养">{feed}</div>}
  <PetStats pet={pet}/>
  <SpeedHelp pet={pet}/>
  <PetNature pet={pet} pets={pets} open={open} busy={busy} balance={balance}/>
  {stage==='baby'&&<div className="pet-next"><p><b>下一步：长成成年</b><small>两项都满足就自动长大</small></p><ul className="pet-checks">
   <Check ok={pet.games>=petGrowth.adult.games}>陪伴进度满 {petGrowth.adult.games}，携带它每满一天加 {petCarryDayGames}（{Math.min(pet.games,petGrowth.adult.games)}/{petGrowth.adult.games}）</Check>
   <Check ok={pet.level>=petGrowth.adult.level}>亲密到 Lv.{petGrowth.adult.level}（现在 Lv.{pet.level}）</Check></ul>
   <div className="pet-tray"><BreakButton pet={pet} pets={pets} open={open} busy={busy} balance={balance}/></div></div>}
  {stage==='adult'&&<div className="pet-next"><p><b>下一步：化形</b></p><ul className="pet-checks">
   <Check ok={pet.games>=petGrowth.ascend.games}>陪伴进度满 {petGrowth.ascend.games}，携带它每满一天加 {petCarryDayGames}（{Math.min(pet.games,petGrowth.ascend.games)}/{petGrowth.ascend.games}）</Check>
   <Check ok={pet.level>=petGrowth.ascend.level}>亲密到 Lv.{petGrowth.ascend.level}（现在 Lv.{pet.level}）</Check>
   <Check ok={pets.pills>0}>储物戒里有化形丹（{pets.pills} 颗）</Check></ul>
   <div className="pet-tray"><ItemTile kind="ascend" name="化形丹" sub={!pets.pills?'没有':pet.canAscend?'服下':`存 ${pets.pills}`} label="服下化形丹" ready={pet.canAscend&&pets.pills>0} disabled={busy||!pet.canAscend||!pets.pills} onClick={ascend}/>
    <BreakButton pet={pet} pets={pets} open={open} busy={busy} balance={balance}/></div></div>}
  {stage==='ascend'&&<p className="pet-final"><b>已经化形</b>，这是它的最终形态。</p>}
  <div className="pet-carry">
   <p className="pet-note">{pet.away?'它被羁押在别人座下，回来之前不能携带，照顾它也不加亲密度。':pet.carried?`携带中：每满一天，它的陪伴进度加 ${petCarryDayGames}。打球不再影响灵宠。`:'现在没有携带它，陪伴进度先停着，已有的保留。'}</p>
   <div className="pet-actions">
    {!pet.carried&&<button type="button" className="secondary" disabled={busy||pet.away} onClick={carry}>{pet.away?'被羁押中':'携带它'}</button>}
    <button type="button" className="ghost" disabled={busy} onClick={rename}>改名字</button>
    <HideButton pet={pet} pets={pets} open={open} busy={busy}/>
   </div>
  </div>
  <div className="pet-info" role="group" aria-label="技能、增益和说明">{infoNames.map(([k,name])=><button type="button" key={k} aria-expanded={info===k} onClick={()=>setInfo(x=>x===k?null:k)}>{name}</button>)}</div>
  {(skills||info==='skills')&&<PetSkillPanel pet={pet} learning={pets.battle?.learning} open={open} busy={busy} balance={balance}/>}
  {info==='buffs'&&<PetBuffs kind={pet.kind}/>}
  {info==='notes'&&<div className="pet-notes">
   <p className="pet-note pet-cap-note">{petTrainingCapMessage}{pet.level>petTrainingMaxLevel?'；现有等级保留':''}。</p>
   {pets.battle&&<p className="pet-note">气血不用管也会慢慢恢复，从空到满约 {pets.battle.limits.fullMinutes} 分钟；喂灵果回 {Math.round(battleRecovery.fruit*100)}%，回春丹回 {Math.round(battleRecovery.heal*100)}%，还魂丹回满并解除重伤。</p>}
   {!pet.away&&<p className="pet-note">点它、戳肚子、长按抚摸、喂灵果、抛羽毛球都会加亲密度，每天有上限。达到培养上限后，灵果仍可回血。单只互动时，长按舞台空白处可打开灵果、羽毛球和音效开关。</p>}
  </div>}
 </div>;
}

/** What carrying this pet used to give in 打球 (lib/domain/pet-buffs.ts); ended at petPlayCutoff. */
function PetBuffs({kind}:{kind:string}){
 const talent=petTalents[kind as keyof typeof petTalents];if(!talent)return null;
 return <section className="pet-buffs" aria-label="增益">
  <h3>增益 <small>2026-12-18 起停用</small></h3>
  <ul>
   <li>从 2026-12-18 起，打球和灵宠分开：之后开始的活动里，携带灵宠不再多得陪伴羽币，天赋「{talent.name}」不再生效，和搭档一起赢球也不再有灵宠的道缘加成。</li>
   <li>12-18 以前已经到手的羽币、积分和道缘都保留，不会扣回。</li>
  </ul>
 </section>;
}

type Tab='pet'|'storage'|'battle'|'cup'|'shop'|'book';
/** 竖屏手机一屏布局（app/pet-compact.css）：灵宠面板一次看一组，商店一次看一类；其他排版里这两排按钮不显示，内容照旧全部列出。 */
type Part='care'|'stats'|'nature'|'skills'|'grow'|'more';
const partNames:[Part,string][]=[['care','照顾'],['stats','属性'],['nature','性格'],['skills','技能'],['grow','成长'],['more','更多']];
type ShopCat='egg'|'feed'|'pill';
const shopCats:[ShopCat,string][]=[['egg','灵蛋'],['feed','喂养'],['pill','丹药']];
const tabIcons={pet:Backpack,storage:Warehouse,cup:Trophy,shop:Store} as const;
/** The 灵宠园 page: the stage and the pet in view on top; under it one tab at a time — the bag, storage, 斗法 and
 * the shop — so the things used every day fit on one phone screen. 斗法 opens by itself when there is news. */
export function PetHome({data,open,run,busy=false,onTreasure,shopManagement}:Props){
 const pets=data.treasureShop.pets,queue=useQueue(run),[viewId,setViewId]=useState<string|null>(null);
 const pet=pickView(pets,viewId),grown=useRef(new Set<string>());
 // battles fought against this member while away, or a pet of theirs away in 羁押: 斗法 is the tab shown first
 // a duel under way (back after a reload while in its room) shows 斗法 first too
 // asked for from elsewhere (the 首领战 banner and its intro, lib/client/pet-tab.ts): 斗法
 const [tab,setTab]=useState<Tab>(()=>{const asked=takePetTab();return asked==='cup'?'cup':asked==='battle'||battleNews(pets.battle)||pets.battle?.duel?.current||pets.battle?.manual?'battle':'pet'});
 const [hubActor,setHubActor]=useState<string|null>(null),hubButton=useRef<HTMLButtonElement>(null),returnToHubButton=useRef(false);
 const unclaimedTrial=pets.weeklyTrial?.cleared&&!pets.weeklyTrial.claimed;
 const hubOpen=hubActor!==null&&hubActor===(data.me?.id??'');
 useEffect(()=>onPetTab(t=>{setHubActor(null);setTab(t)}),[]);
 useEffect(()=>{
  if(!hubOpen&&returnToHubButton.current){returnToHubButton.current=false;hubButton.current?.focus()}
 },[hubOpen]);
 useEffect(()=>{
  if(pet?.canGrow&&!grown.current.has(pet.id)){grown.current.add(pet.id);void queue('petGrow',{petId:pet.id})}
 },[pet?.id,pet?.canGrow,queue]);
 const claim=()=>void queue('petClaim',{}).then(()=>{setViewId(null);setTab('storage')});
 const view=(id:string)=>{setViewId(id);setTab('pet')};
 const lv=pet&&pet.stage!=='egg'?(pet.level>=petTrainingMaxLevel?100:levelProgress(pet.affinity,pet.kind)*100):0;
 const battle=pets.battle,away=Object.keys(battle?.capture?.away??{}).length;
 // 全家福: every pet at home on one platform; tapping one shows it below, 「单只互动」 to feed and play with it
 const home=atHome(pets.items).map(p=>({...p,wounded:!!battle?.pets[p.id]?.wounded})),[mode,setMode]=useStageMode('home',home.length);
 const tabs:[Tab,string,React.ReactNode][]=[['pet','背包',null],['storage','仓库',(pets.storage?.length??0)>0?<small key="stored">{pets.storage.length}</small>:null],
  ...(battle?[['battle','斗法',battle.unseen>0?<em className="pet-tab-news" aria-label={`${battle.unseen} 条新战报`}>{battle.unseen}</em>:away?<em className="pet-tab-news" aria-label="有灵宠被羁押">!</em>:null] as [Tab,string,React.ReactNode]]:[]),
  // 灵宠大赛（2026-12-15）：有一届在办、办过，或者是宗主（要从这里开一届）才有这一页
  ...(battle?.cup&&(battle.cup.cup||battle.cup.hall.length||data.me?.isOwner)?[['cup','大赛',battle.cup.cup&&battle.cup.cup.phase!=='done'&&battle.cup.cup.phase!=='stopped'?<em className="pet-tab-news" aria-label="灵宠大赛进行中">赛</em>:null] as [Tab,string,React.ReactNode]]:[]),
  ['shop','商店',null],['book','图鉴',null]];
 const shown=tabs.some(([k])=>k===tab)?tab:'pet';
 const {mode:screenMode,wide,canExpand,button:screenButton,body,toggle:toggleLandscape,expand}=usePetLandscape(shown);
 const [askedPart,setPart]=useState<Part>('care'),[cat,setCat]=useState<ShopCat>('egg'),[notices,setNotices]=useState(false);
 const partOn=shown==='pet'&&!!pet&&pet.stage!=='egg',scroll=useRef<HTMLDivElement>(null);
 // 没有性格的灵宠没有「性格」这一组
 const parts=partNames.filter(([k])=>k!=='nature'||!!(pet?.nature&&pets.natureItem)),part=parts.some(([k])=>k===askedPart)?askedPart:'care';
 // 换页、换组时内容区回到顶上；其他排版里这一层不滚动，赋值没有效果
 useLayoutEffect(()=>{if(scroll.current)scroll.current.scrollTop=0},[shown,part,cat,hubOpen]);
 const dungeon=<button type="button" className="secondary pet-dungeon-entry" ref={hubButton} aria-haspopup="dialog"
  aria-describedby={unclaimedTrial?'pet-hub-reward':undefined} onClick={()=>setHubActor(data.me?.id??'')}>{!wide&&<Mountain aria-hidden="true" size={23}/>}副本</button>;
 const [guide,setGuide]=useState(false),[Guide,setGuideView]=useState<ComponentType|null>(null),[guideError,setGuideError]=useState(false);
 // 灵兽世界 (docs/PET_WORLD.md)：横屏的全屏一层，点了入口才载入
 const [world,setWorld]=useState(false),[World,setWorldView]=useState<WorldView|null>(null),[worldError,setWorldError]=useState(false);
 // 从世界里走进房子（藏书阁进图鉴、宝阁、仓库…）以后，按手机的返回回到世界，不会一路退到约场
 const [backToWorld,setBackToWorld]=useState(false);
 const openWorld=()=>{
  setWorld(true);setWorldError(false);setBackToWorld(false);
  if(!World)void import('./pet-world').then(({default:View})=>setWorldView(()=>View),()=>{setWorld(false);setWorldError(true)});
 };
 const leaveWorld=(to?:WorldGo)=>{
  setWorld(false);if(!to)return;
  // 走进房子以后记一笔「回灵兽世界」：手机返回和页面上的按钮都能回去。世界里的宝阁就是灵宠园的商店（卖灵蛋和丹药）
  setHubActor(null);setBackToWorld(true);
  if(to==='treasure')setTab('shop');else if(to==='raid'){setTab('battle');showRaid()}else setTab(to);
 };
 // 世界开着时按返回只关世界、留在灵宠园；走进房子以后按返回重新进世界
 useDialogHistory(world,open=>{if(!open)leaveWorld()});
 useDialogHistory(backToWorld,open=>{if(!open)openWorld()});
 const guideEntry=useRef<HTMLButtonElement>(null),guideTitle=useRef<HTMLHeadingElement>(null),entryFocus=useRef(false);
 const loadGuide=()=>{
  setGuideError(false);
  void import('./pet-guide').then(({default:Reader})=>setGuideView(()=>Reader),()=>setGuideError(true));
 };
 const openGuide=()=>{setGuide(true);if(!Guide)loadGuide()};
 const closeGuide=()=>{entryFocus.current=true;setGuide(false)};
 useEffect(()=>{
  if(guide)guideTitle.current?.focus();
  else if(entryFocus.current){entryFocus.current=false;guideEntry.current?.focus()}
 },[guide]);
 return <>
 {guide&&<section className="pet-guide-panel" aria-labelledby="pet-guide-title">
   <div className="pet-guide-title"><h2 id="pet-guide-title" tabIndex={-1} ref={guideTitle}>灵宠新手教程</h2>
    <button type="button" className="secondary" onClick={closeGuide}>返回灵宠园</button></div>
   {Guide?<Guide/>:guideError?<div role="alert"><p>教程暂时没载入，请稍后重试。</p><button type="button" className="secondary" onClick={loadGuide}>重新加载教程</button></div>:<p role="status">正在加载教程…</p>}
  </section>}
 {unclaimedTrial&&<span hidden id="pet-hub-reward">每周山海试炼有待领取的奖励</span>}
 <div className="pet-home" hidden={guide} data-tab={hubOpen?'hub':shown}>
  <div className="pet-guide-entry">
   {wide&&<select className="pet-section-picker" aria-label="切换灵宠页面" value={shown} onChange={e=>e.target.value==='treasure'?onTreasure?.():e.target.value==='world'?openWorld():setTab(e.target.value as Tab)}>
    {tabs.map(([k,name])=><option key={k} value={k}>{name}{k==='storage'&&pets.storage?.length?' · '+pets.storage.length:
     k==='battle'&&battle?.unseen?' · '+battle.unseen+' 条新战报':k==='battle'&&away?' · 有灵宠被羁押':''}</option>)}
    {onTreasure&&<option value="treasure">宝阁</option>}
    <option value="world">进入灵兽世界</option>
   </select>}
   {wide?dungeon:<span className="pet-home-coins" title="囊中灵兽币"><Coins size={16} aria-hidden="true"/>{count(data.treasureShop.petBalance)} 灵兽币</span>}
   <button type="button" className="secondary" ref={guideEntry} onClick={openGuide} aria-label="灵宠新手教程">{wide?'教程':'灵宠新手教程'}</button>
   {wide&&canExpand&&<button type="button" className="secondary" onClick={expand}>全屏</button>}
   <button type="button" className="secondary pet-landscape-toggle" ref={screenButton} onClick={toggleLandscape}>
    {wide?'退出横屏':screenMode==='rotate'?'取消横屏':'横屏模式'}
   </button>
   {screenMode==='rotate'&&<p role="status" className="pet-note">请把手机横过来。若画面没转，请开启系统自动旋转。</p>}
  </div>
  {!wide&&<button type="button" className="pet-world-entry" onClick={openWorld} disabled={world&&!World}><Trees size={18} aria-hidden="true"/><b>进入灵兽世界</b>
   <small>{worldError?'没载入，点一下重试':world&&!World?'正在载入…':'种灵田 · 炼丹 · 探索山谷'}</small></button>}
  {backToWorld&&!world&&<button type="button" className="pet-back-world" onClick={openWorld}><Trees size={18} aria-hidden="true"/>回灵兽世界</button>}
  {world&&World&&<World key={data.me?.id} actor={data.me?.id} onExit={()=>leaveWorld()} onGo={leaveWorld}/>}
  {!(world&&World)&&!hubOpen&&shown!=='book'&&<div className="pet-top">
   <div className="pet-head">
    <h2>{pet?title(pet):'孵化巢空着'}{pet&&<span className="pet-seal">{petStageNames[pet.stage]}</span>}</h2>
    {pet&&pet.stage!=='egg'&&<div className="pet-level"><p><b>亲密 Lv.{pet.level}</b><small>{pet.level>=petTrainingMaxLevel?'（已达培养上限）':pet.nextAffinity?` · ${count(pet.affinity)}/${count(pet.nextAffinity)} 点`:''}</small></p><div className="pet-bar"><i style={{width:lv+'%'}}/></div><small className="pet-cap">{petTrainingCapMessage}{pet.level>petTrainingMaxLevel?'；现有等级保留':''}。</small>{pet.levelRestored&&pet.level===20&&<small>旧版满级已保留，新增亲密可继续升级。</small>}</div>}
   </div>
   <StageModeSwitch mode={mode} set={setMode} count={home.length}/>
   {/* 全家福 cannot play 破壳 (only the single stage confirms it): an egg ready to hatch gets the single stage */}
   {mode==='all'&&!(pet?.stage==='egg'&&pet.canHatch)?<FamilyStage pets={home} focus={pet?.id} onPick={view} title={'全家福：'+home.length+' 只灵宠'}/>
    :<PetStage pet={pet} warmedToday={pets.warmedToday} wounded={!!(pet&&battle?.pets[pet.id]?.wounded)} fruits={pets.fruit?.held??0} queue={queue}/>}
  </div>}
  <div className="pet-body" ref={body}>
   <div className={'pet-notices'+(notices?' open':'')}><div className="pet-notices-list">
   {pets.canClaim&&<div className="pet-card pet-claim"><span className="pet-dot gold" aria-hidden="true"/><div><b>领取灵蛋 <em>免费</em></b><small>每人一颗，从{drawNames}里随机。{storageFull(pets)?'仓库满了，请先腾出一格。':'灵蛋放进仓库，孵化巢空着就直接开始孵。'}</small></div><button type="button" className="primary" disabled={busy||storageFull(pets)} onClick={claim}>{storageFull(pets)?'仓库已满':'领取'}</button></div>}
   {/* 打球与灵宠分开（2026-12-18 宗主）：第一次进灵宠园时说明新规则，点「知道了」后不再显示 */}
   <PetPlayNotice/>
   {/* 凶水 · 九婴的通知只在灵宠园（2026-12-15 宗主）：开打、打完凶水灵蛋上架，可关闭 */}
   <XiongshuiNotice pets={pets} onRaid={()=>{setHubActor(null);setTab('battle');showRaid()}} onShop={()=>{setHubActor(null);setTab('shop')}}/>
   {/* 异兽灵蛋降临（2026-12-15 宗主）：宝阁上了异兽灵蛋，可关闭 */}
   <BeastEggNotice pets={pets} onShop={()=>{setHubActor(null);setTab('shop')}}/>
   {/* 灵宠大赛的公告（2026-12-15）：报名时间和自己的状态，点进去是大赛页 */}
   {shown!=='cup'&&<CupNotice data={data} onOpen={()=>{setHubActor(null);setTab('cup')}}/>}
   </div>
    <button type="button" className="pet-notices-more" aria-expanded={notices} onClick={()=>setNotices(x=>!x)}>{notices?'收起通知':'通知详情'}<ChevronDown size={14} aria-hidden="true"/></button>
   </div>
   {!wide&&<div className="pet-nav" style={{'--pet-tabs':tabs.length,'--pet-dest':onTreasure?2:1} as CSSProperties}>
    <div className="pet-tabs pet-portals" role="tablist" aria-label="灵宠园">
     {tabs.map(([k,name,extra])=><button type="button" role="tab" data-pet-tab={k} key={k} aria-selected={shown===k} onClick={()=>setTab(k)}>
      {k==='book'?<BookOpen size={23} aria-hidden="true"/>:k==='battle'?<Swords size={23} aria-hidden="true"/>:<TabIcon tab={k}/>}{name}{extra}
     </button>)}
    </div>
    <div className="pet-destinations">
     {dungeon}
     {onTreasure&&<button type="button" className="pet-treasury" onClick={onTreasure}><ShoppingBag aria-hidden="true" size={23}/>宝阁</button>}
    </div>
   </div>}
   <div className="pet-scroll" ref={scroll}>
   <div className="pet-pane" role={wide?'region':'tabpanel'} aria-label={tabs.find(([k])=>k===shown)?.[1]} data-part={partOn?part:undefined}>
    {shown==='pet'&&<PetSupport pets={pets} open={open} busy={busy}/>}
    {shown==='pet'&&<RingStrip pets={pets} pet={pet} battle={battle} view={view} open={open} busy={busy}/>}
    {partOn&&<div className="pet-mode pb-parts pet-parts" role="group" aria-label="灵宠面板">{parts.map(([k,name])=>
     <button type="button" key={k} aria-pressed={part===k} onClick={()=>setPart(k)}>{name}{k==='more'&&!!pets.support?.need&&<em className="pet-tab-news" aria-label="有灵蛋可领">!</em>}</button>)}</div>}
    {shown==='storage'&&<PetWarehouse pets={pets} open={open} busy={busy} pick={setViewId} picked={pet?.stage==='egg'?pet.id:undefined}/>}
    {(shown==='pet'||shown==='storage'&&pet?.stage==='egg')&&pet?.source==='support'&&<p className="pet-note pet-bound">绑定{pet.stage==='egg'?'灵蛋':'灵宠'} · 可孵化、培养和出战，不能出售、喂掉或当破境材料。</p>}
    {/* 在仓库孵化（2026-12-13）：选中的灵蛋在仓库里放进孵化巢、烧灵火、卖掉 */}
    {shown==='storage'&&pet?.stage==='egg'&&<PetPanel pet={pet} pets={pets} open={open} run={run} busy={busy} balance={data.treasureShop.petBalance}/>}
    {shown==='pet'&&(pet?<PetPanel pet={pet} pets={pets} open={open} run={run} busy={busy} balance={data.treasureShop.petBalance} skills={partOn&&part==='skills'}/>:<p className="pet-note">背包空着。{pets.canClaim?'先领取上面的免费灵蛋，':''}也可以在「商店」买一颗灵蛋。</p>)}
    {shown==='pet'&&allOf(pets).length>0&&<section className="pet-ring" aria-label="桌宠"><DeskPetSwitch items={allOf(pets)}/></section>}
    {/* kept mounted on the other tabs too: a battle this member just started replays by itself when its record arrives */}
    <PetBattleSection data={data} open={open} run={run} busy={busy} viewId={pet?.id} active={shown==='battle'} hub={hubOpen?{
     exit:()=>{returnToHubButton.current=true;setHubActor(null)},
     raid:()=>{setHubActor(null);setTab('battle')},
    }:undefined}/>
    {shown==='cup'&&<PetCupSection data={data} open={open} run={run} busy={busy}/>}
    {shown==='shop'&&<section className="pet-shop" aria-label="商店" data-cat={cat}><p className="pet-note pet-purse">囊中 <b>{count(data.treasureShop.petBalance)}</b> 灵兽币 · 买下前都会先确认</p>
     <div className="pet-mode pb-parts pet-shop-cats" role="group" aria-label="商店分类">{shopCats.map(([k,name])=>
      <button type="button" key={k} aria-pressed={cat===k} onClick={()=>setCat(k)}>{name}</button>)}</div>
     <div className="pet-shop-group" data-cat="egg">
     <h3 className="pet-shop-h">灵蛋</h3>
     <PetEggCard data={data} open={open} busy={busy}/>
     </div>
     <div className="pet-shop-group" data-cat="feed">
     <h3 className="pet-shop-h">喂养</h3>
     <FruitCard data={data} open={open} busy={busy}/>
     <PeachCard data={data} open={open} busy={busy}/>
     </div>
     <div className="pet-shop-group" data-cat="pill">
     <h3 className="pet-shop-h">丹药</h3>
     <PotionCards data={data} open={open} busy={busy}/>
     <BuffCards data={data} open={open} busy={busy}/>
     <WisdomCard data={data} open={open} busy={busy}/>
     <PillCard data={data} open={open} busy={busy}/>
     </div></section>}
    {!hubOpen&&shown==='book'&&<PetBook data={data}/>}
   </div>
   {battle?.learning&&<div className="nf-again-row"><TourButton wisdom={battle.learning.wisdom} fields={battle.fields} bots={battle.bots?.rewards}/></div>}
   <PetOwnerTools data={data} open={open} busy={busy} shopManagement={shopManagement}/>
   </div>
  </div>
 </div></>;
}
/** 底栏里背包、仓库、大赛、商店的图标：只在竖屏手机一屏布局里显示。 */
function TabIcon({tab}:{tab:Tab}){
 const Icon=tabIcons[tab as keyof typeof tabIcons];
 return Icon?<Icon className="pet-tab-ico" size={20} aria-hidden="true"/>:null;
}

/** 攻击、防御、气血上限 now (lib/domain/pet-battle-rules.ts petStats), and what the next stage adds: each 亲密 Lv and each
 * stage raises all three. */
function PetStats({pet}:{pet:Pet}){
 if(!pet.stats)return null;const s=pet.stats,n=pet.nextStats;
 const rows:[string,number,number|undefined][]=[['攻击',s.atk,n?.atk],['防御',s.def,n?.def],['气血',s.hp,n?.hp]];
 return <div className="pet-stats" aria-label="属性">{rows.map(([name,v,next])=><span key={name}><i>{name} </i><b>{v}</b>{next!==undefined&&next>v&&<em>破境 +{next-v}</em>}</span>)}
  <small>亲密每升一级三项都 +2%（到 Lv.100），长成成年、化形再大涨。</small></div>;
}

/** 性格 (lib/domain/pet-natures.ts): what it adds or takes away in 斗法 and 约战, and 洗心丹 to draw another one at once. */
function PetNature({pet,pets,open,busy,balance}:{pet:Pet;pets:PetsView;open:Props['open'];busy:boolean;balance:number}){
 const id=pet.nature,item=pets.natureItem;if(!id||!item)return null;
 const n=petNatures[id],odds=natureIds.filter(x=>x!==id).map(x=>`${petNatures[x].name}（${natureTierNames[petNatures[x].tier]}）${Math.round(natureOdds(x)/(1-natureOdds(id))*100)}%：${natureEffect(x)}`).join('；');
 const draw=()=>open(`服下${item.name}`,'petNature',{petId:pet.id,expectedPrice:item.price},[],v=>({petId:v.petId,expectedPrice:v.expectedPrice}),
  `花 ${count(item.price)} 灵兽币让「${title(pet)}」服下${item.name}，马上随机换一个性格，不会和现在的「${n.name}」一样。换了就是新的，不能换回，想要别的就再服一颗。几率：${odds}。`);
 const short=balance<item.price;
 return <div className={'pet-nature '+n.tier}><p><b>性格 · {n.name}</b><em>{natureTierNames[n.tier]}</em><small>斗法和约战里{natureEffect(id)}</small></p>
  <ItemTile kind="nature" name={item.name} sub={pet.away?'被羁押':short?'灵兽币不够':`${count(item.price)} 灵兽币`} label={pet.away?'被羁押，回来再换':short?`灵兽币不够（${item.name} ${count(item.price)}）`:`${item.name} · 换性格 · ${count(item.price)} 灵兽币`} disabled={busy||!!pet.away||short} onClick={draw}/>
  <details className="pet-nature-preview"><summary>性格一览 · 每个性格的几率</summary><NatureTable current={id}/></details></div>;
}

// 仍只在点开图鉴时取分包。到达后直接显示，不让列表再等一轮挂起占位；只缓存组件，不缓存球友数据。
type BookForms=typeof import('./pet-book-forms').default;
let loadedBook:BookForms|undefined;
/** 灵宠图鉴（2026-12-10 起按宗主要求）：列灵蛋和宝可梦灵蛋里抽得到的灵宠，以及首领战奖励的昆仑四灵（2026-12-11），每种的三个形态、五行、怎么得到、斗法加成，以及自己有几只。 */
export function PetBook({data}:{data:ClubData}){
 const [PetBookForms,setForms]=useState(()=>loadedBook),[failure,setFailure]=useState<{error:unknown}>();
 useEffect(()=>{
  if(PetBookForms)return;
  let current=true;
  void import('./pet-book-forms').then(({default:View})=>{
   loadedBook=View;
   if(current)setForms(()=>View);
  },error=>{if(current)setFailure({error})});
  return ()=>{current=false};
 },[PetBookForms]);
 // 保留宿主对更新后旧分包失效的刷新恢复。
 if(failure)throw failure.error;
 const pets=data.treasureShop.pets,pct=(c:number)=>`${Math.round(c*1000)/10}%`;
 const odds=new Map<string,string>([...pets.eggOdds.map(o=>[o.kind,`灵蛋 ${pct(o.chance)}`] as [string,string]),...petRaidKinds.map(kind=>{const o=pets.kunlunEgg?.odds.find(x=>x.kind===kind);return [kind,'首领战奖励'+(o?` · 昆仑灵蛋 ${pct(o.chance)}`:'')] as [string,string]})]);
 // 凶水灵蛋上架以后，凶水八宠也进收藏图鉴，写明概率
 for(const o of pets.xiongshuiEgg?.odds??[])odds.set(o.kind,`首领战奖励 · 凶水灵蛋 ${pct(o.chance)}`);
 for(const o of pets.beastEgg?.odds??[])odds.set(o.kind,`异兽灵蛋 ${pct(o.chance)}`);
 for(const o of pets.zodiacEgg?.odds??[])odds.set(o.kind,`生肖灵蛋 ${pct(o.chance)}`);
 for(const o of pets.shanhaiEgg?.odds??[]){const old=odds.get(o.kind);odds.set(o.kind,[old,`山海灵蛋 ${pct(o.chance)}`].filter(Boolean).join(' · '))}
 // 圣诞四宠（2026-12-19）只在霜鹿小铺用雪晶换
 for(const kind of xmasPetKinds)odds.set(kind,'圣诞首领战 · 霜鹿小铺雪晶兑换');
 const how=(kind:string,pool:string)=>isLegacySpiritEgg(kind)?legacySpiritEggName+' · 已停止发放':[pool==='draw'?'免费领取':'',odds.get(kind)??'',pool==='gift'&&!isRaidPet(kind)&&!isXiongshuiPet(kind)&&!isXmasPet(kind)?'宗主赠予':''].filter(Boolean).join(' · ');
 const collection=[...pets.items,...(pets.storage??[]),...(pets.waiting??[])];
 const listed=petCatalog.filter(c=>odds.has(c.id)||isLegacySpiritEgg(c.id)),owned=new Set(collection.map(x=>x.kind).filter(k=>odds.has(k)||isLegacySpiritEgg(k)));
 return <section className="pet-ring pet-book" aria-label="灵宠图鉴">
  {!PetBookForms?<p role="status" className="pet-note">正在展开图鉴…</p>:
   <PetBookForms shanhaiOn={!!pets.shanhaiEgg} listed={listed} summary={<>灵蛋里抽得到的共 {listed.filter(c=>odds.has(c.id)&&!isXmasPet(c.id)&&(!isRaidPet(c.id)||pets.shanhaiEgg?.odds.some(o=>o.kind===c.id)||pets.kunlunEgg?.odds.some(o=>o.kind===c.id))).length} 种 · 首领战奖励 {petRaidKinds.length} 种 · 你已有 {owned.size} 种</>} describe={c=>{
    const mine=collection.filter(x=>x.kind===c.id).length,edge=Math.round((edgeOf(c.id)-1)*100);
    return <><b>{c.label}<RarityBadge kind={c.id}/>{mine>0&&<em>已有 {mine} 只</em>}</b><small>{battleElementLabel(c.id)}{edge>0?` · 斗法 +${edge}%`:''}</small><small>{how(c.id,c.pool)}</small></>;
   }} owned={owned}/>
  }
 </section>;
}

/** 卖蛋 (lib/domain/pets.ts petEggSell): an egg not from the owner goes back to the club for half of what was paid for it. */
function EggSellButton({pet,open,busy}:{pet:Pet;open:Props['open'];busy:boolean}){
 const price=pet.sellPrice;if(price===undefined||pet.source==='gift'||pet.source==='support')return null;
 const ask=()=>open('卖灵蛋','petEggSell',{petId:pet.id},[],v=>({petId:v.petId}),
  `把这颗${title(pet)}卖回宗门，得 ${count(price)} 灵兽币（${pet.source==='raid'?'首领战奖励，按凶水灵蛋现价的一半':'买价的一半'}），仓库有灵宠或灵蛋时会自动补位。${pet.inNest||pet.hatch>0?'它的孵化进度会一起没了。':''}卖了就拿不回来。`);
 return <button type="button" className="ghost" disabled={busy} onClick={ask}>{`卖掉 · 得 ${count(price)} 灵兽币`}</button>;
}

/** 喂灵宠 (lib/domain/pets.ts petFeed): a duplicate of the same kind, or an egg of the same 属性 (2026-12-13), is fed to this one for 亲密. */
function FeedButton({pet,pets,open,busy}:{pet:Pet;pets:PetsView;open:Props['open'];busy:boolean}){
 if(pet.away)return null;
 // 同种灵蛋亲密翻倍（2026-12-13）：排在最前面，默认就选它
 const gainOf=(x:Pet)=>feedGainOf({kind:x.kind,hatched:x.stage!=='egg'},pet);
 const foods=(pet.foods??[]).map(id=>allOf(pets).find(x=>x.id===id)).filter((x):x is Pet=>!!x).sort((x,y)=>gainOf(y)-gainOf(x));
 // 没有能喂的（2026-12-15 宗主）：按钮不消失，变灰写原因（不同属性、到了上限、蛋不能喂掉）
 if(!foods.length||pet.level>=petTrainingMaxLevel){const h=feedHint(pet,allOf(pets));return <ItemTile kind="egg" name="喂灵蛋" sub={h.sub} label={`喂灵蛋 · ${h.why}`} disabled onClick={()=>{}}/>}
 // 与服务端一致：固定加亲密，高等级可能需要多只才能升一级。按默认选的那只算。
 const gain=gainOf(foods[0]),top=Math.max(...foods.map(gainOf)),low=Math.min(...foods.map(gainOf)),double=petFeedAffinity*2;
 const lv=petLevel(pet.affinity,pet.kind),after=fedAffinity(pet.affinity,pet.kind,gain),to=petLevel(after,pet.kind);
 const result=to>lv?`从 Lv.${lv} 升到 Lv.${to}`:`仍为 Lv.${lv}，距离下一级还需 ${count(Math.max(0,affinityFor(lv+1,pet.kind)-after))} 亲密`;
 const eggs=foods.filter(x=>x.stage==='egg').length,same=foods.length-eggs;
 const ask=()=>open('喂灵宠','petFeed',{petId:pet.id,foodId:foods[0].id},[{key:'foodId',label:'喂掉哪一只',type:'select',
  options:foods.map(x=>[x.id,`${x.stage==='egg'?eggLabel(x.kind):title(x)} · ${petStageNames[x.stage]}${x.stage==='egg'?(x.kind===pet.kind?`（同种，+${double}）`:''):` Lv.${x.level}`}`]),
  optionView:id=>{const x=foods.find(y=>y.id===id)!;return <PetOption kind={x.kind} stage={x.stage} name={x.stage==='egg'?eggLabel(x.kind):title(x)} note={x.stage==='egg'?`灵蛋${x.kind===pet.kind?`（同种，亲密 +${double}）`:''}${x.inNest?' · 孵化中':''}${x.hatch>0?` · 已孵 ${Math.round(x.hatch*10)/10}/${petHatchGames}`:''}`:`${petStageNames[x.stage]} Lv.${x.level}`}/>}}],v=>({petId:v.petId,foodId:v.foodId}),
  `把一只重复的${label(pet.kind)}或一颗同属性（${petElementsOf(pet.kind).join('、')}）的灵蛋喂给「${title(pet)}」，加 ${petFeedAffinity} 亲密；喂同一种的${label(pet.kind)}灵蛋翻倍，加 ${double}。喂默认选的这只${result}。亲密只会加到普通培养上限 Lv.${petTrainingMaxLevel}。等级越高，可能需要喂多只才能升级。喂掉的那只就没了，它的亲密、局数和战绩都不会留下，仓库有灵宠或灵蛋时会自动补位。孵化巢里的蛋也能喂，喂掉后它的孵化进度就没了，仓库里下一颗蛋接着进孵化巢。宗主赠予的、被羁押的和正带着的不能喂掉。`);
 return <ItemTile kind="egg" color={eggColor[foods[0].kind]} name={same?'喂同种':'喂灵蛋'} sub={`可喂 ${foods.length}`} label={`${same?'喂同种或灵蛋':'喂灵蛋'} · +${top>low?`${low}～${top}`:top} 亲密（可喂 ${foods.length} 只）`} disabled={busy} onClick={ask}/>;
}

/** 隐藏 (lib/domain/pets.ts petHide): the owner of the club and 副宗主 keep a pet out of everyone else's sight. */
function HideButton({pet,pets,open,busy}:{pet:Pet;pets:PetsView;open:Props['open'];busy:boolean}){
 if(!pets.canHide)return null;
 const hide=!pet.hidden;
 const ask=()=>open(hide?'隐藏灵宠':'取消隐藏','petHide',{petId:pet.id,hidden:hide},[],v=>({petId:v.petId,hidden:v.hidden}),hide
  ?`隐藏「${title(pet)}」。别人光顾你的灵宠园时看不到它，球友档案和排行榜不显示它，它也不能被挑战。你自己照常能看到和使用它，随时可以取消。只有宗主和副宗主可以隐藏灵宠。`
  :`取消隐藏「${title(pet)}」，别人又能看到它，携带时也能被挑战。`);
 return <button type="button" className="ghost" disabled={busy} aria-pressed={!!pet.hidden} onClick={ask}>{pet.hidden?'取消隐藏':'对别人隐藏'}</button>;
}

/** 破境丹 (lib/domain/pets.ts petBreak): bought and taken at once; the next stage whatever the games and 亲密. An egg of
 * the same kind may stand in for it (2026-12-13). */
function BreakButton({pet,pets,open,busy,balance}:{pet:Pet;pets:PetsView;open:Props['open'];busy:boolean;balance:number}){
 const item=pets.breakItem;if(!item||pet.stage==='egg'||pet.stage==='ascend')return null;
 const to=pet.stage==='baby'?'成年':'化形',n=pet.nextStats,s=pet.stats;
 const gain=n&&s?`攻击 ${s.atk}→${n.atk}、防御 ${s.def}→${n.def}、气血 ${s.hp}→${n.hp}。`:'';
 const held=pets.breaks??0;
 const take=()=>held>0?open(`服下${item.name}`,'petBreak',{petId:pet.id,useHeld:true},[],v=>({petId:v.petId,useHeld:true}),
  `让「${title(pet)}」服下储物戒里的 1 颗${item.name}（宗门赏赐，还有 ${held} 颗），马上${to}，不看陪伴进度和亲密${pet.stage==='adult'?'，也不用化形丹':''}。${gain}${to==='化形'?'化形是最终形态，不能变回。':'成年后不能变回幼崽。'}`)
  :open(`服下${item.name}`,'petBreak',{petId:pet.id,expectedPrice:item.price},[],v=>({petId:v.petId,expectedPrice:v.expectedPrice}),
  `花 ${count(item.price)} 灵兽币让「${title(pet)}」服下${item.name}，马上${to}，不看陪伴进度和亲密${pet.stage==='adult'?'，也不用化形丹':''}。${gain}${to==='化形'?'化形是最终形态，不能变回。':'成年后不能变回幼崽。'}囊中现有 ${count(balance)} 灵兽币。`);
 // 同种灵蛋当破境丹用 (宗主 2026-12-13): the server checks the same; gift eggs and the one in the nest stay
 const eggs=allOf(pets).filter(x=>x.stage==='egg'&&x.kind===pet.kind&&x.source!=='gift'&&x.source!=='support'&&!x.inNest);
 const eggName=(x:Pet)=>`${eggLabel(x.kind)}${x.hatch>0?`（已孵 ${Math.round(x.hatch*10)/10}/${petHatchGames}）`:''}`;
 const useEgg=()=>open(`用同种灵蛋破境`,'petBreak',{petId:pet.id,eggId:eggs[0].id},eggs.length>1?[{key:'eggId',label:'用哪一颗',type:'select',options:eggs.map(x=>[x.id,eggName(x)]),
  optionView:id=>{const x=eggs.find(y=>y.id===id)!;return <PetOption kind={x.kind} stage={x.stage} name={eggName(x)} note="同种灵蛋"/>}}]:[],v=>({petId:v.petId,eggId:v.eggId}),
  `用一颗${label(pet.kind)}灵蛋代替${item.name}，让「${title(pet)}」马上${to}，不看陪伴进度和亲密${pet.stage==='adult'?'，也不用化形丹':''}。${gain}${to==='化形'?'化形是最终形态，不能变回。':'成年后不能变回幼崽。'}用掉的灵蛋就没了${eggs.length>1?'':`（${eggName(eggs[0])}）`}，仓库有灵宠或灵蛋时会自动补位。`);
 const eggButton=eggs.length>0&&<ItemTile kind="egg" color={eggColor[pet.kind]} name="同种灵蛋" sub={`有 ${eggs.length} 颗`} label={`同种灵蛋破境 · 直接${to} · 有 ${eggs.length} 颗`} disabled={busy||pet.away} onClick={useEgg}/>;
 if(held>0)return <>{eggButton}<ItemTile kind="break" name={item.name} sub={`存 ${held}`} label={`${item.name} · 直接${to} · 储物戒里有 ${held} 颗`} disabled={busy||pet.away} onClick={take}/></>;
 return <>{eggButton}<ItemTile kind="break" name={item.name} sub={balance<item.price?'灵兽币不够':`${count(item.price)} 灵兽币`} label={`${item.name} · 直接${to} · ${count(item.price)} 灵兽币`} disabled={busy||pet.away||balance<item.price} onClick={take}/></>;
}

/** 化形丹 (lib/domain/pets.ts petPillBuy): taken by an adult pet that has played enough and is close enough. */
export function PillCard({data,open,busy}:{data:ClubData;open:CardContext['open'];busy:boolean}){
 const pets=data.treasureShop.pets,balance=data.treasureShop.petBalance;
 const buy=()=>open('购买化形丹','petPillBuy',{expectedPrice:pets.pillPrice},[],v=>({expectedPrice:v.expectedPrice}),
  `买 1 颗化形丹，${count(pets.pillPrice)} 灵兽币。成年灵宠陪伴进度满 ${petGrowth.ascend.games}、亲密到 Lv.${petGrowth.ascend.level} 后服下就能化形。囊中现有 ${count(balance)} 灵兽币。`);
 return <div className="pet-card"><ItemIcon kind="ascend" size={36}/><div><b>化形丹</b><small>成年灵宠化形用 · {count(pets.pillPrice)} 灵兽币 · 持有 {pets.pills} 颗</small></div><button type="button" className="secondary" disabled={busy||balance<pets.pillPrice} onClick={buy}>{balance<pets.pillPrice?'灵兽币不够':'买下'}</button></div>;
}

/** 回春丹 and 还魂丹 to keep for later (lib/domain/pet-battle.ts petPotionBuy): taken from the 气血 panel of a pet. */
export function PotionCards({data,open,busy}:{data:ClubData;open:CardContext['open'];busy:boolean}){
 const battle=data.treasureShop.pets.battle,balance=data.treasureShop.petBalance;if(!battle)return null;
 const held=battle.potionsHeld??{heal:0,revive:0},limit=battle.potionHoldLimit??20;
 const what={heal:`回复 ${Math.round(battleRecovery.heal*100)}% 气血`,revive:'回满气血并解除重伤'};
 return <>{(['heal','revive'] as const).map(kind=>{const p=battle.potions[kind],full=held[kind]>=limit,poor=balance<p.price;
  const buy=()=>open(`购买${p.name}`,'petPotionBuy',{kind,expectedPrice:p.price},[],v=>({kind:v.kind,expectedPrice:v.expectedPrice}),
   `买 1 颗${p.name}存着，${count(p.price)} 灵兽币，${what[kind]}。要用时在灵宠的气血条下面点「服${p.name}」。囊中现有 ${count(balance)} 灵兽币。`);
  return <div key={kind} className="pet-card"><ItemIcon kind={kind} size={36}/><div><b>{p.name}</b><small>{what[kind]} · {count(p.price)} 灵兽币 · 持有 {held[kind]} 颗</small></div>
   <button type="button" className="secondary" disabled={busy||full||poor} onClick={buy}>{full?`最多存 ${limit} 颗`:poor?'灵兽币不够':'买下'}</button></div>})}</>;
}

/** 伏魔丹、回元丹既能买来存，也能直接服用；优先使用储物戒里的库存。 */
export function BuffCards({data,open,busy}:{data:ClubData;open:CardContext['open'];busy:boolean}){
 const battle=data.treasureShop.pets.battle,balance=data.treasureShop.petBalance,now=useMinuteClock();if(!battle?.buffs)return null;
 const on=battle.buffsOn??{raid:null,regen:null};
 const what={raid:'首领战伤害 ×2，1 小时',regen:'背包灵宠气血恢复 ×2，1 小时'};
 const more={raid:'这 1 小时里开打的每一场首领战，你的灵宠伤害翻倍（和宗主的攻击加成相乘）。',regen:'这 1 小时里背包里的灵宠随时间回气血的速度翻倍；灵果和丹药回的照旧。'};
 return <>{(['raid','regen'] as const).map(kind=>{const p=battle.buffs[kind],until=on[kind],active=!!until&&until>now,poor=balance<p.price;
  const held=battle.buffsHeld?.[kind]??0,limit=battle.potionHoldLimit??20,queued=!!until&&until-now>23*3600000;
  const left=active?Math.ceil((until-now)/60000):0,leftText=left>=60?`${Math.floor(left/60)} 小时 ${left%60} 分`:`${left} 分钟`;
  const store=()=>open(`存入${p.name}`,'petBuff',{kind,expectedPrice:p.price},[],v=>({kind:v.kind,expectedPrice:v.expectedPrice,store:true}),
   `花 ${count(p.price)} 灵兽币买 1 颗${p.name}存入储物戒，服用后才生效。现有 ${held}/${limit} 颗。`);
  const take=()=>open(`服用${p.name}`,'petBuff',{kind},[],v=>({kind:v.kind,useHeld:true}),
   `从储物戒取 1 颗${p.name}服下，不花灵兽币。${more[kind]}${active?'药效往后接 1 小时。':''}`);
  const buy=()=>open(`服用${p.name}`,'petBuff',{kind,expectedPrice:p.price},[],v=>({kind:v.kind,expectedPrice:v.expectedPrice}),
   `花 ${count(p.price)} 灵兽币买 1 颗${p.name}马上服下。${more[kind]}${active?`现在还在生效（还剩 ${leftText}），再服就往后接 1 小时。`:''}囊中现有 ${count(balance)} 灵兽币。`);
  return <div key={kind} className="pet-card"><ItemIcon kind={kind} size={36}/><div><b>{p.name}</b><small>{what[kind]} · {count(p.price)} 灵兽币 · 储物戒 {held}/{limit} 颗{active?` · 生效中，还剩 ${leftText}`:''}</small></div>
   <span className="pet-buff-actions">
    <button type="button" className="ghost" aria-label={'买来存着'+p.name} disabled={busy||poor||held>=limit} onClick={store}>{held>=limit?'已存满':'买来存'}</button>
    <button type="button" className="secondary" aria-label={'服用'+p.name} disabled={busy||queued||(!held&&poor)} onClick={held?take:buy}>{queued?'时长已满':held?'服用库存':poor?'灵兽币不够':active?'再服一颗':'买并服用'}</button>
   </span></div>})}</>;
}

/** 灵果 bought with coins (lib/domain/pets.ts petFruitBuy): fed on the stage once the day's free ones are gone. */
export function FruitCard({data,open,busy}:{data:ClubData;open:CardContext['open'];busy:boolean}){
 const f=data.treasureShop.pets.fruit,balance=data.treasureShop.petBalance;if(!f)return null;
 const room=Math.max(0,f.holdLimit-f.held),most=Math.min(room,Math.floor(balance/f.price)),poor=most<1&&room>0;
 const buy=()=>open(`购买${f.name}`,'petFruitBuy',{quantity:Math.min(5,most),expectedPrice:f.price},[{key:'quantity',label:`买几个（最多 ${most} 个）`,type:'number',min:1,max:most,step:1}],
  v=>({quantity:Number(v.quantity),expectedPrice:v.expectedPrice}),
  `${f.name} ${count(f.price)} 灵兽币一个，买来存着。每天先喂 ${f.free} 个免费的，喂完以后在灵宠园里接着点灵果喂它，用的就是买来的：每个一样加亲密度、回 ${Math.round(battleRecovery.fruit*100)}% 气血。最多存 ${f.holdLimit} 个。囊中现有 ${count(balance)} 灵兽币。`);
 return <div className="pet-card"><ItemIcon kind="fruit" size={36}/><div><b>{f.name}</b><small>每天免费 {f.free} 个，喂完接着喂买来的 · {count(f.price)} 灵兽币一个 · 存着 {f.held} 个</small></div>
  <button type="button" className="secondary" disabled={busy||room<1||poor} onClick={buy}>{room<1?`最多存 ${f.holdLimit} 个`:poor?'灵兽币不够':'买灵果'}</button></div>;
}

/** 蟠桃 bought with coins (lib/domain/pets.ts petPeachBuy): a richer 灵果, fed from the pet panel a few at a time. */
export function PeachCard({data,open,busy}:{data:ClubData;open:CardContext['open'];busy:boolean}){
 const f=data.treasureShop.pets.peach,balance=data.treasureShop.petBalance;if(!f)return null;
 const room=Math.max(0,f.holdLimit-f.held),most=Math.min(room,Math.floor(balance/f.price)),poor=most<1&&room>0;
 const buy=()=>open(`购买${f.name}`,'petPeachBuy',{quantity:Math.min(1,most),expectedPrice:f.price},[{key:'quantity',label:`买几个（最多 ${most} 个）`,type:'number',min:1,max:most,step:1}],
  v=>({quantity:Number(v.quantity),expectedPrice:v.expectedPrice}),
  `${f.name} ${count(f.price)} 灵兽币一个，买来存着。每个加 ${f.gain} 亲密（灵果加 ${petCareRules.fruit.gain}），不占每天照顾的次数，不回气血。在灵宠面板点「喂${f.name}」，选几个一次喂。最多存 ${f.holdLimit} 个。囊中现有 ${count(balance)} 灵兽币。`);
 return <div className="pet-card"><ItemIcon kind="peach" size={36}/><div><b>{f.name}</b><small>高品阶灵果 · 每个亲密 +{f.gain} · {count(f.price)} 灵兽币一个 · 存着 {f.held} 个</small></div>
  <button type="button" className="secondary" disabled={busy||room<1||poor} onClick={buy}>{room<1?`最多存 ${f.holdLimit} 个`:poor?'灵兽币不够':`买${f.name}`}</button></div>;
}

/** 一次喂几个（2026-12-11，宗主要求）：灵果 through petCare (today's free ones first, then the bought ones) and 蟠桃
 * through petPeachFeed; the form asks how many, so nobody has to tap them in one by one. */
function FeedTiles({pet,pets,open,busy}:{pet:Pet;pets:PetsView;open:Props['open'];busy:boolean}){
 const f=pets.fruit,peach=pets.peach;if(pet.away||pet.stage==='egg')return null;
 const room=affinityRemaining(pet.affinity,pet.kind);
 const freeLeft=f?Math.max(0,f.free-((pet.care as Record<string,number>|undefined)?.fruit??0)):0;
 const useful=Math.max(Math.ceil(room/petCareRules.fruit.gain),pet.fruitForHealing??0);
 const fruitMost=f?Math.min(100,freeLeft+f.held,useful):0;
 const unavailable=useful<1?{sub:'满血·达限',why:'培养已达上限，气血已满'}:{sub:'免费已用完',why:'今日免费已用完，暂无库存'};
 const peachMost=peach?Math.min(peach.held,Math.ceil(room/peach.gain)):0;
 const feedFruit=()=>{
  if(!f||busy||fruitMost<1)return;
  open(`喂${f.name}`,'petCare',{petId:pet.id,quantity:Math.max(1,Math.min(fruitMost,freeLeft))},[{key:'quantity',label:`喂几个（最多 ${fruitMost} 个）`,type:'number',min:1,max:fruitMost,step:1}],
   v=>({petId:v.petId,fruit:Number(v.quantity)}),
   `给「${title(pet)}」喂${f.name}：先喂今天免费的（还剩 ${freeLeft} 个），再喂存着的（${f.held} 个）。未到培养上限时每个最多加 ${petCareRules.fruit.gain} 亲密，且回 ${Math.round(battleRecovery.fruit*100)}% 气血。`+(pets.support?.active&&pet.level<10?'扶持期间，免费灵果的亲密在 10 级前翻倍。':''));
 };
 const feedPeach=()=>open(`喂${peach!.name}`,'petPeachFeed',{petId:pet.id,quantity:1},[{key:'quantity',label:`喂几个（最多 ${peachMost} 个）`,type:'number',min:1,max:peachMost,step:1}],
  v=>({petId:v.petId,quantity:Number(v.quantity)}),
  `给「${title(pet)}」喂${peach!.name}，每个最多加 ${peach!.gain} 亲密。当前 Lv.${pet.level}，最多培养至 Lv.${petTrainingMaxLevel}。`);
 return <>
  {f&&<ItemTile kind="fruit" name={f.name} sub={fruitMost>0?`可喂 ${fruitMost}`:unavailable.sub}
   label={fruitMost>0?`喂${f.name} · 选几个（可喂 ${fruitMost} 个）`:`${f.name} · ${unavailable.why}`} disabled={busy||fruitMost<1} onClick={feedFruit}/>}
  {peachMost>0&&<ItemTile kind="peach" name={peach!.name} sub={`存 ${peachMost}`} label={`喂${peach!.name} · 选几个（最多 ${peachMost} 个）`} disabled={busy} onClick={feedPeach}/>}
 </>;
}

/** 桌宠 on or off, and with several pets which one, kept on this device (app/desk-pet.tsx). */
function DeskPetSwitch({items}:{items:Pet[]}){
 const [on,setOn]=useState(true),[pick,setPick]=useState('');
 useEffect(()=>{const sync=()=>{setOn(deskPetShown());setPick(deskPetPick())};sync();addEventListener(deskPetEvent,sync);return()=>removeEventListener(deskPetEvent,sync)},[]);
 const cur=deskPetOf(items,pick);
 return <div className="pet-card pet-desk">{cur&&cur.stage!=='egg'?<PetMark kind={cur.kind} stage={cur.stage} size="ring"/>:<span className="pet-dot gold" aria-hidden="true"/>}<div><b>桌宠</b><small>在宝阁陪你逛。点它打招呼，按住抚摸，拖着走。灵蛋也能当。</small>
  {items.length>1&&<label className="pet-desk-pick">当桌宠的<select value={cur?.id??''} onChange={e=>setDeskPetPick(e.target.value)}>{items.map(p=><option key={p.id} value={p.id}>{title(p)} · {petStageNames[p.stage]}{p.carried?'（携带中）':''}</option>)}</select></label>}
 </div><button type="button" className="secondary" aria-pressed={on} onClick={()=>setDeskPetShown(!on)}>{on?'收起':'放出来'}</button></div>;
}

/** 宝阁灵蛋 (lib/domain/pets.ts petEggBuy), on the 灵宠园 page and in 羽林宝阁: the price, the odds and the ring's room. */
export function PetEggCard({data,open,busy}:{data:ClubData;open:CardContext['open'];busy:boolean}){
 const pets=data.treasureShop.pets;
 return <>
  <EggBuy data={data} open={open} busy={busy} name="灵蛋" egg="spirit" price={pets.eggPrice} odds={pets.eggOdds}/>
  {/* 昆仑灵蛋: only once a 首领战 is over (lib/domain/pets.ts kunlunEggOpen) */}
  {pets.kunlunEgg&&<EggBuy data={data} open={open} busy={busy} name="昆仑灵蛋" egg="kunlun" price={pets.kunlunEgg.price} odds={pets.kunlunEgg.odds}/>}
  {/* 凶水灵蛋: only once the 凶水 · 九婴 首领战 is over (lib/domain/pets.ts xiongshuiEggOpen) */}
  {pets.xiongshuiEgg&&<EggBuy data={data} open={open} busy={busy} name="凶水灵蛋" egg="xiongshui" price={pets.xiongshuiEgg.price} odds={pets.xiongshuiEgg.odds}/>}
  {/* 异兽灵蛋 (2026-12-15): the five new pets, always on sale */}
  {pets.beastEgg&&<EggBuy data={data} open={open} busy={busy} name="异兽灵蛋" egg="beast" price={pets.beastEgg.price} odds={pets.beastEgg.odds}/>}
  {pets.zodiacEgg&&<EggBuy data={data} open={open} busy={busy} name="生肖灵蛋" egg="zodiac" price={pets.zodiacEgg.price} odds={pets.zodiacEgg.odds}/>}
  {pets.shanhaiEgg&&<EggBuy data={data} open={open} busy={busy} name="山海灵蛋" egg="shanhai" price={pets.shanhaiEgg.price} odds={pets.shanhaiEgg.odds}/>}
 </>;
}
function EggBuy({data,open,busy,name,egg,price,odds:list}:{data:ClubData;open:CardContext['open'];busy:boolean;name:string;egg:'spirit'|'poke'|'kunlun'|'shanhai'|'xiongshui'|'beast'|'zodiac';price:number;odds:readonly {kind:string;chance:number}[]}){
 const pets=data.treasureShop.pets,full=storageFull(pets),poor=data.treasureShop.petBalance<price;
 const odds=list.map(o=>`${label(o.kind)} ${Math.round(o.chance*1000)/10}%`).join('、');
 const buy=()=>open(`购买${name}`,'petEggBuy',{egg,expectedPrice:price},[],v=>({...(v.egg==='poke'||v.egg==='kunlun'||v.egg==='shanhai'||v.egg==='xiongshui'||v.egg==='beast'||v.egg==='zodiac'?{egg:v.egg}:{}),expectedPrice:v.expectedPrice}),
  `买 1 颗${name}，${count(price)} 灵兽币，随机孵出一只灵宠，可能和已有的重复。概率：${odds}。灵蛋放进仓库，孵化巢空着就直接开始孵。囊中现有 ${count(data.treasureShop.petBalance)} 灵兽币。`);
 return <div className="pet-card pet-egg-buy"><span className={'pet-dot gold egg-'+egg} aria-hidden="true"/><div><b>{name}</b><small>随机一只 · {count(price)} 灵兽币 · 背包 {pets.items.length}/{petBagLimit} · 仓库 {pets.storage?.length??0}/{petStorageLimit}</small></div><button type="button" className="secondary" disabled={busy||full||poor} onClick={buy}>{full?'仓库已满':poor?'灵兽币不够':'买下'}</button></div>;
}
