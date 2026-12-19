'use client';
import {useSyncExternalStore} from 'react';
import {battleInfo as petInfo} from '../lib/domain/pet-trial';
import {isDesignKind,isShanhaiKind,isLegacySpiritEgg} from '../lib/domain/pet-catalog';
import './pet-mark.css';

const recastZodiac=new Set(['raindragon','cloudsheep','thundermonkey']);
const dualStyleKinds = new Set(["moon","wolf","leopard","panda","axolotl","tiger","dragon","duck","turtle","phoenix","baize","kun","qilin","fuzhu","bifang","dijiang","feiyue"]);
const classicKinds = new Set(["qing","fire","water"]);
const styleKey='lingchong.model-style';
const defaultStyle=()=>null;
function chibiStyle(){try{return localStorage.getItem(styleKey)}catch{return null}}
function subscribeStyle(notify:()=>void){
 if(typeof window==='undefined'||!window.addEventListener)return ()=>{};
 const changed=(e:StorageEvent)=>{if(e.key===styleKey||e.key===null)notify()};
 window.addEventListener('storage',changed);
 return ()=>window.removeEventListener('storage',changed);
}

/** A still picture of a 灵宠 (public/lingchong/icons, rendered from the 3D models). Beside a name it shows the pet a
 * member carries; at 亲密 Lv.8 it gets a seal ring, gold once the pet has ascended (docs/PETS.md). */
export function PetMark({kind,stage,size='name',level}:{kind:string;stage:string;size?:'name'|'ring'|'entry'|'rank';level?:number}){
 const style=useSyncExternalStore(subscribeStyle,chibiStyle,defaultStyle);
 const chibi=dualStyleKinds.has(kind)&&(style==='chibi'||(kind==='moon'&&style!=='real'));
 const info=petInfo(kind);if(!info||stage==='egg')return null;
 const renewed=['wolf','leopard','panda','tiger','dragon','duck','turtle','phoenix','baize','kun','qilin'].includes(kind);
 const refreshedIcon=!chibi&&(isShanhaiKind(kind)||kind==='wolf'||kind==='panda'||kind==='leopard');
 const seal=(level??0)>=8,label=info.label+(seal?' · 亲密印记':'');
 const icon=kind==='jinwu'||kind==='jiuying'?kind+'-'+stage+'-regalia1.webp':kind==='pearlcat'?`pearlcat-${stage}.webp?v=20261215pearl4`:kind==='chaoling'?`chaoling-${stage}-plush1.webp`:kind==='moon'?`${chibi?'chibi-':''}moon-${stage}.svg?v=20261214moon2`:
  `${chibi?'chibi-':''}${kind}-${stage}.${refreshedIcon?'svg':'webp'}${refreshedIcon?(isShanhaiKind(kind)?'?v=20261213myth2':'?v=20261213forms2'):chibi||classicKinds.has(kind)?'?v=20261213plush1':kind==='axolotl'?'?v=20261213sakura1':renewed?'?v=20261213jade3':kind==='puni'?'?v=20261212puni7':['fuzhu','bifang','dijiang'].includes(kind)?'?v=20261213sculpt1':isDesignKind(kind)?'?v=20261215beast1':''}`;
 // eslint-disable-next-line @next/next/no-img-element -- A tiny fixed-size static icon; the Workers build has no image optimiser.
 return <img className={'pet-mark pet-mark-'+size+(seal?stage==='ascend'?' pet-mark-gold':' pet-mark-seal':'')} src={`/lingchong/icons/${icon}${isLegacySpiritEgg(kind)?'?v=original1':kind==='emberhorse'?'?v=20261216fire1':kind==='dawnrooster'?'?v=20261217growth1':recastZodiac.has(kind)?'?v=20261216r3':''}`}
  alt={size==='ring'||size==='entry'?'':label} title={label} loading="lazy" decoding="async" width={96} height={96}/>;
}
/** A 灵宠 among a form's choices (Field.optionView): its picture (an egg in its shell colour), its name and a line under it. */
export function PetOption({kind,stage,name,note}:{kind:string;stage:string;name:string;note:string}){
 return <span className="pet-option">{stage==='egg'?<span className="pet-option-egg" style={{background:eggColor[kind]}} aria-hidden="true"/>:<PetMark kind={kind} stage={stage} size="ring"/>}<span><b>{name}</b><small>{note}</small></span></span>;
}
/** The shell colour of each kind's egg, matching the 3D egg on the stage. */
export const eggColor:Record<string,string>={snowpuff:'#e6f1fb',pinehog:'#4f8a5b',giftcoon:'#c8423a',polardeer:'#5b4a8a',lanternmouse:'#b99c75',qingliox:'#91bbb0',wakingtiger:'#d1a664',dewrabbit:'#d1e4ec',raindragon:'#75b9bc',incensesnake:'#cc8274',emberhorse:'#c18a6b',cloudsheep:'#d4cce1',thundermonkey:'#c3a17e',dawnrooster:'#d8ad68',nightdog:'#8e9eb3',springpig:'#d4a39c',huodou:'#3a3236',wenyao:'#6f8796',feilian:'#a9d8cf',dangkang:'#e5c46e',kui:'#3f86c4',mink:'#8d72d8',pangolin:'#a88a5c',fengxi:'#7a5638',dafeng:'#434b6b',xiushe:'#1d3a3c',yayu:'#b3302a',zaochi:'#4b5478',jiuying:'#3b2a5e',jinwu:'#231c2c',tiangou:'#e9d2ad',crystallion:'#dbe7ff',roselion:'#f9dfe3',pearlcat:'#f6d2c2',darkfox:'#314059',feifei:'#b7ced3',chaoling:'#c0e8d3',starDeer:'#f4f0e2',qinglong:'#95cfc3',zhulong:'#9c5361',zhuque:'#ee9b78',qiongqi:'#aaa0d2',taowu:'#ba8f71',taotie:'#69808c',xiezhi:'#c6b6e2',pixiu:'#e7ba6c',feiyue:'#ffcad4',puni:'#ffe6a1',qing:'#6fbcae',fire:'#f4995d',water:'#7cc0ea',dragon:'#f5be45',phoenix:'#e45a66',qilin:'#5cc497',tiger:'#e3e9f8',turtle:'#3d6b78',kun:'#8cc4f4',axolotl:'#f9b4cc',duck:'#fff6e4',moon:'#fde3ee',fairy:'#ffc7d8',psyduck:'#ffdd71',arceus:'#ece8db',pikachu:'#ffda46',wolf:'#dfe8f4',panda:'#f2f2ee',leopard:'#e6edf2',baize:'#f6f1e2',fuzhu:'#e7fff9',bifang:'#287a98',dijiang:'#ff6945'};
/** The carried pet of a player view, if any. */
export function CarriedPetMark({p,size='name'}:{p?:{carriedPet?:{kind:string;stage:string;level?:number}};size?:'name'|'rank'}){
 const c=p?.carriedPet;return c?<PetMark kind={c.kind} stage={c.stage} level={c.level} size={size}/>:null;
}
