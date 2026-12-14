import {isPetKind,petMaxLevel,type PetBattleLog,type PetBattleSide} from '../domain/pet-catalog';
import {battleInfo as petInfo,isTrialKind,type BattleKind as PetKind} from '../domain/pet-trial';
import {isMyth} from '../domain/pet-myths';
import {canTryScroll,doubleProtection,openScrolls,scrollConflict,scrollSkill} from '../domain/pet-practice-books';
import {artKindFactor,artSlots,artsFor,battleRulesVersion,replayableFrom,skillsAt,skillLevelOf,skillMaxLevel,loadoutSize,isArt,movesOf,petMaxHp,petDefense,snapshotSkills,type ArtId,type FightStage,type SkillId} from '../domain/pet-battle-rules';
import {crafted,editKey,type SkillSheet,type Studio} from '../domain/pet-design';
import {isNature,type NatureId} from '../domain/pet-natures';
import type {DuelFighter} from '../domain/pet-duel-rules';

/** 练习只用本机副本。没有球友标识、钱包、战绩或结算入口。 */
export type PracticePet={
 kind:PetKind;stage:FightStage;level:number;nature:NatureId;practiceMyth?:true;learned?:ArtId[];history?:SkillSheet;archivedMoves?:SkillId[];
 skills:Partial<Record<SkillId,number>>;moves:SkillId[];
};
export type PracticeTeams=[PracticePet[],PracticePet[]];
export type PracticeSize=1|2|3;
export type PracticePreset={teams:[(PracticePet|undefined)[],(PracticePet|undefined)[]];size:PracticeSize;notes:string[]};

/** 只在这只练习副本上沿用战报确实保存的调校。不开业务接口，不覆盖当前宗门的配方。 */
export function practiceStudioFor(p:PracticePet,studio?:Studio):Studio|undefined{
 if(!p.history)return studio;
 const scoped:Studio={revision:studio?.revision??0,edits:{...studio?.edits},arts:{...studio?.arts},
  atlas:p.kind==='baize'?p.history.atlas:studio?.atlas,skin:p.kind==='axolotl'?p.history.skin:studio?.skin};
 // 战报没保存当时某招的调校，也是原配置的一部分，不能悄悄套用后来新增的改动。
 for(const id of p.archivedMoves??[])if(!crafted(id))delete scoped.edits[editKey(isArt(id)?'art':p.kind,id)];
 for(const [id,rule] of Object.entries(p.history)){
  if(!rule||id==='atlas'||id==='skin'||!('replace' in rule))continue;
  if(crafted(id)){if('name' in rule)scoped.arts[id]={...rule,active:true}}
  else scoped.edits[editKey(isArt(id)?'art':p.kind,id)]=rule;
 }
 return scoped;
}

export const trialOriginals=['dijiang','bifang','fuzhu'] as const;
export function practicePet(kind:PetKind,stage:FightStage,level:number,nature:NatureId='calm',trial=isTrialKind(kind)):PracticePet{
 const useTrial=trial&&isMyth(kind);
 return {kind,stage,level,nature,...(useTrial?{practiceMyth:true}:{}),skills:{},moves:skillsAt(kind,stage,undefined,useTrial).map(s=>s.id)};
}
export const practiceSkills=(p:PracticePet)=>skillsAt(p.kind,p.stage,undefined,p.practiceMyth);

/** 与正式斗法一样处理本命技能、五行秘术和当前可用的自制秘术。 */
export function practiceOptions(p:PracticePet,studio?:Studio){
 studio=practiceStudioFor(p,studio);
 const own=practiceSkills(p).map(s=>s.id);
 const arts=artSlots[p.stage]?artsFor(p.kind,studio,p):[];
 return [...own,...arts].map(id=>{
  const selected=isArt(id)?[id]:[];
  const sheet=snapshotSkills(p.kind,p.stage,selected,studio);
  // 以这招作为首选，拿到引擎调校过的名称、冷却和效果。
  return movesOf({...p,sheet,arts:selected,moves:[id]}).find(s=>s.id===id)!;
 });
}

/** 单列演武限定招；战报导入仍只认 practiceOptions 的正式快照。 */
export const practiceArt=(id:SkillId)=>isArt(id)||canTryScroll(id);
export function practiceTrialOptions(p:PracticePet,studio?:Studio){
 const regular=practiceOptions(p,studio);
 if(!artSlots[p.stage])return regular;
 return [...regular,...openScrolls.map(id=>scrollSkill(id,skillLevelOf(p,id),artKindFactor[p.kind]??1))];
}
export function fitsPracticeArts(moves:readonly SkillId[],stage:FightStage){
 return moves.filter(practiceArt).length<=artSlots[stage]&&!doubleProtection(moves);
}

export function selectionIssue(p:PracticePet,studio?:Studio){
 if(!Number.isInteger(p.level)||p.level<1||p.level>petMaxLevel)return '等级须在 1 到 '+petMaxLevel+' 之间';
 const own=practiceSkills(p),arts=artsFor(p.kind,practiceStudioFor(p,studio),p);
 const chosen=new Set(p.moves);
 if(chosen.size!==p.moves.length||chosen.size>loadoutSize)return '技能不能重复，最多带 '+loadoutSize+' 招';
 if(p.moves.some(id=>!own.some(m=>m.id===id)&&!canTryScroll(id)&&!(isArt(id)&&arts.includes(id))))return '招式已变更，请重置配招';
 if(p.moves.filter(practiceArt).length>artSlots[p.stage])return '秘术超出当前形态的携带上限';
 if(doubleProtection(p.moves))return scrollConflict;
 // 引擎会自动补齐未占满的格子。练习时先要求选齐，确保实战不会多出没选的招。
 const needed=Math.min(loadoutSize,own.length+p.moves.filter(practiceArt).length);
 if(p.moves.length<needed)return '还需选 '+(needed-p.moves.length)+' 招';
 return '';
}

export function practiceFighter(p:PracticePet,id:string,studio?:Studio):DuelFighter{
 const issue=selectionIssue(p,studio);
 if(issue)throw new Error(issue);
 const {kind,stage,level,nature}=p,arts=p.moves.filter(isArt);
 const max=petMaxHp(kind,stage,level),sheet=snapshotSkills(kind,stage,arts,practiceStudioFor(p,studio));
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

/** 从已经有权查看的战报选取字段；不复制名字、账号或宠物编号、原血量、攻防倍率、首领数据或原种子。 */
export function practiceFromBattle(log:PetBattleLog,viewer:0|1,studio?:Studio):PracticePreset|undefined{
 if((viewer!==0&&viewer!==1)||!Number.isInteger(log.v)||log.v>battleRulesVersion||!log.attacker||!log.defender)return;
 const recorded=log.team?[log.team.attackers,log.team.defenders]:[[log.attacker],[log.defender]];
 const size=Math.max(...recorded.map(x=>x.length));
 if(size!==1&&size!==2&&size!==3)return;
 let missing=false,adjusted=false,withoutNature=false;
 const known=log.v>=replayableFrom;
 function copy(f:PetBattleSide):PracticePet|undefined{
  if(!isPetKind(f.kind)||!['baby','adult','ascend'].includes(f.stage)||!Number.isInteger(f.level)||f.level<1||f.level>petMaxLevel){missing=true;return}
  if(!isNature(f.nature))withoutNature=true;
  const base=practicePet(f.kind,f.stage,f.level,isNature(f.nature)?f.nature:'calm',false);
  if(!known){adjusted=true;return base}
  const played=movesOf(f,log.v).map(x=>x.id);
  if(!played.length){adjusted=true;return base}
  const prepared={...base,...(f.kind==='zhulong'?{learned:played.filter(isArt)}:{})};
  const history:SkillSheet={};
  if(f.kind==='baize'&&f.sheet?.atlas)history.atlas={...f.sheet.atlas};
  if(f.kind==='axolotl'&&f.sheet?.skin)history.skin={...f.sheet.skin};
  for(const id of played){const rule=f.sheet?.[id];if(rule)history[id]={...rule}}
  const p={...prepared,history,archivedMoves:played};
  const allowed=new Set(practiceOptions(p,studio).map(x=>x.id));
  const usable:SkillId[]=[];
  for(const id of played){
   if(!allowed.has(id)||usable.length>=loadoutSize||(isArt(id)&&usable.filter(isArt).length>=artSlots[p.stage])){adjusted=true;continue}
   usable.push(id);
  }
  if(selectionIssue({...p,moves:usable},studio)){
   adjusted=true;
   for(const id of base.moves)if(!usable.includes(id)&&usable.length<Math.min(loadoutSize,base.moves.length+usable.filter(isArt).length))usable.push(id);
  }
  if(selectionIssue({...p,moves:usable},studio))return base;
  return {...p,moves:usable,skills:Object.fromEntries(usable.filter(id=>played.includes(id)).map(id=>[id,skillLevelOf(f,id,log.v)]))};
 }
 const line=(i:0|1)=>{
  const fighters=recorded[i];
  // 未出场的对手备选不导入。老战报无上场标记时只确认首发。
  const copies=fighters.flatMap((f,k)=>{
   if(k!==0&&log.team?.played?.[i]?.[k]!==true){missing=true;return []}
   const candidate=copy(f);return candidate?[candidate]:[];
  });
  return Array.from({length:size},(_,i)=>copies[i]);
 };
 const teams:PracticePreset['teams']=[line(viewer),line(viewer===0?1:0)];
 if(!teams[0][0]||!teams[1][0])return;
 if(teams.some(t=>t.some(p=>!p)))missing=true;
 return {teams,size,notes:[
  ...(missing?['未上场或缺少记录的席位不复制，标有「演武替补」的灵宠是默认填入，可以更换。']:[]),
  ...(adjusted?['部分旧配招无法照搬，已保留可用招式并用本命招补齐。']:[]),
  ...(withoutNature?['没有性格记录的灵宠按平和配置。']:[]),
  ...(log.v!==battleRulesVersion?['这份战报不是当前规则；复盘按原规则，演武按当前规则。']:[]),
 ]};
}
