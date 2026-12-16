/** 十二生肖 v75：主动招结算与养成说明共享同一组常数；不引入星盘、通用被动或旧版状态。 */
import {isZodiacKind,type ZodiacKind} from './pet-catalog';
import type {BattleHit,FightStage,Side,Skill,SkillId,StrikeOptions} from './pet-battle-rules';

export const zodiacSince=75;
const specs={
 lanternmouse:[['zrBell','窃铃',1.05,3],['zrBeam','绕梁',1.35,3],['zrEdge','子夜偷锋',1.60,4]],
 qingliox:[['zoPlow','犁阵',1.05,3],['zoShake','撼犁',1.35,3],['zoRidge','回垄',1.50,4]],
 wakingtiger:[['ztTrack','追痕',1.15,3],['ztRoar','山啸',1.40,3],['ztFlash','斑雷',1.55,4]],
 dewrabbit:[['zbListen','听风',.95,3],['zbBough','连枝',1.40,3],['zbDash','月后疾行',1.50,4]],
 raindragon:[['zdTide','回澜',1.10,3],['zdCoil','卷汐',1.35,3],['zdRain','布雨',1.55,4]],
 incensesnake:[['zsMark','蛇纹',1.05,3],['zsRock','盘矶',1.35,3],['zsThorn','隐刺',1.50,4]],
 emberhorse:[['zhHoof','试蹄',1.05,3],['zhFlame','焰踏',1.40,3],['zhReturn','踏焰归途',1.55,4]],
 cloudsheep:[['zlMoss','苔坡',1,3],['zlHorn','羊角',1.35,3],['zlGrass','续草',1.50,4]],
 thundermonkey:[['zmBranch','探枝',1,3],['zmFlip','翻枝',1.35,3],['zmTwins','双枝',1.56,4]],
 dawnrooster:[['zjDawn','报晓',1.05,3],['zjWing','扑羽',1.35,3],['zjFog','破雾鸣',1.50,4]],
 nightdog:[['zgWatch','门哨',1.05,3],['zgCrouch','伏阶',1.40,3],['zgBite','守门咬',1.55,4]],
 springpig:[['zpSpring','拱泉',1.05,3],['zpWet','浸润',1.35,3],['zpMud','归泥',1.50,4]],
} as const satisfies Record<ZodiacKind,readonly [readonly [string,string,number,number],readonly [string,string,number,number],readonly [string,string,number,number]]>;
type Spec=typeof specs[ZodiacKind][number];
export type ZodiacMove=Spec[0];
export const zodiacPower=Object.fromEntries(Object.values(specs).flat().map(([id,,power])=>[id,power])) as Record<ZodiacMove,number>;
export const isZodiacMove=(id:SkillId):id is ZodiacMove=>Object.hasOwn(zodiacPower,id);
const pct=(n:number)=>Math.round(n*1000)/10+'%';
const amount=(n:number)=>Number(n.toFixed(5));
const effectShare=(stage:FightStage)=>stage==='baby'?.5:1;
type Explanation={damage?:string;note?:string};
function explanation(id:ZodiacMove,stage:FightStage):Explanation{
 const s=effectShare(stage),power=zodiacPower[id],strong=(x:number)=>'则基础改为 ×'+amount(power+x*s);
 switch(id){
  case 'zrBell':return {note:'对方上一手辅助招实际改变状态时'+strong(.30)};
  case 'zrEdge':return {note:'上一手本命命中，且对方上一手未获得护体时'+strong(.25)};
  case 'zoPlow':return {note:'对方上一手直击打掉自己至少 20% 气血上限，下次接招首个实伤段减 '+pct(.25*s)};
  case 'zoRidge':return {note:'犁阵刚实际挡伤且本招命中时，回复 8% 气血上限'};
  case 'ztTrack':return {note:'上一手轻击打中，且这一招也打中，才记追痕；离场清除'};
  case 'ztFlash':return {note:'打中带追痕的对手时基础 ×1.8，命中耗痕'};
  case 'zbListen':return {note:'下次接招首个实伤段减 '+pct(.2*s)+'，与普通护体取高'};
  case 'zbBough':return {damage:'连击 2 次，各 ×0.7'};
  case 'zbDash':return {note:'上一手己方直击被闪避时基础 ×1.8'};
  case 'zdTide':return {note:'命中后，对手下一次主动出招的回血减 '+pct(.2*s)+'；不减自然回血'};
  case 'zdRain':return {note:'对手上一手确实回血时基础 ×1.85'};
  case 'zsMark':return {note:'命中标记对手；对手下一手主动出招后标记结束'};
  case 'zsThorn':return {note:'对手上一手命中并结束蛇纹时基础 ×1.8'};
  case 'zhHoof':return {note:'命中后为自己下一手本命招留下试蹄记录'};
  case 'zhReturn':return {note:'上一手试蹄造成实伤时基础 ×1.8'};
  case 'zlMoss':return {note:'本场在场时已被直击打伤，且本招命中，回复 '+pct(.05*s)+' 气血上限'};
  case 'zlGrass':return {note:'出招时气血低于 40%，且命中才回复 10% 气血上限'};
  case 'zmBranch':return {note:'对手上一手打出基础倍数至少 ×1.8 的重招时'+strong(.35)};
  case 'zmTwins':return {damage:'连击 2 次，各 ×0.78',note:'上一手轻招命中时，第二段改为 ×1.00'};
  case 'zjDawn':return {note:'对方上一手实际获得防御增益时'+strong(.25)};
  case 'zjFog':return {note:'首段只返还普通护体减去伤害的一半，不破全免伤或其他护盾'};
  case 'zgWatch':return {note:'命中后，下次接招首个实伤段减 '+pct(.20*s)+'，与普通护体取高'};
  case 'zgBite':return {note:'门哨刚实际挡伤时基础 ×1.8'};
  case 'zpSpring':return {note:'出招时气血低于 45%，且命中才回复 '+pct(.05*s)+' 气血上限'};
  case 'zpMud':return {note:'上一手拱泉实得回血，且本招命中时回复 7% 气血上限'};
  default:return {};
 }
}
/** 调校技能时继续显示实际生效的触发条件，阶段提示与实际数值相同。 */
export const zodiacEffect=(id:ZodiacMove,stage:FightStage)=>explanation(id,stage).note??'';
const native=(raw:Spec,stage:FightStage):Skill=>{
 const [id,name,power,cd]=raw,{damage,note}=explanation(id,stage);
 return {id,name,cd,effect:[damage??'伤害 ×'+power,note].filter(Boolean).join('，')};
};
export function zodiacSkillsAt(kind:ZodiacKind,stage:FightStage,v:number):Skill[]{
 const basic:Skill={id:'basic',name:'轻击',cd:0,effect:'无属性普通攻击'};
 if(v<zodiacSince)return [basic];
 return [basic,...specs[kind].slice(0,stage==='baby'?1:stage==='adult'?2:3).map(s=>native(s,stage))];
}

/** 与斗法品级、蛋池稀有度分开：低幅度差异表现敏捷、防守与厚度，不设超额面板。 */
export const zodiacLean={
 lanternmouse:{atk:1,def:.955,spd:1.04,hp:.99},
 qingliox:{atk:.995,def:1.08,spd:.975,hp:1.055},
 wakingtiger:{atk:1.025,def:1.01,spd:1.015,hp:1.00},
 dewrabbit:{atk:.99,def:.97,spd:1.045,hp:1},
 raindragon:{atk:1.02,def:.99,spd:1.005,hp:1.01},
 incensesnake:{atk:1.02,def:.98,spd:1.025,hp:1},
 emberhorse:{atk:1.03,def:.985,spd:1.025,hp:1},
 cloudsheep:{atk:1,def:1.03,spd:.98,hp:1.04},
 thundermonkey:{atk:1.015,def:.985,spd:1.035,hp:1},
 dawnrooster:{atk:1.005,def:1.00,spd:1.025,hp:1},
 nightdog:{atk:1.005,def:1.055,spd:.99,hp:1.03},
 springpig:{atk:.99,def:1.05,spd:.985,hp:1.05},
} as const satisfies Record<ZodiacKind,{atk:number;def:number;spd:number;hp:number}>;
/** 首发从旧珍稀的常用化形配招校准；技能倍率和触发条件不因这一面板系数改变。 */
export const zodiacAttack:Record<ZodiacKind,[number,number,number]>={
 lanternmouse:[1,1.08,1.23],qingliox:[1,1.00,1.15],wakingtiger:[1,1.00,1.14],
 dewrabbit:[1,1.04,1.25],raindragon:[1.02,1.10,1.28],incensesnake:[1,1.06,1.22],
 emberhorse:[1,1.04,1.20],cloudsheep:[1,.99,1.10],thundermonkey:[1,1.08,1.23],
 dawnrooster:[1,1.06,1.22],nightdog:[1,.99,1.10],springpig:[1,1.05,1.26],
};

type Action={move:SkillId;damage:number;healed:number;support:boolean;defended:boolean;guard:boolean;dodge:boolean;light:boolean;heavy:boolean;snake:boolean};
export type ZodiacState={
 rival?:string;last?:Action;guard?:number;blocked?:boolean;hurt?:boolean;trace?:boolean;snake?:true;healCut?:number;
};
type Active={meDefense:number;meOther:number;foeDefense:number;foeOther:number;foeHp:number};
const actualBody=(f:Side['f'])=>typeof f.bulk==='number'&&Number.isFinite(f.bulk)&&f.bulk>1?f.max/f.bulk:f.max;
const boss=(p:Side)=>(p.f as {petId?:string}).petId==='boss'||(p.f.bulk??1)>1;
const shield=(p:Side)=>!!(p.guard||p.zodiac?.guard||p.tiger==='guard'||p.pearlWall||typeof p.crystal==='object');
const defense=(p:Side)=>p.guard*100+p.armor*10+(p.dodge?500:0)+(p.tiger==='guard'?1000:0)+(p.pearlWall?2000:0)+(typeof p.crystal==='object'?4000:0)+(p.zodiac?.guard?8000:0);
const other=(p:Side)=>p.weak+p.slow*10+p.burn*100+(p.stunned?1000:0)+(p.charged?2000:0)+(p.foiled?4000:0)+(p.charm??0)*10000;
const note=(step:{note?:string},word:string)=>{step.note=[step.note,word].filter(Boolean).join('，')};
export const zodiacMatch=(a:Side,b:Side,v:number)=>v>=zodiacSince&&(isZodiacKind(a.f.kind)||isZodiacKind(b.f.kind));
/** Hooks only allocate state in a new battle that contains at least one of the twelve. */
const keyFor=(p:Side)=>(p.f as {petId?:string}).petId??p.f.kind;
function bind(p:Side,key:string){
 if(p.zodiac?.rival!==key)p.zodiac={rival:key};
}
export function zodiacBegin(me:Side,foe:Side,v:number):Active|undefined{
 if(!zodiacMatch(me,foe,v)){zodiacLeave(me,foe);return}
 // 首领战可逐招换目标；双向绑定，不能把对另一只的记录拿来触发本命。
 bind(me,keyFor(foe));bind(foe,keyFor(me));
 return {meDefense:defense(me),meOther:other(me),foeDefense:defense(foe),foeOther:other(foe),foeHp:foe.hp};
}
export function zodiacLeave(me:Side,foe:Side){
 if(me.zodiac)delete me.zodiac;
 if(foe.zodiac)delete foe.zodiac;
}
/** 普通护体的返还，以及生肖首个实际命中段的独立小护体；不叠加普通护体或虎踞。 */
export function zodiacWard(foe:Side,ordinary:number,dmg:number,options:StrikeOptions,v:number,echo:boolean){
 if(v<zodiacSince||echo||!options.move)return ordinary;
 const native=options.zodiacHalfWard&&foe.guard&&ordinary>=.40?ordinary*.5:ordinary;
 const z=foe.zodiac;
 const ward=z?.guard??0;
 if(!z||!ward)return native;
 delete z.guard;
 if(ward>native&&Math.round(dmg*(1-ward))<Math.round(dmg*(1-native)))z.blocked=true;
 return Math.max(native,ward);
}
export function zodiacHurt(foe:Side,damage:number,opts:StrikeOptions,echo:boolean){
 if(foe.zodiac&&opts.move&&!echo&&damage>0)foe.zodiac.hurt=true;
}
export function zodiacFinish(me:Side,foe:Side,active:Active|undefined,move:Skill,base:number|undefined,hits:readonly BattleHit[],step:{heal?:number;note?:string}){
 if(!active)return;
 const self=me.zodiac,enemy=foe.zodiac;
 if(!self||!enemy)return; // A pair split in the middle of a multi-hit reply.
 const damage=Math.min(active.foeHp,hits.reduce((n,h)=>n+h.damage,0));
 let healed=step.heal??0;
 if(self.healCut&&healed>0&&me.hp>0){
  const cut=Math.min(me.hp-1,Math.round(healed*self.healCut));
  if(cut>0){me.hp-=cut;healed-=cut;step.heal=healed;note(step,'回澜少回 '+cut+' 气血')}
 }
 delete self.healCut;
 const now=defense(me),defended=now>active.meDefense;
 self.last={move:move.id,damage,healed,defended,guard:defended&&shield(me),support:!hits.length&&
  (healed>0||defended||other(me)!==active.meOther||defense(foe)!==active.foeDefense||other(foe)!==active.foeOther),
  dodge:hits.some(h=>h.missReason==='dodge'),light:move.cd===0||(base??0)>0&&(base??0)<=1.05,
  heavy:damage>0&&(base??0)>=1.8,snake:!!self.snake&&damage>0};
 if(self.snake){delete self.snake;if(self.last.snake)note(step,'蛇纹应验')}
 delete self.blocked;
 // 下一次接招已经结束；空招或没打中都不会让挡伤记录延到后面。
 delete enemy.guard;
}
function increase(me:Side,share:number,step:{heal?:number;note?:string}){
 if(me.hp<=0)return;
 const before=me.hp;
 me.hp=Math.min(me.f.max,me.hp+Math.round(actualBody(me.f)*share));
 if(me.hp>before){step.heal=(step.heal??0)+me.hp-before;note(step,'回复 '+(me.hp-before)+' 气血')}
}
export function castZodiac<H extends BattleHit>(me:Side,foe:Side,id:ZodiacMove,mult:number,
 step:{heal?:number;note?:string},hits:H[],strike:(mult:number,opts?:StrikeOptions)=>H,more?:()=>boolean,customHeal=false){
 const self=me.zodiac!,enemy=foe.zodiac!,prior=self.last,prev=enemy.last,s=effectShare(me.f.stage);
 const share=me.hp/me.f.max;
 let bonus=0;
 switch(id){
  case 'zrBell':if(prev?.support)bonus=.30*s;break;
  case 'zrEdge':if(prior?.damage&&prior.move!=='pearlCounter'&&(prior.move==='basic'||isZodiacMove(prior.move))&&!prev?.guard)bonus=.25;break;
  case 'ztFlash':if(self.trace)bonus=.25;break;
  case 'zbDash':if(prior?.dodge)bonus=.30;break;
  case 'zdRain':if(prev?.healed)bonus=.30;break;
  case 'zsThorn':if(prev?.snake)bonus=.30;break;
  case 'zhReturn':if(prior?.move==='zhHoof'&&prior.damage>0)bonus=.25;break;
  case 'zmBranch':if(prev?.heavy)bonus=.35*s;break;
  case 'zjDawn':if(prev?.defended)bonus=.25*s;break;
  case 'zgBite':if(self.blocked)bonus=.25;break;
 }
 const scale=mult/zodiacPower[id];
 const h=strike(id==='zbBough'?mult/2:id==='zmTwins'?mult/2:mult+scale*bonus,id==='zjFog'?{zodiacHalfWard:true}:undefined);
 hits.push(h);
 if((id==='zbBough'||id==='zmTwins')&&foe.hp>0&&(!more||more())){
  const match=!!(id==='zmTwins'&&prior?.damage&&prior.light);
  hits.push(strike(match?scale:mult/2));
  if(match)note(step,'轻重连枝强化第二段');
 }
 if(bonus&&h.damage>0)note(step,'招式条件达成');
 const landed=hits.some(hit=>hit.damage>0);
 if(id==='zoPlow'&&(prev?.damage??0)>=actualBody(me.f)*.2){self.guard=.25*s;note(step,'犁阵已立')}
 if(id==='zbListen'){self.guard=.20*s;note(step,'听风护身')}
 if(!landed||me.hp<=0)return;
 if(id==='ztTrack'&&prior?.move==='basic'&&prior.damage>0&&foe.hp>0){self.trace=true;note(step,'记下追痕')}
 if(id==='ztFlash'&&self.trace)delete self.trace;
 if(id==='zdTide'&&foe.hp>0&&!boss(foe)){enemy.healCut=.20*s;note(step,'回澜抑制下一手主动回血')}
 if(id==='zsMark'&&foe.hp>0){enemy.snake=true;note(step,'蛇纹标记')}
 if(id==='zgWatch'){self.guard=.20*s;note(step,'门哨已立')}
 if(!customHeal){
  if(id==='zoRidge'&&self.blocked)increase(me,.08,step);
  if(id==='zlMoss'&&self.hurt)increase(me,.05*s,step);
  if(id==='zlGrass'&&share<.40)increase(me,.10,step);
  if(id==='zpSpring'&&share<.45)increase(me,.05*s,step);
  if(id==='zpMud'&&prior?.move==='zpSpring'&&prior.healed>0)increase(me,.07,step);
 }
}
