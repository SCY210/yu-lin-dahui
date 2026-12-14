import type {BattleHit,Side,Skill,SkillId} from './pet-battle-rules';

/** 忘忧朏朏。每只灵宠的尾护和忧值都只保存在本场，不在换宠时刷新。 */
export const feifeiSince=57;
export const feifeiPower={ffStep:1.04,ffVeil:1.36,ffEase:1.47,ffDream:1.9} as const;
export type FeifeiMove=keyof typeof feifeiPower;
export type Worry={open:boolean;saved:number};
export function feifeiEffect(id:FeifeiMove,overrideHeal=false){
 switch(id){
  case 'ffStep':return '命中消耗忧值，每存下气血上限的 1% 增伤 2%，最多 36%';
  case 'ffVeil':return '命中展开尾护，接下对手下一招的一半直接伤害。化形携带此招时开场自带一次尾护';
  case 'ffEase':return '命中解除灼烧或中毒，'+(overrideHeal?'消耗全部忧值':'回复气血上限的 6%，再把忧值等量化为气血');
  case 'ffDream':return '命中消耗忧值，每存下气血上限的 1% 增伤 3%，最多 54%';
 }
}
const skill=(id:FeifeiMove,name:string,cd:number):Skill=>({id,name,cd,effect:'伤害 ×'+feifeiPower[id]+'，'+feifeiEffect(id)});
export const feifeiSkills:[Skill,Skill,Skill,Skill]=[
 skill('ffStep','踏雪',0),skill('ffVeil','藏忧',3),skill('ffEase','解忧',3),skill('ffDream','一梦无忧',4),
];
export const feifeiTrait='尾护只接对手下一招，减免的直接伤害存为忧值，合计最多为气血上限的 18%。连击共用上限，失手或辅助招也会耗掉尾护。换宠不刷新，持续伤害不计入。';
export const feifeiTactic='留给「解忧」回血，或用「一梦无忧」打出爆发。秘术保留忧值，本命招落空也不消耗。对手可先用小招或辅助招消耗尾护。';
type Step={note?:string;heal?:number};
const note=(s:Step,line:string)=>{s.note=[s.note,line].filter(Boolean).join('，')};
export const isFeifeiMove=(id:SkillId):id is FeifeiMove=>Object.hasOwn(feifeiPower,id);
const cap=(p:Side)=>Math.floor(p.f.max*.18);
export function worryStatus(p:Side){
 const w=p.worry;
 if(!w)return '';
 return (w.open?'尾护 · ':'')+'忧值 '+w.saved+'/'+cap(p);
}
/** 在防御、护体和首领单招上限之后按实际剩余伤害折算。每段至少保留一点伤害。 */
export function storeWorry(p:Side,damage:number,breakWard=false){
 const w=p.worry;
 if(!w?.open||breakWard||damage<2)return damage;
 const kept=Math.min(Math.floor(damage/2),Math.max(0,cap(p)-w.saved));
 w.saved+=kept;
 return damage-kept;
}
export function finishWorry(p:Side,before:number,step:Step){
 const w=p.worry;
 if(!w?.open)return;
 w.open=false;
 const saved=w.saved-before;
 note(step,saved?'尾护收下 '+saved+' 点伤害 · '+worryStatus(p):'尾护散去');
}
function bonus(p:Side,id:SkillId){
 return (p.worry?.saved??0)/p.f.max*(id==='ffDream'?3:id==='ffStep'?2:0)
}
export function worryHint(p:Side,foe:Side,id:SkillId){
 const w=p.worry,rule=p.f.sheet?.[id];
 const marks=[];
 if(w&&isFeifeiMove(id)&&!rule?.replace){
  if(id==='ffEase'&&rule?.heal===undefined)marks.push('可回复 '+Math.min(p.f.max-p.hp,Math.round(p.f.max*.06)+w.saved));
  if(bonus(p,id)>0)marks.push('命中增伤 '+Math.round(bonus(p,id)*100)+'%');
  if(id==='ffVeil'&&w.open)marks.push('尾护不叠加');
 }
 if(foe.worry?.open)marks.push('对方有尾护');
 return marks.join(' · ')
}

export function castFeifei(me:Side,id:FeifeiMove,mult:number,step:Step,hits:BattleHit[],strike:(mult:number)=>BattleHit){
 const w=me.worry!,boost=bonus(me,id);
 const hit=strike(mult*(1+boost));hits.push(hit);
 if(hit.damage<=0)return;
 if(id==='ffVeil'){
  w.open=true;note(step,'尾护展开');return;
 }
 if(id==='ffEase'){
  if(me.burn){me.burn=0;delete me.burnBy;note(step,'清除灼烧或中毒')}
  if(me.f.sheet?.[id]?.heal===undefined){
   const hp=me.hp;
   me.hp=Math.min(me.f.max,hp+Math.round(me.f.max*.06)+w.saved);
   if(me.hp>hp)step.heal=me.hp-hp;
  }
  if(w.saved)note(step,'解开 '+w.saved+' 点忧值');
 }else if(boost>0)note(step,'消耗 '+w.saved+' 点忧值，增伤 '+Math.round(boost*100)+'%');
 w.saved=0;
}
export function worryChoice(me:Side,foe:Side,ready:Skill[]){
 const w=me.worry;
 if(!w)return;
 const pick=(id:FeifeiMove)=>ready.find(s=>s.id===id&&!me.f.sheet?.[id]?.replace);
 if(foe.clear)return ready.find(s=>!s.cd);
 const dream=pick('ffDream'),veil=pick('ffVeil'),ease=pick('ffEase'),step=pick('ffStep');
 if(dream&&foe.hp/foe.f.max<.23)return dream;
 if(ease&&me.hp/me.f.max<.44&&(w.saved||me.burn))return ease;
 if(w.saved&&dream&&!foe.guard&&foe.tiger!=='guard')return dream;
 if(!w.open&&veil&&w.saved<cap(me)*.73)return veil;
 if(w.saved&&ease&&(me.hp/me.f.max<.63||me.burn))return ease;
 if(w.open&&!w.saved&&foe.hp/foe.f.max>.45&&step)return step;
 if(w.saved&&dream)return dream;
}
