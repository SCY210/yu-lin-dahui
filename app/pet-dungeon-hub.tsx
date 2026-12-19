'use client';
import {lazy,useContext,useLayoutEffect,useRef,useState,type ComponentType} from 'react';
import {ClubNavigationContext,useDialogHistory} from '../lib/client/club-navigation-react';
import type {ClubData} from '../lib/contracts/club';
import Deferred from './deferred';
import PetDailyDungeonEntry from './pet-daily-dungeon-entry';
import './pet-dungeon-hub.css';

const PetStory=lazy<ComponentType<{actor?:string;onExitNamefall?:()=>void}>>(()=>import('./pet-story').then(m=>({default:m.PetStory})));
const WeeklyTrial=lazy(()=>import('./pet-weekly'));
const TarnPage=lazy(()=>import('./pet-tarn'));
const Lingxu=lazy(()=>import('./pet-lingxu'));
const Lingyuan=lazy(()=>import('./pet-lingyuan'));

type Props={
 data:ClubData;busy:boolean;selected?:string;
 run:(action:string,payload:Record<string,unknown>)=>Promise<unknown>;
 exit:()=>void;legacy?:()=>void;
};
const names={story:'剧情 · 失名夜',daily:'暮羽异闻',weekly:'每周山海试炼',tarn:'落羽潭',lingxu:'灵墟寻宝',lingyuan:'灵园争霸'};
type Scene=keyof typeof names;
const art={
 story:'M8 7h20a3 3 0 0 1 3 3v19H12a3 3 0 0 1-3-3V10a3 3 0 1 0-3 3h3M31 29h3a3 3 0 0 0 0-6H15a3 3 0 1 0 0 6M16 13h9M16 18h6',
 daily:'M31 19A13 13 0 1 1 17 5a11 11 0 0 0 14 14ZM27 4v8M23 8h8M34 12v4M32 14h4M7 29q4-5 10 0t10 0',
 weekly:'M3 29 14 12l5 8L26 9l11 20H3ZM11 17l3 2 3-2M22 16l4 2 4-2M17 29l5-8M6 9h5M4 13h4',
 tarn:'M10 26Q8 10 33 5q0 12-9 19l-7 1M9 29l17-17M12 23v-6M17 21l8-5M4 32q5-4 10-1t10 0 11 0',
 lingyuan:'M5 5h30v30H5zM12 12h16v16H12zM5 12h7M28 20h7M20 28v7M17 17h2v2h-2zM22 22h2v2h-2z',
 lingxu:'M6 13h10v10H6zM24 13h10v10H24zM15 31h10v-8M10 16v1M30 17h1M28 19h1M10 20h1M20 27h0M20 5l2 4 4 1-3 3 1 4-4-2-4 2 1-4-3-3 4-1Z',
};

/** 目录只读取灵宠快照。单个全屏对话框，选中后才挂载该副本，转屏不换树。 */
export default function PetDungeonHub({data,busy,run,selected,exit,legacy}:Props){
 const pets=data.treasureShop.pets,weekly=pets.weeklyTrial,actor=data.me?.id;
 const [scene,setScene]=useState<Scene|null>(null),screen=useRef<HTMLDialogElement>(null),last=useRef<Scene|null>(null);
 const back=()=>setScene(null),navigation=useContext(ClubNavigationContext);
 // 旧首领战属于斗法，直接跳回原页面，不能留下一个空的副本目录历史项。
 const toRaid=legacy?()=>{navigation?.backTo(navigation.route);legacy()}:undefined;
 useDialogHistory(true,exit);
 useDialogHistory(scene!==null,back);
 useLayoutEffect(()=>{
  const dialog=screen.current;
  dialog?.showModal();
  return ()=>dialog?.close();
 },[]);
 useLayoutEffect(()=>{
  const dialog=screen.current;
  if(!dialog)return;
  dialog.scrollTop=0;
  const target=!scene&&last.current?dialog.querySelector<HTMLButtonElement>('[data-dungeon="'+last.current+'"]'):null;
  (target&&!target.disabled?target:dialog.querySelector<HTMLElement>('.pet-hub-bar h2')??dialog).focus();
  last.current=scene;
 },[scene]);
 const cards:[Scene,string,boolean?][]=[
  ['story','第一卷 · 六章新故事，免费借宠'],
  ['daily','查看时段，借宠挑战三处秘境'],
  ['weekly',!pets.battle||!weekly?'本周试炼暂不可用':weekly.claimed?'本周已领奖，可再次挑战':weekly.cleared?'已通关，首通奖励待领取':'每周一换新，借宠组队闯关',!pets.battle||!weekly],
  ['tarn',pets.battle?'探索五境，收集月羽换道具':'暂不可用，请稍后再试',!pets.battle],
  ['lingxu','新 · 掷寻灵骰走格子，翻开未知格子寻宝'],
  ['lingyuan','新 · 联机大富翁，和球友抢灵地、盖灵府'],
 ];
 const immersive=scene==='weekly'||scene==='tarn';
 return <dialog ref={screen} className={immersive?'pb-tarn-screen':'pet-hub-screen'} aria-label={scene?names[scene]:'副本'}
  onCancel={e=>{e.preventDefault();if(scene)back();else exit()}}>
  {immersive?<Deferred key={scene}>
   {scene==='weekly'?<WeeklyTrial pets={pets} busy={busy} run={run} exit={back}/>:
    <TarnPage actor={actor} balance={data.treasureShop.petBalance} rewards={pets.tarnRewards} exchange={pets.tarnExchange}
     selected={selected} exit={back} legacy={toRaid} raidOn={!!pets.battle?.raid?.raid?.on}/>}
  </Deferred>:
  <div className="pet-hub-page" data-scene={scene??'list'}>
   <header className="pet-hub-bar">
    <h2 tabIndex={-1}>{scene==='story'?'剧情':scene?names[scene]:'副本'}</h2>
    <button type="button" className="secondary" onClick={scene?back:exit}>{scene?'返回副本':'返回灵宠园'}</button>
   </header>
   {scene==='daily'?<PetDailyDungeonEntry actor={actor} revision={pets.dungeonRevision}/>:
    scene==='lingxu'?<Deferred><Lingxu actor={actor}/></Deferred>:
    scene==='lingyuan'?<Deferred><Lingyuan actor={actor}/></Deferred>:
    scene==='story'?<Deferred><PetStory actor={actor} onExitNamefall={back}/></Deferred>:
    <div className="pet-hub-list">
     {cards.map(([id,detail,disabled])=><button type="button" key={id} data-dungeon={id} aria-label={names[id]}
      aria-describedby={'pet-hub-info-'+id} disabled={disabled} onClick={()=>setScene(id)}>
      <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true"><path d={art[id]}/></svg>
      <span><b>{names[id]}</b><small id={'pet-hub-info-'+id}>{detail}</small></span>
      <span aria-hidden="true">›</span>
     </button>)}
    </div>}
  </div>}
 </dialog>;
}
