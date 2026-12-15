import {speedUnits} from './pet-initiative';
import type {BattleHit,Side,Skill,StrikeOptions} from './pet-battle-rules';

/** 第 69 版调整三招主动技并加入三本命联动。首领战和落羽潭的主动招式仍用第 66 版倍率。 */
const firstMoves={wall:.25,twins:.65,tide:1.3,low:1.65} as const;
export const pearl={since:66,upgrade:69,chance:.4,counter:.6,wall:.35,twins:.75,tide:1.55,low:1.90} as const;
export const pearlAt=(v:number,dungeon=false)=>!dungeon&&v>=pearl.upgrade?pearl:firstMoves;
export type PearlMove='pearlTwins'|'pearlWall'|'pearlTide'|'pearlCounter';
function describe(m:ReturnType<typeof pearlAt>):[Skill,Skill,Skill,Skill]{
 return [
  {id:'basic',name:'软垫轻拍',cd:0,effect:'无属性普通攻击，伤害 ×1'},
  {id:'pearlTwins',name:'双珠戏浪',cd:3,effect:'连击两次，每次伤害 ×'+m.twins},
  {id:'pearlWall',name:'抱珠护身',cd:4,effect:'到自己下次行动前，受到的直击伤害减少 '+m.wall*100+'%。不叠加，可被破障穿过'},
  {id:'pearlTide',name:'碎月潮',cd:4,effect:'伤害 ×'+m.tide+'。出招时自己只剩一半气血或更少，改为 ×'+m.low.toFixed(2)},
 ];
}
export const pearlSkills=describe(pearl);
export const pearlBefore={until:pearl.upgrade,list:describe(firstMoves)};
export const pearlTrait='化形后，敌方主动招式每段直击扣血，只要你还站着，就有 40% 机会立即还一爪（无属性 ×0.60）。连击逐段判定，反杀可打断余段。';
export const pearlLimits='被控制也能反击，不占出手、不转冷却。回爪可落空，不会心。顺风追击、回响、反伤、持续伤害和反击不触发。首领战中，单攻和群攻直击都可触发，怒极天倾除外。落羽潭不触发。';
export const pearlLow=(p:Pick<Side,'f'|'hp'>)=>p.f.kind==='pearlcat'&&p.hp*2<=p.f.max;
export const canReply=(p:Pick<Side,'f'>,v:number)=>v>=pearl.since&&p.f.kind==='pearlcat'&&p.f.stage==='ascend'&&!p.f.bulk;
export const pearlProtection=(p:Side,raw:number,damage:number,v:number,broken?:boolean,raid=false)=>
 p.pearlWall&&!broken?Math.min(damage,Math.max(1,Math.round(raw*(1-pearlAt(v,raid).wall)))):damage;

/** 三本命同时上阵才有；回爪独立。每只猫每战各一次，不因换下、换回、读档刷新。 */
export type TwinPearls={caught?:true;stored?:number;awake?:true};
export const pearlEquipped=(ids:readonly string[],sheet?:Side['f']['sheet'])=>
 (['pearlTwins','pearlWall','pearlTide'] as const).every(id=>ids.includes(id)&&!sheet?.[id]?.replace);
export const pearlActivation=(ids:readonly string[],sheet?:Side['f']['sheet'])=>
 pearlEquipped(ids,sheet)?'已激活':pearlEquipped(ids)?'整招改造后不生效':'未激活，可换下轻拍带一本秘术';
export const pearlSet='化形同时带双珠、抱珠、碎月，另开逆潮珠和醒珠，各限一次。';
export const pearlGuide='逆潮珠：速度更快的对手一段直击超过你气血上限的 45%，该段只扣 45%。超出量的 3 倍存入珠中，最多存 45%。下次轻拍、双珠或碎月命中的第一段加上存量，再算对方护体。';
export const pearlWakeGuide='醒珠：气血剩 45% 或更少时，免一次即将丢失出手的控制，包括发作的魅惑。破障、回爪、追击、回响和持续伤害不触发逆潮珠。首领战也可用这两枚珠，落羽潭不启用。';
export const pearlStatus=(p:Pick<Side,'pearls'>)=>{
 const set=p.pearls;if(!set)return '';
 return [set.stored?'逆潮珠 +'+set.stored:!set.caught?'逆潮珠就绪':'',!set.awake?'醒珠就绪':''].filter(Boolean).join(' · ');
};
/** 折算在现有防护、御势与三势之后。既不是锁血，也不会把不致命的多段合成一次。 */
export function catchPearl(me:Side,foe:Side,damage:number,opts:StrikeOptions&{raidAoe?:true},echo:boolean){
 const set=foe.pearls;
 if(!set||set.caught||(!opts.move&&!opts.raidAoe)||echo||opts.claw||opts.breakWard||speedUnits(me.spd)<=speedUnits(foe.spd))return damage;
 const cap=Math.max(1,Math.round(foe.f.max*45/100));
 if(damage<=cap)return damage;
 set.caught=true;set.stored=Math.min(cap,(damage-cap)*3);return cap;
}
/** 在原招实际过了闪避、免疫、命中判定和会心后，作为固定增量叠入首个有效本命攻击段。 */
export function releasePearl(me:Side,dmg:number,opts:StrikeOptions,echo:boolean){
 const set=me.pearls,id=opts.move;
 if(!set?.stored||echo||opts.claw||opts.breakWard||dmg<=0||
   (id!=='basic'&&id!=='pearlTwins'&&id!=='pearlTide')||me.f.sheet?.[id]?.replace)return dmg;
 const amount=set.stored;delete set.stored;return dmg+amount;
}
export function wakePearl(me:Side){
 const set=me.pearls;
 if(!set||set.awake||me.hp<=0||me.hp*100>me.f.max*45)return false;
 set.awake=true;return true;
}
/** 不因仅带有魅惑标记就提前花掉醒珠，实际发作时才在 charmTakes 中判定。 */
export function wakeBlocked(me:Side){
 if(me.stunned&&wakePearl(me)){me.stunned=false;me.iced=false}
 else if(me.foiled&&wakePearl(me))me.foiled=false;
 else if(me.puniBlocked&&wakePearl(me))me.puniBlocked=false;
}
/** 用原战报的 note 记实际触发；回爪拆段时只写在触发的那一段，不加额外回合。 */
export function pearlLog(me:Side,foe:Side){
 let wake=!!me.pearls&&!me.pearls.awake,catching=!!foe.pearls&&!foe.pearls.caught,stored=me.pearls?.stored;
 return (step:{note?:string})=>{
  const add=(s:string)=>{step.note=step.note?step.note+'，'+s:s};
  if(wake&&me.pearls?.awake){add('醒珠·抵消一次控制');wake=false}
  if(stored&&!me.pearls?.stored){add('逆潮珠·放珠 +'+stored);stored=undefined}
  if(catching&&foe.pearls?.stored){add('逆潮珠·挡下重击，存入 '+foe.pearls.stored);catching=false}
 };
}

type RecordStep={hits?:BattleHit[];name?:string;note?:string;clearHeal?:number};
type Random=(seed:number)=>()=>number;
/** 首领的群攻每个目标只有一段，也走同样的存活、实伤和独立随机判定。 */
export function pearlRoll(seed:number,action:number,by:0|1,segment:number,actor:Side,cat:Side,hit:BattleHit,random:Random){
 if(actor.hp<=0||cat.hp<=0||!hit.damage)return;
 const key=seed^0x8ea4ad51^Math.imul(action,0x9e3779b1)^Math.imul(by,0x9216d5d9);
 const roll=random((key^Math.imul(segment,0x7f4a7c15))>>>0);
 return roll()<pearl.chance?roll:undefined;
}
/** 只在被攻击者是化形珍珠灵猫时构建。独立随机流按原战斗种子、出手方、主动行动序号和段号分隔；
 * 回爪命中/闪避都不从下一段或下一次主动出招借随机数。 */
export function pearlChain<T extends RecordStep>(
 seed:number,action:number,by:0|1,hits:BattleHit[],actor:Side,cat:Side,random:Random,
 emit:(part:BattleHit[],continuing:boolean)=>T,reply:(roll:()=>number)=>boolean,
){
 let sent=0,seen=0,cut:T|undefined;
 function draw(){
  if(hits.length===seen)return;
  seen=hits.length;
  return pearlRoll(seed,action,by,seen-1,actor,cat,hits[seen-1],random);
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
