import type {BattleHit,Side,Skill} from './pet-battle-rules';

export const pearl={since:66,chance:.4,counter:.6,wall:.25,twins:.65,tide:1.3,low:1.65} as const;
export type PearlMove='pearlTwins'|'pearlWall'|'pearlTide'|'pearlCounter';
export const pearlSkills:[Skill,Skill,Skill,Skill]=[
 {id:'basic',name:'软垫轻拍',cd:0,effect:'无属性普通攻击，伤害 ×1'},
 {id:'pearlTwins',name:'双珠戏浪',cd:3,effect:'连击两次，每次伤害 ×0.65'},
 {id:'pearlWall',name:'抱珠护身',cd:4,effect:'到自己下次行动前，受到的直击伤害减少 25%。不叠加，可被破障穿过'},
 {id:'pearlTide',name:'碎月潮',cd:4,effect:'伤害 ×1.3。出招时自己只剩一半气血或更少，改为 ×1.65'},
];
export const pearlTrait='化形后，敌方主动招式每段直击扣血，只要你还站着，就有 40% 机会立即还一爪（无属性 ×0.60）。连击逐段判定，反杀可打断余段。';
export const pearlLimits='被控制也能反击，不占出手、不转冷却。回爪可落空，不会心。顺风追击、回响、反伤、持续伤害和反击不触发。首领战、落羽潭除外。';
export const pearlLow=(p:Pick<Side,'f'|'hp'>)=>p.f.kind==='pearlcat'&&p.hp*2<=p.f.max;
export const canReply=(p:Pick<Side,'f'>,v:number)=>v>=pearl.since&&p.f.kind==='pearlcat'&&p.f.stage==='ascend'&&!p.f.bulk;
export const pearlProtection=(p:Side,raw:number,damage:number,broken?:boolean)=>
 p.pearlWall&&!broken?Math.min(damage,Math.max(1,Math.round(raw*(1-pearl.wall)))):damage;

type RecordStep={hits?:BattleHit[];name?:string;note?:string;clearHeal?:number};
type Random=(seed:number)=>()=>number;
/** 只在被攻击者是化形珍珠灵猫时构建。独立随机流按原战斗种子、出手方、主动行动序号和段号分隔；
 * 回爪命中/闪避都不从下一段或下一次主动出招借随机数。 */
export function pearlChain<T extends RecordStep>(
 seed:number,action:number,by:0|1,hits:BattleHit[],actor:Side,cat:Side,random:Random,
 emit:(part:BattleHit[],continuing:boolean)=>T,reply:(roll:()=>number)=>boolean,
){
 const key=seed^0x8ea4ad51^Math.imul(action,0x9e3779b1)^Math.imul(by,0x9216d5d9);
 let sent=0,seen=0,cut:T|undefined;
 function draw(){
  if(hits.length===seen)return;
  seen=hits.length;
  if(actor.hp<=0||cat.hp<=0||!hits[seen-1]?.damage)return;
  const roll=random((key^Math.imul(seen-1,0x7f4a7c15))>>>0);
  return roll()<pearl.chance?roll:undefined;
 }
 return {
  /** 在下一段前结算上一段。只在确实触发时拆分战报；伤害数组仍保留整招，供吸血、伏印等统一结算。 */
  more(){
   if(cut)return false;
   const roll=draw();
   if(!roll)return true;
   const part=emit(hits.slice(sent),sent>0);sent=hits.length;
   if(reply(roll)){cut=part;return false}
   return true;
  },
  get stopped(){return cut},
  remaining(step:T){
   if(!sent)return;
   step.hits=hits.slice(sent);
   step.name=(step.name??'')+'·续击';
  },
  /** 最后一段先结算原招附带效果，再反击。进入独立追击或回响前必须已经结清。 */
  finish(){
   const roll=draw();
   return !!roll&&reply(roll);
  },
 };
}
