import type {BattleHit,Side,Skill,StrikeOptions} from './pet-battle-rules';
import {speedUnits} from './pet-initiative';

export const shanhaiWardSince=53;
const bone=[60,25],frost=[25,15];
const names={taowu:'逆骨',fuzhu:'霜镜'};

/** 只增补相应原招的说明。调校完全替换该招时，沿用调整后的说明，不再触发。 */
export function wardSkill(s:Skill):Skill{
 if(s.id==='twRush')return {...s,effect:s.effect+'。化形同带背水、万山不退：更快对手的首道进攻秘术直伤减 '+bone[0]+'%，犀冲代价未收回时可再挡一道，减 '+bone[1]+'%。护体时不触发，换宠不重置'};
 if(s.id==='veil')return {...s,effect:s.effect+'。化形携带时获得霜镜：无视防御的直接伤害、连击第二段起的伤害，前两招分别减 '+frost[0]+'%、'+frost[1]+'%，遇秘术减伤比例翻倍。护体时不触发，换宠不重置，首领战除外'};
 return s;
}
export function wardStatus(p:Side){
 if(p.wardUses===undefined||p.wardUses>=bone.length)return '';
 if(p.f.kind==='taowu'&&p.wardUses===1&&!p.myth?.stake)return '逆骨待犀冲';
 return (p.f.kind==='taowu'?names.taowu:names.fuzhu)+'余 '+(bone.length-p.wardUses)+' 次';
}

type Strike=(power:number,opts?:StrikeOptions)=>BattleHit;
/** 由一次出招创建，命中后才记一次。只减直接伤害，不额外掷骰，不清负面状态。
 * 余量存在每只战斗中灵宠身上；换入、换出与读取旧战报不重新充能。 */
export function shanhaiWard(me:Side,foe:Side,art:boolean,hits:BattleHit[],strike:Strike){
 const used=foe.wardUses;
 if(used===undefined||used>=bone.length||foe.guard)return;
 const rush=foe.f.kind==='taowu';
 if(rush&&(!art||speedUnits(me.spd)<=speedUnits(foe.spd)||(used===1&&!foe.myth?.stake)))return;
 const rate=rush?bone[used]:frost[used]*(art?2:1);
 let triggered=false;
 return {
  strike(power:number,opts?:StrikeOptions){
   const reduce=!opts?.breakWard&&(rush||opts?.ignoreDef||hits.length>0);
   const hit=strike(reduce?power*(1-rate/100):power,opts);
   if(reduce&&hit.damage>0)triggered=true;
   return hit;
  },
  finish(step:{note?:string}){
   if(!triggered)return;
   foe.wardUses=used+1;
   step.note=[step.note,(rush?names.taowu:names.fuzhu)+' · '+(rush?'秘术直伤':'穿防或连击后段')+'减 '+rate+'%（'+(used+1)+'/2）'].filter(Boolean).join('，');
  }
 };
}
