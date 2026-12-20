import type {BattleHit,Side,Skill,SkillId} from './pet-battle-rules';

/** 极夜驯鹿（2026-12-19 宗主：换成雪，特殊属性，来点圣诞特殊技能）。雪系只有它一只：克制跟水走（克火、被雷克），另外还克水
 * （v78，2026-12-20 宗主，pet-battle-rules.ts counters；之前和谁都不相克）；
 * 养成按水系算（灵蛋、灵果、秘术，见 pet-catalog.ts petElementsOf、pet-battle-rules.ts artsFor）。
 * 它的招式给对手叠积雪，积雪越厚它打得越疼，叠满以后用「平安夜雪橇」引爆。积雪记在挨打的灵宠身上，只管这一场，换宠不清。 */
export const snow={max:3,/** 每层积雪让它的本命招式多打几成 */per:.1,/** 雪橇引爆时每层多打几成（不再另算上面那一份） */blast:.2,/** 叠满时雪橇冰封一回合的机会 */freeze:.5,/** 礼盒里的热可可回多少气血 */cocoa:.15} as const;
export const snowPower={xdHorn:1,xdBall:.42,xdGift:1.2,xdSleigh:1.35} as const;
export const snowballs=3;
export type SnowMove=keyof typeof snowPower;
const pct=(n:number)=>Math.round(n*100)+'%';
export const snowGifts=['cocoa','bell','scarf','coal'] as const;
export type SnowGift=typeof snowGifts[number];
export function snowEffect(id:SnowMove){
 switch(id){
  case 'xdHorn':return '普通攻击，命中给对方盖 1 层积雪';
  case 'xdBall':return '命中一球盖 1 层积雪（最多 '+snow.max+' 层，每层让驯鹿的招式伤害 +'+pct(snow.per)+'）';
  case 'xdGift':return '命中随机拆一份：热可可回 '+pct(snow.cocoa)+' 气血、铃铛让下一击 ×2、围巾到下一招前受伤减半、煤球让对方攻击 −20% 三回合';
  case 'xdSleigh':return '命中引爆全部积雪，每层伤害 +'+pct(snow.blast)+'；满 '+snow.max+' 层时 '+pct(snow.freeze)+' 冰封对方一回合';
 }
}
const skill=(id:SnowMove,name:string,cd:number):Skill=>({id,name,cd,effect:id==='xdHorn'?snowEffect(id):(id==='xdBall'?'连扔 '+snowballs+' 球，每球':'')+'伤害 ×'+snowPower[id]+'，'+snowEffect(id)});
export const snowSkills:[Skill,Skill,Skill,Skill]=[skill('xdHorn','鹿角拱雪',0),skill('xdBall','雪球三连',3),skill('xdGift','圣诞礼盒',3),skill('xdSleigh','平安夜雪橇',4)];
export const isSnowMove=(id:SkillId):id is SnowMove=>Object.hasOwn(snowPower,id);
type Step={note?:string;heal?:number};
const note=(s:Step,line:string)=>{s.note=[s.note,line].filter(Boolean).join('，')};
export const snowStatus=(p:Pick<Side,'snow'>)=>p.snow?`积雪 ${p.snow}/${snow.max}`:'';
export function snowHint(me:Pick<Side,'f'>,foe:Pick<Side,'snow'>,id:SkillId){
 if(me.f.kind!=='polardeer'||!isSnowMove(id)||me.f.sheet?.[id]?.replace)return '';
 const n=foe.snow??0;if(!n)return id==='xdSleigh'?'对方还没有积雪':'';
 return id==='xdSleigh'?`引爆 ${n} 层 · 伤害 +${pct(n*snow.blast)}${n>=snow.max?` · ${pct(snow.freeze)} 冰封`:''}`:`积雪 ${n} 层 · 伤害 +${pct(n*snow.per)}`;
}
/** 斗法、约战、首领战共用。body 是不算首领加厚的气血上限，免得首领喝一口热可可回几十万。 */
export function castSnow(me:Side,foe:Side,id:SnowMove,mult:number,step:Step,hits:BattleHit[],strike:(mult:number)=>BattleHit,rand:()=>number,body:number,more?:()=>boolean){
 const had=foe.snow??0,landed=(h:BattleHit)=>!h.miss&&!h.immune&&h.damage>0;
 const cover=()=>{foe.snow=Math.min(snow.max,(foe.snow??0)+1)};
 if(id==='xdSleigh'){
  const h=strike(mult*(1+had*snow.blast));hits.push(h);if(!landed(h)||!had)return;
  delete foe.snow;note(step,`引爆 ${had} 层积雪`);
  if(had>=snow.max&&foe.hp>0&&rand()<snow.freeze){foe.stunned=true;foe.iced=true;note(step,'冰封')}
  return;
 }
 for(let k=0;k<(id==='xdBall'?snowballs:1)&&(!k||foe.hp>0&&(!more||more()));k++){
  const h=strike(mult*(1+(foe.snow??0)*snow.per));hits.push(h);
  if(id!=='xdGift'&&landed(h))cover();
 }
 if(id!=='xdGift'){if((foe.snow??0)>had&&foe.hp>0)note(step,snowStatus(foe));return}
 if(!hits.some(landed))return;
 const gift=snowGifts[Math.min(snowGifts.length-1,Math.floor(rand()*snowGifts.length))];
 if(gift==='cocoa'){const hp=me.hp;me.hp=Math.min(me.f.max,hp+Math.round(body*snow.cocoa));if(me.hp>hp)step.heal=me.hp-hp;note(step,'拆出热可可，暖和过来了')}
 else if(gift==='bell'){me.charged=true;note(step,'拆出铃铛，下一击 ×2')}
 else if(gift==='scarf'){me.guard=Math.max(me.guard,1);note(step,'拆出围巾，到下一招前受伤减半')}
 else{foe.weak=3;note(step,'拆出煤球，对方攻击下降')}
}
/** 自动出招：积雪满了就放雪橇；没满就先叠，别把雪橇浪费掉。其余照普通规则。 */
export function snowChoice(me:Side,foe:Side,ready:Skill[]){
 if(foe.clear)return;
 const pick=(id:SnowMove)=>ready.find(s=>s.id===id&&!me.f.sheet?.[id]?.replace),n=foe.snow??0;
 if(!pick('xdSleigh'))return;
 return n>=snow.max?pick('xdSleigh'):n<2?pick('xdBall'):undefined;
}
