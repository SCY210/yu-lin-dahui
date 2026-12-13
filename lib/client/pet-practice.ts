import {petMaxLevel} from '../domain/pet-catalog';
import {battleInfo as petInfo,isTrialKind,type BattleKind as PetKind} from '../domain/pet-trial';
import {isMyth} from '../domain/pet-myths';
import {artSlots,artsFor,skillsAt,skillMaxLevel,loadoutSize,isArt,movesOf,petMaxHp,petDefense,snapshotSkills,type ArtId,type FightStage,type SkillId} from '../domain/pet-battle-rules';
import type {Studio} from '../domain/pet-design';
import type {NatureId} from '../domain/pet-natures';
import type {DuelFighter} from '../domain/pet-duel-rules';

/** 练习只用本机副本。没有球友标识、钱包、战绩或结算入口。 */
export type PracticePet={
 kind:PetKind;stage:FightStage;level:number;nature:NatureId;practiceMyth?:true;learned?:ArtId[];
 skills:Partial<Record<SkillId,number>>;moves:SkillId[];
};
export type PracticeTeams=[PracticePet[],PracticePet[]];
export type PracticeSize=1|2|3;

export const trialOriginals=['dijiang','bifang','fuzhu'] as const;
export function practicePet(kind:PetKind,stage:FightStage,level:number,nature:NatureId='calm',trial=isTrialKind(kind)):PracticePet{
 const useTrial=trial&&isMyth(kind);
 return {kind,stage,level,nature,...(useTrial?{practiceMyth:true}:{}),skills:{},moves:skillsAt(kind,stage,undefined,useTrial).map(s=>s.id)};
}
export const practiceSkills=(p:PracticePet)=>skillsAt(p.kind,p.stage,undefined,p.practiceMyth);

/** 与正式斗法一样处理本命技能、五行秘术和当前可用的自制秘术。 */
export function practiceOptions(p:PracticePet,studio?:Studio){
 const own=practiceSkills(p).map(s=>s.id);
 const arts=artSlots[p.stage]?artsFor(p.kind,studio,p):[];
 return [...own,...arts].map(id=>{
  const selected=isArt(id)?[id]:[];
  const sheet=snapshotSkills(p.kind,p.stage,selected,studio);
  // 以这招作为首选，拿到引擎调校过的名称、冷却和效果。
  return movesOf({...p,sheet,arts:selected,moves:[id]}).find(s=>s.id===id)!;
 });
}

export function selectionIssue(p:PracticePet,studio?:Studio){
 if(!Number.isInteger(p.level)||p.level<1||p.level>petMaxLevel)return '等级须在 1 到 '+petMaxLevel+' 之间';
 const own=practiceSkills(p),arts=artsFor(p.kind,studio,p);
 const chosen=new Set(p.moves);
 if(chosen.size!==p.moves.length||chosen.size>loadoutSize)return '技能不能重复，最多带 '+loadoutSize+' 招';
 if(p.moves.some(id=>!own.some(m=>m.id===id)&&!(isArt(id)&&arts.includes(id))))return '招式已变更，请重置配招';
 if(p.moves.filter(isArt).length>artSlots[p.stage])return '秘术超出当前形态的携带上限';
 // 引擎会自动补齐未占满的格子。练习时先要求选齐，确保实战不会多出没选的招。
 const needed=Math.min(loadoutSize,own.length+p.moves.filter(isArt).length);
 if(p.moves.length<needed)return '还需选 '+(needed-p.moves.length)+' 招';
 return '';
}

export function practiceFighter(p:PracticePet,id:string,studio?:Studio):DuelFighter{
 const issue=selectionIssue(p,studio);
 if(issue)throw new Error(issue);
 const {kind,stage,level,nature}=p,arts=p.moves.filter(isArt);
 const max=petMaxHp(kind,stage,level),sheet=snapshotSkills(kind,stage,arts,studio);
 const skills:PracticePet['skills']={};
 for(const [key,value] of Object.entries(p.skills)){
  if(value!==undefined&&Number.isInteger(value)&&value>=1&&value<=skillMaxLevel)skills[key as SkillId]=value;
 }
 return {kind,stage,level,nature,...(p.practiceMyth?{practiceMyth:true as const}:{}),petId:id,name:petInfo(kind)!.label,moves:[...p.moves],skills,
  arts,sheet,defense:petDefense(kind,stage,level),hp:max,max};
}

export function practiceLineups(teams:PracticeTeams,size:PracticeSize,studio?:Studio):[DuelFighter[],DuelFighter[]]{
 const lineup=(side:0|1)=>teams[side].slice(0,size).map((p,i)=>practiceFighter(p,'practice-'+side+'-'+i,studio));
 if(![1,2,3].includes(size)||teams.some(team=>team.length<size))throw new Error('双方需选好相同数量的灵宠');
 return [lineup(0),lineup(1)];
}
