import type {BattleStep,FightStage,Side,SkillId} from './pet-battle-rules';
import type {SkillSheet} from './pet-design';

/** 月相只在本场生效。没有这个字段的旧房间、首领和不满足配招的月兔都按原招式结算。 */
export const moonPhase={since:65,power:1.85} as const;
export type MoonPhase={qinghui?:true;yuehua?:true;watching?:true};
type Step=Pick<BattleStep,'hits'|'note'>;
type Pet=Pick<Side,'moon'>;
const ready=(m:MoonPhase)=>m.qinghui&&m.yuehua;
const append=(step:Step,text:string)=>{step.note=[step.note,text].filter(Boolean).join('，')};
const trio=['lull','mend','fullmoon'] as const;
const tailored=(sheet?:SkillSheet)=>trio.some(id=>sheet?.[id]?.replace)||sheet?.fullmoon?.power!==undefined||sheet?.fullmoon?.power5!==undefined;
export const moonEquipped=(moves:readonly SkillId[],sheet?:SkillSheet)=>trio.every(id=>moves.includes(id))&&!tailored(sheet);

/** 月华沿用一回合半伤。若原本已有同等护体，本招没有额外提供减伤，不能借它盖印。 */
export function armMoonWard(me:Side){
 if(me.moon&&!me.guard&&!me.moon.yuehua)me.moon.watching=true;
}
/** 只在直击结算前调用；最低 1 点、四舍五入和剩余气血上限都可能使实际减免为零。 */
export function recordMoonWard(foe:Side,incoming:number,damage:number){
 if(foe.moon?.watching&&foe.guard&&damage>0&&damage<Math.min(foe.hp,Math.round(incoming)))foe.moon.yuehua=true;
}
/** 清辉原来在落空时也可能写入弱化；要命中并在净化判定后仍成功施加，不能单看记录。 */
export function finishMoon(me:Side,foe:Side,effect:SkillId,step:Step){
 if(me.moon&&!me.moon.qinghui&&effect==='lull'&&foe.hp>0&&foe.weak>0&&step.hits?.some(h=>h.damage>0)){
  me.moon.qinghui=true;
  append(step,ready(me.moon)?'获得清辉印，下次满月强化':'获得清辉印');
 }
 if(foe.moon?.watching&&foe.moon.yuehua){
  delete foe.moon.watching;
  append(step,ready(foe.moon)?'对方获得月华印，下次满月强化':'对方获得月华印');
 }
}
/** 仅在满月通过跳过、控制和替换检查后调用。整招确已打出，即使随后被躲开也耗印。 */
export function spendMoon(me:Side,step:Step&{name?:string}){
 if(!me.moon||!ready(me.moon))return;
 me.moon={};
 // 复活会使用这一击的备注栏；双印写在本次招式显示名里，涅槃、回溯和强化可同时读到。
 step.name='满月·双印';
 append(step,'月相·消耗双印，满月基础 ×'+moonPhase.power);
 return moonPhase.power;
}
export function moonStatus({moon:m}:Pet){
 if(!m)return '';
 return ready(m)?'月相 · 下次满月强化':m.qinghui?'月相 · 清辉印':m.yuehua?'月相 · 月华印':'月相 · 未集印';
}
export const empoweredMoon=({moon:m}:Pet,id:SkillId)=>id==='fullmoon'&&!!m&&!!ready(m);
export function moonHint({moon:m}:Pet,id:SkillId,training=1){
 if(!m)return '';
 if(id==='fullmoon')return ready(m)?'消耗双印 · 基础 ×'+moonPhase.power+(training!==1?' · 修炼后 ×'+Number((training*moonPhase.power).toFixed(5)):''):!m.qinghui&&!m.yuehua?'尚缺双印':m.qinghui?'缺月华印':'缺清辉印';
 if(id==='lull'&&!m.qinghui)return '命中且削攻，得清辉印';
 if(id==='mend'&&!m.yuehua)return '护住直击，得月华印';
 return '';
}
export function moonGuide(stage:FightStage,moves:readonly SkillId[]|undefined,sheet?:SkillSheet){
 if(stage!=='ascend')return '化形后，同时携带清辉、月华和满月，解锁月相。';
 if(tailored(sheet))return '本命招式已替换或满月倍率已调校，按调校结果出招，月相暂不生效。';
 if(moves&&!moonEquipped(moves))return '未激活。需同时携带清辉、月华和满月。想带一本秘术，可以换下软拍。';
 return '清辉命中并削攻，得清辉印。月华护体实际挡下直击伤害，得月华印。每种限一枚，先后不限。集齐后，下次满月基础从 ×1.5 升至 ×'+moonPhase.power+'，照常计算修炼加成。打出即消耗，落空也算；换下月兔清空。首领战不生效。';
}
