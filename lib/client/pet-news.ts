import {petInfo} from '../domain/pet-catalog';
import {ropeOf} from '../domain/pet-capture-rules';

/** 灵宠战报弹窗 (docs/PET_BATTLE.md): what happened to this member's pets while they were away — someone challenged one,
 * knocked it out, threw a 缚灵索 after it or rescued a pet held here. Only battles fought against them (they started the
 * others themselves) that are newer than when they last looked (`seenAt`, set by petBattleSeen). */
type Side={kind:string;name:string};
export type NewsLog={id:string;at:number;side:0|1;winner:0|1;knockout:boolean;fine?:number;rescue?:string;attacker:Side;defender:Side;attackerName:string;rope?:{result:'caught'|'broke'|'ward'|'taken';at:number;kind?:string;petId?:string}|null;
 /** 团体斗法（2026-12-11） */team?:{attackers:readonly Side[];defenders:readonly (Side&{petId:string})[];ends:readonly [readonly number[],readonly number[]]}};
export type PetNewsLine={id:string;at:number;won:boolean;text:string};
const label=(kind:string)=>petInfo(kind)?.label??'灵宠';

export function petNews(battle:{battles:readonly NewsLog[];seenAt?:number}|undefined):PetNewsLine[]{
 if(!battle)return [];
 const seen=battle.seenAt??0;
 return battle.battles.filter(b=>b.side===1&&Math.max(b.at,b.rope?.at??0)>seen).map(b=>{
  const won=b.winner===1,mine=b.defender.name||label(b.defender.kind);
  if(b.team){
   // 团体斗法: how many came, how many of one's own fell, and which one a rope went after
   const fell=b.team.ends[1].filter(x=>x<=0).length,roped=b.team.defenders.find(x=>x.petId===b.rope?.petId),parts=[`${b.attackerName||'道友'}派 ${b.team.attackers.length} 只灵宠来团体挑战你`,
    won?(fell?`你赢了，倒下 ${fell} 只`:'你全胜守住了'):`你输了，倒下 ${fell} 只`];
   if(b.rope){const n=ropeOf(b.rope.kind).name,pet=roped?(roped.name||label(roped.kind)):'灵宠';parts.push(b.rope.result==='taken'?`${pet}被${n}夺走，永久归对方所有`:b.rope.result==='caught'?`${pet}被${n}捆走了，押在对方座下`:b.rope.result==='ward'?`${n}被护主符挡下`:`${n}被挣断了`)}
   return {id:b.id,at:Math.max(b.at,b.rope?.at??0),won:won&&b.rope?.result!=='caught'&&b.rope?.result!=='taken',text:parts.join('，')};
  }
  const parts=[`${b.attackerName||'道友'}派${label(b.attacker.kind)}${b.rescue?'来营救，':'来'}挑战你的${mine}`];
  parts.push(b.rescue?(won?'守住了':'被对方救走了'):won?(b.knockout?'你赢了，还把对方打到重伤':'你守住了'):(b.knockout?'你的灵宠被打到重伤':'你的灵宠输了'));
  if(!won&&b.fine)parts.push(`扣了 ${b.fine} 灵兽币`);
  if(b.rope){const n=ropeOf(b.rope.kind).name;parts.push(b.rope.result==='taken'?`被${n}夺走，永久归对方所有`:b.rope.result==='caught'?`被${n}捆走了，押在对方座下`:b.rope.result==='ward'?`${n}被护主符挡下`:`${n}被挣断了`)}
  return {id:b.id,at:Math.max(b.at,b.rope?.at??0),won:won&&b.rope?.result!=='caught'&&b.rope?.result!=='taken',text:parts.join('，')};
 }).sort((x,y)=>y.at-x.at);
}

/** 斗法回放或缚灵索结算正开着：战报弹窗等它关了再弹，免得两个窗口叠在一起（2026-12-11）。 */
let replaysOpen=0;const replayListeners=new Set<()=>void>();
export const replayOpenNow=()=>replaysOpen>0;
export function subscribeReplayOpen(f:()=>void){replayListeners.add(f);return ()=>{replayListeners.delete(f)}}
/** Call on mount of a replay dialog; the returned function on unmount. */
export function holdReplayOpen(){replaysOpen++;replayListeners.forEach(f=>f());let done=false;return ()=>{if(done)return;done=true;replaysOpen--;replayListeners.forEach(f=>f())}}
