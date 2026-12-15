import type {Element,SkillId,Side} from './pet-battle-rules';
import type {PetKind} from './pet-catalog';

export const studioSince=46;
export const statuses={
 none:'无附加状态',burn:'灼烧',poison:'中毒',stun:'麻痹',ice:'冰封',weak:'攻击降低 20%',guard:'受伤减半',armor:'防御提高 40%',dodge:'闪避下一击',charge:'下一击蓄力',cleanse:'净化异常',charm:'魅惑'
} as const;
export const triggers={
 cast:'出招时',hit:'命中时',crit:'会心时',low:'自身气血不高于',execute:'对方气血不高于',guarded:'对方护体或加防时',full:'白泽图满时',immune:'整招被免疫时',miss:'整招落空时（失手或被闪避）'
} as const;
export const artElements=['通用','风','火','水','雷','土','圣灵'] as const;
export type CraftedId=`art_${string}`;
export const crafted=(id:string):id is CraftedId=>/^art_[0-9a-f]{32}$/.test(id);
export type Design={
 replace:boolean;power?:number;power5?:number;heal?:number;heal5?:number;drain?:number;
 bonus?:number;cool?:number;crit?:number;hits?:number;pierce?:boolean;status?:keyof typeof statuses;
 turns?:number;trigger?:keyof typeof triggers;threshold?:number;chance?:number;
};
export type Recipe=Design&{name:string;element:Element|'通用';active:boolean};
export type AtlasSettings={opening:number;ward:number;burst:number;pierce:number;immuneHeal:number;observe:boolean};
export type SkinSettings={threshold:number;heal:number};
export const atlasDefaults:AtlasSettings={opening:1,ward:15,burst:35,pierce:50,immuneHeal:20,observe:true};
export const skinDefaults:SkinSettings={threshold:50,heal:10};
export type Studio={atlas?:AtlasSettings;skin?:SkinSettings;revision:number;edits:Record<string,Design>;arts:Record<CraftedId,Recipe>};
export type SkillSheet=Partial<Record<SkillId,Design|Recipe>>&Pick<Studio,'atlas'|'skin'>;
export const editKey=(kind:PetKind|'art',id:string)=>kind+'/'+id;
export const timed=(status:keyof typeof statuses)=>['burn','poison','weak','guard','armor','charm'].includes(status);
export const hostile=(status:keyof typeof statuses)=>['burn','poison','weak','ice','stun','charm'].includes(status);
export const atLevel=(start:number|undefined,end:number|undefined,level:number)=>start===undefined?undefined:
 Math.round((start+((end??start)-start)*(level-1)/4)*10000)/10000;
export const damageAt=(rule:Design|undefined,level:number)=>atLevel(rule?.power,rule?.power5,level);
export const healAt=(rule:Design|undefined,level:number)=>{
 const n=atLevel(rule?.heal,rule?.heal5,level);
 return n===undefined?undefined:n/100;
};
export function describeDesign(rule:Design,level:number){
 const attack=damageAt(rule,level),heal=atLevel(rule.heal,rule.heal5,level);
 const parts:string[]=[];
 if(attack!==undefined)parts.push(attack?`${(rule.hits??1)>1?rule.hits+' 次，每次':''}伤害 ×${attack}`:'无直接伤害');
 if(rule.crit!==undefined)parts.push('基础会心 '+rule.crit+'%');
 if(rule.pierce)parts.push('无视防御');
 const effects:string[]=[];
 if(rule.bonus)effects.push('追加一击 ×'+rule.bonus);
 if(heal!==undefined)effects.push('回复气血上限的 '+heal+'%');
 if(rule.drain!==undefined)effects.push('吸取实际伤害的 '+rule.drain+'%');
 if(rule.status&&rule.status!=='none'){
  effects.push(statuses[rule.status]+(timed(rule.status)?' '+rule.turns+' 回合':['stun','ice'].includes(rule.status)?' 1 回合':''));
 }
 if(effects.length){
  const trigger=rule.trigger??'cast';
  const when=triggers[trigger]+(trigger==='low'||trigger==='execute'?' '+rule.threshold+'% 时':'');
  parts.push((rule.replace?when+'，'+((rule.chance??100)<100?rule.chance+'% 几率':''):'')+effects.join('，'));
 }
 if(rule.cool!==undefined)parts.push(rule.cool?'冷却 '+rule.cool:'无冷却');
 return parts.join('，');
}
export function applies(rule:Design,me:Side,foe:Side,enemyHp:number,hits:readonly {damage:number;crit?:boolean;miss?:boolean;immune?:boolean}[],rand:()=>number){
 const landed=hits.some(h=>h.damage>0);
 let ok=false;
 switch(rule.trigger??'cast'){
  case 'cast':ok=true;break;
  case 'hit':ok=landed;break;
  case 'crit':ok=hits.some(h=>h.crit&&h.damage>0);break;
  case 'low':ok=me.hp*100<=me.f.max*rule.threshold!;break;
  case 'execute':ok=enemyHp*100<=foe.f.max*rule.threshold!;break;
  case 'guarded':ok=!!(foe.guard||foe.tiger==='guard'||foe.pearlWall||typeof foe.crystal==='object'||foe.armor);break;
  case 'full':ok=me.insight===2;break;
  case 'immune':ok=hits.length>0&&hits.every(h=>h.immune);break;
  case 'miss':ok=hits.length>0&&hits.every(h=>h.miss);break;
 }
 return ok&&((rule.chance??100)===100||rand()*100<rule.chance!);
}

/** 只操作战斗状态，不能修改账号、背包和永久属性。每招只判一次附加效果。 */
export function applyStatus(rule:Design,me:Side,foe:Side,landed:boolean){
 const status=rule.status??'none',n=rule.turns??1;
 if(status==='none'||(hostile(status)&&(!landed||foe.hp<=0)))return;
 switch(status){
  case 'burn':case 'poison':foe.burn=n;foe.burnBy=status==='burn'?'spark':'coil';break;
  case 'ice':case 'stun':foe.stunned=true;foe.iced=status==='ice';break;
  case 'weak':foe.weak=Math.max(foe.weak,n);break;
  case 'charm':if(foe.f.bulk)return;foe.charm=Math.max(foe.charm??0,n);break;
  case 'guard':me.guard=Math.max(me.guard,n);break;
  case 'armor':me.armor=Math.max(me.armor,n);break;
  case 'charge':me.charged=true;break;
  case 'dodge':me.dodge=true;me.dodgeOdds=1;break;
  case 'cleanse':me.burn=0;me.weak=0;me.slow=0;me.foiled=false;me.charm=0;me.wilt=0;break;
 }
 return statuses[status];
}
