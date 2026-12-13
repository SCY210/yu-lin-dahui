import type {BattleHit} from '../domain/pet-battle-rules';

/** 对战结果由判定分支提供。旧房间只有 miss 时，除幻影明确触发外，不推断是谁导致的。 */
export function hitOutcome(h:BattleHit){
 if(h.immune)return 'immune';
 if(!h.miss)return 'hit';
 return h.missReason??(h.charm?'dodge':'unknown');
}

/** 用于文字战报，区分出招方和防守方。命中时由各页面补上伤害数字。 */
export function hitNotice(h:BattleHit,target='对方'){
 switch(hitOutcome(h)){
  case 'accuracy':return '失手';
  case 'dodge':return target+'闪避';
  case 'immune':return h.seal==='seal_void'?'虚无免伤':'透明免伤';
  case 'unknown':return '未命中';
  default:return null;
 }
}

/** 舞台飘字。失手标在出招方，闪避与免伤标在防守方。 */
export function hitMark(h:BattleHit,by:0|1){
 const note=hitNotice(h,'');
 const side:0|1=hitOutcome(h)==='accuracy'?by:by===0?1:0;
 return {side,text:note??`${h.plateGuard?'护身 ':''}-${h.damage}`,tone:note?'miss':h.crit?'crit':'hit'};
}
