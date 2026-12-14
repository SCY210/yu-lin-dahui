import {useState} from 'react';
import type {StoryView} from '../lib/domain/pet-story';

const root='/lingchong/story';
const scenes=[
 ['shore','落羽潭 · 苇岸'],['archive','宝阁 · 旧账柜'],['score-room','旧球场 · 记分室'],
 ['court','旧球场 · 潭心半场'],['bridge','落羽潭 · 断桥'],['dawn','旧球场 · 晨岸']
] as const;
const portraits={
 wen:{name:'闻铃',role:'看潭人',glyph:'铃'},
 cen:{name:'岑衡',role:'宝阁掌簿',glyph:'衡'},
 ruan:{name:'阮止',role:'旧场记分者',glyph:'止'},
 qi:{name:'阿栖',role:'捡球少年',glyph:'栖'}
} as const;
export type StoryPerson=keyof typeof portraits;
type Person=StoryPerson;
// 只有在这一画面明确在场的人才露面。不把章节配角预告给旧存档的前一幕。
const appearances:Partial<Record<string,Person[]>>={
 shore:['wen'],banks:['wen'],reed:['wen'],receipt:['wen'],
 'archive-gate':['cen'],debt:['cen'],pledge:['cen'],
 clock:['ruan'],desk:['ruan'],bell:['ruan'],ribbon:['wen','ruan'],
 'court-entry':['ruan'],'court-result':['ruan','wen'],
 bridge:['wen','cen'],'paid-cost-w':['qi'],'paid-cost-r':['wen'],
 'sealed-done':['cen','qi'],'final-shore':['ruan','cen','wen','qi'],
 spare:['wen'],'spare-last':['wen'],'map-returns':['cen','qi'],ending:['qi','wen']
};
type Cue={line:number;person:Person;intro:string};
const speech:Partial<Record<string,Cue>>={
 shore:{line:1,person:'wen',intro:'看潭人闻铃把灯压低：'},
 'archive-gate':{line:0,person:'cen',intro:'宝阁掌簿人岑衡听完，先问的是：'},
 debt:{line:0,person:'cen',intro:'岑衡用指腹遮住自己的名字：'},
 bell:{line:1,person:'ruan',intro:'他不敢看你，小声说：'},
 bridge:{line:1,person:'wen',intro:'闻铃问：'},
 'paid-cost-w':{line:1,person:'qi',intro:''},
 'sealed-done':{line:0,person:'cen',intro:'岑衡把复查手续放到公告底边：'}
};
type SceneState=Pick<StoryView,'chapter'|'node'|'battle'>;

function Art({src,className}:{src:string;className:string}){
 const [failed,setFailed]=useState(false);
 if(failed)return null;
 // eslint-disable-next-line @next/next/no-img-element -- 固定的轻量 WebP 已离线优化，无需 Workers 图像转换。
 return <img src={src} className={className} alt="" decoding="async" loading="lazy"
  onError={()=>setFailed(true)}/>;
}
function Portrait({id}:{id:Person}){
 const person=portraits[id];
 return <span className={`story-portrait story-portrait-${id}`} aria-hidden="true">
  <span>{person.glyph}</span><Art src={`${root}/${id}.webp`} className="story-person-image"/>
 </span>;
}

export const storySceneIndex=(s:Pick<SceneState,'node'|'chapter'>)=>
 s.node.startsWith('court-')?3:Math.max(0,Math.min(s.chapter-1,scenes.length-1));

export function storyShot(s:Pick<SceneState,'chapter'|'node'>){
 const [scene,place]=scenes[storySceneIndex(s)];
 const cast=appearances[s.node]?.filter(id=>id!==speech[s.node]?.person);
 return {scene,place,cast};
}

export function StoryScenery({s,speaker}:{s:SceneState;speaker?:StoryPerson}){
 const {scene,place}=storyShot(s);
 const lead=speaker??speech[s.node]?.person??appearances[s.node]?.[0];
 return <figure className={`story-scenery story-scenery-${scene}${s.battle?' story-scenery-battle':''}`}>
  <Art key={scene} src={`${root}/${scene}.webp`} className="story-scene-image"/>
  {lead&&<Art key={lead} src={`${root}/${lead}.webp`} className="story-scene-person"/>}
  <figcaption>{place}</figcaption>
 </figure>;
}

export function StoryCast({s}:{s:SceneState}){
 const {cast}=storyShot(s);
 if(!cast?.length)return null;
 return <ul className="story-cast" aria-label="此幕人物">{cast.map(id=><li key={id}><Portrait id={id}/>
  <span><b>{portraits[id].name}</b><small>{portraits[id].role}</small></span></li>)}</ul>;
}

export function splitStoryLine(node:string,line:string,index:number){
 const cue=speech[node];
 if(!cue||cue.line!==index)return null;
 // 只重新排版已存在的话，不改正文，也不把账本引文等误认成人物发言。
 const marker=cue.intro+'「',mark=line.indexOf(marker);
 const start=mark+cue.intro.length,end=line.indexOf('」',start+1);
 if(mark<0||end<0)return null;
 return {before:line.slice(0,start),quote:line.slice(start,end+1),after:line.slice(end+1),speaker:cue.person};
}

export function StorySpeaker({speaker,displayName}:{speaker:StoryPerson;displayName?:string}){
 const person=portraits[speaker];
 return <header className="story-speaker"><Portrait id={speaker}/><span><b>{displayName??person.name}</b><small>{person.role}</small></span></header>;
}

export function StoryLine({node,line,index}:{node:string;line:string;index:number}){
 const speech=splitStoryLine(node,line,index);
 if(!speech)return <p>{line}</p>;
 const {before,quote,after,speaker}=speech,person=portraits[speaker];
 return <>{before&&<p>{before}</p>}
  <blockquote className="story-dialogue" aria-label={`${person.name}的对白`}>
   <header><Portrait id={speaker}/><span><b>{person.name}</b><small>{person.role}</small></span></header>
   <p>{quote}</p>
  </blockquote>{after&&<p>{after}</p>}
 </>;
}
