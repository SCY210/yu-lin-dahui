import type {BattleHit,Side,Skill,SkillId,StrikeOptions} from './pet-battle-rules';

/** 玄曜九尾：只存招式标识与展示名，不复制技能效果、倍率、状态或对手的下一手。 */
export const darkFoxSince=59,darkFoxGiftSince=60;
export const darkPower={darkClaw:1,moonPursuit:1.25,cinderStar:1.5,ninefoldMirror:1.2};
export type DarkMove=keyof typeof darkPower;
export const darkSkills:[Skill,Skill,Skill,Skill]=[
 {id:'darkClaw',name:'夜爪',effect:'普通攻击，无属性',cd:0},
 {id:'moonPursuit',name:'逐月',effect:'伤害 ×1.25，对方气血不高于一半时 ×1.5',cd:3},
 {id:'cinderStar',name:'烬星',effect:'伤害 ×1.5。有镜影时主动碎影，改为 ×1.95，放弃这次折返',cd:3},
 {id:'ninefoldMirror',name:'九尾折影',effect:'伤害 ×1.2，映下对方上次命中的攻击。对方两次行动内重用时，首个命中段减半并折返挡下的伤害，最多为双方气血上限较低者的 8%。只挡一次，不叠护体，换宠清影',cd:4},
];
type Impression=Pick<Skill,'id'|'name'>;
export type MirrorState={last?:Impression;mark?:Impression&{turns:number};saved?:number};

export function mirrorStatus(p:Side){
 const mark=p.mirror?.mark;
 return mark?'镜影·'+mark.name+'（余 '+mark.turns+' 次）':'';
}
export function darkHint(me:Side,foe:Side,id:SkillId){
 if(id==='ninefoldMirror'&&me.mirror)return me.mirror.last?'可映「'+me.mirror.last.name+'」':'尚无来招，只造成伤害';
 if(id==='cinderStar'&&me.mirror?.mark)return '碎影 · 放弃折返';
 if(id==='moonPursuit'&&me.f.kind==='darkfox'&&foe.hp*2<=foe.f.max)return '逐月加成已生效';
 if(foe.mirror?.mark?.id===id)return '对方已映下此招';
 return '';
}
/** 换宠后不能把上个对手的印记带到新对手身上；空对象仍代表本局带着折影。 */
export function resetMirrors(a:Side,b:Side){
 if(a.mirror)a.mirror={};
 if(b.mirror)b.mirror={};
}

/** 只依据已结算的行动决定。镜影还在时可抢斩杀，也可等下一手折返。 */
export function darkChoice(me:Side,foe:Side,ready:Skill[]){
 const mirror=me.mirror;
 if(!mirror||foe.hp<foe.f.max*.25)return;
 const cast=ready.find(s=>s.id==='ninefoldMirror'),star=ready.find(s=>s.id==='cinderStar');
 if(star&&mirror.mark&&(foe.hp*2<=foe.f.max||(foe.cd[mirror.mark.id]??0)>0))return star;
 if(cast&&mirror.last&&(foe.cd[mirror.last.id]??0)<=1&&!foe.clear)return cast;
 if(cast&&!mirror.last)return ready.find(s=>s.id==='moonPursuit')??star;
}
type Note={note?:string};
/** 主动技能走正常命中、克制、成长及护体结算。碎影在出手时消耗，落空不返。 */
export function darkStrike(me:Side,foe:Side,id:SkillId,power:number,step:Note){
 if(id==='moonPursuit'&&foe.hp*2<=foe.f.max){step.note='逐月 · 乘胜';return power*1.2}
 if(id==='cinderStar'&&me.mirror?.mark){delete me.mirror.mark;step.note='烬星 · 碎影';return power*1.3}
 if(id==='ninefoldMirror'&&me.mirror){
  const last=me.mirror.last;
  if(last){me.mirror.mark={...last,turns:2};step.note='九尾折影 · 映下「'+last.name+'」，余 2 次行动'}
  else step.note='尚无命中的来招，未结镜影';
 }
 return power;
}
/** 只记录本次主动行动实际造成直伤的原招。追击、回响、反伤、持续伤害和跳过都不另算。 */
export function observeAttack(target:Side,move:Skill,hits:BattleHit[],step:Note){
 const m=target.mirror;
 if(!m||!hits.some(h=>h.damage>0))return;
 m.last={id:move.id,name:move.name};
 if(m.saved)step.note=[step.note,'九尾折影 · 挡下 '+m.saved+' 点'].filter(Boolean).join('，');
}
/** 一招至多抵挡第一个命中段；护体、御势或破障期间不再叠盾。 */
export function interceptMirror(target:Side,damage:number,opts:StrikeOptions){
 const m=target.mirror;
 if(!m?.mark||m.mark.id!==opts.move||opts.breakWard||target.guard||damage<=0)return damage;
 delete m.mark;
 m.saved=Math.floor(damage/2);
 return damage-m.saved;
}
/** 每次敌方行动（包括失去行动）结束推进一次。出手者没有看到下一招，反伤不再触发折影。 */
export function finishMirror(owner:Side,attacker:Side){
 const m=owner.mirror;
 if(!m)return 0;
 if(m.mark&&--m.mark.turns<=0)delete m.mark;
 const saved=m.saved??0;
 delete m.saved;
 return owner.hp>0&&attacker.hp>0?Math.min(saved,Math.floor(Math.min(owner.f.max,attacker.f.max)*.08)):0;
}
