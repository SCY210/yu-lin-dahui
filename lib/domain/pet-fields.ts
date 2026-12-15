/** 斗法场地（docs/PET_FIELDS.md，斗法规则第 72 版起）：每场普通斗法、团体斗法、自己出招和约战开打时抽一块场地，
 * 按招式属性加减伤害，按灵宠属性给回合结束时的环境效果。首领战、落羽潭、剧情和每日副本不用场地。
 * 这里只放纯函数：场地在服务端开战时抽好，和种子、规则版本一起存进战报，回放时原样传回引擎。 */
export const fieldSince=72;

export type FieldElement='火'|'水'|'雷'|'风'|'土';
export const fieldIds=['plain','lava','tide','thunder','gale','earth','battlefield','mist','leyline','moonlit','chaos','tribulation'] as const;
export type FieldId=typeof fieldIds[number];
export type FieldTier='plain'|'element'|'special'|'rare';
export type FieldInfo={id:FieldId;name:string;tier:FieldTier;/** 默认出现权重（合计 100） */weight:number;
 /** 这一系的招式增伤 */boost?:FieldElement;/** 这一系的招式减伤 */nerf?:FieldElement;/** 一句话说明，教程、战报和约战房间共用 */note:string};

/** 数值集中在这里，平衡模拟（scripts/pet-field-sim.ts）只改这一处。 */
export const fieldTune={
 boost:1.06,nerf:0.95,
 lavaScorch:0.01,lavaBurn:1.2,
 tideHeal:0.01,tideBurn:0.75,
 thunderEvery:3,thunderStrike:0.03,
 galeDodge:0.05,
 earthDefense:1.06,earthWard:0.97,
 battleDamage:1.08,battleCrit:0.04,
 mistMiss:0.08,mistDodge:0.08,
 leyHeal:0.01,
 moonCrit:-0.04,moonHeal:0.02,
 tribulationFrom:10,tribulationStep:0.02,
 /** 熔岩、灵潭、灵脉、月华的环境效果只在前几回合有，天雷最多劈几次：拖得越久的对局越不该被场地左右 */tickRounds:10,thunderStrikes:4,
} as const;

const t=fieldTune,pct=(x:number)=>Math.round(x*100)+'%';
export const fields:Record<FieldId,FieldInfo>={
 plain:{id:'plain',name:'平地',tier:'plain',weight:12,note:'没有任何场地效果'},
 lava:{id:'lava',name:'熔岩炎狱',tier:'element',weight:12,boost:'火',nerf:'水',note:`火招 +${pct(t.boost-1)}，水招 -${pct(1-t.nerf)}；前 ${t.tickRounds} 回合每回合结束非火系灵宠灼伤 ${pct(t.lavaScorch)} 气血；灼烧伤害 ×${t.lavaBurn}`},
 tide:{id:'tide',name:'碧波灵潭',tier:'element',weight:12,boost:'水',nerf:'火',note:`水招 +${pct(t.boost-1)}，火招 -${pct(1-t.nerf)}；前 ${t.tickRounds} 回合每回合结束水系灵宠回 ${pct(t.tideHeal)} 气血；灼烧伤害 ×${t.tideBurn}`},
 thunder:{id:'thunder',name:'九霄雷池',tier:'element',weight:12,boost:'雷',nerf:'土',note:`雷招 +${pct(t.boost-1)}，土招 -${pct(1-t.nerf)}；每 ${t.thunderEvery} 回合天雷落下（最多 ${t.thunderStrikes} 次），非雷系灵宠各掉 ${pct(t.thunderStrike)} 气血`},
 gale:{id:'gale',name:'青冥风谷',tier:'element',weight:12,boost:'风',nerf:'雷',note:`风招 +${pct(t.boost-1)}，雷招 -${pct(1-t.nerf)}；风系灵宠有 ${pct(t.galeDodge)} 机会闪开直接攻击`},
 earth:{id:'earth',name:'厚土荒原',tier:'element',weight:12,boost:'土',nerf:'风',note:`土招 +${pct(t.boost-1)}，风招 -${pct(1-t.nerf)}；全场防御 +${pct(t.earthDefense-1)}；土系灵宠受到的伤害 -${pct(1-t.earthWard)}`},
 battlefield:{id:'battlefield',name:'古战场',tier:'special',weight:6,note:`煞气冲天：所有伤害 +${pct(t.battleDamage-1)}，会心率 +${pct(t.battleCrit)}`},
 mist:{id:'mist',name:'迷雾幽林',tier:'special',weight:6,note:`失手率升到 ${pct(t.mistMiss)}；潜伏、声东击西这类不是必定闪避的招，成功率 +${pct(t.mistDodge)}`},
 leyline:{id:'leyline',name:'灵脉福地',tier:'special',weight:6,note:`前 ${t.tickRounds} 回合每回合结束双方各回 ${pct(t.leyHeal)} 气血；秘术冷却 -1`},
 moonlit:{id:'moonlit',name:'月华灵台',tier:'special',weight:6,note:`会心率 ${pct(t.moonCrit)}；前 ${t.tickRounds} 回合每回合结束气血比例较低的一方回 ${pct(t.moonHeal)} 气血`},
 chaos:{id:'chaos',name:'五行逆乱',tier:'rare',weight:2,note:'五行克制倒过来：原来克制变成被克，被克变成克制'},
 tribulation:{id:'tribulation',name:'天劫之地',tier:'rare',weight:2,note:`第 ${t.tribulationFrom} 回合起天雷越劈越狠，每回合结束双方各掉 ${pct(t.tribulationStep)}、${pct(t.tribulationStep*2)}、${pct(t.tribulationStep*3)}……气血`},
};
export const isFieldId=(x:unknown):x is FieldId=>typeof x==='string'&&(fieldIds as readonly string[]).includes(x);
/** 开战版本和保存的场地一起看：旧版本、没存或不认识的场地都是平地。 */
export const fieldAt=(field:unknown,v:number):FieldId=>v>=fieldSince&&isFieldId(field)?field:'plain';

/** 宗主设置（settings.petFields）：总开关、各场地权重、指定一段时间固定一块场地。 */
export type FieldSettings={off?:boolean;weights?:Partial<Record<FieldId,number>>;fixed?:{field:FieldId;until:number}};
export const fieldWeight=(id:FieldId,set?:FieldSettings)=>{const w=set?.weights?.[id];return typeof w==='number'&&Number.isFinite(w)&&w>=0?w:fields[id].weight};
/** 抽场地用和战斗分开的随机数，不改变战斗本身的随机序列。 */
export function pickField(seed:number,now:number,set?:FieldSettings):FieldId{
 if(set?.off)return 'plain';
 if(set?.fixed&&now<set.fixed.until&&isFieldId(set.fixed.field))return set.fixed.field;
 const total=fieldIds.reduce((n,id)=>n+fieldWeight(id,set),0);
 if(total<=0)return 'plain';
 // 和斗法本身的随机数分开：种子先打散（murmur3 收尾），相邻种子也抽得开
 let h=Math.imul((seed^0x9e3779b9)>>>0,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;
 let r=(h>>>0)/4294967296*total;
 for(const id of fieldIds){r-=fieldWeight(id,set);if(r<0)return id}
 return 'plain';
}

type Els=readonly string[];
const has=(els:Els,e?:FieldElement)=>!!e&&els.includes(e);
/** 这一击的伤害倍数：按出招的属性（普通攻击没有属性，不吃增减），古战场全加，厚土荒原土系挨打少掉。 */
export function fieldStrike(field:FieldId,moveEls:Els,foeEls:Els){
 const f=fields[field];let m=1;
 if(has(moveEls,f.boost))m*=t.boost;else if(has(moveEls,f.nerf))m*=t.nerf;
 if(field==='battlefield')m*=t.battleDamage;
 if(field==='earth'&&foeEls.includes('土'))m*=t.earthWard;
 return m;
}
export const fieldDefense=(field:FieldId)=>field==='earth'?t.earthDefense:1;
export const fieldMiss=(field:FieldId,base:number)=>field==='mist'?Math.max(base,t.mistMiss):base;
export const fieldCrit=(field:FieldId)=>field==='battlefield'?t.battleCrit:field==='moonlit'?t.moonCrit:0;
/** 不是必定的闪避（潜伏 60%、声东击西 75% 一类）在迷雾里更容易成功。 */
export const fieldDodgeOdds=(field:FieldId,odds:number)=>field==='mist'&&odds<1?Math.min(1,odds+t.mistDodge):odds;
/** 青冥风谷：风系挨直接攻击时另有一次闪避机会；需要掷骰时才掷。 */
export const fieldGaleDodge=(field:FieldId,foeEls:Els)=>field==='gale'&&foeEls.includes('风')?t.galeDodge:0;
export const fieldInverts=(field:FieldId)=>field==='chaos';
export const fieldBurn=(field:FieldId)=>field==='lava'?t.lavaBurn:field==='tide'?t.tideBurn:1;
export const fieldCooldown=(field:FieldId,cd:number,art:boolean)=>field==='leyline'&&art&&cd>1?cd-1:cd;

export type FieldTick={damage?:number;heal?:number;name:string};
/** 回合结束（约战是这一方自己出完一招）时环境对场上一只灵宠的作用。round 从 1 数；low 表示它的气血比例比对方低。 */
export function fieldTick(field:FieldId,els:Els,round:number,body:number,low:boolean):FieldTick|undefined{
 const amount=(share:number)=>Math.max(1,Math.round(body*share)),early=round<=t.tickRounds;
 switch(field){
  case 'lava':return !early||els.includes('火')?undefined:{damage:amount(t.lavaScorch),name:'熔岩灼身'};
  case 'tide':return early&&els.includes('水')?{heal:amount(t.tideHeal),name:'灵潭润泽'}:undefined;
  case 'thunder':return round%t.thunderEvery===0&&round<=t.thunderEvery*t.thunderStrikes&&!els.includes('雷')?{damage:amount(t.thunderStrike),name:'九霄天雷'}:undefined;
  case 'leyline':return !early?undefined:{heal:amount(t.leyHeal),name:'灵脉滋养'};
  case 'moonlit':return early&&low?{heal:amount(t.moonHeal),name:'月华眷顾'}:undefined;
  case 'tribulation':return round>=t.tribulationFrom?{damage:amount(t.tribulationStep*(round-t.tribulationFrom+1)),name:'天劫雷罚'}:undefined;
  default:return undefined;
 }
}
/** 这只灵宠在这块场地是得利、吃亏还是没影响（换宠提示用，只看灵宠自己的属性，不细算每一招）。 */
export function fieldLean(field:FieldId,els:Els):'good'|'bad'|undefined{
 const f=fields[field];
 if(has(els,f.boost)||field==='tide'&&els.includes('水')||field==='earth'&&els.includes('土')||field==='gale'&&els.includes('风'))return 'good';
 if(has(els,f.nerf))return 'bad';
 return undefined;
}
