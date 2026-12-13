import {arceusPlateSince,plateBurst,plateFor,plateJudgment,plateName,plateWard,ruleFor,stageRank,type FightStage,type Side,type SkillId} from '../lib/domain/pet-battle-rules';
import type {Studio} from '../lib/domain/pet-design';

const wardPercent=(stage:FightStage)=>Math.round((1-plateWard.factor[stageRank[stage]])*100);

/** 练习与技能面板共用本阶段的数字；卸下或改写原招时不承诺已失去的效果。 */
export function PlateGuide({stage,moves,studio}:{stage:FightStage;moves?:readonly string[];studio?:Studio}){
 const strike=stage==='baby'?'butt':'quake',name=stage==='baby'?'撞击':'制裁光砾';
 const active=(id:string)=>(!moves||moves.includes(id))&&!studio?.edits['arceus/'+id]?.replace;
 return <div aria-label="五方创世碑"><h4>五方创世碑</h4>
  {!active('jade')?<p className="pet-note">带上原招「万象石板」才能唤醒石板。</p>:<>
   <p className="pet-note">对火唤水滴，对水唤雷电，对雷唤大地，对土唤蓝天，对风唤火球。每场定系一次，换宠不重选。圣灵与无五行首领不触发。</p>
   <p className="pet-note"><b>破障</b>　{active(strike)?<>唤醒后「{name}」首次命中伤害 ×{plateBurst[stageRank[stage]]}，穿过护体和白泽图减伤。失手、闪避或免伤时保留。</>:<>带上原招「{name}」才可触发。</>}</p>
   <p className="pet-note"><b>石板护身</b>　石板克制对手时，对方的破妄和单击倍率 ≥{plateWard.threshold} 的重击减伤 {wardPercent(stage)}%，不免疫控制。</p>
  </>}
 </div>;
}

/** 仅展示当前对手和本场快照可触发的效果。 */
export function plateHint(me:Side,foe:Side,id:SkillId,v:number){
 if(v<arceusPlateSince||me.f.kind!=='arceus'||ruleFor(me.f,id,v)?.replace)return '';
 if(id==='jade'){
  if(me.plate)return '已定系 · 仅刷新防御';
  const plate=plateFor(foe,v);
  return plate?'将唤醒'+plateName[plate]+' · 转为'+plate+'系':'仅加防，保留唤醒机会';
 }
 if(plateJudgment(me,id,v))return me.plateReady?'破障 · 命中 ×'+plateBurst[stageRank[me.f.stage]]:'破障已用';
 return '';
}
