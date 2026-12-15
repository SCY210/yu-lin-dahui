import type {PetRecord} from './domain/pet-catalog';
import {petLevelOf,petInfo} from './domain/pet-catalog';
import {withoutScrolls} from './domain/pet-practice-books';
import {fightLearning} from './domain/pet-skills';
import {activeCapture} from './domain/pet-capture-rules';
import {petStage} from './domain/pets';
import {natureOf,petNatures} from './domain/pet-natures';
import {healAt,type Studio} from './domain/pet-design';
import {battleRulesVersion as v,artPower,isArt,moveHealShare,movePower,movesOf,petDefense,petStats,ruleFor,skillEffectId,skillLevelOf,skillsAt,type Skill} from './domain/pet-battle-rules';
import type {Move,RosterPet} from './domain/tarn';

/** 只从本人的灵宠记录读取。副本快照只保留战斗数字、招式和展示信息。 */
export function tarnPet(p:PetRecord,studio?:Studio,now=Date.now()):RosterPet|null{
 const stage=petStage(p),kind=p.kind;
 if(stage==='egg'||!petInfo(kind)||activeCapture(p,now))return null;
 const level=petLevelOf(p),nature=natureOf(p),traits=petNatures[nature];
 const stats=petStats(kind,stage,level,petDefense(kind,stage,level),nature);
 const f={kind,stage,level,...withoutScrolls(fightLearning(p,stage,studio))};
 function convert(m:Skill):Move{
  const id=m.id,lv=skillLevelOf(f,id),rule=ruleFor(f,id,v);
  const art=isArt(id)&&!id.startsWith('art_')?artPower(id,lv,v,kind,f.stage):undefined;
  const heal=healAt(rule,lv)??(rule?.replace?0:(art?.heal??moveHealShare(id,lv,v,kind)??0));
  return {id,name:m.name,lv,cd:m.cd,power:+(movePower(f,id,v,true)??0).toFixed(4),heal:+heal.toFixed(5),
   effect:skillEffectId(id)==='rebirth'?'rebirth':rule?.replace?'':skillEffectId(id),status:rule?.status};
 }
 const moves=movesOf(f).map(convert);
 if(!moves.length)return null;
 return {id:p.id,kind,stage,name:p.name||petInfo(kind)!.label,level,...stats,
  moves,basic:convert(skillsAt(kind,stage)[0]),crit:traits.crit||0,speed:traits.spd||0};
}
